// Demo app: a fake "model" (no API key, no network) that streams cogito frames.
// Run: bun examples/server.mjs   then open http://localhost:8787
import { cogitoResponse } from "../server/cogito-server.mjs";
import { fakeModel } from "./model.mjs";
const here = new URL(".", import.meta.url);
Bun.serve({
  port: Number(process.env.PORT || 8787),
  async fetch(req) {
    const url = new URL(req.url);
    if (req.method === "POST" && url.pathname === "/v1/cogito") {
      const { prompt = "hello" } = await req.json().catch(() => ({}));
      return cogitoResponse(req, (emit, ctx) => fakeModel(emit, ctx, String(prompt).slice(0, 200)));
    }
    if (url.pathname === "/cogito.mjs") return new Response(Bun.file(new URL("../client/cogito.mjs", import.meta.url)), { headers: { "content-type": "text/javascript" } });
    if (url.pathname === "/") return new Response(Bun.file(new URL("web/index.html", here)), { headers: { "content-type": "text/html" } });
    return new Response("not found", { status: 404 });
  },
});
console.log(`cogito demo on http://localhost:${process.env.PORT || 8787}`);
