import { test, expect } from "bun:test";
import { cogito } from "./cogito.mjs";
const nd = (xs) => xs.map((x) => JSON.stringify(x)).join("\n") + "\n";
const frames = [{ h: { v: 1, id: "r1", lvl: 1, ret: "none" } }, { s: "thinking" }, { t: "Hi" }, { t: "!" }, { d: 1 }];
const server = (handler) => Bun.serve({ port: 0, fetch: handler });
const collect = async (it) => { const o = []; for await (const f of it) o.push(f); return o; };

test("ndjson", async () => {
  const s = server(() => new Response(nd(frames), { headers: { "content-type": "application/vnd.flisk.cogito+ndjson" } }));
  expect(await collect(cogito(`http://localhost:${s.port}/`, {}))).toEqual(frames); s.stop();
});
test("falls back from 415 to sse", async () => {
  const s = server((req) => req.headers.get("accept").includes("cogito+ndjson")
    ? new Response("no", { status: 415 })
    : new Response(frames.map((f) => `data: ${JSON.stringify(f)}\n\n`).join(""), { headers: { "content-type": "text/event-stream" } }));
  expect(await collect(cogito(`http://localhost:${s.port}/`, {}))).toEqual(frames); s.stop();
});
test("incomplete stream throws", async () => {
  const s = server(() => new Response(nd(frames.slice(0, 3)), { headers: { "content-type": "application/vnd.flisk.cogito+ndjson" } }));
  await expect(collect(cogito(`http://localhost:${s.port}/`, {}))).rejects.toThrow("without a done");
  s.stop();
});

test("reads a body that has no async iterator (Safari before 27), with one request", async () => {
  let posts = 0;
  const fetchImpl = async () => {
    posts++;
    const real = new Response(nd(frames)).body;
    return { ok: true, status: 200, headers: new Headers({ "content-type": "application/vnd.flisk.cogito+ndjson" }), body: { getReader: () => real.getReader() } };
  };
  expect(await collect(cogito("https://example.test/", {}, { fetchImpl }))).toEqual(frames);
  expect(posts).toBe(1);
});
test("an already aborted signal sends nothing", async () => {
  let posts = 0;
  await expect(collect(cogito("https://example.test/", {}, { signal: AbortSignal.abort(), fetchImpl: async () => { posts++; return new Response(""); } }))).rejects.toThrow();
  expect(posts).toBe(0);
});
