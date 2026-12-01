// Turns pasted menu text into categories and items. Pure: shared by the preview (client) and the import (server).

export type ParsedItem = { name: string; price: string; description: string };
export type ParsedCategory = { name: string; items: ParsedItem[] };
export type ParseResult = { categories: ParsedCategory[]; skipped: string[] };

export const MAX_IMPORT_ITEMS = 300;

const PRICE = /^\d{1,7}(?:[.,]\d{1,3})?$/;
const cleanPrice = (s: string) => s.replace(/\b(JOD|JD)\b/gi, "").replace(/\s/g, "").replace(",", ".");

/**
 * One item per line:  Name | price | description   (description optional)
 * Or:                 Name - 9.5     /  Name 9.5
 * A line with no price is a category heading.
 */
export function parseMenu(text: string): ParseResult {
  const categories: ParsedCategory[] = [];
  const skipped: string[] = [];
  let current: ParsedCategory | null = null;

  const push = (item: ParsedItem) => {
    if (!current) {
      current = { name: "", items: [] };
      categories.push(current);
    }
    current.items.push(item);
  };

  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;

    if (line.includes("|") || line.includes("\t")) {
      const [name = "", price = "", ...rest] = line.split(/\||\t/).map((p) => p.trim());
      const p = cleanPrice(price);
      if (name && name.length <= 120 && PRICE.test(p)) {
        push({ name, price: p, description: rest.join(" ").slice(0, 1000) });
      } else {
        skipped.push(line);
      }
      continue;
    }

    const m = line.match(/^(.*?)[\s\-–—:.]+(\d{1,7}(?:[.,]\d{1,3})?)\s*(?:JOD|JD)?$/i);
    if (m && m[1].trim() && m[1].trim().length <= 120) {
      push({ name: m[1].trim(), price: cleanPrice(m[2]), description: "" });
      continue;
    }

    if (line.length <= 80) {
      current = { name: line.replace(/[:\-–—]+$/, "").trim(), items: [] };
      categories.push(current);
    } else {
      skipped.push(line);
    }
  }
  return { categories: categories.filter((c) => c.items.length > 0), skipped };
}
