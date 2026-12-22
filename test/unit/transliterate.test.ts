import { describe, it, expect } from 'vitest'
import { transliterate } from '../../src/core/transliterate.js'
import { DEFAULT_REPLACEMENTS } from '../../src/utils/constants.js'

describe('transliterate()', () => {
  it('should expose an immutable default replacement map', () => {
    expect(Object.isFrozen(DEFAULT_REPLACEMENTS)).toBe(true)
  })

  describe('diacritics (NFD normalization)', () => {
    it('should remove acute accents', () => {
      expect(transliterate('café')).toBe('cafe')
      expect(transliterate('résumé')).toBe('resume')
      expect(transliterate('José')).toBe('Jose')
    })

    it('should remove grave accents', () => {
      expect(transliterate('après')).toBe('apres')
      expect(transliterate('très')).toBe('tres')
    })

    it('should remove circumflex', () => {
      expect(transliterate('château')).toBe('chateau')
      expect(transliterate('hôtel')).toBe('hotel')
    })

    it('should remove tilde', () => {
      expect(transliterate('niño')).toBe('nino')
      expect(transliterate('mañana')).toBe('manana')
    })

    it('should remove umlaut', () => {
      expect(transliterate('naïve')).toBe('naive')
      expect(transliterate('Zoë')).toBe('Zoe')
    })
  })

  describe('Germanic characters', () => {
    it('should handle German umlauts', () => {
      expect(transliterate('München')).toBe('Munchen')
      expect(transliterate('Zürich')).toBe('Zurich')
      expect(transliterate('Köln')).toBe('Koln')
    })

    it('should handle German ß', () => {
      expect(transliterate('Straße')).toBe('Strasse')
      expect(transliterate('groß')).toBe('gross')
    })

    it('should preserve case for capitals', () => {
      expect(transliterate('Ä')).toBe('A')
      expect(transliterate('Ö')).toBe('O')
      expect(transliterate('Ü')).toBe('U')
    })
  })

  describe('Nordic characters', () => {
    it('should handle Swedish/Norwegian/Danish å', () => {
      expect(transliterate('Malmö')).toBe('Malmo')
      expect(transliterate('Ålborg')).toBe('Aalborg')
    })

    it('should handle æ', () => {
      expect(transliterate('Søren')).toBe('Soren')
      expect(transliterate('æther')).toBe('aether')
    })

    it('should handle ø', () => {
      expect(transliterate('Øyvind')).toBe('Oyvind')
      expect(transliterate('København')).toBe('Kobenhavn')
    })
  })

  describe('Polish characters', () => {
    it('should handle ł', () => {
      expect(transliterate('Łódź')).toBe('Lodz')
      expect(transliterate('Polski')).toBe('Polski')
    })

    it('should handle special Polish characters', () => {
      expect(transliterate('ą')).toBe('a')
      expect(transliterate('ć')).toBe('c')
      expect(transliterate('ę')).toBe('e')
      expect(transliterate('ń')).toBe('n')
      expect(transliterate('ó')).toBe('o')
      expect(transliterate('ś')).toBe('s')
      expect(transliterate('ź')).toBe('z')
      expect(transliterate('ż')).toBe('z')
    })
  })

  describe('Czech characters', () => {
    it('should handle Czech special characters', () => {
      expect(transliterate('č')).toBe('c')
      expect(transliterate('ď')).toBe('d')
      expect(transliterate('ě')).toBe('e')
      expect(transliterate('ň')).toBe('n')
      expect(transliterate('ř')).toBe('r')
      expect(transliterate('š')).toBe('s')
      expect(transliterate('ť')).toBe('t')
      expect(transliterate('ů')).toBe('u')
      expect(transliterate('ž')).toBe('z')
    })
  })

  describe('Turkish characters', () => {
    it('should handle Turkish special characters', () => {
      expect(transliterate('İstanbul')).toBe('Istanbul')
      expect(transliterate('Ankara')).toBe('Ankara')
      expect(transliterate('ğ')).toBe('g')
      expect(transliterate('ş')).toBe('s')
    })
  })

  describe('currency symbols', () => {
    it('should replace common currency symbols', () => {
      expect(transliterate('€')).toBe('euro')
      expect(transliterate('£')).toBe('pound')
      expect(transliterate('¥')).toBe('yen')
      expect(transliterate('$')).toBe('dollar')
    })

    it('should handle currencies in context', () => {
      expect(transliterate('Price: €100')).toBe('Price: euro100')
      expect(transliterate('$50 or £40')).toBe('dollar50 or pound40')
    })
  })

  describe('common symbols', () => {
    it('should replace ampersand', () => {
      expect(transliterate('Tom & Jerry')).toBe('Tom and Jerry')
      expect(transliterate('Rock & Roll')).toBe('Rock and Roll')
    })

    it('should replace @ symbol', () => {
      expect(transliterate('email@example.com')).toBe('emailatexample.com')
    })

    it('should replace copyright/trademark', () => {
      expect(transliterate('©')).toBe('c')
      expect(transliterate('®')).toBe('r')
      expect(transliterate('™')).toBe('tm')
    })

    it('should replace math symbols', () => {
      expect(transliterate('+')).toBe('plus')
      expect(transliterate('%')).toBe('percent')
      expect(transliterate('#')).toBe('hash')
    })
  })

  describe('emoji', () => {
    it('should replace common emoji', () => {
      expect(transliterate('I ♥ Dogs')).toBe('I love Dogs')
      expect(transliterate('❤')).toBe('love')
    })

    it('should replace emoji to words', () => {
      expect(transliterate('🦄')).toBe('unicorn')
      expect(transliterate('☀')).toBe('sun')
      expect(transliterate('⭐')).toBe('star')
      expect(transliterate('🎉')).toBe('party')
    })
  })

  describe('custom replacements', () => {
    it('should apply custom replacements', () => {
      expect(transliterate('foo', { replacements: { 'f': 'b' } })).toBe('boo')
      expect(transliterate('hello', { replacements: { 'l': 'r' } })).toBe('herro')
    })

    it('should apply multiple custom replacements', () => {
      expect(transliterate('abc', {
        replacements: { 'a': '1', 'b': '2', 'c': '3' },
      })).toBe('123')
    })

    it('should apply custom replacements atomically', () => {
      expect(transliterate('ab', {
        replacements: { 'a': 'b', 'b': 'c' },
      })).toBe('bc')
    })

    it('should treat replacement values literally', () => {
      expect(transliterate('foo', {
        replacements: { 'f': '$&' },
      })).toBe('dollarandoo')
    })

    it('should reject empty replacement keys', () => {
      expect(() => transliterate('foo', {
        replacements: { '': 'x' },
      })).toThrow(/must not be empty/)
    })

    it('should apply custom before default replacements', () => {
      expect(transliterate('€', { replacements: { '€': 'EURO' } })).toBe('EURO')
    })
  })

  describe('custom function', () => {
    it('should apply custom transliteration function', () => {
      expect(transliterate('hello', {
        custom: (s) => s.toUpperCase(),
      })).toBe('HELLO')
    })

    it('should apply custom function before replacements', () => {
      expect(transliterate('hello', {
        custom: (s) => s.replace('h', 'H'),
      })).toBe('Hello')
    })

    it('should allow custom CJK handling', () => {
      // User can provide their own CJK transliteration
      expect(transliterate('日本', {
        custom: () => 'nihon',
      })).toBe('nihon')
    })
  })

  describe('edge cases', () => {
    it('should handle empty strings', () => {
      expect(transliterate('')).toBe('')
    })

    it('should handle ASCII-only strings', () => {
      expect(transliterate('hello world')).toBe('hello world')
      expect(transliterate('123')).toBe('123')
    })

    it('should handle mixed content', () => {
      expect(transliterate('Café München ♥')).toBe('Cafe Munchen love')
    })

    it('should preserve spaces and basic punctuation', () => {
      expect(transliterate('Hello, World!')).toBe('Hello, World!')
    })

    it('should handle Romanian, unchanged Latin-1/Ext-A, astral emoji, and decomposed combining marks', () => {
      expect(transliterate('ȘșȚț')).toBe('SsTt')
      expect(transliterate('Ð×þ¡Ħ')).toBe('Ð×þ¡Ħ')
      expect(transliterate('🚀')).toBe('🚀')
      expect(transliterate('x🦄')).toBe('xunicorn')
      expect(transliterate('e\u0301 a\u030a')).toBe('e a')
      expect(transliterate('a'.repeat(200))).toBe('a'.repeat(200))
      expect(transliterate(`${'a'.repeat(100)}e\u0301`)).toBe(`${'a'.repeat(100)}e`)
      expect(RegExp.input).toBe('')
      expect(transliterate(null as unknown as string)).toBe(null)
      expect(transliterate(42 as unknown as string)).toBe(42)

      const proto = Object.prototype as Record<string, unknown>
      proto['custom'] = () => 'polluted'
      try {
        expect(transliterate('café')).toBe('cafe')
      } finally {
        delete proto['custom']
      }
    })
  })
})
