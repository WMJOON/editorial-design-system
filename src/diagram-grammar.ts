/**
 * Web reading of report-design's ```diagram fences (steps, compare, timeline, bar).
 *
 * The line grammar follows WMJOON/report-design (MIT), whose diagrams are styled after
 * cathrynlavery/diagram-design. No source code of either project is copied here.
 *
 * Two web-only rules, both invisible to report-design because it skips `#` lines:
 *   `# diagram <variant>`  first line of the block. The Content CMS pipeline turns unknown fence
 *                          languages into ```plain text, so the variant has to travel inside the block.
 *   `#> text`              extra detail for the item above it.
 *
 * Text-length and accent budgets are print layout limits and are not applied.
 * A structurally invalid block returns null, and the caller shows the source as written.
 */

export type DiagramVariant = "steps" | "compare" | "timeline" | "bar";

export type DiagramHeading = { eyebrow?: string; title?: string; caption?: string };
export type DiagramEvidence = {
  basis?: string;
  asof?: string;
  source?: { label: string; href?: string };
  check?: "direct" | "original" | "reported" | "unverified";
  note?: string;
};

export type StepNode = {
  title: string;
  eyebrow?: string;
  body?: string;
  footer?: string;
  caption?: string;
  items?: string[];
  detail?: string;
  accent: boolean;
  muted: boolean;
};
export type Milestone = { date: string; title: string; body?: string; detail?: string; accent: boolean };
export type CompareOption = { title: string; values: string[]; accent: boolean };
export type BarRow = { label: string; values: number[]; detail?: string; accent: boolean };

export type Diagram = DiagramHeading & { evidence: DiagramEvidence } & (
  | { variant: "steps"; nodes: StepNode[]; connect: boolean; foundation?: { title: string; body?: string } }
  | { variant: "timeline"; milestones: Milestone[] }
  | { variant: "compare"; criteria: string[]; options: CompareOption[] }
  | { variant: "bar"; rows: BarRow[]; series?: string[]; unit: string; decimals: number; total?: string }
);

const VARIANTS = "steps|compare|timeline|bar";
const PRINT_OPTION = /^(shadow=(on|off)|label=\d{1,3}%)$/i;
const MARKER = new RegExp(`^#\\s*diagram\\s+(${VARIANTS})((?:\\s+\\S+)*)\\s*$`);
/** Fence languages a marked block can arrive with: none, or what Notion calls "plain text". */
const PLAIN_LANGUAGES = new Set([undefined, "plain", "text", "plaintext"]);

const optionsAllowed = (options: string) => options.split(/\s+/).filter(Boolean).every((option) => PRINT_OPTION.test(option));

/** Decides whether a fenced block is a supported diagram, from its language, fence meta and body. */
export function diagramFence(language: string | undefined, meta: string | undefined, body: string): DiagramVariant | null {
  if (language === "diagram") {
    const [variant = "", ...options] = (meta ?? "").trim().split(/\s+/);
    return new RegExp(`^(${VARIANTS})$`).test(variant) && optionsAllowed(options.join(" ")) ? (variant as DiagramVariant) : null;
  }
  if (!PLAIN_LANGUAGES.has(language)) return null;
  const first = body.split("\n").find((line) => line.trim())?.trim() ?? "";
  const match = MARKER.exec(first);
  return match && optionsAllowed(match[2]) ? (match[1] as DiagramVariant) : null;
}

const COMMON_KEYS = ["eyebrow", "title", "caption"];
const EVIDENCE_KEYS = ["basis", "asof", "source", "check", "note"];
const VARIANT_KEYS: Record<DiagramVariant, string[]> = {
  steps: ["connect", "foundation", "direction", "center", "center_label"],
  timeline: EVIDENCE_KEYS,
  compare: ["criteria", ...EVIDENCE_KEYS],
  bar: ["series", "unit", "decimals", "total", ...EVIDENCE_KEYS],
};
const CHECKS: Record<string, DiagramEvidence["check"]> = {
  direct: "direct", original: "original", reported: "reported", unverified: "unverified",
  "직접 집계": "direct", "원문 확인": "original", "보도로 확인": "reported", "미확인": "unverified",
};

type Item = { text: string; accent: boolean; detail?: string };

const splitBar = (text: string) => text.split("|").map((part) => part.trim());
const unescapeBreaks = (text: string) => text.replaceAll("\\n", "\n");

function readBlock(variant: DiagramVariant, body: string) {
  const keys = new Set([...COMMON_KEYS, ...VARIANT_KEYS[variant]]);
  const values: Record<string, string> = {};
  const items: Item[] = [];
  for (const raw of body.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith("#>")) {
      const last = items.at(-1);
      const detail = line.slice(2).trim();
      if (last && detail) last.detail = last.detail ? `${last.detail}\n${detail}` : detail;
      continue;
    }
    if (line.startsWith("#")) continue;
    const pair = /^([a-z_]+)\s*:\s*(.+)$/.exec(line);
    if (pair && keys.has(pair[1]) && !/^\s/.test(raw)) {
      values[pair[1]] = pair[2].trim();
      continue;
    }
    const bullet = /^[-*]\s+(.+)$/.exec(line);
    if (!bullet) return null;
    const text = bullet[1].trim();
    const accent = text.endsWith(" *");
    items.push({ text: accent ? text.slice(0, -2).trim() : text, accent });
  }
  return { values, items };
}

