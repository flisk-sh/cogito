// cogito server helper, draft 0. Zero dependencies, Web-standard Request/Response
// (runs on Bun, Cloudflare Workers, Deno, Node 18+).
//   return cogitoResponse(req, async (emit, ctx) => { emit({ s: "thinking" }); ... emit({ t: "Hi" }); });
const TYPE = "application/vnd.flisk.cogito+ndjson";
const enc = new TextEncoder();

export function cogitoResponse(req, run, { maxLevel = 2, retention = "none", id } = {}) {
  const asked = Number.parseInt(req.headers.get("cogito-level") ?? "1", 10);
  const level = Math.min(Number.isNaN(asked) ? 1 : Math.max(asked, 0), maxLevel);
  const runId = id ?? "r_" + crypto.randomUUID().slice(0, 8);
  const ctl = new AbortController();
  req.signal?.addEventListener("abort", () => ctl.abort());

  const stream = new ReadableStream({
    async start(c) {
      const send = (f) => { if (!ctl.signal.aborted) c.enqueue(enc.encode(JSON.stringify(f) + "\n")); };
      const emit = (f) => {
        if ("p" in f && level < 1) return;                  // steps need level 1
        if ("r" in f && level < 2) return;                  // reasoning needs level 2
        if ("h" in f || "d" in f || "e" in f) return;       // reserved for the helper
        send(f);
      };
      send({ h: { v: 1, id: runId, lvl: level, ret: retention } });
      try { await run(emit, { level, signal: ctl.signal, request: req }); send({ d: 1 }); }
      catch (err) { send({ e: { c: err?.code ?? "internal", m: String(err?.message ?? err) } }); }
      try { c.close(); } catch {}
    },
    cancel() { ctl.abort(); },
  });
  return new Response(stream, { headers: { "content-type": TYPE, "cache-control": "no-store", "x-accel-buffering": "no", vary: "Cogito-Level" } });
}
