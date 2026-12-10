/**
 * Serves demo-site/ on 127.0.0.1 for the tests and for trying the plugin.
 *   node tests/serve-demo.ts [port] [--bug <id>[,<id>]]
 * The port is 4173 by default; 0 picks a free port and prints it.
 * --bug switches seeded bugs (bench/bugs.json) on for every page served, with nothing in the
 * address: the benchmark replays the compiled tests, as they are, against such a server.
 */
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { extname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const ROOT = resolve(fileURLToPath(import.meta.url), "../../demo-site");
const TYPES: Record<string, string> = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript" };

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
  const server = createServer(async (req, res) => {
    const path = normalize(decodeURIComponent(new URL(req.url ?? "/", "http://x").pathname)).replace(/^(\.\.[/\\])+/, "");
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
