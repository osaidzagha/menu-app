/** Money is handled in fils (1 JOD = 1000 fils) to avoid float errors. */
export const toFils = (v: number | string) => Math.round(Number(v) * 1000);

/** 4.5 -> "4.50", 4.99 -> "4.99", 4.125 -> "4.125". No currency text: prices are plain numbers. */
export const formatAmount = (n: number) => {
  const three = n.toFixed(3);
  return three.endsWith("0") ? n.toFixed(2) : three;
};
export const formatFils = (f: number) => formatAmount(f / 1000);

/** "3" -> "Table 3"; a named spot such as "Counter" or "Takeaway" stays as is. */
export const tableName = (label: string) => (/^\d+$/.test(label.trim()) ? `Table ${label.trim()}` : label);
