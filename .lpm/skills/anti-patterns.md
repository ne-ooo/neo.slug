---
name: anti-patterns
description: Common neo.slug mistakes with strict mode, safe separators, supported scripts, candidate reservation, bounded checks, cancellation, locale casing, and custom transliteration
version: "1.1.0"
globs:
  - "**/*.ts"
  - "**/*.tsx"
  - "**/*.js"
  - "**/*.jsx"
---

# Anti-Patterns for @lpm.dev/neo.slug

### [CRITICAL] Strict mode removes symbols — it does NOT transliterate them

Wrong:

```typescript
// AI expects strict mode to convert symbols to words
slug('I ♥ JavaScript', { strict: true })
// Expected: 'i-love-javascript'
// Actual: 'i-javascript' — ♥ is removed!

slug('Price: $99', { strict: true })
// Expected: 'price-dollar-99'
// Actual: 'price-99' — $ is removed!
```

Correct:

```typescript
// Non-strict (default): symbols are transliterated to words
slug('I ♥ JavaScript')                    // 'i-love-javascript'
slug('Price: $99')                        // 'price-dollar-99'
slug('Hello@World')                       // 'hello-at-world'

// Strict: only keeps a-zA-Z0-9 — ALL symbols removed
slug('I ♥ JavaScript', { strict: true })  // 'i-javascript'
slug('Price: $99', { strict: true })      // 'price-99'

// If you want strict + specific symbol handling, use replacements:
slug('I ♥ JavaScript', {
  strict: true,
  replacements: { '♥': 'love' }
})
// 'i-love-javascript'
```

Strict mode removes built-in semantic symbols. An explicit replacement keeps its selected symbol behavior.

Source: `src/core/slug.ts`

### [HIGH] camelCase splitting only works when NO existing separators are present

Wrong:

```typescript
// AI expects camelCase splitting in hyphenated strings
slug('foo-barBaz')
// Expected: 'foo-bar-baz'
// Actual: 'foo-barbaz' — camelCase not split because hyphens exist!

slug('hello_worldFoo')
// Expected: 'hello-world-foo'
// Actual: 'hello-worldfoo'
```

Correct:

```typescript
// No existing separators → camelCase IS split
slug('fooBarBaz')           // 'foo-bar-baz' ✓
slug('helloWorld')          // 'hello-world' ✓

// Existing separators (hyphen, underscore, dot, slash) → camelCase NOT split
slug('foo-barBaz')          // 'foo-barbaz'
slug('hello_worldFoo')      // 'hello-worldfoo'

// This is by design: if you already have separators,
// the string is treated as pre-separated
// "JavaScript" stays intact as a proper noun

// Number-letter boundaries are ALWAYS split regardless:
slug('foo2Bar')             // 'foo-2-bar'
slug('ES6Feature')          // 'es-6-feature'
```

The `separateWords` function detects existing separators and skips camelCase splitting. This behavior keeps proper nouns such as "JavaScript" unchanged.

The function always processes number boundaries.

Source: `src/core/separator.ts`

### [HIGH] `uniqueSlug` stops after a bounded number of checks

Wrong:

```typescript
// This call uses the default 100-attempt limit.
const slugs = new Set(
  Array.from({ length: 100 }, (_, i) =>
    i === 0 ? 'post' : `post-${i + 1}`
  )
)
await uniqueSlug('Post', slugs)
// Error: "Could not find an available slug after 100 attempts"
```

Correct:

```typescript
// Use a smaller limit for database checks.
try {
  const newSlug = await uniqueSlug('Post', checkDatabase, {
    maxAttempts: 25,
    signal: AbortSignal.timeout(2_000),
  })
} catch (err) {
  // Use an application-specific fallback.
  const fallback = `${slug('Post')}-${Date.now()}`
}

// Or use a different strategy for high-collision scenarios:
const baseSlug = slug(title)
const uniqueId = crypto.randomUUID().slice(0, 8)
const finalSlug = `${baseSlug}-${uniqueId}`
```

The default limit is 100 checks. `maxAttempts` accepts an integer from 1 through 1,000.

Use a unique identifier when a system can contain many identical titles.

Source: `src/advanced/uniqueSlug.ts`

### [HIGH] A function checker does not reserve a database value

Wrong:

```typescript
const candidate = await uniqueSlug(title, checkDatabase)
await db.posts.create({ slug: candidate })
```

Another request can create the candidate between these two operations.

Correct:

```typescript
// The slug column has a unique database constraint.
const candidate = await uniqueSlug(title, checkDatabase)

try {
  await db.posts.create({ slug: candidate })
} catch (error) {
  if (!isUniqueConstraintError(error)) throw error
  // Retry the complete candidate-and-insert operation.
}
```

A Set checker has different behavior. It reserves the returned candidate in the Set before the function returns.

### [HIGH] `uniqueSlugSync` only accepts Set — not async checkers

Wrong:

```typescript
// AI uses uniqueSlugSync with a function checker
uniqueSlugSync('Hello', async (slug) => {
  return await db.posts.exists({ slug })
})
// Type error! uniqueSlugSync only accepts Set<string>
```

