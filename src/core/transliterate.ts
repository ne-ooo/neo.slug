import type { TransliterateOptions } from '../types.js'
import {
  applyReplacements,
  EMPTY_REPLACEMENTS,
} from '../utils/constants.js'
import {
  ASCII_CLASS,
  CHAR_SEMANTIC,
  CHAR_TYPE_MASK,
  getAstralSemanticWord,
  getBmpSemanticWord,
  getLatin1MultiChar,
  LATIN1_C0_FF,
  LATIN_EXT_A,
  ROMANIAN_0218_021B,
} from '../utils/tables.js'

const LOCAL_CHAR_SEMANTIC = CHAR_SEMANTIC
const LOCAL_CHAR_TYPE_MASK = CHAR_TYPE_MASK
const ASCII_NEEDS_TRANSLITERATE = /[&@+%$#\u0080-\uFFFF]/
const CLEAR_REGEXP_INPUT = /^/
const EMPTY_TRANSLITERATE_OPTIONS: TransliterateOptions =
  /* @__PURE__ */ Object.freeze(Object.create(null)) as TransliterateOptions

function stripCombiningDiacritics(input: string): string {
  const len = input.length
  let out = ''
  let sliceStart = 0

  for (let i = 0; i < len; i++) {
    const code = input.charCodeAt(i)
    if (code >= 0x0300 && code <= 0x036f) {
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

function transliterateBuiltIn(input: string): string {
  const len = input.length

  // On longer pure-ASCII strings, V8's SIMD regex check skips the JS loop
  // entirely; non-matching .test() does not populate RegExp.input.
  if (len >= 64) {
    if (!ASCII_NEEDS_TRANSLITERATE.test(input)) {
      return input
    }
    CLEAR_REGEXP_INPUT.test('')
  }

  const asciiClass = ASCII_CLASS
  const latin1 = LATIN1_C0_FF
  const latinExtA = LATIN_EXT_A
  const romanian = ROMANIAN_0218_021B
  let out = ''
  let sliceStart = 0
  let needsNfd = false

  for (let i = 0; i < len; i++) {
    const code = input.charCodeAt(i)

    if (code < 128) {
      if ((asciiClass[code]! & LOCAL_CHAR_TYPE_MASK) === LOCAL_CHAR_SEMANTIC) {
        if (sliceStart < i) {
          out += input.slice(sliceStart, i)
        }
        out += getBmpSemanticWord(code)!
        sliceStart = i + 1
      }
      continue
    }

    let replacement: string | undefined

    if (code <= 0xff) {
      if (code >= 0xc0) {
        const mapped = latin1[code - 0xc0]!
        if (mapped === '*') {
          replacement = getLatin1MultiChar(code)
        } else if (mapped !== '.') {
          replacement = mapped
        }
      } else {
        replacement = getBmpSemanticWord(code)
      }
    } else if (code <= 0x17f) {
      const mapped = latinExtA[code - 0x100]!
      if (mapped !== '.') {
        replacement = mapped
      }
    } else if (code >= 0x218 && code <= 0x21b) {
      replacement = romanian[code - 0x218]!
    } else if (code >= 0xd800 && code <= 0xdbff && i + 1 < len) {
      const astral = getAstralSemanticWord(code, input.charCodeAt(i + 1))
      if (astral !== undefined) {
        if (sliceStart < i) {
          out += input.slice(sliceStart, i)
        }
        out += astral
        i++
        sliceStart = i + 1
        continue
      }
      needsNfd = true
      continue
    } else {
      replacement = getBmpSemanticWord(code)
      if (replacement === undefined) {
        needsNfd = true
        continue
      }
    }

    if (replacement !== undefined) {
      if (sliceStart < i) {
        out += input.slice(sliceStart, i)
      }
      out += replacement
      sliceStart = i + 1
    }
  }

  let result = sliceStart === 0
    ? input
    : sliceStart < len
      ? out + input.slice(sliceStart)
      : out

  if (needsNfd) {
    result = stripCombiningDiacritics(result.normalize('NFD'))
  }

  return result
}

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

  // Preserve runtime parity for non-string inputs outside TypeScript's contract.
  if (typeof result !== 'string') {
    return result
  }

  // 3+4. Apply built-in replacements and NFD diacritic removal.
  return transliterateBuiltIn(result)
}
