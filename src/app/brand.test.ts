// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { ThemeProvider } from './ThemeProvider';

describe('brand', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('names the app CNC Toolbox in the header and the tab title', () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const container = document.createElement('div');
    document.body.replaceChildren(container);
    const root = createRoot(container);
    act(() => root.render(createElement(ThemeProvider, null, createElement(App))));
    expect(container.querySelector('.brand')?.textContent).toBe('CNC Toolbox');
    expect(document.title).toBe('Vycentrovanie dielu – CNC Toolbox');
    act(() => root.unmount());
  });
});
