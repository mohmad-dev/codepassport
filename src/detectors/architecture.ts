import fs from 'node:fs';
import path from 'node:path';
import type { ArchitectureInfo, DirectoryRole, FileHotspot, LanguageStat } from '../types.js';

const IGNORED_DIRS = new Set([
  'node_modules',
  '.git',
  'dist',
  'build',
  'vendor',
  '.next',
  'coverage',
  '__pycache__',
  '.venv',
  'venv',
  '.turbo',
  '.cache',
  'target',
  '.idea',
  '.vscode',
]);

const EXT_LANGUAGE_MAP: Record<string, string> = {
  '.ts': 'TypeScript',
  '.tsx': 'TypeScript',
  '.mts': 'TypeScript',
  '.cts': 'TypeScript',
  '.js': 'JavaScript',
  '.jsx': 'JavaScript',
  '.mjs': 'JavaScript',
  '.cjs': 'JavaScript',
  '.php': 'PHP',
  '.py': 'Python',
  '.go': 'Go',
  '.rs': 'Rust',
  '.css': 'CSS',
  '.scss': 'SCSS',
  '.html': 'HTML',
  '.vue': 'Vue',
  '.svelte': 'Svelte',
  '.json': 'JSON',
  '.yml': 'YAML',
  '.yaml': 'YAML',
  '.md': 'Markdown',
  '.sql': 'SQL',
  '.sh': 'Shell',
};

const SOURCE_CODE_LANGUAGES = new Set([
  'TypeScript',
  'JavaScript',
  'PHP',
  'Python',
  'Go',
  'Rust',
  'CSS',
  'SCSS',
  'HTML',
  'Vue',
  'Svelte',
  'SQL',
  'Shell',
]);

const LOCKFILE_NAMES = new Set([
  'package-lock.json',
  'pnpm-lock.yaml',
  'yarn.lock',
  'composer.lock',
  'poetry.lock',
  'Cargo.lock',
]);

const DIRECTORY_ROLES: Record<string, string> = {
  src: 'Primary source code',
  app: 'Application core / App Router',
  lib: 'Shared library utilities',
  packages: 'Monorepo workspace packages',
  tests: 'Automated test suite',
  test: 'Automated test suite',
  __tests__: 'Automated test suite',
  docs: 'Documentation and guides',
  '.github': 'GitHub Actions CI & templates',
  routes: 'HTTP / API route definitions',
  config: 'Application configuration',
  database: 'Migrations, seeds & schema',
  resources: 'Views, assets & localization',
  public: 'Public static assets',
  scripts: 'Automation & build scripts',
};

function countLinesSafe(filePath: string): number {
  try {
    const stat = fs.statSync(filePath);
    if (stat.size > 2 * 1024 * 1024) return 0;
    const content = fs.readFileSync(filePath, 'utf8');
    if (content.includes('\u0000')) return 0;
    if (content.length === 0) return 0;
    const normalized = content.endsWith('\n') ? content.slice(0, -1) : content;
    if (normalized.length === 0) return 0;
    return normalized.split(/\r\n|\r|\n/).length;
  } catch {
    return 0;
  }
}

function isTestFilePath(relPath: string): boolean {
  const norm = relPath.replace(/\\/g, '/').toLowerCase();
  if (norm.startsWith('tests/') || norm.startsWith('test/') || norm.includes('/__tests__/')) {
    return true;
  }
  return /\.(test|spec)\.[a-z0-9]+$/.test(norm) || /test\.php$/.test(norm) || /(^|\/)test_[^/]+\.py$/.test(norm);
}

/**
 * Walks repository files safely, counting LOC, language breakdown, directory roles, and largest source hotspots.
 */
export function analyzeArchitecture(rootDir: string, maxFiles = 15000): ArchitectureInfo {
  let totalFiles = 0;
  let totalLines = 0;
  let truncated = false;
  let testFileCount = 0;

  const langCounts = new Map<string, { files: number; lines: number }>();
  const topDirCounts = new Map<string, number>();
  const hotspots: FileHotspot[] = [];

  const stack: string[] = [rootDir];

  while (stack.length > 0) {
    const currentDir = stack.pop()!;
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(currentDir, { withFileTypes: true });
    } catch {
      continue;
    }

    for (const entry of entries) {
      if (entry.isSymbolicLink()) continue;
      const fullPath = path.join(currentDir, entry.name);

      if (entry.isDirectory()) {
        if (IGNORED_DIRS.has(entry.name)) continue;
        stack.push(fullPath);
        continue;
      }

      if (!entry.isFile()) continue;

      if (totalFiles >= maxFiles) {
        truncated = true;
        break;
      }

      totalFiles += 1;
      const relPath = path.relative(rootDir, fullPath).replace(/\\/g, '/');
      const topSegment = relPath.includes('/') ? relPath.split('/')[0]! : '.';
      if (topSegment !== '.') {
        topDirCounts.set(topSegment, (topDirCounts.get(topSegment) ?? 0) + 1);
      }

      if (isTestFilePath(relPath)) {
        testFileCount += 1;
      }

      if (LOCKFILE_NAMES.has(entry.name)) continue;

      const ext = path.extname(entry.name).toLowerCase();
      const lang = EXT_LANGUAGE_MAP[ext];
      if (!lang) continue;

      const lines = countLinesSafe(fullPath);
      totalLines += lines;

      const prev = langCounts.get(lang) ?? { files: 0, lines: 0 };
      prev.files += 1;
      prev.lines += lines;
      langCounts.set(lang, prev);

      if (SOURCE_CODE_LANGUAGES.has(lang) && lines > 0) {
        hotspots.push({ path: relPath, lines });
      }
    }

    if (truncated) break;
  }

  const languages: LanguageStat[] = Array.from(langCounts.entries())
    .map(([language, data]) => ({
      language,
      files: data.files,
      lines: data.lines,
      percentage: totalLines > 0 ? Math.round((data.lines / totalLines) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.lines - a.lines || b.files - a.files);

  const directories: DirectoryRole[] = Array.from(topDirCounts.entries())
    .map(([name, fileCount]) => ({
      name,
      role: DIRECTORY_ROLES[name] ?? 'Project directory',
      fileCount,
    }))
    .sort((a, b) => b.fileCount - a.fileCount || a.name.localeCompare(b.name));

  hotspots.sort((a, b) => b.lines - a.lines || a.path.localeCompare(b.path));

  return {
    totalFiles,
    totalLines,
    truncated,
    languages,
    directories,
    hotspots: hotspots.slice(0, 5),
    hasTestFiles: testFileCount > 0,
    testFileCount,
  };
}
