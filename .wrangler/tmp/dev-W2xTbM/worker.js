var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// server/cogito-server.mjs
var TYPE = "application/vnd.flisk.cogito+ndjson";
var enc = new TextEncoder();
function cogitoResponse(req, run, { maxLevel = 2, retention = "none", id } = {}) {
  const asked = Number.parseInt(req.headers.get("cogito-level") ?? "1", 10);
  const level = Math.min(Number.isNaN(asked) ? 1 : Math.max(asked, 0), maxLevel);
  const runId = id ?? "r_" + crypto.randomUUID().slice(0, 8);
  const ctl = new AbortController();
  req.signal?.addEventListener("abort", () => ctl.abort());
  const stream = new ReadableStream({
    async start(c) {
      const send = /* @__PURE__ */ __name((f) => {
        if (!ctl.signal.aborted) c.enqueue(enc.encode(JSON.stringify(f) + "\n"));
      }, "send");
      const emit = /* @__PURE__ */ __name((f) => {
        if ("p" in f && level < 1) return;
        if ("r" in f && level < 2) return;
        if ("h" in f || "d" in f || "e" in f) return;
        send(f);
      }, "emit");
      send({ h: { v: 1, id: runId, lvl: level, ret: retention } });
      try {
        await run(emit, { level, signal: ctl.signal, request: req });
        send({ d: 1 });
      } catch (err) {
        send({ e: { c: err?.code ?? "internal", m: String(err?.message ?? err) } });
      }
      try {
        c.close();
      } catch {
      }
    },
    cancel() {
      ctl.abort();
    }
  });
  return new Response(stream, { headers: { "content-type": TYPE, "cache-control": "no-store", "x-accel-buffering": "no", vary: "Cogito-Level" } });
}
__name(cogitoResponse, "cogitoResponse");

// examples/model.mjs
var sleep = /* @__PURE__ */ __name((ms, s) => new Promise((r, j) => {
  const t = setTimeout(r, ms);
  s?.addEventListener("abort", () => {
    clearTimeout(t);
    j(new Error("aborted"));
  });
}), "sleep");
async function fakeModel(emit, { level, signal }, prompt) {
  emit({ s: "thinking" });
  emit({ r: "The user asks: " + prompt + ". " });
  await sleep(300, signal);
  emit({ r: "I should look something up first." });
  await sleep(300, signal);
  emit({ s: "searching" });
  emit({ p: "web", st: "run", l: "Looking it up" });
  await sleep(700, signal);
  emit({ p: "web", st: "ok", l: "Looking it up" });
  emit({ s: "writing" });
  const answer = `You asked "${prompt}". This answer is streamed by cogito: the status above came from state frames, and this text from text frames, over plain fetch.`;
  for (const w of answer.split(/(?<= )/)) {
    emit({ t: w });
    await sleep(35, signal);
  }
  emit({ u: [prompt.length, answer.length] });
}
__name(fakeModel, "fakeModel");

// examples/chat/models.mjs
var sleep2 = /* @__PURE__ */ __name((ms, s) => new Promise((r, j) => {
  const t = setTimeout(r, ms);
  s?.addEventListener("abort", () => {
    clearTimeout(t);
    j(new Error("aborted"));
  });
}), "sleep");
async function fakeModel2(messages, emit, { signal }) {
  const last = messages.at(-1)?.content ?? "";
  emit({ s: "thinking" });
  emit({ r: `The user said: ${last}. ` });
  await sleep2(400, signal);
  if (/\b(search|price|weather|news|look up)\b/i.test(last)) {
    emit({ s: "searching" });
    emit({ p: "web", st: "run", l: "Searching the web" });
    await sleep2(900, signal);
    emit({ p: "web", st: "ok", l: "Searching the web" });
  }
  emit({ s: "writing" });
  const answer = `You said "${last}". This is a fake model, so I only echo, but the status above and these words arrive as cogito frames over plain fetch. We have ${messages.length} message${messages.length === 1 ? "" : "s"} so far.`;
  for (const w of answer.split(/(?<= )/)) {
    emit({ t: w });
    await sleep2(30, signal);
  }
  emit({ u: [last.length, answer.length] });
}
__name(fakeModel2, "fakeModel");

