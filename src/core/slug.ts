import type { SlugOptions } from '../types.js'
import { transliterate } from './transliterate.js'
import { separateWords } from './separator.js'
import { sanitize } from './sanitize.js'
import { escapeRegex } from '../utils/constants.js'

/**
 * Convert a string to a URL-safe slug
 *
 * @param input - String to slugify
 * @param options - Slugification options
 * @returns URL-safe slug
 *
 * @example
 * slug('Hello World')  // 'hello-world'
 * slug('Café München')  // 'cafe-munchen'
 * slug('I ♥ JavaScript', { separator: '_' })  // 'i_love_javascript'
 * slug('Hello World', { lowercase: false })  // 'Hello-World'
 */
export function slug(input: string, options: SlugOptions = {}): string {
  // Early return for empty strings
  if (!input || input.trim().length === 0) {
    return ''
  }

  const {
    separator = '-',
    lowercase = true,
    strict = false,
    trim = true,
    locale,
    preserve = [],
    remove,
    replacements = {},
    custom,
  } = options

  // 1. Add spaces around symbol-to-word characters for proper word boundaries
  // This ensures symbols like &, @, #, $, emoji etc. become separate words
  // Skip this in strict mode - symbols will be removed instead
  let result = input
  if (!strict) {
    const symbolsToWords = [
      '&', '©', '®', '™', '♥', '❤',
      '@', '+', '%', '$', '#', '€', '£', '¥',
      '🦄', '☀', '⭐', '★', '🎉',
    ]
    for (const symbol of symbolsToWords) {
      if (result.includes(symbol)) {
        result = result.replaceAll(symbol, ` ${symbol} `)
      }
    }
  }

  // 2. Transliterate (Unicode → ASCII)
  const transliterateOptions: any = { replacements }
  if (locale !== undefined) transliterateOptions.locale = locale
  if (custom !== undefined) transliterateOptions.custom = custom
  result = transliterate(result, transliterateOptions)

  // 3. Preserve leading/trailing separators if trim: false
  let leadingSep = ''
  let trailingSep = ''
  if (!trim) {
    // Detect leading separators
    const leadingMatch = result.match(/^[\s\-_./]+/)
    if (leadingMatch) leadingSep = leadingMatch[0]

    // Detect trailing separators
    const trailingMatch = result.match(/[\s\-_./]+$/)
    if (trailingMatch) trailingSep = trailingMatch[0]
  }

  // 4. Separate words (pass preserve to avoid splitting on preserved chars)
  const words = separateWords(result, preserve)

  // 5. Join with separators
  result = words.join(separator)

  // 6. Sanitize (remove unwanted chars)
  const sanitizeOptions: any = {
    preserve: [...preserve, separator],
    strict,
    replacements: {}, // Already applied in transliterate
  }
  if (remove !== undefined) sanitizeOptions.remove = remove
  result = sanitize(result, sanitizeOptions)

  // 7. Convert to lowercase
  if (lowercase) {
    result = locale
      ? result.toLocaleLowerCase(locale)
      : result.toLowerCase()
  }

  // 8. Collapse multiple consecutive separators (always)
  const escapedSep = escapeRegex(separator)
  result = result.replace(
    new RegExp(`${escapedSep}{2,}`, 'g'),
    separator
  )

  // 9. Trim leading/trailing separators (if enabled)
  if (trim) {
    result = result.replace(
      new RegExp(`^${escapedSep}+|${escapedSep}+$`, 'g'),
      ''
    )
  } else {
    // If trim is false, add back preserved leading/trailing separators
    if (leadingSep) {
      // Replace leading separators with the configured separator
      result = leadingSep.replace(/./g, separator) + result
    }
    if (trailingSep) {
      // Replace trailing separators with the configured separator
      result = result + trailingSep.replace(/./g, separator)
    }
  }

  return result
}
