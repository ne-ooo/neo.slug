# Performance Benchmarks

The benchmark compares `@lpm.dev/neo.slug`, `slugify`, and `@sindresorhus/slugify`.

The libraries do not support the same scripts and options. Treat these results as implementation measurements, not feature-equivalent comparisons.

## Latest Local Run

The latest run used Node.js 26.5.0 and the locally resolved dependencies on macOS. Higher values are better.

| Scenario | neo.slug | slugify | @sindresorhus/slugify |
| --- | ---: | ---: | ---: |
| Simple strings | 3,655,139 ops/s | 2,028,057 ops/s | 3,295 ops/s |
| Special characters | 1,792,017 ops/s | 1,622,991 ops/s | 3,230 ops/s |
| German text | 1,824,675 ops/s | 1,743,066 ops/s | 3,246 ops/s |
| camelCase | 1,713,940 ops/s | 1,928,416 ops/s | 3,234 ops/s |
| Long strings | 1,607,845 ops/s | 461,123 ops/s | 3,096 ops/s |
| Complex content | 708,129 ops/s | 690,938 ops/s | 3,126 ops/s |
| Strict mode | 2,394,123 ops/s | 1,389,265 ops/s | 3,282 ops/s |
| Custom separator | 2,964,226 ops/s | 1,398,631 ops/s | 3,374 ops/s |

These results apply only to this run. Hardware, Node.js, package versions, options, and input text change the results.

## Change From the Baseline

The baseline and optimized measurements came from separate runs in the same environment.

| Scenario | Baseline | Optimized | Ratio |
| --- | ---: | ---: | ---: |
| Simple strings | 858,993 ops/s | 3,655,139 ops/s | 4.26x |
| Special characters | 611,203 ops/s | 1,792,017 ops/s | 2.93x |
| German text | 585,014 ops/s | 1,824,675 ops/s | 3.12x |
| camelCase | 574,181 ops/s | 1,713,940 ops/s | 2.99x |
| Long strings | 542,373 ops/s | 1,607,845 ops/s | 2.96x |
| Complex content | 403,837 ops/s | 708,129 ops/s | 1.75x |
| Strict mode | 697,002 ops/s | 2,394,123 ops/s | 3.44x |
| Custom separator | 689,582 ops/s | 2,964,226 ops/s | 4.30x |

These ratios apply only to these two runs. They do not guarantee application performance.

## Implementation Notes

- ASCII input skips the replacement and normalization passes when these passes cannot change the result.
- The sanitizer and word separator reuse compiled patterns for safe options.
- Input without digits skips both number-boundary patterns.
- Default options and separator preserve lists reuse shared objects.
- Repeated separators collapse with one compiled pattern pass.
- A preset slugger does not copy its options when a call has no overrides.
- Immutable custom replacement maps reuse their compiled expressions.
- Acronym splitting uses fixed-width matching for linear all-uppercase input.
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
