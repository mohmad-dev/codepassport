import fs from 'node:fs';
import path from 'node:path';
import type { StackInfo } from '../types.js';

interface PackageJsonShape {
  name?: string;
  version?: string;
  main?: string;
  module?: string;
  bin?: string | Record<string, string>;
  scripts?: Record<string, string>;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  engines?: Record<string, string>;
}

interface ComposerJsonShape {
  name?: string;
  version?: string;
  scripts?: Record<string, unknown>;
  require?: Record<string, string>;
  'require-dev'?: Record<string, string>;
}

function readJsonSafe<T>(filePath: string): T | null {
  try {
    if (!fs.existsSync(filePath)) return null;
    const raw = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function readTextSafe(filePath: string): string | null {
  try {
    if (!fs.existsSync(filePath)) return null;
    return fs.readFileSync(filePath, 'utf8');
  } catch {
    return null;
  }
}

function addUnique(list: string[], value: string): void {
  if (!list.includes(value)) list.push(value);
}

/**
 * Detects language ecosystems, frameworks, package managers, scripts, and entrypoints.
 */
export function detectStack(rootDir: string): StackInfo {
  const dirName = path.basename(path.resolve(rootDir)) || 'repository';
  let name = dirName;
  let version: string | null = null;
  const ecosystems: string[] = [];
  const frameworks: string[] = [];
  const packageManagers: string[] = [];
  const scripts: Record<string, string> = {};
  const engines: Record<string, string> = {};
  const entrypoints: string[] = [];
  let dependencyCount = 0;
  let devDependencyCount = 0;

  const pkg = readJsonSafe<PackageJsonShape>(path.join(rootDir, 'package.json'));
  if (pkg) {
    addUnique(ecosystems, 'node');
    if (pkg.name) name = pkg.name;
    if (pkg.version) version = pkg.version;

    if (pkg.scripts) {
      for (const [k, v] of Object.entries(pkg.scripts)) {
        if (typeof v === 'string') scripts[k] = v;
      }
    }
    if (pkg.engines) {
      for (const [k, v] of Object.entries(pkg.engines)) {
        if (typeof v === 'string') engines[k] = v;
      }
    }

    const deps = pkg.dependencies ?? {};
    const devDeps = pkg.devDependencies ?? {};
    dependencyCount += Object.keys(deps).length;
    devDependencyCount += Object.keys(devDeps).length;

    const allNodeDeps = { ...deps, ...devDeps };
    if (allNodeDeps.typescript || fs.existsSync(path.join(rootDir, 'tsconfig.json'))) {
      addUnique(ecosystems, 'typescript');
    }

    const nodeFrameworkMap: Array<[string, string]> = [
      ['next', 'nextjs'],
      ['react', 'react'],
      ['vue', 'vue'],
      ['svelte', 'svelte'],
      ['vite', 'vite'],
      ['express', 'express'],
      ['@nestjs/core', 'nestjs'],
      ['hono', 'hono'],
      ['fastify', 'fastify'],
    ];
    for (const [dep, fw] of nodeFrameworkMap) {
      if (dep in allNodeDeps) addUnique(frameworks, fw);
    }

    if (pkg.main) addUnique(entrypoints, pkg.main);
    if (pkg.module) addUnique(entrypoints, pkg.module);
    if (typeof pkg.bin === 'string') addUnique(entrypoints, pkg.bin);
    else if (pkg.bin && typeof pkg.bin === 'object') {
      for (const b of Object.values(pkg.bin)) {
        if (typeof b === 'string') addUnique(entrypoints, b);
      }
    }

    if (fs.existsSync(path.join(rootDir, 'pnpm-lock.yaml'))) addUnique(packageManagers, 'pnpm');
    else if (fs.existsSync(path.join(rootDir, 'yarn.lock'))) addUnique(packageManagers, 'yarn');
    else if (fs.existsSync(path.join(rootDir, 'bun.lockb')) || fs.existsSync(path.join(rootDir, 'bun.lock'))) {
      addUnique(packageManagers, 'bun');
    } else {
      addUnique(packageManagers, 'npm');
    }
  }

  const composer = readJsonSafe<ComposerJsonShape>(path.join(rootDir, 'composer.json'));
  if (composer) {
    addUnique(ecosystems, 'php');
    addUnique(packageManagers, 'composer');
    if (!pkg && composer.name) name = composer.name;
    if (!version && composer.version) version = composer.version;

    const req = composer.require ?? {};
    const reqDev = composer['require-dev'] ?? {};
    for (const [k, v] of Object.entries(req)) {
      if (k === 'php') {
        engines.php = v;
      } else if (!k.startsWith('ext-')) {
        dependencyCount += 1;
      }
    }
    devDependencyCount += Object.keys(reqDev).length;

    const allPhpDeps = { ...req, ...reqDev };
    if ('laravel/framework' in allPhpDeps || 'illuminate/support' in allPhpDeps) {
      addUnique(frameworks, 'laravel');
    }
    if ('symfony/framework-bundle' in allPhpDeps) {
      addUnique(frameworks, 'symfony');
    }

    if (composer.scripts) {
      for (const [k, v] of Object.entries(composer.scripts)) {
        if (typeof v === 'string') scripts[k] = v;
        else if (Array.isArray(v)) scripts[k] = v.filter((x) => typeof x === 'string').join(' && ');
      }
    }
  }

  const pyproject = readTextSafe(path.join(rootDir, 'pyproject.toml'));
  const requirements = readTextSafe(path.join(rootDir, 'requirements.txt'));
  if (pyproject !== null || requirements !== null) {
    addUnique(ecosystems, 'python');
    if (fs.existsSync(path.join(rootDir, 'uv.lock'))) addUnique(packageManagers, 'uv');
    else if (fs.existsSync(path.join(rootDir, 'poetry.lock'))) addUnique(packageManagers, 'poetry');
    else addUnique(packageManagers, 'pip');

    const pyText = `${pyproject ?? ''}\n${requirements ?? ''}`.toLowerCase();
    if (pyText.includes('fastapi')) addUnique(frameworks, 'fastapi');
    if (pyText.includes('django')) addUnique(frameworks, 'django');
    if (pyText.includes('flask')) addUnique(frameworks, 'flask');
  }

  if (fs.existsSync(path.join(rootDir, 'go.mod'))) {
    addUnique(ecosystems, 'go');
    addUnique(packageManagers, 'go');
  }

  if (fs.existsSync(path.join(rootDir, 'Cargo.toml'))) {
    addUnique(ecosystems, 'rust');
    addUnique(packageManagers, 'cargo');
  }

  if (
    fs.existsSync(path.join(rootDir, 'Dockerfile')) ||
    fs.existsSync(path.join(rootDir, 'docker-compose.yml')) ||
    fs.existsSync(path.join(rootDir, 'docker-compose.yaml')) ||
    fs.existsSync(path.join(rootDir, 'compose.yml'))
  ) {
    addUnique(ecosystems, 'docker');
  }

  return {
    name,
    version,
    ecosystems,
    frameworks,
    packageManagers,
    scripts,
    dependencyCount,
    devDependencyCount,
    engines,
    entrypoints,
  };
}
