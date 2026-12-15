[![make.fun · u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)
[![rank](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/Maden091/json-flattener/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)
[![reward](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/Maden091/json-flattener/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)

# Fastest Nested JSON Flattener to Dotted CSV

[![make.fun bounty](https://img.shields.io/badge/make.fun-fastest--nested--json--flattener-orange)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)
[![license](https://img.shields.io/badge/license-MIT-blue)](LICENSE)
[![node](https://img.shields.io/badge/node-%3E%3D22-blue)](#run-it)

Entry for the [make.fun "Fastest Nested JSON Flattener to Dotted CSV" bounty](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce).
Reads a JSON array of objects from `/input/<id>.in`, flattens nested objects
into dotted column names (`user.address.city`), and writes CSV to
`/output/<id>.out`. Lowest CPU time wins, so the whole design is about doing
each piece of work exactly once.

## How it stays fast

- **One `JSON.parse`** of the entire input. The engine's native parser beats
  any hand-written JS scanner by a wide margin, so there is no custom lexer.
- **One flattening walk.** Each row is walked once; leaf values are converted
  to their final CSV text on the spot (strings quoted only when they contain
  a comma, quote, LF or CR; arrays compact-stringified; numbers, booleans and
  null rendered directly). The output phase then never re-checks types or
  quoting.
- **Null-prototype objects as maps.** Column registry and per-row cells live
  in `Object.create(null)` objects. They are the fastest string-keyed map
  available here, and they make hostile-but-legal keys like `__proto__`,
  `constructor` and `toString` behave as ordinary column names instead of
  being swallowed by the prototype chain.
- **One sort.** Column names are collected during the walk and sorted once
  with the default comparator (UTF-16 code-unit order).
- **Chunked output.** Rows are assembled into a reused parts array, joined,
  and flushed to the file in ~256 KiB chunks — no single giant string, no
  repeated concatenation of a growing buffer, no per-row syscalls.

## Semantics

- Nested plain objects flatten with dot-joined keys, joined as-is: a literal
  `"a.b"` key and `{"a":{"b":…}}` name the same column.
- Arrays are one cell containing compact `JSON.stringify` of the array.
- `null` and missing keys are empty cells; the column still exists for null.
  An empty object `{}` names no column.
- Fields (header included) are quoted only when they contain a comma, double
  quote, LF or CR; inner quotes are doubled. Empty fields and fields with
  leading/trailing spaces are not quoted. No BOM.
- Every line, including the last, ends with LF. An empty input array `[]`
  produces a single LF; rows with no columns produce an empty header line
  plus one empty line per row.

## Run it

Requires Node.js 22 or newer. No dependencies, no build step, stdlib only.

```sh
node main.ts
```

The program takes no arguments: it reads the single `.in` file in `/input`
and writes the matching `.out` file in `/output`.

## Files

- `main.ts` — the whole program (plain JS syntax, runs directly under Node).
- `LICENSE` — MIT.
