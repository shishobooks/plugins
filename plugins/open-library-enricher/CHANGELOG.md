# Changelog — Open Library Enricher

All notable changes to this plugin will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.5.3] - 2026-12-24

### Features
- Enrich AZW3, KePub, and MOBI ebooks with Goodreads and Open Library (#65)


## [0.5.2] - 2026-12-14

### Features
- Enrich MP3 audiobooks with Audible, Goodreads, and Open Library (#64)


## [0.5.1] - 2026-11-27

### Bug Fixes
- Survive failed requests and match author names across accents and initials (#63)


## [0.5.0] - 2026-06-07

### Features
- Support exact Audible and Open Library lookups via query identifiers (#49)


## [0.4.1] - 2026-04-21

### Bug Fixes
- Stop dropping subtitle variants from enricher search results (#25)


## [0.4.0] - 2026-04-21

### Other
- Bump Shisho to 0.0.32, polish metadata, rework logos (#24)


## [0.3.1] - 2026-04-12

### Bug Fixes
- Capture last commit in release changelog generation (#15)


## [0.3.0] - 2026-04-05

_No plugin code changes in this release._

## [0.2.0] - 2026-04-05

### Bug Fixes
- Handle missing Unreleased header in plugin changelogs during release (#10)

## [0.1.0] - 2026-04-05

### Features
- Add minShishoVersion to release process and enrich plugin metadata (#5)
- Open Library metadata enricher plugin (#1)
- Add per-plugin release process
- Add plugin repository foundation

### Bug Fixes
- Address code review findings for enricher plugin (#2)

### Other
- Migrate from Yarn to pnpm workspaces (#7)

