# ADR 0003: Dynamic ESM Import Resolution

## Context

The `@earendil-works/pi-coding-agent` package is distributed strictly as an ES Module (ESM) with no CommonJS (CJS) compatibility. Because our `omniloop` project is compiled as CommonJS (`module: commonjs`), TS compilation normally translates standard relative dynamic `import()` calls into `require()` statements in the compiled output.

When executing the application under `ts-node`, Node.js throws `ERR_PACKAGE_PATH_NOT_EXPORTED` because it attempts to load the package via CommonJS `require()`, which is unsupported by the package.

## Options Considered

### Option A: Convert Project to ESM

Add `"type": "module"` to `package.json`, set `"moduleResolution": "NodeNext"` in `tsconfig.json`, and append `.js` to all relative imports.

- **Pros**: Native ESM compatibility.
- **Cons**: Requires rewriting all imports, forces Jest to run in ESM context (requiring complex `--experimental-vm-modules` flags and environment setups).

### Option B: Use `eval` Dynamic Import (Chosen)

Load the package using `eval("import('@earendil-works/pi-coding-agent')")`.

- **Pros**: Bypasses the TypeScript compiler transpilation entirely. The dynamic `import()` is kept intact as a native ESM import in the JavaScript output. Node.js resolves it as a native ES Module dynamically, even in a CommonJS context.
- **Cons**: Bypasses compile-time type-safety for that import statement (solved by explicitly typing callbacks/parameters).

## Decision

We adopted **Option B** to preserve the CommonJS environment and Jest testing framework stability, while easily consuming the ESM-only SDK packages.
