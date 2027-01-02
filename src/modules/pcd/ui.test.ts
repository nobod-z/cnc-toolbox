// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PcdModule } from './PcdModule';
import { createDefaultState, STORAGE_KEY, type PcdState } from './state';

const NONE = '–.–––bez hodnoty';

let root: Root;
let wide: boolean;

const find = <T extends Element = HTMLElement>(selector: string): T => {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`Missing ${selector}`);
  return element;
};
const all = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)];
const field = (name: string) => find<HTMLInputElement>(`[data-cell="${name}"]`);
const tap = (name: string) => act(() => field(name).click());
const press = (...names: string[]) =>
  names.forEach((name) =>
    act(() => {
      const match = all('.ctr-keypad button').find(
        (button) => (button.getAttribute('aria-label') ?? button.textContent) === name,
      );
      if (!match) throw new Error(`Missing key ${name}`);
      match.click();
    }),
  );
const mode = (label: string) =>
  act(() => all('.ctr-segmented label').find((l) => l.textContent === label)!.querySelector('input')!.click());

const axes = () => all('.ctr-readout .ctr-value').map((value) => value.textContent);
const status = () => find('.ctr-state').textContent;
const title = () => find('#pcd-result-title').textContent;
const messages = () => find('.ctr-messages').textContent;
const rows = () =>
  all('.pcd-holes tbody tr').map((row) => [...row.children].map((cell) => cell.textContent));
const selectedRow = () => find('.pcd-holes tr[data-active] button').textContent;
const selectedMark = () => find('.pcd-hole[data-active] text').textContent;

function open(saved?: Partial<PcdState>) {
  if (saved) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...createDefaultState(), ...saved }));
  }
  const container = document.createElement('div');
  document.body.replaceChildren(container);
  root = createRoot(container);
  act(() => root.render(createElement(PcdModule)));
}

const reopen = () => {
  act(() => root.unmount());
  open();
};

/** Clicks the dial at a point given in its own units, y up. */
function clickDial(x: number, y: number) {
  const svg = find<SVGSVGElement>('.ctr-dial');
  act(() => void svg.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: x, clientY: -y })));
}

beforeEach(() => {
  wide = false;
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('matchMedia', () => ({ matches: wide }));
  // One CSS pixel is one dial unit here.
  vi.stubGlobal(
    'DOMPoint',
    class {
      constructor(
        public x: number,
        public y: number,
      ) {}
      matrixTransform() {
        return this;
      }
    },
  );
  Object.defineProperty(SVGElement.prototype, 'getScreenCTM', {
    value: () => ({ inverse: () => ({}) }),
    configurable: true,
  });
  Element.prototype.scrollIntoView = vi.fn();
  localStorage.clear();
});

