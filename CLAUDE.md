# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Package Manager

This project uses **pnpm@11.20.0**. Node.js 24.18+ is required. Ensure both are on PATH before running any commands:

```bash
export PATH="/opt/homebrew/opt/ruby/bin:$PATH"  # required for pod commands on macOS
```

## Common Commands

```bash
# Install all workspace dependencies
pnpm install

# Start all dev servers (host + all mini apps) via mprocs
pnpm start

# Run on iOS / Android
pnpm run:host:ios
pnpm run:host:android

# Install iOS CocoaPods (run after adding native dependencies)
pnpm pods

# Run across all packages
pnpm lint
pnpm test
pnpm typecheck
pnpm format:check

# Run for a single package
pnpm --filter host test
pnpm --filter transfer lint
```

## Architecture

This is a **React Native Banking Super App** (Vietnamese UI, VND, no API — all data mocked in memory) using [Re.Pack](https://re-pack.dev) and **Module Federation V2** (Rspack-based) to load mini apps at runtime as separate JS bundles.

### Workspace packages

| Package             | Role                                                                                                                   |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `packages/host`     | Native shell — owns the native binary, all native deps, the Dashboard screen, top-level stack, MF remotes              |
| `packages/auth`     | Auth mini app — exposes `AuthProvider`, `SignInScreen` (demo account `demo` / `123456`)                                |
| `packages/sdk`      | Shared singleton — `bankStore`, `useBankStore`, `AuthContext`, `useAuth`, formatters, types, `getSharedDependencies()` |
| `packages/transfer` | Transfer mini app — transfer form → success receipt                                                                    |
| `packages/profile`  | Profile mini app — user/account info, sign out                                                                         |

### Module Federation pattern

- **Host** loads remotes eagerly (`eager: true`) and is the only app that runs natively.
- **Mini apps** set `eager: false`, expose only `./App` (their `MainNavigator`), and consume `auth` as a remote.
- All shared deps (react, react-native, navigation libs, sdk) are declared as singletons via `getSharedDependencies()` from `sdk`.
- Each mini app's bundler output `uniqueName` must be unique (e.g. `sas-host`, `sas-transfer`).
- TypeScript declarations for all federated imports live in `packages/host/src/declarations.d.ts`.

### How host loads a mini app

```tsx
// In host — lazy load a remote module via React.lazy + Suspense
const TransferApp = React.lazy(() =>
  randomDelay().then(() => import('transfer/App')),
);

<ErrorBoundary name="Chuyển tiền">
  <React.Suspense fallback={<Placeholder label="Đang tải Chuyển tiền..." />}>
    <TransferApp />
  </React.Suspense>
</ErrorBoundary>;
```

The `randomDelay()` (250–350ms) is intentional for demo purposes — it makes the loading state visible. Remove it for production.

### Native dependencies

**All native deps live in `host`** — mini apps declare them as `peerDependencies` only. When adding a new native dep:

1. Add it to `host/package.json` dependencies
2. Add it to `sdk/lib/dependencies.json` if it should be a MF shared singleton
3. Add it as `peerDependency` in each mini app that uses it
4. Add a `paths` entry in the mini app's `tsconfig.json` pointing to `../host/node_modules/<dep>`
5. Run `pnpm pods` to reinstall iOS pods

### Navigation

Host `MainNavigator` is a native stack: `Dashboard` (host screen) → `Transfer` / `Profile` (remote mini apps). The host stack owns the header and back button for each remote; each mini app's own stack sets `headerShown: false`. From inside a mini app, `navigation.getParent()` is the host stack (used by the Transfer success screen to go back to the Dashboard).

### SDK exports

`packages/sdk` is a shared singleton federated across all mini apps. It exports:

- `bankStore` — in-memory store (`getState`, `subscribe`, `transfer()`, `reset()`) with user, balance, transactions, contacts. Mock data in `src/store/mockData.ts`. Not persisted — resets on app restart and on sign out
- `useBankStore(selector)` — `useSyncExternalStore` hook over `bankStore`
- `AuthContext` / `useAuth()` — `signIn(username, password)`, `signOut()`. Lives in sdk (not auth) so every mini app reads the same context instance that auth's `AuthProvider` provides
- `formatVND`, `formatAmountInput`, `parseAmountInput`, `formatDateTime`, `colors`, and types (`Transaction`, `Contact`, `BankUser`, ...)

### Cross mini app communication

Mini apps never import each other. Shared state and contracts go in `sdk` (singleton): Transfer calls `bankStore.transfer()`, and the host Dashboard and Profile re-render via `useBankStore`. Anything that must be a single instance (context, store, client) must live in `sdk` or be exposed by a remote — a copy bundled into a mini app would be a different instance.

### Auth flow

`AuthProvider` (from `auth` remote) uses a render-prop pattern — it calls `children` with `{ isLoading, isSignout }`. Host's `App.tsx` gates the navigation container behind auth state. Initial state is `isLoading: true` to prevent an unauthenticated shell flash before token restore completes. A fake token is stored in AsyncStorage via `AuthService`. `signOut` also calls `bankStore.reset()`.

### Dev server ports

| App      | Port |
| -------- | ---- |
| host     | 8081 |
| auth     | 9003 |
| transfer | 9001 |
| profile  | 9002 |

### Mocks for standalone development

`auth/mocks/` holds stubs for auth's federated modules (used by host's Jest setup). `profile/mocks/AuthContext.ts` provides a fake `AuthContext` value for Profile's standalone `App.tsx`.

### Rspack / Re.Pack config

Each package has an `rspack.config.ts`. The loader used is `@callstack/repack/babel-swc-loader`. Asset transforms use `getAssetTransformRules()` — mini apps use `{inline: true}`.

### Testing

Host has a Jest test suite (`pnpm --filter host test`). Key mocks in `packages/host/jest.setup.js`:

- `react-native-gesture-handler/jestSetup`
- `react-native-bootsplash` — mocked
- `@callstack/repack/client` — mocked with `auth`, `transfer`, `profile` container stubs

Tests: `src/__tests__/App-test.tsx` (smoke) and `src/__tests__/Dashboard-test.tsx` (`bankStore` + Dashboard navigation/re-render).
