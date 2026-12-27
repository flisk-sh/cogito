// cogito client, draft 0. Zero dependencies, fetch only.
// let answer = "";
// for await (const f of cogito("/v1/cogito", { messages })) {
//   if (f.t) answer += f.t;              // streamed text
//   if (f.a !== undefined) answer = f.a; // the whole answer, replaces what was streamed
// }
export const COGITO_TYPE = "application/vnd.flisk.cogito+ndjson";

// Read with getReader(): Safari before 27 cannot `for await` a response body.
async function* lines(body) {
  const reader = body.getReader(), dec = new TextDecoder();
  let buf = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      buf += done ? dec.decode() + "\n" : dec.decode(value, { stream: true });
      let i; while ((i = buf.indexOf("\n")) >= 0) { const l = buf.slice(0, i); buf = buf.slice(i + 1); if (l.trim()) yield l; }
      if (done) return;
    }
  } finally { reader.cancel().catch(() => {}); }
}

export async function* cogito(url, body, { level = 1, fetchImpl = fetch, signal, headers = {} } = {}) {
  const res = await fetchImpl(url, { method: "POST", signal, body: JSON.stringify(body),
    headers: { ...headers, "content-type": "application/json", accept: COGITO_TYPE, "cogito-level": String(level) } });
  if (!res.ok) throw new Error(`cogito: HTTP ${res.status}`);
  if (!(res.headers.get("content-type") || "").startsWith(COGITO_TYPE)) throw new Error("cogito: the server did not answer with cogito");
  let first = true;
  for await (const line of lines(res.body)) {
    const frame = JSON.parse(line);
    if (first && !frame.h) throw new Error("cogito: the first frame is not hello");
    first = false;
    yield frame;
    if (frame.d || frame.e) return;
  }
  throw new Error("cogito: stream ended without a done frame");
}
