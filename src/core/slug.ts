import type {
  SanitizeOptions,
  SlugOptions,
  TransliterateOptions,
} from '../types.js'
import { transliterate } from './transliterate.js'
import { separateWords } from './separator.js'
import { sanitize } from './sanitize.js'
import {
  EMPTY_REPLACEMENTS,
  escapeRegex,
  SEMANTIC_SYMBOLS,
} from '../utils/constants.js'

const SAFE_SEPARATOR = /^[-._~]?$/
const SAFE_PRESERVE_CHARACTER = /^[-._~]$/
const SEMANTIC_SYMBOL_CLASS = `[${SEMANTIC_SYMBOLS.map(escapeRegex).join('')}]`
const SEMANTIC_SYMBOL_CANDIDATE = new RegExp(SEMANTIC_SYMBOL_CLASS, 'u')
const SEMANTIC_SYMBOL_PATTERN = new RegExp(SEMANTIC_SYMBOL_CLASS, 'gu')
const WHITESPACE_ONLY = /^\s*$/u
const NON_ASCII = /[^\x00-\x7F]/u
const LEADING_SEPARATOR = /^[\s\-_./]+/u
const TRAILING_SEPARATOR = /[\s\-_./]+$/u
const PRESERVE_BY_SEPARATOR: Record<string, string[]> = {
  '-': ['-'],
  '.': ['.'],
  '_': ['_'],
  '~': ['~'],
}
const SEPARATOR_RUNS: Record<string, RegExp> = {
  '-': /-+/g,
  '.': /\.+/g,
  '_': /_+/g,
  '~': /~+/g,
}
const EMPTY_SLUG_OPTIONS: SlugOptions = Object.freeze({})

function validateOptions(separator: string, preserve: readonly string[]): void {
  if (separator !== '-' && !SAFE_SEPARATOR.test(separator)) {
    throw new TypeError(
      'separator must be empty or one URL-safe character: "-", ".", "_", or "~"'
    )
  }

  for (const character of preserve) {
    if (!SAFE_PRESERVE_CHARACTER.test(character)) {
      throw new TypeError(
        'preserve entries must be one URL-safe character: "-", ".", "_", or "~"'
      )
    }
  }
}

function collapseSeparator(input: string, separator: string): string {
  if (separator.length === 0) {
    return input
  }

  if (!input.includes(separator + separator)) {
    return input
  }

  return input.replace(SEPARATOR_RUNS[separator]!, separator)
}

function trimSeparator(input: string, separator: string): string {
  if (separator.length === 0) {
    return input
  }

  let start = 0
  let end = input.length

  while (input[start] === separator) {
    start++
  }

  while (end > start && input[end - 1] === separator) {
    end--
  }

  return input.slice(start, end)
}

/**
 * Convert a string to a URL-safe slug
 *
 * @param input - String to slugify
 * @param options - Slugification options
 * @returns URL-safe slug
 *
 * @example
 * slug('Hello World')  // 'hello-world'
 * slug('Café München')  // 'cafe-munchen'
 * slug('I ♥ JavaScript', { separator: '_' })  // 'i_love_javascript'
 * slug('Hello World', { lowercase: false })  // 'Hello-World'
 */
export function slug(
  input: string,
  options: SlugOptions = EMPTY_SLUG_OPTIONS
): string {
  const {
    separator = '-',
    lowercase = true,
    strict = false,
    trim = true,
    locale,
    preserve = [],
    remove,
    replacements = EMPTY_REPLACEMENTS,
    custom,
  } = options

  validateOptions(separator, preserve)

  // Early return for empty strings
  if (input.length === 0 || WHITESPACE_ONLY.test(input)) {
    return ''
  }

  // Apply explicit removals to the raw input. A removed character is a word
  // boundary so adjacent words do not merge.
  let result = remove ? input.replace(remove, ' ') : input

  // 1. Add spaces around symbol-to-word characters for proper word boundaries
  // This ensures symbols like &, @, #, $, emoji etc. become separate words
  // Strict mode removes built-in semantic symbols unless explicitly replaced.
  if (SEMANTIC_SYMBOL_CANDIDATE.test(result)) {
    result = result.replace(SEMANTIC_SYMBOL_PATTERN, symbol => {
      if (strict && !Object.hasOwn(replacements, symbol)) {
        return ''
      }

      return ` ${symbol} `
    })
  }

  // 2. Transliterate (Unicode → ASCII)
  if (custom === undefined && replacements === EMPTY_REPLACEMENTS) {
    result = transliterate(result)
  } else {
    const transliterateOptions: TransliterateOptions = { replacements }
    if (locale !== undefined) transliterateOptions.locale = locale
    if (custom !== undefined) transliterateOptions.custom = custom
    result = transliterate(result, transliterateOptions)
  }

  // 3. Preserve leading/trailing separators if trim: false
  let leadingSep = ''
  let trailingSep = ''
  if (!trim) {
    // Detect leading separators
    const leadingMatch = result.match(LEADING_SEPARATOR)
    if (leadingMatch) leadingSep = leadingMatch[0]

    // Detect trailing separators
    const trailingMatch = result.match(TRAILING_SEPARATOR)
    if (trailingMatch) trailingSep = trailingMatch[0]
  }

  // 4. Separate words (pass preserve to avoid splitting on preserved chars)
  const words = separateWords(result, preserve)

  // 5. Join with separators
  result = words.join(separator)

  // 6. Convert to lowercase before final sanitization. Locale-aware casing can
  // create new Unicode characters (for example I -> ı in Turkish).
  if (lowercase) {
    result = locale
      ? result.toLocaleLowerCase(locale)
      : result.toLowerCase()

    if (locale && NON_ASCII.test(result)) {
      result = transliterate(result)
    }
  }

  // 7. Sanitize (remove unwanted chars)
  const sanitizePreserve = separator.length === 0
    ? preserve
    : preserve.length === 0
      ? PRESERVE_BY_SEPARATOR[separator]!
      : preserve.includes(separator)
        ? preserve
        : [...preserve, separator]
  if (!strict && separator === '-' && preserve.length === 0) {
    result = sanitize(result)
  } else {
    const sanitizeOptions: SanitizeOptions = {
      preserve: sanitizePreserve,
      strict,
      replacements: EMPTY_REPLACEMENTS, // Already applied in transliterate
    }
    result = sanitize(result, sanitizeOptions)
  }

  // 8. Collapse multiple consecutive separators (always)
  result = collapseSeparator(result, separator)

  // 9. Trim leading/trailing separators (if enabled)
  if (trim) {
    result = trimSeparator(result, separator)
  } else {
    // If trim is false, add back preserved leading/trailing separators
    if (leadingSep) {
      // Replace leading separators with the configured separator
      result = separator.repeat(leadingSep.length) + result
    }
    if (trailingSep) {
      // Replace trailing separators with the configured separator
      result += separator.repeat(trailingSep.length)
    }
  }

  // A slug can be used as a path segment. Never return traversal tokens.
  if (result === '.' || result === '..') {
    return ''
  }

  return result
}
