import { Hono } from "hono";
import { requireAuth, requirePerm } from "./auth";
import { ApiError, AppEnv, addMonthsIso, audit, newId, notify, nowIso, optionalText, randomHex, readJsonBody, requireText } from "./util";

type Db = D1Database;

export async function ensureMemberForCustomer(db: Db, customerId: string): Promise<any> {
  const existing = await db.prepare(`SELECT * FROM club_members WHERE customer_id = ?`).bind(customerId).first<any>();
  if (existing) return existing;
  const id = newId("clb");
  let publicCode = `MIO-${randomHex(4).toUpperCase()}`;
  for (let i = 0; i < 5; i++) {
    const dup = await db.prepare(`SELECT id FROM club_members WHERE public_code = ?`).bind(publicCode).first();
    if (!dup) break;
    publicCode = `MIO-${randomHex(4).toUpperCase()}`;
  }
  const now = nowIso();
  await db.prepare(`INSERT INTO club_members (id, customer_id, public_code, status, joined_at, created_at) VALUES (?, ?, ?, 'active', ?, ?)`)
    .bind(id, customerId, publicCode, now, now)
    .run();
  return db.prepare(`SELECT * FROM club_members WHERE id = ?`).bind(id).first<any>();
}

async function refreshExpiry(db: Db, memberId: string): Promise<void> {
  const countRow = await db.prepare(`SELECT count(*) AS n FROM club_tickets WHERE member_id = ? AND status = 'active'`).bind(memberId).first<any>();
  const count = Number(countRow?.n ?? 0);
  if (count <= 0) return;
  const months = count <= 1 ? 1 : count === 2 ? 2 : 3;
  const expiresAt = addMonthsIso(months);
  await db.prepare(`UPDATE club_tickets SET expires_at = ? WHERE member_id = ? AND status = 'active'`).bind(expiresAt, memberId).run();
}

async function memberBalances(db: Db, memberId: string): Promise<{ active_tickets: number; rewards_available: number }> {
  const tickets = await db.prepare(`SELECT count(*) AS n FROM club_tickets WHERE member_id = ? AND status = 'active'`).bind(memberId).first<any>();
  const rewards = await db.prepare(`SELECT count(*) AS n FROM club_rewards WHERE member_id = ?`).bind(memberId).first<any>();
  return { active_tickets: Number(tickets?.n ?? 0), rewards_available: Number(rewards?.n ?? 0) };
}

export const clubRoutes = new Hono<AppEnv>();
clubRoutes.use("*", requireAuth);

clubRoutes.get("/members", requirePerm("club.read"), async (c) => {
  const q = String(c.req.query("q") ?? "").trim();
  const clauses = ["1 = 1"];
  const params: any[] = [];
  if (q) {
    clauses.push("(m.public_code LIKE ? OR c.ci LIKE ? OR c.phone LIKE ? OR c.first_name LIKE ? OR c.last_name LIKE ?)");
    const like = `%${q}%`;
    params.push(like, like, like, like, like);
  }
  const rows = await c.env.DB.prepare(
    `SELECT m.*, c.ci AS customer_ci, c.first_name AS customer_first_name, c.last_name AS customer_last_name,
            c.phone AS customer_phone, c.email AS customer_email,
            (SELECT count(*) FROM club_tickets t WHERE t.member_id = m.id AND t.status = 'active') AS active_tickets,
            (SELECT count(*) FROM club_rewards r WHERE r.member_id = m.id) AS rewards_available
     FROM club_members m JOIN customers c ON c.id = m.customer_id
     WHERE ${clauses.join(" AND ")} ORDER BY m.created_at DESC LIMIT 200`,
  )
    .bind(...params)
    .all();
  return c.json({ members: rows.results ?? [] });
});

clubRoutes.post("/members", requirePerm("club.write"), async (c) => {
  const body = await readJsonBody(c.req.raw);
  const customerId = requireText(body.customer_id, "customer_id", 80);
  const customer = await c.env.DB.prepare(`SELECT id FROM customers WHERE id = ? AND deleted_at IS NULL`).bind(customerId).first();
  if (!customer) throw new ApiError(404, "Cliente no encontrado");
  const existing = await c.env.DB.prepare(`SELECT * FROM club_members WHERE customer_id = ?`).bind(customerId).first<any>();
  if (existing) return c.json({ ok: true, member: existing, already_exists: true });
  const member = await ensureMemberForCustomer(c.env.DB, customerId);
  await audit(c.env.DB, c.get("user").id, "club.member_create", "club_members", member.id, { after: { customer_id: customerId, public_code: member.public_code } });
  return c.json({ ok: true, member }, 201);
});

