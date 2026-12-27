# cogito protocol, draft 0

Status: draft 0, written 2026-11-22. Not a standard. Nothing here is final.

cogito is a way for a browser (or any HTTP client) to talk to an AI backend and see
what the AI is doing while it works: `thinking`, `searching`, `writing`, then the answer.
It is plain HTTP and plain `fetch`, with no SDK, EventSource or WebSocket. It needs a browser
that can read a `fetch` response as a stream.

## 1. Goals

1. The server says what it is doing, so the app does not guess a label.
2. Plain `fetch()` and `ReadableStream`.
3. Cheap to parse: one JSON object per line.
4. An SSE rung for a proxy that refuses the media type.

Non-goals: tool-calling schemas, model APIs, auth, billing. Those stay in the app.

## 2. Request

```
POST /v1/cogito HTTP/1.1
Content-Type: application/json
Accept: application/vnd.flisk.cogito+ndjson, text/event-stream;q=0.5
Accept-Encoding: gzip
Cogito-Level: 1
```

The body is app-defined JSON (for chat: `{ "messages": [...] }`). cogito does not
constrain it. `Cogito-Level` is how much thinking the client wants: `0` state only,
`1` state and steps (default), `2` also reasoning text. A server may serve a lower level
and says so in the `hello` frame. It must never serve a higher one.

## 3. Response and the fallback ladder

The server picks the best profile it supports from `Accept` and answers with that
`Content-Type`. The ladder, best first:

| Profile | Content-Type | Use when |
|---|---|---|
| ndjson | `application/vnd.flisk.cogito+ndjson` | default, readable with `curl` |
| sse | `text/event-stream` | a proxy refuses unknown types; each line is `data: <ndjson line>\n\n` |

Client rules:
- On `406`/`415`, a failed request, or no frame within 5 s, try the next rung once.
- That sends the request again, so the server may run the model twice. A client whose request has side effects
  must not use the ladder.
- A server must not retry on the client's behalf.

Compression is optional and `gzip` only, sync-flushed after every frame: on real text, flushed per frame, `br` and
`zstd` made the stream larger than no compression (`docs/bench/RESULTS.md`).

Cloudflare's edge streamed every frame and did not compress this media type (`docs/bench/CDN.md`, 2026-11-23).
Do not compress inside a Worker with `CompressionStream`: it held every frame until the end.

## 4. Frames (ndjson profile)

One JSON object per line, one discriminating key per frame.

| Frame | Meaning |
|---|---|
| `{"h":{"v":1,"id":"r_8f2","lvl":1,"ret":"none","fmt":"ndjson"}}` | hello: version, run id, served level, retention, profile in use |
| `{"s":"thinking"}` | state: `thinking` `searching` `reading` `writing` `working` `waiting` |
| `{"p":"web","st":"run","l":"Checking price"}` | step: id, status `run`/`ok`/`err`, optional label (level 1+) |
| `{"t":" word"}` | answer text delta |
| `{"r":"..."}` | reasoning text delta (level 2 only) |
| `{"u":[812,400]}` | usage: input and output tokens |
| `{"e":{"c":"rate_limit","m":"..."}}` | error: stable code, human message |
| `{"x":{...}}` | extension: an app-defined event, ignored by clients that do not know it (chat.flisk.si carries its own events this way) |
| `{"d":1}` | done |

Rules: the first frame is `h`. The last is `d` or `e`. Unknown keys must be ignored,
so frames can be added without a version bump. A client that has not received `d`
must treat the answer as incomplete.

## 5. Removed: the binary profile

Draft 0 had a length-prefixed binary rung. Under per-frame `gzip` it was about 4% smaller than NDJSON, no server of
ours used it, and it garbled three kinds of frame until 2026-12-27. It is gone.

## 6. What "thinking" means

`s` frames are the state of the run, not a log. A UI may show the latest `s` as the
"thinking..." label and the open `p` steps as detail. A client that understands none of
this can ignore every frame except `t`, and still render the answer.

## 7. What is not promised

- `h.ret` is the server's statement about retention (`none`, `session` or `logged`). Nothing checks it.
- Frames are not signed. Integrity is what TLS gives.
- The server sees the prompt.

## 8. Open questions

- Do other proxies flush per frame? Render and nginx are untested.
- Resume after a dropped connection (`Last-Frame` header?).
- Frame for cancel (client abort is just closing the request; is that enough?).
