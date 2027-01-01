"use client";

import ReactMarkdown from "react-markdown";
import rehypeHighlight from "rehype-highlight";
import rehypeKatex from "rehype-katex";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import { MermaidDiagram } from "./mermaid-diagram.js";
import { EditorialWordWrap } from "./editorial-word-wrap.js";
import { EditorialDiagram } from "./editorial-diagram.js";
import { diagramFence, parseDiagram } from "./diagram-grammar.js";

type HastNode = { type: string; value?: string; children?: HastNode[] };
/** Highlighting can split a block into spans, so the source is collected from every text node. */
const textOf = (node: HastNode): string => node.type === "text" ? node.value ?? "" : (node.children ?? []).map(textOf).join("");

export function EditorialMarkdown({ content, className = "" }: { content: string; className?: string }) {
  return <div className={`editorial-content ${className}`.trim()}>
    <ReactMarkdown
      remarkPlugins={[[remarkGfm, { singleTilde: false }], remarkMath]}
      rehypePlugins={[
        [rehypeKatex, { strict: "ignore" }],
        [rehypeHighlight, { detect: false, plainText: ["mermaid", "diagram"] }],
      ]}
      components={{
        del({ children }) { return <span>{children}</span>; },
        h1({ children }) { return <h1><EditorialWordWrap>{children}</EditorialWordWrap></h1>; },
        h2({ children }) { return <h2><EditorialWordWrap>{children}</EditorialWordWrap></h2>; },
        h3({ children }) { return <h3><EditorialWordWrap>{children}</EditorialWordWrap></h3>; },
        h4({ children }) { return <h4><EditorialWordWrap>{children}</EditorialWordWrap></h4>; },
        h5({ children }) { return <h5><EditorialWordWrap>{children}</EditorialWordWrap></h5>; },
        h6({ children }) { return <h6><EditorialWordWrap>{children}</EditorialWordWrap></h6>; },
        table({ children }) {
          return <div className="editorial-table-scroll" tabIndex={0} aria-label="표를 가로로 스크롤해 전체 내용을 볼 수 있습니다."><table>{children}</table></div>;
        },
        pre({ node, children, ...props }) {
          const code = node?.children[0];
          if (code?.type === "element" && Array.isArray(code.properties?.className) && code.properties.className.includes("language-mermaid")) {
            const source = code.children[0];
            return <MermaidDiagram chart={String(source?.type === "text" ? source.value : "")} />;
          }
          if (code?.type === "element") {
            const classes = Array.isArray(code.properties?.className) ? code.properties.className.map(String) : [];
            const language = classes.find((name) => name.startsWith("language-"))?.slice("language-".length);
            const meta = (code.data as { meta?: string } | undefined)?.meta;
            const body = textOf(code);
            const variant = diagramFence(language, meta, body);
            const diagram = variant && parseDiagram(variant, body);
            if (diagram) return <EditorialDiagram diagram={diagram} />;
          }
          return <pre {...props}>{children}</pre>;
        },
      }}
    >{content}</ReactMarkdown>
  </div>;
}
