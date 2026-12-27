import { initAppearanceMenu } from './appearance.client';
import { initBackgroundCanvas } from './background-canvas.client';
import { initBlogTagFilters } from './blog-filter.client';
import { initPageEffects } from './page-effects.client';
import { initSearch } from './search.client';
import { initThemeToggle } from './theme.client';

let initialized = false;

export function initSiteClient(): void {
  if (initialized) return;
  initialized = true;

  initSearch();
  initAppearanceMenu();
  initThemeToggle();
  initPageEffects();
  initBackgroundCanvas();
}

export { initBlogTagFilters };
