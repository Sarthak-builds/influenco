import type { DiscoveryProvider, RawPost, RawProfile } from "./types";

const BASE = "https://api.monid.ai";
const HASHTAG = { provider: "tikhub", endpoint: "/api/v1/instagram/v1/fetch_hashtag_posts" };
const PROFILE = { provider: "apify", endpoint: "/apify/instagram-profile-scraper" };

// List prices in US cents, used to stop before the cap. The recorded cost comes from each run.
const PAGE_CENTS = 0.1;
const PROFILE_CENTS = 0.081;

const MAX_TAGS = 3;
const MAX_PAGES = 6; // about 15 posts each, shared between the tags
const PROFILE_BATCH = 20;

export interface MonidOptions {
  apiKey: string;
  maxCents?: number; // hard cap for one Discovery Run
  fetch?: typeof fetch;
  pollMs?: number;
  timeoutMs?: number;
}

export class CostCapError extends Error {
  constructor() {
    super("This search reached its data cost limit.");
  }
}

interface MonidRun {
  runId: string;
  status: "READY" | "RUNNING" | "COMPLETED" | "FAILED";
  providerResponse?: { httpStatus?: number };
  cost?: { value: number };
  output?: unknown;
}

interface HashtagPage {
  data?: {
    hashtag?: {
      edge_hashtag_to_media?: {
        page_info?: { has_next_page?: boolean; end_cursor?: string };
        edges?: { node: HashtagNode }[];
      };
    };
  };
}
interface HashtagNode {
  id: string;
  __typename?: string;
  taken_at_timestamp: number;
  edge_media_to_caption?: { edges?: { node: { text?: string } }[] };
  edge_media_to_comment?: { count?: number };
  edge_liked_by?: { count?: number };
  owner?: { username?: string; is_private?: boolean };
}

interface ApifyPost {
  id: string;
  type?: string;
  caption?: string;
  hashtags?: string[];
  likesCount?: number;
  commentsCount?: number;
  timestamp?: string;
}
interface ApifyProfile {
  username?: string;
  fullName?: string;
  biography?: string;
  followersCount?: number;
  followsCount?: number;
  postsCount?: number;
  private?: boolean;
  latestPosts?: ApifyPost[];
}

