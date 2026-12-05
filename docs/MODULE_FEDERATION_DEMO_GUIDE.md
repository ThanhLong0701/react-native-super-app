# Micro-Frontend cho React Native: Case study app ngân hàng

> Re.Pack và Module Federation mang kiến trúc micro-frontend của web sang mobile như thế nào, và vì sao các team làm sản phẩm tài chính nên quan tâm.

Tài liệu này dùng để **trình bày demo** cho khách hàng hoặc nội bộ, và làm **tài liệu đầu vào cho business case**. Hướng dẫn cài đặt chi tiết và mô tả từng package nằm trong [README](../README.md). Quy tắc kiến trúc, phân lớp và lộ trình lên production nằm trong [ARCHITECTURE_GUIDELINES.md](./ARCHITECTURE_GUIDELINES.md).

---

## Vấn đề

Sản phẩm ngân hàng số phát triển rất nhanh:

- App ban đầu chỉ có chuyển tiền.
- Sau đó thêm thanh toán hoá đơn, rồi tiết kiệm, thẻ, vay, eKYC…
- Chẳng bao lâu, một codebase do nhiều team cùng sở hữu. Một thay đổi nhỏ ở module đăng nhập có thể chặn bản release của tính năng chuyển tiền.
- Mỗi lần sửa lỗi lại phải chờ App Store hoặc Google Play duyệt.
- Người dùng phải tải về toàn bộ app, dù chỉ dùng vài tính năng.

Web đã giải quyết bài toán này từ lâu bằng **micro-frontend**: mỗi phần giao diện do một team sở hữu, được deploy độc lập và ghép lại với nhau lúc runtime. Trước đây mobile chưa có cách làm tương đương.

---

## Giải pháp: Module Federation cho React Native

[Re.Pack](https://re-pack.dev) là bundler cho React Native, xây dựng trên Rspack. Plugin Module Federation V2 của Re.Pack cho phép làm một việc mà React Native vốn không được thiết kế để hỗ trợ: **tải một bundle JavaScript từ URL lúc runtime, kể cả sau khi app đã phát hành**.

Mỗi mini app:

- Là một bundle riêng, đặt trên CDN.
- Deploy độc lập, không cần phát hành lại app lên store.
- Được team của nó phát triển và kiểm thử riêng.
- Chỉ được tải về khi người dùng mở tới nó.

Repo này minh hoạ cụ thể bằng một **app ngân hàng demo** gồm:

- Đăng nhập
- Trang chủ hiển thị số dư và giao dịch gần đây
- Chuyển tiền
- Hồ sơ

Tất cả chạy như các bundle độc lập bên trong một native shell duy nhất.

---

## Kiến trúc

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

### Các package

| Package             | Vai trò                                                                                                          |
| ------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `packages/host`     | Native shell: sở hữu binary, toàn bộ native dependency, navigation cấp cao nhất, màn Trang chủ, khai báo remote  |
| `packages/auth`     | Mini app Đăng nhập: expose `AuthProvider` và `SignInScreen`                                                      |
| `packages/transfer` | Mini app Chuyển tiền: form chuyển tiền và màn biên nhận                                                          |
| `packages/profile`  | Mini app Hồ sơ: thông tin người dùng, đăng xuất                                                                  |
| `packages/sdk`      | Thư viện dùng chung (singleton): catalog + bridge, `AuthContext`, các hàm format, types, `getSharedDependencies` |

### Các quyết định thiết kế chính

**Toàn bộ native dependency nằm trong `host`.** Mini app dùng chúng dưới dạng shared singleton của Module Federation. Nhờ vậy không có native module bị trùng, không có lỗi khởi tạo hai lần, và bundle của mini app không chứa native code.

**Mini app hỏi, host kiểm quyền rồi làm.** Mini app chỉ gọi các method có trong catalog của `sdk` (`bridge.transfer.createDraft(...)`). Host kiểm từng lời gọi rồi mới thực hiện. Riêng bước xác nhận chuyển tiền thì host tự hiện màn xác nhận; mini app chỉ nhận kết quả cuối. Chi tiết ở [ARCHITECTURE_GUIDELINES.md](./ARCHITECTURE_GUIDELINES.md).

**Deploy độc lập là thật.** Mỗi mini app có rspack config, dev server và output bundle riêng. Cập nhật màn Chuyển tiền chỉ là một lần deploy lên CDN: không cần store duyệt, không cần phát hành lại host.

**Các mini app không import lẫn nhau.** Mọi hợp đồng chung (store, context, types) đều đặt trong `sdk`.

---

## Cấu hình Module Federation

### Host: khai báo các remote

```ts
// packages/host/rspack.config.ts
new Repack.plugins.ModuleFederationPluginV2({
  name: 'host',
  remotes: {
    auth: `auth@http://localhost:9003/${platform}/mf-manifest.json`,
    transfer: `transfer@http://localhost:9001/${platform}/mf-manifest.json`,
    profile: `profile@http://localhost:9002/${platform}/mf-manifest.json`,
  },
  shared: getSharedDependencies({eager: true}),
}),
```

- Host nạp các shared dependency với `eager: true` và là package duy nhất thực sự chạy native. Nó cung cấp mọi shared singleton cho các mini app.
- Khi lên production, URL `localhost` được thay bằng URL CDN, ví dụ `https://cdn.example.com/transfer/${platform}/mf-manifest.json`.

