---
name: migrate-from-slugify
description: Migration guide from slugify and @sindresorhus/slugify to neo.slug, with option mappings, Latin-script limits, safe separators, and unique-slug candidates
version: "1.0.0"
globs:
  - "**/*.ts"
  - "**/*.tsx"
  - "**/*.js"
  - "**/*.jsx"
---

# Migrating from slugify / @sindresorhus/slugify to @lpm.dev/neo.slug

## Why Migrate

| | slugify | @sindresorhus/slugify | neo.slug |
|---|---------|----------------------|----------|
| **Performance** | Fast | Input-dependent | See `BENCHMARKS.md` |
| **Bundle** | Package-dependent | Package-dependent | Subpath imports available |
| **Unique slugs** | No (needs plugin) | No | Built-in |
| **camelCase split** | No | Yes | Yes (smarter) |
| **Tree-shaking** | No | Partial | Full |
| **TypeScript** | `@types/slugify` | Built-in | Built-in |
| **ESM** | Partial | ESM only | ESM + CJS |
| **Dependencies** | Zero | Several | Zero |

## Migrating from slugify

### Basic Usage

```typescript
// Before — slugify
import slugify from 'slugify'

slugify('Hello World')              // 'Hello-World' (no lowercase by default!)
slugify('Hello World', { lower: true })  // 'hello-world'

// After — neo.slug (lowercase by default)
import { slug } from '@lpm.dev/neo.slug'

slug('Hello World')                 // 'hello-world'
slug('Hello World', { lowercase: false })  // 'Hello-World'
```

**Key difference:** neo.slug lowercases by default. slugify preserves case by default.

### Options Mapping

```typescript
// slugify options → neo.slug options
slugify(str, {
  replacement: '-',      // → separator: '-'
  lower: true,           // → lowercase: true (default in neo.slug)
  strict: true,          // → strict: true
  trim: true,            // → trim: true
  remove: /[*+~]/g,      // → remove: /[*+~]/g (same)
  locale: 'de',          // → locale: 'de'
})

// Equivalent in neo.slug:
slug(str, {
  separator: '-',
  lowercase: true,
  strict: true,
  trim: true,
  remove: /[*+~]/g,
  locale: 'de',
})
```

### Character Map (slugify.extend)

```typescript
// Before — slugify (global mutation)
slugify.extend({ '♥': 'love', '☢': 'radioactive' })
slugify('I ♥ You')  // 'I-love-You'

// After — neo.slug (per-call, no global state)
slug('I ♥ You', {
  replacements: { '♥': 'love', '☢': 'radioactive' }
})
// 'i-love-you'

// Or use createSlugger for consistent options
const mySlugger = createSlugger({
  replacements: { '♥': 'love', '☢': 'radioactive' }
})
mySlugger('I ♥ You')  // 'i-love-you'
```

**Key difference:** slugify uses global `extend()` that mutates shared state. neo.slug uses per-call `replacements` or `createSlugger()` — no global mutation, no side effects.

### Built-In vs Manual Mappings

neo.slug includes 88 mappings for selected Latin-script characters, symbols, currencies, and emoji:

```typescript
// slugify — needs manual extension for symbols
slugify.extend({ '&': 'and', '@': 'at', '#': 'hash' })
slugify('Foo & Bar')  // 'Foo-and-Bar'

// neo.slug — built-in (non-strict mode)
slug('Foo & Bar')     // 'foo-and-bar'
slug('Price: $99')    // 'price-dollar-99'
slug('I ♥ Code')      // 'i-love-code'
```

## Migrating from @sindresorhus/slugify

### Basic Usage

```typescript
// Before — @sindresorhus/slugify
import slugify from '@sindresorhus/slugify'

slugify('Hello World')              // 'hello-world'
slugify('I ♥ Dogs')                 // 'i-love-dogs'
slugify('fooBarBaz')                // 'foo-bar-baz'

// After — neo.slug (same results for these supported inputs)
import { slug } from '@lpm.dev/neo.slug'

slug('Hello World')                 // 'hello-world'
slug('I ♥ Dogs')                    // 'i-love-dogs'
slug('fooBarBaz')                   // 'foo-bar-baz'
```

### Options Mapping

```typescript
// @sindresorhus/slugify options → neo.slug options
slugify(str, {
  separator: '-',             // → separator: '-' (same)
  lowercase: true,            // → lowercase: true (same)
  decamelize: true,           // → automatic (always on when no separators)
  preserveLeadingUnderscore: false,  // → preserve: ['_'] + trim: false
  preserveTrailingDash: false,       // → trim: false
  customReplacements: [['♥', 'heart']],  // → replacements: { '♥': 'heart' }
})

// Equivalent in neo.slug:
slug(str, {
  separator: '-',
  lowercase: true,
  replacements: { '♥': 'heart' },
})
```

