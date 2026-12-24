import type { MarkdownManager } from "@tiptap/markdown";
import type { Node as EditorNode, Schema } from "@tiptap/pm/model";
import type { JSONContent } from "@tiptap/react";

import { hasSameMeaning, splitMarkdown, type MarkdownBlock } from "./markdown-blocks";

export const RAW_BLOCK_NAME = "rawMarkdown";
const DEFAULT_GAP = "\n\n";

type MarkdownConverter = Pick<MarkdownManager, "parse" | "serialize">;

export interface VisualDocument {
  /** What the editor shows. */
  node: EditorNode;
  /** The Markdown of an edited copy. Blocks nobody touched keep their exact text. */
  toMarkdown: (editedNode: EditorNode) => string;
}

function keyOf(node: EditorNode): string {
  return JSON.stringify(node.toJSON());
}

/** The serializer escapes every underscore and repeats bare links; both are noise to read. */
function withoutNoise(markdown: string): string {
  const candidate = markdown
    .replace(/(?<=\w)\\_(?=\w)/g, "_")
    .replace(
      /\[(https?:\/\/[^\]\s]+)\]\(([^)\s]+)\)/g,
      (link: string, text: string, url: string) => (text.replace(/\\/g, "") === url ? url : link),
    );
  return hasSameMeaning(candidate, markdown) ? candidate : markdown;
}

function serializeNode(node: EditorNode, converter: MarkdownConverter): string {
  if (node.type.name === RAW_BLOCK_NAME) return String(node.attrs.source);
  const content: JSONContent[] = [node.toJSON() as JSONContent];
  return withoutNoise(converter.serialize({ type: "doc", content }).trim());
}

/** Returns null when the editor would lose or change something in the block. */
function parseBlock(
  block: MarkdownBlock,
  schema: Schema,
  converter: MarkdownConverter,
): EditorNode | null {
  if (block.dependsOnOtherBlocks) return null;

  try {
    const [content, ...others] = converter.parse(block.source).content ?? [];
    if (!content || others.length > 0) return null;

    const node = schema.nodeFromJSON(content);
    node.check();
    return hasSameMeaning(serializeNode(node, converter), block.source) ? node : null;
  } catch {
    return null;
  }
}

function isEmptyParagraph(node: EditorNode): boolean {
  return node.type.name === "paragraph" && node.content.size === 0;
}

/**
 * Opens Markdown for visual editing without rewriting it: only the blocks that change are
 * serialized again, and the ones the editor cannot represent are kept as protected text.
 */
export function openVisualDocument(
  content: string,
  schema: Schema,
  converter: MarkdownConverter,
): VisualDocument {
  const { leading, blocks } = splitMarkdown(content);
  const nodes = blocks.map(
    (block) =>
      parseBlock(block, schema, converter) ?? schema.node(RAW_BLOCK_NAME, { source: block.source }),
  );

  const indexesByKey = new Map<string, number[]>();
  nodes.forEach((node, index) => {
    if (blocks[index]?.isUnclosedCode) return;
    const key = keyOf(node);
    indexesByKey.set(key, [...(indexesByKey.get(key) ?? []), index]);
  });

  // Editing a block leaves the other nodes as the same objects, so they are looked up only once.
  const keys = new WeakMap<EditorNode, string>();
  const markdowns = new WeakMap<EditorNode, string>();

  function originalIndexes(node: EditorNode): number[] {
    const key = keys.get(node) ?? keyOf(node);
    keys.set(node, key);
    return indexesByKey.get(key) ?? [];
  }

  function markdownOf(node: EditorNode): string {
    const markdown = markdowns.get(node) ?? serializeNode(node, converter);
    markdowns.set(node, markdown);
    return markdown;
  }

  function toMarkdown(editedNode: EditorNode): string {
    let markdown = leading;
    let previousIndex: number | null = null;
    let isFirst = true;

    for (const node of editedNode.children) {
      if (isEmptyParagraph(node)) continue;

      const indexes = originalIndexes(node);
      const lastIndex: number = previousIndex ?? -1;
      const index: number | null =
        indexes.find((candidate) => candidate > lastIndex) ?? indexes[0] ?? null;
      const original = index === null ? undefined : blocks[index];

      if (!isFirst) {
        const isNextOriginal = previousIndex !== null && index === previousIndex + 1;
        markdown += isNextOriginal ? (blocks[lastIndex]?.gapAfter ?? DEFAULT_GAP) : DEFAULT_GAP;
      }
      markdown += original?.source ?? markdownOf(node);
      previousIndex = index;
      isFirst = false;
    }

    return markdown + (blocks[blocks.length - 1]?.gapAfter ?? "");
  }

  return {
    node: schema.node("doc", null, nodes.length > 0 ? nodes : [schema.node("paragraph")]),
    toMarkdown,
  };
}
