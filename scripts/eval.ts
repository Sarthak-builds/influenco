import { HIT_RATE_THRESHOLD, runFixtureEval } from "../src/lib/evalReport";

function table(rows: string[][]): string {
  const widths = rows[0].map((_, col) => Math.max(...rows.map((row) => row[col].length)));
  return rows.map((row) => row.map((cell, col) => cell.padEnd(widths[col])).join("  ")).join("\n");
}

async function main() {
  const report = await runFixtureEval();

  const rows: string[][] = [["query", "good in top 20", "total good", "hit rate"]];
  for (const result of report.queries) {
    rows.push([
      result.query.id,
      String(result.goodInTopK),
      String(result.totalGood),
      result.hitRate.toFixed(2),
    ]);
  }
  rows.push([
    "overall",
    String(report.overall.goodInTopK),
    String(report.overall.totalGood),
    report.overall.hitRate.toFixed(2),
  ]);

  console.log(table(rows));
  console.log("");

  if (report.overall.hitRate < HIT_RATE_THRESHOLD) {
    console.error(
      `FAIL: overall top-20 hit rate ${report.overall.hitRate.toFixed(2)} is below ${HIT_RATE_THRESHOLD}`,
    );
    process.exitCode = 1;
    return;
  }

  console.log(`PASS: overall top-20 hit rate ${report.overall.hitRate.toFixed(2)} >= ${HIT_RATE_THRESHOLD}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