### Custom Replacements Format

```typescript
// Before — array of tuples
slugify('Foo & Bar', {
  customReplacements: [
    ['&', 'and'],
    ['♥', 'heart'],
  ]
})

// After — object (simpler)
slug('Foo & Bar', {
  replacements: {
    '&': 'and',
    '♥': 'heart',
  }
})
```

### Decamelize (camelCase Splitting)

```typescript
// @sindresorhus/slugify — optional via decamelize option
slugify('fooBarBaz', { decamelize: true })   // 'foo-bar-baz'
slugify('fooBarBaz', { decamelize: false })  // 'foobarbaz'

// neo.slug — automatic when no existing separators
slug('fooBarBaz')           // 'foo-bar-baz' (auto-detected)
slug('foo-barBaz')          // 'foo-barbaz' (existing separator → no camelCase split)

// neo.slug also handles consecutive caps and number boundaries:
slug('FOOBar')              // 'foo-bar'
slug('ES6Feature')          // 'es-6-feature'
```

### Available Slug Candidates

```typescript
// @sindresorhus/slugify — no built-in solution, needs external package

// neo.slug — built-in uniqueSlug
import { uniqueSlug, uniqueSlugSync } from '@lpm.dev/neo.slug'

// With Set (sync or async). The function reserves its result.
const reserved = new Set(['hello-world'])
uniqueSlugSync('Hello World', reserved)  // 'hello-world-2'
reserved.has('hello-world-2')            // true

// With async database checker
await uniqueSlug('My Post', async (slug, signal) => {
  return await db.posts.exists({ slug, signal })
}, {
  maxAttempts: 25,
  signal: AbortSignal.timeout(2_000),
})
```

A function checker does not reserve its result. Use a unique database constraint and retry a conflicting insert.

## New Features in neo.slug

### createSlugger — Reusable Configuration

```typescript
import { createSlugger } from '@lpm.dev/neo.slug'

// No equivalent in slugify or @sindresorhus/slugify
const blogSlugger = createSlugger({ strict: true })
const fileSlugger = createSlugger({ preserve: ['.'], lowercase: false })

blogSlugger('Hello World!')    // 'hello-world'
fileSlugger('My File.pdf')     // 'My-File.pdf'
```

### Built-in Candidate Checks

```typescript
// Replaces slugify-unique, unique-slug, or custom logic
await uniqueSlug('Post Title', existingSlugs)
// 'post-title', 'post-title-2', 'post-title-3', ...
```

### Preserve Characters

```typescript
// Keep specific characters that would normally be removed
slug('v2.0.0', { preserve: ['.'] })   // 'v-2.0.0'
slug('file_name', { preserve: ['_'] })  // 'file_name'
```

### Custom Transliteration Function

```typescript
// Handle CJK or domain-specific characters
slug('Hello 世界', {
  custom: (str) => str.replace(/世界/g, 'world')
})
// 'hello-world'
```

## Performance Comparison

| Scenario | neo.slug | slugify | @sindresorhus/slugify |
|----------|----------|---------|----------------------|
| Simple | 228K ops/s | 1.2M ops/s | 1.6K ops/s |
| Unicode | 213K ops/s | 1M ops/s | 2.3K ops/s |
| camelCase | 205K ops/s | 1M ops/s | 2.2K ops/s |
| Complex | 172K ops/s | 367K ops/s | 1.8K ops/s |

Run the included benchmark on the target runtime. The libraries do not produce equal results for all scripts and options.

## Migration Checklist

### From slugify
- [ ] Replace `import slugify from 'slugify'` with `import { slug } from '@lpm.dev/neo.slug'`
- [ ] Rename option: `replacement` → `separator`
- [ ] Rename option: `lower` → `lowercase` (now defaults to `true`)
- [ ] Replace `slugify.extend({...})` with `replacements: {...}` or `createSlugger()`
- [ ] Remove `@types/slugify` (types built-in)
- [ ] Remove `slugify` from dependencies
- [ ] Test case behavior: neo.slug lowercases by default
- [ ] Replace unsafe separators with an empty string, `-`, `.`, `_`, or `~`

### From @sindresorhus/slugify
- [ ] Replace `import slugify from '@sindresorhus/slugify'` with `import { slug } from '@lpm.dev/neo.slug'`
- [ ] Replace `customReplacements: [['a','b']]` with `replacements: { a: 'b' }`
- [ ] Remove `decamelize` option (automatic in neo.slug)
- [ ] Replace `preserveLeadingUnderscore` with `preserve: ['_']` + `trim: false`
- [ ] Use `uniqueSlug()` with a database unique constraint and conflict retry
- [ ] Remove `@sindresorhus/slugify` from dependencies
- [ ] Add custom transliteration for Greek, Cyrillic, Arabic, or CJK input
