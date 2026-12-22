import {
  ASCII_CLASS,
  CHAR_DIGIT,
  CHAR_LOWER,
  CHAR_UPPER,
  EMPTY_PRESERVE,
  FLAG_EXISTING_SEP,
  isUnicodeWhitespace,
} from '../utils/tables.js'

const LOCAL_CHAR_LOWER = CHAR_LOWER
const LOCAL_CHAR_UPPER = CHAR_UPPER
const LOCAL_CHAR_DIGIT = CHAR_DIGIT
const LOCAL_FLAG_EXISTING_SEP = FLAG_EXISTING_SEP

const PRESERVE_HYPHEN = 1
const PRESERVE_UNDERSCORE = 2
const PRESERVE_DOT = 4
const PRESERVE_SLASH = 8
const PRESERVE_BACKSLASH = 16

function getPreserveMask(preserve: Iterable<string>): number {
  let mask = 0

  for (const character of preserve) {
    if (character === '-') mask |= PRESERVE_HYPHEN
    else if (character === '_') mask |= PRESERVE_UNDERSCORE
    else if (character === '.') mask |= PRESERVE_DOT
    else if (character === '/') mask |= PRESERVE_SLASH
    else if (character === '\\') mask |= PRESERVE_BACKSLASH
  }

  return mask
}

function hasExistingSeparatorFrom(
  input: string,
  start: number,
  asciiClass: Uint8Array
): boolean {
  const len = input.length
  for (let i = start; i < len; i++) {
    const code = input.charCodeAt(i)
    if (code < 128) {
      if ((asciiClass[code]! & LOCAL_FLAG_EXISTING_SEP) !== 0) {
        return true
      }
    } else if (isUnicodeWhitespace(code)) {
      return true
    }
  }
  return false
}

/**
 * Separate words from a string
 *
 * Handles multiple patterns:
 * - Existing separators (spaces, hyphens, underscores, slashes, dots)
 * - camelCase → camel Case
 * - PascalCase → Pascal Case
 * - FOOBar → FOO Bar (consecutive caps)
 * - foo2Bar → foo 2 Bar (numbers)
 *
 * @param input - String to separate into words
 * @param preserve - Characters to preserve (not treat as separators)
 * @returns Array of words
 *
 * @example
 * separateWords('helloWorld')  // ['hello', 'World']
 * separateWords('foo-bar')  // ['foo', 'bar']
 * separateWords('hello.world', ['.'])  // ['hello.world']
 * separateWords('FOOBar')  // ['FOO', 'Bar']
 * separateWords('foo2Bar')  // ['foo', '2', 'Bar']
 */
