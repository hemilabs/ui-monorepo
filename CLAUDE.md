# CLAUDE.md

This file is the single source of truth for the repo's coding conventions.

Read the structure of the repo in the project [README](./README.md).

Read [docs/DOMAIN.md](./docs/DOMAIN.md) before working on anything that touches the domain rather than plain plumbing: tunneling in either direction, tunnel operation statuses and their transitions, wait times, vaults, partner bridges, or how transaction history is synced. It explains what Hemi is and how the tunnel behaves, which is the background needed to tell a correct change from a plausible one.

Consider these defaults whenever writing/updating code; make them take precedence by default, unless stated otherwise. Each section states the files it applies to: apply a section only when the file being added or changed matches its scope, and ignore that section entirely otherwise.

## General rules

_Applies to all code._

- After applying changes, if any variable, import or constant becomes unused, remove them.
- When adding dependencies in a package.json, use a version that's already installed in other projects' package.json. This should prevent having multiple versions of the same package.
- When updating a project, prefer using the same language that is already used. If the project is TypeScript based, use TypeScript. If it is JavaScript based, prefer JavaScript. If it uses both, or it is a new project from scratch, prefer TypeScript if possible.
- When updating a project, prefer using the same module system for organizing and reusing code. If the project already used CommonJS, keep using it. If the project uses ESM, use ESM. If starting a new project from scratch, prefer using ESM.
- If some functionality needs to be exported into a reusable package, they must be added as a new project under the [packages folder](./packages).
- For any web3 code, like reading or writing to smart contracts, use `viem`, and `wagmi` if needed.
- Do not use arrow functions, except when the function consists of only one statement. In those cases, use arrow functions without brackets.
- When adding tests, the `test` folder replicates the folder structure where the file being tested is imported from. To run the test, use `pnpm test` in the project folder.
- Each new test must fail when the behavior it names breaks: break the line under test, run the test and see it fail. Common traps: a text assertion that matches a substring of the name used to find the element, a guard against repeated events tested with a single event, and an order the fix depends on that no test pins.
- When adding a `vitest.config.ts`, use this configuration:

```typescript
import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    clearMocks: true,
  },
})
```

With that vitest config, there's no need to use

```ts
beforeEach(function () {
  vi.clearAllMocks()
})
```

in tests as the vitest config will automatically clear the mocks.

- After writing all the code, format with prettier. Prettier is installed in the root of the repo. You can get the prettier version from the root's package.json. To format the code, you can use `pnpm format:write`
- Do not export/expose functions unless they are strictly needed. To verify that there are no unused exports, we use `knip`. There is a command in the root repo, `pnpm deps:check`
- Prefer functions like filter, map, reduce, over for, while loops for better readability, unless the complexity/performance impact favors the latter over the former.
- When placing object keys, place them in ascending sorted order. This applies when creating objects, or defining properties in parameters / arguments / types.
- Use `camelCase` for variable and function names, as well as file names. If reading a variable from another package does not follow this convention, it is preferred to convert it into a new variable that does follow it, and use the new variable instead.
- When defining parameters for a function, prefer using an object if 3 or more parameters are required. Some exceptions are when the function is a facade/adapter of another known function, and in those cases it may be preferable to maintain a similar signature.
- If changes into a config file are needed, ask before executing them. Config files are sensible changes and may impact many places, so they need to be careful reviewed.
- Each workspace should have a README: an overview of what the workspace is, how to set it up and use it, and its contract.
- Update documentation only when someone using the workspace (a caller, an operator, a developer running it) needs to know about the change to keep using it correctly, e.g. a renamed export, a new env var or a field that can now be null. Leave out what the code at the place of change already shows and bug fixes keep changing: fallbacks, mirrored UI logic and why a line is written a certain way. Keep how components connect (which workspace, service or store feeds which, and the data they share) and what the code can't show: behavior of external contracts and libraries, values mirrored from them and known limitations. Put the non-obvious "why" behind bug fixes and internals in a code comment or TSDoc next to the code, and the rest in the PR description.
- When adding environment variables, update the README of the project with its name. These env variables may also be added to the workflow files in the [.github](./.github) folder if their values are to be read from GitHub Actions vars and secrets
- The pnpm version is pinned via the `packageManager` field in `package.json`: once in the root and once in each service that ships in a Docker image (portal-backend/api, portal-backend/cron/\*). When bumping pnpm, update all of them — they must stay in sync. Per-service fields are required because corepack's activation is per-user — without the field in the image, the `node` user would download a default pnpm at runtime instead of the pinned version. All images (portal-backend/api and portal-backend/cron/\*) build from the repo root, so their build stage reads the root field. Each service's own field is carried into the `pnpm deploy` output, so the runtime `pnpm run start` stays pinned. Dockerfiles only run `corepack enable`; the version itself comes from the relevant `package.json`.

