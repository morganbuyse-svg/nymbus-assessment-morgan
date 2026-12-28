/** Counts the whitespace-separated words in a button label. */
export function countWords(label: string): number {
  const trimmed = label.trim();
  return trimmed === '' ? 0 : trimmed.split(/\s+/).length;
}
