# cogito

One `POST`, one JSON object per line: what the server is doing (`thinking`, `searching`, `writing`), then the answer.
A small convention, not new technology. The rules fit on one page: [SPEC.md](SPEC.md).

**Try it: [cogito.flisk.si](https://cogito.flisk.si)** (fake models, nothing you type is stored; visits are counted).
**How it works, with a reader you can try to break: [the article](https://pages.flisk.si/@flisk-sh/cogito/).**

chat.flisk.si and inference.flisk.si send these frames with their own small encoders.

```js
import { cogito } from "./client/cogito.mjs";
let answer = "";
for await (const f of cogito("/v1/cogito", { messages })) {
  if (f.s) setStatus(f.s);
  if (f.t) answer += f.t;
  if (f.a !== undefined) answer = f.a;
}
```

- [client/cogito.mjs](client/cogito.mjs): the reader, about 40 lines, no dependencies
- [server/cogito-server.mjs](server/cogito-server.mjs): `cogitoResponse(req, run)` for Bun, Workers, Deno, Node 18+
- [examples/](examples/): two demos with fake models, `bun examples/server.mjs` and `bun examples/chat/server.mjs`

Test: `bun test client server examples`.