### Mini app: expose một điểm vào

```ts
// packages/transfer/rspack.config.ts
new Repack.plugins.ModuleFederationPluginV2({
  name: 'transfer',
  filename: 'transfer.container.js.bundle',
  exposes: {
    './App': './src/navigation/MainNavigator',
  },
  shared: getSharedDependencies({eager: false}),
}),
```

- Mỗi mini app chỉ expose **một điểm vào**, là navigator của nó.
- Mini app dùng shared deps với `eager: false`, tức là dùng lại phiên bản host đã nạp, không tự mang theo.

### Host tải một mini app

```ts
// packages/host/src/miniapps/registry.ts (rút gọn)
export const registry = {
  transfer: {
    title: 'Chuyển tiền',
    route: 'Transfer',
    capabilities: [
      'account:read',
      'contacts:read',
      'transfer:write',
      'navigation',
    ],
    load: () => randomDelay().then(() => import('transfer/App')),
  },
  // profile: ...
};
```

- Trên Trang chủ, nút "Chuyển tiền" gọi `openMiniApp('transfer', ...)`. Hàm này kiểm kill switch rồi mới điều hướng. Dashboard không biết gì về code của mini app.
- `MiniAppHost` mount mini app bằng `React.lazy` + `Suspense` (code splitting và trạng thái loading), bọc trong `ErrorBoundary`: nếu một mini app không tải được, chỉ màn đó báo lỗi, phần còn lại của app vẫn chạy.
- `randomDelay()` được thêm để màn loading hiện rõ khi demo. Khi lên production cần bỏ đi.

---

## Mini app hỏi, host kiểm quyền rồi làm

Đây là điểm demo quan trọng nhất về **giao tiếp giữa mini app và host**.

```tsx
// packages/transfer/src/screens/TransferFormScreen.tsx (rút gọn)
const bridge = useBridge();

const {draftId} = await bridge.transfer.createDraft({toAccount, amount, note});
const outcome = await bridge.transfer.requestReview({draftId});
// outcome.status: 'COMPLETED' | 'PENDING' | 'FAILED' | 'CANCELLED'
```

- **Mỗi lời gọi là một method trong catalog** (`packages/sdk/src/bridge/catalog.ts`), có kiểu rõ ràng. Method không có trong catalog thì không tồn tại trên `bridge`.
- **Host kiểm từng lời gọi:** mini app có capability đó không, kill switch có đang tắt nó không, phiên đăng nhập còn đúng không, input có đúng không. Không qua được thì mini app nhận một mã lỗi, không nhận dữ liệu.
- **Không có method `confirm`.** `requestReview` mở màn xác nhận của host, hiển thị dữ liệu do backend trả về và hỏi OTP. Mini app chỉ nhận kết quả cuối để hiện màn kết thúc của nó.

| Nơi dùng            | Cách dùng                                                                 |
| ------------------- | ------------------------------------------------------------------------- |
| Transfer (mini app) | `bridge.transfer.createDraft` → `bridge.transfer.requestReview`           |
| Hồ sơ (mini app)    | `useBridgeQuery('account.getSummary')`, `bridge.session.signOut()`        |
| Trang chủ (host)    | `useAccount(s => s.balance)`, đọc thẳng từ backend giả của host           |
| Màn xác nhận (host) | Hiển thị snapshot từ backend, nhận OTP, gửi xác nhận, tra cứu khi timeout |

