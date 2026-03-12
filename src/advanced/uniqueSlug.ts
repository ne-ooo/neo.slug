import type { SlugOptions, ExistenceChecker } from '../types.js'
import { slug } from '../core/slug.js'

/**
 * Generate a unique slug by appending a counter if needed
 *
 * Checks for slug existence and appends a number if the slug already exists
 *
 * @param input - String to slugify
 * @param checker - Set of existing slugs or function to check existence
 * @param options - Slug options
 * @returns Unique slug (may have counter appended)
 *
 * @example
 * const existing = new Set(['hello-world'])
 * await uniqueSlug('Hello World', existing)  // 'hello-world-2'
 *
 * @example
 * // With async database check
 * await uniqueSlug('Hello World', async (slug) => {
 *   return await db.posts.exists({ slug })
 * })
 */
export async function uniqueSlug(
  input: string,
  checker: ExistenceChecker,
  options: SlugOptions = {}
): Promise<string> {
  const baseSlug = slug(input, options)

  // Helper to check existence
  const exists = async (candidateSlug: string): Promise<boolean> => {
    if (checker instanceof Set) {
      return checker.has(candidateSlug)
    }
    return await checker(candidateSlug)
  }

  // Try base slug first
  if (!await exists(baseSlug)) {
    return baseSlug
  }

  // Try with counter
  const separator = options.separator || '-'
  let counter = 2

  while (true) {
    const candidateSlug = `${baseSlug}${separator}${counter}`

    if (!await exists(candidateSlug)) {
      return candidateSlug
    }

    counter++

    // Safety limit to prevent infinite loops
    if (counter > 1000) {
      throw new Error('Could not generate unique slug after 1000 attempts')
    }
  }
}

/**
 * Synchronous version of uniqueSlug for Set-based checkers only
 *
 * @param input - String to slugify
 * @param existing - Set of existing slugs
 * @param options - Slug options
 * @returns Unique slug (may have counter appended)
 *
 * @example
 * const existing = new Set(['hello-world'])
 * uniqueSlugSync('Hello World', existing)  // 'hello-world-2'
 */
export function uniqueSlugSync(
  input: string,
  existing: Set<string>,
  options: SlugOptions = {}
): string {
  const baseSlug = slug(input, options)

  // Try base slug first
  if (!existing.has(baseSlug)) {
    return baseSlug
  }

  // Try with counter
  const separator = options.separator || '-'
  let counter = 2

  while (true) {
    const candidateSlug = `${baseSlug}${separator}${counter}`

    if (!existing.has(candidateSlug)) {
      return candidateSlug
    }

    counter++

    // Safety limit
    if (counter > 1000) {
      throw new Error('Could not generate unique slug after 1000 attempts')
    }
  }
}
