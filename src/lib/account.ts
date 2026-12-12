import { cookies } from "next/headers";

/** Anonymous account id from a cookie. Real auth comes later. */
export async function getAccountId(): Promise<string | null> {
  return (await cookies()).get("acct")?.value ?? null;
}

/** Server actions and route handlers only: sets the cookie when missing. */
export async function ensureAccountId(): Promise<string> {
  const jar = await cookies();
  let id = jar.get("acct")?.value;
  if (!id) {
    id = crypto.randomUUID();
    jar.set("acct", id, { httpOnly: true, sameSite: "lax", maxAge: 31_536_000, path: "/" });
  }
  return id;
}
