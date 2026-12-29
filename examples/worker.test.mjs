// What a visitor and a crawler get from cogito.flisk.si.
import { expect, test } from "bun:test";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

// The Worker as wrangler.toml's rules load it: pages and the client as text, the picture as bytes. It is bundled, so the
// text does not replace the reader that other tests import.
const built = await Bun.build({
  entrypoints: [fileURLToPath(new URL("./worker.mjs", import.meta.url))],
  plugins: [{ name: "wrangler-rules", setup(build) {
    build.onLoad({ filter: /(\.html|client[\\/]cogito\.mjs)$/ }, async (a) => ({ contents: await Bun.file(a.path).text(), loader: "text" }));
    build.onLoad({ filter: /\.png$/ }, async (a) => ({ contents: `export default Uint8Array.fromBase64("${(await Bun.file(a.path).bytes()).toBase64()}");`, loader: "js" }));
  } }],
});
const out = join(mkdtempSync(join(tmpdir(), "cogito-")), "worker.mjs");
await Bun.write(out, built.outputs[0]);
const { default: worker } = await import(out);
const get = (path) => worker.fetch(new Request(`https://cogito.flisk.si${path}`));

test.each([["/", "https://cogito.flisk.si/"], ["/chat", "https://cogito.flisk.si/chat"]])("%s says what it is to a search engine", async (path, canonical) => {
  const html = await (await get(path)).text();
  expect(html).toMatch(/<html lang="en">/);
  expect(html).toMatch(/<title>Flisk [^<]+<\/title>/);
  expect(html).toContain('<meta name="description" content="');
  expect(html).toContain(`<link rel="canonical" href="${canonical}">`);
  expect(html).toContain('<meta property="og:image" content="https://cogito.flisk.si/og.png">');
});

test("the picture for a shared link is served", async () => {
  const res = await get("/og.png");
  expect([res.status, res.headers.get("content-type")]).toEqual([200, "image/png"]);
  expect((await res.arrayBuffer()).byteLength).toBeGreaterThan(1000);
});

test("a wrong address answers 404 with the shared header and a way back", async () => {
  const res = await get("/gel-no-such-page");
  expect(res.status).toBe(404);
  const html = await res.text();
  expect(html).toContain("https://flisk.si/assets/bar.js");
  expect(html).toContain('<a href="/">');
});

test("the front page says what the site is for before any script runs", async () => {
  const html = await (await get("/")).text();
  const text = html.replace(/<(script|style|title)[\s\S]*?<\/\1>/g, " ").replace(/<[^>]+>/g, " ");
  expect(text.split(/\s+/).filter(Boolean).length).toBeGreaterThanOrEqual(50);
  expect(html).toContain('href="/chat"');
});

test("what counts as finished is a button on the demo pages", async () => {
  const gel = await Bun.file(new URL("../docs/gel.json", import.meta.url)).json();
  expect(gel.finished.event).toEqual(["demo-send"]);
  for (const path of ["/", "/chat"]) expect(await (await get(path)).text()).toContain('data-flisk-event="demo-send"');
});

// A deploy fails, and is not rolled back, when a page lacks the text deploy.yml looks for.
test("the pages have the text the deploy checks for", async () => {
  const workflow = await Bun.file(fileURLToPath(new URL("../.github/workflows/deploy.yml", import.meta.url))).text();
  const checks = [...workflow.matchAll(/^ {8}(\/\S*) 200(?: (.+))?$/gm)];
  expect(checks.length).toBeGreaterThan(0);
  for (const [, path, text = ""] of checks) {
    const res = await get(path);
    expect(res.status).toBe(200);
    expect(await res.text()).toContain(text);
  }
});
