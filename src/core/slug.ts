import type {
  SanitizeOptions,
  SlugOptions,
} from '../types.js'
import { transliterate } from './transliterate.js'
import { separateNumberBoundaries, separateWords } from './separator.js'
import { sanitize } from './sanitize.js'
import {
  applyReplacements,
  EMPTY_REPLACEMENTS,
  escapeRegex,
  SEMANTIC_SYMBOLS,
} from '../utils/constants.js'

const SAFE_SEPARATOR = /^[-._~]?$/
const SEMANTIC_SYMBOL_CLASS = `[${SEMANTIC_SYMBOLS.map(escapeRegex).join('')}]`
const SEMANTIC_SYMBOL_CANDIDATE = new RegExp(SEMANTIC_SYMBOL_CLASS, 'u')
const SEMANTIC_SYMBOL_PATTERN = new RegExp(SEMANTIC_SYMBOL_CLASS, 'gu')
const SYNTHETIC_BOUNDARY = '\0'
const WHITESPACE_ONLY = /^\s*$/u
const NON_ASCII = /[\u0080-\u{10FFFF}]/u
const LEADING_SEPARATOR = /^[\s\-_./\\~]+/u
const TRAILING_SEPARATOR = /[\s\-_./\\~]+$/u
const PRESERVE_CHARACTERS = ['-', '.', '_', '~']
const PRESERVE_BY_MASK: string[][] = Array.from(
  { length: 16 },
  (_, mask) => PRESERVE_CHARACTERS.filter(
    (_, index) => (mask & (1 << index)) !== 0
  )
)
const SEPARATOR_RUNS: Record<string, RegExp> = {
  '-': /-+/g,
  '.': /\.+/g,
  '_': /_+/g,
  '~': /~+/g,
}
const EMPTY_SLUG_OPTIONS: SlugOptions = Object.freeze({})

function getPreserveBit(character: string): number {
  return character === '-'
    ? 1
    : character === '.'
      ? 2
      : character === '_'
        ? 4
        : character === '~'
          ? 8
          : 0
}

function validateAndNormalizeOptions(
  separator: string,
  preserve: string[]
): number {
  if (
    typeof separator !== 'string'
    || (separator !== '-' && !SAFE_SEPARATOR.test(separator))
  ) {
    throw new TypeError(
      'separator must be empty or one URL-safe character: "-", ".", "_", or "~"'
    )
  }

  let seen = 0
  const length = preserve.length

  for (let index = 0; index < length; index++) {
    const character = preserve[index]!
    const bit = getPreserveBit(character)

    if (bit === 0) {
      throw new TypeError(
        'preserve entries must be one URL-safe character: "-", ".", "_", or "~"'
      )
    }

    seen |= bit
  }

  return seen
}

