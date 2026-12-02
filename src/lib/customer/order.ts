import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { toFils } from "./format";

export type OrderLineInput = { itemId: string; qty: number; choiceIds: string[]; note: string };

export type PricedLine = {
  itemId: string;
  itemName: string;
  unit: number; // fils
  qty: number;
  options: { group: string; type: string; choice: string; price_delta: number }[];
  note: string;
};

export type PriceResult =
  | { ok: true; lines: PricedLine[]; total: number }
  | { ok: false; reason: "invalid" | "limits" }
  | { ok: false; reason: "unavailable"; names: string[]; invalidIndexes: number[] };

const UUID = /^[0-9a-f-]{36}$/i;

/** Recomputes everything from the DB. Never trusts client prices or names. */
export async function priceLines(restaurantId: string, input: OrderLineInput[]): Promise<PriceResult> {
  if (!Array.isArray(input) || input.length === 0) return { ok: false, reason: "invalid" };
  if (input.length > 50) return { ok: false, reason: "limits" };
  let totalQty = 0;
  for (const l of input) {
    if (
      !l ||
      typeof l.itemId !== "string" ||
      !UUID.test(l.itemId) ||
      !Number.isInteger(l.qty) ||
      !Array.isArray(l.choiceIds) ||
      l.choiceIds.some((c) => typeof c !== "string" || !UUID.test(c)) ||
      typeof l.note !== "string"
    ) {
      return { ok: false, reason: "invalid" };
    }
    if (l.qty < 1 || l.qty > 20 || l.note.length > 140) return { ok: false, reason: "limits" };
    totalQty += l.qty;
  }
  if (totalQty > 50) return { ok: false, reason: "limits" };

  const admin = createAdminClient();
  const itemIds = [...new Set(input.map((l) => l.itemId))];
  const [items, links] = await Promise.all([
    admin
      .from("items")
      .select("id, name, base_price, is_available, category_id")
      .eq("restaurant_id", restaurantId)
      .is("deleted_at", null)
      .in("id", itemIds),
    admin.from("item_option_groups").select("item_id, group_id").eq("restaurant_id", restaurantId).in("item_id", itemIds),
  ]);
  const itemById = new Map((items.data ?? []).map((i) => [i.id, i]));
  const groupIds = [...new Set((links.data ?? []).map((l) => l.group_id))];

  const [groups, choices, cats] = await Promise.all([
    groupIds.length
      ? admin
          .from("option_groups")
          .select("id, name, type, required, min_select, max_select")
          .eq("restaurant_id", restaurantId)
          .is("deleted_at", null)
          .in("id", groupIds)
      : Promise.resolve({ data: [] as never[] }),
    groupIds.length
      ? admin
          .from("option_choices")
          .select("id, group_id, name, price_delta, is_available")
          .eq("restaurant_id", restaurantId)
          .is("deleted_at", null)
          .in("group_id", groupIds)
      : Promise.resolve({ data: [] as never[] }),
    admin.from("categories").select("id, is_active").eq("restaurant_id", restaurantId).is("deleted_at", null),
  ]);
  type G = { id: string; name: string; type: string; required: boolean; min_select: number; max_select: number };
  type C = { id: string; group_id: string; name: string; price_delta: string | number; is_available: boolean };
  const groupById = new Map((groups.data as G[]).map((g) => [g.id, g]));
  const choiceById = new Map((choices.data as C[]).map((c) => [c.id, c]));
  const activeCat = new Map((cats.data ?? []).map((c) => [c.id, c.is_active]));

  const priced: PricedLine[] = [];
  const unavailableNames: string[] = [];
  const invalidIndexes: number[] = [];
  let total = 0;

  for (const [index, l] of input.entries()) {
    const item = itemById.get(l.itemId);
    if (!item) {
      // The dish was removed after it went into this cart: drop it instead of blocking the order.
      unavailableNames.push("A dish that is no longer on the menu");
      invalidIndexes.push(index);
      continue;
    }
    const hidden = item.category_id ? activeCat.get(item.category_id) !== true : false;
    const itemGroups = (links.data ?? [])
      .filter((x) => x.item_id === item.id)
      .map((x) => groupById.get(x.group_id))
      .filter((g): g is G => !!g);

    // Selected choices must belong to this item's groups.
    const picked = [...new Set(l.choiceIds)];
    if (picked.length !== l.choiceIds.length) return { ok: false, reason: "invalid" };
    const options: PricedLine["options"] = [];
    let unavailable = !item.is_available || hidden;
    let delta = 0;

    for (const cid of picked) {
      const c = choiceById.get(cid);
      const g = c && itemGroups.find((x) => x.id === c.group_id);
      // A choice the owner has since deleted or detached: ask the customer to re-add the dish.
      if (!c || !g) {
        unavailable = true;
        continue;
      }
      if (!c.is_available) unavailable = true;
      const d = g.type === "removals" ? 0 : toFils(c.price_delta);
      delta += d;
      options.push({ group: g.name, type: g.type, choice: c.name, price_delta: d });
    }
    for (const g of unavailable ? [] : itemGroups) {
      const n = picked.filter((cid) => choiceById.get(cid)?.group_id === g.id).length;
      if (n > g.max_select || n < (g.required ? g.min_select : 0)) {
        // Rules changed since the dish was added (or no choice is left): ask the customer to re-add it.
        unavailable = true;
      }
    }
    if (unavailable) {
      unavailableNames.push(item.name);
      invalidIndexes.push(index);
      continue;
    }
    const unit = toFils(item.base_price) + delta;
    total += unit * l.qty;
    priced.push({ itemId: item.id, itemName: item.name, unit, qty: l.qty, options, note: l.note.trim() });
  }

  if (unavailableNames.length) {
    return { ok: false, reason: "unavailable", names: [...new Set(unavailableNames)], invalidIndexes };
  }
  return { ok: true, lines: priced, total };
}
