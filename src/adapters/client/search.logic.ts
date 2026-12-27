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

function scoreSearchItem(item: SearchItem, query: string): number {
  const title = item.title.toLowerCase();
  if (title === query) return 100;
  if (title.startsWith(query)) return 80;
  if (title.split(/[\s/\-_]+/u).some((word) => word.startsWith(query))) return 65;
  if (title.includes(query)) return 50;

  const lowerTags = item.tags.map((tag) => tag.toLowerCase());
  if (lowerTags.some((tag) => tag === query || tag.startsWith(query))) return 40;

  const type = item.type.toLowerCase();
  if (type.startsWith(query)) return 30;
  if (lowerTags.some((tag) => tag.includes(query))) return 20;

  const description = item.description.toLowerCase();
  if (description.includes(query)) return 10;

  const haystack = `${title} ${description} ${type} ${lowerTags.join(' ')}`;
  return haystack.includes(query) ? 5 : 0;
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
    .map((item, index) => ({ item, index, score: scoreSearchItem(item, query) }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .slice(0, MAX_SEARCH_RESULTS)
    .map((entry) => entry.item);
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
