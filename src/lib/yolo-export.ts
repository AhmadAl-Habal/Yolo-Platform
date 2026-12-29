/** Count original images, never boxes. A lone example gets no validation split. */
export function exportCounts(count: number, includeTest: boolean) {
  const test = includeTest && count >= 3 ? Math.max(1, Math.round(count * 0.1)) : 0;
  const valid = count >= 2 ? Math.max(1, Math.round(count * 0.2)) : 0;
  return { train: count - valid - test, valid, test };
}
