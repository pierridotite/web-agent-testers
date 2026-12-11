// wat cost on made-up transcripts: a coordinator and two testers, each reply counted once,
// each persona found, the cost from the list prices, and what the output says it left out.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { costReport, findSession, formatCost, priceOf, tokensOf } from "../plugins/web-agent-testers/scripts/cost.ts";

const WAT = join(import.meta.dirname, "..", "plugins", "web-agent-testers", "scripts", "wat.ts");
const T0 = Date.parse("2026-01-05T10:00:00.000Z");
const at = (s: number) => new Date(T0 + s * 1000).toISOString();

function user(s: number, text: string) {
  return { type: "user", timestamp: at(s), message: { role: "user", content: text } };
}

/** One line of a reply. Claude Code writes a line per content block, each with the whole usage. */
function reply(s: number, id: string, model: string, usage: object, block: object = { type: "text", text: "..." }) {
  return { type: "assistant", timestamp: at(s), requestId: `req_${id}`, message: { id, model, role: "assistant", content: [block], usage } };
}

const bash = (command: string) => ({ type: "tool_use", name: "Bash", input: { command } });
const split = (m5: number, h1: number) => ({ cache_creation_input_tokens: m5 + h1, cache_creation: { ephemeral_5m_input_tokens: m5, ephemeral_1h_input_tokens: h1 } });

function write(file: string, lines: object[], tail = ""): void {
  writeFileSync(file, lines.map((l) => JSON.stringify(l)).join("\n") + "\n" + tail);
}

/** A session: the coordinator on Opus, tom on Sonnet (named in his prompt), and a tester named only by --as. */
function session(): string {
  const dir = mkdtempSync(join(tmpdir(), "wat-cost-"));
  const main = join(dir, "11111111-2222-3333-4444-555555555555.jsonl");
  const opus1 = { input_tokens: 2, output_tokens: 100, cache_read_input_tokens: 1000, ...split(0, 2000) };
  write(main, [
    user(0, "/web-agent-testers:test-site http://shop.test/ tom amelie"),
    reply(1, "msg_1", "claude-opus-5-5", opus1, { type: "thinking", thinking: "" }),
    reply(2, "msg_1", "claude-opus-5-5", opus1, { type: "tool_use", name: "Agent", input: {} }),
    reply(3, "msg_x", "<synthetic>", { input_tokens: 0, output_tokens: 0 }),
    reply(90, "msg_2", "claude-opus-5-5", { input_tokens: 3, output_tokens: 50, cache_read_input_tokens: 3000, ...split(0, 500) }),
  ], '{"type":"assistant","message":{"id":"msg_3"'); // a session still open ends mid-line
  const agents = join(dir, "11111111-2222-3333-4444-555555555555", "subagents");
  mkdirSync(agents, { recursive: true });
  write(join(agents, "agent-bbb.jsonl"), [
    user(10, "Test the shop as asked."),
    reply(12, "msg_5", "claude-sonnet-5-5", { input_tokens: 1, output_tokens: 10, cache_creation_input_tokens: 400 }, bash('node wat.ts start http://shop.test/ --as amelie')),
    reply(20, "msg_6", "claude-sonnet-5-5", { input_tokens: 0, output_tokens: 0 }, bash("node wat.ts look --as amelie")),
  ]);
  write(join(agents, "agent-aaa.jsonl"), [
    user(5, "Site: http://shop.test/\nPersona: tom\nWhat the user wants checked: the cart."),
    reply(6, "msg_4", "claude-sonnet-5-5", { input_tokens: 4, output_tokens: 200, cache_read_input_tokens: 10000, ...split(1000, 0) }, bash("node wat.ts look --as nadia")),
    reply(35, "msg_4", "claude-sonnet-5-5", { input_tokens: 4, output_tokens: 200, cache_read_input_tokens: 10000, ...split(1000, 0) }),
  ]);
  return main;
}

