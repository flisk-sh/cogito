// Standalone demo chat on cogito. Fake model by default; set ANTHROPIC_API_KEY for a real one.
//   bun examples/chat/server.mjs   ->  http://localhost:8788
import { chatRoute } from "./route.mjs";
import { fakeModel, anthropicModel, openrouterModel } from "./models.mjs";

const model = process.env.OPENROUTER_API_KEY
  ? openrouterModel({ apiKey: process.env.OPENROUTER_API_KEY, model: process.env.OPENROUTER_MODEL })
  : process.env.ANTHROPIC_API_KEY
  ? anthropicModel({ apiKey: process.env.ANTHROPIC_API_KEY, model: process.env.COGITO_MODEL, thinking: process.env.COGITO_THINKING === "1", baseUrl: process.env.ANTHROPIC_BASE_URL })
  : fakeModel;

export function handle(req, m = model) {
  const url = new URL(req.url);
  if (req.method === "POST" && url.pathname === "/v1/cogito") {
    return chatRoute(req, m);
  }
  if (url.pathname === "/cogito.mjs") return new Response(Bun.file(new URL("../../client/cogito.mjs", import.meta.url)), { headers: { "content-type": "text/javascript" } });
  if (url.pathname === "/") return new Response(Bun.file(new URL("web/index.html", import.meta.url)), { headers: { "content-type": "text/html" } });
  return new Response("not found", { status: 404 });
}

if (import.meta.main) {
  const port = Number(process.env.PORT || 8788);
  Bun.serve({ port, fetch: (req) => handle(req) });
  console.log(`cogito chat on http://localhost:${port} (${process.env.OPENROUTER_API_KEY ? "OpenRouter" : process.env.ANTHROPIC_API_KEY ? "Anthropic" : "fake model"})`);
}
