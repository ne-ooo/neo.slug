/**
 * Default character replacements for common symbols and special characters
 * Optimized for bundle size while covering most common cases
 *
 * Strategy:
 * - NFD normalization handles accented letters (é→e, ñ→n, ü→u, ö→o, ä→a, etc.)
 * - This map only includes characters that NFD does not handle
 * - Focuses on selected Latin-script characters and semantic symbols
 */
export const DEFAULT_REPLACEMENTS: Readonly<Record<string, string>> = /* @__PURE__ */ Object.freeze({
  // Semantic symbol replacements
  '&': 'and',
  '©': 'c',
  '®': 'r',
  '™': 'tm',

  // Common symbols with readable slug representations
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
  'ß': 'ss',  // NFD does not decompose ß

  // Nordic - NFD does not handle these ligatures or special letters
  'å': 'aa',
  'Å': 'Aa',
  'ø': 'o',
  'Ø': 'O',
  'æ': 'ae',
  'Æ': 'Ae',

  // Polish - NFD does not handle these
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

  // Czech - NFD does not handle all of these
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
})

/** Shared empty replacement map for allocation-free default options. */
export const EMPTY_REPLACEMENTS: Record<string, string> =
  /* @__PURE__ */ Object.freeze(Object.create(null)) as Record<string, string>

/**
 * Built-in symbols that represent words in non-strict slugs.
 * Strict mode removes these unless the caller provides an explicit replacement.
 */
export const SEMANTIC_SYMBOLS: readonly string[] = /* @__PURE__ */ Object.freeze([
  '&', '©', '®', '™', '♥', '❤',
  '@', '+', '%', '$', '#', '€', '£', '¥',
  '🦄', '☀', '⭐', '★', '🎉',
])

const REPLACEMENT_PATTERN_CACHE = /* @__PURE__ */ new WeakMap<
  Readonly<Record<string, string>>,
  RegExp | null
>()

/**
 * Regex for removing special characters in strict mode
 */
export const ALPHANUMERIC_ONLY = (preserve: string = '') =>
  new RegExp(`[^a-zA-Z0-9${escapeCharacterClass(preserve)}]`, 'gu')

/**
 * Escape special regex characters
 */
export function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** Escape text for use inside a regular-expression character class. */
export function escapeCharacterClass(str: string): string {
  return escapeRegex(str).replace(/-/g, '\\-')
}

const CLEAR_REGEXP_INPUT = /^/

/**
 * Apply a replacement map atomically and treat replacement values literally.
 */
export function applyReplacements(
  input: string,
  replacements: Readonly<Record<string, string>>,
  pattern: RegExp | null = getReplacementPattern(replacements),
  transform?: (match: string, replacement: string) => string
): string {
  if (!pattern) {
    return input
  }

  try {
    return input.replace(pattern, match => {
      const replacement = replacements[match]
      if (replacement === undefined) {
        return match
      }

      return transform ? transform(match, replacement) : replacement
    })
  } finally {
    CLEAR_REGEXP_INPUT.test('')
  }
}

/**
 * Reuse patterns only for immutable maps so later key mutation cannot make a
 * cached expression stale.
 */
export function getReplacementPattern(
  replacements: Readonly<Record<string, string>>
): RegExp | null {
  if (!Object.isFrozen(replacements)) {
    return createReplacementPattern(replacements)
  }

  if (REPLACEMENT_PATTERN_CACHE.has(replacements)) {
    return REPLACEMENT_PATTERN_CACHE.get(replacements) ?? null
  }

  const pattern = createReplacementPattern(replacements)
  REPLACEMENT_PATTERN_CACHE.set(replacements, pattern)
  return pattern
}

/**
 * Compile a replacement map for repeated use.
 */
export function createReplacementPattern(
  replacements: Readonly<Record<string, string>>
): RegExp | null {
  const keys = Object.keys(replacements)

  if (keys.length === 0) {
    return null
  }

  if (keys.some(key => key.length === 0)) {
    throw new TypeError('Replacement keys must not be empty')
  }

  return new RegExp(
    keys
      .sort((left, right) => right.length - left.length)
      .map(escapeRegex)
      .join('|'),
    'gu'
  )
}
