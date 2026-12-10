/**
 * Posts the summary as one comment on the pull request, and updates that same comment on each
 * push: it is found by a hidden marker. Skipped with a notice when there is no open pull
 * request for the commit, or when the token cannot comment (a pull request from a fork gets a
 * read-only token). It never fails the job: the summary is in the job summary as well.
 *
 *   node action/comment.ts <summary.md>
 *
 * Reads WAT_TOKEN, WAT_TESTS (part of the marker, so that two folders get two comments), and
 * GitHub's GITHUB_REPOSITORY, GITHUB_EVENT_PATH, GITHUB_SHA and GITHUB_API_URL.
 */
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export type Request = (method: string, path: string, body?: unknown) => Promise<{ status: number; data: any }>;

// GitHub refuses a comment longer than 65536 characters
const MAX_COMMENT = 60000;

/** Calls the GitHub REST API with a token. */
export function api(base: string, token: string): Request {
  return async (method, path, body) => {
    const res = await fetch(base + path, {
      method,
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        "User-Agent": "web-agent-testers",
        "X-GitHub-Api-Version": "2022-11-28",
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    let data: unknown = text;
    try {
      data = text ? JSON.parse(text) : undefined;
    } catch {
      // not JSON: keep the text
    }
    return { status: res.status, data };
  };
}

/** The pull request of this run: the event's own, or the open one whose head is the commit (deployment_status, push). */
export async function pullRequestOf(request: Request, repo: string, event: any, sha: string | undefined): Promise<number | undefined> {
  const number = event?.pull_request?.number ?? (event?.issue?.pull_request ? event.issue.number : undefined);
  if (typeof number === "number") return number;
  const commit = event?.deployment?.sha ?? event?.workflow_run?.head_sha ?? sha;
  if (!commit) return undefined;
  const { status, data } = await request("GET", `/repos/${repo}/commits/${commit}/pulls`);
  if (status !== 200 || !Array.isArray(data)) return undefined;
  return data.find((pr: { state?: string }) => pr.state === "open")?.number;
}

/** Updates the comment that starts with the marker, or creates it. */
export async function upsertComment(request: Request, repo: string, number: number, marker: string, summary: string): Promise<{ status: number; done: "created" | "updated" | "failed" }> {
  let text = summary;
  if (text.length > MAX_COMMENT) text = `${text.slice(0, text.lastIndexOf("\n", MAX_COMMENT))}\n\nThe summary is cut here: the job summary has all of it.\n`;
  const body = `${marker}\n${text}`;
  for (let page = 1; page <= 30; page++) {
    const list = await request("GET", `/repos/${repo}/issues/${number}/comments?per_page=100&page=${page}`);
    if (list.status !== 200 || !Array.isArray(list.data)) return { status: list.status, done: "failed" };
    const ours = list.data.find((c: { body?: unknown }) => typeof c.body === "string" && c.body.startsWith(marker));
    if (ours) {
      const res = await request("PATCH", `/repos/${repo}/issues/comments/${ours.id}`, { body });
      return { status: res.status, done: res.status === 200 ? "updated" : "failed" };
    }
    if (list.data.length < 100) break;
  }
  const res = await request("POST", `/repos/${repo}/issues/${number}/comments`, { body });
  return { status: res.status, done: res.status === 201 ? "created" : "failed" };
}

async function main(): Promise<void> {
  const env = process.env;
  const summary = readFileSync(process.argv[2] ?? "", "utf8");
  const repo = env.GITHUB_REPOSITORY;
  const notice = (message: string): void => console.log(`::notice title=web-agent-testers::${message}. The summary is in the job summary.`);
  if (!env.WAT_TOKEN || !repo) return notice("No token to comment with");
  const event = env.GITHUB_EVENT_PATH && existsSync(env.GITHUB_EVENT_PATH) ? JSON.parse(readFileSync(env.GITHUB_EVENT_PATH, "utf8")) : {};
  const request = api(env.GITHUB_API_URL ?? "https://api.github.com", env.WAT_TOKEN);
  const number = await pullRequestOf(request, repo, event, env.GITHUB_SHA);
  if (!number) return notice("No open pull request for this commit, so no comment");
  const marker = `<!-- web-agent-testers: ${(env.WAT_TESTS ?? "web-agent-testers/tests").replace(/-->/g, "")} -->`;
  const { status, done } = await upsertComment(request, repo, number, marker, summary);
  if (done !== "failed") return console.log(`Summary ${done} on pull request #${number}`);
  const head = event?.pull_request?.head?.repo?.full_name;
  if (head && head !== repo) return notice(`Pull request #${number} comes from a fork, whose token cannot comment`);
  if (status === 401 || status === 403 || status === 404) return notice(`The token cannot comment on pull request #${number} (HTTP ${status}): give the job "pull-requests: write" permission`);
  console.log(`::warning title=web-agent-testers::Could not comment on pull request #${number} (HTTP ${status}). The summary is in the job summary.`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((e: Error) => console.log(`::warning title=web-agent-testers::Could not comment: ${e.message}. The summary is in the job summary.`));
}
