---
name: anti-patterns
description: Common mistakes when using neo.slug — strict mode removes symbols instead of transliterating them, camelCase only splits when no existing separators present, 0 is falsy but valid in slugs, uniqueSlug throws after 1000 attempts, empty/whitespace input returns empty string, preserve chars are not split on, custom function applied before replacements, locale only affects case conversion not transliteration
version: "1.0.0"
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

In strict mode, the symbol-to-word transliteration step is skipped. Symbols don't get spaces added around them, so they're just stripped by the alphanumeric-only filter. Use non-strict mode (default) for symbol transliteration, or add explicit replacements.

Source: `src/slug.ts` — symbol handling skipped when strict is true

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

The `separateWords` function detects existing separators (spaces, hyphens, underscores, dots, slashes) and skips camelCase splitting to avoid breaking proper nouns like "JavaScript". Number boundaries are always handled.

Source: `src/words.ts` — checks for existing separators before camelCase regex

### [HIGH] `uniqueSlug` throws after 1000 attempts — no infinite loop protection

Wrong:

```typescript
// AI doesn't handle the 1000-attempt limit
const slugs = new Set(
  Array.from({ length: 1000 }, (_, i) =>
    i === 0 ? 'post' : `post-${i + 1}`
  )
)
await uniqueSlug('Post', slugs)
// Error: "Could not generate unique slug after 1000 attempts"
```

Correct:

```typescript
// Handle the error
try {
  const newSlug = await uniqueSlug('Post', existingSlugs)
} catch (err) {
  // Fallback: append random suffix
  const fallback = `${slug('Post')}-${Date.now()}`
}

// Or use a different strategy for high-collision scenarios:
const baseSlug = slug(title)
const uniqueId = crypto.randomUUID().slice(0, 8)
const finalSlug = `${baseSlug}-${uniqueId}`
```

The counter goes `base`, `base-2`, `base-3`, ..., `base-1000`, then throws. For content-heavy systems where thousands of identical titles are possible, consider appending a unique identifier instead.

Source: `src/advanced.ts` — MAX_ATTEMPTS = 1000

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

Source: `src/advanced.ts` — uniqueSlugSync signature requires Set<string>

### [MEDIUM] Empty and whitespace-only input returns empty string — no error

Wrong:

```typescript
// AI doesn't check for empty slugs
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

`slug('')` and `slug('   ')` both return `''`. Validate input before calling slug to avoid empty slugs in your database or URLs.

Source: `src/slug.ts` — returns empty string for empty/whitespace input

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

The `locale` option is passed to `toLocaleLowerCase()` for proper case conversion in languages like Turkish. It does not change how characters are transliterated — that always uses the fixed DEFAULT_REPLACEMENTS map + NFD normalization.

Source: `src/slug.ts` — locale passed to toLocaleLowerCase only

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

Source: `src/transliterate.ts` — custom called first in pipeline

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

// Even with trim: false, consecutive separators collapse
slug('--hello--', { trim: false })  // '-hello-'

// This is intentional for clean URLs
// If you need literal double hyphens, post-process:
const result = slug('hello world').replace(/-/g, '--')
```

Separator collapsing is always applied regardless of other options. This ensures clean, readable URLs without repeated separators.

Source: `src/slug.ts` — consecutive separator regex applied at end of pipeline
