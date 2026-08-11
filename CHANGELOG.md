# Changelog

This file records notable changes to the package.

The format follows [Keep a Changelog](https://keepachangelog.com/).

## [Unreleased]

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
