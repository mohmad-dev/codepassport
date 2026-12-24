import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { analyzeArchitecture } from '../src/detectors/architecture.js';
import { analyzeGit } from '../src/detectors/git.js';
import { analyzeHygiene } from '../src/detectors/hygiene.js';
import { detectStack } from '../src/detectors/stack.js';

const tempDirs: string[] = [];

function makeTempRepo(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'codepassport-detectors-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('detectStack', () => {
  it('detects Node, TypeScript, Next.js, React, and pnpm', () => {
    const dir = makeTempRepo();
    fs.writeFileSync(
      path.join(dir, 'package.json'),
      JSON.stringify({
        name: 'web-app',
        version: '2.1.0',
        main: './dist/index.js',
        scripts: { dev: 'next dev', test: 'vitest run' },
        dependencies: { next: '^15.0.0', react: '^19.0.0' },
        devDependencies: { typescript: '^5.8.0' },
        engines: { node: '>=20' },
      })
    );
    fs.writeFileSync(path.join(dir, 'tsconfig.json'), '{"compilerOptions":{"strict":true}}');
    fs.writeFileSync(path.join(dir, 'pnpm-lock.yaml'), 'lockfileVersion: 9');

    const stack = detectStack(dir);
    expect(stack.name).toBe('web-app');
    expect(stack.version).toBe('2.1.0');
    expect(stack.ecosystems).toEqual(expect.arrayContaining(['node', 'typescript']));
    expect(stack.frameworks).toEqual(expect.arrayContaining(['nextjs', 'react']));
    expect(stack.packageManagers).toEqual(['pnpm']);
    expect(stack.dependencyCount).toBe(2);
    expect(stack.devDependencyCount).toBe(1);
    expect(stack.engines.node).toBe('>=20');
  });

  it('detects PHP/Laravel and Docker ecosystems', () => {
    const dir = makeTempRepo();
    fs.writeFileSync(
      path.join(dir, 'composer.json'),
      JSON.stringify({
        name: 'acme/billing',
        require: { php: '^8.3', 'laravel/framework': '^11.0', 'ext-json': '*' },
        'require-dev': { 'pestphp/pest': '^3.0' },
      })
    );
    fs.writeFileSync(path.join(dir, 'Dockerfile'), 'FROM php:8.3-fpm\n');

    const stack = detectStack(dir);
    expect(stack.name).toBe('acme/billing');
    expect(stack.ecosystems).toEqual(expect.arrayContaining(['php', 'docker']));
    expect(stack.frameworks).toContain('laravel');
    expect(stack.packageManagers).toContain('composer');
    expect(stack.dependencyCount).toBe(1);
    expect(stack.engines.php).toBe('^8.3');
  });

  it('detects Python, Go, and Rust manifests', () => {
    const dir = makeTempRepo();
    fs.writeFileSync(path.join(dir, 'pyproject.toml'), '[project]\nname="api"\ndependencies=["fastapi"]\n');
    fs.writeFileSync(path.join(dir, 'go.mod'), 'module example.com/svc\n');
    fs.writeFileSync(path.join(dir, 'Cargo.toml'), '[package]\nname="core"\n');

    const stack = detectStack(dir);
    expect(stack.ecosystems).toEqual(expect.arrayContaining(['python', 'go', 'rust']));
    expect(stack.frameworks).toContain('fastapi');
    expect(stack.packageManagers).toEqual(expect.arrayContaining(['pip', 'go', 'cargo']));
  });
});

describe('analyzeArchitecture', () => {
  it('ignores node_modules and counts lines, languages, directories, and test files', () => {
    const dir = makeTempRepo();
    fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
    fs.mkdirSync(path.join(dir, 'tests'), { recursive: true });
    fs.mkdirSync(path.join(dir, 'node_modules', 'dep'), { recursive: true });

    fs.writeFileSync(path.join(dir, 'src', 'app.ts'), 'export const a = 1;\nexport const b = 2;\nexport const c = 3;\n');
    fs.writeFileSync(path.join(dir, 'tests', 'app.test.ts'), 'expect(1).toBe(1);\n');
    fs.writeFileSync(path.join(dir, 'node_modules', 'dep', 'index.js'), 'console.log("ignored");\n');

    const arch = analyzeArchitecture(dir);
    expect(arch.totalFiles).toBe(2);
    expect(arch.totalLines).toBe(4);
    expect(arch.hasTestFiles).toBe(true);
    expect(arch.testFileCount).toBe(1);
    expect(arch.languages[0]?.language).toBe('TypeScript');
    expect(arch.directories.map((d) => d.name)).toEqual(expect.arrayContaining(['src', 'tests']));
    expect(arch.hotspots[0]?.path).toBe('src/app.ts');
  });
});

describe('analyzeHygiene', () => {
  it('detects MIT license, strict TypeScript, CI, unignored .env risk, and private keys safely', () => {
    const dir = makeTempRepo();
    fs.mkdirSync(path.join(dir, '.github', 'workflows'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'README.md'), '# Project\n'.repeat(40));
    fs.writeFileSync(path.join(dir, 'LICENSE'), 'MIT License\nPermission is hereby granted, free of charge...');
    fs.writeFileSync(path.join(dir, 'tsconfig.json'), '{"compilerOptions":{"strict":true}}');
    fs.writeFileSync(path.join(dir, '.github', 'workflows', 'ci.yml'), 'name: CI\n');
    fs.writeFileSync(path.join(dir, '.gitignore'), 'node_modules/\ndist/\n');
    fs.writeFileSync(path.join(dir, '.env'), 'SECRET_KEY=do_not_leak_me\n');
    fs.writeFileSync(path.join(dir, 'cert.pem'), 'PRIVATE KEY DATA');

    const stack = detectStack(dir);
    const arch = analyzeArchitecture(dir);
    const hygiene = analyzeHygiene(dir, stack, arch);

    expect(hygiene.hasReadme).toBe(true);
    expect(hygiene.licenseType).toBe('MIT');
    expect(hygiene.tsStrict).toBe(true);
    expect(hygiene.hasCi).toBe(true);
    expect(hygiene.unignoredEnvRisk).toBe(true);
    expect(hygiene.privateKeyFiles).toEqual(['cert.pem']);
  });
});

describe('analyzeGit', () => {
  it('returns unavailable when disabled or non-git directory', () => {
    const dir = makeTempRepo();
    expect(analyzeGit(dir, false).available).toBe(false);
    expect(analyzeGit(dir, true).available).toBe(false);
  });

  it('extracts branch, commits, tag, and clean status from a real git repo', () => {
    const dir = makeTempRepo();
    fs.writeFileSync(path.join(dir, 'README.md'), '# Hello\n');
    execFileSync('git', ['init', '-b', 'main'], { cwd: dir, stdio: 'ignore' });
    execFileSync('git', ['config', 'user.name', 'Test'], { cwd: dir, stdio: 'ignore' });
    execFileSync('git', ['config', 'user.email', 'test@example.com'], { cwd: dir, stdio: 'ignore' });
    execFileSync('git', ['add', '.'], { cwd: dir, stdio: 'ignore' });
    execFileSync('git', ['commit', '-m', 'init'], { cwd: dir, stdio: 'ignore' });
    execFileSync('git', ['tag', 'v0.1.0'], { cwd: dir, stdio: 'ignore' });

    const git = analyzeGit(dir, true);
    expect(git.available).toBe(true);
    expect(git.branch).toBe('main');
    expect(git.commitCount).toBe(1);
    expect(git.latestTag).toBe('v0.1.0');
    expect(git.isDirty).toBe(false);
  });
});
