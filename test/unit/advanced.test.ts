import { describe, it, expect } from 'vitest'
import { runInNewContext } from 'node:vm'
import { createSlugger, uniqueSlug, uniqueSlugSync } from '../../src/advanced/index.js'
import type { SlugOptions, UniqueSlugOptions } from '../../src/types.js'

describe('createSlugger()', () => {
  describe('factory pattern', () => {
    it('should create a slugger with preset options', () => {
      const mySlugger = createSlugger({ separator: '_' })
      expect(mySlugger('Hello World')).toBe('hello_world')
      expect(mySlugger('Foo Bar')).toBe('foo_bar')
    })

    it('should allow overriding preset options', () => {
      const mySlugger = createSlugger({ separator: '_', lowercase: true })
      expect(mySlugger('Hello World')).toBe('hello_world')
      expect(mySlugger('Hello World', { lowercase: false })).toBe('Hello_World')
    })

    it('should work with multiple preset options', () => {
      const strictSlugger = createSlugger({
        separator: '-',
        lowercase: true,
        strict: true,
      })
      expect(strictSlugger('Hello@World.com')).toBe('helloworld-com')
      expect(strictSlugger('Foo#Bar')).toBe('foo-bar')
    })

    it('should allow empty options', () => {
      const defaultSlugger = createSlugger()
      expect(defaultSlugger('Hello World')).toBe('hello-world')
      expect(defaultSlugger('Hello World', {})).toBe('hello-world')
    })

    it('should create independent sluggers', () => {
      const slugger1 = createSlugger({ separator: '_' })
      const slugger2 = createSlugger({ separator: '-' })
      expect(slugger1('Hello World')).toBe('hello_world')
      expect(slugger2('Hello World')).toBe('hello-world')
    })
  })

  describe('reusability', () => {
    it('should be reusable for consistent slugs', () => {
      const blogSlugger = createSlugger({
        separator: '-',
        lowercase: true,
        strict: false,
      })

      expect(blogSlugger('My First Post')).toBe('my-first-post')
      expect(blogSlugger('My Second Post')).toBe('my-second-post')
      expect(blogSlugger('My Third Post')).toBe('my-third-post')
    })

    it('should handle complex options', () => {
      const productSlugger = createSlugger({
        separator: '_',
        lowercase: true,
        replacements: { '&': 'and', '@': 'at' },
      })

      expect(productSlugger('Tom & Jerry')).toBe('tom_and_jerry')
      expect(productSlugger('email@domain.com')).toBe('email_at_domain_com')
    })

    it('should snapshot a mutable preset replacement map', () => {
      const replacements = { '&': 'and' }
      const preset = createSlugger({ replacements })
      replacements['&'] = 'n'
      expect(preset('A&B')).toBe('a-and-b')
    })

    it('should snapshot presets consistently without replacements', () => {
      const defaults: SlugOptions = { separator: '_' }
      const preset = createSlugger(defaults)
      defaults.separator = '.'
      expect(preset('Hello World')).toBe('hello_world')
    })

    it('should snapshot a mutable preset remove regex', () => {
      const remove = /[*]/g
      const preset = createSlugger({ remove })
      remove.compile(/[+]/g)
      expect(preset('a*b')).toBe('a-b')
    })

    it('should keep a sticky preset remove regex deterministic', () => {
      const remove = /a/y
      remove.lastIndex = 1
      const preset = createSlugger({ remove })
      expect(preset('ba')).toBe('b')
      expect(preset('ba')).toBe('b')
      expect(remove.lastIndex).toBe(1)
    })
  })
})

