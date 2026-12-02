import "server-only";
import Anthropic from "@anthropic-ai/sdk";

/**
 * Reads a menu from photos/PDFs and returns structured dishes.
 * The model only PROPOSES; nothing is saved until the owner reviews it.
 */

export type ExtractedItem = { name: string; description: string; price: string | null; note: string };
export type ExtractedCategory = { name: string; items: ExtractedItem[] };
export type Extraction = { categories: ExtractedCategory[]; warnings: string[] };

export const LIMITS = { files: 5, totalBytes: 4_000_000, items: 300, categories: 40 };

const MODEL = "claude-sonnet-5-5";

const SYSTEM = `You read restaurant menus from photos and PDFs. You must always answer by calling the save_menu tool exactly once, with no other text.

Accuracy rules:
- Copy dish names, descriptions and prices exactly as printed. Never invent a dish, description or price. If text is unreadable, skip it and add a warning saying what was skipped.
- The menu is for an English-language product. If a dish has both English and another language (for example Arabic), use the English text only. If a menu is only in another language, translate names and descriptions into natural English and add one warning saying you translated.
- Keep the menu's own category names and order (Starters, Mains, Drinks...). If dishes have no heading, use the nearest sensible category such as "Menu". A category that continues on another page or photo is one category.
- If the same dish appears in several photos (overlapping shots), include it once.
- Prices: return a plain number without a currency symbol, using a dot for decimals ("7.5", "12"). Ignore thousands separators. Prices are in the venue's currency as printed (usually JOD, JD or a bare number). If prices carry a currency symbol or code other than JOD or JD (for example $, USD, SAR, EUR), you must still return the printed number and add this warning: "Prices on this menu are in <currency>. Convert them to JOD before adding."
- If a dish has several sizes or portions with different prices (for example "Small 4 / Large 6"), create one item per size and put the size in the name, such as "Latte (Large)".
- If a dish has no price, "market price", "ask your server" or similar, set price to null and put the printed words in note.
- Dietary marks and short facts (V, VG, GF, spicy, chef's recommendation) go at the end of the description, for example "Vegetarian." Do not put them in the name.
- Set menus or combos are one item; list what is included in the description.
- Add-on or modifier lists ("Add cheese +1.5", "Choose your milk") are NOT dishes. Do not create items for them; mention them in one warning so the owner can add them under Choices and extras.
- Ignore everything that is not a dish: address, phone, social media, opening hours, service-charge or tax notices, allergy disclaimers, ads and decorations.
- Names must be short. Descriptions are one or two sentences at most; leave empty when the menu gives none.
- If the images are not a menu at all, return no categories and one warning that says so.
- Warnings are short plain sentences for a restaurant owner. Only warn about things that need their attention.`;

const TOOL: Anthropic.Tool = {
  name: "save_menu",
  description: "Save the menu read from the images.",
  input_schema: {
    type: "object",
    properties: {
      categories: {
        type: "array",
        items: {
          type: "object",
          properties: {
            name: { type: "string" },
            items: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  name: { type: "string" },
                  description: { type: "string" },
                  price: { type: ["number", "null"] },
                  note: { type: "string", description: "Printed text about the price when there is no number, else empty." },
                },
                required: ["name", "description", "price", "note"],
              },
            },
          },
          required: ["name", "items"],
        },
      },
      warnings: { type: "array", items: { type: "string" } },
    },
    required: ["categories", "warnings"],
  },
};

export type Upload = { mediaType: "image/jpeg" | "image/png" | "image/webp" | "application/pdf"; data: Buffer };

/** Identify the real file type from its first bytes (the client's content-type is not trusted). */
export function sniff(buf: Buffer): Upload["mediaType"] | null {
  if (buf.length < 12) return null;
  if (buf.subarray(0, 4).toString("latin1") === "%PDF") return "application/pdf";
  if (buf[0] === 0xff && buf[1] === 0xd8) return "image/jpeg";
  if (buf.subarray(1, 4).toString("latin1") === "PNG") return "image/png";
  if (buf.subarray(0, 4).toString("latin1") === "RIFF" && buf.subarray(8, 12).toString("latin1") === "WEBP") return "image/webp";
  return null;
}

