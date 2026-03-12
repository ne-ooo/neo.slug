import { bench, describe } from 'vitest'
import slugifyOriginal from 'slugify'
import slugifySindre from '@sindresorhus/slugify'
import { slug } from '../../src/core/slug.js'

describe('Performance Comparison: neo.slug vs slugify vs @sindresorhus/slugify', () => {
  describe('Simple strings', () => {
    const input = 'Hello World'

    bench('neo.slug', () => {
      slug(input)
    })

    bench('slugify', () => {
      slugifyOriginal(input)
    })

    bench('@sindresorhus/slugify', () => {
      slugifySindre(input)
    })
  })

  describe('Special characters', () => {
    const input = 'Hello@World.com'

    bench('neo.slug', () => {
      slug(input)
    })

    bench('slugify', () => {
      slugifyOriginal(input)
    })

    bench('@sindresorhus/slugify', () => {
      slugifySindre(input)
    })
  })

  describe('Unicode (German)', () => {
    const input = 'München Grüße'

    bench('neo.slug', () => {
      slug(input)
    })

    bench('slugify', () => {
      slugifyOriginal(input)
    })

    bench('@sindresorhus/slugify', () => {
      slugifySindre(input)
    })
  })

  describe('camelCase conversion', () => {
    const input = 'fooBarBazQux'

    bench('neo.slug', () => {
      slug(input)
    })

    bench('slugify', () => {
      slugifyOriginal(input)
    })

    bench('@sindresorhus/slugify', () => {
      slugifySindre(input)
    })
  })

  describe('Long strings', () => {
    const input = 'The Quick Brown Fox Jumps Over The Lazy Dog 1234567890'

    bench('neo.slug', () => {
      slug(input)
    })

    bench('slugify', () => {
      slugifyOriginal(input)
    })

    bench('@sindresorhus/slugify', () => {
      slugifySindre(input)
    })
  })

  describe('Complex mixed content', () => {
    const input = 'ES6, ES7, ES8... What\'s Next? 🚀'

    bench('neo.slug', () => {
      slug(input)
    })

    bench('slugify', () => {
      slugifyOriginal(input)
    })

    bench('@sindresorhus/slugify', () => {
      slugifySindre(input)
    })
  })

  describe('Strict mode', () => {
    const input = 'Hello@World.com'

    bench('neo.slug (strict)', () => {
      slug(input, { strict: true })
    })

    bench('slugify (strict)', () => {
      slugifyOriginal(input, { strict: true })
    })

    bench('@sindresorhus/slugify', () => {
      slugifySindre(input)
    })
  })

  describe('Custom separator', () => {
    const input = 'Hello World Test'

    bench('neo.slug (custom separator)', () => {
      slug(input, { separator: '_' })
    })

    bench('slugify (custom separator)', () => {
      slugifyOriginal(input, { replacement: '_' })
    })

    bench('@sindresorhus/slugify (custom separator)', () => {
      slugifySindre(input, { separator: '_' })
    })
  })
})
