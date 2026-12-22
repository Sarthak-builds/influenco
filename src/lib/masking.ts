import type { RawPost, RawProfile } from "./providers/types";
import type { FitResult } from "./scoring";

const EMAIL = /[\w.+-]+@[\w-]+(\.[\w-]+)+/g;
const URL_RE = /\b(?:https?:\/\/|www\.)\S+|\b[\w-]+\.(?:com|io|co|app|me|ly|net|org|link)\b\S*/gi;
const HANDLE = /@[\w.]+/g;
const PHONE = /\+?\d[\d\s().-]{7,}\d/g;

// Words in a display name that do not identify anyone.
const GENERIC = new Set(["the", "and", "with", "official", "by"]);
const escape = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const squash = (x: string) => x.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

/** Words that would give the account away: its username, its display name and the parts of both. */
export function identityTerms(username: string, fullName = "", keep: string[] = []): string[] {
  const allowed = new Set([...GENERIC, ...keep.map(squash)]);
  const parts = `${username} ${fullName}`
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w.length >= 3 && !allowed.has(w.toLowerCase()));
  const all = [username, fullName.trim(), squash(username), squash(fullName), ...parts];
  // Longest first, so a whole name goes before its parts.
  return [...new Set(all.filter((x) => x.length >= 3))].sort((a, b) => b.length - a.length);
}

/** Strip everything that could identify or contact the account (ADR 0003, 0008). */
export function sanitizeText(text: string, username: string, fullName?: string, keep?: string[]): string {
  let out = text.replace(EMAIL, "").replace(URL_RE, "").replace(HANDLE, "").replace(PHONE, "");
  for (const term of identityTerms(username, fullName, keep)) out = out.replace(new RegExp(escape(term), "giu"), "");
  return out.replace(/\s+/g, " ").trim();
}

export function excerpt(text: string, username: string, max = 120, fullName?: string, keep?: string[]): string {
  const clean = sanitizeText(text, username, fullName, keep);
  return clean.length > max ? `${clean.slice(0, max - 1).trimEnd()}…` : clean;
}

/** Most common hashtags, excluding any that contain the account's own name. */
export function topTags(
  posts: Pick<RawPost, "hashtags">[],
  username: string,
  n = 5,
  fullName?: string,
  keep?: string[],
): string[] {
  const counts = new Map<string, number>();
  const name = squash(username);
  const terms = identityTerms(username, fullName, keep).map(squash).filter(Boolean);
  for (const p of posts)
    for (const h of p.hashtags) {
      const t = squash(h);
      if (!t || (name && name.includes(t)) || terms.some((x) => t.includes(x))) continue;
      counts.set(h.toLowerCase(), (counts.get(h.toLowerCase()) ?? 0) + 1);
    }
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, n).map(([t]) => t);
}

/** Everything a masked card may show. No handle, link, email or media. */
export interface CardDetails {
  band: string;
  followers: number;
  engagement: number;
  engagementVsBand: number;
  postsPerWeek: number;
  tags: string[];
  excerpts: string[];
  audienceCountry: string | null; // estimated, not verified
  flags: string[];
  reachable: boolean; // has a public business email, so an invite can actually be sent
}

export function buildCardDetails(
  profile: RawProfile,
  posts: RawPost[],
  fit: FitResult,
  keep: string[] = [], // searched words, which stay readable even if they are part of a name
): CardDetails {
  const excerpts = posts
    .slice(0, 6)
    .map((p) => excerpt(p.caption, profile.username, 120, profile.fullName, keep))
    .filter((e) => e.length > 0)
    .filter((e, i, all) => all.indexOf(e) === i)
    .slice(0, 3);
  return {
    band: fit.band,
    followers: profile.followers,
    engagement: fit.engagement,
    engagementVsBand: fit.engagementVsBand,
    postsPerWeek: fit.postsPerWeek,
    tags: topTags(posts, profile.username, 5, profile.fullName, keep),
    excerpts,
    audienceCountry: profile.countryCode ?? null,
    flags: fit.flags,
    reachable: Boolean(profile.publicEmail),
  };
}
