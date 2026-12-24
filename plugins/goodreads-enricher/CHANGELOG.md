# Changelog — Goodreads Enricher

All notable changes to this plugin will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.7.5] - 2026-12-24

### Features
- Enrich AZW3, KePub, and MOBI ebooks with Goodreads and Open Library (#65)


## [0.7.4] - 2026-12-14

### Features
- Enrich MP3 audiobooks with Audible, Goodreads, and Open Library (#64)


## [0.7.3] - 2026-11-27

### Bug Fixes
- Survive failed requests and match author names across accents and initials (#63)
- Stop study guides from crowding out Goodreads title searches (#62)


## [0.7.2] - 2026-07-31

### Bug Fixes
- Prevent truncated Goodreads descriptions (#59)


## [0.7.1] - 2026-05-12

### Bug Fixes
- Normalize whitespace in Goodreads metadata (#42)


## [0.7.0] - 2026-05-02

### Features
- Add configurable subtitle splitting for Goodreads enricher (#31)


## [0.6.2] - 2026-04-27

_No plugin code changes in this release._


## [0.6.1] - 2026-04-26

### Bug Fixes
- Preserve paragraph breaks in Goodreads descriptions (#28)


## [0.6.0] - 2026-04-23

### Features
- Support exact Goodreads lookups via query URLs, IDs, ISBNs, and ASINs (#27)


## [0.5.1] - 2026-04-21

### Bug Fixes
- Stop dropping subtitle variants from enricher search results (#25)


## [0.5.0] - 2026-04-21

### Other
- Bump Shisho to 0.0.32, polish metadata, rework logos (#24)


## [0.4.0] - 2026-04-14

### Bug Fixes
- Use bookTitleBare in goodreads autocomplete fallback (#23)


## [0.3.3] - 2026-04-12

### Other
- Use shared stripHTML in goodreads-enricher (#18)


## [0.3.2] - 2026-04-12

### Bug Fixes
- Capture last commit in release changelog generation (#15)


## [0.3.1] - 2026-04-07

### Bug Fixes
- Add retry logic for Goodreads HTTP 503 errors (#14)

## [0.3.0] - 2026-04-05

_No plugin code changes in this release._

## [0.2.0] - 2026-04-05

### Bug Fixes
- Handle missing Unreleased header in plugin changelogs during release (#10)

## [0.1.0] - 2026-04-05

### Features
- Goodreads metadata enricher plugin (#4)
- Add minShishoVersion to release process and enrich plugin metadata (#5)

### Other
- Migrate from Yarn to pnpm workspaces (#7)