`sdk` vẫn là shared singleton trong cấu hình Module Federation, nên `BridgeProvider` và `AuthContext` là **cùng một object** với host và mọi mini app. Nếu một mini app tự bundle bản copy của chúng, nó sẽ nhận một context khác, và React không báo lỗi.

Lưu ý: host và mini app chạy chung một runtime JS, nên lớp kiểm quyền này chặn được lỗi lập trình chứ không chặn được bundle bị sửa có chủ đích. Chốt an toàn thật là màn xác nhận native và backend (xem [ARCHITECTURE_GUIDELINES.md](./ARCHITECTURE_GUIDELINES.md)).

---

## Các pattern về hiệu năng

### 1. Selector + `useSyncExternalStore`

Màn của host đăng ký **đúng phần state nó cần** qua selector. Mini app đọc qua bridge và tự gọi lại khi host báo dữ liệu đổi:

```tsx
const balance = useAccount(s => s.balance); // màn của host
const summary = useBridgeQuery('account.getSummary'); // trong mini app
```

Với `useAccount`, component chỉ re-render khi giá trị mà selector trả về thay đổi. `useSyncExternalStore` là API chính thức của React để đọc store bên ngoài React, an toàn với concurrent rendering và không bị "tearing" (các component đọc ra những giá trị khác nhau trong cùng một lần render).

### 2. Chỉ tải khi cần

Bundle của Transfer và Profile **chỉ được tải khi người dùng mở màn đó lần đầu**. Người dùng chỉ xem số dư sẽ không bao giờ tải bundle Chuyển tiền.

### 3. Cô lập lỗi

Mỗi remote được bọc trong `ErrorBoundary`. Nếu CDN của một mini app gặp sự cố, màn đó hiện "Không thể tải …", còn Trang chủ và các tính năng khác vẫn hoạt động.

### 4. React Compiler

`babel-plugin-react-compiler` được bật ở mọi package. Nó tự động memo hoá component và hook, nên trong đa số trường hợp không cần viết `useMemo` hay `useCallback` thủ công.

---

## Chạy demo

### Cài đặt

```bash
npm install -g pnpm@11.20.0
pnpm install
pnpm pods          # chỉ cho iOS
```

### Khởi động

```bash
pnpm start         # Terminal 1: chạy host và mọi mini app qua mprocs
pnpm run:host:ios  # Terminal 2: hoặc run:host:android
```

### Kịch bản demo

**Bước 1: Cổng đăng nhập**

> "Host chịu trách nhiệm chặn người dùng chưa đăng nhập, nhưng màn đăng nhập là module federated từ package `auth`. Host không chứa code giao diện đăng nhập, nó tải về lúc runtime."

- Thử nhập sai mật khẩu để thấy thông báo lỗi.
- Đăng nhập bằng `demo` / `123456`. Trang chủ hiện ra.

**Bước 2: Trang chủ của host**

> "Trang chủ thuộc host. Số dư và giao dịch do host đọc từ backend (ở demo là backend giả trong bộ nhớ). Mini app không đọc thẳng dữ liệu này."

Chỉ ra số dư, 2 nút **Chuyển tiền** và **Hồ sơ**, và danh sách giao dịch gần đây.

**Bước 3: Tải mini app lúc runtime**

> "Khi bấm Chuyển tiền, host mới tải bundle của mini app `transfer` từ server riêng (port 9001). Màn loading anh chị đang thấy chính là lúc bundle được tải."

Bấm **Chuyển tiền**. Có thể bật thêm tab Network hoặc log của mprocs để thấy request tới port 9001.

**Bước 4: Luồng chuyển tiền**

> "Form nhập thuộc team Chuyển tiền và được deploy độc lập. Nhưng mini app không tự trừ tiền được: nó chỉ tạo yêu cầu, còn màn xác nhận là của host."

- Chọn một người nhận, bấm chọn nhanh 500.000 ₫, rồi bấm **Tiếp tục**.
- Màn **Xác nhận giao dịch** của host hiện lên, ghi "Yêu cầu từ mini app: Chuyển tiền". Tên người nhận do backend tra cứu.
- Nhập OTP `123456` rồi bấm **Xác nhận**. Mini app hiện màn kết quả.
- Thử nhập số tiền lớn hơn số dư để thấy lỗi "Số dư không đủ". Thử nhập sai OTP để thấy host đếm số lần còn lại.

