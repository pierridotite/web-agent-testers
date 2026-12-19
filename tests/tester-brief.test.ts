// Testers write their report file: in a benchmark sample (docs/bench/testers-sample), testers
// whose brief said "Report anything that looks wrong" returned their findings and wrote no
// runs/<persona>/report.md. The brief and the tester's instructions now both ask for the file.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const PLUGIN = join(import.meta.dirname, "..", "plugins", "web-agent-testers");

test("the brief each tester gets asks for its report file", () => {
  const skill = readFileSync(join(PLUGIN, "skills", "test-site", "SKILL.md"), "utf8");
  const brief = /Give each one exactly this, filled in:\n\n```\n([\s\S]*?)```/.exec(skill)?.[1] ?? "";
  assert.match(brief, /^Persona: <id>$/m);
  assert.match(brief, /^Write your report in web-agent-testers\/runs\/<id>\/report\.md before you answer\.$/m);
});

test("the tester writes its report file even when the brief says to report or return findings", () => {
  const agent = readFileSync(join(PLUGIN, "agents", "web-tester.md"), "utf8");
  assert.match(agent, /Write `web-agent-testers\/runs\/<persona>\/report\.md`, in every case, also when the brief says\nto report or return what you find/);
});
