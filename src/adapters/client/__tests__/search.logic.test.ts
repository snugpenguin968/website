import { describe, expect, it } from 'vitest';
import {
  filterSearchItems,
  getInitialActiveIndex,
  getNextActiveIndex,
  isSearchItem,
  parseSearchIndexPayload,
  resolveSearchAction,
} from '../search.logic';
import type { SearchItem } from '../search.logic';

const SAMPLE_ITEMS: readonly SearchItem[] = [
  {
    id: 'page:home',
    type: 'Page',
    title: 'Home',
    description: 'Introduction and links',
    href: '/',
    tags: [],
    external: false,
  },
  {
    id: 'page:experiences',
    type: 'Page',
    title: 'Experiences',
    description: "Things I've done",
    href: '/experiences',
    tags: [],
    external: false,
  },
  {
    id: 'experience:wealthfront',
    type: 'Experience',
    title: 'Wealthfront',
    description: 'Building and scaling the brokerage platform',
    href: '/experiences#wealthfront',
    tags: ['Work Experience', 'Software Engineer'],
    external: false,
  },
  {
    id: 'social:x',
    type: 'Social',
    title: 'X / Twitter',
    description: 'x.com/snugpenguin42',
    href: 'https://x.com/snugpenguin42',
    tags: ['x', 'twitter', 'social'],
    external: true,
  },
  {
    id: 'social:email',
    type: 'Social',
    title: 'Email',
    description: 'johntian2014@gmail.com',
    href: '',
    copyText: 'johntian2014@gmail.com',
    tags: ['email', 'mail', 'contact', 'social'],
    external: false,
  },
];

describe('search.logic', () => {
  it('validates and parses search index payloads safely', () => {
    expect(isSearchItem(SAMPLE_ITEMS[0])).toBe(true);
    expect(isSearchItem(SAMPLE_ITEMS[4])).toBe(true);
    expect(isSearchItem(null)).toBe(false);
    expect(isSearchItem({ id: 'bad', title: 123 })).toBe(false);

    const parsed = parseSearchIndexPayload([SAMPLE_ITEMS[0], { broken: true }, SAMPLE_ITEMS[4]]);
    expect(parsed).toHaveLength(2);
    expect(parseSearchIndexPayload('not-an-array')).toEqual([]);
  });

  it('shows only Page items when query is empty and filters all items on query', () => {
    const defaultItems = filterSearchItems(SAMPLE_ITEMS, '');
    expect(defaultItems.map((i) => i.id)).toEqual(['page:home', 'page:experiences']);

    expect(filterSearchItems(SAMPLE_ITEMS, 'twitter').map((i) => i.id)).toEqual(['social:x']);
    expect(filterSearchItems(SAMPLE_ITEMS, 'email').map((i) => i.id)).toEqual(['social:email']);
    expect(filterSearchItems(SAMPLE_ITEMS, 'brokerage').map((i) => i.id)).toEqual([
      'experience:wealthfront',
    ]);
  });

  it('ranks title prefix and word-prefix matches above description matches', () => {
    const xMatches = filterSearchItems(SAMPLE_ITEMS, 'x');
    expect(xMatches[0]?.id).toBe('social:x');

    const wMatches = filterSearchItems(SAMPLE_ITEMS, 'w');
    expect(wMatches[0]?.id).toBe('experience:wealthfront');

    const eMatches = filterSearchItems(SAMPLE_ITEMS, 'e');
    expect(eMatches.slice(0, 2).map((i) => i.id)).toEqual(['page:experiences', 'social:email']);
  });

  it('manages keyboard active index without pre-selecting on empty query', () => {
    expect(getInitialActiveIndex('', 3)).toBe(-1);
    expect(getInitialActiveIndex('   ', 3)).toBe(-1);
    expect(getInitialActiveIndex('wealth', 3)).toBe(0);
    expect(getInitialActiveIndex('wealth', 0)).toBe(-1);

    expect(getNextActiveIndex(-1, 3, 'next')).toBe(0);
    expect(getNextActiveIndex(2, 3, 'next')).toBe(0);
    expect(getNextActiveIndex(-1, 3, 'prev')).toBe(2);
    expect(getNextActiveIndex(0, 3, 'prev')).toBe(2);
  });

  it('resolves copy, external, noop, same-page hash, and cross-page navigation actions', () => {
    const [homePage, expPage, expItem, twitterItem, emailItem] = SAMPLE_ITEMS;
    if (!homePage || !expPage || !expItem || !twitterItem || !emailItem) {
      throw new Error('Missing sample search items');
    }

    expect(resolveSearchAction(homePage, '/', '', 'https://johntian.dev')).toEqual({
      kind: 'noop',
    });

    expect(resolveSearchAction(expPage, '/experiences/', '', 'https://johntian.dev')).toEqual({
      kind: 'noop',
    });

    expect(resolveSearchAction(emailItem, '/', '', 'https://johntian.dev')).toEqual({
      kind: 'copy',
      text: 'johntian2014@gmail.com',
    });

    expect(resolveSearchAction(twitterItem, '/', '', 'https://johntian.dev')).toEqual({
      kind: 'external',
      href: 'https://x.com/snugpenguin42',
    });

    expect(
      resolveSearchAction(expItem, '/experiences', '#wing', 'https://johntian.dev'),
    ).toEqual({
      kind: 'same-page-hash',
      hash: '#wealthfront',
      hashChanged: true,
    });

    expect(
      resolveSearchAction(expItem, '/experiences', '#wealthfront', 'https://johntian.dev'),
    ).toEqual({
      kind: 'same-page-hash',
      hash: '#wealthfront',
      hashChanged: false,
    });

    expect(resolveSearchAction(expItem, '/', '', 'https://johntian.dev')).toEqual({
      kind: 'navigate',
      href: '/experiences#wealthfront',
    });
  });
});
