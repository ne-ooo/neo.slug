import type { TransliterateOptions } from '../types.js'
import {
  applyReplacements,
  createReplacementPattern,
  DEFAULT_REPLACEMENTS,
  EMPTY_REPLACEMENTS,
} from '../utils/constants.js'

const DEFAULT_REPLACEMENT_PATTERN = createReplacementPattern(DEFAULT_REPLACEMENTS)
const DEFAULT_REPLACEMENT_CANDIDATE = /[&@+%$#\u0080-\u{10FFFF}]/u
const NON_ASCII = /[\u0080-\u{10FFFF}]/u
const COMBINING_DIACRITICS = /[\u0300-\u036f]/g
const EMPTY_TRANSLITERATE_OPTIONS: TransliterateOptions = Object.freeze({})

/**
 * Transliterate Unicode characters to ASCII
 *
 * Uses a hybrid approach for optimal bundle size:
 * 1. Custom transliteration function (if provided)
 * 2. Custom character replacements
 * 3. Default replacement map (common symbols, Germanic, Nordic, etc.)
 * 4. NFD normalization for diacritics (native, 0 bytes)
 *
 * @param input - String to transliterate
 * @param options - Transliteration options
 * @returns Transliterated string
 *
 * @example
 * transliterate('café')  // 'cafe'
 * transliterate('München')  // 'Munchen'
 * transliterate('I ♥ JS', { replacements: { '♥': 'love' } })  // 'I love JS'
 */
export function transliterate(
  input: string,
  options: TransliterateOptions = EMPTY_TRANSLITERATE_OPTIONS
): string {
  const { custom, replacements = EMPTY_REPLACEMENTS } = options
  let result = input

  // 1. Apply custom transliteration function if provided
  if (custom && typeof custom === 'function') {
    result = custom(result)
  }

  // 2. Apply custom character replacements atomically.
  if (replacements !== EMPTY_REPLACEMENTS) {
    result = applyReplacements(result, replacements)
  }

  // 3. Apply default character replacements only when the input can contain
  // one. This avoids the large replacement pattern for ordinary ASCII text.
  if (DEFAULT_REPLACEMENT_CANDIDATE.test(result)) {
    result = applyReplacements(
      result,
      DEFAULT_REPLACEMENTS,
      DEFAULT_REPLACEMENT_PATTERN
    )
  }

  // 4. Apply NFD normalization for diacritics (native, 0 bytes)
  // Decomposes characters like é into e + ́ (combining acute accent)
  // Then removes the combining diacritical marks
  if (NON_ASCII.test(result)) {
    result = result
      .normalize('NFD')
      .replace(COMBINING_DIACRITICS, '')
  }

  return result
}
