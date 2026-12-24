import type {
  ArchitectureInfo,
  GitInfo,
  HygieneInfo,
  LetterGrade,
  PillarScore,
  Recommendation,
  ScoreBreakdown,
  StackInfo,
} from './types.js';

export function gradeFromScore(score: number): LetterGrade {
  if (score >= 95) return 'A+';
  if (score >= 85) return 'A';
  if (score >= 75) return 'B';
  if (score >= 60) return 'C';
  if (score >= 45) return 'D';
  return 'F';
}

function isRecentIsoDate(dateStr: string | null, days = 90): boolean {
  if (!dateStr) return false;
  const parsed = Date.parse(dateStr);
  if (Number.isNaN(parsed)) return false;
  const diffMs = Date.now() - parsed;
  return diffMs <= days * 24 * 60 * 60 * 1000;
}

/**
 * Computes weighted 0-100 health score across 5 pillars and generates prioritized recommendations.
 */
export function computeScore(
  stack: StackInfo,
  arch: ArchitectureInfo,
  hygiene: HygieneInfo,
  git: GitInfo
): ScoreBreakdown {
  const recommendations: Recommendation[] = [];

  // 1. Onboarding (25 pts)
  let onboardingScore = 0;
  const onboardingDetails: string[] = [];
  if (hygiene.hasReadme) {
    const readmePts = hygiene.readmeBytes >= 400 ? 10 : 6;
    onboardingScore += readmePts;
    onboardingDetails.push(`README found (${hygiene.readmeBytes} bytes)`);
    if (hygiene.readmeBytes < 400) {
      recommendations.push({
        impact: 'medium',
        pillar: 'onboarding',
        title: 'Expand README documentation',
        action: 'Add installation, quickstart commands, and architecture notes to README.md.',
      });
    }
  } else {
    recommendations.push({
      impact: 'high',
      pillar: 'onboarding',
      title: 'Add README.md',
      action: 'Create a README.md explaining purpose, installation, and usage.',
    });
  }

  if (hygiene.hasLicense) {
    onboardingScore += 6;
    onboardingDetails.push(`License: ${hygiene.licenseType ?? 'Present'}`);
  } else {
    recommendations.push({
      impact: 'high',
      pillar: 'onboarding',
      title: 'Add LICENSE file',
      action: 'Add an open-source LICENSE (e.g. MIT or Apache-2.0) to clarify usage rights.',
    });
  }

  const hasQuickstart = Object.keys(stack.scripts).length > 0 || stack.ecosystems.length > 0;
  if (hasQuickstart) {
    onboardingScore += 4;
    onboardingDetails.push('Runnable project scripts/manifests detected');
  }

  if (!hygiene.hasEnvFile || hygiene.hasEnvExample) {
    onboardingScore += 3;
    if (hygiene.hasEnvExample) onboardingDetails.push('.env.example provided');
  } else {
    recommendations.push({
      impact: 'medium',
      pillar: 'onboarding',
      title: 'Add .env.example template',
      action: 'Provide a sanitized .env.example so new contributors know required env vars.',
    });
  }

  if (hygiene.hasContributing || hygiene.hasAgentDocs || hygiene.hasChangelog) {
    onboardingScore += 2;
    onboardingDetails.push('Contributor/agent docs present');
  }

  // 2. Testing & CI (25 pts)
  let testingScore = 0;
  const testingDetails: string[] = [];
  if (hygiene.hasTests) {
    const testPts = arch.testFileCount >= 2 ? 15 : 11;
    testingScore += testPts;
    testingDetails.push(`${arch.testFileCount} test file(s) detected`);
  } else {
    recommendations.push({
      impact: 'high',
      pillar: 'testingAndCi',
      title: 'Add automated tests',
      action: 'Add a test suite and configure a `test` script in your package manifest.',
    });
  }

  if (hygiene.hasCi) {
    testingScore += 10;
    testingDetails.push(`CI workflows: ${hygiene.ciWorkflows.join(', ')}`);
  } else {
    recommendations.push({
      impact: 'high',
      pillar: 'testingAndCi',
      title: 'Add CI workflow',
      action: 'Add `.github/workflows/ci.yml` to run tests and checks on push/PR.',
    });
  }

  // 3. Code Quality (20 pts)
  let qualityScore = 0;
  const qualityDetails: string[] = [];
  if (hygiene.tsStrict === true || hygiene.hasLinterOrFormatter) {
    qualityScore += 9;
    qualityDetails.push(
      hygiene.tsStrict === true
        ? 'TypeScript strict mode enabled'
        : `Quality tools: ${hygiene.linters.join(', ')}`
    );
  } else {
    recommendations.push({
      impact: 'medium',
      pillar: 'codeQuality',
      title: 'Configure linter or strict typechecking',
      action: 'Enable TypeScript `strict: true` or add ESLint/Biome/Pint/Ruff.',
    });
  }

  if (hygiene.hasLockfile) {
    qualityScore += 6;
    qualityDetails.push(`Lockfile: ${hygiene.lockfiles.join(', ')}`);
  } else if (stack.ecosystems.some((e) => ['node', 'php', 'python', 'rust', 'go'].includes(e))) {
    recommendations.push({
      impact: 'medium',
      pillar: 'codeQuality',
      title: 'Commit a dependency lockfile',
      action: 'Keep package-lock.json / pnpm-lock.yaml / composer.lock committed for reproducible builds.',
    });
  } else {
    qualityScore += 6;
  }

  const maxHotspotLines = arch.hotspots[0]?.lines ?? 0;
  if (maxHotspotLines <= 800) {
    qualityScore += 5;
    qualityDetails.push('Source files remain modular (<= 800 LOC)');
  } else if (maxHotspotLines <= 1500) {
    qualityScore += 3;
    qualityDetails.push(`Largest file has ${maxHotspotLines} lines`);
  } else {
    recommendations.push({
      impact: 'low',
      pillar: 'codeQuality',
      title: 'Split oversized source file',
      action: `Consider refactoring ${arch.hotspots[0]?.path} (${maxHotspotLines} lines) into smaller modules.`,
    });
  }

  // 4. Security Hygiene (15 pts)
  let securityScore = 0;
  const securityDetails: string[] = [];
  if (hygiene.hasGitignore) {
    securityScore += 4;
    securityDetails.push('.gitignore present');
  } else {
    recommendations.push({
      impact: 'high',
      pillar: 'security',
      title: 'Add .gitignore',
      action: 'Add a .gitignore to prevent build artifacts and secrets from being committed.',
    });
  }

  if (!hygiene.unignoredEnvRisk) {
    securityScore += 5;
    securityDetails.push('No unignored .env exposure detected');
  } else {
    recommendations.push({
      impact: 'high',
      pillar: 'security',
      title: 'Ignore .env in .gitignore',
      action: 'Add `.env` to `.gitignore` immediately to avoid leaking credentials.',
    });
  }

  if (hygiene.privateKeyFiles.length === 0) {
    securityScore += 4;
    securityDetails.push('No private key files found in repository tree');
  } else {
    recommendations.push({
      impact: 'high',
      pillar: 'security',
      title: 'Remove private key files from repository',
      action: `Remove sensitive key files from version control: ${hygiene.privateKeyFiles.join(', ')}`,
    });
  }

  if (hygiene.hasSecurityPolicy) {
    securityScore += 2;
    securityDetails.push('SECURITY.md present');
  }

  // 5. Maintenance & Git Activity (15 pts)
  let maintenanceScore = 0;
  const maintenanceDetails: string[] = [];
  if (git.available) {
    if (git.commitCount > 0) {
      maintenanceScore += 6;
      maintenanceDetails.push(`${git.commitCount} commit(s) on branch ${git.branch ?? 'HEAD'}`);
    }
    if (git.latestTag || isRecentIsoDate(git.lastCommitDate, 90)) {
      maintenanceScore += 6;
      if (git.latestTag) maintenanceDetails.push(`Latest tag: ${git.latestTag}`);
      if (git.lastCommitDate) maintenanceDetails.push(`Last commit: ${git.lastCommitDate}`);
    }
    if (!git.isDirty) {
      maintenanceScore += 3;
      maintenanceDetails.push('Working tree clean');
    }
  } else {
    maintenanceDetails.push('Git history unavailable (score normalized across remaining pillars)');
  }

  const pillars: PillarScore[] = [
    {
      name: 'onboarding',
      label: 'Onboarding & Docs',
      score: Math.min(25, onboardingScore),
      maxScore: 25,
      weight: 25,
      details: onboardingDetails,
    },
    {
      name: 'testingAndCi',
      label: 'Testing & CI',
      score: Math.min(25, testingScore),
      maxScore: 25,
      weight: 25,
      details: testingDetails,
    },
    {
      name: 'codeQuality',
      label: 'Code Quality',
      score: Math.min(20, qualityScore),
      maxScore: 20,
      weight: 20,
      details: qualityDetails,
    },
    {
      name: 'security',
      label: 'Security Hygiene',
      score: Math.min(15, securityScore),
      maxScore: 15,
      weight: 15,
      details: securityDetails,
    },
    {
      name: 'maintenance',
      label: 'Git & Maintenance',
      score: Math.min(15, maintenanceScore),
      maxScore: 15,
      weight: 15,
      details: maintenanceDetails,
    },
  ];

  let total: number;
  if (git.available) {
    total = pillars.reduce((sum, p) => sum + p.score, 0);
  } else {
    const activePillars = pillars.filter((p) => p.name !== 'maintenance');
    const earned = activePillars.reduce((sum, p) => sum + p.score, 0);
    const possible = activePillars.reduce((sum, p) => sum + p.maxScore, 0);
    total = possible > 0 ? Math.round((earned / possible) * 100) : 0;
  }

  total = Math.max(0, Math.min(100, total));

  const impactOrder: Record<Recommendation['impact'], number> = { high: 0, medium: 1, low: 2 };
  recommendations.sort((a, b) => impactOrder[a.impact] - impactOrder[b.impact]);

  return {
    total,
    grade: gradeFromScore(total),
    pillars,
    recommendations,
  };
}
