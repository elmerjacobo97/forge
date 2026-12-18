import { cn } from "@/lib/utils";
import type { TocHeading } from "../utils/extract-headings";

export function DocToc({
  headings,
  className,
}: {
  headings: TocHeading[];
  className?: string;
}) {
  if (headings.length === 0) return null;

  return (
    <nav
      aria-label="Table of contents"
      className={cn("w-52 shrink-0", className)}
    >
      <p className="mb-2 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
        On this page
      </p>
      <ul className="space-y-1 border-l border-border text-xs">
        {headings.map((heading) => (
          <li key={heading.id}>
            <a
              href={`#${heading.id}`}
              className={cn(
                "block truncate py-0.5 text-muted-foreground transition-colors hover:text-foreground",
                heading.level === 1 && "pl-3 font-medium text-foreground/85",
                heading.level === 2 && "pl-5",
                heading.level === 3 && "pl-7 text-[11px]",
              )}
            >
              {heading.text}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
