import type { SlugOptions, Slugger } from '../types.js'
import { slug } from '../core/slug.js'

/**
 * Create a custom slugger with preset options
 *
 * Useful for reusing the same slug configuration multiple times
 *
 * @param defaultOptions - Default options to apply to all slugs
 * @returns Slugger function with preset options
 *
 * @example
 * const mySlugger = createSlugger({
 *   separator: '_',
 *   lowercase: true,
 *   strict: true,
 * })
 *
 * mySlugger('Hello World')  // 'hello_world'
 * mySlugger('Foo Bar')  // 'foo_bar'
 *
 * // Can override options
 * mySlugger('Hello World', { separator: '-' })  // 'hello-world'
 */
export function createSlugger(defaultOptions: SlugOptions = {}): Slugger {
  return (input: string, overrideOptions?: SlugOptions) => {
    if (!overrideOptions || Object.keys(overrideOptions).length === 0) {
      return slug(input, defaultOptions)
    }

    return slug(input, { ...defaultOptions, ...overrideOptions })
  }
}
