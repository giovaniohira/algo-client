# Changelog

All notable changes to this project are documented here.
Format based on [Keep a Changelog](https://keepachangelog.com/).

## [Unreleased]

## [0.3.0] - 2026-12-18

### Added
- Study screen with LeetCode study plans (LeetCode 75, Top Interview 150…): per-topic progress synced from LeetCode and a "continue" shortcut
- Study plans show problems solved before (re)joining the plan in light gray, apart from solved in the current run; progress and "continue" count only the current run
- Prev/next follows the study plan or list a problem was opened from (shown as a chip in the editor toolbar)
- Daily challenge and current study plan cards on Home
- My lists: browse your LeetCode favorite lists and add/remove the current problem with the ☆ button
- Problem page: official Editorial tab (with playground code), Notes tab synced to LeetCode notes, similar questions
- Runtime/memory percentiles ("beats X%") on accepted submissions

### Changed
- Terminal-style redesign: Home, Study, Profile, Login, the code workspace and the side navigation use a monospace, card-free look (prompt headers, `# section` labels, ASCII progress bars)
- Home shortcuts: `/` search, `b` browse, `r` random, `s` study, `p` profile
- Run executes every test case at once and shows per-case results (input / output / expected / stdout)
- Editor toolbar wraps on narrow panes instead of clipping Run/Submit
- Output panel header shows draft state and cursor position (`draft saved · Ln 8, Col 32`)
- Profile badges show a placeholder while their icons load

### Fixed
- Python editor failing to load after Monaco languages became lazy
- Study plan checks now match leetcode.com: green only for problems solved in the current plan run
- Renderer type imports pointed at a wrong path, so the UI was not type-checked
- Run showed a phantom extra case; expected answers are fetched when the run check leaves them out

## [0.2.0] - 2026-07-10

### Added
- Home dashboard with greeting, progress ring, and quick search
- Continue solving hero card with draft resume
- Recent submissions list and performance panel with difficulty bars
- Submission activity heatmap from LeetCode API (`submissionCalendar`)
- Profile screen with solve stats, donut chart, and LeetCode badges
- Sidebar navigation (Home / Problems / Profile)
- Per-difficulty solve counts from LeetCode profile API
- App logo across UI, README, and Electron icon
- Open source governance files (CONTRIBUTING, SECURITY, CODE_OF_CONDUCT)
- Code signing support in release pipeline (optional, via GitHub secrets)

### Changed
- Premium dark design system (tokens, cards, hover polish, 76px sidebar)
- Multi-view app shell with dedicated home and profile screens

## [0.1.0] - 2026-07-09

### Added
- Electron desktop client with Monaco editor
- LeetCode sign-in via embedded browser
- Local problem catalog with auto-sync
- Run / Submit with structured output panel
- Per-problem draft persistence
- Prev/next problem navigation
- GitHub Actions CI and Windows release pipeline

[Unreleased]: https://github.com/giovaniohira/algo-client/compare/v0.3.0...HEAD
[0.3.0]: https://github.com/giovaniohira/algo-client/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/giovaniohira/algo-client/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/giovaniohira/algo-client/releases/tag/v0.1.0
