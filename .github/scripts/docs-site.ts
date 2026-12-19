#!/usr/bin/env node
/**
 * Prepares docs/ for Jekyll in the docs site workflow (.github/workflows/docs-site.yml), so
 * that a page reads the same on the site as on GitHub:
 * - a link that leads out of docs/ (an example, a script, the README) goes to that file on
 *   GitHub, since the site holds docs/ only;
 * - `{{` and `{%` stay as they are, where Jekyll would read them as Liquid (a workflow's
 *   `${{ secrets.NAME }}`).
 * In the repository the links stay relative, so that tests/links.test.ts keeps checking them.
 *
 *   node .github/scripts/docs-site.ts [docs folder] [repository URL]
 */
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

export const REPOSITORY = "https://github.com/pierridotite/web-agent-testers";
// Pictures and videos are shown from the file itself, other files on their GitHub page
const MEDIA = /\.(png|jpe?g|gif|svg|webp|mp4|webm)$/i;
// Fenced blocks, then inline code: a link there is an example, left as it is
const CODE = /^(```|~~~)[^\n]*\n[\s\S]*?^\1[^\n]*$|`[^`\n]*`/gm;

/** The GitHub address of a link of `page` that leaves the `docs` folder, or undefined to keep the link. */
function githubLink(link: string, page: string, docs: string, repository: string): string | undefined {
  if (/^([a-z][a-z0-9+.-]*:|\/|#)/i.test(link)) return undefined; // another site, the site's root, or this page
  const cut = link.search(/[?#]/);
  const path = cut < 0 ? link : link.slice(0, cut);
  const target = resolve(dirname(page), decodeURIComponent(path));
  const root = dirname(docs);
  if (target === docs || target.startsWith(docs + sep)) return undefined; // published with the site
  if (!target.startsWith(root + sep)) return undefined; // outside the repository: the link check reports it
  const kind = existsSync(target) && statSync(target).isDirectory() ? "tree" : MEDIA.test(target) ? "raw" : "blob";
  const file = relative(root, target).split(sep).map(encodeURIComponent).join("/");
  return `${repository}/${kind}/main/${file}${cut < 0 ? "" : link.slice(cut)}`;
}

/** One page of `docs`, ready for Jekyll, and how many of its links now go to GitHub. */
export function prepare(markdown: string, page: string, docs: string, repository = REPOSITORY): { markdown: string; links: number } {
  let links = 0;
  const to = (link: string): string => {
    const url = githubLink(link, page, docs, repository);
    if (url === undefined) return link;
    links++;
    return url;
  };
  // Markdown links and images, reference links, then the href, src and srcset of HTML
  const rewrite = (text: string): string =>
    text
      .replace(/(\]\(\s*<?)([^)\s>]+)(>?(?:\s+"[^"]*")?\s*\))/g, (_, before: string, link: string, after: string) => before + to(link) + after)
      .replace(/^(\s*\[[^\]]+\]:\s*<?)(\S+?)(>?(?:\s|$))/gm, (_, before: string, link: string, after: string) => before + to(link) + after)
      .replace(/\b((?:href|src)=")([^"]+)"/g, (_, before: string, link: string) => `${before}${to(link)}"`)
      .replace(/\b(srcset=")([^"]+)"/g, (_, before: string, list: string) => `${before}${list.replace(/(^|,)(\s*)([^\s,]+)/g, (__, comma: string, space: string, link: string) => comma + space + to(link))}"`);
  let out = "";
  let last = 0;
  for (const code of markdown.matchAll(CODE)) {
    out += rewrite(markdown.slice(last, code.index)) + code[0];
    last = code.index + code[0].length;
  }
  out += rewrite(markdown.slice(last));
  return { markdown: out.replace(/\{\{|\{%/g, (open) => `{{ "${open}" }}`), links };
}

function markdownFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return markdownFiles(path);
    return entry.name.endsWith(".md") ? [path] : [];
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const docs = resolve(process.argv[2] ?? "docs");
  const repository = process.argv[3] ?? REPOSITORY;
  for (const page of markdownFiles(docs)) {
    const before = readFileSync(page, "utf8");
    const { markdown, links } = prepare(before, page, docs, repository);
    if (markdown === before) continue;
    writeFileSync(page, markdown);
    console.log(`${relative(process.cwd(), page)}: ${links} link(s) to ${repository}`);
  }
}
