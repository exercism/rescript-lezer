# rescript-lezer

This is a ReScript grammar for the
[lezer](https://lezer.codemirror.net/) parser system.

## Exercism's fork

This branch is Exercism's fork of [tsnobip/rescript-lezer](https://github.com/tsnobip/rescript-lezer), by tsnobip.
It is published as `@exercism/codemirror-lang-rescript` and powers ReScript in the editor on [exercism.org](https://exercism.org).
Upstream's `main` stays as it is, and our work is on the `exercism` branch.

Install it with:

```bash
npm install @exercism/codemirror-lang-rescript
```

The package keeps upstream's `parser` export and adds CodeMirror 6 support:

```js
import {rescript} from "@exercism/codemirror-lang-rescript"

new EditorView({extensions: [basicSetup, rescript()], parent: document.body})
```

`rescript()` gives highlighting, indentation, folding and completion. Completion offers:

- keywords, global functions such as `ignore`, the standard library's module names, and constructors such as `Some` and `Ok`.
- snippets for `let`, functions, `switch`, `if` and `if`/`else`, record and variant types, `module`, `for`, `while` and `try`.
- the functions in each standard library module after its name and a dot, as in `Array.`, `String.`, `List.`, `Option.`, `Int.` and `Belt.Map.Int.`. Each one shows its type. After `open Belt`, `Array.` offers Belt.Array's functions too.
- the names defined in the file (bindings, parameters, pattern variables, types, constructors and modules), where they are in scope. After a module defined in the file and a dot, it offers that module's names.
- built-in and file-defined types inside a type annotation.

`src/builtins.js` lists the standard library's functions. `scripts/generate-builtins.mjs` writes it from the interface files in the `@rescript/runtime` package. To update it, install that package without saving it, then run:

```bash
npm install --no-save @rescript/runtime@12
npm run build
npm run builtins -- node_modules/@rescript/runtime/lib/ocaml
```

The fork also changes the grammar so that it parses all of the ReScript track's example solutions:

- `%` between two expressions is the remainder operator, as in ReScript 12.
- Value signatures such as `let keep: array<int> => array<int>` can appear at the top level. Exercism's editor uses one language for both `.res` and `.resi` files.
- In `list{first, ...rest}`, `rest` is a binding.

To parse a single expression instead of a full program, set the `top` option to `"SingleExpression"`.

## Building and testing

Run `npm install`, which also builds the package into `dist/`. Run `npm run build` to rebuild it and `npm test` to run the tests.

## Grammar Audit

Use the audit script to find remaining grammar bugs against the official ReScript parser.

The compiler and corpus are pinned in the `vendored/rescript` Git submodule.
Initialize it once, then build the parser comparator with ReScript's OCaml/dune
dependencies installed (see its `CONTRIBUTING.md`):

```bash
git submodule update --init vendored/rescript
cd vendored/rescript
dune build compiler/bsc/rescript_compiler_main.exe
cd ../..
```

### Quick run

```bash
npm install --no-save @rescript/runtime@12
npm run build
npm run audit:grammar
```

### Corpus regression check

```bash
npm run test:corpus
```

This checks the syntax fixtures, runtime packages, and scripts in the pinned
checkout. It also compares fresh and incremental trees across 1,000 reproducible edits.
It fails on compiler-valid parse errors, incremental mismatches, or crashes.
Compiler-rejected fixtures remain visible in the full differential audit.

Upstream's GitHub Actions run this corpus check on pushes and pull requests.
On the `exercism` branch, `.github/workflows/test.yml` runs only `npm test`.

### Strict agreement

```bash
npm run audit:grammar:strict
```

### Custom run

```bash
node scripts/audit-grammar.mjs \
  --mode all \
  --max-files 10000 \
  --fuzz-cases 500 \
  --incremental-cases 300 \
  --include-idempotency \
  --report /tmp/rescript-lezer-audit.json
```

### What it checks

- Differential parse agreement vs ReScript (`-only-parse`) on upstream corpus files
- Mutation fuzzing with mismatch detection
- Incremental parse consistency (incremental tree vs fresh parse)

`--corpus` adds directories to the default corpus. Reports include error positions
and the full source and edit for reproducing fuzz and incremental failures. Use a fixed
`--seed` to reproduce edits, and `--rescript-root` or `RESCRIPT_ROOT` to compare
against another compiler checkout.

## Publishing

To release from the `exercism` branch, set `version` in `package.json` and push a tag of the same version:

```bash
npm version patch # or minor / major
git push origin HEAD --follow-tags
```

`npm version` updates the package and lockfile, commits the change, and creates the version tag. The tag starts `.github/workflows/publish.yml`. The workflow checks that the tag matches `package.json`, builds and tests the package, and publishes it to npm as `@exercism/codemirror-lang-rescript`, using the `exercism` organisation's `NPM_TOKEN` secret.

The code is licensed under an MIT license.
