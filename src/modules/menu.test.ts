import { describe, expect, it } from 'vitest';
import { groupModules } from './menu';

const entries = [
  { name: 'Vycentrovanie dielu', group: 'Meranie' },
  { name: 'Závity', group: 'Výpočty' },
  { name: 'Nulový bod', group: 'Meranie' },
];
const listed = (query: string) =>
  groupModules(entries, query).map((group) => [group.name, ...group.entries.map((e) => e.name)]);

describe('groupModules', () => {
  it('groups in registration order', () => {
    expect(listed('')).toEqual([
      ['Meranie', 'Vycentrovanie dielu', 'Nulový bod'],
      ['Výpočty', 'Závity'],
    ]);
  });

  it.each(['zavity', ' ZÁVI ', 'vit'])('finds %j regardless of case and diacritics', (query) => {
    expect(listed(query)).toEqual([['Výpočty', 'Závity']]);
  });

  it('returns no groups when nothing matches', () => {
    expect(listed('frézka')).toEqual([]);
  });
});
