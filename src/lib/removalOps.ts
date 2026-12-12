import type { PrismaClient } from "@prisma/client";
import type { EmailSender } from "./email";
import { completeRemoval, purgeStaleUnclaimed } from "./removal";

const DAY = 86_400_000;
export const REQUEST_TTL_DAYS = 14;

/** Pending requests older than the TTL can no longer be verified. Returns how many expired. */
export async function expirePending(db: PrismaClient, now: Date, days = REQUEST_TTL_DAYS): Promise<number> {
  const res = await db.removalRequest.updateMany({
    where: { status: "pending", createdAt: { lt: new Date(now.getTime() - days * DAY) } },
    data: { status: "expired" },
  });
  return res.count;
}

/**
 * Email the code to the creator's public business email, never to the requester (ADR 0012).
 * Returns false when there is no stored creator or no public email; the request then needs the bio method.
 */
export async function deliverEmailCode(db: PrismaClient, sender: EmailSender, requestId: string, now = new Date()): Promise<boolean> {
  const req = await db.removalRequest.findUnique({ where: { id: requestId } });
  if (!req || req.status !== "pending" || req.verificationMethod !== "business_email" || req.emailedAt) return false;
  const creators = await db.creator.findMany({ select: { igUsername: true, publicEmail: true } });
  const creator = creators.find((c) => c.igUsername.toLowerCase() === req.username.trim().toLowerCase());
  if (!creator?.publicEmail) return false;
  await sender.send({
    to: creator.publicEmail,
    subject: "Confirm removal of your profile data",
    text:
      `Someone asked us to remove the public Instagram data we hold for @${req.username}.\n\n` +
      `If that was you, reply to this email with the code ${req.code}. If it was not you, ignore this message and nothing will change.`,
  });
  await db.removalRequest.update({ where: { id: requestId }, data: { emailedAt: now } });
  return true;
}

/** Admin confirms a request after checking the bio or the email reply by hand. */
export async function adminConfirm(db: PrismaClient, requestId: string, now = new Date()): Promise<boolean> {
  const req = await db.removalRequest.findUnique({ where: { id: requestId } });
  if (!req || req.status !== "pending") return false;
  await db.removalRequest.update({ where: { id: requestId }, data: { status: "verified", verifiedAt: now } });
  return true;
}

export async function adminConfirmAndComplete(db: PrismaClient, requestId: string, now = new Date()): Promise<boolean> {
  return (await adminConfirm(db, requestId, now)) && (await completeRemoval(db, requestId));
}

export async function listOpenRequests(db: PrismaClient) {
  return db.removalRequest.findMany({ where: { status: { in: ["pending", "verified"] } }, orderBy: { createdAt: "asc" } });
}

/** Record that cards were shown, so the 90-day purge only removes profiles nobody has viewed. */
export async function markViewed(db: PrismaClient, creatorIds: string[], now = new Date()): Promise<void> {
  if (!creatorIds.length) return;
  await db.creator.updateMany({ where: { id: { in: creatorIds } }, data: { lastViewedAt: now } });
}

/** One scheduled maintenance pass: expire stale requests and purge unviewed unclaimed profiles. */
export async function runMaintenance(db: PrismaClient, now = new Date()) {
  return { expired: await expirePending(db, now), purged: await purgeStaleUnclaimed(db, now) };
}