function readEvidence(values: Record<string, string>): DiagramEvidence | null {
  const evidence: DiagramEvidence = {};
  for (const key of ["basis", "asof", "note"] as const) if (values[key]) evidence[key] = values[key];
  if (values.source) {
    const link = /^\[(.+)\]\((\S+)\)$/.exec(values.source);
    evidence.source = link
      ? { label: link[1], href: /^https?:\/\//i.test(link[2]) ? link[2] : undefined }
      : { label: values.source };
  }
  if (values.check) {
    const check = CHECKS[values.check];
    if (!check || !values.source) return null;
    evidence.check = check;
  }
  return evidence;
}

const between = (length: number, min: number, max: number) => length >= min && length <= max;

function chartNumber(text: string): { value: number; decimals: number } | null {
  let normalized = text.trim().replace("−", "-").replaceAll(",", "");
  if (normalized.startsWith("+")) normalized = normalized.slice(1);
  if (!/^-?\d+(\.\d+)?$/.test(normalized)) return null;
  return { value: Number(normalized), decimals: normalized.split(".")[1]?.length ?? 0 };
}

function stepNode({ text, accent, detail }: Item): StepNode | null {
  const muted = text.includes("~muted");
  const node: StepNode = { title: "", accent, muted, detail };
  const parts: string[] = [];
  for (const part of splitBar(text.replaceAll("~muted", "").trim())) {
    if (part.toLowerCase().startsWith("items:")) node.items = part.slice(6).split(";").map((item) => item.trim()).filter(Boolean);
    else parts.push(part);
  }
  if (parts.length === 1) [node.title] = parts;
  else if (parts.length === 2) [node.title, node.body] = [parts[0], unescapeBreaks(parts[1])];
  else if (parts.length === 3) [node.eyebrow, node.title, node.body] = [parts[0], parts[1], unescapeBreaks(parts[2])];
  else if (parts.length >= 4) [node.eyebrow, node.title, node.footer, node.caption] = parts;
  return node.title ? node : null;
}

export function parseDiagram(variant: DiagramVariant, body: string): Diagram | null {
  const block = readBlock(variant, body);
  if (!block) return null;
  const { values, items } = block;
  const evidence = readEvidence(values);
  if (!evidence) return null;
  const heading = { eyebrow: values.eyebrow, title: values.title, caption: values.caption, evidence };

  if (variant === "steps") {
    const nodes = items.map(stepNode);
    if (!between(nodes.length, 2, 7) || nodes.some((node) => !node)) return null;
    const [title, text] = values.foundation ? splitBar(values.foundation) : [];
    return {
      ...heading, variant, nodes: nodes as StepNode[],
      connect: !["false", "no", "0"].includes((values.connect ?? "").toLowerCase()),
      foundation: title ? { title, body: text || undefined } : undefined,
    };
  }

  if (variant === "timeline") {
    const milestones = items.map(({ text, accent, detail }) => {
      const [date, title, note] = splitBar(text);
      return { date, title, body: note || undefined, detail, accent };
    });
    if (!between(milestones.length, 3, 8) || milestones.some((milestone) => !milestone.date || !milestone.title)) return null;
    return { ...heading, variant, milestones };
  }

  if (variant === "compare") {
    const criteria = values.criteria ? splitBar(values.criteria) : [];
    const options = items.map(({ text, accent }) => {
      const [title, ...cells] = splitBar(text);
      return { title, values: cells, accent };
    });
    if (!between(criteria.length, 2, 6) || criteria.some((criterion) => !criterion)) return null;
    if (!between(options.length, 2, 4) || options.some((option) => !option.title || option.values.length !== criteria.length || option.values.some((value) => !value))) return null;
    return { ...heading, variant, criteria, options };
  }

  const series = values.series ? splitBar(values.series) : undefined;
  if (series && (!between(series.length, 2, 3) || series.some((name) => !name))) return null;
  if (values.total && !series) return null;
  if (values.decimals && !/^\d$/.test(values.decimals)) return null;
  let written = 0;
  const rows: BarRow[] = [];
  for (const { text, accent, detail } of items) {
    const [label, ...cells] = splitBar(text);
    const numbers = cells.map(chartNumber);
    if (!label || numbers.length !== (series?.length ?? 1) || numbers.some((number) => !number)) return null;
    written = Math.max(written, ...numbers.map((number) => number!.decimals));
    rows.push({ label, values: numbers.map((number) => number!.value), accent, detail });
  }
  if (!between(rows.length, 2, 12) || !rows.some((row) => row.values.some((value) => value !== 0))) return null;
  const decimals = values.decimals ? Number(values.decimals) : Math.min(written, 3);
  return { ...heading, variant, rows, series, unit: values.unit ?? "", decimals, total: values.total };
}
