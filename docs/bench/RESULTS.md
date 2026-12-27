# Benchmark results (2026-12-27, bun 1.4.5, Linux)

Run: `bun docs/bench/bench.mjs` (TOKENS=400 default). One answer of real prose (`sample.txt`), every frame flushed.

| format | frames | none | gzip | br | zstd |
|---|---|---|---|---|---|
| vercel-style SSE | 410 | 24534 | 5425 | 8700 | 7618 |
| openai-style SSE | 410 | 64878 | 5707 | 7024 | 6777 |
| cogito NDJSON (short keys) | 410 | 6302 | 5022 | 7156 | 6815 |
| cogito binary (len-prefixed) | 410 | 3742 | 4797 | 4867 | 4827 |

Reading:
- Uncompressed, short-key NDJSON is 26% of Vercel-style SSE; binary is 15%.
- `gzip` with a sync flush is the smallest of the three codecs here, for every format.
- With `br` or `zstd` flushed per frame, NDJSON and binary are **larger** than uncompressed.
- The results of 2026-11-22 said `gzip` was worse than nothing. That was a fault in the benchmark: `flush()` with no
  argument is a full flush on gzip, which forgets everything seen so far. They also used one short sentence repeated,
  which flatters `br` and `zstd`.
- Not measured: real CDNs and proxies (see `CDN.md` for Cloudflare), and CPU on a phone.
