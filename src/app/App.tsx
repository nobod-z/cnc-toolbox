import { useEffect, useRef } from 'react';
import { defaultModule, modules } from '../modules/registry';
import { ModuleMenu } from './ModuleMenu';
import { useTheme } from './ThemeProvider';
import { useHashRoute } from './useHashRoute';

function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  return (
    <button
      type="button"
      className="bar-button"
      aria-label={theme === 'dark' ? 'Svetlý režim' : 'Tmavý režim'}
      onClick={toggleTheme}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="8" />
        <path className="filled" d="M12 4a8 8 0 0 1 0 16z" />
      </svg>
    </button>
  );
}

export function App() {
  const route = useHashRoute();
  const active = modules.find((module) => module.id === route) ?? defaultModule;
  const ActiveModule = active.component;
  const menu = useRef<HTMLElement>(null);
  const closeMenu = () => menu.current?.hidePopover?.();

  useEffect(() => {
    document.title = `${active.name} – CNC Toolbox`;
    // Covers the back button, which changes the module without a menu click.
    closeMenu();
  }, [active]);

  return (
    <div className="shell">
      <header className="bar">
        <button type="button" className="bar-button" aria-label="Menu" popoverTarget="module-menu">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 7h16M4 12h16M4 17h16" />
          </svg>
        </button>
        <span className="brand">CNC Toolbox</span>
        <h1>{active.name}</h1>
        <ThemeToggle />
      </header>

      <ModuleMenu ref={menu} modules={modules} activeId={active.id} onChoose={closeMenu} />

      <main>
        {active.requiresAuth ? (
          <p className="notice">Tento modul vyžaduje prihlásenie, ktoré zatiaľ nie je dostupné.</p>
        ) : (
          <ActiveModule />
        )}
      </main>
    </div>
  );
}
