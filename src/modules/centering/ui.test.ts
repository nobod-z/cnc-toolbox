// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CenteringModule } from './CenteringModule';
import { Dial } from './Dial';
import { ResultPanel } from './ResultPanel';
import { createDefaultState, solveState, type CenteringState, type PointInput } from './state';

/** Builds a state from [angle, typed reading] pairs. */
function stateOf(mode: CenteringState['mode'], ...pairs: [number, string][]): CenteringState {
  const points: PointInput[] = pairs.map(([angleDeg, reading], i) => ({
    id: `p${i + 1}`,
    angleDeg,
    angleDraft: null,
    reading,
  }));
  return { points, mode };
}

/** Visible text of the result panel, without tags. */
function panel(state: CenteringState): string {
  const element = createElement(ResultPanel, {
    state,
    result: solveState(state),
  });
  return renderToStaticMarkup(element).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
}

function dial(state: CenteringState): string {
  const result = solveState(state);
  return renderToStaticMarkup(
    createElement(Dial, {
      points: state.points,
      activeId: 'p1',
      result: result.ok ? result : null,
      onSelect: () => {},
      onDrag: () => {},
    }),
  );
}

const NONE = '–.––– bez hodnoty';
const EMPTY = `X ${NONE} mm Y ${NONE} mm`;
const cross: [number, string][] = [
  [0, '15'],
  [90, '-8'],
  [180, '-15'],
  [270, '8'],
];

describe('ResultPanel', () => {
  it('shows signed millimeters and flips them between hole and boss', () => {
    expect(panel(stateOf('hole', ...cross))).toContain('X −0.015 mm Y +0.008 mm');
    expect(panel(stateOf('boss', ...cross))).toContain('X +0.015 mm Y −0.008 mm');
  });

  it('accepts a decimal comma', () => {
    const text = panel(stateOf('boss', [0, '15,5'], [90, '0'], [180, '-15.5'], [270, '0']));
    expect(text).toMatch(/X \+0\.01[56] mm/);
  });

  it('shows no coordinates while a reading is missing and names the point', () => {
    const text = panel(stateOf('hole', [0, '1'], [120, ''], [240, '-']));
    expect(text).toContain(EMPTY);
    expect(text).toContain('Zadajte odchýlku, bod: 2, 3.');
  });

  it('separates invalid text from missing text', () => {
    const text = panel(stateOf('hole', [0, 'abc'], [120, ''], [240, '1']));
    expect(text).toContain('Neplatná odchýlka, bod: 1.');
    expect(text).toContain('Zadajte odchýlku, bod: 2.');
  });

  it('shows the residual only from 4 points', () => {
    expect(panel(stateOf('hole', [0, '1'], [120, '2'], [240, '3']))).not.toContain('Chyba preloženia');
    expect(panel(stateOf('hole', ...cross))).toContain('Chyba preloženia 0.0 µm');
  });

  it.each([
    ['19.9', false],
    ['20', true],
  ])('flags a residual of %s um: %s', (amplitude, flagged) => {
    const text = panel(
      stateOf('hole', [0, amplitude], [90, `-${amplitude}`], [180, amplitude], [270, `-${amplitude}`]),
    );
    expect(text).toContain(`${Number(amplitude).toFixed(1)} µm`);
    expect(text.includes('Body nesedia na kružnicu')).toBe(flagged);
  });

  it('names the likely wrong point only from 5 points', () => {
    const five = (bad: string): [number, string][] => [
      [0, '0'],
      [72, bad],
      [144, '0'],
      [216, '0'],
      [288, '0'],
    ];
    expect(panel(stateOf('hole', ...five('60')))).toContain('Skontrolujte bod 2.');
    expect(panel(stateOf('hole', ...five('30')))).not.toContain('Skontrolujte');
    const four = panel(stateOf('hole', [0, '0'], [90, '200'], [180, '0'], [270, '0']));
    expect(four).toContain('Body nesedia na kružnicu');
    expect(four).not.toContain('Skontrolujte bod');
  });

  it('reports a duplicate angle as an error when it blocks the result', () => {
    const text = panel(stateOf('hole', [0, '1'], [0.3, '2'], [180, '3']));
    expect(text).toContain(EMPTY);
    expect(text).toContain('Body 1 a 2 majú rovnaký uhol');
    expect(text).toContain('Stred sa nedá určiť');
  });

  it('only warns about a duplicate angle when the result is still valid', () => {
    const text = panel(stateOf('hole', [0, '1'], [120, '2'], [240, '3'], [0, '1']));
    expect(text).toContain('Body 1 a 4 majú rovnaký uhol');
    expect(text).not.toContain('Stred sa nedá určiť');
    expect(text).not.toContain(EMPTY);
  });

  it('reports singular geometry without duplicates', () => {
    const text = panel(stateOf('hole', [0, '1'], [1, '2'], [2, '3']));
    expect(text).toContain(EMPTY);
    expect(text).toContain('Body sú príliš blízko pri sebe');
  });

  it('warns about a narrow arc but keeps the result', () => {
    const text = panel(stateOf('hole', [0, '1'], [20, '2'], [40, '3']));
    expect(text).toContain('Body sú nevhodne rozložené');
    expect(text).not.toContain(EMPTY);
  });
});