**Bước 5: Dữ liệu cập nhật ở mọi nơi**

> "Bấm Về trang chủ: số dư đã giảm và giao dịch mới nằm đầu danh sách. Backend báo dữ liệu đổi, Trang chủ và mọi mini app đang mở tự đọc lại."

Mở tiếp **Hồ sơ** để thấy số dư mới cũng được cập nhật ở đây.

**Bước 5b: Kill switch và timeout (bảng Demo controls cuối Trang chủ)**

> "Nếu mini app Chuyển tiền có sự cố, ngân hàng tắt được nó từ xa mà không cần phát hành app."

- Chọn **Bảo trì**, rồi bấm Chuyển tiền: host chặn mở mới.
- Chọn **Bật**, bấm **Thu hồi sau 10 giây**, rồi mở Chuyển tiền: khoảng 10–15 giây sau mini app bị đóng và app quay về Trang chủ.
- Chọn **Timeout sau commit**, rồi chuyển tiền: host không gửi lại lệnh mà tra cứu kết quả, nên tiền chỉ bị trừ một lần.

**Bước 6: Cô lập lỗi**

> "Giả sử server của mini app Chuyển tiền bị sập."

- Trong mprocs, dừng process **Transfer**, rồi khởi động lại app hoặc reload JS.
- Bấm **Chuyển tiền**: màn đó báo "Không thể tải Chuyển tiền", nhưng Trang chủ và Hồ sơ vẫn chạy bình thường.

**Bước 7: Deploy độc lập (luận điểm chính)**

> "Đây là phần quan trọng cho business case: nếu tôi sửa lỗi trong mini app Chuyển tiền, tôi chỉ cần deploy bundle mới lên CDN. Người dùng nhận bản cập nhật ở lần mở app tiếp theo, không cần nộp lên App Store, không chờ duyệt, không bắt người dùng cập nhật app."

**Bước 8: Đăng xuất**

> "Nút Đăng xuất nằm trong mini app Hồ sơ. Hồ sơ không gọi thẳng vào Auth mà gọi `bridge.session.signOut()`; host kiểm quyền rồi mới thực hiện. Sau khi đăng xuất, mọi lời gọi còn treo của mini app cũ đều bị từ chối."

Bấm **Đăng xuất**, app quay về màn đăng nhập.

---

## Xây dựng business case

### Deploy độc lập

| Tình huống                             | Không dùng MF                                   | Dùng MF                                            |
| -------------------------------------- | ----------------------------------------------- | -------------------------------------------------- |
| Sửa lỗi Chuyển tiền tới tay người dùng | Chờ bản release kế tiếp (store duyệt ~1–7 ngày) | Deploy lên CDN, có hiệu lực ở lần mở app tiếp theo |
| Team Hồ sơ thêm tính năng mới          | Phát hành cả app, mọi team phải phối hợp        | Team Hồ sơ deploy độc lập                          |
| Rollback một bản Chuyển tiền lỗi       | Nộp lại bản cũ lên store                        | Trỏ manifest trên CDN về bundle trước đó           |

### Kích thước bundle

Số liệu đo trên iOS, build production (`pnpm --filter <app> bundle:ios`), nén gzip mức 9:

| Bundle                                                                  | Kích thước (gzip)                                  |
| ----------------------------------------------------------------------- | -------------------------------------------------- |
| host (`index.bundle`, đã gồm React, React Native, navigation, sdk)      | ~620 KB                                            |
| transfer: phần thực sự tải lúc runtime (container + `./App` + manifest) | ~53 KB                                             |
| profile: phần thực sự tải lúc runtime (container + `./App` + manifest)  | ~51 KB                                             |
| auth                                                                    | _cần đo_ (build production cần `code-signing.pem`) |

- Thư mục output của mini app còn chứa các chunk dự phòng cho shared deps: khoảng 460 KB gzip nếu tính tất cả file. Nhưng khi chạy trong host, các chunk này **không được tải**, vì host đã cung cấp những thư viện đó.
- Phần lớn của ~50 KB là runtime của Module Federation. Code màn hình của mini app chỉ chiếm phần nhỏ.
- Người dùng chưa bao giờ mở Chuyển tiền sẽ không tải bundle đó. Với hàng triệu lượt cài đặt, đây là mức tiết kiệm băng thông và dung lượng đáng kể, và càng rõ khi số mini app tăng lên.

