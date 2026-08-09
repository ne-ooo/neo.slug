/**
 * @lpm.dev/neo.slug - Modern URL slug generation library
 *
 * Zero dependencies, TypeScript-first, tree-shakeable
 * Creates URL-safe ASCII slugs with Latin-script transliteration and custom options
 *
 * @example
 * ```typescript
 * import { slug } from '@lpm.dev/neo.slug'
 *
 * slug('Hello World')  // 'hello-world'
 * slug('Café München')  // 'cafe-munchen'
 * slug('I ♥ JavaScript', { separator: '_' })  // 'i_love_javascript'
 * ```
 */

// Re-export types
export type {
  SlugOptions,
  TransliterateOptions,
  SanitizeOptions,
  UniqueSlugOptions,
  Slugger,
  ExistenceChecker,
} from './types.js'

// Re-export core functions
export { slug } from './core/slug.js'
export { transliterate } from './core/transliterate.js'
export { sanitize } from './core/sanitize.js'
export { separateWords } from './core/separator.js'

// Re-export advanced features
export { createSlugger } from './advanced/createSlugger.js'
export { uniqueSlug, uniqueSlugSync } from './advanced/uniqueSlug.js'

// Re-export constants (for advanced usage)
export { DEFAULT_REPLACEMENTS, escapeRegex } from './utils/constants.js'

// Default export for simple usage
export { slug as default } from './core/slug.js'
