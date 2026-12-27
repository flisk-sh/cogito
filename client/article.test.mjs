import { expect, test } from "bun:test";

const read = (path) => Bun.file(new URL(path, import.meta.url)).text();

test("the article runs the same reader as the repository", async () => {
  const client = await read("cogito.mjs");
  const reader = client.slice(client.indexOf("export const COGITO_TYPE")).replaceAll("export ", "").trimEnd();
  expect(await read("../docs/article/index.html")).toContain(reader);
});
