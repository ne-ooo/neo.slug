import type {
  SlugOptions,
} from '../types.js'
import { transliterate } from './transliterate.js'
import { separateNumberBoundaries, separateWords } from './separator.js'
import { sanitizeWithSafeMask } from './sanitize.js'
import {
  applyReplacements,
  EMPTY_REPLACEMENTS,
  escapeRegex,
  SEMANTIC_SYMBOLS,
} from '../utils/constants.js'
import {
  ASCII_CLASS,
  CHAR_DASH,
  CHAR_DOT,
  CHAR_NUL,
  CHAR_SEMANTIC,
  CHAR_SEP_ALWAYS,
  CHAR_TILDE,
  CHAR_TYPE_MASK,
  CHAR_UNDERSCORE,
  createAsciiDecoder,
  EMPTY_PRESERVE,
  FLAG_EXISTING_SEP,
  getAstralSemanticWord,
  getBmpSemanticWord,
  getLatin1MultiChar,
  isUnicodeWhitespace,
  LATIN1_C0_FF,
  LATIN_EXT_A,
  ROMANIAN_0218_021B,
} from '../utils/tables.js'

const LOCAL_CHAR_SEP_ALWAYS = CHAR_SEP_ALWAYS
const LOCAL_CHAR_NUL = CHAR_NUL
const LOCAL_CHAR_DASH = CHAR_DASH
const LOCAL_CHAR_DOT = CHAR_DOT
const LOCAL_CHAR_UNDERSCORE = CHAR_UNDERSCORE
const LOCAL_CHAR_TILDE = CHAR_TILDE
const LOCAL_CHAR_SEMANTIC = CHAR_SEMANTIC
const LOCAL_CHAR_TYPE_MASK = CHAR_TYPE_MASK
const LOCAL_FLAG_EXISTING_SEP = FLAG_EXISTING_SEP

const SEMANTIC_SYMBOL_CLASS = /* @__PURE__ */ (() =>
  `[${SEMANTIC_SYMBOLS.map(escapeRegex).join('')}]`)()
const SEMANTIC_SYMBOL_CANDIDATE = /* @__PURE__ */ new RegExp(SEMANTIC_SYMBOL_CLASS, 'u')
const SEMANTIC_SYMBOL_PATTERN = /* @__PURE__ */ new RegExp(SEMANTIC_SYMBOL_CLASS, 'gu')
const SYNTHETIC_BOUNDARY = '\0'
const CLEAR_REGEXP_INPUT = /^/
const PRESERVE_CHARACTERS = ['-', '.', '_', '~']
const PRESERVE_BY_MASK: string[][] = /* @__PURE__ */ Array.from(
  { length: 16 },
  (_, mask) => PRESERVE_CHARACTERS.filter(
    (_, index) => (mask & (1 << index)) !== 0
  )
)
const SEPARATOR_DOUBLES: Record<string, string> = {
  '-': '--',
  '.': '..',
  '_': '__',
  '~': '~~',
}
const SEPARATOR_RUNS: Record<string, RegExp> = {
  '-': /-+/g,
  '.': /\.+/g,
  '_': /_+/g,
  '~': /~+/g,
}
const EMPTY_SLUG_OPTIONS: SlugOptions =
  /* @__PURE__ */ Object.freeze(Object.create(null)) as SlugOptions

const SCRATCH_SIZE = 512
const SCRATCH_BYTES: Uint8Array = /* @__PURE__ */ new Uint8Array(SCRATCH_SIZE)

const decodeAscii = /* @__PURE__ */ createAsciiDecoder(
  SCRATCH_BYTES,
  (globalThis as { Buffer?: unknown }).Buffer
)

function ensureCapacity(buf: Uint8Array): Uint8Array {
  const next = new Uint8Array(buf.length * 2)
  next.set(buf)
  return next
}

function isWhitespaceOnly(input: string): boolean {
  const len = input.length
  for (let i = 0; i < len; i++) {
    const code = input.charCodeAt(i)
    if (code < 128) {
      if (code !== 32 && (code < 9 || code > 13)) {
        return false
      }
    } else if (!isUnicodeWhitespace(code)) {
      return false
    }
  }
  return true
}

function isEdgeSeparatorCode(code: number): boolean {
  if (code < 128) {
    return (
      code === 126
      || (ASCII_CLASS[code]! & LOCAL_FLAG_EXISTING_SEP) !== 0
    )
  }
  return isUnicodeWhitespace(code)
}

