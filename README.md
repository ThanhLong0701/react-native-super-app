# Demo Bank – Super App React Native

App ngân hàng demo xây dựng theo kiến trúc **super app / micro-frontend** cho React Native, dùng [Re.Pack](https://re-pack.dev) và [Module Federation](https://module-federation.io).

- Giao diện tiếng Việt, tiền tệ VND.
- **Không gọi API**: toàn bộ dữ liệu là dữ liệu mẫu nằm trong bộ nhớ.
- Mỗi mini app (Auth, Chuyển tiền, Hồ sơ) là một **bundle JavaScript độc lập**, có dev server riêng, và được app chính (host) tải về lúc runtime.

## Mục lục

- [Chức năng](#chức-năng)
- [Phiên bản](#phiên-bản)
- [Cài đặt](#cài-đặt)
- [Chạy app (môi trường dev)](#chạy-app-môi-trường-dev)
- [Build production](#build-production)
- [Kiến trúc](#kiến-trúc)
- [Chức năng từng package](#chức-năng-từng-package)
- [Cấu trúc thư mục](#cấu-trúc-thư-mục)
- [Kiểm tra chất lượng code](#kiểm-tra-chất-lượng-code)
- [Thêm một mini app mới](#thêm-một-mini-app-mới)

## Chức năng

| Màn hình                | Thuộc package       | Mô tả                                                                                          |
| ----------------------- | ------------------- | ---------------------------------------------------------------------------------------------- |
| Đăng nhập               | `packages/auth`     | Form tên đăng nhập và mật khẩu. Tài khoản demo: **`demo` / `123456`**                          |
| Trang chủ (Dashboard)   | `packages/host`     | Lời chào, thẻ số dư (có nút ẩn/hiện), 2 nút **Chuyển tiền** và **Hồ sơ**, 5 giao dịch gần nhất |
| Chuyển tiền → Biên nhận | `packages/transfer` | Chọn người nhận hoặc nhập số tài khoản, số tiền (có nút chọn nhanh), nội dung; màn biên nhận   |
| Hồ sơ                   | `packages/profile`  | Thông tin cá nhân, tài khoản, số dư; nút **Đăng xuất**                                         |

Luồng sử dụng: **Đăng nhập → Trang chủ → Chuyển tiền / Hồ sơ**.

- Chuyển tiền xong, số dư và giao dịch mới hiện ngay trên Trang chủ và Hồ sơ, vì các mini app dùng chung một store.
- Phiên đăng nhập được lưu lại: tắt app rồi mở lại vẫn vào thẳng Trang chủ.
- Số dư và giao dịch chỉ nằm trong RAM, nên quay về dữ liệu mẫu khi tắt hẳn app hoặc khi đăng xuất.

## Phiên bản

### Công cụ

| Công cụ     | Phiên bản                                                              |
| ----------- | ---------------------------------------------------------------------- |
| Node.js     | ≥ 24.18.0 (xem [`.node-version`](.node-version))                       |
| pnpm        | 11.20.0 (trường `packageManager` trong [`package.json`](package.json)) |
| Ruby        | Bản của Homebrew, dùng để chạy CocoaPods (chỉ cần trên macOS)          |
| Xcode       | Bản hỗ trợ React Native 0.87 (để build iOS)                            |
| Android SDK | minSdk 24 · compileSdk 37 · targetSdk 36                               |

### Thư viện chính

Version được quản lý tập trung trong `catalog` của [`pnpm-workspace.yaml`](pnpm-workspace.yaml):

| Thư viện                                          | Phiên bản  |
| ------------------------------------------------- | ---------- |
| React                                             | 19.2.8     |
| React Native                                      | 0.87.1     |
| Re.Pack (`@callstack/repack`)                     | 5.4.2      |
| Rspack (`@rspack/core`)                           | 2.2.6      |
| Module Federation (`@module-federation/enhanced`) | 2.9.1 (V2) |
| `@react-navigation/native`                        | 7.4.1      |
| `@react-navigation/native-stack`                  | 7.19.2     |
| `@react-native-async-storage/async-storage`       | 3.1.1      |
| `react-native-paper`                              | 5.15.3     |
| `babel-plugin-react-compiler`                     | 1.x        |
| TypeScript                                        | 6.x        |
| Jest                                              | 29.x       |

## Cài đặt

```bash
# 1. Cài pnpm đúng phiên bản
npm install -g pnpm@11.20.0

# 2. macOS: dùng Ruby của Homebrew cho CocoaPods
export PATH="/opt/homebrew/opt/ruby/bin:$PATH"

# 3. Cài dependency cho toàn bộ workspace (chạy ở thư mục gốc)
pnpm install

# 4. iOS: cài CocoaPods
pnpm pods
```

> Chỉ cần chạy lại `pnpm pods` khi thêm hoặc đổi **native dependency**.

## Chạy app (môi trường dev)

Cần mở **2 terminal**, cả hai đều ở thư mục gốc.

**Terminal 1: bật 4 dev server**

```bash
pnpm start
```

Lệnh này dùng [mprocs](https://github.com/pvolok/mprocs) để chạy song song các dev server:

| App      | Port |
| -------- | ---- |
| host     | 8081 |
| transfer | 9001 |
| profile  | 9002 |
| auth     | 9003 |

Trong giao diện mprocs, dùng phím ↑/↓ để chọn process và xem log, nhấn `q` để thoát.

**Terminal 2: build native và mở app trên máy ảo**

```bash
pnpm run:host:ios        # iOS Simulator
pnpm run:host:android    # Android Emulator (cần mở emulator trước)
```

Lệnh này chạy với `--no-packager`, nên **bắt buộc** phải chạy `pnpm start` ở Terminal 1 trước.

**Lưu ý**

- **Android:** emulator không truy cập được `localhost` của máy tính, nên cần chuyển tiếp các port:
  ```bash
  for p in 8081 9001 9002 9003; do adb reverse tcp:$p tcp:$p; done
  ```
- **Chạy cho một platform:** dùng `pnpm exec mprocs -c mprocs/host-ios.yaml` (hoặc `mprocs/host-android.yaml`).
- **Sau khi sửa `rspack.config.ts`** hoặc đổi tên mini app: phải **tắt và chạy lại `pnpm start`**, rồi reload app. Nếu không, app vẫn chạy bundle cũ và sẽ báo lỗi kiểu `Cannot find module 'transfer/App'`.
- Nếu một dev server không chạy, màn hình tương ứng sẽ hiện thông báo "Không thể tải …" từ `ErrorBoundary`. App không bị crash.

## Build production

### 1. Build bundle JavaScript

Mỗi package đều có script build bundle riêng:

```bash
pnpm --filter host     bundle:ios     # hoặc bundle:android
pnpm --filter auth     bundle:ios
pnpm --filter transfer bundle:ios
pnpm --filter profile  bundle:ios

# Build cả iOS và Android cho một mini app
pnpm --filter transfer bundle
```

Output nằm ở `packages/<app>/build/generated/<platform>/` (thư mục này đã nằm trong `.gitignore`). Với mỗi mini app, output gồm:

- `mf-manifest.json`: manifest của Module Federation
- `<app>.container.js.bundle`: container entry
- `*.chunk.bundle`: các chunk

### 2. Deploy mini app

**Bản release của host không chứa code của mini app.** Host chỉ biết URL của từng remote và tải bundle về lúc runtime. Vì vậy khi phát hành cần:

1. **Upload output** của từng mini app lên CDN hoặc server, giữ đúng cấu trúc `/<platform>/...`. Ví dụ: `https://cdn.example.com/transfer/ios/mf-manifest.json`.
2. **Đổi URL `localhost`** trong `remotes` của [`packages/host/rspack.config.ts`](packages/host/rspack.config.ts) sang URL thật:
   ```ts
   remotes: {
     auth: `auth@http://localhost:9003/${platform}/mf-manifest.json`,
     transfer: `transfer@http://localhost:9001/${platform}/mf-manifest.json`,
     profile: `profile@http://localhost:9002/${platform}/mf-manifest.json`,
   },
   ```
3. **Build bản native của host:**
   - iOS: mở `packages/host/ios/host.xcworkspace` bằng Xcode, chọn **Product → Archive**.
   - Android: `cd packages/host/android && ./gradlew assembleRelease`.

Từ đó về sau, nếu chỉ sửa JS của một mini app, bạn chỉ cần build và upload lại bundle của mini app đó, **không cần phát hành lại app lên store**. Ở bản release, host bật cache bundle qua `ScriptManager.setStorage(AsyncStorage)` trong [`packages/host/index.js`](packages/host/index.js). Riêng các thay đổi về native code hoặc về version của shared dependency thì vẫn phải build lại host.

### Ký bundle (code signing)

Khi build production, `auth` bật `CodeSigningPlugin`, nên cần có private key ở `code-signing.pem` tại thư mục gốc repo. File này nằm trong `.gitignore`. Cách tạo một cặp key mới:

```bash
ssh-keygen -t rsa -b 4096 -m PEM -f code-signing.pem -N ""
openssl rsa -in code-signing.pem -pubout -outform PEM -out code-signing.pem.pub
```

Sau đó cập nhật public key trong `RepackPublicKey` ở 2 file:

- `packages/host/ios/host/Info.plist`
- `packages/host/android/app/src/main/res/values/strings.xml`

## Kiến trúc

### Tổng quan

```mermaid
flowchart LR
  subgraph HostBox["Host app (native)"]
    direction TB
    Host["host · port 8081<br/>Native shell<br/>Auth gate + Trang chủ"]
    SDK["sdk (singleton)<br/>bridge catalog · AuthContext<br/>format · types"]
  end

  Auth["auth · port 9003<br/>AuthProvider<br/>SignInScreen"]
  Transfer["transfer · port 9001<br/>Chuyển tiền<br/>Biên nhận"]
  Profile["profile · port 9002<br/>Hồ sơ<br/>Đăng xuất"]

  HostBox -->|runtime| Auth
  HostBox -->|runtime| Transfer
  HostBox -->|runtime| Profile
```

### Module Federation

| Khái niệm   | Ý nghĩa                                                    | Trong repo                                                                                             |
| ----------- | ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| **Host**    | App chính, tải các app khác về lúc runtime                 | `packages/host`                                                                                        |
| **Remote**  | App cung cấp code cho app khác                             | `auth`, `transfer`, `profile`, khai báo trong `remotes` của host                                       |
| **Exposes** | Những module mà remote cho phép bên ngoài import           | `transfer` và `profile` expose `./App`; `auth` expose `./AuthProvider` và `./SignInScreen`             |
| **Shared**  | Thư viện dùng chung, toàn app chỉ có một bản (`singleton`) | Sinh ra bởi `getSharedDependencies()` từ [`lib/dependencies.json`](packages/sdk/lib/dependencies.json) |

- Host nạp shared deps với `eager: true`, tức là nhúng sẵn vào bundle của host.
- Mini app dùng `eager: false`, tức là dùng lại bản của host, không tự mang theo.
- Mỗi app có `output.uniqueName` riêng: `sas-host`, `sas-auth`, `sas-transfer`, `sas-profile`.

### Navigation

```
NavigationContainer (host)
└─ Stack của host
   ├─ Dashboard   ← màn của host
   ├─ Transfer    ← tải remote transfer/App
   │   └─ Stack của transfer: TransferForm → TransferResult
   ├─ Profile     ← tải remote profile/App
   │   └─ Stack của profile: ProfileMain
   └─ TransferReview ← màn xác nhận của host (modal)
```

- Header và nút back của màn Transfer và Profile do **stack của host** quản lý. Stack của mini app đặt `headerShown: false`.
- Mini app quay về Dashboard bằng `bridge.navigation.goHome()`, không dùng `navigation.getParent()`.

### Luồng mở một mini app

Ví dụ khi bấm nút **Chuyển tiền** trên Dashboard:

1. [`DashboardScreen.tsx`](packages/host/src/screens/DashboardScreen.tsx) gọi `openMiniApp('transfer', ...)` trong [`launcher.ts`](packages/host/src/miniapps/launcher.ts). Hàm này đọc kill switch; nếu Chuyển tiền đang bảo trì hoặc bị thu hồi thì báo và dừng.
2. Route `Transfer` render [`MiniAppHost`](packages/host/src/miniapps/MiniAppHost.tsx). Nó tạo một **handle** cho lần mount này, gắn broker vào handle, rồi render mini app trong `ErrorBoundary` + `Suspense` + `BridgeProvider`.
3. Module Federation tải `mf-manifest.json` và `transfer.container.js.bundle` từ port 9001, nối các shared deps vào bản host đã có, rồi trả về `MainNavigator` của transfer.
4. Từ lần mở thứ hai trở đi, module đã được cache nên mở ngay.

Hàm `randomDelay()` (250–350 ms) trong [`registry.ts`](packages/host/src/miniapps/registry.ts) được thêm **có chủ đích** để màn loading hiện rõ khi demo. Nên bỏ khi dùng cho production.

### Giao tiếp giữa mini app và host

**Mini app hỏi, host kiểm quyền rồi làm.** Mini app không import lẫn nhau và không đọc thẳng dữ liệu của host. Nó chỉ gọi các method có trong [catalog](packages/sdk/src/bridge/catalog.ts) qua `bridge`:

- **Đọc:** `useBridgeQuery('account.getSummary')`, `useBridgeQuery('contacts.list')`. Hook tự đọc lại khi backend báo dữ liệu đổi.
- **Chuyển tiền:** `bridge.transfer.createDraft(...)` rồi `bridge.transfer.requestReview({draftId})`. Host mở màn xác nhận của mình, hỏi OTP, gửi xác nhận, rồi trả về kết quả đã lọc. Mini app không có hàm xác nhận.
- **Đăng xuất, về trang chủ:** `bridge.session.signOut()`, `bridge.navigation.goHome()`.

Broker của host ([`broker.ts`](packages/host/src/bridge/broker.ts)) kiểm **từng lời gọi**: handle còn hiệu lực, phiên đăng nhập đúng, kill switch, capability mà [`registry.ts`](packages/host/src/miniapps/registry.ts) cấp cho mini app đó, và input đúng định dạng. Không qua được thì mini app nhận một mã lỗi.

> **Quy tắc:** những thứ cần đúng một instance cho cả app (context, client…) phải đặt trong `sdk`, hoặc được một remote expose ra. Nếu một mini app tự bundle bản copy, nó sẽ là một instance khác và không hoạt động như mong đợi. React không báo lỗi gì trong trường hợp này.

Chi tiết kiến trúc, giới hạn và lộ trình: [docs/ARCHITECTURE_GUIDELINES.md](docs/ARCHITECTURE_GUIDELINES.md).

### Luồng đăng nhập

1. Host render `AuthProvider`, tải từ remote `auth`. `AuthProvider` dùng pattern render-prop, gọi `children({isLoading, isSignout})`.
2. Khi khởi động, `isLoading: true`. Lúc này `AuthProvider` đọc token trong AsyncStorage qua [`AuthService`](packages/auth/src/services/AuthService.ts).
3. Có token thì host hiện Trang chủ, không có thì hiện màn Đăng nhập.
4. `signIn(username, password)` kiểm tra với tài khoản demo rồi lưu một token giả. `signOut()` xoá token. Host thấy `isSignout` đổi thì tăng session generation (mọi handle cũ hết hiệu lực), hủy giao dịch chưa gửi và reset dữ liệu mock.

### Native dependency

**Tất cả native dependency nằm trong `host`**, vì chỉ host được build thành app native. Mini app tìm thư viện qua `resolve.modules: ['../host/node_modules', ...]` trong `rspack.config.ts` của chính nó. Các bước khi thêm một native dependency:

1. Thêm vào `dependencies` của `packages/host/package.json`.
2. Thêm vào [`packages/sdk/lib/dependencies.json`](packages/sdk/lib/dependencies.json) nếu thư viện cần là shared singleton.
3. Khai báo `peerDependencies` trong mini app nào dùng nó, và thêm `paths` trong `tsconfig.json` của mini app đó, trỏ tới `../host/node_modules/<dep>`.
4. Chạy `pnpm pods`, rồi build lại app native.

## Chức năng từng package

### `packages/host`: app chính (native shell)

Là package duy nhất được build thành app iOS/Android.

- Sở hữu toàn bộ native dependency.
- Chịu trách nhiệm navigation cấp cao nhất, auth gate và màn Trang chủ.
- Khai báo các remote của Module Federation.

| File                                                                                 | Vai trò                                                                                     |
| ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------- |
| [`src/App.tsx`](packages/host/src/App.tsx)                                           | Bọc app trong `AuthProvider` (remote). Hiện Splash, Đăng nhập hoặc Trang chủ tuỳ trạng thái |
| [`src/navigation/MainNavigator.tsx`](packages/host/src/navigation/MainNavigator.tsx) | Stack Dashboard → Transfer / Profile, và màn xác nhận `TransferReview`                      |
| [`src/miniapps/`](packages/host/src/miniapps)                                        | `registry` (capability cấp cho từng mini app), `launcher`, `MiniAppHost`, `killSwitch`      |
| [`src/bridge/`](packages/host/src/bridge)                                            | Handle, broker (kiểm từng lời gọi), kiểm input, handler của từng method                     |
| [`src/transactions/`](packages/host/src/transactions)                                | Coordinator giao dịch và màn xác nhận (OTP demo `123456`)                                   |
| [`src/mock-backend/`](packages/host/src/mock-backend)                                | Backend giả trong bộ nhớ: tài khoản, draft, confirm, idempotency, kill switch               |
| [`src/screens/DashboardScreen.tsx`](packages/host/src/screens/DashboardScreen.tsx)   | Màn Trang chủ                                                                               |
| [`src/components/`](packages/host/src/components)                                    | `ErrorBoundary`, `Placeholder`, `SplashScreen`, `DevPanel` (điều khiển demo)                |
| [`src/declarations.d.ts`](packages/host/src/declarations.d.ts)                       | Khai báo type cho các module federated (`transfer/App`, `auth/AuthProvider`…)               |
| [`rspack.config.ts`](packages/host/rspack.config.ts)                                 | Khai báo `remotes` (URL của từng mini app) và `shared` với `eager: true`                    |
| [`jest.setup.js`](packages/host/jest.setup.js)                                       | Mock native module và các container federated cho test                                      |

### `packages/auth`: mini app Đăng nhập (port 9003)

| Expose           | File                                                                             | Vai trò                                                                    |
| ---------------- | -------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| `./AuthProvider` | [`src/providers/AuthProvider.tsx`](packages/auth/src/providers/AuthProvider.tsx) | Quản lý trạng thái đăng nhập. Cung cấp `AuthContext` (`signIn`, `signOut`) |
| `./SignInScreen` | [`src/screens/SignInScreen.tsx`](packages/auth/src/screens/SignInScreen.tsx)     | Form đăng nhập                                                             |
| _(nội bộ)_       | [`src/services/AuthService.ts`](packages/auth/src/services/AuthService.ts)       | Đọc, ghi, xoá token trong AsyncStorage                                     |

Thư mục `mocks/` chứa các stub cho module của auth, được Jest của host dùng.

### `packages/transfer`: mini app Chuyển tiền (port 9001)

Expose `./App`, trỏ tới [`src/navigation/MainNavigator.tsx`](packages/transfer/src/navigation/MainNavigator.tsx).

| Màn hình                                                                             | Vai trò                                                                                                              |
| ------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------- |
| [`TransferFormScreen.tsx`](packages/transfer/src/screens/TransferFormScreen.tsx)     | Đọc số dư và danh bạ qua bridge, nhập người nhận và số tiền, gọi `transfer.createDraft` rồi `transfer.requestReview` |
| [`TransferResultScreen.tsx`](packages/transfer/src/screens/TransferResultScreen.tsx) | Hiện kết quả host trả về: thành công (biên nhận), đang xử lý, hoặc thất bại. Có nút "Về trang chủ"                   |

Mini app không tự trừ tiền: bước xác nhận và OTP nằm ở màn của host. Lỗi trả về là mã lỗi, được dịch ra chuỗi trong [`messages.ts`](packages/transfer/src/messages.ts).

### `packages/profile`: mini app Hồ sơ (port 9002)

Expose `./App`, trỏ tới [`src/navigation/MainNavigator.tsx`](packages/profile/src/navigation/MainNavigator.tsx).

- [`ProfileScreen.tsx`](packages/profile/src/screens/ProfileScreen.tsx) đọc thông tin tài khoản qua `useBridgeQuery('account.getSummary')`. Nút **Đăng xuất** gọi `bridge.session.signOut()`.
- Khi chạy profile riêng lẻ, [`src/App.tsx`](packages/profile/src/App.tsx) dùng `createMockBridge()` thay cho host.

### `packages/sdk`: thư viện dùng chung (singleton)

Được import bởi host và mọi mini app. Lúc runtime chỉ có **một bản** của sdk.

| Export                                                                            | File                                                              | Vai trò                                                                            |
| --------------------------------------------------------------------------------- | ----------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| `catalog`, `useBridge()`, `useBridgeQuery()`, `BridgeError`, `createMockBridge()` | [`src/bridge/`](packages/sdk/src/bridge)                          | Hợp đồng giữa mini app và host: method nào gọi được, cần capability gì, mã lỗi nào |
| `AuthContext`, `useAuth()`                                                        | [`src/auth/AuthContext.ts`](packages/sdk/src/auth/AuthContext.ts) | Context đăng nhập, dùng chung giữa host và auth (mini app khác bị lint cấm)        |
| _(rule ESLint cho mini app)_                                                      | [`lib/eslintMiniApp.js`](packages/sdk/lib/eslintMiniApp.js)       | Cấm mini app import host, mini app khác, `fetch`, `NativeModules`, AsyncStorage    |
| `formatVND`, `formatAmountInput`, `parseAmountInput`, `formatDateTime`            | [`src/utils/format.ts`](packages/sdk/src/utils/format.ts)         | Định dạng tiền VND, ô nhập số tiền, ngày giờ                                       |
| `colors`                                                                          | [`src/theme.ts`](packages/sdk/src/theme.ts)                       | Bảng màu chung                                                                     |
| Các type: `Transaction`, `Contact`, `BankUser`…                                   | [`src/types.ts`](packages/sdk/src/types.ts)                       | Hợp đồng dữ liệu giữa các app                                                      |
| `getSharedDependencies({eager})`                                                  | [`src/sharedDeps.ts`](packages/sdk/src/sharedDeps.ts)             | Sinh cấu hình `shared` cho Module Federation từ `lib/dependencies.json`            |

> Khi sửa `sdk`, phải build lại host và mọi mini app. Chỉ nên đặt vào đây những thứ thực sự cần dùng chung.

## Cấu trúc thư mục

```
.
├── mprocs/                 # cấu hình chạy song song các dev server
├── packages/
│   ├── host/               # app native: ios/, android/, src/
│   │   └── src/
│   │       ├── App.tsx
│   │       ├── navigation/MainNavigator.tsx
│   │       ├── screens/DashboardScreen.tsx
│   │       ├── miniapps/  bridge/  transactions/  mock-backend/
│   │       ├── components/
│   │       └── __tests__/
│   ├── auth/               # src/providers, src/screens, src/services, mocks/
│   ├── transfer/           # src/navigation, src/screens
│   ├── profile/            # src/navigation, src/screens
│   └── sdk/                # src/bridge, src/auth, src/utils, lib/
├── pnpm-workspace.yaml     # danh sách workspace và catalog version
└── package.json            # script chung cho cả repo
```

Mỗi package đều có `rspack.config.ts` (cấu hình Re.Pack và Module Federation), `babel.config.js` và `tsconfig.json` riêng.

## Kiểm tra chất lượng code

```bash
pnpm test           # chạy test ở mọi package
pnpm lint           # ESLint
pnpm typecheck      # TypeScript
pnpm format:check   # Prettier

# Chỉ chạy cho một package
pnpm --filter host test
pnpm --filter transfer lint
```

Hiện chỉ `host` có test:

- `src/__tests__/App-test.tsx`: smoke test render toàn app.
- `src/__tests__/Dashboard-test.tsx`: mở mini app qua launcher, kill switch chặn mở, Dashboard cập nhật số dư sau giao dịch.
- `src/__tests__/broker-test.ts`: catalog và từng bước kiểm của broker (capability, phiên, kill switch, input).
- `src/__tests__/coordinator-test.ts`: luồng xác nhận, sai OTP, double tap, timeout không gửi lại.
- `src/__tests__/mockBackend-test.ts`: biên số dư, idempotency, draft hết hạn.

## Thêm một mini app mới

1. **Tạo package** `packages/<tên>`, có thể copy từ `packages/profile`. Đổi các chỗ sau:
   - `name` trong `package.json` và `app.json`.
   - Port trong script `start`.
   - `name`, `filename` và `uniqueName` trong `rspack.config.ts`.
2. **Khai báo remote** trong `remotes` của `packages/host/rspack.config.ts`:
   ```ts
   <tên>: `<tên>@http://localhost:<port>/${platform}/mf-manifest.json`,
   ```
3. **Khai báo type** `declare module '<tên>/App'` trong `packages/host/src/declarations.d.ts`.
4. **Đăng ký mini app** trong `packages/host/src/miniapps/registry.ts`: `title`, `route`, `load: () => import('<tên>/App')`, và **ít capability nhất có thể**. Nếu cần method mới, thêm vào catalog trong `packages/sdk/src/bridge/catalog.ts` và cài đặt trong `packages/host/src/bridge/handlers.ts`.
5. **Thêm màn hình** trong `packages/host/src/navigation/MainNavigator.tsx` (`<MiniAppHost id="<tên>" />`), thêm route vào `MainStackParamList` (`navigationRef.ts`), và thêm nút trên Dashboard gọi `openMiniApp(...)`.
6. **Nạp rule lint** `require('../sdk/lib/eslintMiniApp')` trong `eslint.config.js` của mini app.
7. **Thêm process** vào `mprocs/host*.yaml` và container stub vào `packages/host/jest.setup.js`, rồi chạy lại `pnpm install` và `pnpm start`.

## Tài liệu demo

Cần trình bày demo hoặc chuẩn bị business case? Xem [Hướng dẫn demo Module Federation](docs/MODULE_FEDERATION_DEMO_GUIDE.md). Tài liệu gồm kịch bản demo từng bước, số liệu kích thước bundle và thời gian build, và phần trả lời các câu hỏi thường gặp.

## Giấy phép

MIT. Xem [LICENSE](LICENSE).
