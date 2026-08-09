# Performance Benchmarks

The benchmark compares `@lpm.dev/neo.slug`, `slugify`, and `@sindresorhus/slugify`.

The libraries do not support the same scripts and options. Treat these results as implementation measurements, not feature-equivalent comparisons.

## Latest Local Run

The latest run used Node.js 26.5.0 and the locally resolved dependencies on macOS. Higher values are better.

| Scenario | neo.slug | slugify | @sindresorhus/slugify |
| --- | ---: | ---: | ---: |
| Simple strings | 3,194,756 ops/s | 1,639,989 ops/s | 2,925 ops/s |
| Special characters | 1,756,686 ops/s | 1,499,299 ops/s | 2,393 ops/s |
| German text | 1,224,574 ops/s | 1,476,467 ops/s | 2,078 ops/s |
| camelCase | 910,622 ops/s | 1,197,977 ops/s | 2,131 ops/s |
| Long strings | 1,048,412 ops/s | 331,095 ops/s | 2,198 ops/s |
| Complex content | 514,685 ops/s | 567,133 ops/s | 2,517 ops/s |
| Strict mode | 1,511,697 ops/s | 895,802 ops/s | 1,970 ops/s |
| Custom separator | 1,850,350 ops/s | 1,016,284 ops/s | 1,899 ops/s |

These results apply only to this run. Hardware, Node.js, package versions, options, and input text change the results.

## Change From the Baseline

The baseline and optimized measurements came from separate runs in the same environment.

| Scenario | Baseline | Optimized | Ratio |
| --- | ---: | ---: | ---: |
| Simple strings | 858,993 ops/s | 3,194,756 ops/s | 3.72x |
| Special characters | 611,203 ops/s | 1,756,686 ops/s | 2.87x |
| German text | 585,014 ops/s | 1,224,574 ops/s | 2.09x |
| camelCase | 574,181 ops/s | 910,622 ops/s | 1.59x |
| Long strings | 542,373 ops/s | 1,048,412 ops/s | 1.93x |
| Complex content | 403,837 ops/s | 514,685 ops/s | 1.27x |
| Strict mode | 697,002 ops/s | 1,511,697 ops/s | 2.17x |
| Custom separator | 689,582 ops/s | 1,850,350 ops/s | 2.68x |

These ratios apply only to these two runs. They do not guarantee application performance.

## Implementation Notes

- ASCII input skips the replacement and normalization passes when these passes cannot change the result.
- The sanitizer and word separator reuse compiled patterns for safe options.
- Input without digits skips both number-boundary patterns.
- Default options and separator preserve lists reuse shared objects.
- Repeated separators collapse with one compiled pattern pass.
- A preset slugger does not copy its options when a call has no overrides.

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
