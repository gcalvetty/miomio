// Utilidades MFA locales (TOTP RFC 6238 y codigos de recuperacion) sin
// dependencias externas ni proveedores de pago. WebCrypto only.
import { randomHex, sha256Hex, timingSafeEqual } from "./util";

const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
export const TOTP_PERIOD_SECONDS = 30;
export const TOTP_DIGITS = 6;
const RECOVERY_ALPHABET_HEX = "0123456789ABCDEF";

export function base32Encode(bytes: Uint8Array): string {
  let bits = 0;
  let value = 0;
  let out = "";
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  return out;
}

export function base32Decode(input: string): Uint8Array {
  const clean = String(input ?? "").toUpperCase().replace(/=+$/g, "").replace(/\s+/g, "");
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const ch of clean) {
    const idx = BASE32_ALPHABET.indexOf(ch);
    if (idx < 0) throw new Error("Base32 invalido");
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return new Uint8Array(out);
}

export function generateTotpSecret(): string {
  const bytes = new Uint8Array(20);
  crypto.getRandomValues(bytes);
  return base32Encode(bytes);
}

export function currentTotpStep(nowMs = Date.now()): number {
  return Math.floor(nowMs / 1000 / TOTP_PERIOD_SECONDS);
}

export async function totpCode(secret: string, step: number): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    base32Decode(secret) as BufferSource,
    { name: "HMAC", hash: "SHA-1" },
    false,
    ["sign"],
  );
  const counter = new Uint8Array(8);
  const view = new DataView(counter.buffer);
  view.setBigUint64(0, BigInt(step), false);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, counter as BufferSource));
  const offset = sig[sig.length - 1] & 0x0f;
  const binary =
    ((sig[offset] & 0x7f) << 24) |
    ((sig[offset + 1] & 0xff) << 16) |
    ((sig[offset + 2] & 0xff) << 8) |
    (sig[offset + 3] & 0xff);
  const code = binary % 10 ** TOTP_DIGITS;
  return String(code).padStart(TOTP_DIGITS, "0");
}

export async function verifyTotpCode(
  secret: string,
  codeInput: string,
  opts?: { nowMs?: number; window?: number },
): Promise<{ ok: boolean; step: number | null }> {
  const code = String(codeInput ?? "").replace(/\s+/g, "");
  if (!/^\d{6}$/.test(code)) return { ok: false, step: null };
  const nowMs = opts?.nowMs ?? Date.now();
  const window = opts?.window ?? 1;
  const center = currentTotpStep(nowMs);
  for (let delta = -window; delta <= window; delta++) {
    const step = center + delta;
    if (step < 0) continue;
    const expected = await totpCode(secret, step);
    if (timingSafeEqual(code, expected)) return { ok: true, step };
  }
  return { ok: false, step: null };
}

export function generateRecoveryCodes(count = 10): string[] {
  const codes: string[] = [];
  for (let i = 0; i < count; i++) {
    const bytes = new Uint8Array(10); // 80 bits de entropia
    crypto.getRandomValues(bytes);
    let hex = "";
    for (const b of bytes) hex += RECOVERY_ALPHABET_HEX[b >> 4] + RECOVERY_ALPHABET_HEX[b & 0x0f];
    codes.push(hex.match(/.{1,4}/g)!.join("-"));
  }
  return codes;
}

export function normalizeRecoveryCode(input: unknown): string {
  return String(input ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export async function hashRecoveryCode(code: string, salt?: string): Promise<{ hash: string; salt: string }> {
  const useSalt = salt || randomHex(16);
  const normalized = normalizeRecoveryCode(code);
  const hash = await sha256Hex(`mio-recovery:${useSalt}:${normalized}`);
  return { hash, salt: useSalt };
}