describe('Dial', () => {
  it('draws +Y up: C90 sits above the center', () => {
    expect(dial(stateOf('hole', [90, ''], [180, ''], [270, '']))).toMatch(
      /translate\([-\d.e]+ -120\)/,
    );
  });

  it('points the vector along the shift returned by the solver', () => {
    const plusY = dial(stateOf('boss', [0, '0'], [90, '40'], [180, '0'], [270, '-40']));
    expect(plusY).toContain('rotate(-90)');
  });

  it('draws the active handle last, so close neighbors never cover its number', () => {
    // dial() marks p1 as active.
    const html = dial(stateOf('hole', [0, ''], [5, ''], [10, '']));
    const drawn = [...html.matchAll(/<text>(\d+)<\/text>/g)].map((match) => match[1]);
    expect(drawn).toEqual(['2', '3', '1']);
  });

  it('draws a dot for zero shift and nothing without a result', () => {
    const zero = dial(stateOf('hole', [0, '5'], [120, '5'], [240, '5']));
    expect(zero).toContain('ctr-shift-zero');
    expect(zero).not.toContain('ctr-shift-head');
    expect(dial(createDefaultState())).not.toContain('ctr-shift');
  });
});

describe('shift readout and callout', () => {
  it('shows magnitude, direction and status', () => {
    const text = panel(stateOf('boss', ...cross));
    expect(text).toContain('Veľkosť 0.017 mm Smer 331.9°');
    expect(text).toContain('Posun vretena Vypočítané');
  });

  it('keeps magnitude but no direction for a zero shift', () => {
    const text = panel(stateOf('hole', [0, '5'], [120, '5'], [240, '5']));
    expect(text).toContain(`Veľkosť 0.000 mm Smer ${NONE}`);
  });

  it('marks a doubtful result and a missing one', () => {
    expect(panel(stateOf('hole', [0, '1'], [20, '2'], [40, '3']))).toContain('Posun vretena Overiť');
    const none = panel(createDefaultState());
    expect(none).toContain('Posun vretena Bez výsledku');
    expect(none).toContain(`Veľkosť ${NONE} Smer ${NONE}`);
  });

  it('labels the vector only when the shift is above zero', () => {
    const shifted = dial(stateOf('boss', ...cross));
    expect(shifted).toContain('>0.017 mm</text>');
    expect(shifted).toContain('posun vretena 0.017 mm, smer 331.9°');
    for (const state of [stateOf('hole', [0, '5'], [120, '5'], [240, '5']), createDefaultState()]) {
      expect(dial(state)).not.toContain('ctr-shift-label');
    }
  });

  it('labels the machine axes, zero angle and rotation direction', () => {
    const html = dial(createDefaultState());
    for (const label of ['+X', '+Y', 'C0°', 'CCW']) expect(html).toContain(`>${label}</text>`);
  });

  it('rings only the active handle', () => {
    expect(dial(createDefaultState()).match(/ctr-handle-ring/g)).toHaveLength(1);
  });
});

describe('CenteringModule', () => {
  afterEach(() => vi.restoreAllMocks());

  it('renders defaults when storage is unavailable', () => {
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new Error('blocked');
    });
    const html = renderToStaticMarkup(createElement(CenteringModule));
    expect(html).not.toContain('placeholder');
    expect(html).toContain('aria-disabled="true"');
    expect(html).toContain('Podržte 2 s pre vymazanie');
    for (const copy of ['Diera', 'Čap', 'Odchýlka (µm)', 'Posun vretena', 'Veľkosť', 'Smer', 'Vymazať']) {
      expect(html).toContain(copy);
    }
  });
});

