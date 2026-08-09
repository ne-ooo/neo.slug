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
  })

  describe('remove option', () => {
    it('should remove characters matching regex', () => {
      expect(slug('Hello*World', { remove: /[*]/g })).toBe('hello-world')
      expect(slug('Hello+World-Test', { remove: /[+]/g })).toBe('hello-world-test')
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
  })

  describe('locale option', () => {
    it('should use locale for case conversion', () => {
      expect(slug('İstanbul', { locale: 'tr' })).toBe('istanbul')
      expect(slug('Istanbul', { locale: 'tr' })).toBe('istanbul')
    })

    it('should pass locale to transliteration', () => {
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
