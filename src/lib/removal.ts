import { createHash, randomBytes } from "node:crypto";
import type { PrismaClient } from "@prisma/client";

export type VerificationMethod = "bio_code" | "business_email";

const DAY_MS = 24 * 60 * 60 * 1000;

/** Tombstones hold only a hash of the lowercased username (ADR 0012). */
export function hashUsername(username: string): string {
  return createHash("sha256").update(username.trim().toLowerCase()).digest("hex");
}

function sameUsername(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

function newCode(): string {
  return randomBytes(4).toString("hex");
}

/**
 * Open a removal request by handle and return the code the owner must prove.
 * For `business_email` the caller must send the code to the profile's public business
 * email only, and never show it to the requester; otherwise anyone could verify.
 */
export const MAX_OPEN_REQUESTS_PER_HANDLE = 3;

export class TooManyRequestsError extends Error {
  constructor() {
    super("There are already open removal requests for this handle. Please wait for them to be handled.");
  }
}

export async function startRemoval(
  db: PrismaClient,
  username: string,
  method: VerificationMethod,
): Promise<string> {
  const open = (await db.removalRequest.findMany({ where: { status: { in: ["pending", "verified"] } }, select: { username: true } }))
    .filter((r) => sameUsername(r.username, username)).length;
  if (open >= MAX_OPEN_REQUESTS_PER_HANDLE) throw new TooManyRequestsError();
  const code = newCode();
  await db.removalRequest.create({
    data: {
      username: username.trim(),
      verificationMethod: method,
      code,
      status: "pending",
    },
  });
  return code;
}

/**
 * Verify a pending request. Evidence is the public bio text (bio_code) or the
 * code confirmed through the business email (business_email).
 */
export async function verifyRemoval(
  db: PrismaClient,
  id: string,
  evidence: string,
): Promise<boolean> {
  const request = await db.removalRequest.findUnique({ where: { id } });
  if (!request) return false;
  if (request.status === "completed") return true;
  if (request.status !== "pending" && request.status !== "verified") return false;

  const valid =
    request.verificationMethod === "bio_code"
      ? evidence.trim().toLowerCase().includes(request.code.toLowerCase())
      : evidence.trim() === request.code;

  if (!valid) return false;

  if (request.status === "pending") {
    await db.removalRequest.update({
      where: { id },
      data: { status: "verified", verifiedAt: new Date() },
    });
  }
  return true;
}

/**
 * Delete a verified Creator with their posts, snapshots and search results,
 * then leave a hash-only tombstone so the profile cannot be re-scraped.
 */
export async function completeRemoval(db: PrismaClient, id: string): Promise<boolean> {
  const request = await db.removalRequest.findUnique({ where: { id } });
  if (!request) return false;
  if (request.status === "pending" || request.status === "rejected") return false;

  const creators = await db.creator.findMany({ select: { id: true, igUsername: true } });
  const creatorIds = creators
    .filter((creator) => sameUsername(creator.igUsername, request.username))
    .map((creator) => creator.id);

  await db.$transaction(async (tx) => {
    if (creatorIds.length > 0) {
      await tx.searchResult.deleteMany({ where: { creatorId: { in: creatorIds } } });
      await tx.creatorPost.deleteMany({ where: { creatorId: { in: creatorIds } } });
      await tx.creatorMetricsSnapshot.deleteMany({ where: { creatorId: { in: creatorIds } } });
      await tx.creator.deleteMany({ where: { id: { in: creatorIds } } });
    }
    await tx.tombstone.upsert({
      where: { usernameHash: hashUsername(request.username) },
      update: {},
      create: { usernameHash: hashUsername(request.username) },
    });
    await tx.removalRequest.update({ where: { id }, data: { status: "completed" } });
  });

  return true;
}

/** True when the handle has a tombstone and must never be ingested again. */
export async function isTombstoned(db: PrismaClient, username: string): Promise<boolean> {
  const tombstone = await db.tombstone.findUnique({ where: { usernameHash: hashUsername(username) } });
  return tombstone !== null;
}

/** Drop tombstoned handles from an ingestion batch, preserving input order. */
export async function filterTombstoned(db: PrismaClient, usernames: string[]): Promise<string[]> {
  if (usernames.length === 0) return [];

  const hashes = [...new Set(usernames.map(hashUsername))];
  const tombstones = await db.tombstone.findMany({
    where: { usernameHash: { in: hashes } },
    select: { usernameHash: true },
  });
  const removed = new Set(tombstones.map((tombstone) => tombstone.usernameHash));
  return usernames.filter((username) => !removed.has(hashUsername(username)));
}

/**
 * Purge Unclaimed Creators with no views for `days` (default 90), using
 * creation time when they have never been viewed (ADR 0011). Claimed and
 * Verified Creators are never purged.
 */
export async function purgeStaleUnclaimed(
  db: PrismaClient,
  now: Date,
  days = 90,
): Promise<number> {
  const cutoff = new Date(now.getTime() - days * DAY_MS);
  const stale = await db.creator.findMany({
    where: {
      status: "unclaimed",
      OR: [
        { lastViewedAt: { lt: cutoff } },
        { lastViewedAt: null, createdAt: { lt: cutoff } },
      ],
    },
    select: { id: true },
  });

  if (stale.length === 0) return 0;
  const creatorIds = stale.map((creator) => creator.id);

  await db.$transaction([
    db.searchResult.deleteMany({ where: { creatorId: { in: creatorIds } } }),
    db.creatorPost.deleteMany({ where: { creatorId: { in: creatorIds } } }),
    db.creatorMetricsSnapshot.deleteMany({ where: { creatorId: { in: creatorIds } } }),
    db.creator.deleteMany({ where: { id: { in: creatorIds } } }),
  ]);

  return creatorIds.length;
}
