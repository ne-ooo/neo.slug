/**
 * Tests for core functions not covered by existing test suite:
 * - sanitize() from core/sanitize.ts
 * - separateWords() from core/separator.ts
 * - uniqueSlug() / uniqueSlugSync() from advanced/uniqueSlug.ts
 */

import { describe, it, expect } from 'vitest'
import { sanitize } from '../../src/core/sanitize.js'
import { separateWords } from '../../src/core/separator.js'
import { uniqueSlug, uniqueSlugSync } from '../../src/advanced/uniqueSlug.js'

// ─── sanitize() ───────────────────────────────────────────────────────────────

describe('sanitize()', () => {
  describe('default (non-strict) mode', () => {
    it('keeps alphanumeric characters', () => {
      expect(sanitize('Hello123')).toBe('Hello123')
    })

    it('keeps spaces and hyphens', () => {
      expect(sanitize('hello world')).toBe('hello world')
      expect(sanitize('hello-world')).toBe('hello-world')
    })

    it('removes special characters like @, !, ?', () => {
      expect(sanitize('Hello@World!')).toBe('HelloWorld')
      expect(sanitize('what?')).toBe('what')
    })

    it('removes # and $ signs', () => {
      expect(sanitize('color#1')).toBe('color1')
      expect(sanitize('$100')).toBe('100')
    })

    it('returns empty string for all-special-char input', () => {
      expect(sanitize('!@#$%^&*()')).toBe('')
    })

    it('returns empty string for empty input', () => {
      expect(sanitize('')).toBe('')
    })
  })

  describe('strict mode', () => {
    it('keeps only a-z, A-Z, 0-9', () => {
      expect(sanitize('Hello World', { strict: true })).toBe('HelloWorld')
    })

    it('removes hyphens in strict mode', () => {
      expect(sanitize('hello-world', { strict: true })).toBe('helloworld')
    })

    it('removes spaces in strict mode', () => {
      expect(sanitize('hello world', { strict: true })).toBe('helloworld')
    })

    it('keeps only alphanumeric', () => {
      expect(sanitize('a1b2c3!@#', { strict: true })).toBe('a1b2c3')
    })
  })

  describe('preserve option', () => {
    it('preserves listed characters', () => {
      expect(sanitize('hello.world', { preserve: ['.'] })).toBe('hello.world')
    })

    it('preserves underscore when listed', () => {
      expect(sanitize('hello_world', { preserve: ['_'] })).toBe('hello_world')
    })

    it('preserves multiple characters', () => {
      expect(sanitize('a.b_c', { preserve: ['.', '_'] })).toBe('a.b_c')
    })

    it('escapes hyphens in combined preserve character classes', () => {
      expect(sanitize('a>b/c', { preserve: ['-', '_', '~'] })).toBe('abc')
      expect(sanitize('a>b/c', {
        preserve: ['-', '_', '~'],
        strict: true,
      })).toBe('abc')
    })

    it('strict + preserve keeps alphanumeric plus preserved chars', () => {
      expect(sanitize('Hello.World!', { strict: true, preserve: ['.'] })).toBe('Hello.World')
    })

    it('handles preserved astral characters by code point', () => {
      expect(sanitize('🦄', { preserve: ['🦄'] })).toBe('🦄')
      expect(sanitize('🦅', { preserve: ['🦄'] })).toBe('')
      expect(sanitize('a.🦄!', { preserve: ['.', '🦄'], strict: true })).toBe('a.🦄')
      expect(sanitize('a._~-🦄!', { preserve: ['-', '.', '_', '~', '🦄', null as unknown as string] })).toBe('a._~-🦄')
    })

    it('reads each preserve element only once when falling back to regex', () => {
      let reads = 0
      const preserve = ['.', '🦄']
      Object.defineProperty(preserve, 0, {
        get: () => reads++ === 0 ? '.' : '/',
      })
      expect(sanitize('a.🦄/b', { preserve })).toBe('a.🦄b')
      expect(reads).toBe(1)
    })

    it('preserves runtime parity for non-string inputs and non-array/Symbol preserve', () => {
      expect(() => sanitize(42 as unknown as string)).toThrow(TypeError)
      expect(() => sanitize('a.b', { preserve: '.' as unknown as string[] })).toThrow(TypeError)
      expect(() => sanitize('a.b', { preserve: [Symbol('x') as unknown as string] })).toThrow(TypeError)
      expect(() => sanitize('a.b', { preserve: ['.', Symbol('x') as unknown as string] })).toThrow(TypeError)
      expect(sanitize('a.🦄b', { preserve: ['🦄', 'x'] })).toBe('a🦄b')
      expect(sanitize('a.🦄b', { preserve: ['.', '🦄', null as unknown as string] })).toBe('a.🦄b')
      expect(sanitize('a!b', { preserve: [null as unknown as string] })).toBe('ab')
      expect(sanitize(`${'a'.repeat(100_000)}*`, { remove: /\*/g })).toBe('a'.repeat(100_000))
      expect(RegExp.input).toBe('')
    })
  })

  describe('remove option (regex)', () => {
    it('removes characters matching regex', () => {
      expect(sanitize('helloAworld', { remove: /[A]/g })).toBe('helloworld')
    })

    it('remove applied before other sanitization', () => {
      // remove first, then strict mode cleans up
      expect(sanitize('hello*world', { remove: /[*]/g, strict: true })).toBe('helloworld')
    })
  })

  describe('replacements option', () => {
    it('replaces specified characters', () => {
      expect(sanitize('hello world', { replacements: { ' ': '-' } })).toBe('hello-world')
    })

    it('applies replacements before removing', () => {
      expect(sanitize('hello@world', { replacements: { '@': 'at' } })).toBe('helloatworld')
    })
  })
})

