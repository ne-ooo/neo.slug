import type { SlugOptions, Slugger } from '../types.js'
import { slug } from '../core/slug.js'
import { getReplacementPattern } from '../utils/constants.js'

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
  const presetOptions: SlugOptions = { ...defaultOptions }
  if (defaultOptions.preserve !== undefined) {
    presetOptions.preserve = [...defaultOptions.preserve]
  }

  if (defaultOptions.remove !== undefined) {
    const remove = new RegExp(
      defaultOptions.remove.source,
      defaultOptions.remove.flags
    )
    remove.lastIndex = defaultOptions.remove.lastIndex
    presetOptions.remove = remove
  }

  if (defaultOptions.replacements !== undefined) {
    const replacements = Object.isFrozen(defaultOptions.replacements)
      ? defaultOptions.replacements
      : Object.freeze({ ...defaultOptions.replacements })
    getReplacementPattern(replacements)
    presetOptions.replacements = replacements
  }

  return (input: string, overrideOptions?: SlugOptions) => {
    if (!overrideOptions || Object.keys(overrideOptions).length === 0) {
      return slug(input, presetOptions)
    }

    return slug(input, { ...presetOptions, ...overrideOptions })
  }
}
