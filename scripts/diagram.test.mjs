import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { diagramFence, parseDiagram } from "../dist/diagram-grammar.js";
import { timelineLayout, timelinePosition } from "../dist/editorial-diagram.js";
import { EditorialMarkdown } from "../dist/editorial-markdown.js";

const render = (content) => renderToStaticMarkup(createElement(EditorialMarkdown, { content }));
const fence = (info, ...lines) => ["```" + info, ...lines, "```"].join("\n");
const steps = ["- 첫째 | 설명 하나", "#> 덧붙임", "- 둘째 | 설명 둘 *"];

test("a diagram is found by its fence, or by its marker once the fence became plain text", () => {
  assert.equal(diagramFence("diagram", "steps", ""), "steps");
  assert.equal(diagramFence("diagram", "bar label=85% shadow=on", ""), "bar");
  assert.equal(diagramFence("plain", "text", "# diagram timeline\n- a"), "timeline");
  assert.equal(diagramFence(undefined, undefined, "\n# diagram compare\n"), "compare");
  assert.equal(diagramFence("markdown", undefined, "# diagram steps"), null);
  assert.equal(diagramFence("python", undefined, "# diagram steps"), null);
  assert.equal(diagramFence("plain", "text", "diagram steps"), null);
  assert.equal(diagramFence("plain", "text", "# diagram steps for the new API"), null);
  assert.equal(diagramFence("diagram", "tree", ""), null);
  assert.equal(diagramFence("diagram", "bar sort=on", ""), null);
});

test("steps read the report-design forms", () => {
  const diagram = parseDiagram("steps", [
    "eyebrow: E", "- 제목만", "- 제목 | 본문\\n둘째 줄", "- 01 | 제목 ~muted | items: a ; b *",
    "- 02 | 제목 | 바닥 | 설명", "foundation: 기반 | 내용", "connect: false",
  ].join("\n"));
  assert.equal(diagram.nodes[1].body, "본문\n둘째 줄");
  assert.deepEqual(diagram.nodes[2].items, ["a", "b"]);
  assert.equal(diagram.nodes[2].muted && diagram.nodes[2].accent, true);
  assert.equal(diagram.nodes[3].footer, "바닥");
  assert.equal(diagram.connect, false);
  assert.deepEqual(diagram.foundation, { title: "기반", body: "내용" });
});

test("bar reads signs, thousands, series, total and decimals", () => {
  const diagram = parseDiagram("bar", "series: a | b\ntotal: 합\nunit: 억\n- x | +1,240 | −4.5\n- y | 1 | 2");
  assert.deepEqual(diagram.rows[0].values, [1240, -4.5]);
  assert.equal(diagram.decimals, 1);
});

test("structural mistakes are rejected", () => {
  const bad = [
    ["steps", "- 하나뿐"],
    ["steps", "basis: x\n- a\n- b"],
    ["timeline", "- 2020 | a\n- 2021 | b"],
    ["compare", "criteria: a | b\n- x | 1\n- y | 1 | 2"],
    ["bar", "- x | many\n- y | 2"],
    ["bar", "- x | 0\n- y | 0"],
    ["bar", "total: t\n- x | 1\n- y | 2"],
    ["bar", "check: direct\n- x | 1\n- y | 2"],
  ];
  for (const [variant, body] of bad) assert.equal(parseDiagram(variant, body), null, `${variant}: ${body}`);
});

test("an invalid block stays readable as its source", () => {
  const html = render(fence("diagram steps", "# diagram steps", "- 하나뿐"));
  assert.match(html, /<pre><code class="language-diagram">/);
  assert.match(html, /하나뿐/);
});

test("server output holds every item and detail, and offers no control", () => {
  const html = render(fence("diagram steps", ...steps));
  for (const text of ["첫째", "설명 하나", "덧붙임", "둘째", "설명 둘"]) assert.match(html, new RegExp(text));
  assert.doesNotMatch(html, /<button|is-collapsed|<pre/);
});

test("marked plain text renders like a diagram fence", () => {
  const body = ["# diagram steps", ...steps];
  assert.equal(render(fence("plain text", ...body)).includes("editorial-diagram--steps"), true);
  assert.equal(render(fence("diagram steps", ...body)).includes("editorial-diagram--steps"), true);
});

test("author text is escaped and only http links become anchors", () => {
  const html = render(fence("diagram timeline", "- 2020 | <img src=x onerror=alert(1)>", "- 2021 | b", "- 2022 | c", "source: [x](javascript:alert(1))"));
  assert.doesNotMatch(html, /<img|href="javascript/);
  assert.match(html, /&lt;img/);
});

test("ordinary code blocks are untouched", () => {
  assert.equal(render(fence("text", "a -> b")), '<div class="editorial-content"><pre><code class="hljs language-text">a -&gt; b\n</code></pre></div>');
});

test("timeline dates map to months only when they start with a year", () => {
  assert.equal(timelinePosition("2020-09") - timelinePosition("2017년 9월"), 36);
  assert.equal(timelinePosition("2099 Q2") - timelinePosition("2099"), 3);
  assert.equal(timelinePosition("9월"), null);
});

test("diagram styles keep the print, motion and narrow-screen contracts", async () => {
  const css = await readFile(new URL("../editorial.css", import.meta.url), "utf8");
  assert.match(css, /@media print \{[^@]*\.editorial-diagram-detail\.is-collapsed,\.editorial-diagram-note\.is-collapsed \{ display:block; \}/);
  assert.match(css, /prefers-reduced-motion:reduce\) \{ \.editorial-diagram-segment \{ transition:none; \} \}/);
  assert.match(css, /@container \(max-width:35rem\)/);
});

test("the timeline axis is to scale only when dates parse, and gives way when labels cannot fit", () => {
  const scaled = timelineLayout(["2017-09", "2018-01", "2020-09"]);
  assert.equal(scaled.toScale, true);
  assert.equal(scaled.fits, true);
  assert.deepEqual(scaled.points.map((point) => point.row), [0, 1, 0]);
  assert.equal(timelineLayout(["2017-09", "초창기 넉 달", "2020-09"]).toScale, false);
  assert.equal(timelineLayout(["2020-01", "2020-02", "2020-03", "2020-04", "2030-01"]).fits, false);
});
