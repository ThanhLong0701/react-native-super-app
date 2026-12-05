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

| Package             | Role                                                                                                                          |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `packages/host`     | Native shell — owns the native binary, all native deps, the Dashboard screen, top-level stack, MF remotes                     |
| `packages/auth`     | Auth mini app — exposes `AuthProvider`, `SignInScreen` (demo account `demo` / `123456`)                                       |
| `packages/sdk`      | Shared singleton — bridge catalog + `useBridge`/`useBridgeQuery`, `AuthContext`, formatters, types, `getSharedDependencies()` |
| `packages/transfer` | Transfer mini app — transfer form → host review screen → result                                                               |
| `packages/profile`  | Profile mini app — user/account info, sign out                                                                                |

### Module Federation pattern

- **Host** loads remotes eagerly (`eager: true`) and is the only app that runs natively.
- **Mini apps** set `eager: false`, expose only `./App` (their `MainNavigator`), and consume `auth` as a remote.
- All shared deps (react, react-native, navigation libs, sdk) are declared as singletons via `getSharedDependencies()` from `sdk`.
- Each mini app's bundler output `uniqueName` must be unique (e.g. `sas-host`, `sas-transfer`).
- TypeScript declarations for all federated imports live in `packages/host/src/declarations.d.ts`.

### How host loads a mini app

Mini apps are declared in `host/src/miniapps/registry.ts` (title, route, `load: () => import('transfer/App')`, granted capabilities). The Dashboard opens one via `openMiniApp(id, navigate)` (`launcher.ts`), which refreshes the kill switch first. `MiniAppHost.tsx` mounts it: creates a handle, binds the broker to it, and renders `ErrorBoundary` + `Suspense` + `BridgeProvider` around the lazy remote.

The `randomDelay()` (250–350ms) in `registry.ts` is intentional for demo purposes — it makes the loading state visible. Remove it for production.

### Native dependencies

**All native deps live in `host`** — mini apps declare them as `peerDependencies` only. When adding a new native dep:

1. Add it to `host/package.json` dependencies
2. Add it to `sdk/lib/dependencies.json` if it should be a MF shared singleton
3. Add it as `peerDependency` in each mini app that uses it
4. Add a `paths` entry in the mini app's `tsconfig.json` pointing to `../host/node_modules/<dep>`
5. Run `pnpm pods` to reinstall iOS pods

### Navigation

Host `MainNavigator` is a native stack: `Dashboard` (host screen) → `Transfer` / `Profile` (remote mini apps), plus `TransferReview` (host-owned modal confirmation screen). The host stack owns the header and back button for each remote; each mini app's own stack sets `headerShown: false`. Mini apps go back to the Dashboard via `bridge.navigation.goHome()`, not `navigation.getParent()`. Host services navigate through `navigationRef` (`host/src/navigation/navigationRef.ts`).

### SDK exports

`packages/sdk` is a shared singleton federated across all mini apps. It exports:

- Bridge (`src/bridge/`): `catalog` (every method a mini app may call, with its capability and read/write kind; types in `BridgeMethods`), `createBridge`, `BridgeProvider`, `useBridge()`, `useBridgeQuery(method)`, `BridgeError` / `isBridgeError`, `createMockBridge()` for standalone runs. There is deliberately no `confirm*` method
- `AuthContext` / `useAuth()` — `signIn(username, password)`, `signOut()`. Lives in sdk (not auth) so host and auth share one context instance. Mini apps must not use it (lint) — they call `bridge.session.signOut()`
- `lib/eslintMiniApp.js` — ESLint rules every mini app loads (no imports of host/mock-backend/other mini apps, no `fetch`, `NativeModules`, AsyncStorage, `useAuth`)
- `formatVND`, `formatAmountInput`, `parseAmountInput`, `formatDateTime`, `colors`, and types (`Transaction`, `Contact`, `BankUser`, ...)

### Cross mini app communication

Mini apps never import each other and never read host data directly. They call `bridge.*` methods from the catalog; the host's broker (`host/src/bridge/broker.ts`) checks every call — handle active, session generation, kill switch, write needs a fresh kill switch config, capability from the registry, strict input validation — then runs the handler (`handlers.ts`). Errors reaching a mini app are catalog codes only.

Transfers: Transfer calls `transfer.createDraft` then `transfer.requestReview({draftId})`. The host `TransactionCoordinator` (`host/src/transactions/`) opens `ReviewScreen` with the backend snapshot, takes the OTP (demo `123456`), confirms with an idempotency key, never resends on timeout (looks the attempt up instead), and resolves the mini app's promise with a filtered `TransferOutcome`. The workflow continues even if the mini app unmounts.

Data: the in-memory backend is `host/src/mock-backend` (only host imports it). Host screens read it via `useAccount(selector)` (`host/src/state/accountStore.ts`); mini apps read via `useBridgeQuery`, which refetches when the backend notifies a change. Anything that must be a single instance (context, client) must live in `sdk` or be exposed by a remote — a copy bundled into a mini app would be a different instance.

### Auth flow

`AuthProvider` (from `auth` remote) uses a render-prop pattern — it calls `children` with `{ isLoading, isSignout }`. Host's `App.tsx` gates the navigation container behind auth state. Initial state is `isLoading: true` to prevent an unauthenticated shell flash before token restore completes. A fake token is stored in AsyncStorage via `AuthService`. On sign-out, host's `SessionWatcher` (`App.tsx`) bumps the session generation (old handles stop working), cancels unsubmitted transactions and resets the mock backend.

### Dev server ports

| App      | Port |
| -------- | ---- |
| host     | 8081 |
| auth     | 9003 |
| transfer | 9001 |
| profile  | 9002 |

### Mocks for standalone development

`auth/mocks/` holds stubs for auth's federated modules (used by host's Jest setup). Transfer's and Profile's standalone `App.tsx` wrap the navigator in `BridgeProvider` with `createMockBridge()` from sdk.

In `__DEV__`, the Dashboard shows a "Demo controls" panel (`host/src/components/DevPanel.tsx`) to change the Transfer kill switch and simulate confirm timeouts.

### Rspack / Re.Pack config

Each package has an `rspack.config.ts`. The loader used is `@callstack/repack/babel-swc-loader`. Asset transforms use `getAssetTransformRules()` — mini apps use `{inline: true}`.

### Testing

Host has a Jest test suite (`pnpm --filter host test`). Key mocks in `packages/host/jest.setup.js`:

- `react-native-gesture-handler/jestSetup`
- `react-native-bootsplash` — mocked
- `@callstack/repack/client` — mocked with `auth`, `transfer`, `profile` container stubs

`jest.setup.js` also sets the mock backend latency to 0 (timers are faked globally). `src/testing/flush.ts` flushes pending promises.

Tests in `src/__tests__/`: `App-test.tsx` (smoke), `Dashboard-test.tsx` (launcher, kill switch, re-render), `broker-test.ts` (catalog + every broker check), `coordinator-test.ts` (transaction state machine, timeouts, double tap), `mockBackend-test.ts` (balance edges, idempotency, ABANDONED). Mini apps have no Jest setup yet.
