import type { ComponentType } from 'react';
import { CenteringModule } from './centering/CenteringModule';
import { PcdModule } from './pcd/PcdModule';

export interface ModuleDefinition {
  /** Stable id, used in the URL hash and in storage keys. */
  id: string;
  /** Slovak display name. */
  name: string;
  /** Slovak menu heading; modules sharing it are listed together. */
  group: string;
  /** Slovak one-line description. */
  shortDescription: string;
  /** The shell refuses to render such modules until an auth provider exists. */
  requiresAuth: boolean;
  /** Import statically, not with lazy(): see "PWA and caching" in docs/architecture.md. */
  component: ComponentType;
}

const centering: ModuleDefinition = {
  id: 'centering',
  name: 'Vycentrovanie dielu',
  group: 'Meranie',
  shortDescription: 'Posun vretena do stredu diery alebo čapu podľa odchýlok z odchýlkomera.',
  requiresAuth: false,
  component: CenteringModule,
};

const pcd: ModuleDefinition = {
  id: 'pcd',
  name: 'Rozstupová kružnica',
  group: 'Výpočty',
  shortDescription: 'Súradnice dier na kružnici alebo oblúku.',
  requiresAuth: false,
  component: PcdModule,
};

export const defaultModule = centering;
export const modules: readonly ModuleDefinition[] = [centering, pcd];
