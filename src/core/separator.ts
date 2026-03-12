import {
  SEPARATORS,
  CAMEL_CASE,
  CONSECUTIVE_CAPS,
  LETTER_NUMBER,
  NUMBER_LETTER,
} from '../utils/constants.js'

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
export function separateWords(input: string, preserve: string[] = []): string[] {
  if (!input || input.length === 0) {
    return []
  }

  // Check if input already contains common separators
  // If it does, don't apply camelCase splitting (preserves proper nouns like "JavaScript")
  const hasExistingSeparators = /[\s\-_./\\]/.test(input)

  let result = input

  // Always apply number-letter boundary detection (even with existing separators)
  result = result
    // Handle letter followed by number: foo2 → foo-2, ES6 → ES-6
    .replace(LETTER_NUMBER, '$1-$2')
    // Handle number followed by letter: 2Bar → 2-Bar, 256GB → 256-GB
    .replace(NUMBER_LETTER, '$1-$2')

  // Only apply camelCase splitting if there are no existing separators
  if (!hasExistingSeparators) {
    result = result
      // Handle consecutive uppercase followed by lowercase: FOOBar → FOO-Bar
      .replace(CONSECUTIVE_CAPS, '$1-$2')
      // Handle lowercase followed by uppercase: fooBar → foo-Bar
      .replace(CAMEL_CASE, '$1-$2')
  }

  // Build separator regex excluding preserved characters
  // Default separators: space, hyphen, underscore, dot, slash, backslash
  const preserveSet = new Set(preserve)
  let separatorPattern = '\\s'  // Always include whitespace

  if (!preserveSet.has('-')) separatorPattern += '\\-'
  if (!preserveSet.has('_')) separatorPattern += '_'
  if (!preserveSet.has('.')) separatorPattern += '.'
  if (!preserveSet.has('/')) separatorPattern += '/'
  if (!preserveSet.has('\\')) separatorPattern += '\\\\'

  const separatorRegex = new RegExp(`[${separatorPattern}]+`, 'g')

  // Split on separators and filter empty strings
  return result
    .split(separatorRegex)
    .filter(word => word.length > 0)
}
