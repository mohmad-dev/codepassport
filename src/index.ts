export { scanRepository } from './scanner.js';
export { detectStack } from './detectors/stack.js';
export { analyzeArchitecture } from './detectors/architecture.js';
export { analyzeHygiene } from './detectors/hygiene.js';
export { analyzeGit } from './detectors/git.js';
export { computeScore, gradeFromScore } from './scoring.js';
export { formatMarkdown } from './reporters/markdown.js';
export { formatTerminal } from './reporters/terminal.js';
export { formatJson } from './reporters/json.js';
export { formatBadge } from './reporters/badge.js';
export type {
  OutputFormat,
  LetterGrade,
  ScanOptions,
  StackInfo,
  LanguageStat,
  DirectoryRole,
  FileHotspot,
  ArchitectureInfo,
  HygieneInfo,
  GitInfo,
  PillarScore,
  Recommendation,
  ScoreBreakdown,
  PassportReport,
} from './types.js';