// examples/chat/route.mjs
async function chatRoute(req, model, options, body) {
  const { messages = [] } = body ?? await req.json().catch(() => ({})) ?? {};
  const clean = (Array.isArray(messages) ? messages : []).slice(-40).filter((x) => x && (x.role === "user" || x.role === "assistant") && typeof x.content === "string").map((x) => ({ role: x.role, content: x.content.slice(0, 8e3) }));
  if (!clean.length || clean.at(-1).role !== "user") return new Response("messages must end with a user message", { status: 400 });
  return cogitoResponse(req, (emit, ctx) => model(clean, emit, ctx), options);
}
__name(chatRoute, "chatRoute");

// examples/worker.mjs
import demoPage from "./426fc903e2096c51551c38d6c86afe547adaca88-index.html";
import chatPage from "./b7edd8171f70b1affe6c5765f55e8ebedc7af53e-index.html";
import client from "./0823ef28d6a29b8b642aa61b43e804379281dfde-cogito.mjs";
var file = /* @__PURE__ */ __name((body, type) => new Response(body, { headers: { "content-type": `${type}; charset=utf-8` } }), "file");
var worker_default = {
  async fetch(req) {
    const { pathname } = new URL(req.url);
    if (req.method === "POST" && pathname === "/v1/cogito") {
      const body = await req.json().catch(() => null) ?? {};
      if (body.messages) return chatRoute(req, fakeModel2, void 0, body);
      return cogitoResponse(req, (emit, ctx) => fakeModel(emit, ctx, String(body.prompt ?? "hello").slice(0, 200)));
    }
    if (pathname === "/") return file(demoPage, "text/html");
    if (pathname === "/chat") return file(chatPage, "text/html");
    if (pathname === "/cogito.mjs") return file(client, "text/javascript");
    return new Response("not found", { status: 404 });
  }
};

// ../../../root/.bun/install/cache/.bunx-0/wrangler@4/node_modules/wrangler/templates/middleware/middleware-ensure-req-body-drained.ts
var drainBody = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } finally {
    try {
      if (request.body !== null && !request.bodyUsed) {
        const reader = request.body.getReader();
        while (!(await reader.read()).done) {
        }
      }
    } catch (e) {
      console.error("Failed to drain the unused request body.", e);
    }
  }
}, "drainBody");
var middleware_ensure_req_body_drained_default = drainBody;

// ../../../root/.bun/install/cache/.bunx-0/wrangler@4/node_modules/wrangler/templates/middleware/middleware-miniflare3-json-error.ts
function reduceError(e) {
  return {
    name: e?.name,
    message: e?.message ?? String(e),
    stack: e?.stack,
    cause: e?.cause === void 0 ? void 0 : reduceError(e.cause)
  };
}
__name(reduceError, "reduceError");
var jsonError = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } catch (e) {
    const error = reduceError(e);
    const body = JSON.stringify(error);
    const headers = {
      "Content-Type": "application/json",
      "MF-Experimental-Error-Stack": "true"
    };
    const encoded = encodeURIComponent(body);
    if (encoded.length <= 8192) {
      headers["MF-Experimental-Error-Stack-Payload"] = encoded;
    }
    return new Response(body, { status: 500, headers });
  }
}, "jsonError");
var middleware_miniflare3_json_error_default = jsonError;

// .wrangler/tmp/bundle-SM80aU/middleware-insertion-facade.js
var __INTERNAL_WRANGLER_MIDDLEWARE__ = [
  middleware_ensure_req_body_drained_default,
  middleware_miniflare3_json_error_default
];
var middleware_insertion_facade_default = worker_default;

