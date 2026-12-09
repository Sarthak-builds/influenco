import { describe, expect, it, vi } from "vitest";
import { AnthropicExtractor, getExtractor, parseExtraction, StubExtractor } from "./keywords";

describe("parseExtraction", () => {
  it("parses bare JSON, strips #, lowercases and dedupes", () => {
    const r = parseExtraction('{"hashtags":["#Yoga","yoga","Fitness"],"keywords":["Stretching"],"audience":["busy parents"]}');
    expect(r.hashtags).toEqual(["yoga", "fitness"]);
    expect(r.keywords).toEqual(["stretching"]);
    expect(r.audience).toEqual(["busy parents"]);
  });

  it("accepts JSON inside a code fence", () => {
    expect(parseExtraction('```json\n{"hashtags":["a1"],"keywords":[]}\n```').hashtags).toEqual(["a1"]);
  });

  it("caps lists at 20 and removes spaces inside hashtags", () => {
    const many = Array.from({ length: 30 }, (_, i) => `tag${i}`);
    expect(parseExtraction(JSON.stringify({ hashtags: many, keywords: [] })).hashtags).toHaveLength(20);
    expect(parseExtraction('{"hashtags":["home workout"],"keywords":[]}').hashtags).toEqual(["homeworkout"]);
  });

  it("rejects unusable output", () => {
    expect(() => parseExtraction("sorry, I can't")).toThrow();
    expect(() => parseExtraction("{not json}")).toThrow();
    expect(() => parseExtraction('{"hashtags":[],"keywords":[]}')).toThrow();
  });
});

describe("StubExtractor", () => {
  it("returns frequent non-stopword terms deterministically", async () => {
    const text = "A yoga app for busy parents. Yoga flows and stretching routines for parents.";
    const a = await new StubExtractor().extract(text);
    expect(a).toEqual(await new StubExtractor().extract(text));
    expect(a.hashtags.slice(0, 2)).toEqual(["parents", "yoga"]);
    expect(a.hashtags).not.toContain("for");
  });

  it("throws on empty or stopword-only input", async () => {
    await expect(new StubExtractor().extract("   ")).rejects.toThrow();
  });
});

describe("AnthropicExtractor", () => {
  it("sends the key and description, and parses the reply", async () => {
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify({ content: [{ type: "text", text: '{"hashtags":["yoga"],"keywords":["flow"]}' }] })),
    );
    const r = await new AnthropicExtractor("k", "m", fetchMock as unknown as typeof fetch).extract("yoga app");
    expect(r.hashtags).toEqual(["yoga"]);
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect((init.headers as Record<string, string>)["x-api-key"]).toBe("k");
    expect(JSON.parse(init.body as string).messages[0].content).toBe("yoga app");
  });

  it("throws on an HTTP error", async () => {
    const fetchMock = vi.fn(async () => new Response("no", { status: 429 }));
    await expect(new AnthropicExtractor("k", "m", fetchMock as unknown as typeof fetch).extract("x")).rejects.toThrow("429");
  });
});

describe("getExtractor", () => {
  it("uses the stub without an API key and the live extractor with one", () => {
    expect(getExtractor({})).toBeInstanceOf(StubExtractor);
    expect(getExtractor({ ANTHROPIC_API_KEY: "k" })).toBeInstanceOf(AnthropicExtractor);
  });
});
