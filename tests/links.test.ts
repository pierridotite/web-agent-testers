// Every relative link, image and anchor in the repository's markdown files must lead
// somewhere: a file or folder of the repository, and a heading or id of that page.
// Offline: links to other sites are not fetched.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";

const ROOT = join(import.meta.dirname, "..");
const SKIP = new Set([".git", ".claude", "node_modules", "test-results", "playwright-report", "web-agent-testers"]);

function markdownFiles(dir = ROOT): string[] {
  return readdirSync(dir).flatMap((name) => {
    if (SKIP.has(name)) return [];
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return markdownFiles(path);
    return name.endsWith(".md") ? [path] : [];
  });
}

/** The page without its code blocks (and without inline code too, when `inline`): a link there is only an example. */
function withoutCode(markdown: string, inline = true): string {
  const blocks = markdown.replace(/^(```|~~~)[^\n]*\n[\s\S]*?^\1[^\n]*$/gm, "");
  return inline ? blocks.replace(/`[^`\n]*`/g, "") : blocks;
}

/** Link targets of a page: markdown links and images, and the href, src and srcset of its HTML. */
function linksOf(markdown: string): string[] {
  const text = withoutCode(markdown);
  const found: string[] = [];
  for (const m of text.matchAll(/\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g)) found.push(m[1] as string);
  for (const m of text.matchAll(/^\s*\[[^\]]+\]:\s*<?(\S+?)>?(?:\s|$)/gm)) found.push(m[1] as string);
  for (const m of text.matchAll(/\b(?:href|src)="([^"]+)"/g)) found.push(m[1] as string);
  for (const m of text.matchAll(/\bsrcset="([^"]+)"/g)) found.push(...(m[1] as string).split(",").map((s) => s.trim().split(/\s+/)[0] as string));
  return found.filter((link) => !/^[a-z][a-z0-9+.-]*:/i.test(link));
}

/** The anchors GitHub gives the headings of a page (with -1, -2 for repeats), and its HTML ids. */
function anchorsOf(markdown: string): Set<string> {
  const anchors = new Set<string>();
  const seen = new Map<string, number>();
  for (const m of withoutCode(markdown, false).matchAll(/^#{1,6}\s+(.+?)\s*#*\s*$/gm)) {
    const slug = (m[1] as string)
      .replace(/<[^>]+>/g, "")
      .replace(/`/g, "")
      .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s_-]/gu, "")
      .replace(/\s/g, "-");
    const count = seen.get(slug) ?? 0;
    seen.set(slug, count + 1);
    anchors.add(count ? `${slug}-${count}` : slug);
  }
  for (const m of markdown.matchAll(/\b(?:id|name)="([^"]+)"/g)) anchors.add(m[1] as string);
  return anchors;
}

/** What is wrong with one link of a page, or undefined if it leads somewhere. */
function brokenLink(page: string, link: string): string | undefined {
  const [path = "", anchor] = link.split("#", 2);
  const target = path ? resolve(dirname(page), decodeURIComponent(path.split("?")[0] as string)) : page;
  if (!target.startsWith(ROOT)) return "leaves the repository";
  if (!existsSync(target)) return "no such file";
  if (anchor && target.endsWith(".md") && !anchorsOf(readFileSync(target, "utf8")).has(decodeURIComponent(anchor))) return `no heading #${anchor}`;
  return undefined;
}

test("GitHub's anchors for headings", () => {
  const anchors = anchorsOf("# Quick start\n## What it does?\n## What it does?\n### `wat` and [ECR](x.md)\n```\n# not a heading\n```\n");
  assert.deepEqual([...anchors], ["quick-start", "what-it-does", "what-it-does-1", "wat-and-ecr"]);
});

test("links in code are examples, not links", () => {
  assert.deepEqual(linksOf("See [a](a.md), `[b](b.md)`, <img src=\"c.png\"> and\n```\n[d](d.md)\n```\n[e](https://x.dev)"), ["a.md", "c.png"]);
});

test("a link to a missing file or heading is found", () => {
  const readme = join(ROOT, "README.md");
  assert.equal(brokenLink(readme, "docs/no-such-page.md"), "no such file");
  assert.equal(brokenLink(readme, "CONTRIBUTING.md#no-such-heading"), "no heading #no-such-heading");
  assert.equal(brokenLink(readme, "CONTRIBUTING.md#pull-requests"), undefined);
  assert.equal(brokenLink(readme, "../outside.md"), "leaves the repository");
});

test("every relative link of the markdown files leads somewhere", () => {
  const files = markdownFiles();
  const links = files.flatMap((file) => linksOf(readFileSync(file, "utf8")).map((link) => [file, link] as const));
  assert.ok(links.length > 20, `only ${links.length} links found: the link patterns no longer match`);
  const broken = links.flatMap(([file, link]) => {
    const problem = brokenLink(file, link);
    return problem ? [`${relative(ROOT, file)}: ${link} (${problem})`] : [];
  });
  assert.deepEqual(broken, []);
});
