/**
 * Options for slug generation
 */
export interface SlugOptions {
  /**
   * Character to replace spaces and separators
   * @default '-'
   */
  separator?: string

  /**
   * Convert to lowercase
   * @default true
   */
  lowercase?: boolean

  /**
   * Strip special characters except separator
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
   * Characters to preserve (not remove in strict mode)
   * @example ['.', '_']
   */
  preserve?: string[]

  /**
   * Regular expression to remove specific characters
   * @example /[*+~]/g
   */
  remove?: RegExp

  /**
   * Custom character replacements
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
 * Slugger factory function type
 */
export type Slugger = (input: string, options?: SlugOptions) => string

/**
 * Existence checker for unique slug generation
 */
export type ExistenceChecker =
  | Set<string>
  | ((slug: string) => boolean | Promise<boolean>)
