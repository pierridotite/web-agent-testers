// The plugin as the Claude plugin directory takes it from a publisher that is not Verified:
// instructions only, and the command line from npm at one exact version.
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { test } from "node:test";

const ROOT = join(import.meta.dirname, "..");
const PLUGIN = join(ROOT, "plugins/web-agent-testers");
const version = (file: string) => (JSON.parse(readFileSync(join(ROOT, file), "utf8")) as { version: string }).version;

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path) : [relative(PLUGIN, path)];
  });
}

test("the plugin holds only text and images, no code", () => {
  for (const file of files(PLUGIN)) assert.match(file, /\.(md|json|png)$/, `${file} is not Markdown, JSON or an image`);
  assert.ok(readFileSync(join(PLUGIN, "README.md"), "utf8").split(/\s+/).length > 40, "the plugin README has more than 40 words");
});

test("the CLI, the plugin and the repository have one version", () => {
  const cli = version("cli/package.json");
  assert.equal(version("plugins/web-agent-testers/.claude-plugin/plugin.json"), cli);
  assert.equal(version("package.json"), cli);
});

test("every npx call is pinned, and names the CLI's own version", () => {
  const cli = version("cli/package.json");
  let calls = 0;
  for (const file of files(PLUGIN).filter((f) => f.endsWith(".md"))) {
    const text = readFileSync(join(PLUGIN, file), "utf8");
    for (const [call, spec] of text.matchAll(/npx (?:--?[\w-]+ )*([^\s`]+)/g)) {
      assert.match(spec as string, /^(?:@[\w-]+\/)?[\w.-]+@\d+\.\d+\.\d+$/, `${file}: "${call}" is not pinned to an exact version`);
      if ((spec as string).startsWith("web-agent-testers@")) {
        assert.equal(spec, `web-agent-testers@${cli}`, `${file}: "${call}" is not the CLI's version`);
        calls++;
      }
    }
    assert.doesNotMatch(text, /CLAUDE_PLUGIN_ROOT|allowed-tools/, `${file} runs a file of the plugin or pre-approves tools`);
  }
  assert.ok(calls >= 3, "the skill and the agent run the CLI from npm");
});

test("the plugin pins the Playwright that the CLI installs", () => {
  const wat = readFileSync(join(ROOT, "cli/src/wat.ts"), "utf8");
  const playwright = /const PLAYWRIGHT_VERSION = "([\d.]+)";/.exec(wat)?.[1];
  const skill = readFileSync(join(PLUGIN, "skills/test-site/SKILL.md"), "utf8");
  for (const [, v] of skill.matchAll(/playwright(?:\/test)?@([\d.]+)/g)) assert.equal(v, playwright);
});
