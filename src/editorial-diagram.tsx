"use client";

/**
 * Web diagrams for ```diagram fences. Grammar: diagram-grammar.ts.
 * Everything a reader needs is in the server output. Scripts add emphasis, and only collapse
 * the author's `#>` supplements, which print and no-script views keep open.
 */
import { useCallback, useEffect, useId, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { EditorialButton } from "./editorial-actions.js";
import type { BarRow, Diagram, DiagramEvidence } from "./diagram-grammar.js";

type Of<V extends Diagram["variant"]> = Extract<Diagram, { variant: V }>;

/** False on the server and before hydration, so no control is offered that cannot work yet. */
function useEnhanced() {
  const [enhanced, setEnhanced] = useState(false);
  useEffect(() => setEnhanced(true), []);
  return enhanced;
}

/** Print shows every item in its written order, whatever the reader had picked or filtered. */
function useResetBeforePrint(reset: () => void) {
  useEffect(() => {
    const beforePrint = () => flushSync(reset);
    window.addEventListener("beforeprint", beforePrint);
    return () => window.removeEventListener("beforeprint", beforePrint);
  }, [reset]);
}

const lines = (text: string) => text.split("\n").map((line, index) => <span key={index} className="editorial-diagram-line">{line}</span>);

/** An item's heading: plain text until hydrated, then a button that selects the item in one press. */
function Pick({ enhanced, selected, controls, toggle, onPick, children }: { enhanced: boolean; selected: boolean; controls?: string; toggle?: boolean; onPick: () => void; children: ReactNode }) {
  if (!enhanced) return <span className="editorial-diagram-pick">{children}</span>;
  const state = toggle ? { "aria-pressed": selected } : { "aria-current": selected ? ("true" as const) : undefined, "aria-controls": controls };
  return <EditorialButton unstyled className="editorial-diagram-pick editorial-diagram-pick--button" onClick={onPick} {...state}>{children}</EditorialButton>;
}

function Detail({ id, open, text }: { id: string; open: boolean; text?: string }) {
  if (!text) return null;
  return <div id={id} className={`editorial-diagram-detail${open ? "" : " is-collapsed"}`}>{lines(text)}</div>;
}

const Accent = () => <><span className="editorial-diagram-accent" aria-hidden="true">◆</span><span className="editorial-diagram-sr">강조: </span></>;

function Steps({ diagram }: { diagram: Of<"steps"> }) {
  const enhanced = useEnhanced();
  const id = useId();
  const [current, setCurrent] = useState(0);
  const go = setCurrent;
  const { nodes, connect, foundation } = diagram;
  return <>
    <ol className={`editorial-diagram-steps${connect ? " is-connected" : ""}`} data-count={nodes.length}>
      {nodes.map((node, index) => {
        const selected = enhanced && current === index;
        const detailId = `${id}-${index}`;
        return <li key={index} className={["editorial-diagram-step", selected && "is-selected", node.accent && "is-accent", node.muted && "is-muted"].filter(Boolean).join(" ")} aria-current={selected ? "step" : undefined}>
          <span className="editorial-diagram-number" aria-hidden="true">{index + 1}</span>
          {node.eyebrow && <span className="editorial-diagram-meta">{node.eyebrow}</span>}
          <Pick enhanced={enhanced} selected={selected} controls={node.detail ? detailId : undefined} onPick={() => go(index)}>
            {node.accent && <Accent />}{node.title}
          </Pick>
          {node.body && <div className="editorial-diagram-body">{lines(node.body)}</div>}
          {node.items && <ul className="editorial-diagram-chips">{node.items.map((item, itemIndex) => <li key={itemIndex}>{item}</li>)}</ul>}
          {node.footer && <div className="editorial-diagram-footer">{node.footer}</div>}
          {node.caption && <div className="editorial-diagram-meta">{node.caption}</div>}
          <Detail id={detailId} open={!enhanced || selected} text={node.detail} />
        </li>;
      })}
    </ol>
    {foundation && <div className="editorial-diagram-foundation"><strong>{foundation.title}</strong>{foundation.body && <span>{foundation.body}</span>}</div>}
    {enhanced && <div className="editorial-diagram-controls">
      <EditorialButton unstyled className="editorial-diagram-step-move" disabled={current === 0} onClick={() => go(Math.max(0, current - 1))}><span aria-hidden="true">‹ </span>이전<span className="editorial-diagram-sr"> 단계</span></EditorialButton>
      <span className="editorial-diagram-status" role="status">{current + 1} / {nodes.length}<span className="editorial-diagram-sr"> 단계: {nodes[current].title}</span></span>
      <EditorialButton unstyled className="editorial-diagram-step-move" disabled={current === nodes.length - 1} onClick={() => go(Math.min(nodes.length - 1, current + 1))}>다음<span className="editorial-diagram-sr"> 단계</span><span aria-hidden="true"> ›</span></EditorialButton>
    </div>}
  </>;
}

/** Months since year 0 for dates such as 2017, 2017-09, 2017년 9월 or 2099 Q2. */
export function timelinePosition(date: string): number | null {
  const match = /^(\d{4})(?:\s*(?:[-./]|년)?\s*(?:[Qq]([1-4])|([1-4])분기|(0?[1-9]|1[0-2])(?!\d)))?/.exec(date.trim());
  if (!match) return null;
  const quarter = match[2] ?? match[3];
  const month = quarter ? (Number(quarter) - 1) * 3 + 1 : Number(match[4] ?? 1);
  return Number(match[1]) * 12 + month - 1;
}

/** Width of one axis label as a share of the axis; two rows of labels must not collide at this width. */
const LABEL = 0.26;

/**
 * Places milestones on a horizontal axis: to scale when every date parses in order, evenly otherwise.
 * `fits` is false when two label rows are not enough, and the vertical list is used at every width.
 */
export function timelineLayout(dates: string[]) {
  const months = dates.map(timelinePosition);
  const span = (months.at(-1) ?? 0) - (months[0] ?? 0);
  const toScale = span > 0 && months.every((month, index) => month !== null && (index === 0 || month >= months[index - 1]!));
  const ends = [-1, -1];
  let fits = true;
  const points = dates.map((_, index) => {
    const at = toScale ? (months[index]! - months[0]!) / span : index / (dates.length - 1);
    const align = index === 0 ? "start" as const : index === dates.length - 1 ? "end" as const : "center" as const;
    const left = Math.min(1 - LABEL, Math.max(0, align === "start" ? at : align === "end" ? at - LABEL : at - LABEL / 2));
    let row = ends[0] <= left + 1e-9 ? 0 : ends[1] <= left + 1e-9 ? 1 : -1;
    if (row < 0) { fits = false; row = 0; }
    ends[row] = left + LABEL;
    return { at, left, row, align };
  });
  return { toScale, fits, points };
}

const percent = (share: number) => `${Math.round(share * 10000) / 100}%`;

function Timeline({ diagram }: { diagram: Of<"timeline"> }) {
  const enhanced = useEnhanced();
  const id = useId();
  const [current, setCurrent] = useState(0);
  const { milestones } = diagram;
  const { toScale, fits, points } = timelineLayout(milestones.map((milestone) => milestone.date));
  const itemClass = (base: string, selected: boolean, accent?: boolean) => [base, selected && "is-selected", accent && "is-accent"].filter(Boolean).join(" ");
  return <div className={`editorial-diagram-time${fits ? " has-axis" : ""}`}>
    {/* The horizontal axis is the control on wide screens. The list below holds the content. */}
    {fits && <ol className="editorial-diagram-axis" data-rows={points.some((point) => point.row === 1) ? 2 : 1} aria-hidden={enhanced ? undefined : true}>
      {milestones.map((milestone, index) => {
        const { at, left, row, align } = points[index];
        const selected = enhanced && current === index;
        return <li key={index} className={itemClass("editorial-diagram-point", selected, milestone.accent)} data-row={row} data-align={align} style={{ marginLeft: percent(left), width: percent(LABEL) }}>
          <Pick enhanced={enhanced} selected={selected} controls={`${id}-${index}`} onPick={() => setCurrent(index)}>
            <span className="editorial-diagram-meta">{milestone.date}</span>
            <span>{milestone.accent && <Accent />}{milestone.title}</span>
            <span className="editorial-diagram-dot" aria-hidden="true" style={{ left: percent((at - left) / LABEL) }} />
          </Pick>
        </li>;
      })}
    </ol>}
    {fits && !toScale && <p className="editorial-diagram-scale-note editorial-diagram-meta">점 간격은 실제 기간과 다릅니다.</p>}
    <ol className="editorial-diagram-timeline">
      {milestones.map((milestone, index) => {
        const selected = enhanced && current === index;
        const heading = <><span className="editorial-diagram-meta">{milestone.date}</span><span>{milestone.accent && <Accent />}{milestone.title}</span></>;
        return <li key={index} id={`${id}-${index}`} className={itemClass("editorial-diagram-milestone", selected, milestone.accent)}>
          {enhanced && <div className="editorial-diagram-list-pick"><Pick enhanced selected={selected} onPick={() => setCurrent(index)}>{heading}</Pick></div>}
          <div className="editorial-diagram-list-title">{heading}</div>
          {milestone.body && <div className="editorial-diagram-body">{lines(milestone.body)}</div>}
          <Detail id={`${id}-${index}-detail`} open={!enhanced || selected} text={milestone.detail} />
        </li>;
      })}
    </ol>
  </div>;
}

function Compare({ diagram }: { diagram: Of<"compare"> }) {
  const enhanced = useEnhanced();
  const [pick, setPick] = useState<{ axis: "criterion" | "option"; index: number } | null>(null);
  const { criteria, options } = diagram;
  const is = (axis: "criterion" | "option", index: number) => pick?.axis === axis && pick.index === index;
  const toggle = (axis: "criterion" | "option", index: number) => setPick(is(axis, index) ? null : { axis, index });
  // Roles are explicit because the narrow layout changes the display of table elements.
  return <table role="table" className="editorial-diagram-compare" data-options={options.length}>
    <thead role="rowgroup"><tr role="row">
      <th role="columnheader" scope="col"><span className="editorial-diagram-sr">기준</span></th>
      {options.map((option, index) => <th role="columnheader" scope="col" key={index} className={is("option", index) ? "is-selected" : undefined}>
        <Pick toggle enhanced={enhanced} selected={is("option", index)} onPick={() => toggle("option", index)}>{option.accent && <Accent />}{option.title}</Pick>
        <span className="editorial-diagram-column-name">{option.title}</span>
      </th>)}
    </tr></thead>
    <tbody role="rowgroup">
      {criteria.map((criterion, row) => <tr role="row" key={row} className={is("criterion", row) ? "is-selected" : undefined}>
        <th role="rowheader" scope="row">
          <Pick toggle enhanced={enhanced} selected={is("criterion", row)} onPick={() => toggle("criterion", row)}>{criterion}</Pick>
        </th>
        {options.map((option, column) => <td role="cell" key={column} className={is("option", column) ? "is-selected" : undefined}>
          <span className="editorial-diagram-cell-label" aria-hidden="true">{option.accent && "◆ "}{option.title}</span>
          <span>{option.values[row]}</span>
        </td>)}
      </tr>)}
    </tbody>
  </table>;
}

function Bar({ diagram }: { diagram: Of<"bar"> }) {
  const enhanced = useEnhanced();
  const id = useId();
  const [current, setCurrent] = useState(() => Math.max(0, diagram.rows.findIndex((row) => row.accent && row.detail)));
  const [only, setOnly] = useState<number | null>(null);
  const [sorted, setSorted] = useState(false);
  useResetBeforePrint(useCallback(() => { setOnly(null); setSorted(false); }, []));
  const { rows, series, unit, decimals, total } = diagram;

  const format = (value: number, signed: boolean) =>
    `${value < 0 ? "−" : signed && value > 0 ? "+" : ""}${Math.abs(value).toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}${unit}`;
  const diverging = rows.some((row) => row.values.some((value) => value < 0));
  const shown = (row: BarRow) => row.values.map((value, index) => ({ value, index })).filter(({ index }) => only === null || only === index);
  const extent = (sign: 1 | -1) => Math.max(0, ...rows.map((row) => shown(row).reduce((sum, { value }) => (value * sign > 0 ? sum + Math.abs(value) : sum), 0)));
  const negative = extent(-1);
  const scale = negative + extent(1) || 1;
  const zero = (negative / scale) * 100;

  const originallySorted = rows.every((row, index) => index === 0 || rows[index - 1].values[0] >= row.values[0]);
  const sortable = !series && rows.length >= 4 && !originallySorted;
  const order = rows.map((row, index) => ({ row, index }));
  if (sorted) order.sort((a, b) => b.row.values[0] - a.row.values[0]);

  return <>
    {series && <div className="editorial-diagram-toolbar" role={enhanced ? "group" : undefined} aria-label={enhanced ? "계열 선택" : undefined}>
      {enhanced && <EditorialButton unstyled className="editorial-diagram-chip" aria-pressed={only === null} onClick={() => setOnly(null)}>{only === null && <span aria-hidden="true">✓ </span>}전체</EditorialButton>}
      {series.map((name, index) => {
        const label = <><span className="editorial-diagram-swatch" data-series={index} aria-hidden="true" />{name}</>;
        return enhanced
          ? <EditorialButton unstyled key={index} className="editorial-diagram-chip" aria-pressed={only === index} onClick={() => setOnly(only === index ? null : index)}>{only === index && <span aria-hidden="true">✓ </span>}{label}</EditorialButton>
          : <span key={index} className="editorial-diagram-legend">{label}</span>;
      })}
    </div>}
    {enhanced && sortable && <div className="editorial-diagram-toolbar" role="group" aria-label="정렬">
      <EditorialButton unstyled className="editorial-diagram-chip" aria-pressed={!sorted} onClick={() => setSorted(false)}>{!sorted && <span aria-hidden="true">✓ </span>}원래 순서</EditorialButton>
      <EditorialButton unstyled className="editorial-diagram-chip" aria-pressed={sorted} onClick={() => setSorted(true)}>{sorted && <span aria-hidden="true">✓ </span>}큰 값 순</EditorialButton>
    </div>}
    <ul className={`editorial-diagram-bars${series ? " has-series" : ""}`}>
      {order.map(({ row, index }) => {
        const selected = enhanced && current === index;
        const visible = shown(row);
        const sum = row.values.reduce((a, b) => a + b, 0);
        const value = series
          ? visible.map(({ value: part, index: at }) => `${series[at]} ${format(part, diverging)}`).join(" · ") + (total && only === null ? ` · ${total} ${format(sum, diverging)}` : "")
          : format(row.values[0], diverging);
        let right = 0;
        let left = 0;
        return <li key={index} className={["editorial-diagram-bar", selected && "is-selected", row.accent && "is-accent"].filter(Boolean).join(" ")}>
          <Pick enhanced={enhanced} selected={selected} controls={rows.some((other) => other.detail) ? `${id}-${index}` : undefined} onPick={() => setCurrent(index)}>
            <span>{row.accent && <Accent />}{row.label}</span>
          </Pick>
          <div className={`editorial-diagram-track${diverging ? " is-diverging" : ""}`} aria-hidden="true">
            {diverging && <span className="editorial-diagram-zero" style={{ left: `${zero}%` }} />}
            {visible.map(({ value: part, index: at }) => {
              const width = (Math.abs(part) / scale) * 100;
              const start = part < 0 ? zero - (left += width) : zero + right;
              if (part >= 0) right += width;
              return <span key={at} className={`editorial-diagram-segment${part < 0 ? " is-negative" : ""}`} data-series={series ? at : undefined} style={{ left: `${start}%`, width: `${width}%` }} />;
            })}
          </div>
          <span className="editorial-diagram-value">{value}</span>
        </li>;
      })}
    </ul>
    {/* One place for the notes: the picked row's name, value and note. Without scripts and on paper, every written note. */}
    {rows.some((row) => row.detail) && <div className="editorial-diagram-notes" aria-live={enhanced ? "polite" : undefined}>
      {order.map(({ row, index }) => {
        const collapsed = enhanced ? current !== index : !row.detail;
        return <div key={index} id={`${id}-${index}`} className={`editorial-diagram-note${collapsed ? " is-collapsed" : ""}${row.detail ? "" : " is-bare"}`}>
          <strong>{row.label}{!series && ` ${format(row.values[0], diverging)}`}</strong> {row.detail && lines(row.detail)}
        </div>;
      })}
    </div>}
  </>;
}

const CHECK_LABELS = { direct: "● 직접 집계", original: "● 원문 확인", reported: "○ 보도로 확인", unverified: "○ 미확인" } as const;

function Evidence({ evidence }: { evidence: DiagramEvidence }) {
  const { basis, asof, source, check, note } = evidence;
  const rows: [string, ReactNode][] = [];
  if (basis) rows.push(["모수", basis]);
  if (asof) rows.push(["시점", asof]);
  if (source) rows.push(["출처", source.href ? <a href={source.href} rel="noreferrer">{source.label}</a> : source.label]);
  if (check) rows.push(["확인", CHECK_LABELS[check]]);
  if (note) rows.push(["주의", note]);
  if (!rows.length) return null;
  return <dl className="editorial-diagram-evidence">{rows.map(([term, value]) => <div key={term}><dt>{term}</dt><dd>{value}</dd></div>)}</dl>;
}

export function EditorialDiagram({ diagram }: { diagram: Diagram }) {
  const id = useId();
  const { eyebrow, title, caption, variant } = diagram;
  return <figure className={`editorial-diagram editorial-diagram--${variant}`} aria-labelledby={id}>
    <div id={id} className="editorial-diagram-heading">
      {eyebrow && <span className="editorial-diagram-meta">{eyebrow}</span>}
      {title && <strong>{title}</strong>}
      {!eyebrow && !title && <span className="editorial-diagram-sr">{{ steps: "단계 도식", timeline: "연표", compare: "비교표", bar: "막대그래프" }[variant]}</span>}
    </div>
    {diagram.variant === "steps" && <Steps diagram={diagram} />}
    {diagram.variant === "timeline" && <Timeline diagram={diagram} />}
    {diagram.variant === "compare" && <Compare diagram={diagram} />}
    {diagram.variant === "bar" && <Bar diagram={diagram} />}
    {caption && <figcaption>{caption}</figcaption>}
    <Evidence evidence={diagram.evidence} />
  </figure>;
}
