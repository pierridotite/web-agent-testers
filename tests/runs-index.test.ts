// docs/runs/README.md stays in sync with docs/runs/*.md, examples/<app>/, and .github/workflows/ci.yml.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dirname, "..");
const RUNS_DIR = join(ROOT, "docs/runs");
const README = readFileSync(join(RUNS_DIR, "README.md"), "utf8");
const CI = readFileSync(join(ROOT, ".github/workflows/ci.yml"), "utf8");

function countSpecs(dir: string): number {
  let count = 0;
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) count += countSpecs(path);
    else if (name.endsWith(".spec.ts")) count += 1;
  }
  return count;
}

function tableRows(section: string): string[][] {
  const parts = README.split(/^## /m);
  const block = parts.find((part) => part.startsWith(`${section}\n`)) ?? "";
  return block
    .split("\n")
    .filter((line) => line.startsWith("|"))
    .slice(2) // skip header and separator
    .map((line) => line.split("|").slice(1, -1).map((cell) => cell.trim()));
}

test("docs/runs/README.md lists every run page in docs/runs/", () => {
  const runDocs = readdirSync(RUNS_DIR)
    .filter((name) => name.endsWith(".md") && name !== "README.md")
    .sort();
  assert.ok(runDocs.length >= 5, `expected at least 5 run docs, found ${runDocs.length}`);

  const runsRows = tableRows("Runs");
  const linkedInRuns = runsRows.map((cells) => /\]\(([^)]+)\)/.exec(cells[1] ?? "")?.[1]).filter(Boolean).sort();
  assert.deepEqual(linkedInRuns, runDocs);

  const findingsRows = tableRows("Findings").filter((cells) => !cells[0]?.startsWith("**Total**"));
  const linkedInFindings = findingsRows.map((cells) => /\]\(([^)]+)\)/.exec(cells[0] ?? "")?.[1]).filter(Boolean).sort();
  assert.deepEqual(linkedInFindings, runDocs);
});

test("docs/runs/README.md test counts match examples/<job>/ and CI jobs exist", () => {
  const runsRows = tableRows("Runs");
  assert.ok(runsRows.length >= 5);
  for (const cells of runsRows) {
    const listedCount = Number(/^(\d+)/.exec(cells[4] ?? "")?.[1]);
    const job = /^`([\w-]+)`$/.exec(cells[5] ?? "")?.[1];
    assert.ok(job, `missing CI job name in row: ${cells.join(" | ")}`);
    assert.match(CI, new RegExp(`^  ${job}:$`, "m"), `CI job "${job}" not found in .github/workflows/ci.yml`);
    assert.equal(listedCount, countSpecs(join(ROOT, "examples", job)), `test count mismatch for ${job}`);
  }
});

test("docs/runs/README.md findings table sums match row and column totals", () => {
  const rows = tableRows("Findings");
  const totalRow = rows.find((cells) => cells[0] === "**Total**");
  assert.ok(totalRow, "Findings table must have a **Total** row");
  const appRows = rows.filter((cells) => cells !== totalRow);
  assert.ok(appRows.length >= 5);

  let sumTrue = 0;
  let sumFalse = 0;
  let sumUnclear = 0;
  let sumTotal = 0;
  for (const cells of appRows) {
    const [t, f, u, total] = cells.slice(1, 5).map((v) => Number(v));
    assert.equal((t ?? 0) + (f ?? 0) + (u ?? 0), total, `row total mismatch for ${cells[0]}`);
    sumTrue += t ?? 0;
    sumFalse += f ?? 0;
    sumUnclear += u ?? 0;
    sumTotal += total ?? 0;
  }
  const parseBold = (cell: string | undefined): number => Number((cell ?? "").replace(/\*\*/g, ""));
  assert.equal(parseBold(totalRow[1]), sumTrue, "Total True mismatch");
  assert.equal(parseBold(totalRow[2]), sumFalse, "Total False alarm mismatch");
  assert.equal(parseBold(totalRow[3]), sumUnclear, "Total Unclear mismatch");
  assert.equal(parseBold(totalRow[4]), sumTotal, "Grand Total mismatch");
});
