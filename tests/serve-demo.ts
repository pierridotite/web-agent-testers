/**
 * Serves demo-site/ on 127.0.0.1 for the tests and for trying the plugin.
 *   node tests/serve-demo.ts [port] [--bug <id>[,<id>]]
 * The port is 4173 by default; 0 picks a free port and prints it.
 * --bug switches seeded bugs (bench/bugs.json) on for every page served, with nothing in the
 * address: the benchmark replays the compiled tests, as they are, against such a server.
 *
 * One made-up account of the sign-in page also asks for a one-time code. This server plays the
 * mail service, with a test mailbox in its memory: a stand-in for a mail catcher such as Mailpit,
 * never a real inbox.
 *   POST /api/send-code   {"email"}          makes a code for that address and puts it in the mailbox
 *   POST /api/check-code  {"email","code"}   204 when it is a code made for that address, unused and
 *                                            under 10 minutes old (it is then used up), 403 if not
 *   GET  /test-mailbox/latest                the newest message nobody read yet, as JSON, marked read;
 *                                            the newest of all once every message was read; 404 if none
 * Reading marks a message so that two tests signing in at the same time each get their own code.
 */
import { randomInt } from "node:crypto";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { extname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const ROOT = resolve(fileURLToPath(import.meta.url), "../../demo-site");
const TYPES: Record<string, string> = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript" };
const CODE_LIFETIME = 10 * 60 * 1000;

/**
 * The made-up accounts of the sign-in page (demo-site/account.js), as the example tests read them
 * from the environment, and the command that prints the newest one-time code of this mailbox. The
 * scripts that replay the examples give them; CI gives them in .github/workflows/ci.yml.
 */
export const DEMO_ACCOUNTS: Record<string, string> = {
  SHOP_EMAIL: "sam+tea@example.test",
  SHOP_PASSWORD: "Plum tea/42",
  REGULAR_EMAIL: "robin@example.test",
  REGULAR_PASSWORD: "Rooibos+7 evenings",
  REGULAR_CODE_COMMAND: `node "${resolve(fileURLToPath(import.meta.url), "../demo-mailbox.ts")}"`,
};

interface Message {
  to: string;
  subject: string;
  text: string;
  at: string;
  read: boolean;
}

/** The body of a small JSON request, or undefined when it is not one. */
async function json(req: IncomingMessage): Promise<Record<string, unknown> | undefined> {
  let body = "";
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 2000) return undefined;
  }
  try {
    const value = JSON.parse(body) as unknown;
    return value !== null && typeof value === "object" ? (value as Record<string, unknown>) : undefined;
  } catch {
    return undefined;
  }
}

/** The ids of the seeded bugs, from the benchmark's catalogue. */
export function seededBugs(): string[] {
  return (JSON.parse(readFileSync(resolve(ROOT, "../bench/bugs.json"), "utf8")) as { bugs: { id: string }[] }).bugs.map((b) => b.id);
}

/** Serves the demo shop, or another copy of it (`root`), such as one changed by a test, with seeded bugs on if given. */
export function serveDemo(port: number, options: { root?: string; bugs?: string[] } = {}): Promise<Server> {
  const root = options.root ?? ROOT;
  const bugs = options.bugs ?? [];
  const unknown = bugs.filter((id) => !seededBugs().includes(id));
  if (unknown.length) return Promise.reject(new Error(`Unknown seeded bug: ${unknown.join(", ")}. The ids are in bench/bugs.json`));
  // shop.js reads this tag as it reads ?bug= in the address
  const tag = `<meta name="seeded-bugs" content="${bugs.join(",")}">\n</head>`;
  const mailbox: Message[] = [];
  const codes = new Map<string, Map<string, number>>(); // address -> code -> end of its life
  const address = (value: unknown): string => String(value ?? "").trim().toLowerCase();

  /** Answers a request of the mail service or the mailbox. False when it is for a file instead. */
  async function api(req: IncomingMessage, res: ServerResponse, path: string): Promise<boolean> {
    if (req.method === "POST" && path === "/api/send-code") {
      const to = address((await json(req))?.email);
      if (!to) {
        res.writeHead(400).end();
        return true;
      }
      const code = String(randomInt(1000000)).padStart(6, "0");
      const mine = codes.get(to) ?? new Map<string, number>();
      mine.set(code, Date.now() + CODE_LIFETIME);
      codes.set(to, mine);
      mailbox.push({ to, subject: "Your Pebble Tea sign-in code", text: `Your code is ${code}. It works once, for 10 minutes.`, at: new Date().toISOString(), read: false });
      res.writeHead(204).end();
      return true;
    }
    if (req.method === "POST" && path === "/api/check-code") {
      const body = await json(req);
      const mine = codes.get(address(body?.email));
      const code = String(body?.code ?? "").trim();
      const ok = (mine?.get(code) ?? 0) > Date.now();
      mine?.delete(code); // a code works once
      res.writeHead(ok ? 204 : 403).end();
      return true;
    }
    if (req.method === "GET" && path === "/test-mailbox/latest") {
      // The newest unread one, so that two sign-ins at once each get their own code; once all are
      // read, the newest again, so that a tester whose command failed after reading can retry
      const message = mailbox.findLast((m) => !m.read) ?? mailbox[mailbox.length - 1];
      if (!message) {
        res.writeHead(404, { "Content-Type": "text/plain" }).end("The test mailbox is empty");
        return true;
      }
      message.read = true;
      const { read: _, ...shown } = message;
      res.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify(shown));
      return true;
    }
    return false;
  }

  const server = createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", "http://x");
    if (await api(req, res, url.pathname)) return;
    const path = normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, "");
    const file = join(root, path === "/" ? "index.html" : path);
    if (!file.startsWith(root)) return void res.writeHead(403).end();
    try {
      const body = await readFile(file);
      const seeded = bugs.length > 0 && extname(file) === ".html";
      res.writeHead(200, { "Content-Type": TYPES[extname(file)] ?? "application/octet-stream" }).end(seeded ? body.toString("utf8").replace(/<\/head>/i, tag) : body);
    } catch {
      res.writeHead(404, { "Content-Type": "text/plain" }).end("Not found");
    }
  });
  return new Promise((ok) => server.listen(port, "127.0.0.1", () => ok(server)));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { positionals, values } = parseArgs({ allowPositionals: true, options: { bug: { type: "string" } } });
  const bugs = values.bug ? values.bug.split(",") : [];
  const server = await serveDemo(Number(positionals[0] ?? 4173), { bugs }).catch((e: Error) => {
    console.error(e.message);
    process.exit(1);
  });
  console.log(`demo shop on http://127.0.0.1:${(server.address() as AddressInfo).port}/${bugs.length ? ` with the seeded bugs ${bugs.join(", ")}` : ""}`);
}
