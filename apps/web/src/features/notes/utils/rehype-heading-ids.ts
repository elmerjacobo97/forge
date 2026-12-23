import type { ExtraProps } from "react-markdown";

import { createHeadingSlugger } from "./extract-headings";

type HastElement = NonNullable<ExtraProps["node"]>;
type HastNode = HastElement | HastElement["children"][number];

const ANCHORED_HEADINGS = new Set(["h1", "h2", "h3"]);

function textFromNode(node: HastNode): string {
  if (node.type === "text") return node.value;
  if (node.type === "element") return node.children.map(textFromNode).join("");
  return "";
}

/**
 * Assigns heading ids while the tree is processed instead of while React renders,
 * so re-renders never advance the slug counter and break table of contents links.
 */
export function rehypeHeadingIds() {
  return (tree: { children: HastNode[] }) => {
    const slug = createHeadingSlugger();

    function assignIds(nodes: HastNode[]) {
      for (const node of nodes) {
        if (node.type !== "element") continue;
        if (ANCHORED_HEADINGS.has(node.tagName)) {
          node.properties.id = slug(textFromNode(node));
        }
        assignIds(node.children);
      }
    }

    assignIds(tree.children);
  };
}
