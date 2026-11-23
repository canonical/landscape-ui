# Frontend

This document captures the frontend implementation conventions that new code should follow in this repository. `ARCHITECTURE.md` describes the current system shape; this file is the prescriptive guide for where new frontend code should go and how it should be organized.

## Structure

The codebase separates concerns by responsibility:

- `src/pages/` contains route-level pages and page containers
- `src/features/` contains domain-owned behavior and feature-specific UI
- `src/components/` contains shared components used across multiple domains
- `src/context/`, `src/hooks/`, `src/libs/`, and `src/api/` provide cross-cutting infrastructure

Prefer these boundaries when adding code:

- put route entrypoints and page assembly in `pages`
- put domain logic and domain-specific UI in `features`
- put broadly reusable UI in `components`

## Component Folder Structure

Prefer directory-based component structure over flat single-file exports once a component has meaningful internal complexity.

### Default shape

For most non-trivial components, prefer:

- `ComponentName/ComponentName.tsx`
- `ComponentName/ComponentName.test.tsx`
- `ComponentName/ComponentName.module.scss` when needed
- `ComponentName/index.ts`

Add colocated supporting files when the component needs them:

- `constants.ts`
- `helpers.ts`
- `types.ts`

When a documentation URL is used in more than one component, place it in `src/constants/documentationUrls.ts` and import it from `@/constants` instead of duplicating it in local `constants.ts` files. Build all documentation URLs from `EXTERNAL_PATHS.documentation` in `src/libs/routes/external.ts`.

### Nested `components/` folders

Use an internal `components/` subfolder when a parent component owns tightly related child components that are not intended to become broad shared primitives.

Current examples of this pattern already exist in:

- `src/components/form/CronSchedule/`
- `src/components/form/ScheduleBlock/`
- `src/components/layout/TablePagination/`

Use this structure when:

- the parent component has multiple child views or controls
- the child pieces are tightly coupled to the parent workflow
- extracting those pieces into top-level shared components would make ownership less clear

Do not create nested `components/` folders just to add ceremony around a simple component.

### Types files

For new implementation-local component types, prefer colocated `types.ts`.

Use a local types file when:

- the props or supporting types are large enough to distract from the component
- the same local types are shared across the component, helpers, and tests
- the types belong to the component implementation rather than to the whole feature domain

The repo currently contains a mix of `types.ts` and older `types.d.ts` files. Treat `types.ts` as the preferred direction for new work unless there is a specific reason to use declaration-file behavior.

### Flat legacy structures

Some shared components still use flatter or older folder layouts.

That is current repo reality, but not the preferred direction for new work. When touching those components meaningfully:

- prefer moving them toward the standard folder structure
- colocate tests, styles, helpers, constants, and local types
- only do the migration opportunistically when it keeps the change readable and low-risk

Do not create a large mechanical reorganization unless the work is being done under a dedicated plan.

## Code Placement Direction

For new code, prefer feature ownership over central dumping grounds.

### Hooks

- Put domain-specific hooks inside the owning feature.
- Reserve `src/hooks/` for hooks that are genuinely cross-cutting across multiple domains.
- If a hook mostly exists to serve one feature, it should live with that feature even if it is reused by multiple components inside that feature.

Examples of hooks that should generally stay feature-owned:

- data-fetching hooks for one domain
- mutation hooks for one domain
- feature-specific derived-state hooks
- hooks that encode role, package, repository, or administrator workflows

Examples of hooks that belong in `src/hooks/`:

- auth and account access hooks
- env hooks
- page-parameter and URL-state hooks
- side-panel or notification hooks
- generic selection, sort, or shared interaction hooks

Because the current repo still contains some domain hooks under `src/hooks/`, treat this as the direction for new code and for opportunistic migrations rather than as a statement that the migration is already complete.

### API And Data Access

- Put feature-specific data access close to the owning feature when the API shape is domain-specific.
- Reserve `src/api/` for shared fetch providers and app-wide API infrastructure.
- Avoid growing large central hooks or API modules that mix unrelated domains.

### Types

- Keep feature-owned types close to the feature when they are not broadly shared.
- Keep app-wide or reused domain contracts in shared type locations only when they are truly consumed across domains.

## Routing and Loading

- Route elements are lazy-loaded through `src/routes/elements.tsx`.
- New route-level pages should follow the same pattern so loading behavior stays consistent.
- Dashboard and auth routes are declared separately and wrapped in the appropriate guards.

