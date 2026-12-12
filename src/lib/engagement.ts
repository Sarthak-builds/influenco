import type { PrismaClient } from "@prisma/client";

/** Toggle a Creator on an account's shortlist. Returns true when now shortlisted. */
export async function toggleShortlist(db: PrismaClient, accountId: string, creatorId: string): Promise<boolean> {
  const list = await db.shortlist.upsert({ where: { accountId }, create: { accountId }, update: {} });
  const existing = await db.shortlistItem.findUnique({
    where: { shortlistId_creatorId: { shortlistId: list.id, creatorId } },
  });
  if (existing) {
    await db.shortlistItem.delete({ where: { id: existing.id } });
    return false;
  }
  await db.shortlistItem.create({ data: { shortlistId: list.id, creatorId } });
  return true;
}

export async function setNote(db: PrismaClient, accountId: string, creatorId: string, note: string): Promise<boolean> {
  const list = await db.shortlist.findUnique({ where: { accountId } });
  if (!list) return false;
  const res = await db.shortlistItem.updateMany({
    where: { shortlistId: list.id, creatorId },
    data: { note: note.slice(0, 500) },
  });
  return res.count > 0;
}

export async function shortlistedIds(db: PrismaClient, accountId: string): Promise<Set<string>> {
  const list = await db.shortlist.findUnique({ where: { accountId }, include: { items: true } });
  return new Set(list?.items.map((i) => i.creatorId) ?? []);
}

/** Idempotent: asking twice for the same Creator is one request. */
export async function requestInvite(db: PrismaClient, accountId: string, creatorId: string): Promise<void> {
  await db.inviteRequest.upsert({
    where: { accountId_creatorId: { accountId, creatorId } },
    create: { accountId, creatorId },
    update: {},
  });
}

/** Honest counts (ADR 0013): reachable means the Creator has a public business email. */
export async function inviteStats(db: PrismaClient, accountId: string): Promise<{ requests: number; reachable: number }> {
  const rows = await db.inviteRequest.findMany({ where: { accountId }, include: { creator: { select: { publicEmail: true } } } });
  return { requests: rows.length, reachable: rows.filter((r) => Boolean(r.creator.publicEmail)).length };
}

export async function invitedIds(db: PrismaClient, accountId: string): Promise<Set<string>> {
  const rows = await db.inviteRequest.findMany({ where: { accountId }, select: { creatorId: true } });
  return new Set(rows.map((r) => r.creatorId));
}

const EMAIL_OK = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export type WaitlistResult = { ok: true; created: boolean } | { ok: false; error: string };

export async function joinWaitlist(
  db: PrismaClient,
  input: { email: string; handle?: string; country?: string },
): Promise<WaitlistResult> {
  const email = input.email.trim().toLowerCase();
  if (!EMAIL_OK.test(email) || email.length > 254) return { ok: false, error: "Enter a valid email address" };
  const handle = input.handle?.trim().replace(/^@/, "").toLowerCase().slice(0, 60) || undefined;
  const country = input.country?.trim().toUpperCase().slice(0, 2) || undefined;
  const existing = await db.waitlistEntry.findUnique({ where: { email } });
  if (existing) return { ok: true, created: false };
  await db.waitlistEntry.create({ data: { email, handle, country } });
  return { ok: true, created: true };
}
