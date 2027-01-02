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
  all('.pcd-holes tbody tr').map((row) =>
    [...row.children].slice(0, 4).map((cell) => cell.textContent),
  );
const markButton = () => find('.pcd-mark button');
const rowMark = (number: number) => find(`.pcd-holes [aria-label="Diera ${number} hotová"]`);
/** Numbers of the done holes as the table, its buttons and the dial show them. */
const doneHoles = () => ({
  rows: all('.pcd-holes tr[data-done] th').map((cell) => cell.textContent),
  pressed: all('.pcd-holes td [aria-pressed="true"]').map((b) => b.getAttribute('aria-label')),
  dial: all('.pcd-hole[data-done] text')
    .map((text) => text.textContent)
    .sort(),
});
const expectDone = (...numbers: string[]) =>
  expect(doneHoles()).toEqual({
    rows: numbers,
    pressed: numbers.map((number) => `Diera ${number} hotová`),
    dial: numbers,
  });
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
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('max-width') ? !wide : wide,
  }));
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

  it('shows the span field without a helper note or a dangling description', () => {
    open({ diameterMm: '100', mode: 'arc' });
    expect(find('.pcd-fields').textContent).not.toContain('Od prvej');
    expect(all('.pcd-field [aria-describedby]')).toEqual([]);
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
    act(() => find('.pcd-holes tbody tr:nth-child(2) td').click());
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

describe('done marks', () => {
  it('marks and unmarks the selected hole with a fixed label', () => {
    open({ diameterMm: '100', count: '4' });
    clickDial(0, 120);
    expectDone();
    expect(markButton().textContent).toBe('Diera 2 hotová');
    act(() => markButton().click());
    expectDone('2');
    expect(markButton().textContent).toBe('Diera 2 hotová');
    expect(markButton().getAttribute('aria-pressed')).toBe('true');
    expect(find('.ctr-dial').getAttribute('aria-label')).toContain('hotové diery: 1');
    act(() => markButton().click());
    expectDone();
    expect(markButton().getAttribute('aria-pressed')).toBe('false');
  });

  it('marks from a row without selecting it, and selecting never marks', () => {
    open({ diameterMm: '100', count: '4' });
    act(() => rowMark(3).click());
    expectDone('3');
    expect(selectedRow()).toBe('1');
    clickDial(-120, 0);
    act(() => all('.pcd-holes tbody tr')[3]!.click());
    expect(selectedRow()).toBe('4');
    expectDone('3');
  });

  it('keeps a hole both selected and done', () => {
    open({ diameterMm: '100', count: '4', done: [0, 1] });
    expect(all('.pcd-hole[data-active][data-done] .pcd-hole-ring')).toHaveLength(1);
    expect(all('.pcd-hole-check')).toHaveLength(2);
  });

  it('draws crowded done holes as dots without a check', () => {
    open({ diameterMm: '100', count: '24', mode: 'arc', spanDeg: '90', done: [0, 5, 6] });
    expect(all('.pcd-hole[data-done]')).toHaveLength(3);
    expect(all('.pcd-hole-check')).toHaveLength(1);
  });

  it('offers nothing to mark without a result', () => {
    open();
    expect(markButton().hasAttribute('disabled')).toBe(true);
    expect(markButton().textContent).toBe('Diera hotová');
  });

  it.each<[string, Partial<PcdState>]>([
    ['incomplete', { diameterMm: '' }],
    ['invalid', { count: '25' }],
  ])('cannot mark anything while the input is %s', (_name, overrides) => {
    open({ diameterMm: '100', ...overrides, done: [0] });
    expect(status()).toBe('Bez výsledku');
    expect(markButton().hasAttribute('disabled')).toBe(true);
    expect(markButton().getAttribute('aria-pressed')).toBe('false');
    expect(all('.pcd-holes td button')).toEqual([]);
    act(() => markButton().click());
    expect(localStorage.getItem(STORAGE_KEY)).toContain('"done":[0]');
    expectDone();
  });

  it('turns marking off as soon as the result is lost', () => {
    open({ diameterMm: '8', done: [0] });
    expect(markButton().hasAttribute('disabled')).toBe(false);
    press('Zmazať znak');
    expect(status()).toBe('Bez výsledku');
    expect(markButton().hasAttribute('disabled')).toBe(true);
    press('8');
    expect(markButton().hasAttribute('disabled')).toBe(false);
    expectDone();
  });

  it('opens data saved before the marks existed', () => {
    const { done: _done, ...legacy } = createDefaultState();
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...legacy, diameterMm: '80', count: '4' }));
    open();
    expect(field('diameterMm').value).toBe('80');
    expect(rows()).toHaveLength(4);
    expectDone();
    act(() => rowMark(2).click());
    expectDone('2');
  });

  it('drops damaged marks but keeps the inputs', () => {
    open({ diameterMm: '80', count: '4', centerXMm: '5', done: [2, 2, -1, 4, 99, 0] });
    expect(field('diameterMm').value).toBe('80');
    expect(field('count').value).toBe('4');
    expect(field('centerXMm').value).toBe('5');
    expectDone('1', '3');
  });

  it('survives reopening', () => {
    open({ diameterMm: '100', count: '4' });
    act(() => rowMark(2).click());
    act(() => rowMark(4).click());
    reopen();
    expectDone('2', '4');
  });

  it('drops all marks when the geometry changes, and they do not come back', () => {
    open({ diameterMm: '100', count: '4', done: [1, 2] });
    tap('startAngleDeg');
    expectDone('2', '3');
    press('Zväčšiť uhol o 5 stupňov');
    expectDone();
    press('Zmenšiť uhol o 5 stupňov');
    expectDone();
    act(() => rowMark(1).click());
    mode('Oblúk');
    expectDone();
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).done).toEqual([]);
  });
});