export function separateWords(
  input: string,
  preserve: readonly string[] = EMPTY_PRESERVE
): string[] {
  if (!input || input.length === 0) {
    return []
  }

  if (typeof input !== 'string') {
    throw new TypeError('Expected input to be a string')
  }

  const asciiClass = ASCII_CLASS
  const len = input.length
  const preserveMask = preserve === EMPTY_PRESERVE ? 0 : getPreserveMask(preserve)
  const words: string[] = []

  // prevKind: 0 = other/none, 1 = lower, 2 = upper, 3 = digit
  let prevKind = 0
  let runUpper = 0
  let wordStart = -1
  let hasSep = false
  let camelSplit = false

  for (let i = 0; i < len; i++) {
    const code = input.charCodeAt(i)

    // Fast ASCII hot paths: lowercase, uppercase, space, digit
    if (code >= 97 && code <= 122) {
      if (wordStart === -1) {
        wordStart = i
      } else if (prevKind === LOCAL_CHAR_DIGIT) {
        words.push(input.slice(wordStart, i))
        wordStart = i
      } else if (runUpper >= 2 && !hasSep) {
        if (!camelSplit) {
          if (hasExistingSeparatorFrom(input, i + 1, asciiClass)) {
            hasSep = true
          } else {
            camelSplit = true
          }
        }
        if (camelSplit) {
          words.push(input.slice(wordStart, i - 1))
          wordStart = i - 1
        }
      }
      prevKind = LOCAL_CHAR_LOWER
      runUpper = 0
      continue
    }

    if (code >= 65 && code <= 90) {
      if (wordStart === -1) {
        wordStart = i
        runUpper = 1
      } else if (prevKind === LOCAL_CHAR_DIGIT) {
        words.push(input.slice(wordStart, i))
        wordStart = i
        runUpper = 1
      } else {
        if (prevKind === LOCAL_CHAR_LOWER && !hasSep) {
          if (!camelSplit) {
            if (hasExistingSeparatorFrom(input, i + 1, asciiClass)) {
              hasSep = true
            } else {
              camelSplit = true
            }
          }
          if (camelSplit) {
            words.push(input.slice(wordStart, i))
            wordStart = i
          }
        }
        runUpper = prevKind === LOCAL_CHAR_UPPER ? runUpper + 1 : 1
      }
      prevKind = LOCAL_CHAR_UPPER
      continue
    }

    if (code === 32) {
      if (wordStart !== -1) {
        words.push(input.slice(wordStart, i))
        wordStart = -1
      }
      hasSep = true
      prevKind = 0
      runUpper = 0
      continue
    }

    if (code >= 48 && code <= 57) {
      if (wordStart === -1) {
        wordStart = i
      } else if (prevKind === LOCAL_CHAR_LOWER || prevKind === LOCAL_CHAR_UPPER) {
        words.push(input.slice(wordStart, i))
        wordStart = i
      }
      prevKind = LOCAL_CHAR_DIGIT
      runUpper = 0
      continue
    }

    // Remaining ASCII separators, preserved separators, and Unicode whitespace
    let isSep = false
    if (code < 128) {
      if (code === 0) {
        isSep = true
      } else if ((asciiClass[code]! & LOCAL_FLAG_EXISTING_SEP) !== 0) {
        hasSep = true
        if (preserveMask === 0) {
          isSep = true
        } else if (code === 45) {
          isSep = (preserveMask & PRESERVE_HYPHEN) === 0
        } else if (code === 95) {
          isSep = (preserveMask & PRESERVE_UNDERSCORE) === 0
        } else if (code === 46) {
          isSep = (preserveMask & PRESERVE_DOT) === 0
        } else if (code === 47) {
          isSep = (preserveMask & PRESERVE_SLASH) === 0
        } else if (code === 92) {
          isSep = (preserveMask & PRESERVE_BACKSLASH) === 0
        } else {
          isSep = true
        }
      }
    } else if (isUnicodeWhitespace(code)) {
      isSep = true
      hasSep = true
    }

    if (isSep) {
      if (wordStart !== -1) {
        words.push(input.slice(wordStart, i))
        wordStart = -1
      }
    } else if (wordStart === -1) {
      wordStart = i
    }

    prevKind = 0
    runUpper = 0
  }

  if (wordStart !== -1) {
    words.push(input.slice(wordStart))
  }

  return words
}

/** Add a boundary between adjacent ASCII letters and numbers. */
export function separateNumberBoundaries(
  input: string,
  boundary: string
): string {
  const len = input.length
  if (len < 2 || boundary.length === 0) {
    return input
  }

  let out = ''
  let sliceStart = 0
  // prevType: 0 = other, 1 = letter, 2 = digit
  let prevType = 0

  for (let i = 0; i < len; i++) {
    const code = input.charCodeAt(i)
    let type = 0
    if (code >= 48 && code <= 57) {
      type = 2
    } else if ((code >= 65 && code <= 90) || (code >= 97 && code <= 122)) {
      type = 1
    }

    if (
      (prevType === 1 && type === 2)
      || (prevType === 2 && type === 1)
    ) {
      out += input.slice(sliceStart, i) + boundary
      sliceStart = i
    }

    prevType = type
  }

  if (sliceStart === 0) {
    return input
  }

  return out + input.slice(sliceStart)
}
