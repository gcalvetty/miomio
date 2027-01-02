// Shared API entity types for the CRM admin UI and customer portal.
import type { Tone } from "./format";

export type ModuleProps = {
  can: (permission: string) => boolean;
  notify: (message: string, tone?: Tone) => void;
  user?: AuthUser;
};

export type RoleCode = "owner" | "superadmin" | "admin_general" | "sales_staff" | string;

export type AuthUser = {
  id: string;
  first_name: string;
  last_name: string;
  phone: string;
  email: string | null;
  role_code: RoleCode;
  role_name?: string;
  must_change_password?: boolean;
  mfa_enabled?: boolean;
};

export type AuthSession = {
  user: AuthUser;
  permissions: string[];
  mfa_enrollment_required?: boolean;
};

export type LoginResponse = AuthSession & {
  ok: boolean;
  mfa_required?: boolean;
  challenge_token?: string;
  expires_in_minutes?: number;
  methods?: string[];
};

export type MfaSetupResponse = {
  ok: boolean;
  secret: string;
  otpauth_url: string;
  issuer: string;
  account: string;
  digits: number;
  period: number;
};

export type RecoveryCodesResponse = {
  ok: boolean;
  recovery_codes: string[];
  recovery_codes_count: number;
  warning: string;
};

export type AdminSession = {
  id: string;
  created_at: string;
  last_seen_at: string | null;
  expires_at: string;
  user_agent: string | null;
  mfa_verified: boolean;
  current?: boolean;
};

export type Customer = {
  id: string;
  ci: string;
  first_name: string;
  last_name: string;
  phone: string;
  phone_secondary?: string | null;
  email?: string | null;
  nit?: string | null;
  status: string;
  created_at: string;
  updated_at?: string;
};

export type Category = {
  id: string;
  code: string;
  name: string;
  active: number;
};

export type ProductImage = {
  id: string;
  product_id?: string;
  file_key: string;
  url: string | null;
  sort_order?: number;
};

export type Variant = {
  id: string;
  product_id: string;
  size_label: string | null;
  color: string | null;
  variant_code: string;
  stock_qty: number;
  min_stock: number;
  active: number;
  product_name?: string;
  price_bob?: number;
};

export type Product = {
  id: string;
  category_id: string;
  category_code?: string | null;
  category_name?: string | null;
  sku: string | null;
  name: string;
  description: string | null;
  price_bob: number;
  cost_bob: number | null;
  margin_bob?: number | null;
  status: "active" | "archived" | string;
  created_at: string;
  updated_at?: string;
  variants: Variant[];
  images: ProductImage[];
};

export type ApprovalRequest = {
  id: string;
  operation_type: "product.create" | "product.update" | "variant.create" | "variant.update" | string;
  target_type: string;
  target_id: string | null;
  status: "pending" | "approved" | "rejected" | "cancelled" | "executed" | string;
  reason: string;
  payload: Record<string, unknown>;
  payload_hash: string;
  before: Record<string, unknown> | null;
  before_hash: string | null;
  requested_by_user_id: string;
  requested_by_name: string | null;
  requested_at: string;
  updated_at?: string;
  cancelled_by_user_id?: string | null;
  cancelled_at?: string | null;
  cancel_reason?: string | null;
  decision: {
    id: string;
    decision: string;
    actor_user_id: string;
    actor_name: string | null;
    decided_at: string;
    reason: string;
  } | null;
  execution: {
    id: string;
    approver_user_id: string;
    executed_by_user_id: string;
    executed_by_name: string | null;
    executed_at: string;
    result: string;
    result_entity_type: string;
    result_entity_id: string;
  } | null;
};

export type InventoryMovement = {
  id: string;
  variant_id: string;
  movement_type: string;
  quantity: number;
  signed_quantity: number;
  previous_stock: number;
  new_stock: number;
  reason: string | null;
  reference_type: string | null;
  reference_id: string | null;
  created_at: string;
  variant_code?: string;
  size_label?: string | null;
  color?: string | null;
  product_name?: string;
  product_id?: string;
};

export type Order = {
  id: string;
  order_number: string;
  customer_id: string;
  status: string;
  channel: string;
  subtotal_bob: number;
  discount_bob: number;
  total_bob: number;
  amount_paid_verified_bob: number;
  amount_pending_bob: number;
  notes: string | null;
  hold_type: "selection" | "reservation" | string;
  expires_at: string | null;
  coupon_id: string | null;
  created_by_user_id?: string | null;
  created_by_name?: string | null;
  created_at: string;
  updated_at?: string;
  cancelled_at?: string | null;
  cancellation_reason?: string | null;
  customer_ci?: string;
  customer_first_name?: string;
  customer_last_name?: string;
  customer_phone?: string;
};

export type OrderItem = {
  id: string;
  order_id?: string;
  product_id: string;
  variant_id: string;
  product_name_snapshot: string;
  variant_label_snapshot: string | null;
  unit_price_bob: number;
  quantity: number;
  line_total_bob: number;
  category_code?: string | null;
};

