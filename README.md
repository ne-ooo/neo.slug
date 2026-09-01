# @lpm.dev/neo.slug

`@lpm.dev/neo.slug` creates ASCII URL path segments from supported Latin-script
text.

## Features

- **Slug options:** Supports the separator, case, trimming, preserved
  characters, and replacements.
- **Latin-script support:** The package handles common European diacritics and
  selected symbols.
- **Available-slug helpers:** Checks candidates with a `Set` or a synchronous or
  asynchronous function.
- **Subpath imports:** Provides separate core and advanced APIs.
- **TypeScript support:** The package includes strict declaration files.
- **Dependency surface:** The package has no runtime dependencies.

## Install

Install the package with LPM:

```bash
lpm install @lpm.dev/neo.slug
```

## Quick start

```typescript
import { slug } from "@lpm.dev/neo.slug";

slug("Hello World"); // "hello-world"
slug("Café München"); // "cafe-munchen"
slug("I ♥ JavaScript"); // "i-love-javascript"
slug("fooBarBaz"); // "foo-bar-baz"
slug("Hello World", { separator: "_" }); // "hello_world"
slug("Hello World", { lowercase: false }); // "Hello-World"
```

## API

### `slug(input, options?): string`

`slug()` converts a string to an ASCII URL path segment.

**Parameters**

| Name      | Type          | Default  | Description             |
| --------- | ------------- | -------- | ----------------------- |
| `input`   | `string`      | Required | The source text.        |
| `options` | `SlugOptions` | `{}`     | The conversion options. |

**Options**

| Name           | Type                        | Default         | Description                                                           |
| -------------- | --------------------------- | --------------- | --------------------------------------------------------------------- |
| `separator`    | `string`                    | `"-"`           | An empty string, `-`, `.`, `_`, or `~`.                               |
| `lowercase`    | `boolean`                   | `true`          | Converts the result to lowercase.                                     |
| `strict`       | `boolean`                   | `false`         | Removes built-in semantic symbols unless a replacement includes them. |
| `trim`         | `boolean`                   | `true`          | Removes leading and trailing separators.                              |
| `locale`       | `string`                    | Unicode default | Selects the locale for lowercase conversion.                          |
| `preserve`     | `string[]`                  | `[]`            | Preserves selected `-`, `.`, `_`, or `~` characters.                  |
| `remove`       | `RegExp`                    | None            | Changes matches into word boundaries.                                 |
| `replacements` | `Record<string, string>`    | `{}`            | Applies atomic literal replacements.                                  |
| `custom`       | `(input: string) => string` | None            | Applies a custom transliteration function.                            |

**Returns:** `string` — The generated slug.

```typescript
slug("Hello World", { separator: "_" }); // "hello_world"
slug("foo bar baz", { separator: "." }); // "foo.bar.baz"
slug("Hello World", { separator: "" }); // "helloworld"
slug("Hello@World.com", { strict: true }); // "helloworld-com"
slug("-hello world-", { trim: false }); // "-hello-world-"
slug("hello.world", { preserve: ["."] }); // "hello.world"
slug("Hello*World", { remove: /[*]/g }); // "hello-world"
slug("foo & bar", { replacements: { "&": "n" } }); // "foo-n-bar"

const digitNames = ["zero", "one", "two", "three"];
slug("foo123", {
  custom: (value) =>
    value.replace(/\d/g, (digit) => digitNames[Number(digit)] ?? ""),
}); // "fooonetwothree"
```

### `createSlugger(defaultOptions)`

`createSlugger()` returns a slug function with preset options. Call options
override these defaults.

```typescript
import { createSlugger } from "@lpm.dev/neo.slug";

const blogSlugger = createSlugger({
  separator: "-",
  lowercase: true,
  strict: true,
});

blogSlugger("Hello World"); // "hello-world"
blogSlugger("Café München"); // "cafe-munchen"
blogSlugger("Hello World", { lowercase: false }); // "Hello-World"
```

### `uniqueSlug(input, checker, options?): Promise<string>`

`uniqueSlug()` checks available slug candidates asynchronously.

```typescript
import { uniqueSlug } from "@lpm.dev/neo.slug";

const reserved = new Set(["hello-world"]);
await uniqueSlug("Hello World", reserved); // "hello-world-2"
reserved.has("hello-world-2"); // true

const signal = AbortSignal.timeout(2_000);
const checkDatabase = async (candidate: string, signal?: AbortSignal) => {
  return Boolean(await db.posts.findOne({ slug: candidate, signal }));
};

await uniqueSlug("My Post", checkDatabase, {
  maxAttempts: 25,
  signal,
}); // "my-post" or "my-post-2"
```