describe('dragging', () => {
  // The stubbed dial: one CSS pixel is one unit, centered on (0, 0), y down on screen.
  const spot = (angleDeg: number) => ({
    clientX: 120 * Math.cos((angleDeg * Math.PI) / 180),
    clientY: -120 * Math.sin((angleDeg * Math.PI) / 180),
  });
  const send = (type: string, at: { clientX: number; clientY: number }) =>
    act(
      () =>
        void find('.ctr-dial').dispatchEvent(
          new PointerEvent(type, { bubbles: true, pointerId: 1, button: 0, ...at }),
        ),
    );
  /** Presses at the first angle, passes through the rest and lets go. */
  const drag = (...angles: number[]) => {
    send('pointerdown', spot(angles[0]!));
    angles.slice(1).forEach((angle) => send('pointermove', spot(angle)));
    send('pointerup', spot(angles.at(-1)!));
    send('click', spot(angles.at(-1)!));
  };
  const keypadTitle = () => find('#ctr-keypad-title').textContent;
  const hint = () => find('.pcd-lock-hint').textContent;

  beforeEach(() => {
    SVGElement.prototype.setPointerCapture = vi.fn();
  });

  it('turns the circle in 5 degree steps, across the seam too', () => {
    open({ diameterMm: '100', count: '4' });
    drag(0, -8);
    expect(field('startAngleDeg').value).toBe('350');
    expect(keypadTitle()).toBe('Začiatočný uhol');
    drag(350, 370, 383);
    expect(field('startAngleDeg').value).toBe('25');
  });

  it('turns the circle by the selected hole and keeps it selected', () => {
    open({ diameterMm: '100', count: '4' });
    clickDial(0, 120);
    drag(90, 112);
    expect(field('startAngleDeg').value).toBe('20');
    expect(selectedRow()).toBe('2');
  });

  it('moves the ends of an arc, never its middle', () => {
    open({ diameterMm: '100', count: '4', mode: 'arc', spanDeg: '90' });
    drag(30, 60);
    expect(field('startAngleDeg').value).toBe('0');
    drag(90, 150, 211);
    expect(field('spanDeg').value).toBe('210');
    expect(keypadTitle()).toBe('Rozsah oblúka');
    expect(selectedRow()).toBe('4');
    drag(0, 22);
    expect(field('startAngleDeg').value).toBe('20');
    expect(field('spanDeg').value).toBe('210');
  });

  it('takes a short press as a tap and rounds nothing', () => {
    open({ diameterMm: '100', count: '4', startAngleDeg: '12.3' });
    clickDial(-25, 117);
    expect(selectedRow()).toBe('2');
    const first = spot(12.3);
    send('pointerdown', first);
    send('pointermove', { clientX: first.clientX + 3, clientY: first.clientY });
    send('pointerup', first);
    expect(selectedRow()).toBe('1');
    expect(field('startAngleDeg').value).toBe('12.3');
    expect(localStorage.getItem(STORAGE_KEY)).toContain('12.3');
  });

  it('ignores the click that ends a drag, but not the next one', () => {
    open({ diameterMm: '100', count: '4' });
    drag(0, 90);
    expect(selectedRow()).toBe('1');
    clickDial(-120, 0);
    expect(selectedRow()).toBe('2');
  });

  it('locks while a hole is done, and typing still works', () => {
    vi.useFakeTimers();
    open({ diameterMm: '100', count: '4', done: [2] });
    expect(hint()).toBe('');
    drag(0, 45);
    expect(hint()).toBe(
      'Ťahanie je zamknuté, máte hotové diery. Ručná zmena uhla zruší ich označenie.',
    );
    expect(field('startAngleDeg').value).toBe('0');
    expect(keypadTitle()).toBe('Priemer');
    expectDone('3');
    act(() => void vi.advanceTimersByTime(4000));
    drag(0, 45);
    act(() => void vi.advanceTimersByTime(4999));
    expect(hint()).not.toBe('');
    act(() => void vi.advanceTimersByTime(1));
    expect(hint()).toBe('');
    clickDial(0, 120);
    expect(selectedRow()).toBe('2');
    tap('startAngleDeg');
    press('5');
    expect(field('startAngleDeg').value).toBe('5');
    expectDone();
  });

  it('keeps the hint in its own slot under the dial, there before it is needed', () => {
    open({ diameterMm: '100', count: '4' });
    const slot = find('.pcd-lock-hint');
    expect(slot.getAttribute('role')).toBe('status');
    expect(slot.closest('.ctr-dial-box')).toBeNull();
    expect(slot.previousElementSibling).toBe(find('.ctr-dial-box'));
  });

  it('has nothing to drag without a result', () => {
    open();
    drag(0, 90);
    expect(field('startAngleDeg').value).toBe('0');
    expect(hint()).toBe('');
  });

  it('highlights the arc only on an arc', () => {
    open({ diameterMm: '100', count: '4' });
    expect(document.querySelector('.pcd-arc')).toBeNull();
    mode('Oblúk');
    expect(find('.pcd-arc').getAttribute('d')).toContain(' 0 0 0 ');
    tap('spanDeg');
    press('2', '7', '0');
    expect(find('.pcd-arc').getAttribute('d')).toContain(' 0 1 0 ');
    press('Zmazať znak', 'Zmazať znak', 'Zmazať znak', '3', '6', '0');
    expect(find('.pcd-arc').tagName).toBe('circle');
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
    wide = true;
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

describe('keypad on a phone', () => {
  const isOpen = () => find('.ctr-keypad').hasAttribute('data-open');
  const outlined = () => all('.pcd-field[data-active]').map((f) => f.getAttribute('data-field'));
  const tapOn = (selector: string) =>
    ['pointerdown', 'pointerup'].forEach((type) =>
      act(() => void find(selector).dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1 }))),
    );

  it('starts closed, with no field outlined', () => {
    open();
    expect(isOpen()).toBe(false);
    expect(outlined()).toEqual([]);
  });

  it('is there from the start on a desktop', () => {
    wide = true;
    open();
    expect(isOpen()).toBe(true);
    expect(outlined()).toEqual(['diameterMm']);
  });

  it('stays closed for the dial, the table, done marks, the mode and the hint', () => {
    SVGElement.prototype.setPointerCapture = vi.fn();
    open({ diameterMm: '100', count: '4' });
    clickDial(0, 120);
    ['pointerdown', 'pointermove', 'pointerup'].forEach((type, i) =>
      act(
        () =>
          void find('.ctr-dial').dispatchEvent(
            new PointerEvent(type, { bubbles: true, pointerId: 1, button: 0, clientX: i ? 0 : 120, clientY: i ? -120 : 0 }),
          ),
      ),
    );
    expect(field('startAngleDeg').value).toBe('90');
    act(() => find('[aria-label="Vybrať dieru 3"]').click());
    act(() => rowMark(1).click());
    act(() => markButton().click());
    mode('Oblúk');
    expect(isOpen()).toBe(false);
    expect(outlined()).toEqual([]);
  });

  it('closes on a tap on the dial or a button and drops the outline', () => {
    open({ diameterMm: '100' });
    for (const target of ['.ctr-dial', '.pcd-mark button', '.ctr-hold-button']) {
      tap('count');
      expect(isOpen()).toBe(true);
      tapOn(target);
      expect(isOpen()).toBe(false);
      expect(outlined()).toEqual([]);
    }
  });

  it('replaces the value again after reopening', () => {
    open();
    tap('count');
    press('1');
    tapOn('.ctr-dial');
    tap('count');
    press('8');
    expect(field('count').value).toBe('8');
  });

  it.each(['circle', 'arc'] as const)('ends at Y0 with Hotovo on a %s', (kind) => {
    open({ mode: kind });
    tap('centerXMm');
    press('Ďalšie pole');
    expect(outlined()).toEqual(['centerYMm']);
    press('Hotovo');
    expect(isOpen()).toBe(false);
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
    open({ diameterMm: '100', count: '8', mode: 'arc', done: [3] });
    hold(1900);
    expectDone('4');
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
