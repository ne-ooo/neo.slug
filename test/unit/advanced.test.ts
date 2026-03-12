import { describe, it, expect } from 'vitest'
import { createSlugger, uniqueSlug, uniqueSlugSync } from '../../src/advanced/index.js'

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
      expect(strictSlugger('Hello@World.com')).toBe('hello-world-com')
      expect(strictSlugger('Foo#Bar')).toBe('foo-bar')
    })

    it('should allow empty options', () => {
      const defaultSlugger = createSlugger()
      expect(defaultSlugger('Hello World')).toBe('hello-world')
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
  })
})

describe('uniqueSlug()', () => {
  describe('with Set checker', () => {
    it('should return base slug if not exists', async () => {
      const existing = new Set<string>()
      const result = await uniqueSlug('Hello World', existing)
      expect(result).toBe('hello-world')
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
  })

  describe('with function checker', () => {
    it('should call checker function', async () => {
      let called = false
      const checker = async (slug: string) => {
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
    it('should throw after 1000 attempts', async () => {
      const checker = async () => true  // Always exists
      await expect(uniqueSlug('Hello World', checker)).rejects.toThrow(/1000 attempts/)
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
  })
})

describe('uniqueSlugSync()', () => {
  it('should return base slug if not exists', () => {
    const existing = new Set<string>()
    const result = uniqueSlugSync('Hello World', existing)
    expect(result).toBe('hello-world')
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

  it('should throw after 1000 attempts', () => {
    const existing = new Set(
      Array.from({ length: 1000 }, (_, i) => `hello-world${i > 0 ? `-${i + 1}` : ''}`)
    )
    expect(() => uniqueSlugSync('Hello World', existing)).toThrow(/1000 attempts/)
  })
})
