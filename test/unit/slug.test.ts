import { describe, it, expect } from 'vitest'
import { slug } from '../../src/core/slug.js'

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
  })
})
