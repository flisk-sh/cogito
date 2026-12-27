# cogito

A small streaming format for AI answers: one `fetch`, one JSON object per line, with frames that say what the server
is doing (`thinking`, `searching`, `writing`) next to the text. Draft 0, not a standard.

- [SPEC.md](SPEC.md): draft 0 of the protocol
- [client/cogito.mjs](client/cogito.mjs): zero-dependency client with the fallback ladder
- [server/cogito-server.mjs](server/cogito-server.mjs): `cogitoResponse(req, run)` for Bun, Workers, Deno, Node 18+
- [examples/](examples/): runnable demo app with a fake model, no API key: `bun examples/server.mjs`
- [examples/chat/](examples/chat/): a standalone multi-turn chat app on cogito, `bun examples/chat/server.mjs` (fake model; set `ANTHROPIC_API_KEY` for a real one over plain fetch, no SDK)
- [docs/bench/](docs/bench/): wire-format benchmark and results

**Try it: [cogito.flisk.si](https://cogito.flisk.si)** (the [small demo](examples/) and the [chat](https://cogito.flisk.si/chat), fake models, nothing stored).
**How it works, with pictures: [the article](https://pages.flisk.si/@flisk-sh/cogito/).**

chat.flisk.si and inference.flisk.si send this format with their own small encoders. Neither uses the client or server
helper from this repository yet.

```js
import { cogito } from "./client/cogito.mjs";
for await (const f of cogito("/v1/cogito", { messages })) {
  if (f.s) setStatus(f.s);        // "thinking", "writing"
  if (f.t) answer += f.t;
}
```

Test: `bun test client server examples`.
