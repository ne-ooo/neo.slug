# Changelog

This file records notable changes to the package.

The format follows [Keep a Changelog](https://keepachangelog.com/).

## [Unreleased]

### Fixed

- Preserved leading and trailing separators exactly once when `trim` is false,
  including separator-only input, backslashes, and tildes.
- Restored only literal input edges when `trim` is false so synthetic symbol
  boundaries cannot create leading or trailing separators.
- Kept explicitly preserved edge characters literal when trimming is disabled.
- Deduplicated preserved characters before processing to keep edge restoration
  linear even when options contain many duplicate entries.
- Kept synthetic word boundaries separate from explicitly preserved hyphens.
- Applied custom transliterators to unmodified symbols and honored atomic,
  multi-character replacements before built-in symbol handling.
- Reapplied number boundaries exposed by final character filtering.
- Avoided doubled separators before unique-slug numeric suffixes.
- Accepted Set-based uniqueness checkers created in another JavaScript realm.
- Removed the unused `locale` field from transliteration-only options.

### Security

- Removed quadratic regular-expression backtracking from acronym splitting on
  long all-uppercase input and from trailing-separator edge matching when
  `trim` is false.
- Escaped preserved hyphens inside sanitizer character classes so option
  combinations cannot retain unsafe punctuation or path separators.
- Hardened omitted default options across `slug()`, `transliterate()`,
  `sanitize()`, `uniqueSlug()`, and `uniqueSlugSync()` to ignore inherited
  `Object.prototype` properties.

### Performance

- Added a single-pass byte-buffer fast path (with bounded lookahead on first
  camelCase boundary) in `slug()` covering ASCII, Latin-1, Latin Extended-A,
  Romanian letters, common typographic punctuation, semantic symbols, and astral
  emoji/surrogates with zero regular expressions and zero intermediate arrays
  (trades ~3.0–4.2 KB unminified gzip size for substantial throughput gains; see
  `BENCHMARKS.md`).
- Replaced the 88-branch built-in replacement regex in `transliterate()` with
  direct table lookups, a fast pure-ASCII skip for longer strings, deferred NFD
  normalization for unmapped code units `>= 0x0180`, and a linear combining-mark
  scanner that avoids `RegExp.input` retention.
- Replaced regex pipelines in `separateWords()`, `separateNumberBoundaries()`,
  and safe-mask `sanitize()` with linear character-code scanners.
- Eliminated per-call `preserve` array allocations, option-validation object
  allocations, and empty-options cloning in `uniqueSlug()` / `uniqueSlugSync()`.
- Cached compiled replacement patterns for immutable maps and prepared preset
  replacement maps once in `createSlugger`.
- Snapshotted all `createSlugger` presets consistently at factory creation.
- Avoided Promise microtask suspension for synchronous uniqueness checkers.
- Removed the second array allocation from word splitting.
- Skipped the post-sanitization number pass when filtering changed no text.
- Skipped number-boundary replacements unless an adjacent letter and digit exist.

## [1.1.0] - 2026-08-11

### Fixed

- Made strict mode remove built-in semantic symbols.
- Applied `remove` patterns before transliteration and word separation.
- Added support for an empty separator.
- Rejected separators and preserved characters that are unsafe in URL path segments.
- Prevented locale lowercase conversion from returning unsupported Unicode characters.
- Made Unicode sanitization process complete code points.
- Prevented slug output from returning `.` or `..` path traversal tokens.
- Made custom replacements atomic and literal.
- Prevented mutation of the built-in replacement map.
- Made unique-slug functions reject empty or unsupported input.
- Made Set-backed candidate generation reserve each returned value atomically.
- Added bounded `maxAttempts` and `AbortSignal` support to candidate checks.

### Security

- Added final URL-safe character filtering after locale conversion.
- Rejected path separators, control characters, and non-ASCII preserve values.
- Reduced the default candidate-check limit from 1,000 to 100.

### Performance

- Skipped replacement and normalization passes for ordinary ASCII input.
- Reused compiled sanitizer and word-separator patterns for safe options.
- Skipped number-boundary patterns for input without digits.
- Reused shared objects for default options and separator preserve lists.
- Collapsed repeated separators with one compiled pattern pass.
- Avoided preset-option copies when a `createSlugger()` call has no overrides.

## [1.0.0] - 2026-08-09

### Added

- Added `slug()` for ASCII URL path segments.
- Added Latin-script transliteration with 88 character and symbol mappings.
- Added `createSlugger()` for reusable options.
- Added `uniqueSlug()` and `uniqueSlugSync()` for available slug candidates.
- Added ESM, CJS, TypeScript declarations, and subpath exports.