// ../../../root/.bun/install/cache/.bunx-0/wrangler@4/node_modules/wrangler/templates/middleware/common.ts
var __facade_middleware__ = [];
function __facade_register__(...args) {
  __facade_middleware__.push(...args.flat());
}
__name(__facade_register__, "__facade_register__");
function __facade_invokeChain__(request, env, ctx, dispatch, middlewareChain) {
  const [head, ...tail] = middlewareChain;
  const middlewareCtx = {
    dispatch,
    next(newRequest, newEnv) {
      return __facade_invokeChain__(newRequest, newEnv, ctx, dispatch, tail);
    }
  };
  return head(request, env, ctx, middlewareCtx);
}
__name(__facade_invokeChain__, "__facade_invokeChain__");
function __facade_invoke__(request, env, ctx, dispatch, finalMiddleware) {
  return __facade_invokeChain__(request, env, ctx, dispatch, [
    ...__facade_middleware__,
    finalMiddleware
  ]);
}
__name(__facade_invoke__, "__facade_invoke__");

// .wrangler/tmp/bundle-SM80aU/middleware-loader.entry.ts
var __Facade_ScheduledController__ = class ___Facade_ScheduledController__ {
  constructor(scheduledTime, cron, noRetry) {
    this.scheduledTime = scheduledTime;
    this.cron = cron;
    this.#noRetry = noRetry;
  }
  scheduledTime;
  cron;
  static {
    __name(this, "__Facade_ScheduledController__");
  }
  #noRetry;
  noRetry() {
    if (!(this instanceof ___Facade_ScheduledController__)) {
      throw new TypeError("Illegal invocation");
    }
    this.#noRetry();
  }
};
function wrapExportedHandler(worker) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return worker;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  const fetchDispatcher = /* @__PURE__ */ __name(function(request, env, ctx) {
    if (worker.fetch === void 0) {
      throw new Error("Handler does not export a fetch() function.");
    }
    return worker.fetch(request, env, ctx);
  }, "fetchDispatcher");
  return {
    ...worker,
    fetch(request, env, ctx) {
      const dispatcher = /* @__PURE__ */ __name(function(type, init) {
        if (type === "scheduled" && worker.scheduled !== void 0) {
          const controller = new __Facade_ScheduledController__(
            Date.now(),
            init.cron ?? "",
            () => {
            }
          );
          return worker.scheduled(controller, env, ctx);
        }
      }, "dispatcher");
      return __facade_invoke__(request, env, ctx, dispatcher, fetchDispatcher);
    }
  };
}
__name(wrapExportedHandler, "wrapExportedHandler");
function wrapWorkerEntrypoint(klass) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return klass;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  return class extends klass {
    #fetchDispatcher = /* @__PURE__ */ __name((request, env, ctx) => {
      this.env = env;
      this.ctx = ctx;
      if (super.fetch === void 0) {
        throw new Error("Entrypoint class does not define a fetch() function.");
      }
      return super.fetch(request);
    }, "#fetchDispatcher");
    #dispatcher = /* @__PURE__ */ __name((type, init) => {
      if (type === "scheduled" && super.scheduled !== void 0) {
        const controller = new __Facade_ScheduledController__(
          Date.now(),
          init.cron ?? "",
          () => {
          }
        );
        return super.scheduled(controller);
      }
    }, "#dispatcher");
    fetch(request) {
      return __facade_invoke__(
        request,
        this.env,
        this.ctx,
        this.#dispatcher,
        this.#fetchDispatcher
      );
    }
  };
}
__name(wrapWorkerEntrypoint, "wrapWorkerEntrypoint");
var WRAPPED_ENTRY;
if (typeof middleware_insertion_facade_default === "object") {
  WRAPPED_ENTRY = wrapExportedHandler(middleware_insertion_facade_default);
} else if (typeof middleware_insertion_facade_default === "function") {
  WRAPPED_ENTRY = wrapWorkerEntrypoint(middleware_insertion_facade_default);
}
var middleware_loader_entry_default = WRAPPED_ENTRY;
export {
  __INTERNAL_WRANGLER_MIDDLEWARE__,
  middleware_loader_entry_default as default
};
//# sourceMappingURL=worker.js.map
