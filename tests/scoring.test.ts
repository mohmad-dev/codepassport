import { describe, expect, it } from 'vitest';
import { computeScore, gradeFromScore } from '../src/scoring.js';
import type { ArchitectureInfo, GitInfo, HygieneInfo, StackInfo } from '../src/types.js';

const baseStack: StackInfo = {
  name: 'demo-app',
  version: '1.0.0',
  ecosystems: ['node', 'typescript'],
  frameworks: [],
  packageManagers: ['npm'],
  scripts: { test: 'vitest run', build: 'tsup' },
  dependencyCount: 0,
  devDependencyCount: 3,
  engines: { node: '>=18' },
  entrypoints: ['./dist/index.js'],
};

const healthyArch: ArchitectureInfo = {
  totalFiles: 10,
  totalLines: 500,
  truncated: false,
  languages: [{ language: 'TypeScript', files: 8, lines: 450, percentage: 90 }],
  directories: [{ name: 'src', role: 'Primary source code', fileCount: 6 }],
  hotspots: [{ path: 'src/index.ts', lines: 120 }],
  hasTestFiles: true,
  testFileCount: 3,
};

const healthyHygiene: HygieneInfo = {
  hasReadme: true,
  readmeBytes: 1200,
  hasLicense: true,
  licenseType: 'MIT',
  hasContributing: true,
  hasChangelog: false,
  hasSecurityPolicy: true,
  hasAgentDocs: false,
  hasCi: true,
  ciWorkflows: ['.github/workflows/ci.yml'],
  hasTests: true,
  hasLinterOrFormatter: true,
  linters: ['typecheck-script'],
  tsStrict: true,
  hasLockfile: true,
  lockfiles: ['package-lock.json'],
  hasGitignore: true,
  hasEnvExample: true,
  hasEnvFile: false,
  unignoredEnvRisk: false,
  privateKeyFiles: [],
};

const healthyGit: GitInfo = {
  available: true,
  branch: 'main',
  commitCount: 12,
  lastCommitDate: new Date().toISOString().slice(0, 10),
  contributorsCount: 1,
  commitsLast30Days: 12,
  latestTag: 'v1.0.0',
  isDirty: false,
};

describe('gradeFromScore', () => {
  it('maps boundary scores to expected letter grades', () => {
    expect(gradeFromScore(100)).toBe('A+');
    expect(gradeFromScore(95)).toBe('A+');
    expect(gradeFromScore(85)).toBe('A');
    expect(gradeFromScore(75)).toBe('B');
    expect(gradeFromScore(60)).toBe('C');
    expect(gradeFromScore(45)).toBe('D');
    expect(gradeFromScore(30)).toBe('F');
  });
});

describe('computeScore', () => {
  it('awards 100/100 A+ to a fully healthy repository', () => {
    const score = computeScore(baseStack, healthyArch, healthyHygiene, healthyGit);
    expect(score.total).toBe(100);
    expect(score.grade).toBe('A+');
    expect(score.recommendations).toHaveLength(0);
  });

  it('penalizes missing docs, tests, CI, and security risks with high-impact recommendations', () => {
    const poorHygiene: HygieneInfo = {
      ...healthyHygiene,
      hasReadme: false,
      readmeBytes: 0,
      hasLicense: false,
      licenseType: null,
      hasContributing: false,
      hasSecurityPolicy: false,
      hasCi: false,
      ciWorkflows: [],
      hasTests: false,
      hasLinterOrFormatter: false,
      linters: [],
      tsStrict: false,
      hasLockfile: false,
      lockfiles: [],
      hasGitignore: false,
      hasEnvFile: true,
      hasEnvExample: false,
      unignoredEnvRisk: true,
      privateKeyFiles: ['id_rsa'],
    };

    const score = computeScore(
      baseStack,
      { ...healthyArch, hasTestFiles: false, testFileCount: 0 },
      poorHygiene,
      { ...healthyGit, available: false }
    );

    expect(score.total).toBeLessThan(40);
    expect(score.grade).toBe('F');
    expect(score.recommendations.some((r) => r.impact === 'high' && r.pillar === 'security')).toBe(true);
    expect(score.recommendations.some((r) => r.title.includes('Add README.md'))).toBe(true);
  });

  it('renormalizes weights cleanly when git is disabled', () => {
    const score = computeScore(baseStack, healthyArch, healthyHygiene, {
      ...healthyGit,
      available: false,
    });
    expect(score.total).toBe(100);
    expect(score.grade).toBe('A+');
  });
});
