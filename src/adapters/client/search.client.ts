import {
  filterSearchItems,
  getInitialActiveIndex,
  getNextActiveIndex,
  parseSearchIndexPayload,
  resolveSearchAction,
} from './search.logic';
import type { SearchItem } from './search.logic';

let cachedItems: readonly SearchItem[] | null = null;
let activeIndex = -1;
let currentMatches: SearchItem[] = [];

async function loadSearchIndex(): Promise<readonly SearchItem[]> {
  if (cachedItems !== null) return cachedItems;
  try {
    const response = await fetch('/search.json');
    if (!response.ok) return [];
    const data = parseSearchIndexPayload(await response.json());
    cachedItems = data;
    return data;
  } catch {
    return [];
  }
}

function copyWithFeedback(
  text: string,
  statusEl: HTMLElement,
  badgeEl: HTMLElement | null,
  originalBadge: string,
): void {
  const showCopied = (): void => {
    statusEl.textContent = `Copied ${text}`;
    if (badgeEl) {
      badgeEl.textContent = 'Copied!';
      badgeEl.classList.add('text-[var(--c-accent)]');
      window.setTimeout(() => {
        badgeEl.textContent = originalBadge;
        badgeEl.classList.remove('text-[var(--c-accent)]');
      }, 1600);
    }
  };

  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    navigator.clipboard.writeText(text).then(showCopied).catch(showCopied);
  } else {
    showCopied();
  }
}

function buildResultRow(
  item: SearchItem,
  idx: number,
  isActive: boolean,
  statusEl: HTMLElement,
  closeModal: () => void,
): HTMLLIElement {
  const li = document.createElement('li');
  const isCopy = item.copyText !== undefined && item.copyText.length > 0;
  let row: HTMLButtonElement | HTMLAnchorElement;
  if (isCopy) {
    const button = document.createElement('button');
    button.type = 'button';
    row = button;
  } else {
    const anchor = document.createElement('a');
    anchor.href = item.href;
    if (item.external) {
      anchor.target = '_blank';
      anchor.rel = 'noopener noreferrer';
    }
    row = anchor;
  }

  row.dataset['resultIndex'] = String(idx);
  row.className =
    'w-full text-left flex flex-col items-stretch gap-0.5 rounded-md px-3 py-2 transition-colors hover:bg-[#888888]/12 cursor-pointer';
  if (isActive) {
    row.classList.add('bg-[#888888]/12');
  }

  const header = document.createElement('div');
  header.className = 'w-full flex items-baseline justify-between gap-2';

  const titleSpan = document.createElement('span');
  titleSpan.className = 'text-sm font-medium text-base-ink truncate';
  titleSpan.textContent = item.title;

  const typeSpan = document.createElement('span');
  typeSpan.dataset['resultBadge'] = 'true';
  typeSpan.className = 'font-mono text-[10px] uppercase tracking-wider text-subtle shrink-0';
  typeSpan.textContent = item.type;

  header.appendChild(titleSpan);
  header.appendChild(typeSpan);
  row.appendChild(header);

  if (item.description.length > 0) {
    const desc = document.createElement('span');
    desc.className = 'w-full text-left text-xs text-muted line-clamp-1';
    desc.textContent = item.description;
    row.appendChild(desc);
  }

  row.addEventListener('click', (event) => {
    const action = resolveSearchAction(
      item,
      window.location.pathname,
      window.location.hash,
      window.location.origin,
    );
    if (action.kind === 'copy') {
      copyWithFeedback(action.text, statusEl, typeSpan, item.type);
      return;
    }
    closeModal();
    if (action.kind === 'noop') {
      event.preventDefault();
      return;
    }
    if (action.kind === 'same-page-hash') {
      event.preventDefault();
      if (action.hashChanged) {
        history.replaceState(null, '', action.hash);
      }
      window.dispatchEvent(new CustomEvent('site:highlight-target'));
    }
  });

  li.appendChild(row);
  return li;
}

function renderResults(
  listEl: HTMLUListElement,
  statusEl: HTMLElement,
  items: SearchItem[],
  query: string,
  closeModal: () => void,
): void {
  const trimmedQuery = query.trim();
  listEl.innerHTML = '';
  currentMatches = items;
  activeIndex = getInitialActiveIndex(trimmedQuery, items.length);

  if (items.length === 0) {
    statusEl.textContent =
      trimmedQuery.length > 0 ? `No results for "${trimmedQuery}"` : 'Type to search';
    const emptyLi = document.createElement('li');
    emptyLi.className = 'px-3 py-6 text-center text-xs text-subtle';
    emptyLi.textContent =
      trimmedQuery.length > 0 ? 'Nothing matched your query.' : 'No pages available.';
    listEl.appendChild(emptyLi);
    return;
  }

  statusEl.textContent =
    trimmedQuery.length > 0
      ? `${items.length} result${items.length === 1 ? '' : 's'}`
      : 'Type to search';

  items.forEach((item, idx) => {
    listEl.appendChild(buildResultRow(item, idx, idx === activeIndex, statusEl, closeModal));
  });
}

