import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { defaultModule, modules } from '../modules/registry';
import { ModuleMenu } from './ModuleMenu';
import { useTheme } from './ThemeProvider';
import { useHashRoute } from './useHashRoute';

function BrandMark() {
  return (
    <svg className="brand-mark" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="7.5" />
      <path d="M12 1v22M1 12h22" />
    </svg>
  );
}

function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  return (
    <button
      type="button"
      className="shell-button theme-toggle"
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
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    document.title = `${active.name} – CNC Toolbox`;
    // Covers the back button, which changes the module without a menu click.
    setMenuOpen(false);
  }, [active]);

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || !menuOpen) return;
    setMenuOpen(false);
    menuButton.current?.focus();
  };

  return (
    <div className="shell" onKeyDown={onKeyDown}>
      <header className="topbar">
        <button
          ref={menuButton}
          type="button"
          className="shell-button menu-button"
          aria-expanded={menuOpen}
          aria-controls="module-menu"
          onClick={() => setMenuOpen((open) => !open)}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 7h16M4 12h16M4 17h16" />
          </svg>
          Menu
        </button>
        <span className="brand">
          <BrandMark />
          CNC Toolbox
        </span>
        <ThemeToggle />
      </header>

      <ModuleMenu
        modules={modules}
        activeId={active.id}
        open={menuOpen}
        onChoose={() => setMenuOpen(false)}
      />

      <main className="content">
        <h1>{active.name}</h1>
        {active.requiresAuth ? (
          <p className="notice">Tento modul vyžaduje prihlásenie, ktoré zatiaľ nie je dostupné.</p>
        ) : (
          <ActiveModule />
        )}
      </main>
    </div>
  );
}
