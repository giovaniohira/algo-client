<div align="center">

<img src="assets/logo-readme.svg" alt="Algo Client" width="420">

**A fast, keyboard-friendly LeetCode client for the desktop.**

[![CI](https://github.com/giovaniohira/algo-client/actions/workflows/ci.yml/badge.svg)](https://github.com/giovaniohira/algo-client/actions/workflows/ci.yml)
[![Release](https://github.com/giovaniohira/algo-client/actions/workflows/release.yml/badge.svg)](https://github.com/giovaniohira/algo-client/actions/workflows/release.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Electron](https://img.shields.io/badge/Electron-35-47848F?logo=electron&logoColor=white)](https://www.electronjs.org/)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev/)

[Download latest release](https://github.com/giovaniohira/algo-client/releases/latest) · [Report a bug](https://github.com/giovaniohira/algo-client/issues/new?template=bug_report.yml) · [Request a feature](https://github.com/giovaniohira/algo-client/issues/new?template=feature_request.yml)

<img src="docs/images/home.png" width="100%" alt="Algo Client home: next problems, stats, activity and recent solutions">

</div>

---

> **Unofficial project.** Algo Client is not affiliated with or endorsed by LeetCode. Use it at your own risk and respect LeetCode's terms of service.

## Why Algo Client?

A separate window is a calmer place to practice. Drafts survive a restart, the output panel shows every test case, and the problem list lives on your machine, so searching stays fast on a slow connection.

| | Web | Algo Client |
|---|:---:|:---:|
| Monaco editor | ✓ | ✓ |
| Run / Submit | ✓ | ✓ |
| Local problem index | — | ✓ |
| Per-problem draft persistence | — | ✓ |
| Structured output panel | partial | ✓ |
| Custom test input | ✓ | ✓ |
| Native window + zoom | — | ✓ |

## Features

- **Browse** 4,000+ problems with filters, tags and difficulty, from a local catalog that updates itself
- **Solve** in Monaco with Python, JavaScript, TypeScript, Java, C++, Go or Rust
- **Run and submit** to LeetCode's judge, with input, output and expected result per case, and the "beats X%" numbers
- **Study plans** such as LeetCode 75 and Top Interview 150, with progress per topic and a shortcut to the next problem
- **Home** with the daily challenge, your streak, activity and the draft you left open
- **Lists, notes and editorials** synced with your LeetCode account
- **Drafts** saved for each problem and language
- **Sign-in** on LeetCode's own page. The session is encrypted by the operating system when it can be

<table>
<tr>
<td width="50%"><img src="docs/images/workspace.png" alt="Problem, editor and an accepted submission"></td>
<td width="50%"><img src="docs/images/study.png" alt="Study plan with progress per topic"></td>
</tr>
<tr>
<td align="center"><sub>Solve and submit</sub></td>
<td align="center"><sub>Follow a study plan</sub></td>
</tr>
</table>

<sub>Screenshots use a sample account.</sub>

### Shortcuts

| Key | On the home screen |
|---|---|
| `/` | Search |
| `b` | Browse problems |
| `r` | Random problem |
| `s` | Study plans |
| `p` | Profile |

In the workspace, with focus outside the editor, `Ctrl+'` runs and `Ctrl+Enter` submits.

## Download

Pre-built Windows installers are published on every tagged release:

👉 **[Latest release → Windows `.exe`](https://github.com/giovaniohira/algo-client/releases/latest)**

The latest installer is 0.2.0. Study plans, lists, notes, editorials and the terminal look in the screenshots are part of 0.3.0, which for now you can [run from source](#development).

| Platform | Status |
|----------|--------|
| Windows (NSIS installer) | ✅ Automated via GitHub Actions |
| macOS (`.dmg`) | 🚧 Build locally with `npm run dist` |
| Linux (AppImage) | 🚧 Build locally with `npm run dist` |

### Windows SmartScreen warning?

On first install, Windows may show **"Windows protected your PC"** with *Unknown publisher*. This is expected for unsigned executables — Windows has no way to verify who built it.

**As a user:** click **Run anyway** (or *More info* → *Run anyway*).

**As a maintainer:** the only way to remove this warning is [Authenticode code signing](CONTRIBUTING.md#windows-code-signing-removes-smartscreen-warning). Once a certificate is configured in GitHub Secrets, releases are signed automatically.

## Development

### Prerequisites

- Node.js 20+
- npm 10+

### Setup

```bash
git clone https://github.com/giovaniohira/algo-client.git
cd algo-client
npm install
npm run sync-problems   # fetch problem metadata (~2 min)
npm run dev
```

### Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start Electron in development mode |
| `npm run build` | Production build (main + preload + renderer) |
| `npm run dist:win` | Build Windows installer |
| `npm run sync-problems` | Sync local problem catalog from LeetCode |
| `npm run check` | Adapter self-check against live API |
| `npm run export-logos` | Regenerate PNG icons from SVG sources |
| `npm run preview` | Preview production build |

### Project layout

```
src/
├── main/          # Electron main process (auth, IPC, platform adapter)
├── preload/       # Context bridge API
└── renderer/      # React UI + Monaco
scripts/           # Catalog sync & health checks
data/problems/     # Local catalog (gitignored, generated)
```

## Releases

Pushing a version tag triggers the release pipeline:

```bash
git tag v0.1.0
git push origin v0.1.0
```

GitHub Actions builds the Windows installer and attaches it to the release automatically.

## Roadmap

See [ROADMAP.md](ROADMAP.md) for planned improvements and known gaps.

## Contributing

We welcome contributions! Please read:

- [CONTRIBUTING.md](CONTRIBUTING.md) — setup, PR workflow, code style
- [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) — community guidelines
- [SECURITY.md](SECURITY.md) — reporting vulnerabilities privately
- [CHANGELOG.md](CHANGELOG.md) — version history

Bug reports and feature requests: [open an issue](https://github.com/giovaniohira/algo-client/issues).

## Tech stack

- [Electron](https://www.electronjs.org/) + [electron-vite](https://electron-vite.org/)
- [React 19](https://react.dev/)
- [Monaco Editor](https://microsoft.github.io/monaco-editor/)
- [leetcode-query](https://www.npmjs.com/package/leetcode-query) for API access

## License

[MIT](LICENSE) © Giovani Ohira
