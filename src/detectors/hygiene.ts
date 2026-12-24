import fs from 'node:fs';
import path from 'node:path';
import type { ArchitectureInfo, HygieneInfo, StackInfo } from '../types.js';

function findExistingFile(rootDir: string, candidates: string[]): string | null {
  for (const rel of candidates) {
    const full = path.join(rootDir, rel);
    if (fs.existsSync(full) && fs.statSync(full).isFile()) {
      return rel;
    }
  }
  return null;
}

function detectLicenseType(licenseContent: string): string {
  const upper = licenseContent.toUpperCase();
  if (upper.includes('MIT LICENSE') || upper.includes('PERMISSION IS HEREBY GRANTED, FREE OF CHARGE')) {
    return 'MIT';
  }
  if (upper.includes('APACHE LICENSE') && upper.includes('2.0')) {
    return 'Apache-2.0';
  }
  if (upper.includes('GNU GENERAL PUBLIC LICENSE')) {
    return upper.includes('VERSION 3') ? 'GPL-3.0' : 'GPL';
  }
  if (upper.includes('ISC LICENSE')) return 'ISC';
  if (upper.includes('BSD')) return 'BSD';
  return 'Custom';
}

function detectTsStrict(rootDir: string): boolean | null {
  const tsconfigPath = path.join(rootDir, 'tsconfig.json');
  if (!fs.existsSync(tsconfigPath)) return null;
  try {
    const raw = fs.readFileSync(tsconfigPath, 'utf8');
    // Strip simple // comments before checking JSON or regex fallback
    const cleaned = raw.replace(/^\s*\/\/.*$/gm, '');
    try {
      const parsed = JSON.parse(cleaned) as { compilerOptions?: { strict?: boolean } };
      if (typeof parsed.compilerOptions?.strict === 'boolean') {
        return parsed.compilerOptions.strict;
      }
      return false;
    } catch {
      return /"strict"\s*:\s*true/.test(raw);
    }
  } catch {
    return null;
  }
}

function isEnvIgnored(gitignoreContent: string): boolean {
  const lines = gitignoreContent
    .split(/\r\n|\r|\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'));

  return lines.some((line) => line === '.env' || line === '/.env' || line === '.env*' || line === '*.env');
}

function findPrivateKeyFiles(rootDir: string): string[] {
  const found: string[] = [];
  const skipDirs = new Set(['node_modules', '.git', 'dist', 'build', 'vendor', '.next', 'coverage']);

  const walk = (dir: string, depth: number) => {
    if (depth > 4) return;
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (entry.isSymbolicLink()) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (!skipDirs.has(entry.name)) walk(full, depth + 1);
      } else if (entry.isFile()) {
        if (
          entry.name === 'id_rsa' ||
          entry.name === 'id_ed25519' ||
          entry.name.endsWith('.pem') ||
          entry.name.endsWith('.p12')
        ) {
          found.push(path.relative(rootDir, full).replace(/\\/g, '/'));
        }
      }
    }
  };

  walk(rootDir, 0);
  return found;
}

/**
 * Inspects documentation, CI pipelines, testing, linting, lockfiles, and secret hygiene.
 */
