# Micro-Frontend cho React Native: Case study app ngân hàng

> Re.Pack và Module Federation mang kiến trúc micro-frontend của web sang mobile như thế nào, và vì sao các team làm sản phẩm tài chính nên quan tâm.

Tài liệu này dùng để **trình bày demo** cho khách hàng hoặc nội bộ, và làm **tài liệu đầu vào cho business case**. Hướng dẫn cài đặt chi tiết và mô tả từng package nằm trong [README](../README.md).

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
    SDK["sdk (singleton)<br/>bankStore · AuthContext<br/>format · types"]
  end

  Auth["auth · port 9003<br/>AuthProvider<br/>SignInScreen"]
  Transfer["transfer · port 9001<br/>Chuyển tiền<br/>Biên nhận"]
  Profile["profile · port 9002<br/>Hồ sơ<br/>Đăng xuất"]

  HostBox -->|runtime| Auth
  HostBox -->|runtime| Transfer
  HostBox -->|runtime| Profile
```

### Các package

| Package             | Vai trò                                                                                                         |
| ------------------- | --------------------------------------------------------------------------------------------------------------- |
| `packages/host`     | Native shell: sở hữu binary, toàn bộ native dependency, navigation cấp cao nhất, màn Trang chủ, khai báo remote |
| `packages/auth`     | Mini app Đăng nhập: expose `AuthProvider` và `SignInScreen`                                                     |
| `packages/transfer` | Mini app Chuyển tiền: form chuyển tiền và màn biên nhận                                                         |
| `packages/profile`  | Mini app Hồ sơ: thông tin người dùng, đăng xuất                                                                 |
| `packages/sdk`      | Thư viện dùng chung (singleton): `bankStore`, `AuthContext`, các hàm format, types, `getSharedDependencies`     |

### Các quyết định thiết kế chính

**Toàn bộ native dependency nằm trong `host`.** Mini app dùng chúng dưới dạng shared singleton của Module Federation. Nhờ vậy không có native module bị trùng, không có lỗi khởi tạo hai lần, và bundle của mini app không chứa native code.

**`sdk` là shared singleton.** `bankStore` và `AuthContext` là **cùng một object trong bộ nhớ** đối với host và mọi mini app. Transfer trừ tiền thì Trang chủ và Hồ sơ thấy ngay. Profile gọi `signOut` thì gọi đúng vào `AuthProvider` của auth.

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

```tsx
// packages/host/src/navigation/MainNavigator.tsx
const TransferApp = React.lazy(() =>
  randomDelay().then(() => import('transfer/App')),
);

const TransferScreen = () => (
  <ErrorBoundary name="Chuyển tiền">
    <React.Suspense fallback={<Placeholder label="Đang tải Chuyển tiền..." />}>
      <TransferApp />
    </React.Suspense>
  </ErrorBoundary>
);
```

- `React.lazy` kết hợp `Suspense` cho sẵn code splitting và trạng thái loading.
- `ErrorBoundary` đảm bảo rằng nếu một mini app không tải được, chỉ màn hình đó báo lỗi, phần còn lại của app vẫn chạy.
- `randomDelay()` được thêm để màn loading hiện rõ khi demo. Khi lên production cần bỏ đi.

Trên Trang chủ, nút "Chuyển tiền" chỉ gọi `navigation.navigate('Transfer')`. Dashboard không biết gì về code của mini app.

---

## Một store, nhiều nơi dùng

Đây là điểm demo quan trọng nhất về **giao tiếp giữa các mini app**.

```ts
// packages/sdk/src/store/bankStore.ts
let state: BankState = createInitialBankState();
const listeners = new Set<() => void>();

export const bankStore = {
  getState: () => state,
  subscribe: listener => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  transfer: ({toAccount, toName, amount, note}) => {
    /* kiểm tra, trừ số dư, thêm giao dịch, báo cho listeners */
  },
  reset: () => {
    /* trả về dữ liệu mẫu */
  },
};

