// Turns the generator's simple markdown (#, ##, ###, "- " bullets, **bold**) into
// blocks the UI can render safely as React elements, with no HTML injection.

export type Inline = { text: string; bold: boolean };
export type Block =
  | { kind: "h1" | "h2" | "h3" | "p" | "li"; parts: Inline[] };

export function parseInline(text: string): Inline[] {
  return text
    .split(/(\*\*[^*]+\*\*)/g)
    .filter((s) => s !== "")
    .map((s) =>
      s.startsWith("**") && s.endsWith("**") && s.length > 4
        ? { text: s.slice(2, -2), bold: true }
        : { text: s, bold: false }
    );
}

export function parseCvMarkdown(md: string): Block[] {
  const blocks: Block[] = [];
  for (const raw of md.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const m = line.match(/^(#{1,3})\s+(.*)$/);
    if (m) {
      blocks.push({ kind: (["h1", "h2", "h3"] as const)[m[1].length - 1], parts: parseInline(m[2]) });
    } else if (/^[-*]\s+/.test(line)) {
      blocks.push({ kind: "li", parts: parseInline(line.replace(/^[-*]\s+/, "")) });
    } else {
      blocks.push({ kind: "p", parts: parseInline(line) });
    }
  }
  return blocks;
}