const clean = (s: unknown, max: number) => (typeof s === "string" ? s.replace(/\s+/g, " ").trim().slice(0, max) : "");

function toPrice(raw: unknown): string | null {
  const v = typeof raw === "string" && /^\s*\d+([.,]\d+)?\s*$/.test(raw) ? Number(raw.replace(",", ".")) : raw;
  if (typeof v !== "number" || !Number.isFinite(v) || v < 0 || v > 9_999_999) return null;
  return String(Math.round(v * 1000) / 1000);
}

/** Never trust model output: clamp, dedupe and drop junk. */
export function normalise(raw: unknown): Extraction {
  const input = (raw ?? {}) as { categories?: unknown; warnings?: unknown };
  const categories: ExtractedCategory[] = [];
  let total = 0;
  for (const c of Array.isArray(input.categories) ? input.categories : []) {
    if (categories.length >= LIMITS.categories) break;
    const name = clean(c?.name, 80) || "Menu";
    const seen = new Set<string>();
    const items: ExtractedItem[] = [];
    for (const i of Array.isArray(c?.items) ? c.items : []) {
      const itemName = clean(i?.name, 120);
      if (!itemName || total >= LIMITS.items) continue;
      const price = toPrice(i?.price);
      const key = `${itemName.toLowerCase()}|${price}`;
      if (seen.has(key)) continue;
      seen.add(key);
      total++;
      items.push({ name: itemName, description: clean(i?.description, 300), price, note: clean(i?.note, 80) });
    }
    if (items.length === 0) continue;
    // Merge with an earlier category of the same name (a menu spread over several photos).
    const same = categories.find((x) => x.name.toLowerCase() === name.toLowerCase());
    if (same) same.items.push(...items);
    else categories.push({ name, items });
  }
  const warnings = (Array.isArray(input.warnings) ? input.warnings : [])
    .map((w) => clean(w, 240))
    .filter(Boolean)
    .slice(0, 8);
  return { categories, warnings };
}

export class ExtractError extends Error {}

export async function extractMenu(files: Upload[]): Promise<Extraction> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new ExtractError("not-configured");
  const client = new Anthropic({ apiKey, timeout: 100_000, maxRetries: 1 });

  const content: Anthropic.ContentBlockParam[] = files.map((f) =>
    f.mediaType === "application/pdf"
      ? { type: "document", source: { type: "base64", media_type: f.mediaType, data: f.data.toString("base64") } }
      : { type: "image", source: { type: "base64", media_type: f.mediaType, data: f.data.toString("base64") } },
  );
  content.push({ type: "text", text: "Read this menu and call save_menu." });

  let message: Anthropic.Message;
  try {
    message = await client.messages.create({
      model: MODEL,
      max_tokens: 12_000,
      system: SYSTEM,
      tools: [TOOL],
      messages: [{ role: "user", content }],
    });
  } catch (e) {
    // Logged so problems (billing, key, model) show up in Vercel runtime logs.
    console.error("menu-import: Anthropic error", e instanceof Anthropic.APIError ? `${e.status} ${e.message}` : e);
    if (e instanceof Anthropic.APIError) {
      const msg = e.message.toLowerCase();
      if (e.status === 401 || e.status === 403) throw new ExtractError("not-configured");
      if (msg.includes("credit balance") || e.status === 402) throw new ExtractError("billing");
      if (e.status === 429 || e.status === 529) throw new ExtractError("busy");
      if (e.status === 400 && (msg.includes("image") || msg.includes("pdf") || msg.includes("document"))) {
        throw new ExtractError("unreadable");
      }
    }
    throw new ExtractError("failed");
  }

  const block = message.content.find((b) => b.type === "tool_use");
  if (!block || block.type !== "tool_use") throw new ExtractError("failed");
  const result = normalise(block.input);
  if (message.stop_reason === "max_tokens") {
    result.warnings.unshift("This menu is very long, so the last dishes may be missing. Import the remaining pages separately.");
  }
  return result;
}
