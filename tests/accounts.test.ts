// Test accounts: accounts.json names the variable of each field, and wat types the value without
// ever showing it: not in its output, the run log, the trace or the test, and masked on screenshots.
// Real browsers on the demo shop's sign-in page, driven by the wat commands.
import { test, after, before } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawn, spawnSync, type ChildProcess } from "node:child_process";
import { lstatSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium, devices } from "@playwright/test";
import { accountField, accountVariables, accountsProblems, readAccounts } from "../plugins/web-agent-testers/scripts/accounts.ts";
import { handle } from "../plugins/web-agent-testers/scripts/browser.ts";
import { RunLog, secretIn } from "../plugins/web-agent-testers/scripts/runlog.ts";

const ROOT = join(import.meta.dirname, "..");
const WAT = join(ROOT, "plugins/web-agent-testers/scripts/wat.ts");
const OUT = mkdtempSync(join(tmpdir(), "wat-accounts-"));
const RUNS = join(OUT, "runs", "nadia");
// Sam's made-up account in demo-site/account.js. The password needs encoding in an address.
const EMAIL = "sam+tea@example.test";
const PASSWORD = "Plum tea/42";
const ACCOUNTS = {
  shopper: { email: { env: "SHOP_EMAIL" }, password: { env: "SHOP_PASSWORD" } },
  regular: { email: { env: "REGULAR_EMAIL" }, password: { env: "REGULAR_PASSWORD" } },
};
let server: ChildProcess;
let url = "";

/** Every form a value could be written in: as typed, in capitals, and as in an address. */
function forms(value: string): string[] {
  const encoded = encodeURIComponent(value);
  return [value, value.toUpperCase(), encoded, encoded.replace(/%20/g, "+")];
}

function env(extra: Record<string, string> = {}): NodeJS.ProcessEnv {
  const { REGULAR_EMAIL: _, REGULAR_PASSWORD: __, WAT_VIDEO: ___, ...rest } = process.env;
  return { ...rest, WAT_OUT: OUT, SHOP_EMAIL: EMAIL, SHOP_PASSWORD: PASSWORD, ...extra };
}

function wat(...args: string[]): string {
  return execFileSync(process.execPath, [WAT, ...args, "--as", "nadia"], { env: env(), encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 120000 });
}

function filesUnder(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    const stat = lstatSync(path);
    return stat.isDirectory() ? filesUnder(path) : stat.isFile() ? [path] : [];
  });
}

/** How many pixels of each screenshot have the mask's colour, and that colour at given points. */
async function maskColour(files: string[], points: { x: number; y: number }[] = []): Promise<{ count: number; at: boolean[] }[]> {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    const out = [];
    for (const file of files) {
      out.push(
        await page.evaluate(
          async ({ png, points }) => {
            const image = new Image();
            image.src = `data:image/png;base64,${png}`;
            await image.decode();
            const canvas = document.createElement("canvas");
            canvas.width = image.width;
            canvas.height = image.height;
            const context = canvas.getContext("2d") as CanvasRenderingContext2D;
            context.drawImage(image, 0, 0);
            const data = context.getImageData(0, 0, canvas.width, canvas.height).data;
            const pink = (i: number): boolean => (data[i] as number) > 240 && (data[i + 1] as number) < 20 && (data[i + 2] as number) > 240;
            let count = 0;
            for (let i = 0; i < data.length; i += 4) if (pink(i)) count++;
            return { count, at: points.map((p) => pink((Math.round(p.y) * canvas.width + Math.round(p.x)) * 4)) };
          },
          { png: readFileSync(file).toString("base64"), points },
        ),
      );
    }
    return out;
  } finally {
    await browser.close();
  }
}

before(async () => {
  writeFileSync(join(OUT, "accounts.json"), JSON.stringify(ACCOUNTS, null, 2));
  server = spawn(process.execPath, [join(import.meta.dirname, "serve-demo.ts"), "0"], { stdio: ["ignore", "pipe", "inherit"] });
  url = await new Promise((ready) => server.stdout?.once("data", (line) => ready(/http:\S+/.exec(String(line))?.[0] ?? "")));
});

after(() => {
  try {
    wat("stop", "--all");
  } finally {
    server.kill();
  }
});

