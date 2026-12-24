import type { PassportReport } from '../types.js';

export interface TerminalFormatOptions {
  color?: boolean;
}

/**
 * Formats a PassportReport as a concise, human-readable terminal summary.
 */
export function formatTerminal(report: PassportReport, options: TerminalFormatOptions = {}): string {
  const useColor = options.color ?? true;
  const bold = (s: string) => (useColor ? `\x1b[1m${s}\x1b[0m` : s);
  const dim = (s: string) => (useColor ? `\x1b[2m${s}\x1b[0m` : s);
  const green = (s: string) => (useColor ? `\x1b[32m${s}\x1b[0m` : s);
  const yellow = (s: string) => (useColor ? `\x1b[33m${s}\x1b[0m` : s);
  const red = (s: string) => (useColor ? `\x1b[31m${s}\x1b[0m` : s);
  const cyan = (s: string) => (useColor ? `\x1b[36m${s}\x1b[0m` : s);

  const scoreColor =
    report.score.total >= 85 ? green : report.score.total >= 65 ? yellow : red;

  const lines: string[] = [];
  lines.push(bold(`CodePassport :: ${report.repositoryName}`));
  lines.push(
    `Score: ${scoreColor(`${report.score.total}/100 (${report.score.grade})`)}  ${dim(report.rootPath)}`
  );
  lines.push('');
  lines.push(
    `Stack: ${cyan(report.stack.ecosystems.join(', ') || 'unknown')}` +
      (report.stack.frameworks.length > 0 ? ` | Frameworks: ${report.stack.frameworks.join(', ')}` : '')
  );
  lines.push(
    `Size:  ${report.architecture.totalFiles} files, ${report.architecture.totalLines.toLocaleString('en-US')} LOC, ${report.architecture.testFileCount} test files`
  );
  if (report.git.available) {
    lines.push(
      `Git:   ${report.git.branch ?? 'HEAD'} | ${report.git.commitCount} commits | tag: ${report.git.latestTag ?? 'none'}`
    );
  }
  lines.push('');
  lines.push(bold('Pillars:'));
  for (const p of report.score.pillars) {
    const label = p.label.padEnd(20, ' ');
    lines.push(`  ${label} ${String(p.score).padStart(2, ' ')}/${p.maxScore}`);
  }

  if (report.score.recommendations.length > 0) {
    lines.push('');
    lines.push(bold('Top Recommendations:'));
    for (const rec of report.score.recommendations.slice(0, 5)) {
      const badge =
        rec.impact === 'high'
          ? red('[HIGH]')
          : rec.impact === 'medium'
            ? yellow('[MED]')
            : dim('[LOW]');
      lines.push(`  ${badge} ${rec.title} — ${rec.action}`);
    }
  } else {
    lines.push('');
    lines.push(green('All CodePassport checks passed with zero recommendations.'));
  }

  return lines.join('\n');
}