// ─── separateWords() ──────────────────────────────────────────────────────────

describe('separateWords()', () => {
  describe('basic splitting', () => {
    it('splits on spaces', () => {
      expect(separateWords('hello world')).toEqual(['hello', 'world'])
    })

    it('splits on hyphens', () => {
      expect(separateWords('hello-world')).toEqual(['hello', 'world'])
    })

    it('splits on underscores', () => {
      expect(separateWords('hello_world')).toEqual(['hello', 'world'])
    })

    it('splits on dots', () => {
      expect(separateWords('hello.world')).toEqual(['hello', 'world'])
    })

    it('splits on slashes', () => {
      expect(separateWords('hello/world')).toEqual(['hello', 'world'])
    })

    it('collapses consecutive separators', () => {
      expect(separateWords('hello--world')).toEqual(['hello', 'world'])
      expect(separateWords('hello  world')).toEqual(['hello', 'world'])
    })
  })

  describe('camelCase splitting', () => {
    it('splits camelCase', () => {
      expect(separateWords('helloWorld')).toEqual(['hello', 'World'])
    })

    it('splits PascalCase', () => {
      expect(separateWords('HelloWorld')).toEqual(['Hello', 'World'])
    })

    it('splits consecutive caps before lowercase', () => {
      expect(separateWords('FOOBar')).toEqual(['FOO', 'Bar'])
    })

    it('handles long all-uppercase input without backtracking', { timeout: 500 }, () => {
      const input = 'A'.repeat(80_000)
      expect(separateWords(input)).toEqual([input])
    })
  })

  describe('number boundaries', () => {
    it('splits letter-number boundary', () => {
      expect(separateWords('ES6')).toEqual(['ES', '6'])
    })

    it('splits number-letter boundary', () => {
      expect(separateWords('2Bar')).toEqual(['2', 'Bar'])
    })
  })

  describe('preserve option', () => {
    it('preserves dots when listed', () => {
      expect(separateWords('hello.world', ['.'])).toContain('hello.world')
    })

    it('preserves hyphens when listed', () => {
      expect(separateWords('hello-world', ['-'])).toContain('hello-world')
    })

    it('keeps cached separator patterns isolated', () => {
      expect(separateWords('hello.world-test', ['.']))
        .toEqual(['hello.world', 'test'])
      expect(separateWords('hello.world-test', ['-']))
        .toEqual(['hello', 'world-test'])
      expect(separateWords('hello.world-test'))
        .toEqual(['hello', 'world', 'test'])
      expect(separateWords('hello/world', ['/']))
        .toEqual(['hello/world'])
      expect(separateWords('hello\\world', ['\\']))
        .toEqual(['hello\\world'])
    })
  })

  describe('edge cases', () => {
    it('returns empty array for empty string', () => {
      expect(separateWords('')).toEqual([])
    })

    it('returns single word for single word input', () => {
      expect(separateWords('hello')).toEqual(['hello'])
    })

    it('handles multiple leading/trailing separators', () => {
      expect(separateWords('  hello  ')).toEqual(['hello'])
    })

    it('handles Unicode whitespace, NUL boundaries, and mixed camelCase with later separators', () => {
      expect(separateWords('foo\u00a0bar\u2003baz\ufeffqux')).toEqual(['foo', 'bar', 'baz', 'qux'])
      expect(separateWords('fooBar\u00a0x')).toEqual(['fooBar', 'x'])
      expect(separateWords('fooBar baz')).toEqual(['fooBar', 'baz'])
      expect(separateWords('FOOBar baz')).toEqual(['FOOBar', 'baz'])
      expect(separateWords('fooBar\u2003baz')).toEqual(['fooBar', 'baz'])
      expect(separateWords('FOOBar\u2003baz')).toEqual(['FOOBar', 'baz'])
      expect(separateWords('aB\0cD')).toEqual(['a', 'B', 'c', 'D'])
      expect(separateWords('1ABc')).toEqual(['1', 'A', 'Bc'])
      expect(separateWords('1a')).toEqual(['1', 'a'])
      expect(separateWords('a1B')).toEqual(['a', '1', 'B'])
      expect(separateWords('a_b/c\\d\te', ['.'])).toEqual(['a', 'b', 'c', 'd', 'e'])
      expect(separateWords('a.b', new Set(['.']) as unknown as string[])).toEqual(['a.b'])
      expect(separateWords(null as unknown as string)).toEqual([])
      expect(() => separateWords(42 as unknown as string)).toThrow(TypeError)
    })
  })
})

