import { describe, it, expect } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { runInNewContext } from 'node:vm'
import { slug } from '../../src/core/slug.js'
import { createAsciiDecoder, decodeAsciiFallback } from '../../src/utils/tables.js'

describe('slug()', () => {
  describe('basic conversions', () => {
    it('should convert spaces to hyphens', () => {
      expect(slug('Hello World')).toBe('hello-world')
      expect(slug('foo bar baz')).toBe('foo-bar-baz')
    })

    it('should handle empty strings', () => {
      expect(slug('')).toBe('')
      expect(slug('   ')).toBe('')
    })

    it('should convert special symbol characters to words', () => {
      expect(slug('Hello@World!')).toBe('hello-at-world')
      expect(slug('Hello#World')).toBe('hello-hash-world')
      expect(slug('Hello%World')).toBe('hello-percent-world')
    })

    it('should handle multiple spaces', () => {
      expect(slug('Hello   World')).toBe('hello-world')
      expect(slug('Hello  \t  World')).toBe('hello-world')
    })

    it('should trim leading/trailing spaces', () => {
      expect(slug('  Hello World  ')).toBe('hello-world')
      expect(slug('\nHello World\n')).toBe('hello-world')
    })

    it('should handle already slugified strings', () => {
      expect(slug('hello-world')).toBe('hello-world')
      expect(slug('foo-bar-baz')).toBe('foo-bar-baz')
    })

    it('should collapse consecutive separators', () => {
      expect(slug('hello--world')).toBe('hello-world')
      expect(slug('hello---world')).toBe('hello-world')
      expect(slug('hello----world')).toBe('hello-world')
    })
  })

  describe('separator option', () => {
    it('should use custom separator', () => {
      expect(slug('Hello World', { separator: '_' })).toBe('hello_world')
      expect(slug('Hello World', { separator: '.' })).toBe('hello.world')
      expect(slug('Hello World', { separator: '~' })).toBe('hello~world')
      expect(slug('Hello World', { separator: '' })).toBe('helloworld')
    })

    it('should reject separators that are unsafe in URL path segments', () => {
      expect(() => slug('Hello World', { separator: '/' })).toThrow(/URL-safe/)
      expect(() => slug('Hello World', { separator: 'a' })).toThrow(/URL-safe/)
      expect(() => slug('Hello World', { separator: '--' })).toThrow(/URL-safe/)
    })

    it('should reject coercible non-string separators', () => {
      const separator = {
        toString: () => '/',
      } as unknown as string
      expect(() => slug('Hello World', { separator })).toThrow(/URL-safe/)
    })

    it('should trim custom separators', () => {
      expect(slug('  Hello World  ', { separator: '_' })).toBe('hello_world')
      expect(slug('__Hello World__', { separator: '_' })).toBe('hello_world')
    })

    it('should collapse custom separators', () => {
      expect(slug('hello__world', { separator: '_' })).toBe('hello_world')
      expect(slug('hello___world', { separator: '_' })).toBe('hello_world')
    })
  })

  describe('lowercase option', () => {
    it('should preserve case when lowercase: false', () => {
      expect(slug('Hello World', { lowercase: false })).toBe('Hello-World')
      expect(slug('HELLO WORLD', { lowercase: false })).toBe('HELLO-WORLD')
      expect(slug('HeLLo WoRLd', { lowercase: false })).toBe('HeLLo-WoRLd')
    })

    it('should lowercase by default', () => {
      expect(slug('Hello World')).toBe('hello-world')
      expect(slug('HELLO WORLD')).toBe('hello-world')
    })
  })

  describe('strict option', () => {
    it('should remove all non-alphanumeric in strict mode', () => {
      expect(slug('Hello@World.com', { strict: true })).toBe('helloworld-com')
      expect(slug('foo#bar$baz', { strict: true })).toBe('foobarbaz')
    })

    it('should preserve separator in strict mode', () => {
      expect(slug('Hello World', { strict: true })).toBe('hello-world')
      expect(slug('Hello_World', { strict: true, separator: '_' })).toBe('hello_world')
    })

    it('should allow non-strict mode (default)', () => {
      expect(slug('Hello@World')).toBe('hello-at-world')  // @ becomes 'at' with separator
      expect(slug('Hello#World')).toBe('hello-hash-world')  // # becomes 'hash' with separator
    })
  })

  describe('trim option', () => {
    it('should trim separators by default', () => {
      expect(slug('-Hello World-')).toBe('hello-world')
      expect(slug('--Hello World--')).toBe('hello-world')
    })

    it('should not trim when trim: false', () => {
      expect(slug('-Hello World-', { trim: false })).toBe('-hello-world-')
      expect(slug('--Hello World--', { trim: false })).toBe('--hello-world--')
    })

    it('should preserve edge separators exactly once', () => {
      expect(slug('--', { trim: false })).toBe('--')
      expect(slug('--Hello--', { trim: false, preserve: ['-'] }))
        .toBe('--hello--')
    })

    it('should preserve all supported edge separator styles', () => {
      expect(slug('\\Hello\\', { trim: false })).toBe('-hello-')
      expect(slug('~~Hello~~', { separator: '~', trim: false }))
        .toBe('~~hello~~')
    })

    it('should restore literal edges without synthetic boundaries', () => {
      expect(slug('-@foo', { trim: false })).toBe('-at-foo')
      expect(slug('A&B', {
        trim: false,
        replacements: { 'A&B': 'company' },
      })).toBe('company')
    })

    it('should keep explicitly preserved edge characters literal', () => {
      expect(slug('_Hello_', { preserve: ['_'], trim: false }))
        .toBe('_hello_')
    })

    it('should not restore edge characters consumed by replacements', () => {
      expect(slug('-Hello-', {
        trim: false,
        replacements: { '-': '' },
      })).toBe('hello')
    })

    it('should normalize duplicate preserve entries before edge restoration', { timeout: 500 }, () => {
      const edge = '-'.repeat(50_000)
      const preserve = Array<string>(50_000).fill('.')
      expect(slug(`${edge}Hello`, { preserve, trim: false }))
        .toBe(`${edge}hello`)
    })

    it('should collapse even when not trimming', () => {
      expect(slug('Hello---World', { trim: false })).toBe('hello-world')
    })
  })

  describe('preserve option', () => {
    it('should preserve specified characters', () => {
      expect(slug('Hello.World', { preserve: ['.'] })).toBe('hello.world')
      expect(slug('Hello_World', { preserve: ['_'] })).toBe('hello_world')
    })

    it('should preserve multiple characters', () => {
      expect(slug('Hello.World_Test', { preserve: ['.', '_'] })).toBe('hello.world_test')
    })

    it('should preserve in strict mode', () => {
      expect(slug('Hello.World@Test', { strict: true, preserve: ['.'] })).toBe('hello.worldtest')
    })

    it('should reject unsafe preserve characters', () => {
      expect(() => slug('Hello/World', { preserve: ['/'] })).toThrow(/URL-safe/)
      expect(() => slug('Hello🦄World', { preserve: ['🦄'] })).toThrow(/URL-safe/)
    })

    it('should snapshot preserve before invoking a custom callback', () => {
      for (const initial of [[], ['.'], ['.', '_']]) {
        const preserve = [...initial]
        expect(slug('hello/world', {
          preserve,
          custom: (input) => {
            preserve.push('/')
            return input
          },
        })).toBe('hello-world')
      }
    })

    it('should use only preserve values observed during validation', () => {
      let reads = 0
      const preserve = ['.']
      Object.defineProperty(preserve, 0, {
        get: () => reads++ === 0 ? '.' : '/',
      })
      expect(slug('hello/world', { preserve })).toBe('hello-world')
    })
  })

  describe('remove option', () => {
    it('should remove characters matching regex', () => {
      expect(slug('Hello*World', { remove: /[*]/g })).toBe('hello-world')
      expect(slug('Hello+World-Test', { remove: /[+]/g })).toBe('hello-world-test')
    })

    it('should restore sticky regex state between calls', () => {
      const remove = /a/y
      remove.lastIndex = 1
      expect(slug('ba', { remove })).toBe('b')
      expect(remove.lastIndex).toBe(1)
      expect(slug('ba', { remove })).toBe('b')
      expect(remove.lastIndex).toBe(1)
    })

    it('should accept a frozen non-global regex', () => {
      expect(slug('ba', { remove: Object.freeze(/a/) })).toBe('b')
    })

    it('should remove multiple patterns', () => {
      expect(slug('Hello*World+Test', { remove: /[*+]/g })).toBe('hello-world-test')
    })
  })

  describe('replacements option', () => {
    it('should apply custom replacements', () => {
      expect(slug('I ♥ Dogs', { replacements: { '♥': 'love' } })).toBe('i-love-dogs')
      expect(slug('Foo & Bar', { replacements: { '&': 'n' } })).toBe('foo-n-bar')
    })

    it('should apply multiple replacements', () => {
      expect(slug('I ♥ Cats & Dogs', {
        replacements: { '♥': 'love', '&': 'and' },
      })).toBe('i-love-cats-and-dogs')
    })

    it('should apply multi-character replacements before symbol handling', () => {
      expect(slug('A&B', { replacements: { 'A&B': 'company' } }))
        .toBe('company')
    })

    it('should pass unmodified symbols to a custom transliterator', () => {
      let received = ''
      expect(slug('A&B', {
        custom: input => {
          received = input
          return input
        },
      })).toBe('a-and-b')
      expect(received).toBe('A&B')
    })
  })

  describe('locale option', () => {
    it('should use locale for case conversion', () => {
      expect(slug('İstanbul', { locale: 'tr' })).toBe('istanbul')
      expect(slug('Istanbul', { locale: 'tr' })).toBe('istanbul')
    })

    it('should combine locale casing with transliteration', () => {
      expect(slug('München', { locale: 'de' })).toBe('munchen')
    })
  })

  describe('camelCase and PascalCase', () => {
    it('should separate camelCase', () => {
      expect(slug('fooBar')).toBe('foo-bar')
      expect(slug('fooBarBaz')).toBe('foo-bar-baz')
      expect(slug('helloWorld')).toBe('hello-world')
    })

    it('should separate PascalCase', () => {
      expect(slug('FooBar')).toBe('foo-bar')
      expect(slug('FooBarBaz')).toBe('foo-bar-baz')
      expect(slug('HelloWorld')).toBe('hello-world')
    })

    it('should handle consecutive uppercase', () => {
      expect(slug('FOOBar')).toBe('foo-bar')
      expect(slug('XMLHttpRequest')).toBe('xml-http-request')
    })

    it('should preserve case when lowercase: false', () => {
      expect(slug('fooBar', { lowercase: false })).toBe('foo-Bar')
      expect(slug('FooBar', { lowercase: false })).toBe('Foo-Bar')
    })
  })

  describe('numbers', () => {
    it('should handle numbers in strings', () => {
      expect(slug('foo2bar')).toBe('foo-2-bar')
      expect(slug('hello123world')).toBe('hello-123-world')
      expect(slug('test1test2test3')).toBe('test-1-test-2-test-3')
    })

    it('should handle leading numbers', () => {
      expect(slug('123 Main Street')).toBe('123-main-street')
      expect(slug('2fast2furious')).toBe('2-fast-2-furious')
    })

    it('should handle trailing numbers', () => {
      expect(slug('Test 123')).toBe('test-123')
      expect(slug('Version 2')).toBe('version-2')
    })

    it('should retain number boundaries revealed by sanitization', () => {
      expect(slug('a!1')).toBe('a-1')
      expect(slug('1!a')).toBe('1-a')
    })
  })

  describe('combined separator options', () => {
    it('should not confuse preserved hyphens with synthetic boundaries', () => {
      expect(slug('fooBar', { separator: '_', preserve: ['-'] }))
        .toBe('foo_bar')
    })

    it('should not turn preserved hyphens into character-class ranges', () => {
      const options = {
        separator: '',
        preserve: ['-', '_', '~'],
      }
      expect(slug('a>b', options)).toBe('ab')
      expect(slug('a>b', { ...options, strict: true })).toBe('ab')
    })
  })

  describe('existing separators', () => {
    it('should convert underscores to separator', () => {
      expect(slug('foo_bar')).toBe('foo-bar')
      expect(slug('foo_bar_baz')).toBe('foo-bar-baz')
    })

    it('should convert hyphens', () => {
      expect(slug('foo-bar')).toBe('foo-bar')
      expect(slug('foo-bar-baz')).toBe('foo-bar-baz')
    })

    it('should convert dots', () => {
      expect(slug('foo.bar')).toBe('foo-bar')
      expect(slug('foo.bar.baz')).toBe('foo-bar-baz')
    })

    it('should convert slashes', () => {
      expect(slug('foo/bar')).toBe('foo-bar')
      expect(slug('foo/bar/baz')).toBe('foo-bar-baz')
    })

    it('should handle mixed separators', () => {
      expect(slug('foo_bar-baz.qux/quux')).toBe('foo-bar-baz-qux-quux')
    })
  })

  describe('edge cases', () => {
    it('should handle only special characters', () => {
      expect(slug('@@@@')).toBe('at-at-at-at')
      expect(slug('####')).toBe('hash-hash-hash-hash')
    })

    it('should handle only numbers', () => {
      expect(slug('123')).toBe('123')
      expect(slug('123456789')).toBe('123456789')
    })

    it('should handle very long strings', () => {
      const long = 'a'.repeat(1000)
      expect(slug(long)).toBe(long)
    })

    it('should handle single character', () => {
      expect(slug('a')).toBe('a')
      expect(slug('A')).toBe('a')
      expect(slug('1')).toBe('1')
    })

    it('should handle multiple options together', () => {
      expect(slug('Hello*World_Test', {
        separator: '_',
        lowercase: false,
        strict: true,
        remove: /[*]/g,
      })).toBe('Hello_World_Test')
    })

    it('should replace line boundaries when trim is false', () => {
      expect(slug('\nHello\n', { trim: false })).toBe('-hello-')
    })

    it('should never return path traversal tokens', () => {
      expect(slug('..', { preserve: ['.'] })).toBe('')
    })

    it('should return empty for unsupported non-Latin scripts', () => {
      expect(slug('Русский текст')).toBe('')
      expect(slug('Ελληνικά')).toBe('')
      expect(slug('مرحبا بالعالم')).toBe('')
    })

    it('should handle Latin-1 multi-char mappings with camelCase and separators', () => {
      expect(slug('ÅB')).toBe('aa-b')
      expect(slug('AÅ')).toBe('a-aa')
      expect(slug('AÅ', { lowercase: false })).toBe('A-Aa')
      expect(slug('AÅ ')).toBe('aaa')
      expect(slug('ÅB ')).toBe('aab')
      expect(slug('ÆB')).toBe('ae-b')
      expect(slug('ABß')).toBe('a-bss')
      expect(slug('aßB')).toBe('ass-b')
      expect(slug('aåB')).toBe('aaa-b')
      expect(slug('aæB')).toBe('aae-b')
      expect(slug('1Å2')).toBe('1-aa-2')
      expect(slug('Ð×þ¡')).toBe('')
      expect(slug('foo\u00a0Bar')).toBe('foo-bar')
      expect(slug('fooBar\u00a0baz')).toBe('foobar-baz')
      expect(slug('FOOBar\u00a0baz')).toBe('foobar-baz')
    })

    it('should handle Latin Extended-A, Romanian, BMP/astral symbols, and surrogates', () => {
      expect(slug('ȘșȚț')).toBe('ss-tt')
      expect(slug('Șș Țț')).toBe('ss-tt')
      expect(slug('Łódź Kraków')).toBe('lodz-krakow')
      expect(slug('aŁB')).toBe('a-lb')
      expect(slug('ABł')).toBe('a-bl')
      expect(slug('AB\u0126c')).toBe('abc')
      expect(slug('£100 ¥200 © ® ™ € ☀ ★ ♥ ❤ ⭐')).toBe('pound-100-yen-200-c-r-tm-euro-sun-star-love-love-star')
      expect(slug('🦄 🎉 🚀')).toBe('unicorn-party')
      expect(slug('🦄 🎉 🚀', { strict: true })).toBe('')
      expect(slug('a\ud800b')).toBe('ab')
      expect(slug('a\udc00b')).toBe('ab')
      expect(slug('a\ud8001')).toBe('a-1')
      expect(slug('fooBar\u2003baz')).toBe('foobar-baz')
      expect(slug('FOOBar\u2003baz')).toBe('foobar-baz')
      expect(slug('AÅ\u2003')).toBe('aaa')
      expect(slug('ÅB\u2003')).toBe('aab')
      expect(slug('aŁB\u2003')).toBe('alb')
      expect(slug('ABł\u2003')).toBe('abl')
    })

    it('should handle tilde, NUL, preserved chars, and strict symbol deletion parity', () => {
      expect(slug('~a~', { separator: '~' })).toBe('a')
      expect(slug('a ~ b', { separator: '~' })).toBe('a~b')
      expect(slug('fooBar~baz', { separator: '~' })).toBe('foo~bar~baz')
      expect(slug('~a~', { preserve: ['~'] })).toBe('~a~')
      expect(slug('a ~ b', { preserve: ['~'] })).toBe('a-~-b')
      expect(slug('a~1')).toBe('a-1')
      expect(slug('aB\0cD')).toBe('a-b-c-d')
      expect(slug('a@B', { strict: true })).toBe('a-b')
      expect(slug('FOO@Bar', { strict: true })).toBe('foo-bar')
      expect(slug('a!@B', { strict: true })).toBe('ab')
      expect(slug('a - b', { separator: '_', preserve: ['-'] })).toBe('a_-_b')
      expect(slug('a - b', { separator: '', preserve: ['-'] })).toBe('a-b')
      expect(slug('a!1', { trim: false })).toBe('a-1')
      expect(slug('1!a', { trim: false, separator: '' })).toBe('1a')
      expect(slug('a!1', { locale: 'en' })).toBe('a-1')
      expect(slug(' . ', { preserve: ['.'] })).toBe('')
      expect(slug('..', { separator: '.', preserve: ['.'] })).toBe('')
      expect(slug('...', { preserve: ['.'] })).toBe('...')
    })

    it('should handle long buffer growth across repeated expansions', () => {
      const longSymbols = '%'.repeat(200)
      expect(slug(longSymbols)).toBe(Array(200).fill('percent').join('-'))
      const longInput = 'a'.repeat(9000)
      expect(slug(longInput)).toBe(longInput)
    })

    it('should preserve strict-mode split surrogate joining and typographic punctuation', () => {
      expect(slug('\ud83e@\udd84', { strict: true })).toBe('unicorn')
      expect(slug('\ud83c@\udf89', { strict: true })).toBe('party')
      expect(slug('\ud83e@\udd84', { strict: false })).toBe('at')
      expect(slug('a\ud800b', { strict: true })).toBe('ab')
      expect(slug('a\udc00b', { strict: true })).toBe('ab')
      expect(slug('What’s Next — “Guide”…')).toBe('whats-next-guide')
      expect(slug('fooBar\u2014baz')).toBe('foo-barbaz')
    })

    it('should keep trim: false linear on long internal separator runs', { timeout: 500 }, () => {
      const input = `a${'-'.repeat(20_000)}b`
      expect(slug(input, { trim: false })).toBe('a-b')
      expect(slug('\u2003Hello\u2003', { trim: false })).toBe('-hello-')
    })

    it('should exercise general pipeline paths cleanly', () => {
      expect(slug('', {})).toBe('')
      expect(slug('\u2003\u3000')).toBe('')
      expect(slug('  \u03a9  ')).toBe('')
      expect(slug('a ! b', { locale: 'en' })).toBe('a-b')
      expect(slug('! a !', { locale: 'en' })).toBe('a')
      expect(slug('-a-', { locale: 'en' })).toBe('a')
      expect(slug('a@b', { strict: true, locale: 'en' })).toBe('ab')
      expect(slug('a b', { separator: '', locale: 'en' })).toBe('ab')
      expect(slug('..', { preserve: ['.'], locale: 'en' })).toBe('')
      expect(slug('.', { preserve: ['.'], locale: 'en' })).toBe('')
      expect(slug('a\u03a9b', { separator: '' })).toBe('ab')
      expect(slug('a ł')).toBe('a-l')
      expect(slug('1ł')).toBe('1-l')
      expect(slug('a Ł', { lowercase: false })).toBe('a-L')
      expect(slug('1Ł', { lowercase: false })).toBe('1-L')
      expect(() => slug(42 as unknown as string)).toThrow(TypeError)
      expect(slug(false as unknown as string)).toBe('')
    })

    it('should release RegExp.input after remove matches and ignore polluted Object.prototype defaults', () => {
      const large = `${'a'.repeat(100_000)}*`
      expect(slug(large, { remove: /\*/g })).toBe('a'.repeat(100_000))
      expect(RegExp.input).toBe('')

      const proto = Object.prototype as Record<string, unknown>
      proto['separator'] = '/'
      proto['custom'] = () => 'polluted'
      try {
        expect(slug('Hello World')).toBe('hello-world')
        expect(slug('Hello \u03a9 World')).toBe('hello-world')
      } finally {
        delete proto['separator']
        delete proto['custom']
      }
    })

    it('should decode ASCII cleanly in browser fallback and reject fake or copying Buffer shims', () => {
      const short = new Uint8Array([104, 101, 108, 108, 111])
      expect(decodeAsciiFallback(short, 5)).toBe('hello')
      const long = new Uint8Array(9000).fill(97)
      expect(decodeAsciiFallback(long, 9000)).toBe('a'.repeat(9000))

      const scratch = new Uint8Array(16)
      const copyingBuffer = Object.assign(() => {}, {
        from: (ab: ArrayBufferLike, offset = 0, len = ab.byteLength) => {
          const copy = Buffer.from(new Uint8Array(ab, offset, len).slice())
          return copy
        },
        isBuffer: (v: unknown) => Buffer.isBuffer(v),
      })
      const fakeNotBuffer = Object.assign(() => {}, {
        from: () => ({}),
        isBuffer: () => false,
      })
      const throwingBuffer = Object.assign(() => {}, {
        from: () => { throw new Error('boom') },
        isBuffer: () => true,
      })

      for (const shim of [undefined, fakeNotBuffer, throwingBuffer, copyingBuffer]) {
        const decode = createAsciiDecoder(scratch, shim)
        scratch.set(short, 0)
        expect(decode(scratch, 5)).toBe('hello')
        expect(decode(long, 9000)).toBe('a'.repeat(9000))
      }

      const realDecode = createAsciiDecoder(scratch, Buffer)
      scratch.set(short, 0)
      expect(realDecode(scratch, 5)).toBe('hello')
      expect(realDecode(long, 9000)).toBe('a'.repeat(9000))

      const distSlugPath = resolve(process.cwd(), 'dist/slug.cjs')
      if (existsSync(distSlugPath)) {
        const cjsSrc = readFileSync(distSlugPath, 'utf8')
        for (const fakeBuffer of [undefined, fakeNotBuffer, throwingBuffer, copyingBuffer]) {
          const mod = { exports: {} as { slug?: typeof slug } }
          runInNewContext(cjsSrc, { module: mod, exports: mod.exports, Buffer: fakeBuffer })
          expect(mod.exports.slug!('Hello World')).toBe('hello-world')
          expect(mod.exports.slug!('a'.repeat(9000))).toBe('a'.repeat(9000))
        }
      }
    })
  })
})
