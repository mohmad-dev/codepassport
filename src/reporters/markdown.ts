import type { PassportReport } from '../types.js';

function boolMark(val: boolean): string {
  return val ? 'PASS' : 'MISSING';
}

/**
 * Formats a PassportReport into a structured CODEPASSPORT.md document.
 */
export function formatMarkdown(report: PassportReport): string {
  const lines: string[] = [];
  const { stack, architecture, hygiene, git, score } = report;

  lines.push(`# CodePassport — ${report.repositoryName}`);
  lines.push('');
  lines.push(
    `> **Health Score:** \`${score.total}/100\` (**Grade ${score.grade}**) | **Generated:** ${report.generatedAt}`
  );
  lines.push('');

  lines.push('## Score Breakdown');
  lines.push('');
  lines.push('| Pillar | Score | Max | Highlights |');
  lines.push('| :--- | ---: | ---: | :--- |');
  for (const pillar of score.pillars) {
    const note = pillar.details.length > 0 ? pillar.details.join('; ') : '—';
    lines.push(`| ${pillar.label} | ${pillar.score} | ${pillar.maxScore} | ${note} |`);
  }
  lines.push('');

  lines.push('## Tech Stack & Quickstart');
  lines.push('');
  lines.push(`- **Package / Repo:** \`${stack.name}\`${stack.version ? ` (v${stack.version})` : ''}`);
  lines.push(`- **Ecosystems:** ${stack.ecosystems.length > 0 ? stack.ecosystems.join(', ') : 'None detected'}`);
  lines.push(`- **Frameworks:** ${stack.frameworks.length > 0 ? stack.frameworks.join(', ') : 'None detected'}`);
  lines.push(
    `- **Package Managers:** ${stack.packageManagers.length > 0 ? stack.packageManagers.join(', ') : 'None detected'}`
  );
  lines.push(`- **Dependencies:** ${stack.dependencyCount} runtime / ${stack.devDependencyCount} dev`);
  if (Object.keys(stack.engines).length > 0) {
    lines.push(
      `- **Engines:** ${Object.entries(stack.engines)
        .map(([k, v]) => `${k} ${v}`)
        .join(', ')}`
    );
  }
  lines.push('');

  const scriptEntries = Object.entries(stack.scripts);
  if (scriptEntries.length > 0) {
    lines.push('### Available Scripts');
    lines.push('');
    lines.push('| Script | Command |');
    lines.push('| :--- | :--- |');
    for (const [key, cmd] of scriptEntries.slice(0, 12)) {
      lines.push(`| \`${key}\` | \`${cmd.replace(/\|/g, '\\|')}\` |`);
    }
    lines.push('');
  }

  lines.push('## Architecture & Codebase Map');
  lines.push('');
  lines.push(
    `- **Files Scanned:** ${architecture.totalFiles}${architecture.truncated ? ' (truncated)' : ''}`
  );
  lines.push(`- **Total Lines of Code:** ${architecture.totalLines.toLocaleString('en-US')}`);
  lines.push(`- **Test Files:** ${architecture.testFileCount}`);
  lines.push('');

  if (architecture.languages.length > 0) {
    lines.push('### Languages');
    lines.push('');
    lines.push('| Language | Files | Lines | Share |');
    lines.push('| :--- | ---: | ---: | ---: |');
    for (const lang of architecture.languages.slice(0, 10)) {
      lines.push(`| ${lang.language} | ${lang.files} | ${lang.lines} | ${lang.percentage}% |`);
    }
    lines.push('');
  }

  if (architecture.directories.length > 0) {
    lines.push('### Top-Level Directories');
    lines.push('');
    lines.push('| Directory | Role | Files |');
    lines.push('| :--- | :--- | ---: |');
    for (const dir of architecture.directories.slice(0, 12)) {
      lines.push(`| \`${dir.name}/\` | ${dir.role} | ${dir.fileCount} |`);
    }
    lines.push('');
  }

  if (architecture.hotspots.length > 0) {
    lines.push('### Largest Source Files');
    lines.push('');
    for (const spot of architecture.hotspots) {
      lines.push(`- \`${spot.path}\` — ${spot.lines} lines`);
    }
    lines.push('');
  }

  lines.push('## Hygiene & Trust Checks');
  lines.push('');
  lines.push(`- README.md: **${boolMark(hygiene.hasReadme)}** (${hygiene.readmeBytes} bytes)`);
  lines.push(
    `- LICENSE: **${boolMark(hygiene.hasLicense)}**${hygiene.licenseType ? ` (${hygiene.licenseType})` : ''}`
  );
  lines.push(
    `- CI Workflows: **${boolMark(hygiene.hasCi)}**${hygiene.ciWorkflows.length > 0 ? ` (${hygiene.ciWorkflows.join(', ')})` : ''}`
  );
  lines.push(`- Automated Tests: **${boolMark(hygiene.hasTests)}**`);
  lines.push(
    `- Linter / Strict Types: **${boolMark(hygiene.hasLinterOrFormatter)}**${hygiene.linters.length > 0 ? ` (${hygiene.linters.join(', ')})` : ''}`
  );
  lines.push(`- Lockfile: **${boolMark(hygiene.hasLockfile)}**`);
  lines.push(`- .gitignore: **${boolMark(hygiene.hasGitignore)}**`);
  lines.push(`- Unignored .env Risk: **${hygiene.unignoredEnvRisk ? 'RISK' : 'SAFE'}**`);
  lines.push(
    `- Private Key Files in Tree: **${hygiene.privateKeyFiles.length === 0 ? 'SAFE' : `RISK (${hygiene.privateKeyFiles.join(', ')})`}**`
  );
  lines.push('');

  if (git.available) {
    lines.push('## Git Activity');
    lines.push('');
    lines.push(`- **Branch:** \`${git.branch ?? 'HEAD'}\``);
    lines.push(`- **Commits:** ${git.commitCount} (${git.commitsLast30Days} in last 30 days)`);
    lines.push(`- **Contributors:** ${git.contributorsCount}`);
    lines.push(`- **Last Commit:** ${git.lastCommitDate ?? 'N/A'}`);
    lines.push(`- **Latest Tag:** ${git.latestTag ?? 'None'}`);
    lines.push(`- **Working Tree:** ${git.isDirty ? 'Dirty' : 'Clean'}`);
    lines.push('');
  }

  lines.push('## Recommendations');
  lines.push('');
  if (score.recommendations.length === 0) {
    lines.push('No blocking issues detected. Repository meets all CodePassport health checks.');
  } else {
    for (const rec of score.recommendations) {
      lines.push(`- **[${rec.impact.toUpperCase()}] ${rec.title}:** ${rec.action}`);
    }
  }
  lines.push('');

  return lines.join('\n');
}