## TypeScript and Imports

- TypeScript runs in strict mode with `noImplicitAny` and `noUncheckedIndexedAccess`.
- Use the `@/` alias for imports rooted at `src/`.
- ESLint enforces `@typescript-eslint/consistent-type-imports`; prefer `import type` where applicable.
- ESLint restricts deep imports matching `@/features/*/*`; prefer feature entrypoints and public surfaces over reaching into internals.
- Test mocks under `src/tests/mocks/` are restricted to test code and the `src/tests/` area.

## Providers and Shared Context

- Global provider composition is documented in `ARCHITECTURE.md`.
- Add a new provider only when the state or service is truly app-wide or needs to be installed high in the tree.
- Prefer feature-local state, hooks, and query composition over adding new global context by default.
- Route guards and environment-aware behavior should stay close to routing and provider boundaries.

## Styling

- Styling is primarily co-located with components using `*.module.scss`.
- The build runs `tcm` against `src/**` for SCSS modules, so CSS module type generation must continue to work.
- Stylelint covers SCSS files in CI, and Prettier checks Markdown and other formatted assets.

## Pragma design system (@canonical/pragma)

Pragma is Canonical's next-generation design system and the successor to vanilla-framework and
`@canonical/react-components`. The app currently has Pragma's A1 setup in place through
`@canonical/styles-vanilla-adapter`, `@canonical/react-ds-global`, `@canonical/react-ds-global-form`,
and `@canonical/ds-assets`; component migration remains incremental, so many surfaces still use
vanilla and `@canonical/react-components`. For component-specific mappings and migration rules, see:

- [pragma/buttons.md](pragma/buttons.md): Pragma `Button` variant mappings, action/loading/disabled states, icon-only and navigation-link conventions

### Vanilla and Pragma cascade layers

Vanilla and Pragma share the page through `@canonical/styles-vanilla-adapter`, which puts both
frameworks in cascade layers and confines each to its own elements:

- The layer order statement (`vanilla.escapes, vanilla, boundary, normalize, ds.*, lib, app`)
  must be the first rule the browser reads. `src/styles/index.scss` starts with the adapter's
  `layers.css`, and `index.html` repeats the statement inline before any other stylesheet, because
  production CSS chunks can mention `ds.*` layers before the entry stylesheet loads. Keep the
  inline copy in sync with the adapter's `layers.css` when upgrading.
- Vite links `src/styles/index.scss` (Vanilla and Landscape's global styles, wrapped in
  `@layer vanilla`) as the first stylesheet in the HTML via the `global-styles-first` plugin in
  `vite.config.ts`. In production it is a separate build entry so component CSS wins when selectors
  have equal specificity. Keep this bundle out of `src/main.tsx`: importing it there lets Vite emit
  it after shared component styles in production.
- Everything Vanilla-era goes directly in `@layer vanilla`: `src/styles/index.scss` wraps the
  Vanilla SCSS bundle, and `vanillaLayerPlugin` in `vite.config.ts` wraps
  `@canonical/react-components` CSS and every `*.module.scss` at build time. Do not use sublayers of
  `vanilla`: the adapter's own rules (for example its text-size rules) are written directly in
  `vanilla` and would outrank every sublayer.
- `src/main.tsx` imports `@canonical/styles-vanilla-adapter/adapter.css` (Pragma's tokens, reset,
  typography and the boundary) instead of `@canonical/styles`, followed by
  `src/styles/vanilla-text-size-shim.css` (a temporary local copy of `text-size.css` from
  `canonical/pragma-web#1585`, wrapped in `@layer vanilla`, to delete once the adapter release
  includes it), `src/styles/pragma-button-shims.css` (temporary `@layer app` bugfix shims for
  `@canonical/react-ds-global@0.47.0` `Button`; see [pragma/buttons.md](pragma/buttons.md)), and
  `@canonical/react-ds-global-form/dist/esm/index.css`. `index.html` sets Pragma's
  `app comfortable light` root classes on `<html>`, and the pre-paint theme script together with
  `ThemeProvider` (`src/context/theme.tsx`) keeps `light`/`dark` on `<html>` in sync with
  `body.is-dark`.
