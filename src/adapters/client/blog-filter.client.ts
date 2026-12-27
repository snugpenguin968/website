function bindTagFilters(): void {
  const container = document.querySelector<HTMLElement>('[data-tag-filters]');
  if (!container || container.dataset['bound'] === 'true') return;
  container.dataset['bound'] = 'true';

  const buttons = Array.from(container.querySelectorAll<HTMLButtonElement>('[data-tag-btn]'));
  const postItems = Array.from(document.querySelectorAll<HTMLElement>('[data-post-item]'));
  const yearGroups = Array.from(document.querySelectorAll<HTMLElement>('[data-year-group]'));

  const applyFilter = (selected: string): void => {
    for (const btn of buttons) {
      const isSelected = btn.dataset['tagBtn'] === selected;
      btn.dataset['active'] = String(isSelected);
      btn.classList.toggle('bg-[#888888]/15', isSelected);
      btn.classList.toggle('text-base-ink', isSelected);
      btn.classList.toggle('text-subtle', !isSelected);
    }

    for (const item of postItems) {
      const tags = (item.dataset['tags'] ?? '').split(',').filter(Boolean);
      const visible = selected === 'all' || tags.includes(selected);
      item.classList.toggle('hidden', !visible);
    }

    for (const group of yearGroups) {
      const hasVisible = group.querySelector('[data-post-item]:not(.hidden)') !== null;
      group.classList.toggle('hidden', !hasVisible);
    }
  };

  for (const btn of buttons) {
    btn.addEventListener('click', () => {
      applyFilter(btn.dataset['tagBtn'] ?? 'all');
    });
  }
}

export function initBlogTagFilters(): void {
  bindTagFilters();
  document.addEventListener('astro:page-load', bindTagFilters);
}
