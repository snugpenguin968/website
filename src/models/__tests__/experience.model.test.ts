import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  formatCategoryTitle,
  parseOrderedSegment,
  resolveExperiencePathMetadata,
  validateExperienceUniqueness,
} from '../experience.model';

function collectExperienceJsonFiles(dir: string): string[] {
  const results: string[] = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) {
      results.push(...collectExperienceJsonFiles(full));
    } else if (full.endsWith('.json')) {
      results.push(full);
    }
  }
  return results;
}

describe('experience.model', () => {
  it('parses ordered segments and formats category titles', () => {
    expect(parseOrderedSegment('01-work-experience')).toEqual({
      order: 1,
      slug: 'work-experience',
    });
    expect(parseOrderedSegment('rice')).toEqual({
      order: undefined,
      slug: 'rice',
    });
    expect(formatCategoryTitle('work-experience')).toBe('Work Experience');
    expect(formatCategoryTitle('education')).toBe('Education');
  });

  it('derives category, orders, and anchor id from folder/file structure', () => {
    const meta = resolveExperiencePathMetadata('01-work-experience/02-wing');
    expect(meta).toEqual({
      id: 'wing',
      category: 'Work Experience',
      categoryOrder: 1,
      order: 2,
      folderKey: '01-work-experience',
    });

    const overridden = resolveExperiencePathMetadata('02-ml-systems/01-proj', {
      category: 'ML / Systems',
      order: 9,
    });
    expect(overridden.category).toBe('ML / Systems');
    expect(overridden.categoryOrder).toBe(2);
    expect(overridden.order).toBe(9);
    expect(overridden.id).toBe('proj');
  });

  it('rejects duplicate category order prefixes', () => {
    const a = resolveExperiencePathMetadata('01-work-experience/01-wealthfront');
    const b = resolveExperiencePathMetadata('01-education/01-rice');
    expect(() =>
      validateExperienceUniqueness([
        { rawId: '01-work-experience/01-wealthfront', ...a, draft: false },
        { rawId: '01-education/01-rice', ...b, draft: false },
      ]),
    ).toThrow(/Duplicate experience category order 1/);
  });

  it('rejects duplicate item order within the same category', () => {
    const a = resolveExperiencePathMetadata('01-work-experience/01-wealthfront');
    const b = resolveExperiencePathMetadata('01-work-experience/01-wing');
    expect(() =>
      validateExperienceUniqueness([
        { rawId: '01-work-experience/01-wealthfront', ...a, draft: false },
        { rawId: '01-work-experience/01-wing', ...b, draft: false },
      ]),
    ).toThrow(/Duplicate experience order 1 in category "Work Experience"/);
  });

  it('rejects duplicate anchor ids across categories', () => {
    const a = resolveExperiencePathMetadata('01-work-experience/01-shared');
    const b = resolveExperiencePathMetadata('02-education/01-shared');
    expect(() =>
      validateExperienceUniqueness([
        { rawId: '01-work-experience/01-shared', ...a, draft: false },
        { rawId: '02-education/01-shared', ...b, draft: false },
      ]),
    ).toThrow(/Duplicate experience anchor id "shared"/);
  });

  it('validates all experience files on disk for unique category orders, item orders, and ids', () => {
    const baseDir = join(process.cwd(), 'src/content/experiences');
    const files = collectExperienceJsonFiles(baseDir);

    const parsed = files.map((filePath) => {
      const rel = relative(baseDir, filePath).replace(/\\/gu, '/').replace(/\.json$/iu, '');
      const raw = JSON.parse(readFileSync(filePath, 'utf8')) as {
        category?: string;
        order?: number;
        draft?: boolean;
      };
      const meta = resolveExperiencePathMetadata(rel, {
        category: raw.category,
        order: raw.order,
      });
      return {
        rawId: rel,
        ...meta,
        draft: raw.draft ?? false,
      };
    });

    expect(() => validateExperienceUniqueness(parsed)).not.toThrow();
  });
});
