// The docs: every page is reachable from the index, every wat command and flag is described,
// the site build keeps the links that leave docs/ working, and the examples of docs/trace.md
// compile to the code shown under them, so that the page cannot drift from the compiler. In
// docs/trace.md, a JSON block followed by a TypeScript block is an example and what it
// compiles to; code shown alone must come from one of the examples.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { prepare } from "../.github/scripts/docs-site.ts";
import { compileToPlaywright, type CompiledTest } from "../plugins/web-agent-testers/scripts/compile.ts";
import { isParamRef, parseCheck } from "../plugins/web-agent-testers/scripts/trace.ts";

const ROOT = join(import.meta.dirname, "..");
const DOCS = join(ROOT, "docs");
const WAT = readFileSync(join(ROOT, "plugins/web-agent-testers/scripts/wat.ts"), "utf8");
const BROWSER = readFileSync(join(ROOT, "plugins/web-agent-testers/scripts/browser.ts"), "utf8");
const COMMANDS = readFileSync(join(DOCS, "commands.md"), "utf8");
// The help that wat prints: its first comment
const HELP = WAT.slice(0, WAT.indexOf("*/"));

/** The commands wat accepts: the cases of the switch in main(), and the first word of each "wat ..." line of the help. */
function watCommands(): string[] {
  const main = WAT.slice(WAT.indexOf("async function main()"));
  const cases = [...main.matchAll(/case "([a-z]+)":/g)].map((m) => m[1] as string);
  const listed = [...HELP.matchAll(/^ \*\s+wat ([a-z]+)/gm)].map((m) => m[1] as string);
  return [...new Set([...cases, ...listed])];
}

test("every page of docs/ is linked from docs/index.md", () => {
  const index = readFileSync(join(DOCS, "index.md"), "utf8");
  const linked = new Set([...index.matchAll(/\]\(([^)#\s]+)/g)].map((m) => m[1]));
  const pages = readdirSync(DOCS).filter((name) => name.endsWith(".md") && name !== "index.md");
  assert.ok(pages.length >= 6, `only ${pages.length} pages found in docs/`);
  assert.deepEqual(pages.filter((page) => !linked.has(page)), []);
});

test("docs/commands.md has a section for every command wat accepts", () => {
  const commands = watCommands();
  assert.ok(commands.length >= 18, `only ${commands.length} commands found in wat.ts: the patterns no longer match`);
  const missing = commands.filter((cmd) => !new RegExp(`^#{2,4} wat ${cmd}$`, "m").test(COMMANDS));
  assert.deepEqual(missing, [], "add a section (### wat <command>) to docs/commands.md");
});

test("docs/commands.md describes every flag and WAT_ variable", () => {
  const flags = new Set([
    ...[...WAT.matchAll(/flags\.([a-z]+)/g)].map((m) => `--${m[1]}`),
    ...[...WAT.matchAll(/flags\["([a-z-]+)"\]/g)].map((m) => `--${m[1]}`),
    ...[...HELP.matchAll(/--[a-z][a-z-]*/g)].map((m) => m[0]),
    ...[...(WAT + BROWSER).matchAll(/process\.env\.(WAT_[A-Z]+)/g)].map((m) => m[1] as string),
  ]);
  assert.ok(flags.size >= 15, `only ${flags.size} flags and variables found: the patterns no longer match`);
  assert.deepEqual([...flags].filter((flag) => !COMMANDS.includes(flag)), []);
});

test("on the site, a link that leaves docs/ goes to GitHub", () => {
  const page = join(DOCS, "sample.md");
  const sample = [
    "[A test](../examples/tests/nadia-buy-assam.spec.ts) and [the tests](../examples/todomvc/tests/).",
    "[Quick start](../README.md#quick-start), [save](commands.md#wat-save), [Playwright](https://playwright.dev), [top](#top).",
    '![Demo](../assets/demo.png "The demo") <img src="../assets/logo.svg" alt=""> <a href="../PRIVACY.md">Privacy</a>',
    '<picture><source srcset="../assets/ecr-cta-dark.svg, ../assets/logo.svg 2x"><img src="runs/todomvc/nadia-desktop-ticked.png"></picture>',
    "[trace]: ../plugins/web-agent-testers/scripts/trace.ts",
    "`[an example](../README.md)` stays.",
    "```yaml",
    "[an example](../README.md)",
    "PASSWORD: ${{ secrets.PASSWORD }}",
    "```",
  ].join("\n");
  const github = "https://github.com/pierridotite/web-agent-testers";
  const { markdown, links } = prepare(sample, page, DOCS);
  assert.equal(
    markdown,
    [
      `[A test](${github}/blob/main/examples/tests/nadia-buy-assam.spec.ts) and [the tests](${github}/tree/main/examples/todomvc/tests).`,
      `[Quick start](${github}/blob/main/README.md#quick-start), [save](commands.md#wat-save), [Playwright](https://playwright.dev), [top](#top).`,
      `![Demo](${github}/raw/main/assets/demo.png "The demo") <img src="${github}/raw/main/assets/logo.svg" alt=""> <a href="${github}/blob/main/PRIVACY.md">Privacy</a>`,
      `<picture><source srcset="${github}/raw/main/assets/ecr-cta-dark.svg, ${github}/raw/main/assets/logo.svg 2x"><img src="runs/todomvc/nadia-desktop-ticked.png"></picture>`,
      `[trace]: ${github}/blob/main/plugins/web-agent-testers/scripts/trace.ts`,
      "`[an example](../README.md)` stays.",
      "```yaml",
      "[an example](../README.md)",
      'PASSWORD: ${{ "{{" }} secrets.PASSWORD }}',
      "```",
    ].join("\n"),
  );
  assert.equal(links, 9);
  assert.equal(prepare(markdown, page, DOCS).links, 0, "a second run changes no link");
});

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
