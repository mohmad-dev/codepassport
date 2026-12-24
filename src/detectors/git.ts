import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import type { GitInfo } from '../types.js';

function runGit(rootDir: string, args: string[]): string | null {
  try {
    const output = execFileSync('git', args, {
      cwd: rootDir,
      encoding: 'utf8',
      timeout: 3000,
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    return output.trim();
  } catch {
    return null;
  }
}

/**
 * Safely collects git branch, commit activity, contributor count, tag, and clean status.
 */
export function analyzeGit(rootDir: string, enabled = true): GitInfo {
  const empty: GitInfo = {
    available: false,
    branch: null,
    commitCount: 0,
    lastCommitDate: null,
    contributorsCount: 0,
    commitsLast30Days: 0,
    latestTag: null,
    isDirty: false,
  };

  if (!enabled) return empty;
  if (!fs.existsSync(path.join(rootDir, '.git'))) {
    const insideWorkTree = runGit(rootDir, ['rev-parse', '--is-inside-work-tree']);
    if (insideWorkTree !== 'true') return empty;
  }

  const branch = runGit(rootDir, ['rev-parse', '--abbrev-ref', 'HEAD']);
  const countRaw = runGit(rootDir, ['rev-list', '--count', 'HEAD']);
  if (countRaw === null) {
    // Repo initialized with no commits yet
    return { ...empty, available: true, branch };
  }

  const commitCount = Number.parseInt(countRaw, 10) || 0;
  const lastCommitDate = runGit(rootDir, ['log', '-1', '--format=%cs']);
  const recentRaw = runGit(rootDir, ['rev-list', '--count', '--since=30 days ago', 'HEAD']);
  const commitsLast30Days = recentRaw ? Number.parseInt(recentRaw, 10) || 0 : 0;
  const shortlog = runGit(rootDir, ['shortlog', '-sn', 'HEAD']);
  const contributorsCount = shortlog ? shortlog.split(/\r?\n/).filter(Boolean).length : 0;
  const latestTag = runGit(rootDir, ['describe', '--tags', '--abbrev=0']);
  const statusOut = runGit(rootDir, ['status', '--porcelain']);
  const isDirty = Boolean(statusOut && statusOut.length > 0);

  return {
    available: true,
    branch,
    commitCount,
    lastCommitDate,
    contributorsCount,
    commitsLast30Days,
    latestTag,
    isDirty,
  };
}
