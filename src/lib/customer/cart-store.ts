"use client";

import { useSyncExternalStore } from "react";

export type CartLine = {
  id: string;
  itemId: string;
  name: string;
  unit: number; // fils, as shown to the customer
  qty: number;
  choiceIds: string[];
  options: { type: string; name: string; delta: number }[];
  note: string;
};

const EVENT = "cart-change";
const EMPTY: CartLine[] = [];
const cache = new Map<string, { raw: string | null; value: CartLine[] }>();

function read(token: string): CartLine[] {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(`cart:${token}`);
  } catch {}
  const hit = cache.get(token);
  if (hit && hit.raw === raw) return hit.value;
  let value = EMPTY;
  try {
    if (raw) value = JSON.parse(raw) as CartLine[];
  } catch {}
  cache.set(token, { raw, value });
  return value;
}

export function writeCart(token: string, lines: CartLine[]) {
  try {
    if (lines.length) localStorage.setItem(`cart:${token}`, JSON.stringify(lines));
    else localStorage.removeItem(`cart:${token}`);
  } catch {}
  window.dispatchEvent(new Event(EVENT));
}

export function useCart(token: string): CartLine[] {
  return useSyncExternalStore(
    (cb) => {
      window.addEventListener(EVENT, cb);
      window.addEventListener("storage", cb);
      return () => {
        window.removeEventListener(EVENT, cb);
        window.removeEventListener("storage", cb);
      };
    },
    () => read(token),
    () => EMPTY,
  );
}

export function addLine(token: string, line: Omit<CartLine, "id">) {
  const lines = read(token);
  const sig = (l: Omit<CartLine, "id">) => `${l.itemId}|${[...l.choiceIds].sort().join(",")}|${l.note}`;
  const match = lines.find((l) => sig(l) === sig(line));
  if (match) {
    writeCart(
      token,
      lines.map((l) => (l === match ? { ...l, qty: Math.min(20, l.qty + line.qty), unit: line.unit } : l)),
    );
  } else {
    writeCart(token, [...lines, { ...line, id: crypto.randomUUID() }]);
  }
}

// Remember the last order placed at this table so a re-scan can offer a link to it.
export type ActiveOrder = { id: string; secret: string; number: number; at: number };
export function saveActiveOrder(token: string, order: Omit<ActiveOrder, "at">) {
  try {
    localStorage.setItem(`active:${token}`, JSON.stringify({ ...order, at: Date.now() }));
  } catch {}
}
export function readActiveOrder(token: string): ActiveOrder | null {
  try {
    const raw = localStorage.getItem(`active:${token}`);
    if (!raw) return null;
    const o = JSON.parse(raw) as ActiveOrder;
    if (Date.now() - o.at > 3 * 3600 * 1000) return null;
    if (localStorage.getItem(`done:${o.id}`)) return null;
    return o;
  } catch {
    return null;
  }
}
export function markOrderDone(id: string) {
  try {
    localStorage.setItem(`done:${id}`, "1");
  } catch {}
}
