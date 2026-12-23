/**
 * Returns the single canonical item ID to highlight in the Encode sidebar.
 * Guarantees at most one item is ever active for a given list of items.
 */
export function resolveActiveEncodeSidebarId(
  activeId: string,
  items: ReadonlyArray<{ id: string }>,
): string | null {
  const clean = (activeId || '').trim();
  if (!clean) return null;
  const exact = items.find((item) => item.id === clean);
  return exact ? exact.id : null;
}
