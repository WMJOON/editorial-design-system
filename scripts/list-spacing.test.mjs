import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const css = await readFile(new URL("../editorial.css", import.meta.url), "utf8");

test("list items with paragraphs use a 12px gap, shorter than the 24px paragraph gap", () => {
  assert.match(css, /\.editorial-content li:has\(> p\) \{ margin: 0 0 var\(--editorial-ref-space-3\); \}/);
  assert.match(css, /\.editorial-content li:has\(> p\):last-child \{ margin-bottom: 0; \}/);
  assert.match(css, /\.editorial-content p \{ margin: 0 0 var\(--editorial-space-content-block\); \}/);
  assert.match(css, /--editorial-space-content-block: var\(--editorial-ref-space-6\);/);
});

test("paragraphs inside a list item have no bottom margin", () => {
  assert.match(css, /\.editorial-content li > p \{ margin: 0; \}/);
});

test("nested lists and extra paragraphs inside an item use the 8px token and do not leak bottom space", () => {
  assert.match(css, /\.editorial-content li > :is\(ul, ol\) \{ margin: 0; \}/);
  assert.match(css, /\.editorial-content li > :is\(p, ul, ol\) \+ :is\(p, ul, ol\) \{ margin-top: var\(--editorial-ref-space-2\); \}/);
});

test("the list-to-paragraph gap and items without paragraphs keep their released values", () => {
  assert.match(css, /\.editorial-content ul,\.editorial-content ol \{ margin: 0 0 var\(--editorial-ref-space-7\); padding-left: var\(--editorial-ref-space-5\); \}/);
  assert.match(css, /\.editorial-content li \{ margin: var\(--editorial-ref-space-1\) 0; \}/);
});
