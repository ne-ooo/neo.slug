import type { SanitizeOptions } from '../types.js'
import {
  ALPHANUMERIC_ONLY,
  applyReplacements,
  EMPTY_REPLACEMENTS,
  escapeCharacterClass,
} from '../utils/constants.js'

const SAFE_PRESERVE = /^[-._~]{0,4}$/
const SANITIZE_PATTERNS = new Map<string, RegExp>()
const EMPTY_SANITIZE_OPTIONS: SanitizeOptions = Object.freeze({})

function createSanitizePattern(preserveChars: string, strict: boolean): RegExp {
  if (strict) {
    return ALPHANUMERIC_ONLY(preserveChars)
  }

  const escapedPreserve = escapeCharacterClass(preserveChars)
  return new RegExp(`[^a-zA-Z0-9 \\-${escapedPreserve}]`, 'gu')
}

function getSanitizePattern(preserveChars: string, strict: boolean): RegExp {
  if (!SAFE_PRESERVE.test(preserveChars)) {
    return createSanitizePattern(preserveChars, strict)
  }

  const cacheKey = `${strict ? 's' : 'n'}:${preserveChars}`
  let pattern = SANITIZE_PATTERNS.get(cacheKey)

  if (!pattern) {
    pattern = createSanitizePattern(preserveChars, strict)
    SANITIZE_PATTERNS.set(cacheKey, pattern)
  }

  return pattern
}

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
  options: SanitizeOptions = EMPTY_SANITIZE_OPTIONS
): string {
  const {
    preserve = [],
    remove,
    strict = false,
    replacements = EMPTY_REPLACEMENTS,
  } = options

  let result = input

  // 1. Apply custom replacements first
  if (replacements !== EMPTY_REPLACEMENTS) {
    result = applyReplacements(result, replacements)
  }

  // 2. Apply remove regex if provided
  if (remove) {
    result = result.replace(remove, '')
  }

  // 3. Remove unwanted characters based on mode
  const preserveChars = preserve.join('')

  // Strict mode keeps only alphanumeric and preserved characters. Non-strict
  // mode also keeps spaces and hyphens.
  result = result.replace(getSanitizePattern(preserveChars, strict), '')

  return result
}
