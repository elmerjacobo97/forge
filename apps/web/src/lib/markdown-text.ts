export function stripInlineMarkdown(raw: string): string {
  const codeSpans: string[] = [];
  const withPlaceholders = raw.replace(/`([^`]+)`/g, (_match, code: string) => {
    const index = codeSpans.push(code) - 1;
    return `\u0000CODE${index}\u0000`;
  });

  return withPlaceholders
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/(?<![\w])__(.*?)__(?![\w])/g, "$1")
    .replace(/\*(.*?)\*/g, "$1")
    .replace(/(?<![\w])_([^_]+)_(?![\w])/g, "$1")
    .replace(/~~(.*?)~~/g, "$1")
    .replace(/\u0000CODE(\d+)\u0000/g, (_match, index: string) => codeSpans[Number(index)] ?? "")
    .replace(/\s+#+\s*$/, "")
    .trim();
}

/** Flattens Markdown into one line of plain text, for previews that do not render it. */
export function markdownToPlainText(markdown: string): string {
  const lines = markdown
    .replace(/^\s*(```|~~~).*$/gm, "")
    .split("\n")
    .map((line) =>
      line
        .replace(/^\s*#{1,6}\s+(.*?)\s*#*\s*$/, "$1:")
        .replace(/^\s*>\s?/, "")
        .replace(/^\s*(?:[-*+]|\d+\.)\s+/, "")
        .replace(/^\[[ xX]\]\s+/, ""),
    );

  return stripInlineMarkdown(lines.join(" ")).replace(/\s+/g, " ").trim();
}
