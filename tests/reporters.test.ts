import { describe, expect, it } from 'vitest';
import { formatBadge } from '../src/reporters/badge.js';
import { formatJson } from '../src/reporters/json.js';
import { formatMarkdown } from '../src/reporters/markdown.js';
import { formatTerminal } from '../src/reporters/terminal.js';
import type { PassportReport } from '../src/types.js';

const sampleReport: PassportReport = {
  schemaVersion: '1.0.0',
  generatedAt: '2026-12-24T12:00:00.000Z',
  rootPath: '/tmp/sample-repo',
  repositoryName: 'sample-repo',
  stack: {
    name: 'sample-repo',
    version: '1.0.0',
    ecosystems: ['node', 'typescript'],
    frameworks: ['nextjs'],
    packageManagers: ['npm'],
    scripts: { test: 'vitest run', build: 'tsup' },
    dependencyCount: 2,
    devDependencyCount: 4,
    engines: { node: '>=18' },
    entrypoints: ['./dist/index.js'],
  },
  architecture: {
    totalFiles: 14,
    totalLines: 820,
    truncated: false,
    languages: [{ language: 'TypeScript', files: 10, lines: 700, percentage: 85.4 }],
    directories: [{ name: 'src', role: 'Primary source code', fileCount: 8 }],
    hotspots: [{ path: 'src/index.ts', lines: 180 }],
    hasTestFiles: true,
    testFileCount: 4,
  },
  hygiene: {
    hasReadme: true,
    readmeBytes: 900,
    hasLicense: true,
    licenseType: 'MIT',
    hasContributing: false,
    hasChangelog: false,
    hasSecurityPolicy: false,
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
  },
  git: {
    available: true,
    branch: 'main',
    commitCount: 5,
    lastCommitDate: '2026-12-24',
    contributorsCount: 1,
    commitsLast30Days: 5,
    latestTag: 'v1.0.0',
    isDirty: false,
  },
  score: {
    total: 96,
    grade: 'A+',
    pillars: [
      { name: 'onboarding', label: 'Onboarding & Docs', score: 23, maxScore: 25, weight: 25, details: ['README found'] },
      { name: 'testingAndCi', label: 'Testing & CI', score: 25, maxScore: 25, weight: 25, details: ['4 test file(s)'] },
      { name: 'codeQuality', label: 'Code Quality', score: 20, maxScore: 20, weight: 20, details: ['Strict TS'] },
      { name: 'security', label: 'Security Hygiene', score: 13, maxScore: 15, weight: 15, details: ['.gitignore present'] },
      { name: 'maintenance', label: 'Git & Maintenance', score: 15, maxScore: 15, weight: 15, details: ['5 commits'] },
    ],
    recommendations: [],
  },
};

describe('reporters', () => {
  it('renders structured Markdown passport', () => {
    const md = formatMarkdown(sampleReport);
    expect(md).toContain('# CodePassport — sample-repo');
    expect(md).toContain('96/100');
    expect(md).toContain('Grade A+');
    expect(md).toContain('## Score Breakdown');
    expect(md).toContain('## Tech Stack & Quickstart');
    expect(md).toContain('## Hygiene & Trust Checks');
  });

  it('renders valid JSON with schemaVersion 1.0.0', () => {
    const parsed = JSON.parse(formatJson(sampleReport)) as PassportReport;
    expect(parsed.schemaVersion).toBe('1.0.0');
    expect(parsed.score.total).toBe(96);
  });

  it('renders valid SVG badge with green color for high score', () => {
    const svg = formatBadge(sampleReport);
    expect(svg).toContain('<svg');
    expect(svg).toContain('CodePassport');
    expect(svg).toContain('96/100 A+');
    expect(svg).toContain('#2ea44f');
  });

  it('renders terminal output with and without ANSI codes', () => {
    const colored = formatTerminal(sampleReport, { color: true });
    const plain = formatTerminal(sampleReport, { color: false });
    expect(colored).toContain('\x1b[');
    expect(plain).not.toContain('\x1b[');
    expect(plain).toContain('CodePassport :: sample-repo');
    expect(plain).toContain('96/100 (A+)');
  });
});
