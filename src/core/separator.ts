import {
  CAMEL_CASE,
  CONSECUTIVE_CAPS,
  LETTER_NUMBER,
  NUMBER_LETTER,
} from '../utils/constants.js'

const EXISTING_SEPARATOR = /[\s\-_./\\]/
const NUMBER = /\d/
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

  let pattern = '\\s'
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
  if (NUMBER.test(result)) {
    result = result
      // Handle letter followed by number: foo2 → foo-2, ES6 → ES-6
      .replace(LETTER_NUMBER, '$1-$2')
      // Handle number followed by letter: 2Bar → 2-Bar, 256GB → 256-GB
      .replace(NUMBER_LETTER, '$1-$2')
  }

  // Only apply camelCase splitting if there are no existing separators
  if (!hasExistingSeparators) {
    result = result
      // Handle consecutive uppercase followed by lowercase: FOOBar → FOO-Bar
      .replace(CONSECUTIVE_CAPS, '$1-$2')
      // Handle lowercase followed by uppercase: fooBar → foo-Bar
      .replace(CAMEL_CASE, '$1-$2')
  }

  // Split on separators and filter empty strings
  return result
    .split(getSeparatorPattern(preserve))
    .filter(word => word.length > 0)
}