clubRoutes.get("/members/:id", requirePerm("club.read"), async (c) => {
  const id = c.req.param("id");
  const member = await c.env.DB.prepare(
    `SELECT m.*, c.ci AS customer_ci, c.first_name AS customer_first_name, c.last_name AS customer_last_name,
            c.phone AS customer_phone, c.email AS customer_email, c.nit AS customer_nit
     FROM club_members m JOIN customers c ON c.id = m.customer_id WHERE m.id = ?`,
  )
    .bind(id)
    .first<any>();
  if (!member) throw new ApiError(404, "Miembro no encontrado");
  const tickets = await c.env.DB.prepare(`SELECT * FROM club_tickets WHERE member_id = ? ORDER BY earned_at DESC LIMIT 100`).bind(id).all();
  const rewards = await c.env.DB.prepare(`SELECT * FROM club_rewards WHERE member_id = ? ORDER BY created_at DESC LIMIT 100`).bind(id).all();
  const familyRows = await c.env.DB.prepare(
    `SELECT f.*, c.ci AS related_ci, c.first_name AS related_first_name, c.last_name AS related_last_name, c.phone AS related_phone,
            rm.id AS related_member_id, rm.public_code AS related_public_code
     FROM club_family_links f
     JOIN customers c ON c.id = f.related_customer_id
     LEFT JOIN club_members rm ON rm.customer_id = f.related_customer_id
     WHERE f.primary_member_id = ? ORDER BY f.created_at ASC`,
  )
    .bind(id)
    .all<any>();
  const family = [];
  for (const f of familyRows.results ?? []) {
    let balances = null;
    if (f.related_member_id && f.share_balance && f.share_authorized_by_member) {
      balances = await memberBalances(c.env.DB, f.related_member_id);
    }
    family.push({ ...f, shared_balances: balances, purchase_history_exposed: false });
  }
  const balances = await memberBalances(c.env.DB, id);
  return c.json({ member: { ...member, ...balances }, tickets: tickets.results ?? [], rewards: rewards.results ?? [], family });
});

clubRoutes.post("/members/:id/tickets", requirePerm("club.write"), async (c) => {
  const memberId = c.req.param("id");
  const member = await c.env.DB.prepare(`SELECT * FROM club_members WHERE id = ?`).bind(memberId).first<any>();
  if (!member) throw new ApiError(404, "Miembro no encontrado");
  const body = await readJsonBody(c.req.raw);
  const action = String(body.action ?? "");
  const now = nowIso();
  if (action === "earn") {
    const ticketId = newId("tkt");
    await c.env.DB.prepare(
      `INSERT INTO club_tickets (id, member_id, order_id, source, status, earned_at, notes) VALUES (?, ?, NULL, 'manual_adjustment', 'active', ?, ?)`,
    )
      .bind(ticketId, memberId, now, optionalText(body.notes, 300) ?? "Ajuste manual")
      .run();
    await refreshExpiry(c.env.DB, memberId);
    await audit(c.env.DB, c.get("user").id, "club.ticket_earn_manual", "club_tickets", ticketId, { after: { member_id: memberId, notes: body.notes ?? null } });
    const ticket = await c.env.DB.prepare(`SELECT * FROM club_tickets WHERE id = ?`).bind(ticketId).first();
    return c.json({ ok: true, ticket }, 201);
  }
  if (action === "redeem" || action === "void" || action === "expire") {
    const ticketId = requireText(body.ticket_id, "ticket_id", 80);
    const ticket = await c.env.DB.prepare(`SELECT * FROM club_tickets WHERE id = ? AND member_id = ?`).bind(ticketId, memberId).first<any>();
    if (!ticket) throw new ApiError(404, "Ticket no encontrado");
    if (ticket.status !== "active") throw new ApiError(400, "El ticket no esta activo");
    const nextStatus = action === "redeem" ? "redeemed" : action === "void" ? "void" : "expired";
    await c.env.DB.prepare(`UPDATE club_tickets SET status = ?, redeemed_at = ?, notes = COALESCE(notes, '') || ? WHERE id = ?`)
      .bind(nextStatus, action === "redeem" ? now : null, ` [${action} manual: ${optionalText(body.notes, 200) ?? "sin nota"}]`, ticketId)
      .run();
    await refreshExpiry(c.env.DB, memberId);
    await audit(c.env.DB, c.get("user").id, `club.ticket_${action}`, "club_tickets", ticketId, { after: { status: nextStatus } });
    const updated = await c.env.DB.prepare(`SELECT * FROM club_tickets WHERE id = ?`).bind(ticketId).first();
    return c.json({ ok: true, ticket: updated });
  }
  throw new ApiError(400, "action invalida (earn|redeem|void|expire)");
});

