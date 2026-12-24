export interface RenderedDiagram {
  svg: string;
  /** Width in pixels at which the text has its real size. */
  width: number;
}

const VIEW_BOX_WIDTH = /viewBox="\S+ \S+ (\S+) /;

let mermaidLoader: Promise<typeof import("mermaid").default> | null = null;

/** Loaded on the first diagram, so docs without one do not download it. */
function loadMermaid() {
  mermaidLoader ??= import("mermaid")
    .then(({ default: mermaid }) => {
      // Shared docs are public: "strict" drops scripts and unsafe links from the diagram.
      mermaid.initialize({ startOnLoad: false, securityLevel: "strict", theme: "neutral" });
      return mermaid;
    })
    .catch((error: unknown) => {
      // Let the next diagram try again, for example after a network error.
      mermaidLoader = null;
      throw error;
    });
  return mermaidLoader;
}

export async function renderDiagram(id: string, source: string): Promise<RenderedDiagram> {
  const mermaid = await loadMermaid();
  const { svg } = await mermaid.render(id, source);
  return { svg, width: Number(VIEW_BOX_WIDTH.exec(svg)?.[1]) || 0 };
}