Để đo lại trên máy của bạn:

```bash
pnpm --filter transfer bundle:ios
cat packages/transfer/build/generated/ios/{transfer.container.js.bundle,__federation_expose_App.chunk.bundle,mf-manifest.json} | gzip -9 | wc -c
```

### Thời gian build

Số liệu đo trên máy dev (Apple Silicon), build bundle iOS production:

| Phạm vi build                                  | Thời gian        |
| ---------------------------------------------- | ---------------- |
| host (`pnpm --filter host bundle:ios`)         | ~18 giây         |
| transfer (`pnpm --filter transfer bundle:ios`) | ~8 giây          |
| profile (`pnpm --filter profile bundle:ios`)   | ~10 giây         |
| Toàn bộ repo                                   | _cần đo trên CI_ |

Team chỉ làm một mini app thì không cần build host. Khi số mini app tăng, mức chênh lệch giữa build toàn bộ repo và build riêng một mini app sẽ càng lớn.

### Độc lập giữa các team

Mỗi mini app có riêng:

- Dev server (port riêng, process riêng trong mprocs)
- Pipeline build bundle (`pnpm --filter <app> bundle`)
- Nhịp phát hành riêng
- Bridge giả `createMockBridge()` từ `sdk` để chạy mini app mà không cần host

Team Chuyển tiền có thể phát triển, kiểm thử và deploy tính năng của mình mà không phải động vào host hay các mini app khác. Điều kiện là các bên giữ đúng hợp đồng chung đã định nghĩa trong `sdk`.

---

## Câu hỏi thường gặp

**"Metro cũng có code splitting rồi."**
Code splitting của Metro là tĩnh: chia bundle lúc build và không thể đổi nếu không phát hành bản mới. Module Federation chia bundle lúc runtime, và mỗi phần được deploy độc lập.

**"Mini app có thêm được native module không?"**
Không, và đó là chủ đích thiết kế. Toàn bộ native code nằm trong binary của host, còn mini app chỉ là bundle JS. Ràng buộc này hợp lý: native code đằng nào cũng phải phát hành qua store, nên tập trung nó vào host là đúng.

**"Còn bảo mật thì sao? Không thể tải JS tuỳ ý được."**
`CodeSigningPlugin` của Re.Pack cho phép ký bundle và kiểm tra chữ ký lúc tải. Chỉ bundle được ký bằng key của bạn mới được chạy. Trong repo này, remote `auth` đã được ký khi build production, và có thể áp dụng tương tự cho mọi remote. Với app ngân hàng, đây là yêu cầu **bắt buộc**.

**"Các mini app chia sẻ dữ liệu như thế nào?"**
Qua `sdk`, một shared singleton. Store, context, API client và types đặt trong `sdk`, nên mọi mini app dùng chung một instance. Các mini app không import trực tiếp lẫn nhau.

**"Có làm vận hành phức tạp hơn không?"**
Có. Bạn phải quản lý CDN, versioning của bundle, URL theo từng môi trường, và tính tương thích giữa `sdk` với từng mini app. Đổi lại là khả năng deploy độc lập và bundle nhỏ hơn với người dùng. Với tổ chức có nhiều team, đây là sự đánh đổi xứng đáng.

**"Nếu đổi phiên bản React Native hay thư viện dùng chung thì sao?"**
Phải cập nhật `packages/sdk/lib/dependencies.json`, build lại host lẫn mọi mini app, và phát hành host qua store. Shared singleton yêu cầu các bên dùng **đúng cùng phiên bản**.

---

## Stack

|                   |                                                      |
| ----------------- | ---------------------------------------------------- |
| React Native      | 0.87.1                                               |
| React             | 19.2.8                                               |
| Re.Pack           | 5.4.2 (dựa trên Rspack 2.2.6)                        |
| Module Federation | V2 (`@module-federation/enhanced` 2.9.1)             |
| Navigation        | @react-navigation/native 7.4.1 + native-stack 7.19.2 |
| Lưu trữ           | @react-native-async-storage/async-storage 3.1.1      |
| UI                | react-native-paper 5.15.3                            |
| React Compiler    | babel-plugin-react-compiler 1.x                      |