function findLeadingEdgeEnd(input: string): number {
  const len = input.length
  let end = 0
  while (end < len && isEdgeSeparatorCode(input.charCodeAt(end))) {
    end++
  }
  return end
}

function findTrailingEdgeStart(input: string, minIndex: number): number {
  let start = input.length
  while (start > minIndex && isEdgeSeparatorCode(input.charCodeAt(start - 1))) {
    start--
  }
  return start
}

function hasNonAscii(input: string): boolean {
  const len = input.length
  for (let i = 0; i < len; i++) {
    if (input.charCodeAt(i) >= 128) {
      return true
    }
  }
  return false
}

function getPreserveBit(character: string): number {
  return character === '-'
    ? 1
    : character === '.'
      ? 2
      : character === '_'
        ? 4
        : character === '~'
          ? 8
          : 0
}

function getSeparatorCode(separator: string): number {
  if (typeof separator !== 'string') {
    return -1
  }
  if (separator === '-') return 45
  if (separator === '_') return 95
  if (separator === '.') return 46
  if (separator === '~') return 126
  if (separator === '') return 0
  return -1
}

/**
 * Validate separator and preserve entries, returning `(sepCode << 4) | preserveMask`
 * to avoid per-call result object allocation.
 */
function validateAndNormalizeOptions(
  separator: string,
  preserve: readonly string[]
): number {
  const sepCode = getSeparatorCode(separator)
  if (sepCode < 0) {
    throw new TypeError(
      'separator must be empty or one URL-safe character: "-", ".", "_", or "~"'
    )
  }

  if (preserve === EMPTY_PRESERVE) {
    return sepCode << 4
  }

  let seen = 0
  const length = preserve.length

  for (let index = 0; index < length; index++) {
    const character = preserve[index]!
    const bit = getPreserveBit(character)

    if (bit === 0) {
      throw new TypeError(
        'preserve entries must be one URL-safe character: "-", ".", "_", or "~"'
      )
    }

    seen |= bit
  }

  return (sepCode << 4) | seen
}

/**
 * Scan ahead from `start` for an EXISTING_SEPARATOR char (/[\s\-_./\\]/).
 * Returns:
 *  1  if an existing separator is found,
 *  0  if none is found and all remaining chars are supported by slugFast,
 * -1  if an unsupported BMP char is found (caller must fall back to general path).
 */
function scanExistingSeparatorFrom(input: string, start: number): number {
  const asciiClass = ASCII_CLASS
  const len = input.length
  for (let i = start; i < len; i++) {
    const code = input.charCodeAt(i)
    if (code < 128) {
      if ((asciiClass[code]! & LOCAL_FLAG_EXISTING_SEP) !== 0) {
        return 1
      }
    } else if (code <= 0x17f) {
      if (code === 0xa0) {
        return 1
      }
    } else if (
      (code >= 0xd800 && code <= 0xdfff)
      || (code >= 0x2010 && code <= 0x2027)
      || (code >= 0x218 && code <= 0x21b)
      || getBmpSemanticWord(code) !== undefined
    ) {
      continue
    } else {
      return -1
    }
  }
  return 0
}

// Output previous emitted byte kind
const OUT_NONE = 0
const OUT_LETTER = 1
const OUT_DIGIT = 2
const OUT_PRESERVED = 3

// Raw post-transliteration previous kind (for camelCase / consecutive caps)
const RAW_OTHER = 0
const RAW_LOWER = 1
const RAW_UPPER = 2

/**
 * Single-pass (with bounded lookahead on first camelCase boundary) exact-parity
 * fast path for trim=true slugs without remove, custom, replacements, or locale.
 * Returns null if an unsupported BMP code unit or strict lone surrogate is hit.
 */
