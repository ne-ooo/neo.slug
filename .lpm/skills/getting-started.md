---
name: getting-started
description: How to use neo.slug for ASCII URL path segments, Latin-script transliteration, preset options, and available unique-slug candidates
version: "1.0.0"
globs:
  - "**/*.ts"
  - "**/*.tsx"
  - "**/*.js"
  - "**/*.jsx"
---

# Getting Started with @lpm.dev/neo.slug

## Overview

neo.slug is a zero-dependency URL slug library. It supports Latin-script text, selected symbols, camelCase, ESM, CJS, and TypeScript.

## Quick Start

```typescript
import { slug } from '@lpm.dev/neo.slug'

slug('Hello World')          // 'hello-world'
slug('Café München')         // 'cafe-munchen'
slug('I ♥ JavaScript')       // 'i-love-javascript'
slug('fooBarBaz')            // 'foo-bar-baz'
slug('ES6, ES7, ES8')        // 'es-6-es-7-es-8'
```

## Options

```typescript
interface SlugOptions {
  separator?: string              // Empty, '-', '.', '_', or '~' (default: '-')
  lowercase?: boolean             // Lowercase output (default: true)
  strict?: boolean                // Only a-zA-Z0-9 (default: false)
  trim?: boolean                  // Trim leading/trailing separators (default: true)
  locale?: string                 // Locale for case conversion
  preserve?: string[]             // Characters to keep: '-', '.', '_', or '~'
  remove?: RegExp                 // Matches become word boundaries
  replacements?: Record<string, string>  // Atomic, literal replacements
  custom?: (input: string) => string     // Custom transliteration function
}
```

### Separator

```typescript
slug('Hello World', { separator: '_' })   // 'hello_world'
slug('Hello World', { separator: '.' })   // 'hello.world'
slug('Hello World', { separator: '' })    // 'helloworld'
```

### Lowercase

```typescript
// Enabled by default
slug('Hello World')                          // 'hello-world'
slug('Hello World', { lowercase: false })    // 'Hello-World'

// Locale-aware case conversion
slug('İstanbul', { locale: 'tr' })           // 'istanbul' (Turkish)
```

### Strict Mode

```typescript
// Default (non-strict): symbols get transliterated
slug('Hello@World')            // 'hello-at-world'
slug('Price: $99')             // 'price-dollar-99'

// Strict: only keeps a-zA-Z0-9
slug('hello@world', { strict: true })        // 'helloworld'
slug('Price: $99', { strict: true })         // 'price-99'
```

### Preserve Characters

```typescript
// Keep dots (e.g., file names)
slug('index.html', { preserve: ['.'] })      // 'index.html'

// Keep underscores
slug('my_variable', { preserve: ['_'] })     // 'my_variable'
```

### Remove Pattern

```typescript
// Remove specific characters before processing
slug('hello*world+foo', { remove: /[*+]/g })  // 'hello-world-foo'
```

### Custom Replacements

```typescript
// Override default symbol mappings
slug('Foo & Bar', { replacements: { '&': 'n' } })  // 'foo-n-bar'
// Default would be: 'foo-and-bar'

slug('Hello @ World', { replacements: { '@': '' } })  // 'hello-world'
```

### Custom Transliteration

```typescript
// Custom function for domain-specific handling
slug('Hello 世界', {
  custom: (str) => str.replace(/世界/g, 'world')
})
// 'hello-world'
```

### Trim

```typescript
// Default: trim separators
slug('  hello  ')                           // 'hello'

// Preserve leading/trailing separators
slug('--hello--', { trim: false })          // '--hello--'
```

## createSlugger — Factory with Presets

```typescript
import { createSlugger } from '@lpm.dev/neo.slug'

// Create a slugger with consistent options
const blogSlugger = createSlugger({ strict: true })
blogSlugger('Hello World!')       // 'hello-world'
blogSlugger('Café Résumé')        // 'cafe-resume'

// Override per call
blogSlugger('My Post', { separator: '_' })  // 'my_post'

// Different sluggers for different contexts
const fileSlugger = createSlugger({ preserve: ['.'], lowercase: false })
fileSlugger('My File.pdf')        // 'My-File.pdf'
```

## uniqueSlug — Available Slug Candidates

