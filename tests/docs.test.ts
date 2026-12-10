// The examples of docs/trace.md compile to the code shown under them, so that the page
// cannot drift from the compiler. A JSON block followed by a TypeScript block is an example
// and what it compiles to; code shown alone must come from one of the examples.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { compileToPlaywright, type CompiledTest } from "../plugins/web-agent-testers/scripts/compile.ts";
import { isParamRef, parseCheck } from "../plugins/web-agent-testers/scripts/trace.ts";

const ROOT = join(import.meta.dirname, "..");
const PAGE = readFileSync(join(ROOT, "docs/trace.md"), "utf8");

interface Block {
  lang: string;
  code: string;
  /** The line of the page it starts on, for the messages. */
  line: number;
  /** Only blank lines are between it and the block before. */
  follows: boolean;
}

/** The fenced code blocks of a page, in order. */
function blocksOf(markdown: string): Block[] {
  const blocks: Block[] = [];
  let end = 0;
  for (const m of markdown.matchAll(/^```(\w*)\n([\s\S]*?)^```$/gm)) {
    const start = m.index ?? 0;
    const follows = blocks.length > 0 && markdown.slice(end, start).trim() === "";
    blocks.push({ lang: m[1] ?? "", code: m[2] ?? "", line: markdown.slice(0, start).split("\n").length, follows });
    end = start + m[0].length;
  }
  return blocks;
}

/** The kinds a union type of trace.ts lists, so that a new kind fails this test until the page shows it. */
function kindsOf(type: string): string[] {
  const source = readFileSync(join(ROOT, "plugins/web-agent-testers/scripts/trace.ts"), "utf8");
  const union = new RegExp(`^export type ${type} =\\n([\\s\\S]*?)\\n\\n`, "m").exec(source)?.[1] ?? "";
  return [...union.matchAll(/kind: "(\w+)"/g)].map((m) => m[1] as string);
}

const CHECKS = kindsOf("Check");
const OPEN = { id: "s1", action: { kind: "goto", path: "/" }, checkpoints: [] as unknown[] };

/** An example is a check when it reads as one: `dialog` is both an action and a check, with other fields. */
function isCheck(example: Record<string, unknown>): boolean {
  if (!CHECKS.includes(String(example.kind))) return false;
  try {
    parseCheck(example, "example");
    return true;
  } catch {
    return false;
  }
}

/** The names an example reads with { "param": "NAME" }: its trace declares them. */
function paramsOf(value: unknown): string[] {
  if (isParamRef(value)) return [value.param];
  return value !== null && typeof value === "object" ? Object.values(value).flatMap(paramsOf) : [];
}

/** A trace around an example: these steps, and the params the example reads. */
function traceOf(steps: unknown[], example: unknown): unknown {
  return {
    schema: "ecr.trace/0",
    id: "example",
    adapter: { id: "web-playwright" },
    persona: { id: "reader", profile: "Reads the docs", goal: "See what an example compiles to" },
    params: [...new Set(paramsOf(example))].map((name) => ({ name, secret: true })),
    invariants: [],
    steps,
    provenance: { exploredAt: "2026-12-10T09:00:00.000Z" },
  };
}

/** The lines inside the test.step block of a step, without their indentation. */
function stepLines(compiled: CompiledTest, id: string): string[] {
  const range = compiled.sourceMap.find((r) => r.stepId === id);
  assert.ok(range, `the compiled test has no step ${id}`);
  return compiled.content
    .split("\n")
    .slice(range.startLine, range.endLine - 1)
    .map((line) => line.replace(/^ {4}/, ""));
}

/**
 * An example compiled: the whole test, and the code the page shows for it. That is the test
 * for a trace, the lines of its step for a step or an action, the line of a check or an
 * oracle, and the locator of a target.
 */
