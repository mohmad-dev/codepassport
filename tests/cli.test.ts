import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { runCli, VERSION } from '../src/cli-runner.js';

const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'codepassport-cli-'));
  tempDirs.push(dir);
  return dir;
}

function captureCli(argv: string[]) {
  let stdout = '';
  let stderr = '';
  const code = runCli(argv, {
    stdout: (s) => {
      stdout += s;
    },
    stderr: (s) => {
      stderr += s;
    },
  });
  return { code, stdout, stderr };
}

afterEach(() => {
  while (tempDirs.length > 0) {
    fs.rmSync(tempDirs.pop()!, { recursive: true, force: true });
  }
});

describe('CodePassport CLI', () => {
  it('prints help and version cleanly', () => {
    const help = captureCli(['--help']);
    expect(help.code).toBe(0);
    expect(help.stdout).toContain('Usage:');

    const ver = captureCli(['--version']);
    expect(ver.code).toBe(0);
    expect(ver.stdout.trim()).toBe(VERSION);
  });

  it('returns exit code 2 for invalid arguments or missing path', () => {
    const badFlag = captureCli(['--unknown-flag']);
    expect(badFlag.code).toBe(2);

    const missingPath = captureCli([path.join(os.tmpdir(), 'non-existent-passport-dir-12345')]);
    expect(missingPath.code).toBe(2);
  });

  it('enforces --min-score exit code 1 when threshold is not met', () => {
    const dir = makeTempDir();
    fs.writeFileSync(path.join(dir, 'index.js'), 'console.log(1);\n');

    const res = captureCli([dir, '--no-git', '--no-color', '--min-score', '90']);
    expect(res.code).toBe(1);
    expect(res.stderr).toContain('below minimum threshold 90');
  });

  it('writes markdown and svg badge files via --out', () => {
    const dir = makeTempDir();
    const outMd = path.join(dir, 'docs', 'CODEPASSPORT.md');
    const outSvg = path.join(dir, 'docs', 'badge.svg');

    const mdRes = captureCli([process.cwd(), '--format', 'markdown', '--out', outMd]);
    expect(mdRes.code).toBe(0);
    expect(fs.existsSync(outMd)).toBe(true);
    expect(fs.readFileSync(outMd, 'utf8')).toContain('# CodePassport');

    const svgRes = captureCli([process.cwd(), '--format', 'badge', '--out', outSvg]);
    expect(svgRes.code).toBe(0);
    expect(fs.readFileSync(outSvg, 'utf8')).toContain('<svg');
  });

  it('outputs valid JSON for the repository itself', () => {
    const res = captureCli([process.cwd(), '--format', 'json']);
    expect(res.code).toBe(0);
    const report = JSON.parse(res.stdout);
    expect(report.repositoryName).toBe('@mohmad-dev/codepassport');
    expect(report.score.total).toBeGreaterThanOrEqual(80);
  });
});