function updateActiveHighlight(listEl: HTMLUListElement): void {
  const rows = listEl.querySelectorAll<HTMLElement>('[data-result-index]');
  rows.forEach((row, idx) => {
    row.classList.toggle('bg-[#888888]/12', idx === activeIndex);
    if (idx === activeIndex) {
      row.scrollIntoView({ block: 'nearest' });
    }
  });
}

function bindSearch(): void {
  const openBtn = document.querySelector<HTMLButtonElement>('[data-search-open]');
  const modal = document.querySelector<HTMLElement>('[data-search-modal]');
  const panel = document.querySelector<HTMLElement>('[data-search-panel]');
  const input = document.querySelector<HTMLInputElement>('[data-search-input]');
  const listEl = document.querySelector<HTMLUListElement>('[data-search-results]');
  const statusEl = document.querySelector<HTMLElement>('[data-search-status]');

  if (!openBtn || !modal || !panel || !input || !listEl || !statusEl) return;
  if (modal.dataset['bound'] === 'true') return;
  modal.dataset['bound'] = 'true';

  const closeModal = (): void => {
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  };

  const openModal = async (): Promise<void> => {
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    input.value = '';
    input.focus();
    const items = await loadSearchIndex();
    renderResults(listEl, statusEl, filterSearchItems(items, ''), '', closeModal);
  };

  openBtn.addEventListener('click', () => {
    void openModal();
  });

  modal.addEventListener('click', (event) => {
    if (event.target === modal) {
      closeModal();
    }
  });

  input.addEventListener('input', async () => {
    const items = await loadSearchIndex();
    const q = input.value;
    renderResults(listEl, statusEl, filterSearchItems(items, q), q, closeModal);
  });

  input.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowDown' && currentMatches.length > 0) {
      event.preventDefault();
      activeIndex = getNextActiveIndex(activeIndex, currentMatches.length, 'next');
      updateActiveHighlight(listEl);
    } else if (event.key === 'ArrowUp' && currentMatches.length > 0) {
      event.preventDefault();
      activeIndex = getNextActiveIndex(activeIndex, currentMatches.length, 'prev');
      updateActiveHighlight(listEl);
    } else if (event.key === 'Enter' && activeIndex >= 0 && currentMatches.length > 0) {
      const selected = currentMatches[activeIndex];
      if (selected === undefined) return;
      event.preventDefault();

      const action = resolveSearchAction(
        selected,
        window.location.pathname,
        window.location.hash,
        window.location.origin,
      );
      if (action.kind === 'copy') {
        const activeRow = listEl.querySelector<HTMLButtonElement>(
          `button[data-result-index="${activeIndex}"]`,
        );
        activeRow?.click();
        return;
      }
      closeModal();
      if (action.kind === 'noop') {
        return;
      }
      if (action.kind === 'external') {
        window.open(action.href, '_blank', 'noopener,noreferrer');
      } else if (action.kind === 'same-page-hash') {
        if (action.hashChanged) {
          history.replaceState(null, '', action.hash);
        }
        window.dispatchEvent(new CustomEvent('site:highlight-target'));
      } else {
        const activeLink = listEl.querySelector<HTMLAnchorElement>(
          `a[data-result-index="${activeIndex}"]`,
        );
        if (activeLink) {
          activeLink.click();
        } else {
          window.location.href = action.href;
        }
      }
    } else if (event.key === 'Escape') {
      event.preventDefault();
      closeModal();
    }
  });

  const onGlobalKeydown = (event: KeyboardEvent): void => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      if (modal.classList.contains('hidden')) {
        void openModal();
      } else {
        closeModal();
      }
    } else if (event.key === 'Escape' && !modal.classList.contains('hidden')) {
      closeModal();
    }
  };

  window.addEventListener('keydown', onGlobalKeydown);
  document.addEventListener(
    'astro:before-swap',
    () => {
      window.removeEventListener('keydown', onGlobalKeydown);
      closeModal();
    },
    { once: true },
  );
}

export function initSearch(): void {
  bindSearch();
  document.addEventListener('astro:page-load', bindSearch);
}