Correct:

```typescript
// Sync: only Set<string>
const existing = new Set(['hello-world'])
uniqueSlugSync('Hello World', existing)  // 'hello-world-2'

// Async: supports both Set and function checkers
await uniqueSlug('Hello World', existing)  // Set works
await uniqueSlug('Hello World', async (slug) => {
  return await db.posts.exists({ slug })
})  // Function works
```

Use `uniqueSlug` (async) for database lookups. Use `uniqueSlugSync` only with in-memory Sets.

Source: `src/advanced/uniqueSlug.ts`

### [MEDIUM] Empty or unsupported input can return an empty slug

Wrong:

```typescript
// This code does not check for an empty slug.
const postSlug = slug(userTitle)
await db.posts.create({ slug: postSlug })
// If userTitle was '' or '   ', slug is '' — bad for URLs/database!
```

Correct:

```typescript
// Always validate input before slugifying
const title = userTitle.trim()
if (!title) {
  throw new Error('Title is required')
}
const postSlug = slug(title)

// Or provide a fallback
const postSlug = slug(title) || `post-${Date.now()}`
```

`slug()` returns `''` for empty input and unsupported scripts. `uniqueSlug()` and `uniqueSlugSync()` throw for this result.

Source: `src/core/slug.ts` and `src/advanced/uniqueSlug.ts`

### [MEDIUM] `locale` only affects case conversion — not transliteration

Wrong:

```typescript
// AI expects locale to change transliteration behavior
slug('Straße', { locale: 'de' })
// Expected: special German handling
// Actual: same as without locale — 'strasse'

slug('ı', { locale: 'tr' })
// AI expects locale to affect transliteration
// Actual: transliteration uses fixed DEFAULT_REPLACEMENTS (ı → i)
```

Correct:

```typescript
// locale only affects toLocaleLowerCase()
slug('İstanbul', { locale: 'tr' })    // 'istanbul' (Turkish İ → i)
slug('İstanbul')                      // 'istanbul' (default may differ)

// Transliteration always uses fixed character maps:
slug('Straße')                         // 'strasse' (ß → ss always)
slug('café')                           // 'cafe' (NFD always)

// For locale-specific transliteration, use custom:
slug('Straße', {
  custom: (str) => str.replace(/ß/g, 'sz')  // Bavarian style
})
// 'strasze'
```

The `locale` option controls `toLocaleLowerCase()`. It does not change the transliteration map.

Transliteration always uses `DEFAULT_REPLACEMENTS` and NFD normalization.

Source: `src/core/slug.ts`

### [MEDIUM] `custom` function runs BEFORE replacements and defaults

Wrong:

```typescript
// AI expects custom to run after default transliteration
slug('café ♥', {
  custom: (str) => str.replace(/café/g, 'coffee')
})
// AI thinks: transliterate first (café → cafe, ♥ → love), then custom
// Actual order: custom FIRST, then replacements, then NFD
// Result: 'coffee-love' (custom replaced café, then ♥ → love via defaults)
```

Correct:

```typescript
// Processing order:
// 1. custom function
// 2. user replacements
// 3. DEFAULT_REPLACEMENTS (& → and, ♥ → love, etc.)
// 4. NFD normalization (remove diacritics)

// Custom sees the RAW input:
slug('Hello 世界', {
  custom: (str) => str.replace(/世界/g, 'world')
})
// 'hello-world'

// Replacements override defaults:
slug('A & B', { replacements: { '&': 'n' } })
// 'a-n-b' (not 'a-and-b')
```

If your custom function needs to work with already-transliterated text, handle the full transliteration yourself in the custom function.

Source: `src/core/transliterate.ts`

### [MEDIUM] Consecutive separators are always collapsed

Wrong:

```typescript
// AI expects multiple separators to be preserved
slug('hello   world')          // 'hello-world' (not 'hello---world')
slug('a--b--c', { trim: false })  // '-a-b-c-' or similar, NOT 'a--b--c'
```

Correct:

```typescript
// Multiple spaces/separators always collapse to single separator
slug('hello   world')          // 'hello-world'
slug('a - b - c')              // 'a-b-c'

// trim: false keeps the number of separators at each boundary
slug('--hello--', { trim: false })  // '--hello--'

// This is intentional for clean URLs
// If you need literal double hyphens, post-process:
const result = slug('hello world').replace(/-/g, '--')
```

The function collapses separators inside a slug. With `trim: false`, it restores separators at the input boundaries.

Source: `src/core/slug.ts`

### [HIGH] Only safe separator and preserve values are valid

```typescript
slug('Hello World', { separator: '_' }) // 'hello_world'
slug('Hello World', { separator: '' })  // 'helloworld'

slug('Hello World', { separator: '/' }) // TypeError
slug('Hello/World', { preserve: ['/'] }) // TypeError
```

Use an empty separator or one of these characters: `-`, `.`, `_`, `~`. The same character set applies to `preserve`.
