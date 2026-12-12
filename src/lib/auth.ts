import { timingSafeEqual } from "node:crypto";

function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Vercel cron sends `Authorization: Bearer <CRON_SECRET>`. Unset secret means the endpoint is disabled. */
export function cronAuthorized(header: string | null, secret: string | undefined): boolean {
  if (!secret) return false;
  return safeEqual(header ?? "", `Bearer ${secret}`);
}

/** HTTP Basic auth for the admin area. Unset password means the area is disabled (always false). */
export function adminAuthorized(header: string | null, password: string | undefined): boolean {
  if (!password || !header?.startsWith("Basic ")) return false;
  const decoded = Buffer.from(header.slice(6), "base64").toString("utf8");
  const i = decoded.indexOf(":");
  return i >= 0 && safeEqual(decoded.slice(i + 1), password);
}
