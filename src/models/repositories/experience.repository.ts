import { getCollection } from 'astro:content';
import type { CollectionEntry } from 'astro:content';
import {
  resolveExperiencePathMetadata,
  validateExperienceUniqueness,
} from '../experience.model';
import type {
  ExperienceCategoryGroupEntity,
  ExperienceEntity,
} from '../entities/experience.entity';

interface ParsedExperienceRecord {
  readonly entity: ExperienceEntity;
  readonly rawId: string;
  readonly folderKey: string;
}

function toExperienceRecord(entry: CollectionEntry<'experiences'>): ParsedExperienceRecord {
  const pathMeta = resolveExperiencePathMetadata(entry.id, {
    category: entry.data.category,
    order: entry.data.order,
  });

  return {
    rawId: entry.id,
    folderKey: pathMeta.folderKey,
    entity: {
      id: pathMeta.id,
      name: entry.data.name,
      description: entry.data.description,
      category: pathMeta.category,
      categoryOrder: pathMeta.categoryOrder,
      role: entry.data.role,
      period: entry.data.period,
      location: entry.data.location,
      link: entry.data.link,
      repo: entry.data.repo,
      icon: entry.data.icon,
      order: pathMeta.order,
      featured: entry.data.featured,
      draft: entry.data.draft,
    },
  };
}

export function groupExperiencesByCategory(
  experiences: readonly ExperienceEntity[],
): readonly ExperienceCategoryGroupEntity[] {
  const map = new Map<string, { categoryOrder: number; items: ExperienceEntity[] }>();

  for (const item of experiences) {
    const existing = map.get(item.category);
    if (existing !== undefined) {
      existing.categoryOrder = Math.min(existing.categoryOrder, item.categoryOrder);
      existing.items.push(item);
    } else {
      map.set(item.category, { categoryOrder: item.categoryOrder, items: [item] });
    }
  }

  return Array.from(map.entries())
    .sort(
      ([catA, groupA], [catB, groupB]) =>
        groupA.categoryOrder - groupB.categoryOrder || catA.localeCompare(catB),
    )
    .map(([category, group]) => ({
      category,
      experiences: group.items
        .slice()
        .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name)),
    }));
}

export class ExperienceRepository {
  static async findAll(includeDrafts: boolean = false): Promise<readonly ExperienceEntity[]> {
    const entries = await getCollection('experiences');
    const records = entries.map(toExperienceRecord);

    validateExperienceUniqueness(
      records.map((r) => ({
        rawId: r.rawId,
        id: r.entity.id,
        category: r.entity.category,
        categoryOrder: r.entity.categoryOrder,
        order: r.entity.order,
        folderKey: r.folderKey,
        draft: r.entity.draft,
      })),
    );

    return records
      .map((r) => r.entity)
      .filter((entity) => (includeDrafts ? true : !entity.draft))
      .sort(
        (a, b) =>
          a.categoryOrder - b.categoryOrder ||
          a.order - b.order ||
          a.name.localeCompare(b.name),
      );
  }

  static async findGroupedByCategory(
    includeDrafts: boolean = false,
  ): Promise<readonly ExperienceCategoryGroupEntity[]> {
    const all = await ExperienceRepository.findAll(includeDrafts);
    return groupExperiencesByCategory(all);
  }
}
