"use client";

import { useEffect, useId, useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowExpand01Icon } from "@hugeicons/core-free-icons";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { renderDiagram, type RenderedDiagram } from "../utils/render-diagram";

const MAX_EXPANDED_SCALE = 2;

function DiagramImage({ svg, className }: { svg: string; className?: string }) {
  return (
    <div
      className={cn("mermaid-diagram [&>svg]:mx-auto [&>svg]:h-auto", className)}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}

function ExpandedDiagram({ svg, width }: RenderedDiagram) {
  return (
    <Dialog>
      <DialogTrigger
        render={
          <Button
            type="button"
            size="icon-sm"
            variant="outline"
            className="absolute top-2 right-2"
            aria-label="Expand diagram"
          />
        }
      >
        <HugeiconsIcon
          icon={ArrowExpand01Icon}
          strokeWidth={2}
        />
      </DialogTrigger>
      <DialogContent className="h-[90dvh] grid-cols-1 grid-rows-[auto_minmax(0,1fr)] gap-4 sm:max-w-[calc(100%-4rem)]">
        <DialogHeader className="pr-8">
          <DialogTitle>Diagram</DialogTitle>
          <DialogDescription>Scroll to see the parts that do not fit.</DialogDescription>
        </DialogHeader>
        <div className="-mx-6 -mb-6 overflow-auto px-6 pb-6">
          <div
            className="mx-auto"
            style={{ minWidth: width, maxWidth: width * MAX_EXPANDED_SCALE }}
          >
            <DiagramImage
              svg={svg}
              className="[&>svg]:max-w-none!"
            />
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** A Mermaid code block, drawn. If it cannot be drawn, the reader still gets its text. */
export function DocDiagram({ source }: { source: string }) {
  const id = `diagram-${useId().replace(/\W/g, "")}`;
  const [diagram, setDiagram] = useState<RenderedDiagram | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isCurrent = true;

    renderDiagram(id, source).then(
      (rendered) => {
        if (!isCurrent) return;
        setDiagram(rendered);
        setError(null);
      },
      (reason: unknown) => {
        if (isCurrent) setError(reason instanceof Error ? reason.message : String(reason));
      },
    );

    return () => {
      isCurrent = false;
    };
  }, [id, source]);

  return (
    <figure className="relative my-4 rounded-lg border border-border/60 p-3.5">
      {diagram ? (
        <>
          {/* Room for the button, so it never covers a box of the diagram. */}
          <DiagramImage
            svg={diagram.svg}
            className="pt-9"
          />
          <ExpandedDiagram {...diagram} />
        </>
      ) : (
        <pre className="overflow-x-auto font-mono text-[13px] leading-6">{source}</pre>
      )}
      {error ? (
        <figcaption className="mt-3 border-t border-border/60 pt-3 text-xs text-destructive">
          <p className="font-medium">This diagram has an error.</p>
          <pre className="mt-1 font-mono whitespace-pre-wrap">{error}</pre>
        </figcaption>
      ) : null}
    </figure>
  );
}