// ─── uniqueSlugSync() ─────────────────────────────────────────────────────────

describe('uniqueSlugSync()', () => {
  it('returns base slug when not in existing set', () => {
    const existing = new Set<string>()
    expect(uniqueSlugSync('Hello World', existing)).toBe('hello-world')
  })

  it('appends -2 when base slug already exists', () => {
    const existing = new Set(['hello-world'])
    expect(uniqueSlugSync('Hello World', existing)).toBe('hello-world-2')
  })

  it('appends -3 when -2 also exists', () => {
    const existing = new Set(['hello-world', 'hello-world-2'])
    expect(uniqueSlugSync('Hello World', existing)).toBe('hello-world-3')
  })

  it('increments counter until a free slug is found', () => {
    const existing = new Set(['hello-world', 'hello-world-2', 'hello-world-3', 'hello-world-4'])
    expect(uniqueSlugSync('Hello World', existing)).toBe('hello-world-5')
  })

  it('respects custom separator option', () => {
    // With separator='_', the base slug is 'hello_world', so existing must contain that
    const existing = new Set(['hello_world'])
    const result = uniqueSlugSync('Hello World', existing, { separator: '_' })
    expect(result).toBe('hello_world_2')
  })

  it('throws after the default 100 attempts', () => {
    const existing = new Set<string>()
    // Fill with 'a', 'a-2', ..., 'a-100'
    existing.add('a')
    for (let i = 2; i <= 100; i++) {
      existing.add(`a-${i}`)
    }
    expect(() => uniqueSlugSync('a', existing)).toThrow('100 attempts')
  })
})

// ─── uniqueSlug() (async) ─────────────────────────────────────────────────────

describe('uniqueSlug() async', () => {
  it('returns base slug when Set does not contain it', async () => {
    const existing = new Set<string>()
    const result = await uniqueSlug('Hello World', existing)
    expect(result).toBe('hello-world')
  })

  it('appends -2 when base slug already exists in Set', async () => {
    const existing = new Set(['hello-world'])
    const result = await uniqueSlug('Hello World', existing)
    expect(result).toBe('hello-world-2')
  })

  it('works with async checker function', async () => {
    const existing = new Set(['hello-world', 'hello-world-2'])
    const checker = async (slug: string) => existing.has(slug)
    const result = await uniqueSlug('Hello World', checker)
    expect(result).toBe('hello-world-3')
  })

  it('works with sync-returning checker function', async () => {
    const checker = (slug: string) => Promise.resolve(slug === 'test')
    const result = await uniqueSlug('test', checker)
    expect(result).toBe('test-2')
  })

  it('returns base slug when checker always returns false', async () => {
    const checker = async (_slug: string) => false
    const result = await uniqueSlug('My Page', checker)
    expect(result).toBe('my-page')
  })
})
