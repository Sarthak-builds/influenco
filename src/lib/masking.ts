import type { RawPost, RawProfile } from "./providers/types";
import type { FitResult } from "./scoring";

const EMAIL = /[\w.+-]+@[\w-]+(\.[\w-]+)+/g;
const URL_RE = /\b(?:https?:\/\/|www\.)\S+|\b[\w-]+\.(?:com|io|co|app|me|ly|net|org|link)\b\S*/gi;
const HANDLE = /@[\w.]+/g;
const PHONE = /\+?\d[\d\s().-]{7,}\d/g;

/** Strip everything that could identify or contact the account (ADR 0003, 0008). */
export function sanitizeText(text: string, username: string): string {
  let out = text.replace(EMAIL, "").replace(URL_RE, "").replace(HANDLE, "").replace(PHONE, "");
  if (username) out = out.replace(new RegExp(username.replace(/[.*+?^${}()|[\]\\]/g, "\\\\$&"), "gi"), "");
  return out.replace(/\s+/g, " ").trim();
}

export function excerpt(text: string, username: string, max = 120): string {
  const clean = sanitizeText(text, username);
  return clean.length > max ? `${clean.slice(0, max - 1).trimEnd()}…` : clean;
}

/** Most common hashtags, excluding any that contain the account's own name. */
export function topTags(posts: Pick<RawPost, "hashtags">[], username: string, n = 5): string[] {
  const counts = new Map<string, number>();
  const squash = (x: string) => x.toLowerCase().replace(/[^a-z0-9]/g, "");
  const name = squash(username);
  for (const p of posts)
    for (const h of p.hashtags) {
      const t = squash(h);
      if (!t || (name && (t.includes(name) || name.includes(t)))) continue;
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

export function buildCardDetails(profile: RawProfile, posts: RawPost[], fit: FitResult): CardDetails {
  const excerpts = posts
    .slice(0, 6)
    .map((p) => excerpt(p.caption, profile.username))
    .filter((e) => e.length > 0)
    .filter((e, i, all) => all.indexOf(e) === i)
    .slice(0, 3);
  return {
    band: fit.band,
    followers: profile.followers,
    engagement: fit.engagement,
    engagementVsBand: fit.engagementVsBand,
    postsPerWeek: fit.postsPerWeek,
    tags: topTags(posts, profile.username),
    excerpts,
    audienceCountry: profile.countryCode ?? null,
    flags: fit.flags,
    reachable: Boolean(profile.publicEmail),
  };
}
