import type {
  ExistenceChecker,
  UniqueSlugOptions,
} from '../types.js'
import { slug } from '../core/slug.js'

const DEFAULT_MAX_ATTEMPTS = 100
const MAX_ATTEMPTS_LIMIT = 1000
const EMPTY_UNIQUE_OPTIONS: UniqueSlugOptions =
  /* @__PURE__ */ Object.freeze(Object.create(null)) as UniqueSlugOptions

function getMaxAttempts(options: UniqueSlugOptions): number {
  const maxAttempts = options.maxAttempts ?? DEFAULT_MAX_ATTEMPTS

  if (
    !Number.isSafeInteger(maxAttempts)
    || maxAttempts < 1
    || maxAttempts > MAX_ATTEMPTS_LIMIT
  ) {
    throw new RangeError('maxAttempts must be an integer from 1 through 1000')
  }

  return maxAttempts
}

function throwIfAborted(signal: AbortSignal | undefined): void {
  if (!signal?.aborted) {
    return
  }

  if (signal.reason instanceof Error) {
    throw signal.reason
  }

  const error = new Error('Slug candidate checks were aborted', {
    cause: signal.reason,
  })
  error.name = 'AbortError'
  throw error
}

function getCandidate(
  baseSlug: string,
  separator: string,
  attempt: number
): string {
  return attempt === 1
    ? baseSlug
    : `${baseSlug}${baseSlug.endsWith(separator) ? '' : separator}${attempt}`
}

function getBaseSlug(input: string, options: UniqueSlugOptions): string {
  const baseSlug = options === EMPTY_UNIQUE_OPTIONS
    ? slug(input)
    : slug(input, options)

  if (baseSlug.length === 0) {
    throw new Error('Cannot generate a slug candidate from empty or unsupported input')
  }

  return baseSlug
}

function attemptsExhausted(maxAttempts: number): Error {
  return new Error(
    `Could not find an available slug after ${maxAttempts} attempts`
  )
}

/**
 * Find an available slug candidate by appending a counter if needed.
 *
 * A Set checker reserves the returned candidate in the Set. A function checker
 * does not reserve a candidate and requires an external uniqueness constraint.
 *
 * @param input - String to slugify
 * @param checker - Set of reserved slugs or function to check existence
 * @param options - Slug and candidate-check options
 * @returns Available slug candidate (may have counter appended)
 *
 * @example
 * const reserved = new Set(['hello-world'])
 * await uniqueSlug('Hello World', reserved)  // 'hello-world-2'
 * reserved.has('hello-world-2')              // true
 *
 * @example
 * // Use a database unique constraint with a function checker.
 * await uniqueSlug('Hello World', async (slug, signal) => {
 *   return await db.posts.exists({ slug, signal })
 * })
 */
export async function uniqueSlug(
  input: string,
  checker: ExistenceChecker,
  options: UniqueSlugOptions = EMPTY_UNIQUE_OPTIONS
): Promise<string> {
  // The synchronous path makes each Set check-and-add operation atomic within
  // the current JavaScript agent. No await can split the reservation step.
  if (typeof checker !== 'function') {
    return uniqueSlugSync(input, checker, options)
  }

  const snapshotOptions: UniqueSlugOptions =
    options === EMPTY_UNIQUE_OPTIONS ? EMPTY_UNIQUE_OPTIONS : { ...options }
  const maxAttempts = getMaxAttempts(snapshotOptions)
  const { signal } = snapshotOptions
  const separator = snapshotOptions.separator ?? '-'

  throwIfAborted(signal)
  const baseSlug = getBaseSlug(input, snapshotOptions)

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    throwIfAborted(signal)

    const candidate = getCandidate(baseSlug, separator, attempt)
    const checked = checker(candidate, signal)
    const exists = typeof checked === 'boolean' ? checked : await checked

    throwIfAborted(signal)

    if (!exists) {
      return candidate
    }
  }

  throw attemptsExhausted(maxAttempts)
}

/**
 * Find and reserve an available slug candidate in a Set.
 *
 * @param input - String to slugify
 * @param reserved - Set of reserved slugs; the function adds its result
 * @param options - Slug and candidate-check options
 * @returns Reserved slug candidate (may have counter appended)
 *
 * @example
 * const reserved = new Set(['hello-world'])
 * uniqueSlugSync('Hello World', reserved)  // 'hello-world-2'
 * reserved.has('hello-world-2')            // true
 */
export function uniqueSlugSync(
  input: string,
  reserved: Set<string>,
  options: UniqueSlugOptions = EMPTY_UNIQUE_OPTIONS
): string {
  const snapshotOptions: UniqueSlugOptions =
    options === EMPTY_UNIQUE_OPTIONS ? EMPTY_UNIQUE_OPTIONS : { ...options }
  const maxAttempts = getMaxAttempts(snapshotOptions)
  const { signal } = snapshotOptions
  const separator = snapshotOptions.separator ?? '-'

  throwIfAborted(signal)
  const baseSlug = getBaseSlug(input, snapshotOptions)

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    throwIfAborted(signal)

    const candidate = getCandidate(baseSlug, separator, attempt)

    if (!reserved.has(candidate)) {
      reserved.add(candidate)
      return candidate
    }
  }

  throw attemptsExhausted(maxAttempts)
}