describe('keypad, dock and legend', () => {
  let root: Root;
  /** Whether the keypad is docked, i.e. the screen is narrow and not too low. */
  let docked: boolean;
  let onIntersect: (isIntersecting: boolean, top: number) => void;

  const find = <T extends Element = HTMLElement>(selector: string): T => {
    const element = document.querySelector<T>(selector);
    if (!element) throw new Error(`Missing ${selector}`);
    return element;
  };
  const key = (name: string): HTMLButtonElement => {
    const match = [...document.querySelectorAll<HTMLButtonElement>('.ctr-keypad button')].find(
      (button) => (button.getAttribute('aria-label') ?? button.textContent) === name,
    );
    if (!match) throw new Error(`Missing key ${name}`);
    return match;
  };
  const press = (...names: string[]) => names.forEach((name) => act(() => key(name).click()));
  const cell = (name: string) => find<HTMLInputElement>(`[data-cell="${name}"]`);
  const tap = (name: string) => act(() => cell(name).click());
  const title = () => find('#ctr-keypad-title').textContent;
  const isFolded = () => find('.ctr-keypad').hasAttribute('data-folded');
  const set = (name: 'scrollY' | 'innerHeight', value: number) =>
    Object.defineProperty(window, name, { value, configurable: true, writable: true });
  /** Scrolls the page to y; the dial section starts 500px down and is 380px high. */
  const scroll = (y: number) => {
    set('scrollY', y);
    act(() => void window.dispatchEvent(new Event('scroll')));
  };

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.stubGlobal('matchMedia', () => ({ matches: docked }));
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(callback: (entries: unknown[]) => void) {
          onIntersect = (isIntersecting, top) =>
            act(() => callback([{ isIntersecting, boundingClientRect: { top } }]));
        }
        observe() {}
        disconnect() {}
      },
    );
    Element.prototype.scrollIntoView = vi.fn();
    localStorage.clear();
    docked = true;
    set('scrollY', 0);
    set('innerHeight', 667);
    const container = document.createElement('div');
    document.body.replaceChildren(container);
    root = createRoot(container);
    act(() => root.render(createElement(CenteringModule)));
    vi.spyOn(find('.ctr-stage'), 'getBoundingClientRect').mockImplementation(
      () => new DOMRect(0, 500 - window.scrollY, 375, 380),
    );
    vi.spyOn(find('.ctr-keypad'), 'getBoundingClientRect').mockImplementation(
      () => new DOMRect(0, 0, 375, 232),
    );
  });

  afterEach(() => {
    act(() => root.unmount());
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('starts on the first reading, where the angle keys are off', () => {
    expect(title()).toBe('Bod 1 · odchýlka');
    expect(key('Zmenšiť uhol o 5 stupňov').disabled).toBe(true);
    expect(key('Zväčšiť uhol o 5 stupňov').disabled).toBe(true);
    press('1', '5', 'Zmeniť znamienko');
    expect(cell('p1-reading').value).toBe('-15');
  });

  it('edits the chosen angle: the first key replaces it, decimals stay exact', () => {
    tap('p2-angle');
    expect(title()).toBe('Bod 2 · uhol');
    expect(key('Zmeniť znamienko').disabled).toBe(true);
    press('3', '7', 'Desatinná bodka', '2');
    expect(cell('p2-angle').value).toBe('37.2');
    press('Zväčšiť uhol o 5 stupňov');
    expect(cell('p2-angle').value).toBe('42.2');
  });

  it('outlines exactly one cell and moves down the same column', () => {
    const outlined = () =>
      [...document.querySelectorAll('.ctr-cell[data-active] input')].map((input) =>
        input.getAttribute('data-cell'),
      );
    tap('p2-angle');
    press('Ďalší bod');
    expect(outlined()).toEqual(['p3-angle']);
    press('Ďalší bod');
    expect(outlined()).toEqual(['p1-angle']);
  });

  it('folds and unfolds by its button and unfolds on a tap in a field', () => {
    const hide = key('Skryť klávesnicu');
    expect(hide.getAttribute('aria-expanded')).toBe('true');
    expect(hide.getAttribute('aria-controls')).toBe(find('.ctr-pad').id);
    press('Skryť klávesnicu');
    expect(isFolded()).toBe(true);
    expect(key('Zobraziť klávesnicu').getAttribute('aria-expanded')).toBe('false');
    tap('p3-reading');
    expect(isFolded()).toBe(false);
    expect(title()).toBe('Bod 3 · odchýlka');
  });

  it('folds on the way to the dial, also after a field near the dial reopened it', () => {
    scroll(100);
    expect(isFolded()).toBe(false);
    scroll(300);
    expect(isFolded()).toBe(true);
    tap('p3-reading');
    press('5');
    scroll(310);
    expect(isFolded()).toBe(false);
    scroll(340);
    expect(isFolded()).toBe(true);
  });

  it('does not fold when scrolling back up from the dial', () => {
    scroll(300);
    press('Zobraziť klávesnicu');
    scroll(250);
    expect(isFolded()).toBe(false);
  });

  it.each([
    ['dial and keypad both fit', 800, true],
    ['the keypad is not docked', 667, false],
  ])('stays open when %s', (_name, height, isDocked) => {
    set('innerHeight', height);
    docked = isDocked;
    scroll(300);
    expect(isFolded()).toBe(false);
  });

  it('shows the compact result only while the full one is scrolled away', () => {
    expect(document.querySelector('.ctr-compact')).toBeNull();
    onIntersect(false, -50);
    // A visual copy; screen readers keep the full result.
    expect(find('.ctr-compact').getAttribute('aria-hidden')).toBe('true');
    onIntersect(true, 90);
    expect(document.querySelector('.ctr-compact')).toBeNull();
  });

  it('offers the legend as a popover with its own close button', () => {
    const legend = find('#ctr-legend');
    expect(legend.getAttribute('popover')).toBe('auto');
    const open = find('.ctr-tools > button');
    expect(open.textContent).toBe('Legenda');
    expect(open.getAttribute('popovertarget')).toBe(legend.id);
    const close = legend.querySelector('button');
    expect(close?.textContent).toBe('Zavrieť');
    expect(close?.getAttribute('popovertarget')).toBe(legend.id);
    expect(close?.getAttribute('popovertargetaction')).toBe('hide');
  });
});
