import { describe, expect, it } from "vitest";
import queriesJson from "../../eval/queries.json";
import labelsJson from "../../eval/labels.json";
import {
  type EvalQuery,
  type Label,
  type LabeledCreator,
  labelsForQuery,
  rankUsernamesForQuery,
  runFixtureEval,
  topKHitRate,
} from "./evalReport";

const labels = (...entries: [string, Label][]): Map<string, Label> => new Map(entries);

describe("topKHitRate", () => {
  it("returns 0 when the ranked list is empty", () => {
    const result = topKHitRate([], labels(["a", "good"]));
    expect(result).toEqual({ goodInTopK: 0, totalGood: 1, hitRate: 0 });
  });

  it("returns 0 when there are no good labels", () => {
    const result = topKHitRate(["a", "b"], labels(["a", "bad"], ["b", "bad"]));
    expect(result).toEqual({ goodInTopK: 0, totalGood: 0, hitRate: 0 });
  });

  it("handles k larger than the ranked list", () => {
    const result = topKHitRate(["a", "b", "c"], labels(["a", "good"], ["b", "good"], ["c", "bad"]), 20);
    expect(result).toEqual({ goodInTopK: 2, totalGood: 2, hitRate: 1 });
  });

  it("caps the denominator at k", () => {
    const result = topKHitRate(["a", "b"], labels(["a", "good"], ["b", "good"]), 1);
    expect(result).toEqual({ goodInTopK: 1, totalGood: 2, hitRate: 1 });
  });

  it("is 1 when every creator is good", () => {
    const result = topKHitRate(["a", "b", "c"], labels(["a", "good"], ["b", "good"], ["c", "good"]));
    expect(result).toEqual({ goodInTopK: 3, totalGood: 3, hitRate: 1 });
  });

  it("does not care which tied creators fill the top k", () => {
    const map = labels(["a", "good"], ["b", "bad"], ["c", "good"], ["d", "bad"]);
    const first = topKHitRate(["a", "b", "c", "d"], map, 2);
    const reordered = topKHitRate(["c", "d", "a", "b"], map, 2);
    expect(reordered).toEqual(first);
    expect(first.hitRate).toBe(0.5);
  });

  it("ignores ranked creators that have no label", () => {
    const result = topKHitRate(["a", "unknown"], labels(["a", "good"]));
    expect(result).toEqual({ goodInTopK: 1, totalGood: 1, hitRate: 1 });
  });
});

describe("fixture eval", () => {
  it("scores at least 0.7 overall on the synthetic labels", async () => {
    const report = await runFixtureEval();
    expect(report.queries).toHaveLength(3);
    for (const result of report.queries) expect(result.hitRate).toBeGreaterThanOrEqual(0.7);
    expect(report.overall.hitRate).toBeGreaterThanOrEqual(0.7);
  });
});

describe("eval harness is not vacuous", () => {
  it("ranks wrong-niche creators too, so they compete with the good ones", async () => {
    const q = (queriesJson as unknown as EvalQuery[])[0];
    const ranked = await rankUsernamesForQuery(q);
    expect(ranked.some((u) => !u.startsWith(q.goodNiche))).toBe(true);
  });

  it("fails when the query keywords point at the wrong niche", async () => {
    const [saas, fitness] = queriesJson as EvalQuery[];
    // Rank with fitness keywords but judge against saas labels: must score poorly.
    const ranked = await rankUsernamesForQuery({ ...saas, keywords: fitness.keywords, tags: fitness.tags });
    const labels = labelsForQuery(labelsJson as unknown as LabeledCreator[], saas);
    expect(topKHitRate(ranked, labels, 10).hitRate).toBeLessThan(0.5);
  });
});