export function useBankStore<T>(selector: (s: BankState) => T): T {
  return useSyncExternalStore(bankStore.subscribe, () =>
    selector(bankStore.getState()),
  );
}
```

`sdk` được khai báo là shared singleton trong cấu hình Module Federation. Vì vậy biến `state` ở trên **chỉ tồn tại một lần** trong cả app, bất kể mini app nào truy cập nó:

| Nơi dùng                       | Cách dùng                                                           |
| ------------------------------ | ------------------------------------------------------------------- |
| Transfer (mini app)            | `bankStore.transfer({...})` để trừ tiền và thêm giao dịch           |
| Trang chủ (host)               | `useBankStore(s => s.balance)`, `useBankStore(s => s.transactions)` |
| Hồ sơ (mini app)               | `useBankStore(s => s.user)`, `useBankStore(s => s.balance)`         |
| Auth (mini app), khi đăng xuất | `bankStore.reset()`                                                 |

`AuthContext` cũng nằm trong `sdk` theo cùng lý do. Nếu nó nằm trong auth và Profile tự bundle một bản copy, Profile sẽ nhận được **một context khác**. Khi đó `signOut()` sẽ không làm gì, và React không báo lỗi.

Với app thật, cùng một pattern này áp dụng cho API client, cache dữ liệu (ví dụ một `QueryClient` dùng chung), token đăng nhập và event bus. Nhờ vậy dữ liệu nhất quán giữa các màn hình, và không phải gọi API trùng lặp.

---

## Các pattern về hiệu năng

### 1. Selector + `useSyncExternalStore`

Mỗi component chỉ đăng ký **đúng phần state nó cần**, thông qua selector:

```tsx
const balance = useBankStore(s => s.balance);
```

Component chỉ re-render khi giá trị mà selector trả về thay đổi. `useSyncExternalStore` là API chính thức của React để đọc store bên ngoài React, an toàn với concurrent rendering và không bị "tearing" (các component đọc ra những giá trị khác nhau trong cùng một lần render).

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

> "Trang chủ thuộc host. Số dư và giao dịch đọc từ store dùng chung trong `sdk`."

Chỉ ra số dư, 2 nút **Chuyển tiền** và **Hồ sơ**, và danh sách giao dịch gần đây.

**Bước 3: Tải mini app lúc runtime**

> "Khi bấm Chuyển tiền, host mới tải bundle của mini app `transfer` từ server riêng (port 9001). Màn loading anh chị đang thấy chính là lúc bundle được tải."

Bấm **Chuyển tiền**. Có thể bật thêm tab Network hoặc log của mprocs để thấy request tới port 9001.

**Bước 4: Luồng chuyển tiền**

> "Toàn bộ màn hình này, gồm form, kiểm tra số dư và màn biên nhận, thuộc về team Chuyển tiền. Họ phát triển và deploy độc lập với host."

- Chọn một người nhận, bấm chọn nhanh 500.000 ₫, rồi bấm **Chuyển tiền**.
- Thử nhập số tiền lớn hơn số dư để thấy lỗi "Số dư không đủ".

**Bước 5: Dữ liệu dùng chung giữa các mini app**

> "Bấm Về trang chủ: số dư đã giảm và giao dịch mới nằm đầu danh sách. Transfer và host là hai bundle khác nhau, nhưng dùng chung một instance của `bankStore` nhờ Module Federation singleton."

Mở tiếp **Hồ sơ** để thấy số dư mới cũng được cập nhật ở đây.

**Bước 6: Cô lập lỗi**

> "Giả sử server của mini app Chuyển tiền bị sập."

- Trong mprocs, dừng process **Transfer**, rồi khởi động lại app hoặc reload JS.
- Bấm **Chuyển tiền**: màn đó báo "Không thể tải Chuyển tiền", nhưng Trang chủ và Hồ sơ vẫn chạy bình thường.

**Bước 7: Deploy độc lập (luận điểm chính)**

> "Đây là phần quan trọng cho business case: nếu tôi sửa lỗi trong mini app Chuyển tiền, tôi chỉ cần deploy bundle mới lên CDN. Người dùng nhận bản cập nhật ở lần mở app tiếp theo, không cần nộp lên App Store, không chờ duyệt, không bắt người dùng cập nhật app."

**Bước 8: Đăng xuất**

> "Nút Đăng xuất nằm trong mini app Hồ sơ, nhưng nó gọi `signOut` của mini app Auth qua `AuthContext` trong `sdk`. Hai mini app không import trực tiếp lẫn nhau."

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
- Mock cho các phần phụ thuộc, nằm trong thư mục `mocks/`, ví dụ `profile/mocks/AuthContext.ts` để chạy Hồ sơ mà không cần auth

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
