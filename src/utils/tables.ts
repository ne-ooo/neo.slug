/**
 * Shared ASCII, Latin-1, Latin Extended-A, and semantic-symbol lookup tables.
 * Internal helper — not part of the public API surface.
 */

export const CHAR_OPAQUE = 0
export const CHAR_LOWER = 1
export const CHAR_UPPER = 2
export const CHAR_DIGIT = 3
export const CHAR_SEP_ALWAYS = 4
export const CHAR_NUL = 5
export const CHAR_DASH = 6
export const CHAR_DOT = 7
export const CHAR_UNDERSCORE = 8
export const CHAR_TILDE = 9
export const CHAR_SEMANTIC = 10

export const CHAR_TYPE_MASK = 0x0f
export const FLAG_EXISTING_SEP = 0x10

export const EMPTY_PRESERVE: readonly string[] = /* @__PURE__ */ Object.freeze([])

/**
 * 128-byte classification table for ASCII code units (0x00..0x7F).
 * Lower nibble stores the character type; bit 4 marks EXISTING_SEPARATOR chars.
 */
export const ASCII_CLASS: Uint8Array = /* @__PURE__ */ (() => {
  const table = new Uint8Array(128)

  table[0] = CHAR_NUL

  // ASCII whitespace (\t, \n, \v, \f, \r, ' ')
  table[9] = CHAR_SEP_ALWAYS | FLAG_EXISTING_SEP
  table[10] = CHAR_SEP_ALWAYS | FLAG_EXISTING_SEP
  table[11] = CHAR_SEP_ALWAYS | FLAG_EXISTING_SEP
  table[12] = CHAR_SEP_ALWAYS | FLAG_EXISTING_SEP
  table[13] = CHAR_SEP_ALWAYS | FLAG_EXISTING_SEP
  table[32] = CHAR_SEP_ALWAYS | FLAG_EXISTING_SEP

  // Slashes ('/', '\\')
  table[47] = CHAR_SEP_ALWAYS | FLAG_EXISTING_SEP
  table[92] = CHAR_SEP_ALWAYS | FLAG_EXISTING_SEP

  // Preservable URL-safe characters
  table[45] = CHAR_DASH | FLAG_EXISTING_SEP
  table[46] = CHAR_DOT | FLAG_EXISTING_SEP
  table[95] = CHAR_UNDERSCORE | FLAG_EXISTING_SEP
  table[126] = CHAR_TILDE

  // ASCII semantic symbols: #, $, %, &, +, @
  table[35] = CHAR_SEMANTIC
  table[36] = CHAR_SEMANTIC
  table[37] = CHAR_SEMANTIC
  table[38] = CHAR_SEMANTIC
  table[43] = CHAR_SEMANTIC
  table[64] = CHAR_SEMANTIC

  // Digits 0-9
  for (let code = 48; code <= 57; code++) {
    table[code] = CHAR_DIGIT
  }

  // Uppercase A-Z
  for (let code = 65; code <= 90; code++) {
    table[code] = CHAR_UPPER
  }

  // Lowercase a-z
  for (let code = 97; code <= 122; code++) {
    table[code] = CHAR_LOWER
  }

  return table
})()

/**
 * Exact transliteration table for Latin-1 supplement letters 0xC0..0xFF.
 * '.' marks unchanged non-ASCII characters (Ð, ×, Þ, ð, ÷, þ).
 * '*' marks 2-letter mappings (Å->Aa, Æ->Ae, ß->ss, å->aa, æ->ae).
 */
export const LATIN1_C0_FF =
  'AAAAA**CEEEEIIII.NOOOOO.OUUUUY.*aaaaa**ceeeeiiii.nooooo.ouuuuy.y'

/**
 * Exact transliteration table for Latin Extended-A 0x0100..0x017F.
 * '.' marks unchanged non-ASCII characters; every other entry is 1 ASCII letter.
 */
export const LATIN_EXT_A =
  'AaAaAaCcCcCcCcDdDdEeEeEeEeEeGgGgGgGgHh..IiIiIiIiIi..JjKk.LlLlLl..LlNnNnNn...OoOoOo..RrRrRrSsSsSsSsTtTt..UuUuUuUuUuUuWwYyYZzZzZz.'

/**
 * Romanian comma-below letters 0x0218..0x021B (Ș, ș, Ț, ț).
 */
export const ROMANIAN_0218_021B = 'SsTt'

/**
 * Return the 2-letter ASCII mapping for '*' entries in LATIN1_C0_FF.
 */