A `Set` checker reserves the returned candidate without an `await` gap. A
function checker does not reserve the candidate.

Use a database unique constraint with a function checker. Retry the operation
after a constraint conflict.

The default limit is `100` checks. Set `maxAttempts` to an integer from `1`
through `1000`.

Use `signal` to cancel the operation. The checker receives the same signal and
must cancel its own database request.

If the input produces an empty slug, the function throws. If no candidate passes
within the limit, it also throws.

### `uniqueSlugSync(input, reserved, options?): string`

`uniqueSlugSync()` checks candidates against a `Set` and reserves the returned
candidate.

```typescript
import { uniqueSlugSync } from "@lpm.dev/neo.slug";

const reserved = new Set(["test"]);
uniqueSlugSync("Test", reserved); // "test-2"
reserved.has("test-2"); // true
```

## Behavior and limits

The package uses NFD normalization for decomposable diacritics. It also maps
characters that NFD does not handle.

The built-in map includes these character groups:

- Germanic: `ß` → `ss`
- Nordic: `å` → `aa`, `ø` → `o`, `æ` → `ae`
- Polish: `ł`, `ą`, `ć`, `ę`, `ń`, `ó`, `ś`, `ź`, and `ż`
- Czech: `č`, `ď`, `ě`, `ň`, `ř`, `š`, `ť`, `ů`, and `ž`
- Turkish: `ı`, `ğ`, and `ş`
- Romanian: `ă`, `â`, `î`, `ș`, and `ț`
- Vietnamese: `đ`

```typescript
slug("München"); // "munchen"
slug("Zürich"); // "zurich"
slug("Malmö"); // "malmo"
slug("Łódź"); // "lodz"
slug("Kraków"); // "krakow"
```

The built-in map does not transliterate Greek, Cyrillic, Arabic, or CJK scripts.
Unsupported text can produce an empty slug.

Use `custom` to add a transliterator for unsupported scripts:

```typescript
slug("Hello 世界", {
  custom: (input) => input.replace(/世界/g, "world"),
}); // "hello-world"
```

## Security

`@lpm.dev/neo.slug` produces a URL path segment. It does not reserve the result
in persistent storage.

- A function checker can race with another process.
- The application must enforce a unique constraint for stored slugs.
- Unsupported text can produce an empty slug.
- The package rejects separator values outside its URL-safe set.

## Examples

### Create a product slug

```typescript
slug('MacBook Pro 14" (2024)'); // "macbook-pro-14-2024"
slug("iPhone 15 Pro Max - 256GB"); // "iphone-15-pro-max-256-gb"
slug("Sony WH-1000XM5 Wireless Headphones");
// "sony-wh-1000-xm-5-wireless-headphones"
```

### Find a profile slug

```typescript
const username = await uniqueSlug(
  "John Smith",
  (candidate) => db.users.exists({ username: candidate }),
);
// "john-smith" or "john-smith-2"
```

## Migration from `slugify`

`@lpm.dev/neo.slug` uses different defaults and option names.

```diff
- import slugify from "slugify";
+ import { slug } from "@lpm.dev/neo.slug";
```

Map these options:

| `slugify`     | `@lpm.dev/neo.slug` |
| ------------- | ------------------- |
| `replacement` | `separator`         |
| `lower`       | `lowercase`         |

This package uses lowercase output by default. Set `lowercase: false` to keep
uppercase letters.

## Migration from `@sindresorhus/slugify`

Common supported Latin-script input produces similar results. This package has a
smaller transliteration set.

This package also limits separators to its URL-safe set. Run compatibility tests
for all supported input languages.

## Performance

The repository contains reproducible benchmarks for short and long input
strings.

See [BENCHMARKS.md](./BENCHMARKS.md) for the environment, method, results, and
limits.

Run the benchmark suite:

```bash
lpm run bench
```

Benchmark results depend on the runtime, computer, options, and input text.

## Runtime support

- **Node.js:** 18 or later
- **Browsers:** Current browsers with ESM or a compatible bundler
- **Other runtimes:** Deno and Bun through compatible JavaScript entry points
- **Module formats:** ESM and CommonJS
- **TypeScript:** Declaration files are included

## Package entry points

| Import                       | Purpose                             |
| ---------------------------- | ----------------------------------- |
| `@lpm.dev/neo.slug`          | Complete public API                 |
| `@lpm.dev/neo.slug/slug`     | Core slug function                  |
| `@lpm.dev/neo.slug/advanced` | Reusable and available-slug helpers |

## License

MIT. See [LICENSE](./LICENSE).
