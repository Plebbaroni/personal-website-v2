/** "2026-12-12" -> "12/26", matching the caption style on the main page. */
export function shortDate(iso: string) {
  const [y, m] = iso.split("-");
  return `${m}/${y.slice(2)}`;
}
