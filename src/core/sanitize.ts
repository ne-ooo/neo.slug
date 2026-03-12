import type { SanitizeOptions } from '../types.js'
import { ALPHANUMERIC_ONLY, escapeRegex } from '../utils/constants.js'

/**
 * Sanitize a string by removing/replacing unwanted characters
 *
 * @param input - String to sanitize
 * @param options - Sanitization options
 * @returns Sanitized string
 *
 * @example
 * sanitize('Hello@World!')  // 'HelloWorld'
 * sanitize('Hello@World!', { strict: true })  // 'HelloWorld'
 * sanitize('Hello.World', { preserve: ['.'] })  // 'Hello.World'
 * sanitize('Hello*World', { remove: /[*]/g })  // 'HelloWorld'
 */
export function sanitize(
  input: string,
  options: SanitizeOptions = {}
): string {
  const {
    preserve = [],
    remove,
    strict = false,
    replacements = {},
  } = options

  let result = input

  // 1. Apply custom replacements first
  for (const [char, replacement] of Object.entries(replacements)) {
    if (result.includes(char)) {
      result = result.replaceAll(char, replacement)
    }
  }

  // 2. Apply remove regex if provided
  if (remove) {
    result = result.replace(remove, '')
  }

  // 3. Remove unwanted characters based on mode
  const preserveChars = preserve.join('')

  if (strict) {
    // Strict mode: remove everything except a-zA-Z0-9 and preserve chars
    const keepRegex = ALPHANUMERIC_ONLY(preserveChars)
    result = result.replace(keepRegex, '')
  } else {
    // Non-strict mode: remove special characters but be more aggressive
    // Keep only a-zA-Z0-9, space, hyphen, and preserve chars
    const escapedPreserve = escapeRegex(preserveChars)
    const removeRegex = new RegExp(`[^a-zA-Z0-9 \\-${escapedPreserve}]`, 'g')
    result = result.replace(removeRegex, '')
  }

  return result
}