test("accounts.json holds names of variables: a value written in it is refused, never quoted", () => {
  assert.deepEqual(accountsProblems(ACCOUNTS), []);
  assert.deepEqual(accountVariables(ACCOUNTS), ["SHOP_EMAIL", "SHOP_PASSWORD", "REGULAR_EMAIL", "REGULAR_PASSWORD"]);
  const problems = accountsProblems({ shopper: { email: EMAIL, password: { env: "hunter2" }, pin: { env: "SHOP_PIN", value: "4321" } }, "Big Shop": {} });
  assert.deepEqual(problems, [
    'shopper.email is not { "env": "NAME" }: the file holds the names of environment variables, never values',
    'shopper.password: "env" is the name of an environment variable, in capitals, such as SHOP_PASSWORD',
    'shopper.pin: unknown key "value" (a field is { "env": "NAME" })',
    'account "Big Shop": a name is lowercase letters, digits, dashes and underscores',
    'account "Big Shop" is an object of fields, such as { "password": { "env": "SHOP_PASSWORD" } }',
  ]);
  for (const value of [EMAIL, "hunter2", "4321"]) assert.ok(!problems.join("\n").includes(value), value);

  // JSON.parse quotes the file in its message: wat does not
  const broken = join(OUT, "broken.json");
  writeFileSync(broken, '{ "shopper": { "password": hunter2 } }');
  assert.throws(() => readAccounts(broken), (e: Error) => e.message === `${broken} is not valid JSON: fix it in an editor`);
  writeFileSync(broken, '{ "a": 1 "hunter2": 2 }');
  assert.throws(() => readAccounts(broken), (e: Error) => e.message === `${broken} is not valid JSON (line 1 column 10): fix it in an editor`);
  assert.equal(readAccounts(join(OUT, "none.json")), undefined);
});

test("--account names an account and one of its fields", () => {
  assert.deepEqual(accountField(ACCOUNTS, "shopper.password", "accounts.json"), { account: "shopper", field: "password", env: "SHOP_PASSWORD" });
  assert.throws(() => accountField(ACCOUNTS, "shoper.password", "accounts.json"), /^Error: No account "shoper" in accounts\.json\. The accounts: shopper, regular$/);
  assert.throws(() => accountField(ACCOUNTS, "shopper", "accounts.json"), /^Error: --account takes an account and one of its fields: shopper\.email, shopper\.password$/);
  assert.throws(() => accountField(undefined, "shopper.email", "accounts.json"), /No test accounts: accounts\.json does not exist \("wat accounts" says how to write it\)/);
});

test("a secret is found and replaced in any case, also as written in an address", () => {
  const log = new RunLog({ url: "http://127.0.0.1:9/", outDir: mkdtempSync(join(tmpdir(), "wat-redact-")), device: "desktop", persona: { id: "unit" } });
  log.secrets.set("SHOP_EMAIL", EMAIL).set("SHOP_PASSWORD", PASSWORD);
  assert.equal(log.redact(`Hi SAM+TEA@Example.test /a?p=Plum%20tea%2f42&q=${encodeURIComponent(EMAIL)}`), "Hi [secret SHOP_EMAIL] /a?p=[secret SHOP_PASSWORD]&q=[secret SHOP_EMAIL]");
  assert.equal(secretIn(log.secrets, { action: { kind: "goto", path: "/a?p=plum+tea%2F42" } }), "SHOP_PASSWORD");
  assert.equal(secretIn(log.secrets, [{ text: "Signed in as SAM+TEA@EXAMPLE.TEST" }]), "SHOP_EMAIL");
  assert.equal(secretIn(log.secrets, { text: "Signed in as" }), undefined);
});