const hashtagsIn = (text: string) => [...text.matchAll(/#([\p{L}\p{N}_]+)/gu)].map((m) => m[1].toLowerCase());
const mediaType = (t = ""): RawPost["mediaType"] => (/video/i.test(t) ? "video" : /sidecar/i.test(t) ? "carousel" : "image");

/**
 * Instagram data through Monid's HTTP API (docs/research/monid.md).
 * One instance serves one Discovery Run: it holds that run's spend and fetched posts.
 */
export class MonidProvider implements DiscoveryProvider {
  private spent = 0;
  private reserved = 0; // list price of calls still in flight
  private posts = new Map<string, RawPost[]>();

  constructor(private opts: MonidOptions) {}

  spentCents() {
    return this.spent;
  }

  async searchByHashtag(tags: string[], limit: number): Promise<RawPost[]> {
    const wanted = tags.map((t) => t.replace(/^#/, "").toLowerCase()).filter(Boolean).slice(0, MAX_TAGS);
    const pages = Math.floor(MAX_PAGES / Math.max(wanted.length, 1));
    const perTag = await Promise.all(wanted.map((tag) => this.collect(tag, pages)));
    return perTag.flat().slice(0, limit);
  }

  private async collect(tag: string, pages: number): Promise<RawPost[]> {
    const out: RawPost[] = [];
    let cursor: string | undefined;
    for (let page = 0; page < pages; page++) {
      let media;
      try {
        const res = (await this.run(
          HASHTAG,
          { queryParams: { hashtag: tag, ...(cursor && { end_cursor: cursor }) } },
          PAGE_CENTS,
        )) as HashtagPage;
        media = res.data?.hashtag?.edge_hashtag_to_media;
      } catch (e) {
        if (out.length) break; // keep what earlier pages returned
        throw e;
      }
      for (const { node } of media?.edges ?? []) {
        const username = node.owner?.username;
        if (!username || node.owner?.is_private) continue;
        const caption = node.edge_media_to_caption?.edges?.[0]?.node.text ?? "";
        out.push({
          igPostId: node.id,
          username,
          caption,
          hashtags: hashtagsIn(caption),
          likes: Math.max(node.edge_liked_by?.count ?? 0, 0),
          comments: Math.max(node.edge_media_to_comment?.count ?? 0, 0),
          mediaType: mediaType(node.__typename),
          postedAt: new Date(node.taken_at_timestamp * 1000).toISOString(),
        });
      }
      cursor = media?.page_info?.end_cursor;
      if (!media?.page_info?.has_next_page || !cursor) break;
    }
    return out;
  }

  searchByKeyword(): Promise<RawProfile[]> {
    return Promise.reject(new Error("MonidProvider does not support keyword search yet"));
  }

  async getProfiles(usernames: string[]): Promise<RawProfile[]> {
    const batches: string[][] = [];
    for (let i = 0; i < usernames.length; i += PROFILE_BATCH) batches.push(usernames.slice(i, i + PROFILE_BATCH));
    const settled = await Promise.allSettled(
      batches.map((b) => this.run(PROFILE, { body: { usernames: b } }, b.length * PROFILE_CENTS)),
    );
    const failed = settled.find((s) => s.status === "rejected");
    if (failed && settled.every((s) => s.status === "rejected")) throw failed.reason;

    const out: RawProfile[] = [];
    for (const s of settled) {
      if (s.status !== "fulfilled") continue;
      for (const p of s.value as ApifyProfile[]) {
        if (!p.username || p.private || !p.followersCount) continue;
        this.posts.set(p.username, toPosts(p.username, p.latestPosts ?? []));
        // No country, language or public email in this data.
        out.push({
          username: p.username,
          fullName: p.fullName,
          bio: p.biography ?? "",
          followers: p.followersCount,
          following: p.followsCount ?? 0,
          posts: p.postsCount ?? 0,
        });
      }
    }
    return out;
  }

  /** Posts arrive with the profile, so this never costs anything. Call getProfiles first. */
  async getPosts(username: string, n: number): Promise<RawPost[]> {
    return (this.posts.get(username) ?? []).slice(0, n);
  }

  private async run(target: typeof HASHTAG, input: object, estimateCents: number): Promise<unknown> {
    if (this.spent + this.reserved + estimateCents > (this.opts.maxCents ?? 25)) throw new CostCapError();
    this.reserved += estimateCents;
    try {
      const deadline = Date.now() + (this.opts.timeoutMs ?? 320_000);
      let run = await this.call("/v1/run", { method: "POST", body: JSON.stringify({ ...target, input }) });
      while (run.status === "RUNNING" || run.status === "READY") {
        if (Date.now() > deadline) throw new Error("Monid run timed out");
        await new Promise((r) => setTimeout(r, this.opts.pollMs ?? 3000));
        run = await this.call(`/v1/runs/${run.runId}`);
      }
      this.spent += (run.cost?.value ?? 0) * 100;
      const http = run.providerResponse?.httpStatus ?? 200;
      if (run.status !== "COMPLETED" || http >= 400 || !run.output) {
        throw new Error(`Monid ${target.provider} call failed (${run.status}, provider ${http})`);
      }
      return run.output;
    } finally {
      this.reserved -= estimateCents;
    }
  }

  private async call(path: string, init: RequestInit = {}): Promise<MonidRun> {
    const res = await (this.opts.fetch ?? fetch)(BASE + path, {
      ...init,
      headers: { Authorization: `Bearer ${this.opts.apiKey}`, "Content-Type": "application/json" },
    });
    // The message carries only the status: response bodies can hold personal data.
    if (!res.ok) throw new Error(`Monid API returned ${res.status}`);
    return (await res.json()) as MonidRun;
  }
}

function toPosts(username: string, posts: ApifyPost[]): RawPost[] {
  return posts
    .filter((p) => p.timestamp && (p.likesCount ?? 0) >= 0) // likes are -1 when hidden
    .map((p) => ({
      igPostId: p.id,
      username,
      caption: p.caption ?? "",
      hashtags: (p.hashtags ?? hashtagsIn(p.caption ?? "")).map((h) => h.toLowerCase()),
      likes: p.likesCount ?? 0,
      comments: Math.max(p.commentsCount ?? 0, 0),
      mediaType: mediaType(p.type),
      postedAt: p.timestamp!,
    }));
}
