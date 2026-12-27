export interface SearchItem {
  readonly id: string;
  readonly type: string;
  readonly title: string;
  readonly description: string;
  readonly href: string;
  readonly copyText?: string;
  readonly tags: readonly string[];
  readonly external: boolean;
}

export type SearchAction =
  | { readonly kind: 'copy'; readonly text: string }
  | { readonly kind: 'external'; readonly href: string }
  | { readonly kind: 'same-page-hash'; readonly hash: string; readonly hashChanged: boolean }
  | { readonly kind: 'noop' }
  | { readonly kind: 'navigate'; readonly href: string };

const MAX_SEARCH_RESULTS = 12;

export function isSearchItem(value: unknown): value is SearchItem {
  if (typeof value !== 'object' || value === null) return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record['id'] === 'string' &&
    typeof record['type'] === 'string' &&
    typeof record['title'] === 'string' &&
    typeof record['description'] === 'string' &&
    typeof record['href'] === 'string' &&
    typeof record['external'] === 'boolean' &&
    Array.isArray(record['tags']) &&
    record['tags'].every((tag) => typeof tag === 'string') &&
    (record['copyText'] === undefined || typeof record['copyText'] === 'string')
  );
}

export function parseSearchIndexPayload(raw: unknown): readonly SearchItem[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(isSearchItem);
}

export function filterSearchItems(
  items: readonly SearchItem[],
  rawQuery: string,
): SearchItem[] {
  const query = rawQuery.trim().toLowerCase();
  if (query.length === 0) {
    return items.filter((item) => item.type === 'Page');
  }
  return items
    .filter((item) => {
      const haystack =
        `${item.title} ${item.description} ${item.type} ${item.tags.join(' ')}`.toLowerCase();
      return haystack.includes(query);
    })
    .slice(0, MAX_SEARCH_RESULTS);
}

export function getInitialActiveIndex(rawQuery: string, matchCount: number): number {
  return rawQuery.trim().length > 0 && matchCount > 0 ? 0 : -1;
}

export function getNextActiveIndex(
  currentIndex: number,
  matchCount: number,
  direction: 'next' | 'prev',
): number {
  if (matchCount <= 0) return -1;
  if (direction === 'next') {
    return currentIndex < 0 ? 0 : (currentIndex + 1) % matchCount;
  }
  return currentIndex < 0 ? matchCount - 1 : (currentIndex - 1 + matchCount) % matchCount;
}

function normalizePath(pathname: string): string {
  const trimmed = pathname.replace(/\/+$/u, '');
  return trimmed.length === 0 ? '/' : trimmed;
}

export function resolveSearchAction(
  item: SearchItem,
  currentPathname: string,
  currentHash: string,
  origin: string,
): SearchAction {
  if (item.copyText !== undefined && item.copyText.length > 0) {
    return { kind: 'copy', text: item.copyText };
  }
  if (item.external) {
    return { kind: 'external', href: item.href };
  }

  const targetUrl = new URL(item.href, origin);
  if (normalizePath(targetUrl.pathname) === normalizePath(currentPathname)) {
    if (targetUrl.hash.length > 0) {
      return {
        kind: 'same-page-hash',
        hash: targetUrl.hash,
        hashChanged: targetUrl.hash !== currentHash,
      };
    }
    return { kind: 'noop' };
  }

  return { kind: 'navigate', href: item.href };
}
