// Band order on /news.
export const newsCategories = [
  ["NOTICE", "Thông báo"],
  ["EVENT", "Sự kiện"],
  ["INTRO", "Giới thiệu"],
] as const;
export type NewsCategory = (typeof newsCategories)[number][0];
export const categoryLabel = Object.fromEntries(newsCategories) as Record<
  NewsCategory,
  string
>;
export function newsDisplayDate(article: { createdAt: Date; updatedAt: Date }) {
  return article.updatedAt > article.createdAt
    ? article.updatedAt
    : article.createdAt;
}
// An article is plain text: a line starting with "## " is a subheading, lines
// starting with "- " are a list, a blank line separates paragraphs.
export type NewsBlock =
  | { type: "heading" | "paragraph"; text: string }
  | { type: "list"; items: string[] };
export function newsBlocks(content: string): NewsBlock[] {
  const blocks: NewsBlock[] = [];
  let last: NewsBlock | null = null;
  for (const line of content.split(/\r?\n/)) {
    const text = line.trim();
    if (!text) last = null;
    else if (text.startsWith("## ")) {
      blocks.push({ type: "heading", text: text.slice(3).trim() });
      last = null;
    } else if (text.startsWith("- ")) {
      if (last?.type !== "list")
        blocks.push((last = { type: "list", items: [] }));
      last.items.push(text.slice(2).trim());
    } else if (last?.type === "paragraph") last.text += "\n" + text;
    else blocks.push((last = { type: "paragraph", text }));
  }
  return blocks;
}
const EXCERPT_LENGTH = 240;
// The opening text for a card, without subheadings, cut between two words.
export function newsExcerpt(content: string): string {
  const text = content
    .split(/\r?\n/)
    .filter((l) => l.trim() && !l.trim().startsWith("## "))
    .map((l) => l.trim().replace(/^- /, ""))
    .join(" ");
  if (text.length <= EXCERPT_LENGTH) return text;
  const space = text.lastIndexOf(" ", EXCERPT_LENGTH);
  return (
    text
      .slice(0, space > 0 ? space : EXCERPT_LENGTH)
      .replace(/[\s.,;:!?…–—-]+$/, "") + "…"
  );
}
const WORDS_PER_MINUTE = 200;
export const readingMinutes = (content: string): number =>
  Math.max(
    1,
    Math.round(content.trim().split(/\s+/).length / WORDS_PER_MINUTE),
  );
