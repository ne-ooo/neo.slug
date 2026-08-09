/**
 * Advanced features for slug generation
 *
 * - createSlugger: Factory pattern for reusable configurations
 * - uniqueSlug: Find an available slug and optionally reserve it
 */

export { createSlugger } from './createSlugger.js'
export { uniqueSlug, uniqueSlugSync } from './uniqueSlug.js'
export type { UniqueSlugOptions } from '../types.js'
