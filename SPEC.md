# cogito, draft 0

One `POST`, and an answer that is one JSON object per line, so a program can show what the server is doing while it
waits and then read the answer without knowing the app behind it. It is not a new idea (compare
[AG-UI](https://docs.ag-ui.com/concepts/events), which does more) and not a standard.

## Request

```
POST <any path>
Content-Type: application/json
Accept: application/vnd.flisk.cogito+ndjson
Cogito-Level: 1        # 0 state only, 1 state and steps (default), 2 also reasoning
```

The body is the app's own. The server may serve a lower level, never a higher one.

## Response

`Content-Type: application/vnd.flisk.cogito+ndjson`, one frame per line.

| Frame | Meaning |
|---|---|
| `{"h":{"v":1,"id":"r_8f2","lvl":1,"ret":"none"}}` | hello: version, run id, served level, what the server says it keeps (`none`, `session`, `logged`) |
| `{"s":"thinking"}` | state: `thinking` `searching` `reading` `writing` `working` `waiting` |
| `{"p":"web","st":"run","l":"Checking price"}` | step: id, `run`/`ok`/`err`, optional label |
| `{"t":" word"}` | answer text, to append |
| `{"a":"The whole answer."}` | the whole answer: replaces all `t` text so far |
| `{"r":"..."}` | reasoning text, to append (level 2) |
| `{"u":[812,400]}` | tokens in and out |
| `{"x":{...}}` | the app's own event |
| `{"d":1}` | done |
| `{"e":{"c":"rate_limit","m":"..."}}` | error: code and message |

## Rules

1. The first frame is `h`.
2. The last frame is `d` or `e`. A stream that ends without one is cut and its answer is not whole.
3. A client ignores frames it does not know.
4. A client that reads only `t` and `a` gets the answer. An app must never put the answer only in `x`.

## Not here

No fallback to other formats, no compression of its own, no signatures, no resume, no cancel frame (close the
request). `ret` is a statement that nothing checks. An earlier draft had a binary format, a fallback ladder and
compression; no server of ours used them and they were removed.
