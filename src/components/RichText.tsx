/**
 * Renders the small Markdown subset that AI replies use (headings, lists, **bold**, *italic*,
 * ==highlight==, `code`) as React elements — never as HTML, so model output can't inject markup.
 * `preserveLines` keeps single line breaks inside paragraphs (lyrics, poems).
 */
type Block = { type: "paragraph" | "heading" | "ul" | "ol"; lines: string[] };

function formatInline(value: string) {
  return value.split(/(\*\*[^*]+\*\*|==[^=]+==|\*[^*\n]+\*|`[^`]+`)/g).map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) return <strong key={index}>{part.slice(2, -2)}</strong>;
    if (part.startsWith("==") && part.endsWith("==") && part.length > 4) return <mark key={index}>{part.slice(2, -2)}</mark>;
    if (part.startsWith("*") && part.endsWith("*") && part.length > 2) return <em key={index}>{part.slice(1, -1)}</em>;
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) return <code key={index}>{part.slice(1, -1)}</code>;
    return part;
  });
}

function parse(value: string): Block[] {
  const blocks: Block[] = [];
  let current: Block | null = null;
  const push = () => { if (current?.lines.length) blocks.push(current); current = null; };
  for (const rawLine of value.replace(/\r/g, "").split("\n")) {
    const line = rawLine.trim();
    if (!line || /^(-{3,}|\*{3,}|_{3,})$/.test(line)) { push(); continue; }
    const heading = line.match(/^#{1,4}\s+(.+)$/);
    const unordered = line.match(/^[-*•]\s+(.+)$/);
    const ordered = line.match(/^\d+[.)]\s+(.+)$/);
    const type: Block["type"] = heading ? "heading" : unordered ? "ul" : ordered ? "ol" : "paragraph";
    const content = heading?.[1] ?? unordered?.[1] ?? ordered?.[1] ?? line;
    if (!current || current.type !== type || type === "heading") push();
    current ??= { type, lines: [] };
    current.lines.push(content);
  }
  push();
  return blocks;
}

export function RichText({ text, preserveLines = false, className }: { text: string; preserveLines?: boolean; className?: string }) {
  return (
    <div className={className ?? "rich-text"}>
      {parse(text).map((block, index) => {
        if (block.type === "heading") return <h4 key={index}>{formatInline(block.lines[0])}</h4>;
        if (block.type === "ul" || block.type === "ol") {
          const List = block.type;
          return <List key={index}>{block.lines.map((line, lineIndex) => <li key={lineIndex}>{formatInline(line)}</li>)}</List>;
        }
        if (preserveLines) {
          return <p key={index}>{block.lines.map((line, lineIndex) => <span key={lineIndex}>{lineIndex > 0 && <br />}{formatInline(line)}</span>)}</p>;
        }
        return <p key={index}>{formatInline(block.lines.join(" "))}</p>;
      })}
    </div>
  );
}

/** Plain text with Markdown markers removed (for copying or saving as .txt). */
export function stripMarkdown(text: string) {
  return text
    .replace(/\r/g, "")
    .replace(/^#{1,4}\s+/gm, "")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/==([^=]+)==/g, "$1")
    .replace(/(^|[^*])\*([^*\n]+)\*/g, "$1$2")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/^(-{3,}|\*{3,}|_{3,})$/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
