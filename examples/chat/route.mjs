// POST /v1/cogito of the demo chat, shared by the local server and the deployed Worker.
import { cogitoResponse } from "../../server/cogito-server.mjs";

export async function chatRoute(req, model, options, body) {
  const { messages = [] } = body ?? (await req.json().catch(() => ({}))) ?? {};
  const clean = (Array.isArray(messages) ? messages : []).slice(-40)
    .filter((x) => x && (x.role === "user" || x.role === "assistant") && typeof x.content === "string")
    .map((x) => ({ role: x.role, content: x.content.slice(0, 8000) }));
  if (!clean.length || clean.at(-1).role !== "user") return new Response("messages must end with a user message", { status: 400 });
  return cogitoResponse(req, (emit, ctx) => model(clean, emit, ctx), options);
}