describe('uniqueSlug()', () => {
  describe('with Set checker', () => {
    it('should return base slug if not exists', async () => {
      const existing = new Set<string>()
      const result = await uniqueSlug('Hello World', existing)
      expect(result).toBe('hello-world')
      expect(existing.has(result)).toBe(true)
    })

    it('should append counter if slug exists', async () => {
      const existing = new Set(['hello-world'])
      const result = await uniqueSlug('Hello World', existing)
      expect(result).toBe('hello-world-2')
    })

    it('should increment counter until unique', async () => {
      const existing = new Set(['hello-world', 'hello-world-2', 'hello-world-3'])
      const result = await uniqueSlug('Hello World', existing)
      expect(result).toBe('hello-world-4')
    })

    it('should work with custom separator', async () => {
      const existing = new Set(['hello_world'])
      const result = await uniqueSlug('Hello World', existing, { separator: '_' })
      expect(result).toBe('hello_world_2')
    })

    it('should work with other options', async () => {
      const existing = new Set(['Hello-World'])
      const result = await uniqueSlug('Hello World', existing, { lowercase: false })
      expect(result).toBe('Hello-World-2')
    })

    it('should reserve concurrent candidates without an await gap', async () => {
      const reserved = new Set<string>()
      const candidates = await Promise.all([
        uniqueSlug('Post', reserved),
        uniqueSlug('Post', reserved),
      ])

      expect(candidates).toEqual(['post', 'post-2'])
      expect(reserved).toEqual(new Set(['post', 'post-2']))
    })

    it('should accept a Set from another JavaScript realm', async () => {
      const reserved = runInNewContext(
        'new Set(["hello-world"])'
      ) as Set<string>
      expect(await uniqueSlug('Hello World', reserved)).toBe('hello-world-2')
      expect(reserved.has('hello-world-2')).toBe(true)
    })
  })

  describe('with function checker', () => {
    it('should call checker function', async () => {
      let called = false
      const checker = async (_slug: string) => {
        called = true
        return false
      }
      await uniqueSlug('Hello World', checker)
      expect(called).toBe(true)
    })

    it('should return base slug if checker returns false', async () => {
      const checker = async () => false
      const result = await uniqueSlug('Hello World', checker)
      expect(result).toBe('hello-world')
    })

    it('should support a synchronous boolean checker', async () => {
      expect(await uniqueSlug('Hello World', () => false))
        .toBe('hello-world')
    })

    it('should snapshot a stateful separator accessor', async () => {
      let reads = 0
      const options = {} as UniqueSlugOptions
      Object.defineProperty(options, 'separator', {
        enumerable: true,
        get: () => reads++ === 0 ? '-' : '/',
      })
      const checker = (candidate: string) => candidate === 'post'
      expect(await uniqueSlug('Post', checker, options)).toBe('post-2')
      expect(reads).toBe(1)
    })

    it('should append counter if checker returns true', async () => {
      let callCount = 0
      const checker = async (slug: string) => {
        callCount++
        return slug === 'hello-world'
      }
      const result = await uniqueSlug('Hello World', checker)
      expect(result).toBe('hello-world-2')
      expect(callCount).toBe(2)  // Called twice: once for base, once for -2
    })

    it('should try multiple counters', async () => {
      const existing = new Set(['hello-world', 'hello-world-2'])
      const checker = async (slug: string) => existing.has(slug)
      const result = await uniqueSlug('Hello World', checker)
      expect(result).toBe('hello-world-3')
    })

    it('should work with database-style async checker', async () => {
      // Simulate database
      const db = new Set(['post-1', 'post-2'])
      const checker = async (slug: string) => {
        // Simulate async DB query
        await new Promise(resolve => setTimeout(resolve, 1))
        return db.has(slug)
      }

      const result = await uniqueSlug('Post 1', checker)
      expect(result).toBe('post-1-2')
    })
  })

  describe('safety limits', () => {
    it('should use a secure default of 100 attempts', async () => {
      let checks = 0
      const checker = async () => true  // Always exists
      const countingChecker = async () => {
        checks++
        return checker()
      }

      await expect(uniqueSlug('Hello World', countingChecker)).rejects.toThrow(
        /100 attempts/
      )
      expect(checks).toBe(100)
    })

    it('should honor a lower maxAttempts value', async () => {
      let checks = 0
      const checker = async () => {
        checks++
        return true
      }

      await expect(uniqueSlug('Hello World', checker, {
        maxAttempts: 3,
      })).rejects.toThrow(/3 attempts/)
      expect(checks).toBe(3)
    })

    it('should reject unsafe maxAttempts values', async () => {
      const checker = async () => false

      await expect(uniqueSlug('Hello World', checker, {
        maxAttempts: 0,
      })).rejects.toThrow(/integer from 1 through 1000/)
      await expect(uniqueSlug('Hello World', checker, {
        maxAttempts: 1001,
      })).rejects.toThrow(/integer from 1 through 1000/)
      await expect(uniqueSlug('Hello World', checker, {
        maxAttempts: 1.5,
      })).rejects.toThrow(/integer from 1 through 1000/)
    })

    it('should not call a checker when the signal is already aborted', async () => {
      const controller = new AbortController()
      let checks = 0
      controller.abort(new Error('cancelled'))

      await expect(uniqueSlug('Hello World', async () => {
        checks++
        return false
      }, { signal: controller.signal })).rejects.toThrow('cancelled')
      expect(checks).toBe(0)
    })

    it('should pass the signal and stop after an in-flight check', async () => {
      const controller = new AbortController()
      let receivedSignal: AbortSignal | undefined

      const result = uniqueSlug('Hello World', async (_slug, signal) => {
        receivedSignal = signal
        controller.abort(new Error('stopped'))
        return false
      }, { signal: controller.signal })

      await expect(result).rejects.toThrow('stopped')
      expect(receivedSignal).toBe(controller.signal)
    })
  })

  describe('edge cases', () => {
    it('should handle empty existing set', async () => {
      const existing = new Set<string>()
      const result = await uniqueSlug('Hello World', existing)
      expect(result).toBe('hello-world')
    })

    it('should handle special characters', async () => {
      const existing = new Set(['cafe-munchen'])
      const result = await uniqueSlug('Café München', existing)
      expect(result).toBe('cafe-munchen-2')
    })

    it('should preserve options in generated slugs', async () => {
      const existing = new Set(['Hello_World'])
      const result = await uniqueSlug('Hello World', existing, {
        separator: '_',
        lowercase: false,
      })
      expect(result).toBe('Hello_World_2')
    })

    it('should reject input that produces an empty slug', async () => {
      await expect(uniqueSlug('Русский текст', new Set())).rejects.toThrow(
        /empty or unsupported input/
      )
    })
  })
})

