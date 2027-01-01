import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const css = await readFile(new URL("../editorial.css", import.meta.url), "utf8");

test("article tables are as wide as the column, not as wide as their longest cell", () => {
  assert.match(css, /\.editorial-table-scroll table \{ width: 100%;/);
  assert.doesNotMatch(css, /\.editorial-table-scroll table \{[^}]*max-content/);
  assert.match(css, /\.editorial-table-scroll \{[^}]*overflow-x: auto;/);
});

test("table cells keep words whole and let links and code break", () => {
  assert.match(css, /\.editorial-table-scroll :is\(th, td\) \{ word-break: keep-all; overflow-wrap: break-word; \}/);
  assert.match(css, /\.editorial-table-scroll :is\(th, td\) :is\(a, code\) \{ overflow-wrap: anywhere; \}/);
  assert.match(css, /\.editorial-content th,\.editorial-content td \{ min-width: 130px;/);
});
