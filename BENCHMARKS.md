# Performance Benchmarks

The benchmark compares `@lpm.dev/neo.slug`, `slugify`, and `@sindresorhus/slugify`.

The libraries do not support the same scripts and options. Treat these results as implementation measurements, not feature-equivalent comparisons.

## Latest Local Run

The latest run used Node.js 24.22.1 on macOS (Apple Silicon) with `slugify@1.6.9` and `@sindresorhus/slugify@2.2.1`. Higher values are better.

| Scenario | neo.slug | slugify | @sindresorhus/slugify | vs slugify |
| --- | ---: | ---: | ---: | ---: |
| Simple strings | 10,851,764 ops/s | 2,207,919 ops/s | 3,607 ops/s | 4.91x |
| Special characters | 8,984,028 ops/s | 1,764,285 ops/s | 3,615 ops/s | 5.09x |
| Unicode (German) | 9,034,568 ops/s | 1,877,063 ops/s | 3,529 ops/s | 4.81x |
| camelCase | 8,644,400 ops/s | 2,157,390 ops/s | 3,582 ops/s | 4.01x |
| Long strings | 5,602,685 ops/s | 504,785 ops/s | 3,597 ops/s | 11.10x |
| Complex content | 6,494,325 ops/s | 781,689 ops/s | 3,595 ops/s | 8.31x |
| Strict mode | 7,107,828 ops/s | 1,545,369 ops/s | 3,633 ops/s | 4.60x |
| Custom separator | 7,615,508 ops/s | 1,533,900 ops/s | 3,557 ops/s | 4.96x |

These results apply only to this run. Hardware, Node.js, package versions, options, and input text change the results.

## Change From the Baseline (`f0ab079`)

The baseline (`f0ab079`) and optimized measurements came from separate runs in the same Node.js 24.22.1 environment on macOS.

| Scenario | Baseline (`f0ab079`) | Optimized | Ratio |
| --- | ---: | ---: | ---: |
| Simple strings | 4,153,865 ops/s | 10,851,764 ops/s | 2.61x |
| Special characters | 1,718,464 ops/s | 8,984,028 ops/s | 5.23x |
| Unicode (German) | 1,791,954 ops/s | 9,034,568 ops/s | 5.04x |
| camelCase | 2,073,089 ops/s | 8,644,400 ops/s | 4.17x |
| Long strings | 1,914,794 ops/s | 5,602,685 ops/s | 2.93x |
| Complex content | 706,305 ops/s | 6,494,325 ops/s | 9.19x |
| Strict mode | 2,930,140 ops/s | 7,107,828 ops/s | 2.43x |
| Custom separator | 3,482,628 ops/s | 7,615,508 ops/s | 2.19x |

These ratios apply only to these two runs. They do not guarantee application performance.

## Bundle Sizes

Unminified `tsup` build output compared against baseline (`f0ab079`):

| File | Baseline Raw | Baseline Gzip | Optimized Raw | Optimized Gzip |
| --- | ---: | ---: | ---: | ---: |
| `dist/index.js` | 17,757 B | 4,854 B | 42,489 B | 9,016 B |
| `dist/slug.js` | 13,930 B | 3,966 B | 34,168 B | 6,969 B |
| `dist/advanced.js` | 17,648 B | 4,823 B | 38,182 B | 7,890 B |
| `dist/index.cjs` | 19,071 B | 5,322 B | 43,803 B | 9,504 B |
| `dist/slug.cjs` | 14,947 B | 4,367 B | 35,185 B | 7,389 B |
| `dist/advanced.cjs` | 18,772 B | 5,245 B | 39,306 B | 8,341 B |

Size tradeoff: adding the single-pass byte-buffer fast path, ASCII/Latin lookup tables, and linear scanners increases unminified gzip size by ~3.0–4.2 KB in exchange for 2.19x–9.19x higher slug throughput (4.01x–11.10x faster than `slugify`), zero regex execution on standard paths, and linear-time `trim: false` edge handling.

## Implementation Notes

- Standard `slug()` calls (`trim: true`, without `remove`, `custom`, `replacements`, or `locale`) use a single-pass byte-buffer fast path (with bounded lookahead on the first camelCase boundary) covering ASCII, Latin-1, Latin Extended-A, Romanian comma-below letters, typographic punctuation (`U+2010`–`U+2027`), built-in semantic symbols, and astral emoji/surrogates with zero regular expressions and zero intermediate arrays.
- A bounded 512-byte scratch buffer avoids per-call buffer allocations for typical slugs and decodes via Node's `Buffer.prototype.toString('latin1')` when validated, falling back to chunked `String.fromCharCode` in browser environments.
- `transliterate()` replaces its 88-branch built-in alternation regex with direct table lookups (with a SIMD pure-ASCII fast skip for longer strings), defers NFD normalization to unmapped code units `>= 0x0180`, and strips combining diacritics with a linear character-code scanner to avoid `RegExp.input` retention.
- `separateWords()`, `separateNumberBoundaries()`, safe-mask `sanitize()`, and `trim: false` edge scanning use linear character-code scanners with zero regular expressions.
- Default option and preserve references avoid per-call object and array allocations, and `uniqueSlug()` / `uniqueSlugSync()` skip option cloning and route omitted options directly to `slug()`'s default fast path.
- Immutable custom replacement maps reuse their compiled expressions and `createSlugger()` prepares preset replacement maps once.
- Synchronous available-slug checks avoid unnecessary Promise suspension.

## Run the Benchmark

```bash
lpm install
lpm run bench -- --run
```

Use a release build and the target Node.js version for release measurements. Save the package versions with each published result.

## Benchmark Limits

- The benchmark measures short, repeated operations in one process.
- The benchmark does not measure application startup or database work.
- The libraries can produce different output for the same input.
- neo.slug has built-in transliteration for selected Latin-script characters only.
