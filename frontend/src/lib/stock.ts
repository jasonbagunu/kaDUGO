/** Display-only: a blood type with zero available stock reads "No Blood". Data stays numeric. */
export const NO_BLOOD = "No Blood";
export const formatStock = (n: number | null | undefined): string | number => (n === 0 ? NO_BLOOD : n ?? 0);
/** Status label for a blood type: zero units is "No Stock"; some-but-few is "Low Stock". */
export const stockStatus = (usable: number, isLow: boolean): "No Stock" | "Low Stock" | null =>
  usable === 0 ? "No Stock" : isLow ? "Low Stock" : null;
export const isNoStock = (n: number | null | undefined) => (n ?? 0) === 0;
