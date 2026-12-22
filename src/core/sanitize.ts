import type { SanitizeOptions } from '../types.js'
import {
  ALPHANUMERIC_ONLY,
  applyReplacements,
  EMPTY_REPLACEMENTS,
  escapeCharacterClass,
} from '../utils/constants.js'
import { EMPTY_PRESERVE } from '../utils/tables.js'

const CLEAR_REGEXP_INPUT = /^/
const EMPTY_SANITIZE_OPTIONS: SanitizeOptions =
  /* @__PURE__ */ Object.freeze(Object.create(null)) as SanitizeOptions

function createSanitizePattern(preserveChars: string, strict: boolean): RegExp {
  if (strict) {
    return ALPHANUMERIC_ONLY(preserveChars)
  }

  const escapedPreserve = escapeCharacterClass(preserveChars)
  return new RegExp(`[^a-zA-Z0-9 \\-${escapedPreserve}]`, 'gu')
}

/**
 * Fast char-code sanitizer for safe preserve masks (bit 1='-', 2='.', 4='_', 8='~').
 */
export function sanitizeWithSafeMask(
  input: string,
  preserveMask: number,
  strict: boolean
): string {
  const len = input.length
  const allowSpace = !strict
  const allowDash = !strict || (preserveMask & 1) !== 0
  const allowDot = (preserveMask & 2) !== 0
  const allowUnderscore = (preserveMask & 4) !== 0
  const allowTilde = (preserveMask & 8) !== 0

  let out = ''
  let sliceStart = 0

  for (let i = 0; i < len; i++) {
    const code = input.charCodeAt(i)
    const keep =
      (code >= 97 && code <= 122)
      || (code >= 65 && code <= 90)
      || (code >= 48 && code <= 57)
      || (allowDash && code === 45)
      || (allowSpace && code === 32)
      || (allowDot && code === 46)
      || (allowUnderscore && code === 95)
      || (allowTilde && code === 126)

    if (!keep) {
      if (sliceStart < i) {
        out += input.slice(sliceStart, i)
      }
      sliceStart = i + 1
    }
  }

  if (sliceStart === 0) {
    return input
  }

  return sliceStart < len ? out + input.slice(sliceStart) : out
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
    preserve = EMPTY_PRESERVE,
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
    try {
      result = result.replace(remove, '')
    } finally {
      CLEAR_REGEXP_INPUT.test('')
    }
  }

  // 3. Remove unwanted characters based on mode
  if (typeof result !== 'string' || !Array.isArray(preserve)) {
    const preserveChars = preserve.join('')
    try {
      return result.replace(createSanitizePattern(preserveChars, strict), '')
    } finally {
      CLEAR_REGEXP_INPUT.test('')
    }
  }

  const length = preserve.length
  if (length === 0) {
    return sanitizeWithSafeMask(result, 0, strict)
  }

  // Inspect each preserve entry once; stay on the fast mask path when all
  // entries are single URL-safe characters, otherwise build the exact
  // character class without re-reading earlier elements.
  let mask = 0
  for (let i = 0; i < length; i++) {
    const ch = preserve[i]
    if (ch === '-') mask |= 1
    else if (ch === '.') mask |= 2
    else if (ch === '_') mask |= 4
    else if (ch === '~') mask |= 8
    else {
      let preserveChars =
        ((mask & 1) !== 0 ? '-' : '')
        + ((mask & 2) !== 0 ? '.' : '')
        + ((mask & 4) !== 0 ? '_' : '')
        + ((mask & 8) !== 0 ? '~' : '')
        + (ch == null ? '' : `${ch}`)
      for (let j = i + 1; j < length; j++) {
        const next = preserve[j]
        if (next != null) {
          preserveChars += `${next}`
        }
      }
      try {
        return result.replace(createSanitizePattern(preserveChars, strict), '')
      } finally {
        CLEAR_REGEXP_INPUT.test('')
      }
    }
  }

  return sanitizeWithSafeMask(result, mask, strict)
}
