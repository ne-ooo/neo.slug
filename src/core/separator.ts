import {
  CAMEL_CASE,
  CONSECUTIVE_CAPS,
  LETTER_NUMBER,
  NUMBER_LETTER,
} from '../utils/constants.js'

const EXISTING_SEPARATOR = /[\s\-_./\\]/
const NUMBER_BOUNDARY_CANDIDATE = /[A-Za-z]\d|\d[A-Za-z]/
const WORD_BOUNDARY = '\0'
const SEPARATOR_PATTERNS: Array<RegExp | undefined> = []

const PRESERVE_HYPHEN = 1
const PRESERVE_UNDERSCORE = 2
const PRESERVE_DOT = 4
const PRESERVE_SLASH = 8
const PRESERVE_BACKSLASH = 16

function getSeparatorPattern(preserve: readonly string[]): RegExp {
  let mask = 0

  for (const character of preserve) {
    if (character === '-') mask |= PRESERVE_HYPHEN
    else if (character === '_') mask |= PRESERVE_UNDERSCORE
    else if (character === '.') mask |= PRESERVE_DOT
    else if (character === '/') mask |= PRESERVE_SLASH
    else if (character === '\\') mask |= PRESERVE_BACKSLASH
  }

  const cached = SEPARATOR_PATTERNS[mask]
  if (cached) {
    return cached
  }

  // A NUL is an internal boundary marker and can never be preserved as a URL
  // separator. It also makes literal input control characters a boundary.
  let pattern = '\\0\\s'
  if (!(mask & PRESERVE_HYPHEN)) pattern += '\\-'
  if (!(mask & PRESERVE_UNDERSCORE)) pattern += '_'
  if (!(mask & PRESERVE_DOT)) pattern += '.'
  if (!(mask & PRESERVE_SLASH)) pattern += '/'
  if (!(mask & PRESERVE_BACKSLASH)) pattern += '\\\\'

  const compiled = new RegExp(`[${pattern}]+`, 'g')
  SEPARATOR_PATTERNS[mask] = compiled
  return compiled
}

/**
 * Separate words from a string
 *
 * Handles multiple patterns:
 * - Existing separators (spaces, hyphens, underscores, slashes, dots)
 * - camelCase → camel Case
 * - PascalCase → Pascal Case
 * - FOOBar → FOO Bar (consecutive caps)
 * - foo2Bar → foo 2 Bar (numbers)
 *
 * @param input - String to separate into words
 * @param preserve - Characters to preserve (not treat as separators)
 * @returns Array of words
 *
 * @example
 * separateWords('helloWorld')  // ['hello', 'World']
 * separateWords('foo-bar')  // ['foo', 'bar']
 * separateWords('hello.world', ['.'])  // ['hello.world']
 * separateWords('FOOBar')  // ['FOO', 'Bar']
 * separateWords('foo2Bar')  // ['foo', '2', 'Bar']
 */
export function separateWords(
  input: string,
  preserve: readonly string[] = []
): string[] {
  if (!input || input.length === 0) {
    return []
  }

  // Check if input already contains common separators
  // If it does, do not apply camelCase splitting (preserves proper nouns like "JavaScript")
  const hasExistingSeparators = EXISTING_SEPARATOR.test(input)

  let result = input

  // Always apply number-letter boundary detection (even with existing separators)
  result = separateNumberBoundaries(result, WORD_BOUNDARY)

  // Only apply camelCase splitting if there are no existing separators
  if (!hasExistingSeparators) {
    result = result
      // Handle consecutive uppercase followed by lowercase: FOOBar → FOO Bar
      .replace(CONSECUTIVE_CAPS, `$1${WORD_BOUNDARY}$2`)
      // Handle lowercase followed by uppercase: fooBar → foo Bar
      .replace(CAMEL_CASE, `$1${WORD_BOUNDARY}$2`)
  }

  // The `+` pattern can produce empty entries only at the two boundaries.
  // Remove those entries in place instead of allocating a filtered array.
  const words = result.split(getSeparatorPattern(preserve))
  if (words.at(-1) === '') words.pop()
  if (words[0] === '') words.shift()
  return words
}

/** Add a boundary between adjacent ASCII letters and numbers. */
export function separateNumberBoundaries(
  input: string,
  boundary: string
): string {
  if (!NUMBER_BOUNDARY_CANDIDATE.test(input)) {
    return input
  }

  return input
    .replace(LETTER_NUMBER, `$1${boundary}$2`)
    .replace(NUMBER_LETTER, `$1${boundary}$2`)
}