```typescript
import { uniqueSlug, uniqueSlugSync } from '@lpm.dev/neo.slug'

// With a Set of reserved slugs
const reserved = new Set(['hello-world', 'hello-world-2'])
await uniqueSlug('Hello World', reserved)     // 'hello-world-3'
reserved.has('hello-world-3')                 // true

// With async database checker
const signal = AbortSignal.timeout(2_000)
await uniqueSlug('My Post', async (slug, signal) => {
  const exists = await db.posts.findOne({ slug, signal })
  return !!exists
}, {
  maxAttempts: 25,
  signal,
})
// 'my-post' or 'my-post-2'

// Synchronous version (Set only)
uniqueSlugSync('Hello World', reserved)       // 'hello-world-4'
```

Counter format: `base-slug`, `base-slug-2`, `base-slug-3`, ... (uses configured separator).

A Set checker reserves the returned candidate without an `await` gap.

A function checker does not reserve the candidate. Use a database unique constraint and retry after a constraint conflict.

The default limit is 100 checks. `maxAttempts` accepts an integer from 1 through 1,000.

The `signal` option cancels candidate checks. The checker must use the same signal for its database request.

The function throws if the input produces an empty slug.

## transliterate — Unicode to ASCII

```typescript
import { transliterate } from '@lpm.dev/neo.slug'

transliterate('café')           // 'cafe'
transliterate('München')        // 'Munchen'
transliterate('Straße')         // 'Strasse'
transliterate('I ♥ Dogs')       // 'I love Dogs'
transliterate('€100')           // 'euro100'
```

The function uses NFD normalization and 88 mappings. The mappings cover selected Latin-script characters, symbols, currencies, and emoji.

Greek, Cyrillic, Arabic, and CJK scripts need a custom transliteration function. Without one, these scripts can produce an empty slug.

## separateWords — Smart Word Splitting

```typescript
import { separateWords } from '@lpm.dev/neo.slug'

separateWords('helloWorld')     // ['hello', 'World']
separateWords('FOOBar')         // ['FOO', 'Bar']
separateWords('ES6')            // ['ES', '6']
separateWords('foo-bar')        // ['foo', 'bar']
separateWords('hello.world', ['.'])  // ['hello.world'] (dot preserved)
```

Handles camelCase, PascalCase, consecutive caps (FOOBar), and number-letter boundaries.

## Built-In Character Mappings

| Category | Examples |
|----------|---------|
| **Symbols** | & → and, @ → at, # → hash, + → plus, % → percent |
| **Currency** | $ → dollar, € → euro, £ → pound, ¥ → yen |
| **Legal** | © → c, ® → r, ™ → tm |
| **Emoji** | ♥/❤ → love, 🦄 → unicorn, ⭐/★ → star, 🎉 → party |
| **German** | ß → ss (umlauts via NFD) |
| **Nordic** | å → aa, ø → o, æ → ae |
| **Polish** | ł → l, ą → a, ć → c, ę → e, ń → n |
| **Turkish** | ı → i, İ → I, ğ → g, ş → s |
| **Vietnamese** | đ → d, Đ → D |

## Subpath Imports

```typescript
// Core only
import { slug } from '@lpm.dev/neo.slug/slug'

// Advanced features (createSlugger, uniqueSlug)
import { createSlugger, uniqueSlug } from '@lpm.dev/neo.slug/advanced'

// Everything
import { slug, createSlugger, uniqueSlug, transliterate, separateWords, sanitize } from '@lpm.dev/neo.slug'
```

## TypeScript Types

```typescript
import type { SlugOptions, Slugger, TransliterateOptions, SanitizeOptions } from '@lpm.dev/neo.slug'
```

## Real-World Examples

```typescript
// Blog posts
slug('10 Ways to Improve Your JavaScript Skills')
// '10-ways-to-improve-your-javascript-skills'

// Product names
slug('MacBook Pro 14" (2024)')
// 'macbook-pro-14-2024'

// International names
slug('José García')           // 'jose-garcia'
slug('Søren Kierkegaard')     // 'soren-kierkegaard'

// User profiles with uniqueness
const users = new Set<string>()
await uniqueSlug('John Smith', users) // 'john-smith'
await uniqueSlug('John Smith', users) // 'john-smith-2'
```
