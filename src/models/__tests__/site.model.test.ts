import { describe, expect, it } from 'vitest';
import { SITE_CONFIG } from '../site.model';

describe('site.model', () => {
  it('defaults portrait dithering to soft multi-level atkinson', () => {
    expect(SITE_CONFIG.siteUrl).toBe('https://johntian.dev');
    expect(SITE_CONFIG.portraitDither.algorithm).toBe('atkinson');
    expect(SITE_CONFIG.portraitDither.levels).toBeGreaterThanOrEqual(4);
    expect(SITE_CONFIG.portraitDither.targetWidth).toBeGreaterThanOrEqual(420);
    expect(['crimson', 'moss', 'ink']).toContain(SITE_CONFIG.accent);
    expect(['mist', 'waves', 'linen', 'frame', 'none']).toContain(SITE_CONFIG.texture);
  });

  it('keeps experiences and blog always visible and hides optional sections until populated', () => {
    expect(SITE_CONFIG.navigation.map((n) => n.path)).toEqual([
      '/experiences',
      '/blog',
      '/highlights',
      '/photos',
      '/shorts',
      '/notes',
    ]);

    const alwaysVisible = SITE_CONFIG.navigation
      .filter((n) => n.alwaysVisible)
      .map((n) => n.id);
    const conditional = SITE_CONFIG.navigation
      .filter((n) => !n.alwaysVisible)
      .map((n) => n.id);

    expect(alwaysVisible).toEqual(['experiences', 'blog']);
    expect(conditional).toEqual(['highlights', 'photos', 'shorts', 'notes']);
  });

  it('includes configured GitHub, LinkedIn, X, Email (click-to-copy), and RSS links', () => {
    const byId = new Map(SITE_CONFIG.socials.map((s) => [s.id, s]));
    expect(byId.get('github')?.href).toBe('https://github.com/snugpenguin968');
    expect(byId.get('linkedin')?.href).toBe('https://www.linkedin.com/in/jt42/');
    expect(byId.get('x')?.href).toBe('https://x.com/snugpenguin42');
    expect(byId.get('email')?.href).toBe('johntian2014@gmail.com');
    expect(byId.get('email')?.copyText).toBe('johntian2014@gmail.com');
    expect(byId.get('email')?.href.startsWith('mailto:')).toBe(false);
    expect(byId.get('rss')?.href).toBe('/rss.xml');
    expect(SITE_CONFIG.backgroundEnabled).toBe(false);
  });
});
