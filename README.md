# CodePassport

[![CI](https://github.com/mohmad-dev/codepassport/actions/workflows/ci.yml/badge.svg)](https://github.com/mohmad-dev/codepassport/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](./LICENSE)

**Zero-dependency repository health, architecture, and trust passport generator** (CLI, TypeScript API, SVG badge, and GitHub Action).

Scan any local codebase in milliseconds to generate a deterministic `CODEPASSPORT.md`, JSON report, terminal summary, or SVG health badge — and enforce minimum repository standards in CI.

---

## Why CodePassport?

Before onboarding to a repository, adopting an open-source dependency, or merging a release PR, engineers and AI agents usually spend 15–30 minutes checking the same basics:
- What stack, frameworks, scripts, and package managers does this project actually use?
- How is the codebase structured, and where are the oversized file hotspots?
- Does it have real tests, CI workflows, a `LICENSE`, a lockfile, and strict typechecking/linting?
- Are `.env` files properly ignored, or are private key files (`*.pem`, `id_rsa`) accidentally sitting in the repo tree?

**CodePassport** answers all of these offline, with **zero runtime dependencies** and zero network calls.

---

## Quick Start

```bash
# Scan the current directory
npx @mohmad-dev/codepassport .

# Generate CODEPASSPORT.md
npx @mohmad-dev/codepassport . --format markdown --out CODEPASSPORT.md

# Generate a standalone SVG score badge
npx @mohmad-dev/codepassport . --format badge --out docs/codepassport.svg

# Enforce a minimum score in CI (exits with code 1 if below 80)
npx @mohmad-dev/codepassport . --min-score 80
```

---

## CLI Options

| Flag | Description | Default |
| :--- | :--- | :--- |
| `[dir]` | Target repository path | `.` |
| `--format <fmt>` | `terminal` \| `markdown` \| `json` \| `badge` | `terminal` |
| `--out <path>` | Write output to file instead of stdout | stdout |
| `--min-score <n>` | Fail with exit code `1` if score `< n` (`0–100`) | disabled |
| `--no-git` | Skip `git` inspection and normalize score across remaining pillars | `false` |
| `--no-color` | Disable ANSI colors in terminal output | `false` |
| `-h, --help` | Show help message | — |
| `-v, --version` | Print package version | — |

### Exit Codes
- `0`: Scan succeeded (and score `>= --min-score` if specified).
- `1`: Score is strictly below `--min-score`.
- `2`: Invalid CLI arguments or target directory does not exist.

---

## Scoring Model (100 Points)

| Pillar | Weight | What It Checks |
| :--- | ---: | :--- |
| **Onboarding & Docs** | 25 | `README.md` (size/completeness), `LICENSE`, runnable scripts/manifests, `.env.example`, `CONTRIBUTING.md` / `AGENTS.md` / `CHANGELOG.md` |
| **Testing & CI** | 25 | Automated test files & `test` script, `.github/workflows/*.yml` or `.gitlab-ci.yml` |
| **Code Quality** | 20 | TypeScript `strict: true` or linter/formatter config (ESLint, Biome, Prettier, Pint, PHPStan, Ruff), committed lockfile, modular source files (`<= 800` LOC) |
| **Security Hygiene** | 15 | `.gitignore` present, `.env` not unignored, no private keys (`*.pem`, `id_rsa`, `id_ed25519`, `*.p12`) in tree, `SECURITY.md` |
| **Git & Maintenance** | 15 | Active git history, recent commits (`<= 90` days) or tagged release, clean working tree *(normalized automatically if `--no-git` or non-git folder)* |

Grades: `A+` (95+), `A` (85–94), `B` (75–84), `C` (60–74), `D` (45–59), `F` (< 45).

---

## Programmatic TypeScript / Node.js API

```ts
import {
  scanRepository,
  formatMarkdown,
  formatBadge,
} from '@mohmad-dev/codepassport';

const report = scanRepository('./my-project');

console.log(report.score.total, report.score.grade);
console.log(report.stack.frameworks);

const markdown = formatMarkdown(report);
const svgBadge = formatBadge(report);
```

---

## GitHub Actions Usage

```yaml
name: CodePassport Gate
on: [push, pull_request]

jobs:
  passport:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0
      - uses: mohmad-dev/codepassport@v1
        with:
          min-score: '80'
```

---

## License

MIT © [mohmad-dev](https://github.com/mohmad-dev)
