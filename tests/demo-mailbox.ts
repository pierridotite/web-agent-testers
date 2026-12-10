/**
 * The one-time code command of the demo shop: prints the code in the newest message of the demo
 * server's test mailbox (tests/serve-demo.ts), and nothing else.
 *   node tests/demo-mailbox.ts [address of the shop]   (default: $BASE_URL, else http://127.0.0.1:4173)
 *
 * An account field { "env": "REGULAR_CODE_COMMAND", "command": true } names the variable that holds
 * this command: wat runs it when a tester types the code, and the compiled test runs it again at
 * replay. For a real site, the same kind of command reads a mail catcher such as Mailpit.
 */
const shop = process.argv[2] ?? process.env.BASE_URL ?? "http://127.0.0.1:4173";
const response = await fetch(new URL("/test-mailbox/latest", shop));
if (!response.ok) {
  console.error(`No message in the test mailbox of ${shop} (HTTP ${response.status})`);
  process.exit(1);
}
const { text } = (await response.json()) as { text: string };
const code = /\b\d{6}\b/.exec(text)?.[0];
if (!code) {
  console.error("The newest message of the test mailbox holds no code");
  process.exit(1);
}
console.log(code);
