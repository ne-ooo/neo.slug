/**
 * Options for slug generation
 */
export interface SlugOptions {
  /**
   * URL-safe character to replace word boundaries.
   * Use an empty string, '-', '.', '_', or '~'.
   * @default '-'
   */
  separator?: string

  /**
   * Convert to lowercase
   * @default true
   */
  lowercase?: boolean

  /**
   * Remove built-in semantic symbols and all non-alphanumeric characters.
   * Explicit replacements and the configured separator are preserved.
   * @default false
   */
  strict?: boolean

  /**
   * Trim leading/trailing separators
   * @default true
   */
  trim?: boolean

  /**
   * Locale for case conversion and transliteration
   * @example 'en', 'de', 'fr'
   */
  locale?: string

  /**
   * URL-safe characters to preserve (not remove in strict mode).
   * Each entry must be '-', '.', '_', or '~'.
   * @example ['.', '_']
   */
  preserve?: string[]

  /**
   * Regular expression whose matches become word boundaries
   * @example /[*+~]/g
   */
  remove?: RegExp

  /**
   * Atomic, literal character replacements
   * @example { '♥': 'love', '&': 'and' }
   */
  replacements?: Record<string, string>

  /**
   * Custom transliteration function
   * @example (str) => anyascii(str)
   */
  custom?: (input: string) => string
}

/**
 * Options for transliteration only
 */
export interface TransliterateOptions {
  locale?: string
  replacements?: Record<string, string>
  custom?: (input: string) => string
}

/**
 * Options for sanitization only
 */
export interface SanitizeOptions {
  preserve?: string[]
  remove?: RegExp
  strict?: boolean
  replacements?: Record<string, string>
}

/**
 * Options for available slug candidate checks
 */
export interface UniqueSlugOptions extends SlugOptions {
  /**
   * Maximum number of candidates to check
   * @default 100
   * @maximum 1000
   */
  maxAttempts?: number

  /**
   * Signal that cancels candidate checks
   */
  signal?: AbortSignal
}

/**
 * Slugger factory function type
 */
export type Slugger = (input: string, options?: SlugOptions) => string

/**
 * Existence checker for available slug candidates
 */
export type ExistenceChecker =
  | Set<string>
  | ((slug: string, signal?: AbortSignal) => boolean | Promise<boolean>)