function slugFast(
  input: string,
  sepCode: number,
  lowercase: boolean,
  strict: boolean,
  preserveMask: number
): string | null {
  const asciiClass = ASCII_CLASS
  const latin1 = LATIN1_C0_FF
  const latinExtA = LATIN_EXT_A
  const romanian = ROMANIAN_0218_021B

  const len = input.length
  let buf = SCRATCH_BYTES
  let bufLen = SCRATCH_SIZE
  let outLen = 0

  let outPrev = OUT_NONE
  let pendingSep = false
  let rawPrev = RAW_OTHER
  let runUpper = 0
  let hasSep = false
  let camelSplit = false

  for (let i = 0; i < len; i++) {
    // At most 8 bytes (1 separator + 7-byte semantic word) can be written per iteration.
    if (outLen + 10 > bufLen) {
      buf = ensureCapacity(buf)
      bufLen = buf.length
    }

    let code = input.charCodeAt(i)

    // Fast ASCII hot cases (lowercase, uppercase, space, digit).
    // Keep camelCase / number-boundary rules in sync with the mapped-letter loop below.
    if (code >= 97 && code <= 122) {
      if (pendingSep) {
        if (sepCode !== 0) buf[outLen++] = sepCode
        pendingSep = false
      } else if (outPrev === OUT_DIGIT) {
        if (sepCode !== 0) buf[outLen++] = sepCode
      } else if (runUpper >= 2 && !hasSep) {
        if (!camelSplit) {
          const ahead = scanExistingSeparatorFrom(input, i + 1)
          if (ahead < 0) return null
          if (ahead > 0) hasSep = true
          else camelSplit = true
        }
        if (camelSplit && sepCode !== 0) {
          buf[outLen] = buf[outLen - 1]!
          buf[outLen - 1] = sepCode
          outLen++
        }
      }
      buf[outLen++] = code
      outPrev = OUT_LETTER
      rawPrev = RAW_LOWER
      runUpper = 0
      continue
    }

    if (code >= 65 && code <= 90) {
      if (pendingSep) {
        if (sepCode !== 0) buf[outLen++] = sepCode
        pendingSep = false
      } else if (outPrev === OUT_DIGIT) {
        if (sepCode !== 0) buf[outLen++] = sepCode
      } else if (rawPrev === RAW_LOWER && !hasSep) {
        if (!camelSplit) {
          const ahead = scanExistingSeparatorFrom(input, i + 1)
          if (ahead < 0) return null
          if (ahead > 0) hasSep = true
          else camelSplit = true
        }
        if (camelSplit && sepCode !== 0) {
          buf[outLen++] = sepCode
        }
      }
      buf[outLen++] = lowercase ? (code | 32) : code
      outPrev = OUT_LETTER
      runUpper = rawPrev === RAW_UPPER ? runUpper + 1 : 1
      rawPrev = RAW_UPPER
      continue
    }

    if (code === 32) {
      hasSep = true
      if (outLen > 0) pendingSep = true
      rawPrev = RAW_OTHER
      runUpper = 0
      continue
    }

    if (code >= 48 && code <= 57) {
      if (pendingSep) {
        if (sepCode !== 0) buf[outLen++] = sepCode
        pendingSep = false
      } else if (outPrev === OUT_LETTER) {
        if (sepCode !== 0) buf[outLen++] = sepCode
      }
      buf[outLen++] = code
      outPrev = OUT_DIGIT
      rawPrev = RAW_OTHER
      runUpper = 0
      continue
    }

    let semanticWord: string | undefined
    let mappedSecond = 0

    if (code < 128) {
      const type = asciiClass[code]! & LOCAL_CHAR_TYPE_MASK

      if (type === LOCAL_CHAR_SEP_ALWAYS) {
        hasSep = true
        if (outLen > 0) pendingSep = true
        rawPrev = RAW_OTHER
        runUpper = 0
        continue
      }

      if (type === LOCAL_CHAR_DASH || type === LOCAL_CHAR_DOT || type === LOCAL_CHAR_UNDERSCORE) {
        hasSep = true
        const bit = type === LOCAL_CHAR_DASH ? 1 : type === LOCAL_CHAR_DOT ? 2 : 4
        if ((preserveMask & bit) !== 0 && code !== sepCode) {
          if (pendingSep) {
            if (sepCode !== 0) buf[outLen++] = sepCode
            pendingSep = false
          }
          buf[outLen++] = code
          outPrev = OUT_PRESERVED
        } else if (outLen > 0) {
          pendingSep = true
        }
        rawPrev = RAW_OTHER
        runUpper = 0
        continue
      }

      if (type === LOCAL_CHAR_SEMANTIC) {
        if (strict) continue
        semanticWord = getBmpSemanticWord(code)
      } else if (type === LOCAL_CHAR_TILDE) {
        if (sepCode === 126) {
          if (outLen > 0) pendingSep = true
        } else if ((preserveMask & 8) !== 0) {
          if (pendingSep) {
            if (sepCode !== 0) buf[outLen++] = sepCode
            pendingSep = false
          }
          buf[outLen++] = 126
          outPrev = OUT_PRESERVED
        }
        rawPrev = RAW_OTHER
        runUpper = 0
        continue
      } else if (type === LOCAL_CHAR_NUL) {
        if (outLen > 0) pendingSep = true
        rawPrev = RAW_OTHER
        runUpper = 0
        continue
      } else {
        // CHAR_OPAQUE
        rawPrev = RAW_OTHER
        runUpper = 0
        continue
      }
    } else if (code <= 0xff) {
      if (code >= 0xc0) {
        const ch = latin1.charCodeAt(code - 0xc0)
        if (ch === 42) {
          const pair = getLatin1MultiChar(code)
          code = pair.charCodeAt(0)
          mappedSecond = pair.charCodeAt(1)
        } else if (ch !== 46) {
          code = ch
        } else {
          rawPrev = RAW_OTHER
          runUpper = 0
          continue
        }
      } else if (code === 0xa0) {
        hasSep = true
        if (outLen > 0) pendingSep = true
        rawPrev = RAW_OTHER
        runUpper = 0
        continue
      } else {
        semanticWord = getBmpSemanticWord(code)
        if (semanticWord === undefined) {
          rawPrev = RAW_OTHER
          runUpper = 0
          continue
        }
      }
    } else if (code <= 0x17f) {
      const ch = latinExtA.charCodeAt(code - 0x100)
      if (ch !== 46) {
        code = ch
      } else {
        rawPrev = RAW_OTHER
        runUpper = 0
        continue
      }
    } else if (code >= 0x2010 && code <= 0x2027) {
      // Common typographic punctuation (dashes, curly quotes, ellipsis, bullets)
      rawPrev = RAW_OTHER
      runUpper = 0
      continue
    } else if (code >= 0x218 && code <= 0x21b) {
      code = romanian.charCodeAt(code - 0x218)
    } else if (code >= 0xd800 && code <= 0xdfff) {
      if (code <= 0xdbff && i + 1 < len) {
        const lo = input.charCodeAt(i + 1)
        if (lo >= 0xdc00 && lo <= 0xdfff) {
          semanticWord = getAstralSemanticWord(code, lo)
          i++
          if (semanticWord === undefined) {
            rawPrev = RAW_OTHER
            runUpper = 0
            continue
          }
        } else {
          // Lone high surrogate: strict symbol deletion could join a split pair.
          if (strict) return null
          rawPrev = RAW_OTHER
          runUpper = 0
          continue
        }
      } else {
        if (strict) return null
        rawPrev = RAW_OTHER
        runUpper = 0
        continue
      }
    } else {
      semanticWord = getBmpSemanticWord(code)
      if (semanticWord === undefined) {
        return null
      }
    }

    if (semanticWord !== undefined) {
      if (!strict) {
        const wordLen = semanticWord.length
        if (outLen > 0 && sepCode !== 0) {
          buf[outLen++] = sepCode
        }
        for (let j = 0; j < wordLen; j++) {
          buf[outLen++] = semanticWord.charCodeAt(j)
        }
        outPrev = OUT_LETTER
        pendingSep = true
        rawPrev = RAW_OTHER
        runUpper = 0
      }
      continue
    }

    // Emit 1 or 2 mapped ASCII letters (code, and optional mappedSecond).
    // Mirrors the ASCII letter emission rules above.
    for (let mc = code; mc !== 0; mc = mappedSecond, mappedSecond = 0) {
      if (mc <= 90) {
        if (pendingSep) {
          if (sepCode !== 0) buf[outLen++] = sepCode
          pendingSep = false
        } else if (outPrev === OUT_DIGIT) {
          if (sepCode !== 0) buf[outLen++] = sepCode
        } else if (rawPrev === RAW_LOWER && !hasSep) {
          if (!camelSplit) {
            const ahead = scanExistingSeparatorFrom(input, i + 1)
            if (ahead < 0) return null
            if (ahead > 0) hasSep = true
            else camelSplit = true
          }
          if (camelSplit && sepCode !== 0) {
            buf[outLen++] = sepCode
          }
        }
        buf[outLen++] = lowercase ? (mc | 32) : mc
        outPrev = OUT_LETTER
        runUpper = rawPrev === RAW_UPPER ? runUpper + 1 : 1
        rawPrev = RAW_UPPER
      } else {
        if (pendingSep) {
          if (sepCode !== 0) buf[outLen++] = sepCode
          pendingSep = false
        } else if (outPrev === OUT_DIGIT) {
          if (sepCode !== 0) buf[outLen++] = sepCode
        } else if (runUpper >= 2 && !hasSep) {
          if (!camelSplit) {
            const ahead = scanExistingSeparatorFrom(input, i + 1)
            if (ahead < 0) return null
            if (ahead > 0) hasSep = true
            else camelSplit = true
          }
          if (camelSplit && sepCode !== 0) {
            buf[outLen] = buf[outLen - 1]!
            buf[outLen - 1] = sepCode
            outLen++
          }
        }
        buf[outLen++] = mc
        outPrev = OUT_LETTER
        rawPrev = RAW_LOWER
        runUpper = 0
      }
    }
  }

  if (outLen === 0) {
    return ''
  }

  // Never return path traversal tokens '.' or '..'
  if (
    buf[0] === 46
    && (outLen === 1 || (outLen === 2 && buf[1] === 46))
  ) {
    return ''
  }

  return decodeAscii(buf, outLen)
}

