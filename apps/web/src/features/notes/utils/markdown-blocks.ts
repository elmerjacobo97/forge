import type { Nodes, Root, RootContent } from "mdast";
import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import { unified } from "unified";

const processor = unified().use(remarkParse).use(remarkGfm);

/** They point at another part of the document, so one block alone cannot represent them. */
const CROSS_BLOCK_TYPES = new Set<Nodes["type"]>([
  "definition",
  "footnoteDefinition",
  "footnoteReference",
  "imageReference",
  "linkReference",
]);

export interface MarkdownBlock {
  source: string;
  /** The exact text between this block and the next one. */
  gapAfter: string;
  dependsOnOtherBlocks: boolean;
  /** A code block without its closing fence would swallow anything written after it. */
  isUnclosedCode: boolean;
}

export interface MarkdownParts {
  leading: string;
  blocks: MarkdownBlock[];
}

function dependsOnOtherBlocks(node: Nodes): boolean {
  if (CROSS_BLOCK_TYPES.has(node.type)) return true;
  return "children" in node && node.children.some(dependsOnOtherBlocks);
}

function isUnclosedCode(node: RootContent, source: string): boolean {
  const fence = /^(`{3,}|~{3,})/.exec(source)?.[1];
  if (node.type !== "code" || !fence) return false;
  const lines = source.trimEnd().split("\n");
  const lastLine = lines.length > 1 ? (lines[lines.length - 1] ?? "").trim() : "";
  const isClosingFence = lastLine.startsWith(fence) && /^(`+|~+)$/.test(lastLine);
  return !isClosingFence;
}

function offsets(node: RootContent): { start: number; end: number } {
  return { start: node.position?.start.offset ?? 0, end: node.position?.end.offset ?? 0 };
}

/** Cuts a document into its top-level blocks. Joining every part gives back the same text. */
export function splitMarkdown(content: string): MarkdownParts {
  const { children } = processor.parse(content);
  const firstBlock = children[0];
  if (!firstBlock) return { leading: content, blocks: [] };

  return {
    leading: content.slice(0, offsets(firstBlock).start),
    blocks: children.map((node, index) => {
      const { start, end } = offsets(node);
      const nextNode = children[index + 1];
      const source = content.slice(start, end);
      return {
        source,
        gapAfter: content.slice(end, nextNode ? offsets(nextNode).start : content.length),
        dependsOnOtherBlocks: dependsOnOtherBlocks(node),
        isUnclosedCode: isUnclosedCode(node, source),
      };
    }),
  };
}

/** Keeps what the reader can see, and drops positions and list spacing. */
function meaningOf(node: Nodes): unknown {
  const { position: _position, data: _data, ...fields } = node;
  if (!("children" in fields)) return fields;

  const { children, ...ownFields } = fields;
  const meanings: unknown[] = [];
  let pendingText = "";
  for (const child of children) {
    if (child.type === "text") {
      pendingText += child.value;
      continue;
    }
    if (pendingText) meanings.push(pendingText);
    pendingText = "";
    meanings.push(meaningOf(child));
  }
  if (pendingText) meanings.push(pendingText);

  return { ...ownFields, spread: undefined, children: meanings };
}

function serializeMeaning(content: string): string {
  const root: Root = processor.parse(content);
  return JSON.stringify(meaningOf(root));
}

/** Whether two texts read the same once rendered, whatever their Markdown style is. */
export function hasSameMeaning(content: string, otherContent: string): boolean {
  return content === otherContent || serializeMeaning(content) === serializeMeaning(otherContent);
}
