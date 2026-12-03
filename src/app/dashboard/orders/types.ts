export const BOARD_ORDER_SELECT =
  "id, order_number, status, customer_note, total, created_at, tables(label), order_items(id, item_name, quantity, selected_options, note)";
export const BOARD_REQUEST_SELECT = "id, type, created_at, tables(label)";

export type BoardStatus = "awaiting_payment" | "new" | "preparing" | "ready" | "served" | "cancelled";
export type BoardOrder = {
  id: string;
  order_number: number;
  status: BoardStatus;
  customer_note: string | null;
  total: number | string;
  created_at: string;
  tables: { label: string } | { label: string }[] | null;
  order_items: {
    id: string;
    item_name: string;
    quantity: number;
    selected_options: { type: string; group: string; choice: string; price_delta: number }[];
    note: string | null;
  }[];
};
export type BoardRequest = {
  id: string;
  type: "waiter" | "bill";
  created_at: string;
  tables: { label: string } | { label: string }[] | null;
};

export const tableLabel = (t: BoardOrder["tables"]) => (Array.isArray(t) ? t[0]?.label : t?.label) ?? "?";
