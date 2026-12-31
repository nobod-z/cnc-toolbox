/** Which modules the menu lists and under what headings. */

/** From this many modules the menu offers a search box. */
export const SEARCH_FROM = 6;

export interface MenuEntry {
  name: string;
  group: string;
}

/** Lower case without diacritics, so "zavity" finds "Závity". */
function fold(text: string): string {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

/** Matching entries by group, both in the order they are registered. */
export function groupModules<T extends MenuEntry>(
  entries: readonly T[],
  query: string,
): { name: string; entries: T[] }[] {
  const wanted = fold(query.trim());
  const groups = new Map<string, T[]>();
  for (const entry of entries) {
    if (!fold(entry.name).includes(wanted)) continue;
    const group = groups.get(entry.group);
    if (group) group.push(entry);
    else groups.set(entry.group, [entry]);
  }
  return [...groups].map(([name, matches]) => ({ name, entries: matches }));
}