clubRoutes.post("/members/:id/rewards/:rewardId/redeem", requirePerm("club.write"), async (c) => {
  const memberId = c.req.param("id");
  const rewardId = c.req.param("rewardId");
  const reward = await c.env.DB.prepare(`SELECT * FROM club_rewards WHERE id = ? AND member_id = ?`).bind(rewardId, memberId).first<any>();
  if (!reward) throw new ApiError(404, "Premio no encontrado");
  // Rewards are recorded evidence of prize issuance; redemption is annotated, not deleted
  const body = await readJsonBody(c.req.raw);
  await c.env.DB.prepare(`UPDATE club_rewards SET description = description || ? WHERE id = ?`)
    .bind(` [entregado: ${optionalText(body.notes, 200) ?? "sin nota"}]`, rewardId)
    .run();
  await audit(c.env.DB, c.get("user").id, "club.reward_redeem", "club_rewards", rewardId, { metadata: { notes: body.notes ?? null } });
  return c.json({ ok: true });
});

clubRoutes.post("/members/:id/family", requirePerm("club.write"), async (c) => {
  const memberId = c.req.param("id");
  const member = await c.env.DB.prepare(`SELECT * FROM club_members WHERE id = ?`).bind(memberId).first<any>();
  if (!member) throw new ApiError(404, "Miembro no encontrado");
  const body = await readJsonBody(c.req.raw);
  const relatedCustomerId = requireText(body.related_customer_id, "related_customer_id", 80);
  if (relatedCustomerId === member.customer_id) throw new ApiError(400, "No puede vincular al miembro consigo mismo");
  const customer = await c.env.DB.prepare(`SELECT id FROM customers WHERE id = ? AND deleted_at IS NULL`).bind(relatedCustomerId).first();
  if (!customer) throw new ApiError(404, "Cliente relacionado no encontrado");
  const relation = optionalText(body.relation_label, 60);
  const shareBalance = body.share_balance === false ? 0 : 1;
  const shareAuthorized = body.share_authorized_by_member ? 1 : 0;
  const existing = await c.env.DB.prepare(`SELECT * FROM club_family_links WHERE primary_member_id = ? AND related_customer_id = ?`).bind(memberId, relatedCustomerId).first<any>();
  const now = nowIso();
  if (existing) {
    await c.env.DB.prepare(`UPDATE club_family_links SET relation_label = ?, share_balance = ?, share_authorized_by_member = ? WHERE id = ?`)
      .bind(relation, shareBalance, shareAuthorized, existing.id)
      .run();
    await audit(c.env.DB, c.get("user").id, "club.family_update", "club_family_links", existing.id, {
      before: { share_balance: existing.share_balance, share_authorized_by_member: existing.share_authorized_by_member },
      after: { share_balance: shareBalance, share_authorized_by_member: shareAuthorized },
    });
    const updated = await c.env.DB.prepare(`SELECT * FROM club_family_links WHERE id = ?`).bind(existing.id).first();
    return c.json({ ok: true, link: updated });
  }
  const id = newId("fam");
  await c.env.DB.prepare(
    `INSERT INTO club_family_links (id, primary_member_id, related_customer_id, relation_label, share_balance, share_authorized_by_member, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(id, memberId, relatedCustomerId, relation, shareBalance, shareAuthorized, now)
    .run();
  await audit(c.env.DB, c.get("user").id, "club.family_create", "club_family_links", id, {
    after: { primary_member_id: memberId, related_customer_id: relatedCustomerId, share_balance: shareBalance, share_authorized_by_member: shareAuthorized },
  });
  const link = await c.env.DB.prepare(`SELECT * FROM club_family_links WHERE id = ?`).bind(id).first();
  return c.json({ ok: true, link }, 201);
});

clubRoutes.patch("/family/:linkId", requirePerm("club.write"), async (c) => {
  const linkId = c.req.param("linkId");
  const existing = await c.env.DB.prepare(`SELECT * FROM club_family_links WHERE id = ?`).bind(linkId).first<any>();
  if (!existing) throw new ApiError(404, "Vinculo familiar no encontrado");
  const body = await readJsonBody(c.req.raw);
  const relation = body.relation_label !== undefined ? optionalText(body.relation_label, 60) : existing.relation_label;
  const shareBalance = body.share_balance !== undefined ? (body.share_balance ? 1 : 0) : existing.share_balance;
  const shareAuthorized = body.share_authorized_by_member !== undefined ? (body.share_authorized_by_member ? 1 : 0) : existing.share_authorized_by_member;
  await c.env.DB.prepare(`UPDATE club_family_links SET relation_label = ?, share_balance = ?, share_authorized_by_member = ? WHERE id = ?`)
    .bind(relation, shareBalance, shareAuthorized, linkId)
    .run();
  await audit(c.env.DB, c.get("user").id, "club.family_update", "club_family_links", linkId, {
    before: { share_balance: existing.share_balance, share_authorized_by_member: existing.share_authorized_by_member },
    after: { share_balance: shareBalance, share_authorized_by_member: shareAuthorized },
  });
  const updated = await c.env.DB.prepare(`SELECT * FROM club_family_links WHERE id = ?`).bind(linkId).first();
  return c.json({ ok: true, link: updated });
});

// Legacy alias used when auto-creating members from sales
export async function getOrCreateClubMember(db: Db, customerId: string) {
  return ensureMemberForCustomer(db, customerId);
}
