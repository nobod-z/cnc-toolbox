import { useState, type Ref } from 'react';
import { groupModules, SEARCH_FROM } from '../modules/menu';
import type { ModuleDefinition } from '../modules/registry';

interface ModuleMenuProps {
  ref: Ref<HTMLElement>;
  modules: readonly ModuleDefinition[];
  activeId: string;
  onChoose: () => void;
}

/** Native popover: the browser handles Escape, outside clicks and focus return. */
export function ModuleMenu({ ref, modules, activeId, onChoose }: ModuleMenuProps) {
  const [query, setQuery] = useState('');
  const groups = groupModules(modules, query);
  // One heading over the whole list says nothing.
  const headings = new Set(modules.map((module) => module.group)).size > 1;
  const choose = () => {
    setQuery('');
    onChoose();
  };

  return (
    <nav ref={ref} id="module-menu" className="menu" popover="auto" aria-label="Moduly">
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
          {headings && <p className="menu-group">{group.name}</p>}
          <ul aria-label={group.name}>
            {group.entries.map((module) => (
              <li key={module.id}>
                <a
                  href={`#/${module.id}`}
                  aria-current={module.id === activeId ? 'page' : undefined}
                  onClick={choose}
                >
                  <strong>{module.name}</strong>
                  <span>{module.shortDescription}</span>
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
