// Contract tests. The responses copy the shape of real Monid runs; every value is invented.
import { describe, expect, it } from "vitest";
import { CostCapError, MonidProvider } from "./monid";
import { buildCardDetails, sanitizeText } from "../masking";
import { fit } from "../scoring";
import hashtagPage from "./__fixtures__/monid-hashtag.json";
import profiles from "./__fixtures__/monid-profiles.json";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

/** Replays a finished run for each POST, after one RUNNING reply, and records what was asked. */
function replay(overrides: Record<string, unknown> = {}) {
  const requests: { provider: string; input: unknown }[] = [];
  const done = new Map<string, unknown>();
  const fetcher = (async (url: string | URL | Request, init?: RequestInit) => {
    if (init?.method !== "POST") return json(done.get(String(url).split("/").pop()!));
    const body = JSON.parse(String(init.body));
    requests.push(body);
    const tik = body.provider === "tikhub";
    const runId = `run${requests.length}`;
    done.set(runId, {
      runId,
      status: "COMPLETED",
      providerResponse: { httpStatus: 200 },
      cost: { value: tik ? 0.001 : 0.00162 },
      output: tik ? hashtagPage : profiles,
      ...overrides,
    });
    return json({ runId, status: "RUNNING" }, 202);
  }) as typeof fetch;
  return { requests, fetcher };
}

const make = (fetcher: typeof fetch, maxCents?: number) =>
  new MonidProvider({ apiKey: "test", fetch: fetcher, pollMs: 0, maxCents });

describe("MonidProvider", () => {
  it("maps hashtag posts, skipping private accounts, and follows the cursor", async () => {
    const { requests, fetcher } = replay();
    const provider = make(fetcher);
    const posts = await provider.searchByHashtag(["#Yoga"], 300);
    expect(new Set(posts.map((p) => p.username))).toEqual(new Set(["sam.rivera"]));
    expect(posts[0]).toMatchObject({ likes: 120, comments: 4, mediaType: "video", hashtags: ["yoga", "samrivera"] });
    expect(requests).toHaveLength(6);
    expect(requests[1].input).toEqual({ queryParams: { hashtag: "yoga", end_cursor: "next" } });
    expect(provider.spentCents()).toBeCloseTo(0.6);
  });

  it("returns public profiles and serves their posts without another paid call", async () => {
    const { requests, fetcher } = replay();
    const provider = make(fetcher);
    const got = await provider.getProfiles(["sam.rivera", "hidden.one"]);
    expect(got.map((p) => p.username)).toEqual(["sam.rivera"]);
    expect(got[0]).toMatchObject({ fullName: "Sam Rivera", followers: 12000, following: 300 });
    const posts = await provider.getPosts("sam.rivera", 12);
    expect(posts.map((p) => p.mediaType)).toEqual(["image", "carousel"]); // hidden-likes post dropped
    expect(requests).toHaveLength(1);
  });

  it("stops before the cost cap", async () => {
    const { requests, fetcher } = replay();
    await expect(make(fetcher, 0.05).searchByHashtag(["yoga"], 300)).rejects.toThrow(CostCapError);
    expect(requests).toHaveLength(0);
    const capped = make(fetcher, 0.25);
    expect((await capped.searchByHashtag(["yoga"], 300)).length).toBeGreaterThan(0);
    expect(requests).toHaveLength(2);
  });

  it("fails when the platform behind the run returned an error", async () => {
    const { fetcher } = replay({ providerResponse: { httpStatus: 429 } });
    await expect(make(fetcher).searchByHashtag(["yoga"], 300)).rejects.toThrow("provider 429");
  });

  it("builds a card that does not give the account away", async () => {
    const { fetcher } = replay();
    const provider = make(fetcher);
    const [profile] = await provider.getProfiles(["sam.rivera"]);
    const posts = await provider.getPosts(profile.username, 12);
    const result = fit({ profile, posts, keywords: ["yoga"], perCreatorBudgetCents: 100_000 });
    const card = JSON.stringify(buildCardDetails(profile, posts, result, ["yoga"])).toLowerCase();
    expect(card).not.toMatch(/sam|rivera|@|https?:/);
    expect(card).toContain("yoga");
  });

  it("strips usernames that contain a dot, and keeps searched words from a display name", () => {
    expect(sanitizeText("find sam.rivera here", "sam.rivera")).toBe("find here");
    expect(sanitizeText("Morning yoga, says Kim", "kim.flows", "Yoga With Kim", ["yoga"])).toBe("Morning yoga, says");
  });
});
