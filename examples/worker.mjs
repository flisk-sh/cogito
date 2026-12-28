// The two demos, live at https://cogito.flisk.si. Fake models only: no key, nothing typed is stored.
import { cogitoResponse } from "../server/cogito-server.mjs";
import { fakeModel } from "./model.mjs";
import { fakeModel as chatModel } from "./chat/models.mjs";
import { chatRoute } from "./chat/route.mjs";
import demoPage from "./web/index.html";
import chatPage from "./chat/web/index.html";
import client from "../client/cogito.mjs";
import missingPage from "./web/404.html";
import ogImage from "./web/og.png";

const file = (body, type) => new Response(body, { headers: { "content-type": `${type}; charset=utf-8` } });

export default {
  async fetch(req) {
    const { pathname } = new URL(req.url);
    if (req.method === "POST" && pathname === "/v1/cogito") {
      const body = (await req.json().catch(() => null)) ?? {};
      if (body.messages) return chatRoute(req, chatModel, undefined, body);
      return cogitoResponse(req, (emit, ctx) => fakeModel(emit, ctx, String(body.prompt ?? "hello").slice(0, 200)));
    }
    if (pathname === "/") return file(demoPage, "text/html");
    if (pathname === "/chat") return file(chatPage, "text/html");
    if (pathname === "/cogito.mjs") return file(client, "text/javascript");
    if (pathname === "/og.png") return new Response(ogImage, { headers: { "content-type": "image/png" } });
    return new Response(missingPage, { status: 404, headers: { "content-type": "text/html; charset=utf-8" } });
  },
};
