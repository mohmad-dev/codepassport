import fs from 'node:fs';
import path from 'node:path';
import { formatBadge } from './reporters/badge.js';
import { formatJson } from './reporters/json.js';
import { formatMarkdown } from './reporters/markdown.js';
import { formatTerminal } from './reporters/terminal.js';
import { scanRepository } from './scanner.js';
import type { OutputFormat } from './types.js';

export const VERSION = '1.0.0';

export interface CliIo {
  stdout: (text: string) => void;
  stderr: (text: string) => void;
}

export interface ParsedArgs {
  targetDir: string;
  format: OutputFormat;
  outPath: string | null;
  minScore: number | null;
  noGit: boolean;
  noColor: boolean;
  help: boolean;
  version: boolean;
}

export function getHelpText(): string {
  return `CodePassport v${VERSION} — Repository Health, Architecture & Trust Passport

Usage:
  codepassport [dir] [options]

Options:
  --format <fmt>     Output format: terminal | markdown | json | badge (default: terminal)
  --out <path>       Write output to a file instead of stdout
  --min-score <n>    Fail with exit code 1 if score is below <n> (0-100)
  --no-git           Skip git CLI checks and normalize score across remaining pillars
  --no-color         Disable ANSI color codes in terminal output
  -h, --help         Show this help message
  -v, --version      Show version number
`;
}

export function parseCliArgs(argv: string[]): ParsedArgs {
  let targetDir = '.';
  let positionalSeen = false;
  let format: OutputFormat = 'terminal';
  let outPath: string | null = null;
  let minScore: number | null = null;
  let noGit = false;
  let noColor = Boolean(process.env.NO_COLOR);
  let help = false;
  let version = false;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]!;
    if (arg === '-h' || arg === '--help') {
      help = true;
    } else if (arg === '-v' || arg === '--version') {
      version = true;
    } else if (arg === '--no-git') {
      noGit = true;
    } else if (arg === '--no-color') {
      noColor = true;
    } else if (arg === '--format') {
      const next = argv[++i];
      if (!next || !['terminal', 'markdown', 'json', 'badge'].includes(next)) {
        throw new Error(`Invalid --format value: ${next ?? '(missing)'}`);
      }
      format = next as OutputFormat;
    } else if (arg === '--out') {
      const next = argv[++i];
      if (!next) throw new Error('Missing value for --out');
      outPath = next;
    } else if (arg === '--min-score') {
      const next = argv[++i];
      const num = next ? Number(next) : Number.NaN;
      if (Number.isNaN(num) || num < 0 || num > 100) {
        throw new Error(`Invalid --min-score value: ${next ?? '(missing)'} (expected 0-100)`);
      }
      minScore = num;
    } else if (arg.startsWith('-')) {
      throw new Error(`Unknown option: ${arg}`);
    } else if (!positionalSeen) {
      targetDir = arg;
      positionalSeen = true;
    } else {
      throw new Error(`Unexpected extra argument: ${arg}`);
    }
  }

  return { targetDir, format, outPath, minScore, noGit, noColor, help, version };
}

/**
 * Executes the CodePassport CLI and returns an exit code (0, 1, or 2).
 */
export function runCli(
  argv: string[],
  io: CliIo = {
    stdout: (text) => process.stdout.write(text),
    stderr: (text) => process.stderr.write(text),
  }
): number {
  let args: ParsedArgs;
  try {
    args = parseCliArgs(argv);
  } catch (err) {
    io.stderr(`Error: ${(err as Error).message}\n`);
    return 2;
  }

  if (args.help) {
    io.stdout(getHelpText());
    return 0;
  }

  if (args.version) {
    io.stdout(`${VERSION}\n`);
    return 0;
  }

  let report;
  try {
    report = scanRepository(args.targetDir, { git: !args.noGit });
  } catch (err) {
    io.stderr(`Error: ${(err as Error).message}\n`);
    return 2;
  }

  let output: string;
  switch (args.format) {
    case 'markdown':
      output = formatMarkdown(report);
      break;
    case 'json':
      output = formatJson(report);
      break;
    case 'badge':
      output = formatBadge(report);
      break;
    case 'terminal':
    default:
      output = formatTerminal(report, { color: !args.noColor });
      break;
  }

  if (args.outPath) {
    const resolvedOut = path.resolve(args.outPath);
    fs.mkdirSync(path.dirname(resolvedOut), { recursive: true });
    fs.writeFileSync(resolvedOut, output.endsWith('\n') ? output : `${output}\n`, 'utf8');
    io.stdout(
      `Wrote ${args.format} passport to ${resolvedOut} (score: ${report.score.total}/100 ${report.score.grade})\n`
    );
  } else {
    io.stdout(output.endsWith('\n') ? output : `${output}\n`);
  }

  if (args.minScore !== null && report.score.total < args.minScore) {
    io.stderr(
      `CodePassport score ${report.score.total} is below minimum threshold ${args.minScore}.\n`
    );
    return 1;
  }

  return 0;
}