export type OrderExchangeItem = {
  id: string;
  exchange_id?: string;
  line_order?: number;
  order_item_id: string;
  original_variant_id: string;
  original_product_name: string;
  original_variant_label: string | null;
  original_unit_price_bob: number;
  replacement_variant_id: string;
  replacement_product_name: string;
  replacement_variant_label: string | null;
  replacement_unit_price_bob: number;
  quantity: number;
  price_difference_bob: number;
};

export type OrderExchange = {
  id: string;
  exchange_number: string;
  order_id: string;
  order_number?: string;
  customer_id?: string;
  status: "pending" | "completed" | "rejected" | string;
  price_difference_bob: number;
  shipping_fee_bob: number;
  total_due_bob: number;
  payment_status: "pending" | "received" | "verified" | "rejected" | "not_required" | string;
  payment_method: "cash" | "qr" | string | null;
  payment_amount_bob?: number | null;
  payment_reference: string | null;
  payment_notes?: string | null;
  payment_rejection_reason?: string | null;
  reason: string | null;
  rejection_reason: string | null;
  created_by_user_id?: string | null;
  created_by_name?: string | null;
  completed_by_name?: string | null;
  payment_verified_by_name?: string | null;
  created_at: string;
  updated_at?: string;
  completed_at?: string | null;
  rejected_at?: string | null;
  payment_received_at?: string | null;
  payment_verified_at?: string | null;
  payment_rejected_at?: string | null;
  customer_ci?: string;
  customer_first_name?: string;
  customer_last_name?: string;
  items?: OrderExchangeItem[];
};

export type Payment = {
  id: string;
  order_id: string;
  method: "cash" | "qr" | string;
  amount_bob: number;
  status: string;
  is_verified: number;
  reference_code: string | null;
  notes: string | null;
  created_at: string;
  verified_at?: string | null;
  verified_by_name?: string | null;
  created_by_user_id?: string | null;
  created_by_name?: string | null;
};

export type Reservation = {
  id: string;
  order_id: string;
  status: string;
  deposit_min_bob: number;
  deposit_paid_bob: number;
  expires_at: string;
  expired_at?: string | null;
  coupon_id?: string | null;
};

export type Coupon = {
  id: string;
  code: string;
  customer_id: string;
  source_reservation_id: string | null;
  original_amount_bob: number;
  remaining_amount_bob: number;
  status: string;
  expires_at?: string | null;
  created_at: string;
  used_at?: string | null;
  notes?: string | null;
  customer_ci?: string;
  customer_first_name?: string;
  customer_last_name?: string;
};

export type OrderDeliveryEvent = {
  id: string;
  delivery_id: string;
  event_type: "registered" | "preparing" | "dispatched" | "delivered" | "observation" | "incident" | string;
  status_before: string | null;
  status_after: string | null;
  actor_user_id?: string | null;
  actor_name?: string | null;
  notes: string | null;
  created_at: string;
};

export type OrderDelivery = {
  id: string;
  delivery_number: string;
  order_id: string;
  order_number?: string;
  order_status?: string;
  customer_id?: string;
  status: "pending" | "preparing" | "dispatched" | "delivered" | string;
  observations: string | null;
  has_incident: number;
  created_by_user_id?: string | null;
  prepared_by_user_id?: string | null;
  dispatched_by_user_id?: string | null;
  delivered_by_user_id?: string | null;
  created_by_name?: string | null;
  prepared_by_name?: string | null;
  dispatched_by_name?: string | null;
  delivered_by_name?: string | null;
  created_at: string;
  updated_at?: string;
  prepared_at?: string | null;
  dispatched_at?: string | null;
  delivered_at?: string | null;
  event_count?: number;
  incident_count?: number;
  customer_ci?: string;
  customer_first_name?: string;
  customer_last_name?: string;
  events?: OrderDeliveryEvent[];
};

export type OrderDetail = {
  order: Order;
  items: OrderItem[];
  payments: Payment[];
  reservation: Reservation | null;
  coupon: Coupon | null;
  exchanges: OrderExchange[];
  delivery: OrderDelivery | null;
};

export type CashSession = {
  id: string;
  opened_by_user_id: string;
  closed_by_user_id?: string | null;
  status: "open" | "closed" | string;
  opening_amount_bob: number;
  closing_counted_bob?: number | null;
  expected_amount_bob?: number | null;
  difference_bob?: number | null;
  notes?: string | null;
  opened_at: string;
  closed_at?: string | null;
  opened_by_name?: string;
  closed_by_name?: string;
  auto_closed?: number | boolean;
};

export type CashMovement = {
  id: string;
  cash_session_id: string;
  movement_type: "income" | "expense" | string;
  category: string;
  amount_bob: number;
  method: "cash" | "qr" | string;
  description: string | null;
  reference_type: string | null;
  created_at: string;
  created_by_name?: string;
};

export type CashTotals = {
  income_cash: number;
  expense_cash: number;
  income_qr: number;
  expense_qr: number;
  expected_cash: number;
  total_income: number;
  total_expense: number;
};