## TypeScript rules

_Applies to `**/*.{ts,tsx}`._

Apply the [general rules](#general-rules) to all code as a base guideline, unless there is an exception.

- When adding a `tsconfig.json` to a Node.js workspace, start with an empty version like this:

```json
{
  "compilerOptions": {
    "erasableSyntaxOnly": true
  },
  "exclude": ["node_modules", "test/*"],
  "extends": "@tsconfig/node24/tsconfig.json",
  "include": ["**/*.ts"]
}
```

Note that `@tsconfig/node24` must be installed in the `package.json`. Install the same exact version that is already part of the [lock file](./pnpm-lock.yaml). If multiple versions are found, use the newest.
This template is for Node.js workspaces; browser workspaces should extend their target-appropriate config, as in `portal/tsconfig.json`.

- Avoid using `any` whenever possible. If a type is not known, prefer using `unknown`
- When adding or updating tests, don't worry about types not compiling. Tests are excluded from `tsconfig.json`, so feel free to leave errors in the IDE. As long as tests run, it is ok - no need to add `as any` in several places to make types compile in test files. Following that line, prefer using partial objects or the minimum object needed so tests pass, even though it may throw compilation errors. Types in tests should be mostly as a guide.
- When defining Interfaces, Types, or inline types, the names of the keys should be sorted in alphabetic order.
- Do not add the return type of a function. Let the TypeScript compiler infer automatically the type returned. When the type is strictly needed, put it on the returned value with `satisfies`, which is the default for returned objects because it also catches misspelled keys. Put the type on the variable that holds the function (`const f: (x: X) => Y = function (x) {...}`) only for what `satisfies` can't cover, such as recursive functions.
- Prefer inline exports over exporting at the end. For example, this is correct

```ts
// prefer exporting inline
export const foo = function () {
  /* ...*/
}
export const baz = function () {
  /* ...*/
}
```

and avoid exporting at the end

```ts
// prefer exporting inline
const foo = function () {
  /* ...*/
}
const baz = function () {
  /* ...*/
}

export { foo, baz }
```

## Frontend rules

_Applies to `**/*.tsx`._

- Use `tailwind` for any CSS code
- Prefer using classes defined by `tailwind`, or by the theme defined in `portal/tailwind.config.ts`. Only when many classes need to be used together (for example, an animation) is it acceptable to create a .css file.
- For querying external data sources that are async, we use `react-query`
- When handling `useQuery` or hooks that use `useQuery`, follow the data-first pattern:

1. First check for data availability. If available, render successfully
2. Then check for errors. If so, render the error state
3. If neither, render loading state

Example:

```typescript
const { data, error } = useTodos()

if (data) {
  return <div>{data.map(renderTodo)}</div>
}
if (error) {
  return 'An error has occurred'
}

return 'Loading...'
```

The data-first pattern does not apply to gates: hooks that decide whether an action is allowed (pause, eligibility, terms, sanctions, location). React Query keeps cached data when a refetch fails, so a gate that trusts `data` first can allow the action on a stale verdict. Gates fail closed: check the error first, and treat loading, error, unresolved and missing input as blocked.

- When creating reusable hooks that internally use `useQuery` or `useMutation`, if the output of these functions is to be returned, don't rename them - just return its return value and let consumers do the rename, if needed.

Example:

```typescript
const useMyHook = function () {
  const someValue = useFoo()
  return useQuery({
    queryFn: () => fetchSome(someValue),
    queryKey: [someValue],
  })
}
```

- All strings that are visible to users must be translated depending on the locale. We use `use-intl` for translated resources.
- Use function-based components in React.

## Portal rules

_Applies to `portal/**`._

Apply the [Frontend rules](#frontend-rules). Check the [portal's README](./portal/README.md) to know about the general overview of the project.  
Furthermore, consider the [code structure](./portal/README.md#structure), which will give hints of where each type of file can be found, or where to place new files when implementing features.

### Rules

- Routing is wired with react-router. The route table is plain data in `utils/routes.ts`, and `app.tsx` at the portal root builds the `<Route>` tree from it, mapping each route id to its element. Pages still live below the `app` folder, but a folder holding a `page.tsx` is not a route on its own: it only becomes reachable once it is added to `utils/routes.ts` and given an element in `app.tsx`. The sitemap is derived from the same table and includes enabled, non-redirect static leaf routes; layout routes contribute their child paths rather than appearing themselves, and parameterized or wildcard paths are omitted. A route id ends in `Redirect` exactly when it is a redirect, and a test enforces it.
- When creating a new component, hook, or function utility, prefer co-locating these new files in the page's private folders, such as `_components`, `_context`, `_fetchers`, `_hooks`, `_types` or `_utils`. This means that each page will have its own folders for these types of files.
  If the component/hook/util is generic enough, they can be created in/moved to their respective folder `components`/`hooks`/`utils` in the root of the portal project.
- Enforce a gate where the action runs, not by hiding UI. Every entry point to a gated action goes through the same gate: the main form, its confirm step, retries of failed operations (local and remote) in the transaction drawer and history, and direct URL access. For Hemi Earn deposits, `useCanDeposit` (resolved by `resolveDepositGate` in `hemi-earn/_utils/depositGate.ts`) handles deposit blockers such as pause state, restricted location, vault listing, and sanctions screening; add these blockers there instead of in a single component. Terms acceptance is handled separately by the terms review flow and rechecked before deposit submission.
- When adding new functions to either `utils` or `_utils`, if they contain logic, add tests in the `test` folder. If the function is only code that calls an external source, tests may be skipped.
- A base component in `components` with interaction logic gets integration tests in the `test` folder. Important components outside `components` can also get them when their interaction logic is worth testing. A `.tsx` test under `test` runs in a real browser (Chromium, with Vitest Browser Mode); a `.ts` test runs in Node. Test behavior (values, roles, focus, callbacks), not class names or styles. Tailwind is not loaded.
- **ALL strings that are visible to users MUST be translated** depending on the locale. The exceptions are numbers in isolation (when they are rendered on their own and not as a part of a string), and if a string consists of a word that is not translated in any language (For example: "Testnet"). Another exception is temporary texts of pages or sections that are behind a feature flag. This means that when a string rendered to the user is added, its translations to all supported languages must be added to the corresponding files in the [messages](./portal/messages) folder. **Never use hardcoded strings in components - always use the translation functions.**
- Numbers visible to users (amounts, fiat values, percentages, chart labels and tooltips) must use the active locale-bound formatter: `useFormat()` from `hooks/useFormat` in components, or `createFormatter(locale)` from `utils/format` in non-component code. Pass the formatter to utilities that format values. Never format without a locale-bound formatter or hardcode a locale (e.g. `'en'`, `'en-US'`, `defaultLocale`).
- When adding translations, follow this pattern:
  - Use `useTranslations('section-name')` hook to get the translation function
  - Add translation keys in a logical hierarchy within the appropriate section
  - Ensure all three language files have the same keys with appropriate translations
  - Keys should be alphabetically sorted
- The current supported languages are English (`en` - it is the default locale), Spanish (`es`) and Portuguese (`pt`).
- **Translations must address the user with a formal, respectful register** (the same "you" the rest of the UI uses). Machine translation defaults to the informal register, so always review the tone of any string you add or edit:
  - **Spanish (`es`)** — use the formal _usted_ form, never the informal _tú_:
    - Possessives: `su` / `sus`, not `tu` / `tus` (e.g. "sus fondos", not "tus fondos").
    - Verbs and imperatives: conjugate for _usted_ — "Haga clic", "Use", "Conecte", "Intente de nuevo" — not "Haz clic", "Usa", "Conecta", "Intenta de nuevo".
    - Pronouns: prefer "le" / "lo" / "la"; avoid "te" / "ti".
  - **Portuguese (`pt`)** — use the _você_ form, never the _tu_ form:
    - Possessives: `seu` / `sua` / `seus` / `suas`, not `teu` / `tua` / `teus` / `tuas` (e.g. "seus fundos", not "teus fundos").
    - Verbs: conjugate for _você_ (third person) — "Clique", "Use" — not "Clica", "Usa".
    - Pronouns: prefer "você" / "lhe"; avoid "te" / "ti" / "contigo".
  - Keep established product terms untranslated, as the rest of the UI does (e.g. "share tokens", "Testnet").

## portal-backend/api rules

_Applies to `portal-backend/api/**`._

- When a change adds or removes an endpoint, or changes its URL path (a route path or a router mount path), stop and tell the user that the DevOps team must update their monitoring. List each affected URL and the type of change (added, removed or changed). Do not open an issue and do not suggest a repository: the user opens the issue manually. Ask the user to confirm that they opened it, and do not mark the task as done until they confirm.

## api rules

_Applies to `api/**` and `portal-backend/**`._

- Until `portal-backend` is fully migrated to `api` (Cloudflare Worker), apply every `portal-backend` change to `api` too, when possible.