- The adapter's boundary reverts Vanilla inside every Pragma `.ds` element. When a Pragma container
  holds Vanilla content (for example a `Card.Content` with a Vanilla table, or an `Accordion.Item`
  with Vanilla checkboxes), add `ds-permeable` to the element that directly wraps the Vanilla
  content so its children get Vanilla styling again. Prefer a permeable inner wrapper over making a
  Pragma element with its own native-element styling (such as the Accordion `summary`) permeable.
- Rules in a CSS module that target Pragma elements (`.ds` roots, or classes passed to Pragma
  components) must go in a top-level `@layer app { … }` block; the plugin leaves that block in
  `app`, above Pragma's component layers. Rules for Vanilla elements stay unlayered in the module
  and land in `vanilla`.

### Fonts and icons

`src/main.tsx` also imports `@canonical/styles/fonts`, which provides the `Ubuntu Sans` font
family used by Pragma's typography tokens. `src/styles/partials/_vanilla-config.scss` points
Vanilla's `$font-base-family` at the same family, so both frameworks render one font face.

Pragma icon assets come from `@canonical/ds-assets/icons` and are served at `/icons` by
`createPragmaIconsPlugin` in `vite.config.ts`; production builds copy the same assets to
`dist/icons`, and Debian packaging includes that directory in the deployed dashboard files. The
production backend serves them at site-root `/icons`, independently of `VITE_ROOT_PATH`
(`/portal/` in production). Keep CSS icon URLs root-absolute and let Pragma components such as
`TableIcon` use the default `rootPath="/icons"`; do not prepend the dashboard router base.

For production verification, check SVG content and actual rendering, not just HTTP status.
`/portal/icons/...` can redirect to a `200 text/html` SPA fallback instead of serving an SVG.

When migrating components, import non-form components from `@canonical/react-ds-global` and form
components from `@canonical/react-ds-global-form`. `vitest.config.ts` currently inlines
`@canonical/react-ds-global` so its side-effect CSS imports are handled by the existing
`styleMock` alias and its dangling sourcemap references are stripped during tests.

### Pragma migration guardrail

`PRAGMA_MIGRATED_COMPONENTS` in `eslint.config.mjs` lists the components whose migration is
complete. Importing a listed component, or its `Props` type, from `@canonical/react-components` is
a lint error, so finished migrations cannot regress. When a migration PR removes the last legacy
import of a component, add the component to that list in the same PR. Partially migrated
components stay off the list until no legacy imports remain. Only list names that
`@canonical/react-components` exports.

Lint checks imports only, so follow this by convention: if Pragma ships the component, use it. Do
not recreate it with Vanilla `p-*` classes or custom classes.

### Pragma CLI, MCP server, and agent skill

`@canonical/pragma-cli` is a pinned devDependency. It answers questions about the design system
from an offline knowledge graph covering blocks (components, patterns, layouts), tiers, modifier
families, and code standards. Use it instead of guessing component names or props:

```
pnpm exec pragma block lookup <Component>     # anatomy, modifiers, properties
pnpm exec pragma block list                   # every block in scope, with its tier
pnpm exec pragma standard list --category react
pnpm exec pragma skill list                   # upstream workflow skills (adoption tracks, audits)
```

`pragma.config.ts` sets the default tier scope to `apps_landscape`, so reads include the global,
shared-apps, and Landscape-specific blocks. Most Landscape-tier blocks are documented specs
without a shipped implementation. Their conventional package, `@canonical/react-ds-app-landscape`,
is not a dependency yet.

The same graph is available to AI agents through `pragma mcp serve`. `.mcp.json` registers it for
Copilot CLI and Claude Code. To use it in another editor, add a server that runs
`pnpm exec pragma mcp serve` from the repository root. `.github/skills/pragma/SKILL.md` maps
Pragma's upstream workflow skills to this repository and lists the Landscape-specific overrides.

To get token autocompletion in stylesheets, run `pnpm exec pragma setup lsp` once per machine.

## Testing

- Follow [testing/index.md](testing/index.md) for the repository testing contract and [verification/index.md](verification/index.md) for completion criteria.

## Tooling Constraints

Current enforced constraints from repo tooling include:

- ESLint for TypeScript and React correctness
- Prettier checks for Markdown and other formatted files in CI
- Stylelint for SCSS
- typed CSS module generation as part of the build

Before landing frontend changes, verify the change is compatible with:

- `pnpm run lint`
- `pnpm prettier --check`
- relevant Vitest or Playwright coverage for the area being changed
- visual or interaction verification when the change affects UI behavior