function compileExample(example: Record<string, unknown>): { test: string; shown: string } {
  let compiled: CompiledTest;
  let lines: string[];
  if ("schema" in example) {
    compiled = compileToPlaywright(example);
    return { test: compiled.content, shown: compiled.content };
  } else if ("action" in example) {
    compiled = compileToPlaywright(traceOf([OPEN, example], example));
    lines = stepLines(compiled, String(example.id));
  } else if ("check" in example) {
    compiled = compileToPlaywright(traceOf([{ ...OPEN, checkpoints: [example] }], example));
    lines = stepLines(compiled, "s1").slice(1);
  } else if (isCheck(example)) {
    compiled = compileToPlaywright(traceOf([{ ...OPEN, checkpoints: [{ id: "o1", check: example }] }], example));
    lines = stepLines(compiled, "s1").slice(1).map((line) => line.replace(/ \/\/ o1$/, ""));
  } else if ("kind" in example) {
    compiled = compileToPlaywright(traceOf([OPEN, { id: "s2", action: example, checkpoints: [] }], example));
    lines = stepLines(compiled, "s2");
  } else {
    compiled = compileToPlaywright(traceOf([OPEN, { id: "s2", action: { kind: "click", target: example }, checkpoints: [] }], example));
    lines = stepLines(compiled, "s2").map((line) => line.replace(/^await (.*)\.click\(\);$/, "$1"));
  }
  return { test: compiled.content, shown: `${lines.join("\n")}\n` };
}

/** The example of a JSON block, compiled. Its message says which block of the page is wrong. */
function compileBlock(block: Block): { test: string; shown: string } {
  try {
    return compileExample(JSON.parse(block.code));
  } catch (error) {
    throw new Error(`docs/trace.md, line ${block.line}: ${(error as Error).message}`);
  }
}

const BLOCKS = blocksOf(PAGE);
const EXAMPLES = BLOCKS.flatMap((block, i) => {
  const next = BLOCKS[i + 1];
  return block.lang === "json" ? [{ block, code: next?.lang === "ts" && next.follows ? next : undefined }] : [];
});

test("the code blocks of a page, and which one follows another", () => {
  const blocks = blocksOf("Intro\n\n```json\n{}\n```\n\n```ts\na;\n```\n\nText\n\n```ts\nb;\nc;\n```\n");
  assert.deepEqual(blocks, [
    { lang: "json", code: "{}\n", line: 3, follows: false },
    { lang: "ts", code: "a;\n", line: 7, follows: true },
    { lang: "ts", code: "b;\nc;\n", line: 13, follows: false },
  ]);
});

test("every JSON example of docs/trace.md is a valid trace, step, action, check, oracle or target, and compiles to the code under it", () => {
  assert.ok(EXAMPLES.filter((e) => e.code).length > 30, "few examples found: the code block pattern no longer matches the page");
  for (const { block, code } of EXAMPLES) {
    const { shown } = compileBlock(block);
    if (code) assert.equal(shown, code.code, `docs/trace.md, line ${code.line}: the example above compiles to other code`);
  }
});

test("the code docs/trace.md shows alone is in a test that one of its examples compiles to", () => {
  const tests = EXAMPLES.map(({ block }) => compileBlock(block).test);
  const alone = BLOCKS.filter((block, i) => block.lang === "ts" && !(block.follows && BLOCKS[i - 1]?.lang === "json"));
  assert.ok(alone.length >= 2, "the helpers of the page were not found");
  for (const block of alone) {
    // A blank line splits the block into pieces that may be apart in the test, such as an import and a helper
    for (const piece of block.code.trimEnd().split("\n\n")) {
      assert.ok(
        tests.some((t) => t.includes(piece)),
        `docs/trace.md, line ${block.line}: no example of the page compiles to this code:\n${piece}`,
      );
    }
  }
});

test("docs/trace.md shows every action and every check, with the code it compiles to", () => {
  const kinds = kindsOf("Action").concat(CHECKS);
  assert.ok(kinds.includes("goto") && CHECKS.includes("visible"), "the kinds are no longer found in trace.ts: change kindsOf");
  const shown = new Set(EXAMPLES.filter((e) => e.code).map(({ block }) => (JSON.parse(block.code) as { kind?: unknown }).kind));
  for (const kind of kinds) assert.ok(shown.has(kind), `docs/trace.md has no example of "${kind}" with its code: add one`);
});