function applyRemove(input: string, remove: RegExp): string {
  const lastIndex = remove.lastIndex
  try {
    return input.replace(remove, SYNTHETIC_BOUNDARY)
  } finally {
    // String#replace mutates lastIndex for sticky expressions. Restore the
    // caller's state so repeated calls with the same options are deterministic.
    if (!Object.is(remove.lastIndex, lastIndex)) {
      remove.lastIndex = lastIndex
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

function restoreEdge(
  input: string,
  separator: string,
  preserve: readonly string[]
): string {
  let result = ''
  for (const character of input) {
    result += preserve.includes(character) ? character : separator
  }
  return result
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

  const preserveMask = validateAndNormalizeOptions(separator, preserve)
  // Use private canonical storage so later user code cannot change the values
  // observed during validation. There are only 16 valid combinations.
  const normalizedPreserve = PRESERVE_BY_MASK[preserveMask]!

  // Early return for empty strings
  if (input.length === 0 || WHITESPACE_ONLY.test(input)) {
    return ''
  }

  // Synthetic boundaries use a control marker that separateWords always
  // consumes. This keeps them distinct from literal input edge characters.
  let leadingSep = ''
  let trailingSep = ''

  // Apply explicit removals to the raw input. A removed character is a word
  // boundary so adjacent words do not merge.
  let result = remove ? applyRemove(input, remove) : input

  // 1. Give custom logic the unmodified text (after explicit removals), then
  // apply replacements atomically. Replacement values still go through the
  // built-in transliterator, and matches containing semantic symbols remain
  // word boundaries.
  if (typeof custom === 'function') {
    result = custom(result)
  }

  if (replacements !== EMPTY_REPLACEMENTS) {
    result = applyReplacements(
      result,
      replacements,
      undefined,
      (match, replacement) => {
        const value = transliterate(replacement)
        return SEMANTIC_SYMBOL_CANDIDATE.test(match)
          ? `${SYNTHETIC_BOUNDARY}${value}${SYNTHETIC_BOUNDARY}`
          : value
      }
    )
  }

  // Capture literal processed edges before built-in symbol handling adds more
  // synthetic boundaries. Matching the trailing edge after the leading edge
  // prevents overlap for separator-only input.
  if (!trim) {
    const leadingMatch = result.match(LEADING_SEPARATOR)
    if (leadingMatch) leadingSep = leadingMatch[0]

    const withoutLeading = result.slice(leadingSep.length)
    const trailingMatch = withoutLeading.match(TRAILING_SEPARATOR)
    if (trailingMatch) trailingSep = trailingMatch[0]
  }

  // 2. Add spaces around remaining built-in symbol-to-word characters. Strict
  // mode removes symbols that explicit replacements did not consume.
  if (SEMANTIC_SYMBOL_CANDIDATE.test(result)) {
    result = result.replace(
      SEMANTIC_SYMBOL_PATTERN,
      symbol => strict
        ? ''
        : `${SYNTHETIC_BOUNDARY}${symbol}${SYNTHETIC_BOUNDARY}`
    )
  }

  // 3. Apply built-in transliteration (Unicode → ASCII).
  result = transliterate(result)

  // 4. Remove all processed edge separators when trim is false. Literal input
  // edges are restored later; this also discards synthetic boundary spaces.
  if (!trim) {
    const leadingMatch = result.match(LEADING_SEPARATOR)
    if (leadingMatch) {
      result = result.slice(leadingMatch[0].length)
    }

    const trailingMatch = result.match(TRAILING_SEPARATOR)
    if (trailingMatch) {
      result = result.slice(0, -trailingMatch[0].length)
    }
  }

  // 5. Separate words (pass preserve to avoid splitting on preserved chars)
  const words = separateWords(result, normalizedPreserve)

  // 6. Join with separators
  result = words.join(separator)

  // 7. Convert to lowercase before final sanitization. Locale-aware casing can
  // create new Unicode characters (for example I -> ı in Turkish).
  if (lowercase) {
    result = locale
      ? result.toLocaleLowerCase(locale)
      : result.toLowerCase()

    if (locale && NON_ASCII.test(result)) {
      result = transliterate(result)
    }
  }

  // 8. Sanitize (remove unwanted chars)
  const sanitizePreserve = separator.length === 0
    ? normalizedPreserve
    : PRESERVE_BY_MASK[preserveMask | getPreserveBit(separator)]!
  const beforeSanitize = result
  if (!strict && separator === '-' && normalizedPreserve.length === 0) {
    result = sanitize(result)
  } else {
    const sanitizeOptions: SanitizeOptions = {
      preserve: sanitizePreserve,
      strict,
      replacements: EMPTY_REPLACEMENTS, // Already applied in transliterate
    }
    result = sanitize(result, sanitizeOptions)
  }

  // Sanitization can reveal a new letter-number boundary (for example a!1).
  // Reapply only number boundaries so punctuation inside names remains literal.
  if (result !== beforeSanitize) {
    result = separateNumberBoundaries(result, separator)
  }

  // 9. Collapse multiple consecutive separators (always)
  result = collapseSeparator(result, separator)

  // 10. Trim leading/trailing separators (if enabled)
  if (trim) {
    result = trimSeparator(result, separator)
  } else {
    // If trim is false, add back preserved leading/trailing separators
    if (leadingSep) {
      result = restoreEdge(leadingSep, separator, normalizedPreserve) + result
    }
    if (trailingSep) {
      result += restoreEdge(trailingSep, separator, normalizedPreserve)
    }
  }

  // A slug can be used as a path segment. Never return traversal tokens.
  if (result === '.' || result === '..') {
    return ''
  }

  return result
}