export function getLatin1MultiChar(code: number): string {
  switch (code) {
    case 0xc5:
      return 'Aa'
    case 0xc6:
      return 'Ae'
    case 0xdf:
      return 'ss'
    case 0xe5:
      return 'aa'
    default:
      return 'ae' // 0xE6
  }
}

/**
 * Return the ASCII semantic word for any BMP semantic symbol, or undefined.
 */
export function getBmpSemanticWord(code: number): string | undefined {
  switch (code) {
    case 35: // #
      return 'hash'
    case 36: // $
      return 'dollar'
    case 37: // %
      return 'percent'
    case 38: // &
      return 'and'
    case 43: // +
      return 'plus'
    case 64: // @
      return 'at'
    case 0xa3: // £
      return 'pound'
    case 0xa5: // ¥
      return 'yen'
    case 0xa9: // ©
      return 'c'
    case 0xae: // ®
      return 'r'
    case 0x20ac: // €
      return 'euro'
    case 0x2122: // ™
      return 'tm'
    case 0x2600: // ☀
      return 'sun'
    case 0x2605: // ★
      return 'star'
    case 0x2665: // ♥
      return 'love'
    case 0x2764: // ❤
      return 'love'
    case 0x2b50: // ⭐
      return 'star'
    default:
      return undefined
  }
}

/**
 * Return the ASCII semantic word for astral semantic symbols (🦄, 🎉), or undefined.
 */
export function getAstralSemanticWord(hi: number, lo: number): string | undefined {
  if (hi === 0xd83e && lo === 0xdd84) {
    return 'unicorn'
  }
  if (hi === 0xd83c && lo === 0xdf89) {
    return 'party'
  }
  return undefined
}

/**
 * True iff `code` is a Unicode whitespace character matching JS /\s/u for code >= 0x80.
 */
export function isUnicodeWhitespace(code: number): boolean {
  return (
    code === 0xa0
    || code === 0xfeff
    || code === 0x3000
    || code === 0x1680
    || (code >= 0x2000 && code <= 0x200a)
    || code === 0x2028
    || code === 0x2029
    || code === 0x202f
    || code === 0x205f
  )
}

/**
 * Browser-safe chunked ASCII decoder when Node's Buffer is unavailable.
 */
export function decodeAsciiFallback(buf: Uint8Array, len: number): string {
  if (len <= 8192) {
    return String.fromCharCode.apply(
      null,
      buf.subarray(0, len) as unknown as number[]
    )
  }

  let result = ''
  for (let offset = 0; offset < len; offset += 8192) {
    const end = offset + 8192 < len ? offset + 8192 : len
    result += String.fromCharCode.apply(
      null,
      buf.subarray(offset, end) as unknown as number[]
    )
  }
  return result
}

interface NodeBufferLike {
  toString(encoding: string, start?: number, end?: number): string
}

interface NodeBufferConstructor {
  (...args: unknown[]): unknown
  from(
    arrayBuffer: ArrayBufferLike,
    byteOffset?: number,
    length?: number
  ): NodeBufferLike
  isBuffer(value: unknown): boolean
}

/**
 * Create an ASCII decoder for a shared scratch buffer. Uses Node's Buffer
 * latin1 decoder only after verifying shared backing storage, otherwise falls
 * back to chunked String.fromCharCode.
 */
export function createAsciiDecoder(
  scratchBytes: Uint8Array,
  maybeBuffer: unknown
): (buf: Uint8Array, len: number) => string {
  if (
    typeof maybeBuffer === 'function'
    && typeof (maybeBuffer as { from?: unknown }).from === 'function'
    && typeof (maybeBuffer as { isBuffer?: unknown }).isBuffer === 'function'
  ) {
    const ctor = maybeBuffer as NodeBufferConstructor
    try {
      const scratchView = ctor.from(
        scratchBytes.buffer,
        scratchBytes.byteOffset,
        scratchBytes.byteLength
      )
      scratchBytes[0] = 97 // 'a'
      const sharesStorage =
        ctor.isBuffer(scratchView)
        && typeof scratchView.toString === 'function'
        && scratchView.toString('latin1', 0, 1) === 'a'
      scratchBytes[0] = 0
      if (sharesStorage) {
        return (buf: Uint8Array, len: number): string => {
          if (buf === scratchBytes) {
            return scratchView.toString('latin1', 0, len)
          }
          return ctor.from(buf.buffer, buf.byteOffset, len).toString('latin1')
        }
      }
    } catch {
      scratchBytes[0] = 0
    }
  }

  return decodeAsciiFallback
}