test("wat accounts lists each field's variable and whether it is set, never a value", () => {
  const empty = mkdtempSync(join(tmpdir(), "wat-no-accounts-"));
  const none = execFileSync(process.execPath, [WAT, "accounts"], { env: env({ WAT_OUT: empty }), encoding: "utf8" });
  assert.match(none, /^No test accounts: .*accounts\.json does not exist\.$/m);
  assert.match(none, /"shopper": \{ "email": \{ "env": "SHOP_EMAIL" \}/);

  const listed = spawnSync(process.execPath, [WAT, "accounts"], { env: env(), encoding: "utf8" });
  assert.equal(listed.status, 1, "a variable is not set");
  assert.match(listed.stdout, /^ {2}shopper: email SHOP_EMAIL \(set\), password SHOP_PASSWORD \(set\)$/m);
  assert.match(listed.stdout, /^ {2}regular: email REGULAR_EMAIL \(NOT SET\), password REGULAR_PASSWORD \(NOT SET\)$/m);
  assert.match(listed.stdout, /Type a field with: wat fill N --account shopper\.email/);
  assert.match(listed.stderr, /2 variable\(s\) not set: set them in the environment wat runs in/);
  for (const value of [...forms(EMAIL), ...forms(PASSWORD)]) assert.ok(!(listed.stdout + listed.stderr).includes(value));
});

test("an address with a password in it is refused before a browser starts", () => {
  assert.throws(() => wat("start", "http://sam:secret@127.0.0.1:9/"), /The address holds a user name or password, which wat would print and log/);
});

test("while WAT_VIDEO films the screen, a secret is not typed", async () => {
  const before = process.env.WAT_VIDEO;
  process.env.WAT_VIDEO = "1";
  try {
    const fill = { n: 5, text: { param: "SHOP_PASSWORD" }, params: [{ name: "SHOP_PASSWORD", secret: true }], values: { SHOP_PASSWORD: PASSWORD } };
    await assert.rejects(handle({} as never, { do: "fill", args: fill }), /WAT_VIDEO=1 films the screen, and a video cannot hide a secret/);
  } finally {
    if (before === undefined) delete process.env.WAT_VIDEO;
    else process.env.WAT_VIDEO = before;
  }
});

test("a test account signs in: wat types its values and shows them nowhere", () => {
  const shown = [wat("start", `${url}signin.html`), wat("fill", "5", "--account", "shopper.email"), wat("fill", "7", "--account", "shopper.password"), wat("click", "8")];
  assert.match(shown[1] as string, /^\[5\] textbox "Email" value "\[secret SHOP_EMAIL\]"/m);
  assert.match(shown[2] as string, /^\[7\] field "Password" value "\(hidden\)"/m);
  assert.match(shown[3] as string, /^\[4\] text "Signed in as \[secret SHOP_EMAIL\]"$/m);
  // A check on the address the page shows, or on a text that holds it, would write it in the trace
  assert.throws(() => wat("expect", "visible", "4"), /Element 4 shows the value of SHOP_EMAIL: a test cannot find it by that/);
  assert.throws(() => wat("expect", "visible", "Signed in as SAM+TEA@EXAMPLE.TEST"), /would write the value of SHOP_EMAIL in the trace/);
  assert.throws(() => wat("goto", `/account.html?u=${encodeURIComponent(EMAIL)}`), /would write the value of SHOP_EMAIL in the trace/);
  assert.throws(() => wat("fill", "5", "--account", "regular.email"), /Set REGULAR_EMAIL in the environment first: it holds the email of the test account regular/);
  shown.push(wat("expect", "visible", "5"), wat("save", "sign-in"));
  for (const output of shown) for (const value of [...forms(EMAIL), ...forms(PASSWORD)]) assert.ok(!output.includes(value), output);

  const trace = JSON.parse(readFileSync(join(OUT, "traces", "nadia-sign-in.trace.json"), "utf8"));
  assert.deepEqual(trace.params, [
    { name: "SHOP_EMAIL", secret: true, description: "the email of the test account shopper" },
    { name: "SHOP_PASSWORD", secret: true, description: "the password of the test account shopper" },
  ]);
  assert.deepEqual(trace.steps[1].action, { kind: "fill", target: { role: "textbox", name: "Email" }, text: { param: "SHOP_EMAIL" } });
  assert.deepEqual(trace.steps[2].action, { kind: "fill", target: { label: "Password" }, text: { param: "SHOP_PASSWORD" } });
  assert.deepEqual(trace.steps[3].checkpoints, [{ id: "s4-visible-1", check: { kind: "visible", target: { role: "button", name: "Sign out" } } }]);
  const spec = readFileSync(join(OUT, "tests", "nadia-sign-in.spec.ts"), "utf8");
  assert.ok(spec.includes('.fill(param("SHOP_EMAIL"));') && spec.includes('.fill(param("SHOP_PASSWORD"));'));

  // The run log keeps the account and the variable's name, and what the tester typed, redacted
  const log = readFileSync(join(RUNS, "log.jsonl"), "utf8").trim().split("\n").map((line) => JSON.parse(line));
  assert.deepEqual(log[1].args, { n: 5, text: { param: "SHOP_EMAIL" }, account: "shopper.email" });
  assert.equal(log[3].target, '[8] button "Sign in"');
  assert.equal(log[4].target, '[4] text "Signed in as [secret SHOP_EMAIL]"');
  assert.deepEqual(log[5].args, { what: "visible", value: "Signed in as [secret SHOP_EMAIL]" });
});

test("the screenshots hide the typed fields and the address the page shows", async () => {
  // Where the two fields are on Desktop Chrome, from the same page in the same window
  const browser = await chromium.launch();
  const page = await browser.newPage({ ...devices["Desktop Chrome"] });
  await page.goto(`${url}signin.html`);
  const centre = async (label: string): Promise<{ x: number; y: number }> => {
    const box = (await page.getByLabel(label, { exact: true }).boundingBox()) as { x: number; y: number; width: number; height: number };
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };
  const fields = [await centre("Email"), await centre("Password")];
  await browser.close();

  // 001: the empty form, 002: the email typed, 003: the password too, 004: the account page
  const [empty, email, both, account] = await maskColour(["001.png", "002.png", "003.png", "004.png"].map((f) => join(RUNS, f)), fields);
  assert.deepEqual(empty, { count: 0, at: [false, false] }, "nothing to hide before a secret is typed");
  assert.deepEqual(email?.at, [true, false]);
  assert.deepEqual(both?.at, [true, true]);
  assert.ok((both?.count ?? 0) > (email?.count ?? 0) && (email?.count ?? 0) > 10000);
  assert.ok((account?.count ?? 0) > 1000, "the address in Signed in as ... is hidden");
});

test("no value is in any file wat wrote, screenshots included", () => {
  const files = filesUnder(OUT);
  for (const kind of ["log.jsonl", "run.json", ".trace.json", ".spec.ts", ".png"]) assert.ok(files.some((f) => f.endsWith(kind)), `a ${kind} file was written`);
  for (const file of files) {
    const bytes = readFileSync(file);
    for (const value of [...forms(EMAIL), ...forms(PASSWORD)]) assert.ok(!bytes.includes(value), `${file} holds a value`);
  }
});
