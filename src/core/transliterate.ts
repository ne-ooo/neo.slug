import type { TransliterateOptions } from '../types.js'
import { DEFAULT_REPLACEMENTS } from '../utils/constants.js'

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
  options: TransliterateOptions = {}
): string {
  const { custom, replacements = {} } = options
  let result = input

  // 1. Apply custom transliteration function if provided
  if (custom && typeof custom === 'function') {
    result = custom(result)
  }

  // 2. Apply custom character replacements (user-provided)
  for (const [char, replacement] of Object.entries(replacements)) {
    if (result.includes(char)) {
      result = result.replaceAll(char, replacement)
    }
  }

  // 3. Apply default character replacements (built-in map)
  for (const [char, replacement] of Object.entries(DEFAULT_REPLACEMENTS)) {
    if (result.includes(char)) {
      result = result.replaceAll(char, replacement)
    }
  }

  // 4. Apply NFD normalization for diacritics (native, 0 bytes)
  // Decomposes characters like é into e + ́ (combining acute accent)
  // Then removes the combining diacritical marks
  result = result
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')

  return result
}