export type ClubTicket = {
  id: string;
  member_id: string;
  order_id: string | null;
  source: string;
  status: string;
  earned_at: string;
  expires_at: string | null;
  redeemed_at: string | null;
  notes: string | null;
};

export type ClubReward = {
  id: string;
  member_id: string;
  order_id: string | null;
  reward_type: string;
  description: string;
  value_bob: number;
  created_at: string;
};

export type FamilyLink = {
  id: string;
  primary_member_id?: string;
  related_customer_id?: string;
  relation_label: string | null;
  share_balance: number;
  share_authorized_by_member: number;
  related_ci?: string;
  related_first_name?: string;
  related_last_name?: string;
  related_member_id?: string | null;
  related_public_code?: string | null;
  shared_balances?: { active_tickets: number; rewards_available: number } | null;
  purchase_history_exposed?: boolean;
};

export type ClubMember = {
  id: string;
  customer_id: string;
  public_code: string;
  status: string;
  joined_at: string;
  customer_ci?: string;
  customer_first_name?: string;
  customer_last_name?: string;
  customer_phone?: string;
  customer_email?: string | null;
  active_tickets?: number;
  rewards_available?: number;
};

export type ClubMemberDetail = {
  member: ClubMember;
  tickets: ClubTicket[];
  rewards: ClubReward[];
  family: FamilyLink[];
};

export type NotificationItem = {
  id: string;
  type: string;
  title: string;
  body: string;
  severity: "info" | "important" | "warning" | string;
  status: "new" | "read" | "archived" | string;
  entity_type: string | null;
  entity_id: string | null;
  created_at: string;
  read_at: string | null;
  archived_at: string | null;
};

export type AuditLog = {
  id: string;
  actor_user_id: string | null;
  action: string;
  entity_type: string;
  entity_id: string;
  before_json: string | null;
  after_json: string | null;
  metadata_json: string | null;
  created_at: string;
  actor_name?: string | null;
};

export type AppUser = {
  id: string;
  first_name: string;
  last_name: string;
  phone: string;
  email: string | null;
  status: string;
  must_change_password: number;
  last_login_at: string | null;
  created_at: string;
  role_id: string | null;
  role_code: string | null;
  role_name: string | null;
};

export type Role = {
  id: string;
  code: string;
  name: string;
  description?: string;
};

export type DashboardData = {
  customers_active: number;
  products_active: number;
  variants_total: number;
  low_stock_count: number;
  orders_today_count: number;
  orders_today_total_bob: number;
  pending_payments_count: number;
  pending_payments_total_bob: number;
  unread_notifications: number;
  club_members_active: number;
  cash_open: boolean;
  cash_session: CashSession | null;
  recent_orders: {
    id: string;
    order_number: string;
    status: string;
    total_bob: number;
    created_at: string;
    first_name: string;
    last_name: string;
  }[];
};

export type ReportSummary = {
  range: { from: string; to: string };
  totals: {
    orders_count: number;
    total_sales: number;
    verified_collected: number;
    pending_received: number;
    expenses_bob: number;
    payments_verified_bob: number;
    payments_received_unverified_bob: number;
    cash_difference_bob: number;
  };
  sales_by_day: { day: string; orders_count: number; total_bob: number; verified_bob: number }[];
  sales_by_category: { category_code: string; category_name: string; units: number; total_bob: number }[];
  payments_by_status: { method: string; status: string; count: number; total_bob: number }[];
  expenses: { total_bob: number; count: number };
  cash_sessions: CashSession[];
};

export type PortalFamilyShared = {
  link_id: string;
  relation_label: string | null;
  first_name: string;
  last_name: string;
  public_code: string | null;
  shared_balances: { active_tickets: number; rewards_available: number } | null;
};

export type PortalFamilyOf = {
  link_id: string;
  relation_label: string | null;
  primary_public_code: string;
  primary_first_name: string;
  primary_last_name: string;
  shared_balances: { active_tickets: number; rewards_available: number };
};

export type PortalMe = {
  customer: {
    id: string;
    ci: string;
    first_name: string;
    last_name: string;
    phone: string;
    email: string | null;
  };
  orders: (Order & { items?: OrderItem[] })[];
  club: {
    member: { id: string; public_code: string; status: string; joined_at: string } | null;
    tickets: Pick<ClubTicket, "id" | "status" | "earned_at" | "expires_at" | "redeemed_at" | "notes">[];
    rewards: Pick<ClubReward, "id" | "reward_type" | "description" | "value_bob" | "created_at">[];
  };
  family: {
    related_members: PortalFamilyShared[];
    shared_by_primaries: PortalFamilyOf[];
  };
};

export type HealthInfo = {
  status: string;
  application: string;
  environment: string;
  timestamp?: string;
  database?: {
    connected: boolean;
    smokeRowFound: boolean;
    coreSchemaReady?: boolean;
    mvpSchemaReady?: boolean;
  };
};
