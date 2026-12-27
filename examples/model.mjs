// The fake "model" of the small demo (no API key, no network).
const sleep = (ms, s) => new Promise((r, j) => { const t = setTimeout(r, ms); s?.addEventListener("abort", () => { clearTimeout(t); j(new Error("aborted")); }); });

export async function fakeModel(emit, { level, signal }, prompt) {
  emit({ s: "thinking" });
  emit({ r: "The user asks: " + prompt + ". " });  await sleep(300, signal);
  emit({ r: "I should look something up first." });   await sleep(300, signal);
  emit({ s: "searching" });
  emit({ p: "web", st: "run", l: "Looking it up" });  await sleep(700, signal);
  emit({ p: "web", st: "ok", l: "Looking it up" });
  emit({ s: "writing" });
  const answer = `You asked "${prompt}". This answer is streamed by cogito: the status above came from state frames, and this text from text frames, over plain fetch.`;
  for (const w of answer.split(/(?<= )/)) { emit({ t: w }); await sleep(35, signal); }
  emit({ u: [prompt.length, answer.length] });
}