describe('uniqueSlugSync()', () => {
  it('should return base slug if not exists', () => {
    const existing = new Set<string>()
    const result = uniqueSlugSync('Hello World', existing)
    expect(result).toBe('hello-world')
    expect(existing.has(result)).toBe(true)
  })

  it('should append counter if slug exists', () => {
    const existing = new Set(['hello-world'])
    const result = uniqueSlugSync('Hello World', existing)
    expect(result).toBe('hello-world-2')
  })

  it('should increment counter until unique', () => {
    const existing = new Set(['hello-world', 'hello-world-2', 'hello-world-3'])
    const result = uniqueSlugSync('Hello World', existing)
    expect(result).toBe('hello-world-4')
  })

  it('should work with custom separator', () => {
    const existing = new Set(['hello_world'])
    const result = uniqueSlugSync('Hello World', existing, { separator: '_' })
    expect(result).toBe('hello_world_2')
  })

  it('should support an empty separator', () => {
    const existing = new Set(['helloworld'])
    expect(uniqueSlugSync('Hello World', existing, { separator: '' }))
      .toBe('helloworld2')
  })

  it('should reject a stateful unsafe separator before suffixing', () => {
    let reads = 0
    const options = {} as UniqueSlugOptions
    Object.defineProperty(options, 'separator', {
      enumerable: true,
      get: () => reads++ === 0 ? '/' : '-',
    })
    expect(() => uniqueSlugSync('Post', new Set(['post']), options))
      .toThrow(/URL-safe/)
    expect(reads).toBe(1)
  })

  it('should reuse a trailing separator before a numeric suffix', () => {
    const existing = new Set(['hello-'])
    expect(uniqueSlugSync('Hello-', existing, { trim: false }))
      .toBe('hello-2')
  })

  it('should reject input that produces an empty slug', () => {
    expect(() => uniqueSlugSync('Ελληνικά', new Set())).toThrow(
      /empty or unsupported input/
    )
  })

  it('should use maxAttempts and reserve no candidate after exhaustion', () => {
    const existing = new Set(
      ['hello-world', 'hello-world-2', 'hello-world-3']
    )
    expect(() => uniqueSlugSync('Hello World', existing, {
      maxAttempts: 3,
    })).toThrow(/3 attempts/)
    expect(existing.size).toBe(3)
  })

  it('should ignore inherited Object.prototype separator when options are omitted', async () => {
    const proto = Object.prototype as Record<string, unknown>
    proto['separator'] = '/'
    try {
      expect(uniqueSlugSync('Hello World', new Set(['hello-world']))).toBe('hello-world-2')
      expect(await uniqueSlug('Hello World', async candidate => candidate === 'hello-world')).toBe('hello-world-2')
    } finally {
      delete proto['separator']
    }
  })
})