export function analyzeHygiene(rootDir: string, stack: StackInfo, arch: ArchitectureInfo): HygieneInfo {
  const readmeFile = findExistingFile(rootDir, ['README.md', 'readme.md', 'README.MD', 'README']);
  const readmeBytes = readmeFile ? fs.statSync(path.join(rootDir, readmeFile)).size : 0;

  const licenseFile = findExistingFile(rootDir, ['LICENSE', 'LICENSE.md', 'LICENSE.txt', 'LICENCE']);
  let licenseType: string | null = null;
  if (licenseFile) {
    try {
      licenseType = detectLicenseType(fs.readFileSync(path.join(rootDir, licenseFile), 'utf8'));
    } catch {
      licenseType = 'Present';
    }
  }

  const hasContributing = findExistingFile(rootDir, ['CONTRIBUTING.md', '.github/CONTRIBUTING.md']) !== null;
  const hasChangelog = findExistingFile(rootDir, ['CHANGELOG.md', 'HISTORY.md']) !== null;
  const hasSecurityPolicy = findExistingFile(rootDir, ['SECURITY.md', '.github/SECURITY.md']) !== null;
  const hasAgentDocs = findExistingFile(rootDir, ['AGENTS.md', 'CLAUDE.md', '.cursorrules']) !== null;

  const ciWorkflows: string[] = [];
  const ghWorkflowDir = path.join(rootDir, '.github', 'workflows');
  if (fs.existsSync(ghWorkflowDir) && fs.statSync(ghWorkflowDir).isDirectory()) {
    for (const file of fs.readdirSync(ghWorkflowDir)) {
      if (file.endsWith('.yml') || file.endsWith('.yaml')) {
        ciWorkflows.push(`.github/workflows/${file}`);
      }
    }
  }
  if (fs.existsSync(path.join(rootDir, '.gitlab-ci.yml'))) {
    ciWorkflows.push('.gitlab-ci.yml');
  }

  const hasTestScript = Boolean(stack.scripts.test && !stack.scripts.test.includes('no test specified'));
  const hasTests = arch.hasTestFiles || hasTestScript;

  const linterCandidates: Array<[string[], string]> = [
    [['.eslintrc', '.eslintrc.js', '.eslintrc.cjs', '.eslintrc.json', 'eslint.config.js', 'eslint.config.mjs', 'eslint.config.ts'], 'eslint'],
    [['biome.json', 'biome.jsonc'], 'biome'],
    [['.prettierrc', '.prettierrc.json', 'prettier.config.js', 'prettier.config.mjs'], 'prettier'],
    [['pint.json'], 'laravel-pint'],
    [['phpstan.neon', 'phpstan.neon.dist'], 'phpstan'],
    [['ruff.toml', '.ruff.toml'], 'ruff'],
  ];
  const linters: string[] = [];
  for (const [files, label] of linterCandidates) {
    if (findExistingFile(rootDir, files) !== null) {
      linters.push(label);
    }
  }
  if (stack.scripts.lint) linters.push('lint-script');
  if (stack.scripts.typecheck) linters.push('typecheck-script');

  const uniqueLinters = Array.from(new Set(linters));
  const tsStrict = detectTsStrict(rootDir);

  const lockfileNames = ['package-lock.json', 'pnpm-lock.yaml', 'yarn.lock', 'bun.lockb', 'bun.lock', 'composer.lock', 'uv.lock', 'poetry.lock', 'Cargo.lock', 'go.sum'];
  const lockfiles = lockfileNames.filter((f) => fs.existsSync(path.join(rootDir, f)));

  const gitignorePath = path.join(rootDir, '.gitignore');
  const hasGitignore = fs.existsSync(gitignorePath);
  const gitignoreContent = hasGitignore ? fs.readFileSync(gitignorePath, 'utf8') : '';

  const hasEnvExample = findExistingFile(rootDir, ['.env.example', '.env.sample', '.env.template']) !== null;
  const hasEnvFile = fs.existsSync(path.join(rootDir, '.env'));
  const unignoredEnvRisk = hasEnvFile && (!hasGitignore || !isEnvIgnored(gitignoreContent));

  const privateKeyFiles = findPrivateKeyFiles(rootDir);

  return {
    hasReadme: readmeFile !== null,
    readmeBytes,
    hasLicense: licenseFile !== null,
    licenseType,
    hasContributing,
    hasChangelog,
    hasSecurityPolicy,
    hasAgentDocs,
    hasCi: ciWorkflows.length > 0,
    ciWorkflows,
    hasTests,
    hasLinterOrFormatter: uniqueLinters.length > 0 || tsStrict === true,
    linters: uniqueLinters,
    tsStrict,
    hasLockfile: lockfiles.length > 0,
    lockfiles,
    hasGitignore,
    hasEnvExample,
    hasEnvFile,
    unignoredEnvRisk,
    privateKeyFiles,
  };
}
