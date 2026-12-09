import type { DiscoveryProvider, RawPost, RawProfile } from "./types";

const NICHES: Record<string, { tags: string[]; words: string[] }> = {
  saas: { tags: ["saas", "productivity", "startup", "notion"], words: ["workflow", "tool", "app", "team"] },
  fitness: { tags: ["fitness", "wellness", "yoga", "running"], words: ["workout", "routine", "recovery", "health"] },
  consumer: { tags: ["apps", "lifestyle", "techreview", "gadgets"], words: ["review", "download", "daily", "new"] },
};

// Small deterministic PRNG so fixtures are stable across runs.
function rng(seed: number) {
  let s = seed;
  return () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
}

function build() {
  const profiles: RawProfile[] = [];
  const posts = new Map<string, RawPost[]>();
  let i = 0;
  for (const [niche, cfg] of Object.entries(NICHES)) {
    for (let k = 0; k < 14; k++, i++) {
      const r = rng(i + 1);
      const username = `${niche}_creator_${k + 1}`;
      const followers = Math.floor(2000 + r() * 90000);
      profiles.push({
        username,
        bio: `${niche} content creator`,
        followers,
        following: Math.floor(200 + r() * 1500),
        posts: Math.floor(80 + r() * 600),
        countryCode: r() > 0.5 ? "US" : "IN",
        language: "en",
        publicEmail: r() > 0.7 ? `${username}@example.com` : undefined,
      });
      posts.set(
        username,
        Array.from({ length: 12 }, (_, p) => {
          const tag = cfg.tags[Math.floor(r() * cfg.tags.length)];
          const word = cfg.words[Math.floor(r() * cfg.words.length)];
          const rate = 0.01 + r() * 0.07;
          const eng = Math.floor(followers * rate);
          return {
            igPostId: `${username}_${p}`,
            username,
            caption: `My ${word} for ${tag} this week #${tag}`,
            hashtags: [tag],
            likes: Math.floor(eng * 0.95),
            comments: Math.floor(eng * 0.05),
            mediaType: (["image", "video", "carousel"] as const)[p % 3],
            postedAt: new Date(Date.UTC(2026, 10, 30) - p * 3 * 86400000).toISOString(),
          };
        }),
      );
    }
  }
  return { profiles, posts };
}

/** Deterministic, network-free provider for dev and CI. */
export class FixtureProvider implements DiscoveryProvider {
  private data = build();

  async searchByHashtag(tags: string[], limit: number): Promise<RawPost[]> {
    const wanted = new Set(tags.map((t) => t.replace(/^#/, "").toLowerCase()));
    const out: RawPost[] = [];
    for (const list of this.data.posts.values())
      for (const p of list) if (p.hashtags.some((h) => wanted.has(h))) out.push(p);
    return out.slice(0, limit);
  }

  async searchByKeyword(q: string, limit: number): Promise<RawProfile[]> {
    const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
    return this.data.profiles
      .filter((p) => terms.some((t) => p.bio.toLowerCase().includes(t) || p.username.includes(t)))
      .slice(0, limit);
  }

  async getProfiles(usernames: string[]): Promise<RawProfile[]> {
    const set = new Set(usernames);
    return this.data.profiles.filter((p) => set.has(p.username));
  }

  async getPosts(username: string, n: number): Promise<RawPost[]> {
    return (this.data.posts.get(username) ?? []).slice(0, n);
  }
}