test("each reply counts once, each tester is named, and the cost comes from the list prices", () => {
  const r = costReport(session());
  assert.equal(r.session, "11111111-2222-3333-4444-555555555555");
  assert.deepEqual(r.rows.map((row) => [row.who, row.model, row.turns, row.seconds]), [
    ["coordinator", "claude-opus-5-5", 2, 90],
    ["tom", "claude-sonnet-5-5", 1, 30],
    ["amelie", "claude-sonnet-5-5", 2, 10],
  ]);
  const [coordinator, tom, amelie] = r.rows;
  assert.deepEqual(coordinator?.tokens, { input: 5, output: 150, cacheRead: 4000, write5m: 0, write1h: 2500, unsplit: 0 });
  // Opus: 5 x 4 + 150 x 20 + 4,000 x 0.20 + 2,500 x 8 (1-hour writes), per million tokens.
  assert.ok(Math.abs((coordinator?.cost ?? 0) - 0.02382) < 1e-12);
  // Sonnet: 4 x 2 + 200 x 10 + 10,000 x 0.10 + 1,000 x 2.50 (5-minute writes).
  assert.ok(Math.abs((tom?.cost ?? 0) - 0.005508) < 1e-12);
  // Writes with no 5-minute or 1-hour split are priced as 5-minute writes, and the output says so.
  assert.deepEqual(amelie?.tokens, { input: 1, output: 10, cacheRead: 0, write5m: 400, write1h: 0, unsplit: 400 });
  assert.ok(Math.abs((amelie?.cost ?? 0) - 0.001102) < 1e-12);
  assert.equal(r.total.turns, 5);
  assert.equal(r.total.seconds, 90);
  assert.ok(Math.abs((r.total.cost ?? 0) - 0.03043) < 1e-12);

  const text = formatCost(r);
  assert.match(text, /^Session 11111111-2222-3333-4444-555555555555, started 2026-01-05 10:00 UTC, 90 s/);
  assert.match(text, /^coordinator +claude-opus-5-5 +2 +5 +150 +4,000 +2,500 +90 s +0\.0238$/m);
  assert.match(text, /^Total +5 +10 +360 +14,000 +3,900 +90 s +0\.0304$/m);
  assert.match(text, /^400 cache write tokens do not say whether they are kept 5 minutes or 1 hour: priced as 5-minute writes/m);
  assert.match(text, /^The cost is an estimate from Anthropic's list prices of \d{4}-\d{2}-\d{2} /m);
});

test("a long Haiku prompt costs more, and a price that is not in the table is not guessed", () => {
  const short = tokensOf({ input_tokens: 1000, output_tokens: 1000 });
  assert.ok(Math.abs((priceOf("claude-haiku-5-5", short).cost ?? 0) - 0.0006) < 1e-12);
  const long = tokensOf({ input_tokens: 150_000, output_tokens: 1000 });
  assert.ok(Math.abs((priceOf("claude-haiku-5-5", long).cost ?? 0) - 0.0775) < 1e-12);
  assert.deepEqual(priceOf("claude-haiku-5-5", tokensOf({ input_tokens: 10, cache_read_input_tokens: 5000 })).unpriced, ["cacheRead"]);
  assert.equal(priceOf("claude-unknown-9", short).cost, undefined);

  const dir = mkdtempSync(join(tmpdir(), "wat-cost-"));
  const file = join(dir, "s.jsonl");
  write(file, [
    reply(0, "m1", "claude-haiku-5-5", { input_tokens: 10, output_tokens: 20, cache_read_input_tokens: 5000 }),
    reply(4, "m2", "claude-unknown-9", { input_tokens: 10, output_tokens: 20 }),
  ]);
  const text = formatCost(costReport(file));
  assert.match(text, /^coordinator +claude-unknown-9 +1 +10 +20 +0 +0 +4 s +\?$/m);
  assert.match(text, /^claude-unknown-9 \(coordinator\) has no price in the table: its tokens are not in the cost\. Add its list prices to PRICES/m);
  assert.match(text, /^claude-haiku-5-5 has no list price for cache reads in the table: 5,000 tokens are not in the cost\.$/m);
});

test("the session is the file given, else the newest one of the folder, else of the current folder", () => {
  const home = mkdtempSync(join(tmpdir(), "wat-cost-home-"));
  const project = join(home, "projects", "-work-my-site-v2");
  mkdirSync(project, { recursive: true });
  const old = join(project, "old.jsonl");
  const recent = join(project, "recent.jsonl");
  write(old, []);
  write(recent, []);
  utimesSync(old, new Date(T0 + 60_000), new Date(T0 + 60_000));
  utimesSync(recent, new Date(T0), new Date(T0));
  assert.equal(findSession(recent), recent);
  assert.equal(findSession(project), old);
  assert.equal(findSession(undefined, "/work/my-site.v2", home), old);
  assert.throws(() => findSession(undefined, "/elsewhere", home), /No Claude Code session for this folder in .*-elsewhere\. Run wat cost from the folder where you ran Claude Code, or give the session file\./);
});

test("wat cost prints the table, and says what to do when there is no session", () => {
  const out = spawnSync(process.execPath, [WAT, "cost", session()], { encoding: "utf8" });
  assert.equal(out.status, 0, out.stderr);
  assert.match(out.stdout, /^tom +claude-sonnet-5-5 +1 +4 +200 +10,000 +1,000 +30 s +0\.0055$/m);
  const missing = spawnSync(process.execPath, [WAT, "cost", "/no/such/session.jsonl"], { encoding: "utf8" });
  assert.equal(missing.status, 1);
  assert.match(missing.stderr, /does not exist\. Give a session file/);
});
