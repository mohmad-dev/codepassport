import fs from 'node:fs';
import path from 'node:path';
import { analyzeArchitecture } from './detectors/architecture.js';
import { analyzeGit } from './detectors/git.js';
import { analyzeHygiene } from './detectors/hygiene.js';
import { detectStack } from './detectors/stack.js';
import { computeScore } from './scoring.js';
import type { PassportReport, ScanOptions } from './types.js';

/**
 * Scans a repository directory and builds a full PassportReport.
 */
export function scanRepository(targetDir: string, options: ScanOptions = {}): PassportReport {
  const rootPath = path.resolve(targetDir);
  if (!fs.existsSync(rootPath)) {
    throw new Error(`Target path does not exist: ${rootPath}`);
  }
  if (!fs.statSync(rootPath).isDirectory()) {
    throw new Error(`Target path is not a directory: ${rootPath}`);
  }

  const stack = detectStack(rootPath);
  const architecture = analyzeArchitecture(rootPath, options.maxFiles ?? 15000);
  const hygiene = analyzeHygiene(rootPath, stack, architecture);
  const git = analyzeGit(rootPath, options.git ?? true);
  const score = computeScore(stack, architecture, hygiene, git);

  return {
    schemaVersion: '1.0.0',
    generatedAt: new Date().toISOString(),
    rootPath,
    repositoryName: stack.name,
    stack,
    architecture,
    hygiene,
    git,
    score,
  };
}
