// cogito server helper, draft 0. Zero dependencies, Web-standard Request/Response
// (runs on Bun, Cloudflare Workers, Deno, Node 18+).
//   return cogitoResponse(req, async (emit, ctx) => { emit({ s: "thinking" }); ... emit({ t: "Hi" }); });
const MEDIA = { ndjson: "application/vnd.flisk.cogito+ndjson", sse: "text/event-stream" };
const enc = new TextEncoder();

function negotiate(accept) {
  if (!accept) return "ndjson";
  const ranked = accept.split(",").map((part, i) => {
    const [type, ...params] = part.trim().split(";");
    const q = params.map((p) => p.trim()).find((p) => p.startsWith("q="));
    return { type: type.trim(), q: q ? Number(q.slice(2)) : 1, i };
  }).sort((a, b) => b.q - a.q || a.i - b.i);
  for (const { type } of ranked) {
    if (type === "*/*") return "ndjson";
    const fmt = Object.keys(MEDIA).find((k) => MEDIA[k] === type);
    if (fmt) return fmt;
  }
  return null;
}

// Compression: gzip when the client accepts it, sync-flushed after every frame so each frame leaves at once. br and zstd are
// not offered: flushed per frame they made real text larger (docs/bench/RESULTS.md).
// Needs node:zlib (Bun, Node, Workers with nodejs_compat); without it the stream is sent as is.
let zlib = null;
try { zlib = await import("node:zlib"); } catch { /* no node:zlib on this runtime */ }
const acceptsGzip = (header) => !!zlib?.createGzip && (header ?? "").split(",").some((s) => {
  const [name, q] = s.split(";").map((x) => x.trim().toLowerCase());
  return name === "gzip" && q !== "q=0";
});

const encode = (fmt, frame) => enc.encode(fmt === "sse" ? `data: ${JSON.stringify(frame)}\n\n` : JSON.stringify(frame) + "\n");

export function cogitoResponse(req, run, { maxLevel = 2, retention = "none", id, compress = true } = {}) {
  const fmt = negotiate(req.headers.get("accept"));
  if (!fmt) return new Response("cogito: supported types: " + Object.values(MEDIA).join(", "), { status: 406 });
  const asked = Number.parseInt(req.headers.get("cogito-level") ?? "1", 10);
  const level = Math.min(Number.isNaN(asked) ? 1 : Math.max(asked, 0), maxLevel);
  const runId = id ?? "r_" + crypto.randomUUID().slice(0, 8);
  const gzip = compress && acceptsGzip(req.headers.get("accept-encoding"));
  const ctl = new AbortController();
  req.signal?.addEventListener("abort", () => ctl.abort());

  const stream = new ReadableStream({
    async start(c) {
      const z = gzip ? zlib.createGzip() : null;
      if (z) { z.on("data", (d) => { if (!ctl.signal.aborted) c.enqueue(new Uint8Array(d)); }); z.on("error", () => ctl.abort()); }
      const write = (bytes) => { if (ctl.signal.aborted) return; if (z) { z.write(bytes); z.flush(zlib.constants.Z_SYNC_FLUSH); } else c.enqueue(bytes); };
      const send = (f) => write(encode(fmt, f));
      const emit = (f) => {
        const k = Object.keys(f)[0];
        if (k === "p" && level < 1) return;       // steps need level 1
        if (k === "r" && level < 2) return;       // reasoning needs level 2
        if (k === "h" || k === "d" || k === "e") return; // reserved for the helper
        send(f);
      };
      send({ h: { v: 1, id: runId, lvl: level, ret: retention, fmt } });
      try { await run(emit, { level, signal: ctl.signal, request: req }); send({ d: 1 }); }
      catch (err) { send({ e: { c: err?.code ?? "internal", m: String(err?.message ?? err) } }); }
      if (z) await new Promise((r) => { z.on("end", r); z.on("close", r); z.end(); });
      try { c.close(); } catch {}
    },
    cancel() { ctl.abort(); },
  });
  return new Response(stream, { headers: { "content-type": MEDIA[fmt], "cache-control": "no-store", "x-accel-buffering": "no", vary: "Accept, Accept-Encoding, Cogito-Level", ...(gzip ? { "content-encoding": "gzip" } : {}) } });
}
