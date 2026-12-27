import { test, expect } from "bun:test";
import { cogito, COGITO_TYPE } from "./cogito.mjs";

const frames = [{ h: { v: 1, id: "r1", lvl: 1, ret: "none" } }, { s: "thinking" }, { t: "Hi" }, { a: "Hi!" }, { d: 1 }];
const nd = (xs) => xs.map((x) => JSON.stringify(x)).join("\n") + "\n";
const reply = (body, type = COGITO_TYPE, status = 200) => async () => new Response(body, { status, headers: { "content-type": type } });
const collect = async (fetchImpl) => { const o = []; for await (const f of cogito("https://example.test/", {}, { fetchImpl })) o.push(f); return o; };

test("yields every frame, unknown ones too", async () => {
  const sent = [frames[0], { z: 1 }, ...frames.slice(1)];
  expect(await collect(reply(nd(sent)))).toEqual(sent);
});
test("reads a body that arrives byte by byte and has no async iterator (Safari before 27)", async () => {
  const bytes = new TextEncoder().encode(nd([frames[0], { t: "é" }, { d: 1 }]));
  const real = new ReadableStream({ start(c) { for (const b of bytes) c.enqueue(Uint8Array.of(b)); c.close(); } });
  const fetchImpl = async () => ({ ok: true, status: 200, headers: new Headers({ "content-type": COGITO_TYPE }), body: { getReader: () => real.getReader() } });
  expect(await collect(fetchImpl)).toEqual([frames[0], { t: "é" }, { d: 1 }]);
});
test("refuses what is not a whole cogito stream", async () => {
  await expect(collect(reply(nd(frames.slice(0, 3))))).rejects.toThrow("without a done");
  await expect(collect(reply("", COGITO_TYPE))).rejects.toThrow("without a done");
  await expect(collect(reply(nd(frames.slice(1))))).rejects.toThrow("not hello");
  await expect(collect(reply("<html>", "text/html"))).rejects.toThrow("did not answer with cogito");
  await expect(collect(reply("", "text/plain", 500))).rejects.toThrow("HTTP 500");
});