afterEach(() => {
  act(() => root.unmount());
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('result', () => {
  it('starts without a result and asks for the diameter', () => {
    open();
    expect(status()).toBe('Bez výsledku');
    expect(title()).toBe('Poloha diery');
    expect(axes()).toEqual([NONE, NONE]);
    expect(messages()).toBe('Zadajte: priemer.');
    expect(rows()).toEqual([]);
    expect(all('.pcd-hole')).toEqual([]);
  });

  it('computes a full circle around a shifted center', () => {
    open({ diameterMm: '100', count: '4', centerXMm: '10', centerYMm: '-20,5' });
    expect(status()).toBe('Vypočítané');
    expect(axes()).toEqual(['+60.000', '−20.500']);
    expect(rows()).toEqual([
      ['1', '0.000', '+60.000', '−20.500'],
      ['2', '90.000', '+10.000', '+29.500'],
      ['3', '180.000', '−40.000', '−20.500'],
      ['4', '270.000', '+10.000', '−70.500'],
    ]);
  });

  it('shows the span only for an arc, with holes on both ends', () => {
    open({ diameterMm: '100', count: '4', spanDeg: '90' });
    expect(document.querySelector('[data-cell="spanDeg"]')).toBeNull();
    mode('Oblúk');
    expect(field('spanDeg').value).toBe('90');
    expect(rows().map((row) => row[1])).toEqual(['0.000', '30.000', '60.000', '90.000']);
    mode('Plný kruh');
    expect(rows().map((row) => row[1])).toEqual(['0.000', '90.000', '180.000', '270.000']);
  });

  it('lists all 24 holes', () => {
    open({ diameterMm: '100', count: '24' });
    expect(rows()).toHaveLength(24);
    expect(all('.pcd-hole text')).toHaveLength(24);
  });

  it.each<[string, Partial<PcdState>]>([
    ['empty', { diameterMm: '' }],
    ['a bare minus', { centerXMm: '-' }],
    ['two separators', { diameterMm: '1,2.3' }],
    ['zero diameter', { diameterMm: '0' }],
    ['too few holes', { count: '2' }],
    ['too many holes', { count: '25' }],
    ['a fraction of a hole', { count: '3.5' }],
  ])('shows no coordinates for %s', (_name, overrides) => {
    open({ diameterMm: '100', ...overrides });
    expect(status()).toBe('Bez výsledku');
    expect(axes()).toEqual([NONE, NONE]);
    expect(rows()).toEqual([]);
  });

  it('drops old coordinates as soon as a value becomes unusable', () => {
    open({ diameterMm: '8' });
    expect(axes()[0]).toBe('+4.000');
    tap('centerXMm');
    press('Zmazať znak');
    expect(axes()).toEqual([NONE, NONE]);
    expect(all('.pcd-hole')).toEqual([]);
  });

  it('warns about ends that nearly meet but keeps the result', () => {
    open({ diameterMm: '100', mode: 'arc', spanDeg: '359.9' });
    expect(status()).toBe('Overiť');
    expect(messages()).toBe('Krajné diery sú veľmi blízko pri sebe, skontrolujte rozsah oblúka.');
    expect(axes()[0]).toBe('+50.000');
    mode('Plný kruh');
    expect(status()).toBe('Vypočítané');
  });
});

describe('selection', () => {
  it('goes from the table to the dial and the readout', () => {
    open({ diameterMm: '100', count: '4' });
    act(() => all('.pcd-holes tbody td')[3]!.click());
    expect(selectedMark()).toBe('2');
    expect(title()).toBe('Poloha diery 2');
    expect(axes()).toEqual(['0.000', '+50.000']);
    act(() => find('[aria-label="Vybrať dieru 3"]').click());
    expect(selectedMark()).toBe('3');
    expect(find('[aria-pressed="true"]').textContent).toBe('3');
  });

  it('goes from the dial to the table, and misses change nothing', () => {
    open({ diameterMm: '100', count: '4' });
    clickDial(3, 110);
    expect(selectedRow()).toBe('2');
    expect(title()).toBe('Poloha diery 2');
    clickDial(0, 0);
    expect(selectedRow()).toBe('2');
  });

  it('brings the row into view only beside the dial, never on a phone', () => {
    open({ diameterMm: '100', count: '4' });
    clickDial(0, 120);
    expect(Element.prototype.scrollIntoView).not.toHaveBeenCalled();
    wide = true;
    clickDial(-120, 0);
    expect(Element.prototype.scrollIntoView).toHaveBeenCalledOnce();
  });

  it('draws the selected hole last and only once', () => {
    open({ diameterMm: '100', count: '4' });
    expect(all('.pcd-hole').at(-1)?.hasAttribute('data-active')).toBe(true);
    expect(all('.pcd-hole-ring')).toHaveLength(1);
  });

  it('falls back to the last hole when the count drops', () => {
    open({ diameterMm: '100', count: '6' });
    act(() => find('[aria-label="Vybrať dieru 6"]').click());
    tap('count');
    press('4');
    expect(title()).toBe('Poloha diery 4');
    expect(selectedRow()).toBe('4');
    expect(selectedMark()).toBe('4');
  });
});

describe('keypad', () => {
  it('types decimals without losing the result on the way', () => {
    open();
    press('1', '2');
    expect(axes()[0]).toBe('+6.000');
    press('Desatinná bodka');
    expect(field('diameterMm').value).toBe('12.');
    expect(axes()[0]).toBe('+6.000');
    press('5');
    expect(axes()[0]).toBe('+6.250');
  });

  it('replaces a finished value with the first key, then appends', () => {
    open({ diameterMm: '100' });
    tap('count');
    press('1', '2');
    expect(field('count').value).toBe('12');
    tap('centerXMm');
    press('Zmeniť znamienko', '7');
    expect(field('centerXMm').value).toBe('-7');
  });

  it('steps through the visible fields only', () => {
    open();
    const names = Array.from({ length: 5 }, () => {
      press('Ďalšie pole');
      return find('.pcd-field[data-active]').getAttribute('data-field');
    });
    expect(names).toEqual(['count', 'startAngleDeg', 'centerXMm', 'centerYMm', 'diameterMm']);
  });

  it('moves off the span when it disappears', () => {
    open({ mode: 'arc' });
    tap('spanDeg');
    press('Zväčšiť uhol o 5 stupňov');
    expect(field('spanDeg').value).toBe('185');
    mode('Plný kruh');
    expect(find('#ctr-keypad-title').textContent).toBe('Začiatočný uhol');
    press('9');
    expect(field('startAngleDeg').value).toBe('9');
  });

  it('turns off the keys that make no sense', () => {
    open();
    const disabled = () =>
      all('.ctr-pad button:disabled').map((b) => b.getAttribute('aria-label') ?? b.textContent);
    tap('count');
    expect(disabled()).toEqual([
      'Zmeniť znamienko',
      'Desatinná bodka',
      'Zmenšiť uhol o 5 stupňov',
      'Zväčšiť uhol o 5 stupňov',
    ]);
    tap('startAngleDeg');
    expect(disabled()).toEqual([]);
  });
});

describe('clearing and saving', () => {
  const hold = (ms: number) => {
    const button = find('.ctr-hold-button');
    const send = (type: string) =>
      act(() => void button.dispatchEvent(new KeyboardEvent(type, { key: 'Enter', bubbles: true })));
    send('keydown');
    act(() => void vi.advanceTimersByTime(ms));
    send('keyup');
  };

  it('clears only after a full 2 s hold', () => {
    vi.useFakeTimers();
    open({ diameterMm: '100', count: '8', mode: 'arc' });
    hold(1900);
    expect(field('diameterMm').value).toBe('100');
    hold(2000);
    expect(field('diameterMm').value).toBe('');
    expect(field('count').value).toBe('6');
    expect(document.querySelector('[data-cell="spanDeg"]')).toBeNull();
    expect(find('.ctr-hold-button').getAttribute('aria-disabled')).toBe('true');
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!)).toEqual(createDefaultState());
  });

  it('remembers inputs under its own key', () => {
    open();
    expect(localStorage.length).toBe(0);
    press('8', '0');
    mode('Oblúk');
    expect(Object.keys(localStorage)).toEqual(['cnc-helper.pcd.v1']);
    reopen();
    expect(field('diameterMm').value).toBe('80');
    expect(field('spanDeg').value).toBe('180');
  });

  it('opens with defaults when stored data is corrupted', () => {
    localStorage.setItem(STORAGE_KEY, '{"mode":"arc"');
    open();
    expect(field('count').value).toBe('6');
  });

  it('keeps working and says so when saving fails', () => {
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new Error('blocked');
    });
    open();
    expect(document.querySelector('[role="alert"]')).toBeNull();
    press('8');
    expect(axes()[0]).toBe('+4.000');
    expect(find('[role="alert"]').textContent).toContain('Zadanie sa nepodarilo uložiť.');
  });
});
