# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/).

## [0.1.0] - 2026-03-09

### Added

- **`slug(text, options?)`** — Generate URL-friendly slugs with Unicode transliteration
- **`slugUnique(text, options?)`** — Generate unique slugs with a counter suffix
- **`slugify(text, options?)`** — Alias for `slug()` for drop-in compatibility
- **Unicode transliteration** — German, Nordic, Polish, Czech, Turkish, and more
- **Options** — `separator`, `lowercase`, `trim`, `locale`, `customReplacements`, `decamelize`
- **`./slug`** sub-path — Core slug function only
- **`./advanced`** sub-path — Advanced features: counter, batch processing
- 100-400x faster than `@sindresorhus/slugify`
- Zero runtime dependencies
- ESM + CJS dual output with TypeScript declaration files
- Tree-shakeable (`sideEffects: false`)
- ~2.3 KB gzipped
