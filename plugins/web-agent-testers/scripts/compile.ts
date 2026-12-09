/**
 * Compiles a trace to a Playwright test (https://playwright.dev): a plain `.spec.ts`
 * file that runs with `npx playwright test`, without this plugin and without a model.
 *
 * Pure: the same trace gives the same bytes (ECR law L1). Each step maps to one
 * `test.step` block, and the source map says which lines (law L3). A secret is
 * written by name and read from the environment at replay time (law L7).
 */
import { hashTrace, isParamRef, parseTrace, type Action, type Browser, type Check, type Oracle, type Target, type Text, type Trace } from "./trace.ts";

export interface SourceRange {
  stepId: string;
  startLine: number;
  endLine: number;
}

export interface CompiledTest {
  target: "playwright";
  path: string;
  content: string;
  traceHash: string;
  sourceMap: SourceRange[];
}

const q = (value: string): string => JSON.stringify(value);
const oneLine = (value: string): string => value.replace(/\s+/g, " ").trim();

function text(value: Text): string {
  return isParamRef(value) ? `param(${q(value.param)})` : q(value);
}

function locator(target: Target): string {
  let base: string;
  if ("testId" in target) base = `page.getByTestId(${q(target.testId)})`;
  else if ("role" in target) base = target.name === undefined ? `page.getByRole(${q(target.role)})` : `page.getByRole(${q(target.role)}, { name: ${text(target.name)}, exact: true })`;
  else if ("label" in target) base = `page.getByLabel(${text(target.label)}, { exact: true })`;
  else if ("placeholder" in target) base = `page.getByPlaceholder(${text(target.placeholder)}, { exact: true })`;
  else base = `page.getByText(${text(target.text)}, { exact: true })`;
  return target.nth === undefined ? base : `${base}.nth(${target.nth})`;
}

function escapeRegExp(value: string): string {
  return value.replace(/[\\^$.*+?()[\]{}|/]/g, "\\$&");
}

function actionLine(action: Action): string {
  switch (action.kind) {
    case "goto":
      return `await page.goto(${q(action.path)});`;
    case "click":
      return `await ${locator(action.target)}.click();`;
    case "hover":
      return `await ${locator(action.target)}.hover();`;
    case "fill":
      return `await ${locator(action.target)}.fill(${action.text === "" ? '""' : text(action.text)});`;
    case "select":
      return `await ${locator(action.target)}.selectOption({ label: ${text(action.option)} });`;
    case "check":
      return `await ${locator(action.target)}.check();`;
    case "uncheck":
      return `await ${locator(action.target)}.uncheck();`;
    case "press":
      return `await page.keyboard.press(${q(action.key)});`;
    case "scroll":
      return `await page.evaluate(() => window.scrollBy(0, ${action.direction === "up" ? "-" : ""}Math.round(window.innerHeight * 0.6)));`;
    case "back":
      return "await page.goBack();";
  }
}

/** One assertion. `options` (such as a shorter timeout for a known bug) goes last in the matcher's arguments. */
function checkLine(check: Check, options?: string): string {
  const last = (args: string): string => [args, options].filter(Boolean).join(", ");
  switch (check.kind) {
    case "visible":
      return `await expect(${locator(check.target)}).toBeVisible(${last("")});`;
    case "notVisible":
      return `await expect(${locator(check.target)}.filter({ visible: true })).toHaveCount(${last("0")});`;
    case "url":
      // A path with a hash (#/active) must match it; a path without one matches any hash
      return `await expect(page).toHaveURL(${last(`/^[^:]+:\\/\\/[^/]+${escapeRegExp(check.path)}${check.path.includes("#") ? "" : "(#.*)?"}$/`)});`;
    case "title":
      return `await expect(page).toHaveTitle(${last(text(check.text))});`;
  }
}

function oracleLines(oracle: Oracle, indent: string): string[] {
  if (oracle.observed === "failed") {
    return [
      `${indent}// Known bug ${oneLine(oracle.id)}: this check was false when the path was recorded.`,
      `${indent}await knownBug(${q(oracle.id)}, async () => {`,
      `${indent}  ${checkLine(oracle.check, "{ timeout: 2000 }")}`,
      `${indent}});`,
    ];
  }
  return [`${indent}${checkLine(oracle.check)} // ${oneLine(oracle.id)}`];
}

/**
 * The engine Playwright opens a device in (its defaultBrowserType), told from the device's name so
 * that the compiler needs no Playwright. tests/compile.test.ts checks it against Playwright's list.
 */
