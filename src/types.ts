export type OutputFormat = 'terminal' | 'markdown' | 'json' | 'badge';

export type LetterGrade = 'A+' | 'A' | 'B' | 'C' | 'D' | 'F';

export interface ScanOptions {
  /** Whether to execute git inspection commands (default: true). */
  git?: boolean;
  /** Maximum number of files to inspect during architecture walk (default: 15000). */
  maxFiles?: number;
}

export interface StackInfo {
  name: string;
  version: string | null;
  ecosystems: string[];
  frameworks: string[];
  packageManagers: string[];
  scripts: Record<string, string>;
  dependencyCount: number;
  devDependencyCount: number;
  engines: Record<string, string>;
  entrypoints: string[];
}

export interface LanguageStat {
  language: string;
  files: number;
  lines: number;
  percentage: number;
}

export interface DirectoryRole {
  name: string;
  role: string;
  fileCount: number;
}

export interface FileHotspot {
  path: string;
  lines: number;
}

export interface ArchitectureInfo {
  totalFiles: number;
  totalLines: number;
  truncated: boolean;
  languages: LanguageStat[];
  directories: DirectoryRole[];
  hotspots: FileHotspot[];
  hasTestFiles: boolean;
  testFileCount: number;
}

export interface HygieneInfo {
  hasReadme: boolean;
  readmeBytes: number;
  hasLicense: boolean;
  licenseType: string | null;
  hasContributing: boolean;
  hasChangelog: boolean;
  hasSecurityPolicy: boolean;
  hasAgentDocs: boolean;
  hasCi: boolean;
  ciWorkflows: string[];
  hasTests: boolean;
  hasLinterOrFormatter: boolean;
  linters: string[];
  tsStrict: boolean | null;
  hasLockfile: boolean;
  lockfiles: string[];
  hasGitignore: boolean;
  hasEnvExample: boolean;
  hasEnvFile: boolean;
  unignoredEnvRisk: boolean;
  privateKeyFiles: string[];
}

export interface GitInfo {
  available: boolean;
  branch: string | null;
  commitCount: number;
  lastCommitDate: string | null;
  contributorsCount: number;
  commitsLast30Days: number;
  latestTag: string | null;
  isDirty: boolean;
}

export interface PillarScore {
  name: 'onboarding' | 'testingAndCi' | 'codeQuality' | 'security' | 'maintenance';
  label: string;
  score: number;
  maxScore: number;
  weight: number;
  details: string[];
}

export interface Recommendation {
  impact: 'high' | 'medium' | 'low';
  pillar: PillarScore['name'];
  title: string;
  action: string;
}

export interface ScoreBreakdown {
  total: number;
  grade: LetterGrade;
  pillars: PillarScore[];
  recommendations: Recommendation[];
}

export interface PassportReport {
  schemaVersion: '1.0.0';
  generatedAt: string;
  rootPath: string;
  repositoryName: string;
  stack: StackInfo;
  architecture: ArchitectureInfo;
  hygiene: HygieneInfo;
  git: GitInfo;
  score: ScoreBreakdown;
}
