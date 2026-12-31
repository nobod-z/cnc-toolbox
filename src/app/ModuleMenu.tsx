import { useState } from 'react';
import { groupModules, SEARCH_FROM } from '../modules/menu';
import type { ModuleDefinition } from '../modules/registry';

interface ModuleMenuProps {
  modules: readonly ModuleDefinition[];
  activeId: string;
  /** Whether the phone menu is open; the sidebar is always visible. */
  open: boolean;
  onChoose: () => void;
}

export function ModuleMenu({ modules, activeId, open, onChoose }: ModuleMenuProps) {
  const [query, setQuery] = useState('');
  const groups = groupModules(modules, query);
  // One heading over the whole list says nothing.
  const headings = new Set(modules.map((module) => module.group)).size > 1;
  const choose = () => {
    setQuery('');
    onChoose();
  };

  return (
    <nav id="module-menu" className="module-nav" aria-label="Moduly" data-open={open || undefined}>
      {modules.length >= SEARCH_FROM && (
        <input
          type="search"
          aria-label="Hľadať modul"
          placeholder="Hľadať modul"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      )}
      {groups.map((group) => (
        <div key={group.name}>
          {headings && <p className="module-group">{group.name}</p>}
          <ul aria-label={group.name}>
            {group.entries.map((module) => (
              <li key={module.id}>
                <a
                  href={`#/${module.id}`}
                  aria-current={module.id === activeId ? 'page' : undefined}
                  onClick={choose}
                >
                  {module.name}
                </a>
              </li>
            ))}
          </ul>
        </div>
      ))}
      {groups.length === 0 && <p role="status">Žiadny modul nevyhovuje.</p>}
    </nav>
  );
}
