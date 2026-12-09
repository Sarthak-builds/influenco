export interface Extraction {
  hashtags: string[]; // without "#"
  keywords: string[];
  audience: string[];
}

export interface KeywordExtractor {
  extract(productDescription: string): Promise<Extraction>;
}

const MAX_TAGS = 20;

const clean = (xs: unknown, limit: number): string[] => {
  if (!Array.isArray(xs)) return [];
  const out = new Set<string>();
  for (const x of xs) {
    if (typeof x !== "string") continue;
    const v = x.replace(/^#/, "").trim().toLowerCase();
    if (v && v.length <= 40) out.add(v);
  }
  return [...out].slice(0, limit);
};

/** Validate model output. Accepts bare JSON or JSON inside a code fence; throws if unusable. */
export function parseExtraction(raw: string): Extraction {
  const match = raw.match(/\{[\s\S]*\}/);
  if (!match) throw new Error("No JSON object in extraction output");
  let obj: Record<string, unknown>;
  try {
    obj = JSON.parse(match[0]);
  } catch {
    throw new Error("Extraction output is not valid JSON");
  }
  const hashtags = clean(obj.hashtags, MAX_TAGS).map((t) => t.replace(/\s+/g, ""));
  const keywords = clean(obj.keywords, MAX_TAGS);
  if (!hashtags.length && !keywords.length) throw new Error("Extraction produced no keywords");
  return { hashtags, keywords, audience: clean(obj.audience, 10) };
}

const STOP = new Set(
  "a an and the for of to in on with that this is are be it its your you our we they from by as at or but not can will help helps app tool platform software product service make makes use using get gets new".split(" "),
);

/** Deterministic extractor for tests and local dev: most frequent non-stopword terms. */
export class StubExtractor implements KeywordExtractor {
  async extract(text: string): Promise<Extraction> {
    const counts = new Map<string, number>();
    for (const w of text.toLowerCase().match(/[a-z][a-z0-9]{2,}/g) ?? [])
      if (!STOP.has(w)) counts.set(w, (counts.get(w) ?? 0) + 1);
    const terms = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([w]) => w);
    const top = terms.slice(0, MAX_TAGS);
    if (!top.length) throw new Error("Could not extract any keywords from the description");
    return { hashtags: top, keywords: top, audience: [] };
  }
}

const PROMPT = `You help founders find Instagram creators. Given a product description, return ONLY a JSON object:
{"hashtags": [10-20 Instagram hashtags without #], "keywords": [10-20 topic keywords], "audience": [up to 10 audience traits]}
Hashtags must be single lowercase tokens that creators in the product's niche actually use.`;

/** Calls the Anthropic Messages API. Needs ANTHROPIC_API_KEY. One short call per brand. */
export class AnthropicExtractor implements KeywordExtractor {
  constructor(
    private apiKey: string,
    private model = "claude-haiku-5-5",
    private fetchImpl: typeof fetch = fetch,
  ) {}

  async extract(text: string): Promise<Extraction> {
    const res = await this.fetchImpl("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "x-api-key": this.apiKey,
        "anthropic-version": "2023-06-01",
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model: this.model,
        max_tokens: 600,
        system: PROMPT,
        messages: [{ role: "user", content: text.slice(0, 4000) }],
      }),
    });
    if (!res.ok) throw new Error(`Keyword extraction failed: ${res.status}`);
    const body = (await res.json()) as { content?: { type: string; text?: string }[] };
    const out = body.content?.find((c) => c.type === "text")?.text ?? "";
    return parseExtraction(out);
  }
}

export function getExtractor(env: Record<string, string | undefined> = process.env): KeywordExtractor {
  return env.ANTHROPIC_API_KEY ? new AnthropicExtractor(env.ANTHROPIC_API_KEY) : new StubExtractor();
}
