import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';

type Layer = 'models' | 'view' | 'adapters' | 'client-adapter' | 'pages' | 'other';

interface LayerPolicy {
  readonly allowRuntime: ReadonlySet<Layer>;
  readonly allowTypeOnly: ReadonlySet<Layer>;
  readonly allowAstroContent: boolean;
  readonly allowNodeBuiltins: boolean;
}

interface BoundaryViolation {
  readonly file: string;
  readonly line: number;
  readonly importTarget: string;
  readonly rule: string;
}

interface ResolvedTarget {
  readonly layer: Layer;
  readonly isAstroContent: boolean;
  readonly isNodeBuiltin: boolean;
}

const SRC_ROOT = join(process.cwd(), 'src');
const IMPORT_REGEX =
  /(?:^|[\n;])\s*(import|export)\s+(type\s+)?(?:[\s\S]*?\s+from\s+)?['"]([^'"]+)['"]/gu;

const ALIAS_MAP: readonly (readonly [string, string])[] = [
  ['@models', 'models'],
  ['@adapters', 'adapters'],
  ['@views', 'views'],
  ['@components', 'components'],
  ['@layouts', 'layouts'],
  ['@pages', 'pages'],
  ['@styles', 'styles'],
  ['@assets', 'assets'],
];

const LAYER_POLICY: Readonly<Record<Layer, LayerPolicy>> = {
  models: {
    allowRuntime: new Set<Layer>(['models', 'other']),
    allowTypeOnly: new Set<Layer>([]),
    allowAstroContent: true,
    allowNodeBuiltins: true,
  },
  view: {
    allowRuntime: new Set<Layer>(['view', 'other']),
    allowTypeOnly: new Set<Layer>([]),
    allowAstroContent: false,
    allowNodeBuiltins: false,
  },
  'client-adapter': {
    allowRuntime: new Set<Layer>(['client-adapter', 'other']),
    allowTypeOnly: new Set<Layer>([]),
    allowAstroContent: false,
    allowNodeBuiltins: false,
  },
  adapters: {
    allowRuntime: new Set<Layer>(['adapters', 'models', 'other']),
    allowTypeOnly: new Set<Layer>(['view']),
    allowAstroContent: true,
    allowNodeBuiltins: true,
  },
  pages: {
    allowRuntime: new Set<Layer>(['pages', 'adapters', 'client-adapter', 'view', 'other']),
    allowTypeOnly: new Set<Layer>([]),
    allowAstroContent: false,
    allowNodeBuiltins: false,
  },
  other: {
    allowRuntime: new Set<Layer>(['models', 'view', 'adapters', 'client-adapter', 'pages', 'other']),
    allowTypeOnly: new Set<Layer>([]),
    allowAstroContent: true,
    allowNodeBuiltins: true,
  },
};

function walkFiles(dir: string): string[] {
  const results: string[] = [];
  let entries: string[];
  try {
    entries = readdirSync(dir);
  } catch {
    return results;
  }

  for (const name of entries) {
    const fullPath = join(dir, name);
    const stats = statSync(fullPath);
    if (stats.isDirectory()) {
      results.push(...walkFiles(fullPath));
    } else if (fullPath.endsWith('.ts') || fullPath.endsWith('.astro')) {
      results.push(fullPath);
    }
  }
  return results;
}

function getLineNumber(content: string, index: number): number {
  return content.slice(0, index).split('\n').length;
}

function classifySrcPath(srcRelative: string): Layer {
  if (srcRelative === 'models' || srcRelative.startsWith('models/')) return 'models';
  if (
    srcRelative === 'views' ||
    srcRelative.startsWith('views/') ||
    srcRelative === 'components' ||
    srcRelative.startsWith('components/') ||
    srcRelative === 'layouts' ||
    srcRelative.startsWith('layouts/')
  ) {
    return 'view';
  }
  if (srcRelative === 'adapters/client' || srcRelative.startsWith('adapters/client/')) {
    return 'client-adapter';
  }
  if (srcRelative === 'adapters' || srcRelative.startsWith('adapters/')) return 'adapters';
  if (srcRelative === 'pages' || srcRelative.startsWith('pages/')) return 'pages';
  return 'other';
}

function resolveImportTarget(filePath: string, specifier: string): ResolvedTarget {
  if (specifier === 'astro:content') {
    return { layer: 'other', isAstroContent: true, isNodeBuiltin: false };
  }
  if (specifier.startsWith('node:')) {
    return { layer: 'other', isAstroContent: false, isNodeBuiltin: true };
  }

  for (const [alias, dir] of ALIAS_MAP) {
    if (specifier === alias || specifier.startsWith(`${alias}/`)) {
      const srcRelative = specifier.replace(alias, dir);
      return {
        layer: classifySrcPath(srcRelative),
        isAstroContent: false,
        isNodeBuiltin: false,
      };
    }
  }

  if (specifier.startsWith('.')) {
    const absoluteTarget = resolve(dirname(filePath), specifier);
    const rel = relative(SRC_ROOT, absoluteTarget).replace(/\\/gu, '/');
    if (!rel.startsWith('..')) {
      return {
        layer: classifySrcPath(rel),
        isAstroContent: false,
        isNodeBuiltin: false,
      };
    }
  }

  return { layer: 'other', isAstroContent: false, isNodeBuiltin: false };
}

function checkFile(filePath: string): BoundaryViolation[] {
  const rel = relative(SRC_ROOT, filePath).replace(/\\/gu, '/');
  const sourceLayer = classifySrcPath(rel);
  const policy = LAYER_POLICY[sourceLayer];
  const content = readFileSync(filePath, 'utf8');
  const violations: BoundaryViolation[] = [];

  for (const match of content.matchAll(IMPORT_REGEX)) {
    const isTypeOnly = match[2] !== undefined;
    const specifier = match[3];
    if (specifier === undefined) continue;

    const line = getLineNumber(content, match.index ?? 0);
    const target = resolveImportTarget(filePath, specifier);

    if (target.isAstroContent && !policy.allowAstroContent) {
      violations.push({
        file: `src/${rel}`,
        line,
        importTarget: specifier,
        rule: `Layer "${sourceLayer}" is not allowed to import astro:content.`,
      });
      continue;
    }

    if (target.isNodeBuiltin && !policy.allowNodeBuiltins) {
      violations.push({
        file: `src/${rel}`,
        line,
        importTarget: specifier,
        rule: `Layer "${sourceLayer}" is not allowed to import Node built-ins (${specifier}).`,
      });
      continue;
    }

    const allowedAtRuntime = policy.allowRuntime.has(target.layer);
    const allowedAsType = isTypeOnly && policy.allowTypeOnly.has(target.layer);

    if (!allowedAtRuntime && !allowedAsType) {
      const typeHint = policy.allowTypeOnly.has(target.layer)
        ? ' (only type-only `import type` is permitted)'
        : '';
      violations.push({
        file: `src/${rel}`,
        line,
        importTarget: specifier,
        rule: `Layer "${sourceLayer}" cannot import from layer "${target.layer}"${typeHint}.`,
      });
    }
  }

  return violations;
}

const files = walkFiles(SRC_ROOT);
const allViolations = files.flatMap(checkFile);

if (allViolations.length > 0) {
  console.error(`\nArchitecture Boundary Check FAILED (${allViolations.length} violation(s)):\n`);
  for (const v of allViolations) {
    console.error(`  ${v.file}:${v.line} -> "${v.importTarget}"\n    ${v.rule}\n`);
  }
  process.exit(1);
}

console.log(`Architecture Boundary Check PASSED (${files.length} source files verified).`);