export function deviceEngine(device: string): Browser {
  if (device.startsWith("Desktop Firefox")) return "firefox";
  if (/^(Desktop Safari|iPhone|iPad|BlackBerry|Blackberry|Galaxy Note (3|II)|Galaxy S III|Kindle Fire|Nokia N9)/.test(device)) return "webkit";
  return "chromium";
}

/** Where the persona's browser comes from: a Playwright device and the person's settings. */
function useLines(trace: Trace, origin: string | undefined): string[] {
  const context = trace.persona.context ?? {};
  const device = typeof context.device === "string" ? context.device : "Desktop Chrome";
  const options = [`...devices[${q(device)}]`];
  // A persona on another engine than its device's. defaultBrowserType rather than browserName: it
  // picks the engine when the replay config does not, and a config's per-engine projects still choose.
  if (typeof context.browser === "string" && context.browser !== deviceEngine(device)) options.push(`defaultBrowserType: ${q(context.browser)}`);
  if (trace.persona.locale) options.push(`locale: ${q(trace.persona.locale)}`);
  if (context.theme === "dark" || context.theme === "light") options.push(`colorScheme: ${q(context.theme)}`);
  if (context.reduceMotion === true) options.push('reducedMotion: "reduce"');
  if (context.increaseContrast === true) options.push('contrast: "more"');
  options.push(`baseURL: process.env.BASE_URL${origin ? ` ?? ${q(origin)}` : ""}`);
  return ["test.use({", ...options.map((o) => `  ${o},`), "});"];
}

/** Compiles one trace. `origin` is the address the path was recorded on, used when BASE_URL is not set. */
export function compileToPlaywright(value: unknown): CompiledTest {
  const trace = parseTrace(value);
  const origin = typeof trace.evidence?.origin === "string" ? trace.evidence.origin : undefined;
  const params = trace.params.map((p) => p.name);
  const hasBug = trace.steps.some((s) => s.checkpoints.some((o) => o.observed === "failed"));
  const run = [...(params.length ? params.map((n) => `${n}=...`) : []), "BASE_URL=https://your.site", "npx playwright test <this file>"].join(" ");

  const lines: string[] = [
    "// Compiled by web-agent-testers from an Explore-Compile-Replay trace.",
    "// https://github.com/pierridotite/web-agent-testers",
    `// Trace: ${oneLine(trace.id)}`,
    `// Trace hash: sha256:${hashTrace(trace)}`,
    "// Do not edit by hand. Change the trace and compile again.",
    `// Run: ${run}`,
    'import { test, expect, devices } from "@playwright/test";',
    "",
    ...useLines(trace, origin),
  ];
  if (params.length) {
    lines.push(
      "",
      "/** A value given at replay time, never stored in the test. */",
      "function param(name: string): string {",
      "  const value = process.env[name];",
      "  if (value === undefined) throw new Error(`Set ${name} to replay this test`);",
      "  return value;",
      "}",
    );
  }
  if (hasBug) {
    lines.push(
      "",
      "/** A bug written as a test: reported while it is there, without stopping the path; reported again once fixed. */",
      "async function knownBug(id: string, check: () => Promise<void>): Promise<void> {",
      "  try {",
      "    await check();",
      "  } catch {",
      '    test.info().annotations.push({ type: "known bug", description: `${id} is still there` });',
      "    return;",
      "  }",
      '  test.info().annotations.push({ type: "bug fixed", description: `${id} now holds: record it as held in the trace` });',
      "}",
    );
  }
  lines.push("", `test(${q(oneLine(`${trace.persona.id}: ${trace.persona.goal}`))}, async ({ page }) => {`);

  const sourceMap: SourceRange[] = [];
  for (const step of trace.steps) {
    const startLine = lines.length + 1;
    const title = oneLine(step.intent ? `${step.id}: ${step.intent}` : step.id);
    lines.push(`  await test.step(${q(title)}, async () => {`);
    lines.push(`    ${actionLine(step.action)}`);
    for (const oracle of step.checkpoints) lines.push(...oracleLines(oracle, "    "));
    for (const oracle of trace.invariants) lines.push(...oracleLines(oracle, "    "));
    lines.push("  });");
    sourceMap.push({ stepId: step.id, startLine, endLine: lines.length });
  }
  lines.push("});", "");

  return {
    target: "playwright",
    path: `${trace.id}.spec.ts`,
    content: lines.join("\n"),
    traceHash: hashTrace(trace),
    sourceMap,
  };
}

/** The trace hash a compiled test was made from, or undefined if the file was not compiled by us. */
export function hashInTest(content: string): string | undefined {
  return /^\/\/ Trace hash: sha256:([0-9a-f]{64})$/m.exec(content)?.[1];
}
