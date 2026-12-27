export interface OrderedSegment {
  readonly order: number | undefined;
  readonly slug: string;
}

export interface ExperiencePathMetadata {
  readonly id: string;
  readonly category: string;
  readonly categoryOrder: number;
  readonly order: number;
  readonly folderKey: string;
}

export interface ExperienceUniquenessEntry {
  readonly rawId: string;
  readonly id: string;
  readonly category: string;
  readonly categoryOrder: number;
  readonly order: number;
  readonly folderKey: string;
  readonly draft: boolean;
}

const ORDERED_PREFIX_REGEX = /^(\d+)-(.+)$/u;

export function parseOrderedSegment(segment: string): OrderedSegment {
  const match = ORDERED_PREFIX_REGEX.exec(segment);
  if (match === null) {
    return { order: undefined, slug: segment };
  }
  const orderText = match[1];
  const slug = match[2];
  if (orderText === undefined || slug === undefined || slug.length === 0) {
    return { order: undefined, slug: segment };
  }
  return {
    order: Number.parseInt(orderText, 10),
    slug,
  };
}

export function formatCategoryTitle(slug: string): string {
  return slug
    .split('-')
    .filter((part) => part.length > 0)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export function resolveExperiencePathMetadata(
  entryId: string,
  overrides?: {
    readonly category?: string | undefined;
    readonly order?: number | undefined;
  },
): ExperiencePathMetadata {
  const normalized = entryId.replace(/\\/gu, '/').replace(/\.json$/iu, '');
  const parts = normalized.split('/').filter((p) => p.length > 0);

  if (parts.length === 0) {
    throw new Error(`Invalid experience entry id: "${entryId}".`);
  }

  const fileSegment = parts[parts.length - 1] ?? normalized;
  const fileMeta = parseOrderedSegment(fileSegment);

  if (parts.length >= 2) {
    const dirSegment = parts[0] ?? '';
    const dirMeta = parseOrderedSegment(dirSegment);
    const category =
      overrides?.category !== undefined && overrides.category.length > 0
        ? overrides.category
        : formatCategoryTitle(dirMeta.slug);
    const categoryOrder = dirMeta.order ?? Number.MAX_SAFE_INTEGER;
    const order = overrides?.order ?? fileMeta.order ?? Number.MAX_SAFE_INTEGER;

    return {
      id: fileMeta.slug,
      category,
      categoryOrder,
      order,
      folderKey: dirSegment,
    };
  }

  const category =
    overrides?.category !== undefined && overrides.category.length > 0
      ? overrides.category
      : 'Other';
  const order = overrides?.order ?? fileMeta.order ?? Number.MAX_SAFE_INTEGER;

  return {
    id: fileMeta.slug,
    category,
    categoryOrder: Number.MAX_SAFE_INTEGER,
    order,
    folderKey: category.toLowerCase(),
  };
}

export function validateExperienceUniqueness(
  entries: readonly ExperienceUniquenessEntry[],
): void {
  const published = entries.filter((entry) => !entry.draft);

  const categoryOrderToFolder = new Map<number, string>();
  const itemOrderByCategory = new Map<string, Map<number, string>>();
  const anchorIdToRawId = new Map<string, string>();

  for (const entry of published) {
    if (entry.categoryOrder !== Number.MAX_SAFE_INTEGER) {
      const existingFolder = categoryOrderToFolder.get(entry.categoryOrder);
      if (existingFolder !== undefined && existingFolder !== entry.folderKey) {
        throw new Error(
          `Duplicate experience category order ${entry.categoryOrder}: folders "${existingFolder}" and "${entry.folderKey}" share the same numeric prefix.`,
        );
      }
      categoryOrderToFolder.set(entry.categoryOrder, entry.folderKey);
    }

    if (entry.order !== Number.MAX_SAFE_INTEGER) {
      let seenOrders = itemOrderByCategory.get(entry.category);
      if (seenOrders === undefined) {
        seenOrders = new Map<number, string>();
        itemOrderByCategory.set(entry.category, seenOrders);
      }
      const existingRaw = seenOrders.get(entry.order);
      if (existingRaw !== undefined) {
        throw new Error(
          `Duplicate experience order ${entry.order} in category "${entry.category}": "${existingRaw}" and "${entry.rawId}".`,
        );
      }
      seenOrders.set(entry.order, entry.rawId);
    }

    const existingAnchor = anchorIdToRawId.get(entry.id);
    if (existingAnchor !== undefined) {
      throw new Error(
        `Duplicate experience anchor id "${entry.id}": "${existingAnchor}" and "${entry.rawId}".`,
      );
    }
    anchorIdToRawId.set(entry.id, entry.rawId);
  }
}