function applyRemove(input: string, remove: RegExp): string {
  const lastIndex = remove.lastIndex
  try {
    return input.replace(remove, SYNTHETIC_BOUNDARY)
  } finally {
    CLEAR_REGEXP_INPUT.test('')
    // String#replace mutates lastIndex for sticky expressions. Restore the
    // caller's state so repeated calls with the same options are deterministic.
    if (!Object.is(remove.lastIndex, lastIndex)) {
      remove.lastIndex = lastIndex
    }
  }
}

function collapseSeparator(input: string, separator: string): string {
  if (separator.length === 0) {
    return input
  }

  if (!input.includes(SEPARATOR_DOUBLES[separator]!)) {
    return input
  }

  const collapsed = input.replace(SEPARATOR_RUNS[separator]!, separator)
  CLEAR_REGEXP_INPUT.test('')
  return collapsed
}

function trimSeparator(input: string, separator: string): string {
  if (separator.length === 0) {
    return input
  }

  let start = 0
  let end = input.length

  while (input[start] === separator) {
    start++
  }

  while (end > start && input[end - 1] === separator) {
    end--
  }

  return input.slice(start, end)
}

function restoreEdge(
  input: string,
  separator: string,
  preserve: readonly string[]
): string {
  let result = ''
  for (const character of input) {
    result += preserve.includes(character) ? character : separator
  }
  return result
}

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
export function slug(
  input: string,
  options: SlugOptions = EMPTY_SLUG_OPTIONS
): string {
  let separator = '-'
  let lowercase = true
  let strict = false
  let trim = true
  let locale: string | undefined
  let remove: RegExp | undefined
  let replacements: Record<string, string> = EMPTY_REPLACEMENTS
  let custom: ((input: string) => string) | undefined
  let sepCode = 45
  let preserveMask = 0

  if (options === EMPTY_SLUG_OPTIONS) {
    if (input.length === 0) {
      return ''
    }
    if (typeof input === 'string') {
      const fast = slugFast(input, 45, true, false, 0)
      if (fast !== null) {
        return fast
      }
    }
  } else {
    let preserve: readonly string[] = EMPTY_PRESERVE
    ;({
      separator = '-',
      lowercase = true,
      strict = false,
      trim = true,
      locale,
      preserve = EMPTY_PRESERVE,
      remove,
      replacements = EMPTY_REPLACEMENTS,
      custom,
    } = options)

    const packed = validateAndNormalizeOptions(separator, preserve)
    sepCode = packed >>> 4
    preserveMask = packed & 0x0f

    // Early return for empty strings
    if (input.length === 0) {
      return ''
    }

    // Fast single-pass path when no custom/remove/replacements/locale and trim is enabled
    if (
      typeof input === 'string'
      && trim
      && !remove
      && typeof custom !== 'function'
      && replacements === EMPTY_REPLACEMENTS
      && !locale
    ) {
      const fast = slugFast(
        input,
        sepCode,
        Boolean(lowercase),
        Boolean(strict),
        preserveMask
      )
      if (fast !== null) {
        return fast
      }
    }
  }

  // Use private canonical storage so later user code cannot change the values
  // observed during validation. There are only 16 valid combinations.
  const normalizedPreserve = PRESERVE_BY_MASK[preserveMask]!

  if (typeof input === 'string' && isWhitespaceOnly(input)) {
    return ''
  }

  // Synthetic boundaries use a control marker that separateWords always
  // consumes. This keeps them distinct from literal input edge characters.
  let leadingSep = ''
  let trailingSep = ''

  // Apply explicit removals to the raw input. A removed character is a word
  // boundary so adjacent words do not merge.
  let result = remove ? applyRemove(input, remove) : input

  // 1. Give custom logic the unmodified text (after explicit removals), then
  // apply replacements atomically. Replacement values still go through the
  // built-in transliterator, and matches containing semantic symbols remain
  // word boundaries.
  if (typeof custom === 'function') {
    result = custom(result)
  }

  if (replacements !== EMPTY_REPLACEMENTS) {
    result = applyReplacements(
      result,
      replacements,
      undefined,
      (match, replacement) => {
        const value = transliterate(replacement)
        return SEMANTIC_SYMBOL_CANDIDATE.test(match)
          ? `${SYNTHETIC_BOUNDARY}${value}${SYNTHETIC_BOUNDARY}`
          : value
      }
    )
    CLEAR_REGEXP_INPUT.test('')
  }

  // Capture literal processed edges before built-in symbol handling adds more
  // synthetic boundaries. Scanning backwards avoids regex backtracking on
  // internal separator runs and prevents overlap for separator-only input.
  if (!trim && typeof result === 'string') {
    const leadingEnd = findLeadingEdgeEnd(result)
    if (leadingEnd > 0) {
      leadingSep = result.slice(0, leadingEnd)
    }

    const trailingStart = findTrailingEdgeStart(result, leadingEnd)
    if (trailingStart < result.length) {
      trailingSep = result.slice(trailingStart)
    }
  }

  // 2. Add spaces around remaining built-in symbol-to-word characters. Strict
  // mode removes symbols that explicit replacements did not consume.
  if (SEMANTIC_SYMBOL_CANDIDATE.test(result)) {
    result = result.replace(
      SEMANTIC_SYMBOL_PATTERN,
      symbol => strict
        ? ''
        : `${SYNTHETIC_BOUNDARY}${symbol}${SYNTHETIC_BOUNDARY}`
    )
    CLEAR_REGEXP_INPUT.test('')
  }

  // 3. Apply built-in transliteration (Unicode → ASCII).
  result = transliterate(result)

  // 4. Remove all processed edge separators when trim is false. Literal input
  // edges are restored later; this also discards synthetic boundary spaces.
  if (!trim && typeof result === 'string') {
    const leadingEnd = findLeadingEdgeEnd(result)
    const trailingStart = findTrailingEdgeStart(result, leadingEnd)
    if (leadingEnd > 0 || trailingStart < result.length) {
      result = result.slice(leadingEnd, trailingStart)
    }
  }

  // 5. Separate words (pass preserve to avoid splitting on preserved chars)
  const words = separateWords(result, normalizedPreserve)

  // 6. Join with separators
  result = words.join(separator)

  // 7. Convert to lowercase before final sanitization. Locale-aware casing can
  // create new Unicode characters (for example I -> ı in Turkish).
  if (lowercase) {
    result = locale
      ? result.toLocaleLowerCase(locale)
      : result.toLowerCase()

    if (locale && hasNonAscii(result)) {
      result = transliterate(result)
    }
  }

  // 8. Sanitize (remove unwanted chars)
  const sanitizeMask = separator.length === 0
    ? preserveMask
    : preserveMask | getPreserveBit(separator)
  const beforeSanitize = result
  result = sanitizeWithSafeMask(result, sanitizeMask, Boolean(strict))

  // Sanitization can reveal a new letter-number boundary (for example a!1).
  // Reapply only number boundaries so punctuation inside names remains literal.
  if (result !== beforeSanitize) {
    result = separateNumberBoundaries(result, separator)
  }

  // 9. Collapse multiple consecutive separators (always)
  result = collapseSeparator(result, separator)

  // 10. Trim leading/trailing separators (if enabled)
  if (trim) {
    result = trimSeparator(result, separator)
  } else {
    // If trim is false, add back preserved leading/trailing separators
    if (leadingSep) {
      result = restoreEdge(leadingSep, separator, normalizedPreserve) + result
    }
    if (trailingSep) {
      result += restoreEdge(trailingSep, separator, normalizedPreserve)
    }
  }

  // A slug can be used as a path segment. Never return traversal tokens.
  if (result === '.' || result === '..') {
    return ''
  }

  return result
}
