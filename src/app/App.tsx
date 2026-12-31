import { useEffect } from 'react';
import { defaultModule, modules } from '../modules/registry';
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
    <button type="button" className="theme-toggle" onClick={toggleTheme}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="8" />
        <path className="filled" d="M12 4a8 8 0 0 1 0 16z" />
      </svg>
      {theme === 'dark' ? 'Svetlý režim' : 'Tmavý režim'}
    </button>
  );
}

export function App() {
  const route = useHashRoute();
  const active = modules.find((module) => module.id === route) ?? defaultModule;
  const ActiveModule = active.component;

  useEffect(() => {
    document.title = `${active.name} – CNC Toolbox`;
  }, [active]);

  return (
    <div className="shell">
      <header className="topbar">
        <span className="brand">
          <BrandMark />
          CNC Toolbox
        </span>
        <ThemeToggle />
      </header>

      <nav className="module-nav" aria-label="Moduly">
        <ul>
          {modules.map((module) => (
            <li key={module.id}>
              <a href={`#/${module.id}`} aria-current={module === active ? 'page' : undefined}>
                {module.name}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <main className="content">
        <h1>{active.name}</h1>
        <p className="lead">{active.shortDescription}</p>
        {active.requiresAuth ? (
          <p className="notice">Tento modul vyžaduje prihlásenie, ktoré zatiaľ nie je dostupné.</p>
        ) : (
          <ActiveModule />
        )}
      </main>
    </div>
  );
}
