/**
 * Default character replacements for common symbols and special characters
 * Optimized for bundle size while covering most common cases
 *
 * Strategy:
 * - NFD normalization handles accented letters (é→e, ñ→n, ü→u, ö→o, ä→a, etc.)
 * - This map only includes characters that NFD doesn't handle
 * - Matches behavior of @sindresorhus/slugify (industry standard)
 */
export const DEFAULT_REPLACEMENTS: Record<string, string> = {
  // Semantic symbol replacements (industry standard)
  '&': 'and',
  '©': 'c',
  '®': 'r',
  '™': 'tm',

  // BUG-5 fix: common symbols that should have readable slug representations
  '@': 'at',
  '+': 'plus',
  '%': 'percent',
  '$': 'dollar',
  '#': 'hash',

  // Currency symbols
  '€': 'euro',
  '£': 'pound',
  '¥': 'yen',

  // Emoji replacements (add semantic value)
  '♥': 'love',
  '❤': 'love',
  '🦄': 'unicorn',
  '☀': 'sun',
  '⭐': 'star',
  '★': 'star',
  '🎉': 'party',

  // Germanic - only characters NOT handled by NFD
  'ß': 'ss',  // NFD doesn't decompose ß

  // Nordic - NFD doesn't handle these ligatures/special letters
  'å': 'aa',
  'Å': 'Aa',
  'ø': 'o',
  'Ø': 'O',
  'æ': 'ae',
  'Æ': 'Ae',

  // Polish - NFD doesn't handle these
  'ł': 'l',
  'Ł': 'L',
  'ą': 'a',
  'Ą': 'A',
  'ć': 'c',
  'Ć': 'C',
  'ę': 'e',
  'Ę': 'E',
  'ń': 'n',
  'Ń': 'N',
  'ó': 'o',
  'Ó': 'O',
  'ś': 's',
  'Ś': 'S',
  'ź': 'z',
  'Ź': 'Z',
  'ż': 'z',
  'Ż': 'Z',

  // Czech - NFD doesn't handle all of these
  'č': 'c',
  'Č': 'C',
  'ď': 'd',
  'Ď': 'D',
  'ě': 'e',
  'Ě': 'E',
  'ň': 'n',
  'Ň': 'N',
  'ř': 'r',
  'Ř': 'R',
  'š': 's',
  'Š': 'S',
  'ť': 't',
  'Ť': 'T',
  'ů': 'u',
  'Ů': 'U',
  'ž': 'z',
  'Ž': 'Z',

  // Turkish
  'ı': 'i',
  'İ': 'I',
  'ğ': 'g',
  'Ğ': 'G',
  'ş': 's',
  'Ş': 'S',

  // Romanian
  'ă': 'a',
  'Ă': 'A',
  'â': 'a',
  'Â': 'A',
  'î': 'i',
  'Î': 'I',
  'ș': 's',
  'Ș': 'S',
  'ț': 't',
  'Ț': 'T',

  // Latvian
  'ģ': 'g',
  'Ģ': 'G',
  'ķ': 'k',
  'Ķ': 'K',
  'ļ': 'l',
  'Ļ': 'L',
  'ņ': 'n',
  'Ņ': 'N',

  // Vietnamese
  'đ': 'd',
  'Đ': 'D',
}

/**
 * Regex patterns for word separation
 */
export const SEPARATORS = /[\s\-_./]+/g
export const CAMEL_CASE = /([a-z])([A-Z])/g
export const CONSECUTIVE_CAPS = /([A-Z]+)([A-Z][a-z])/g
export const LETTER_NUMBER = /([a-zA-Z])(\d)/g
export const NUMBER_LETTER = /(\d)([a-zA-Z])/g

/**
 * Regex for removing special characters in strict mode
 */
export const ALPHANUMERIC_ONLY = (preserve: string = '') =>
  new RegExp(`[^a-zA-Z0-9${escapeRegex(preserve)}]`, 'g')

/**
 * Escape special regex characters
 */
export function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}
