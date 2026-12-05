# Kiến trúc Host + Mini App: Bridge, Broker và xác nhận do host giữ

> Kiến trúc mục tiêu của repo `super-app-showcase`: **giữ React Native + Re.Pack Module Federation**, và áp các nguyên tắc của mẫu ADR "Native host + KMP + Mini App". Mini App chỉ **hỏi** qua một bridge có catalog. Host **kiểm quyền rồi mới làm**. Những bước nhạy cảm (xác nhận, xác thực, ký) **do host giữ**, và Mini App chỉ nhận kết quả đã lọc.

**Trạng thái:** bước 1, 2, 3 và 5 của [lộ trình](#14-lộ-trình-chuyển-đổi) đã có code: catalog + bridge, màn xác nhận của host, broker + kill switch, mock backend. Bước 4 (màn xác nhận native + sinh trắc + Keychain) chưa làm. Chỗ nào chưa có code, tài liệu ghi rõ "chưa làm".

Bản tóm tắt dễ đọc về các lớp giữa host và Mini App: [HOST_MINIAPP_LAYERS.md](./HOST_MINIAPP_LAYERS.md). Tài liệu trình bày demo nằm ở [MODULE_FEDERATION_DEMO_GUIDE.md](./MODULE_FEDERATION_DEMO_GUIDE.md). Cài đặt và lệnh chạy nằm ở [README](../README.md).

---

## Tóm tắt trong một đoạn

Mini App gọi `await bridge.transfer.createDraft(input)` và nhận về một Promise. Đây không phải event phát chung cho ai nghe cũng được. Mỗi lời gọi là một **method có sẵn trong catalog**, có kiểu rõ ràng, và method không có trong catalog sẽ không tồn tại trên `bridge`. Broker của host kiểm từng lời gọi: Mini App có capability đó không, kill switch có đang tắt nó không, phiên đăng nhập còn đúng không. Không qua được thì Mini App nhận **lỗi có mã**, không nhận dữ liệu. Thanh toán thì **host tự hiện màn xác nhận**. Mini App chỉ nhận kết quả cuối ("thành công", "thất bại", "đang xử lý") để hiện màn kết thúc của nó.

---

## Giới hạn phải nói rõ: chung runtime

Host và Mini App chạy chung một runtime JS. Vì vậy:

- Bridge, catalog và broker bằng JS **chặn được lỗi lập trình và làm hợp đồng rõ ràng**. Chúng **không chặn được một bundle bị sửa có chủ đích**, vì code đó có thể import thẳng module của host hoặc gọi `NativeModules`.
- Chốt an toàn thật nằm ở **hai chỗ ngoài JS**: màn xác nhận + ký ở native (bước 4) và backend kiểm quyền ở mọi request.
- Ký bundle (`CodeSigningPlugin`) giảm rủi ro bundle bị thay trên đường truyền, nhưng không thay được hai chốt trên.

---

## 0. Ranh giới tin cậy

| Vùng                   | Gồm                                                              | Được tin đến đâu                                                                                  |
| ---------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| JS Mini App            | `transfer`, `profile`, các Mini App sau này                      | Không tin. Chỉ gửi ID và dữ liệu nhập. Mọi thứ được kiểm lại ở broker và backend                  |
| JS host                | `host` (broker, coordinator, màn xác nhận RN), `auth`            | Không tin hơn Mini App về mặt kỹ thuật (chung runtime). Tin về mặt tổ chức: chỉ team platform sửa |
| Native                 | Binary của host; màn xác nhận native, Keychain/Keystore (bước 4) | Tin có điều kiện. Giữ khóa, sinh trắc, màn xác nhận                                               |
| Backend (hiện là mock) | `host/src/mock-backend`: tài khoản, draft, confirm, kill switch  | Thẩm quyền cuối cùng với giao dịch và dữ liệu                                                     |

---

## 1. Các lớp và hướng gọi

```mermaid
flowchart TB
  subgraph JS["Một runtime JS (Hermes)"]
    direction TB
    subgraph MA["Mini App (remote, không tin)"]
      T["transfer"]
      P["profile"]
    end
    SDK["sdk (shared singleton)<br/>catalog · types · bridge facade<br/>useBridge · mã lỗi · format · theme"]
    subgraph H["host (platform)"]
      L["openMiniApp + MiniAppHost<br/>registry · kill switch · handle"]
      B["Broker<br/>kiểm handle, phiên, kill switch,<br/>capability, schema"]
      C["TransactionCoordinator<br/>state machine giao dịch"]
      R["Màn xác nhận (RN, bước 2)"]
      D["Dashboard"]
    end
    A["auth (remote)<br/>AuthProvider · SignInScreen"]
  end
  NV["Native (bước 4)<br/>màn xác nhận · sinh trắc · Keychain"]
  BE[("mock-backend<br/>(sau này: API thật)")]

  T -->|bridge.*| SDK
  P -->|bridge.*| SDK
  SDK -->|handle + lời gọi| B
  L --> B
  B --> C
  B --> BE
  C --> R
  C -.->|bước 4| NV
  C --> BE
  D --> BE
  A --> BE
```

Mũi tên chỉ hướng gọi. Mini App chỉ có một đường đi ra: `bridge` trong `sdk`, rồi tới broker của host. Mini App **không** gọi backend, không đọc store của host, không import Mini App khác.

### Vai trò và rule từng lớp

| Lớp                            | Nhiệm vụ                                                       | Được làm                                                                            | Không được làm                                                                                        | Kiểm bằng                    |
| ------------------------------ | -------------------------------------------------------------- | ----------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- | ---------------------------- |
| Mini App                       | UI và luồng của một tính năng phụ                              | Gọi method của `bridge`; tự quản state UI; dịch mã lỗi ra chuỗi                     | Import `host`, `mock-backend`, Mini App khác; dùng `fetch`, `NativeModules`, AsyncStorage; tự confirm | ESLint (mục 11) · TypeScript |
| `sdk`                          | Hợp đồng: catalog, types, mã lỗi, facade `bridge`, tiện ích UI | Khai báo kiểu, tạo facade gọi qua handle                                            | Chứa logic kiểm quyền, giữ dữ liệu tài khoản, gọi backend                                             | Review · test catalog        |
| Host: launcher + `MiniAppHost` | Cổng duy nhất mở Mini App                                      | Kiểm phiên, kill switch, registry; tạo handle; mount trong `ErrorBoundary`          | Để Mini App tự khai capability của mình                                                               | Test launcher                |
| Host: Broker                   | Cửa vào duy nhất cho lời gọi từ Mini App                       | Kiểm handle, phiên, kill switch, capability, schema rồi mới thực thi                | Tin dữ liệu Mini App gửi; trả lỗi kỹ thuật thô                                                        | Test broker (mục 12)         |
| Host: Coordinator              | Sở hữu vòng đời giao dịch                                      | Mở màn xác nhận, gửi confirm, tra cứu khi chưa rõ kết quả                           | Tự gửi lại confirm; phụ thuộc vào việc Mini App còn mount                                             | Test state machine           |
| `auth`                         | Đăng nhập, phiên                                               | Gọi backend để đăng nhập; tăng `sessionGeneration` khi đăng xuất                    | Lưu token vào AsyncStorage (từ bước 4: Keychain/Keystore)                                             | Review                       |
| Native (bước 4)                | Màn xác nhận, sinh trắc, khóa                                  | Hiển thị snapshot từ backend; ký challenge                                          | Đưa khóa, OTP sang JS                                                                                 | Security review              |
| `mock-backend`                 | Thẩm quyền cuối cùng (giả lập)                                 | Draft có snapshot version, confirm atomic, idempotency, tra cứu, kill switch config | Tin kết quả kiểm tra từ client                                                                        | Test backend                 |

---

## 2. Catalog và bridge

### Catalog là nguồn duy nhất

Mọi method Mini App gọi được khai báo trong `packages/sdk/src/bridge/catalog.ts`, ở hai dạng: kiểu (`BridgeMethods`: input, output) và bảng runtime (`catalog`: capability, kind) mà broker kiểm. Facade `bridge` (`createBridge.ts`) và bridge giả (`testing.ts`) bám theo hai dạng này; test trong host kiểm rằng facade có đúng và đủ các method của catalog.

```ts
// packages/sdk/src/bridge/catalog.ts (rút gọn)
export interface BridgeMethods {
  'account.getSummary': {input: undefined; output: AccountSummary};
  'contacts.list': {input: undefined; output: Contact[]};
  'transfer.createDraft': {
    input: TransferDraftInput;
    output: {draftId: string};
  };
  'transfer.requestReview': {input: {draftId: string}; output: TransferOutcome};
  'navigation.goHome': {input: undefined; output: void};
  'session.signOut': {input: undefined; output: void};
}

export const catalog = {
  'account.getSummary': {capability: 'account:read', kind: 'read'},
  'contacts.list': {capability: 'contacts:read', kind: 'read'},
  'transfer.createDraft': {capability: 'transfer:write', kind: 'write'},
  'transfer.requestReview': {capability: 'transfer:write', kind: 'write'},
  'navigation.goHome': {capability: 'navigation', kind: 'read'},
  'session.signOut': {capability: 'session:signout', kind: 'write'},
};
```

Quy tắc của catalog:

- **Không có method `confirm*`.** Test catalog từ chối tên này. Xác nhận chỉ đi qua `transfer.requestReview(draftId)`.
- **Thao tác ghi chỉ gửi ID và dữ liệu nhập.** Không có field số dư, phí, token, OTP, số thẻ đầy đủ trong input.
- **Output chỉ gồm thứ Mini App cần hiển thị.** Ví dụ `TransferOutcome` không chứa `idempotencyKey`, version hay trạng thái nội bộ của coordinator. `AccountSummary` hiện trả số tài khoản đầy đủ vì Profile cần hiển thị; Mini App nào không cần thì nên có method trả bản che.
- Đổi catalog theo kiểu breaking (xóa method, đổi kiểu) thì tăng MAJOR của `sdk`.

### Mini App dùng bridge như thế nào

```tsx
// packages/transfer/src/screens/TransferFormScreen.tsx (rút gọn)
import {useBridge} from 'super-app-showcase-sdk';
import {errorMessage} from '../messages';

const bridge = useBridge();

const onSubmit = async () => {
  try {
    const {draftId} = await bridge.transfer.createDraft({
      toAccount,
      toName,
      amount,
      note,
    });
    const outcome = await bridge.transfer.requestReview({draftId});
    if (outcome.status !== 'CANCELLED') {
      navigation.replace('TransferResult', {outcome});
    }
  } catch (e) {
    setError(errorMessage(e)); // mã lỗi → chuỗi của Mini App
  }
};
```

- `useBridge()` trả về facade gắn với **handle** mà host cấp lúc mount Mini App. Mini App không tự tạo handle.
- Dữ liệu cần cập nhật liên tục (số dư) lấy bằng hook đọc qua bridge, ví dụ `useBridgeQuery('account.getSummary')`. Hook tự gọi lại khi host báo dữ liệu đổi. Mini App không subscribe trực tiếp vào store của host.

### Mã lỗi chung

| Mã                     | Khi nào                                                             | Mini App nên hiện                           |
| ---------------------- | ------------------------------------------------------------------- | ------------------------------------------- |
| `CAPABILITY_DENIED`    | Mini App gọi method ngoài capability được cấp                       | Lỗi chung; đây là lỗi lập trình             |
| `MINIAPP_DISABLED`     | Kill switch đang `REVOKED`                                          | "Tính năng tạm ngưng"                       |
| `SESSION_EXPIRED`      | Handle thuộc phiên cũ (đã đăng xuất, đổi người dùng)                | Không hiện gì; host đã đưa về màn đăng nhập |
| `INVALID_INPUT`        | Input sai schema                                                    | Lỗi theo field                              |
| `INSUFFICIENT_BALANCE` | Backend báo số dư không đủ                                          | "Số dư không đủ"                            |
| `DRAFT_EXPIRED`        | Draft quá hạn hoặc đã dùng                                          | "Vui lòng tạo lại giao dịch"                |
| `BUSY`                 | Đang có một giao dịch chờ xác nhận                                  | "Đang có giao dịch chờ xác nhận"            |
| `UNAVAILABLE`          | Lỗi mạng, lỗi kỹ thuật, hoặc config kill switch hết hạn khi **ghi** | "Thử lại sau"                               |

Lỗi kỹ thuật (stack, message gốc) không bao giờ đi tới Mini App.

---

## 3. Handle, registry và broker

### Registry nằm ở host

Capability do host cấp, không do Mini App tự khai.

```ts
// packages/host/src/miniapps/registry.ts (rút gọn)
export const registry = {
  transfer: {
    title: 'Chuyển tiền',
    load: () => import('transfer/App'),
    capabilities: [
      'account:read',
      'contacts:read',
      'transfer:write',
      'navigation',
    ],
  },
  profile: {
    title: 'Hồ sơ',
    load: () => import('profile/App'),
    capabilities: ['account:read', 'session:signout', 'navigation'],
  },
} as const;
```

### Handle

Khi mount Mini App, `MiniAppHost` tạo một handle bất biến gồm `miniAppId`, `sessionGeneration` lúc mở, và `handleId`. Handle được đưa xuống qua `BridgeProvider` của `sdk`. Handle hết hiệu lực khi Mini App unmount, khi đăng xuất, hoặc khi kill switch chuyển `REVOKED`.

### Broker kiểm gì, theo thứ tự nào

```mermaid
flowchart LR
  Call["bridge.transfer.createDraft(input)"] --> H{"Handle còn hiệu lực?"}
  H -->|Không| E1["SESSION_EXPIRED"]
  H -->|Có| S{"sessionGeneration của handle<br/>= generation hiện tại?"}
  S -->|Không| E1
  S -->|Có| K{"Kill switch của Mini App?"}
  K -->|REVOKED| E2["MINIAPP_DISABLED"]
  K -->|"ENABLED / DISABLED_NEW_LAUNCH"| F{"Method ghi và config<br/>kill switch hết hạn?"}
  F -->|Có| E5["UNAVAILABLE"]
  F -->|Không| C{"Capability của method<br/>có trong registry?"}
  C -->|Không| E3["CAPABILITY_DENIED"]
  C -->|Có| V{"Input đúng schema?"}
  V -->|Không| E4["INVALID_INPUT"]
  V -->|Có| X["Thực thi: gọi backend<br/>hoặc coordinator"]
```

- Broker kiểm **ở từng lời gọi, lúc thực thi**, không chỉ lúc mở Mini App. Một lời gọi xếp hàng từ trước khi đăng xuất sẽ bị từ chối.
- Broker dùng context chụp từ handle, không đọc biến global để biết Mini App nào đang gọi.
- Trước tất cả các bước trên, method không có trong catalog bị từ chối với `CAPABILITY_DENIED`.
- Hiện mỗi lúc chỉ mở được một Mini App vì Mini App không có method điều hướng sang Mini App khác. Host chưa ép buộc điều này bằng code.
- Backend vẫn kiểm lại quyền trên dữ liệu (khách hàng, tài khoản, draft). Broker là lớp phòng thủ thêm, không thay backend.

---

## 4. Luồng: mở Mini App

```mermaid
sequenceDiagram
  actor U as Người dùng
  participant D as Dashboard (host)
  participant L as openMiniApp + MiniAppHost (host)
  participant BE as mock-backend
  participant MF as MF runtime
  participant T as transfer/App

  U->>D: Bấm "Chuyển tiền"
  D->>L: open('transfer')
  L->>L: Đã đăng nhập? (chưa → màn đăng nhập rồi tiếp tục)
  L->>BE: Kill switch config (có hạn, có chữ ký)
  BE-->>L: transfer: ENABLED
  L->>L: Có trong registry? Tham số đúng allow-list?
  L->>MF: import('transfer/App')
  MF-->>L: module ./App (bundle đã kiểm chữ ký)
  L->>T: mount trong ErrorBoundary + BridgeProvider(handle)
```

- **Mọi nguồn mở Mini App** (chạm, deep link, push, QR) phải đi qua `openMiniApp` (`host/src/miniapps/launcher.ts`), và `MiniAppHost` kiểm lại kill switch lúc mount. Hiện mới có đường chạm từ Dashboard; deep link, push, QR chưa làm. Deep link chỉ được điền sẵn dữ liệu, không bao giờ mở thẳng màn xác nhận.
- Mini App chỉ sang màn của host qua method điều hướng trong catalog (`navigation.goHome`), không gọi `navigation.getParent()` trực tiếp.
- `randomDelay()` trong `host/src/miniapps/registry.ts` chỉ để demo. Bỏ khi lên production.

---

## 5. Luồng: chuyển tiền

### Prepare ở Mini App, confirm ở host

```mermaid
sequenceDiagram
  actor U as Người dùng
  participant T as transfer (Mini App)
  participant B as Broker (host)
  participant C as TransactionCoordinator (host)
  participant R as Màn xác nhận (host: RN, sau là native)
  participant BE as mock-backend

  U->>T: Nhập người nhận, số tiền
  T->>B: bridge.transfer.createDraft(input)
  B->>BE: POST /drafts
  BE-->>B: draftId (snapshot lưu ở backend)
  B-->>T: {draftId}
  T->>B: bridge.transfer.requestReview({draftId})
  B->>C: start(draftId, handle)
  C->>BE: GET /drafts/:id → snapshot v1 (số tiền, phí, tên người nhận do backend tra)
  C->>R: hiện snapshot
  U->>R: Nhập OTP, bấm Xác nhận (bước 4: sinh trắc native)
  R->>C: submit(otp)
  C->>BE: confirm(draftId, version, idempotencyKey, otp)
  BE-->>C: COMPLETED / FAILED / AUTH_FAILED
  Note over C,BE: Timeout → OUTCOME_UNKNOWN → lookup(idempotencyKey), không gửi lại
  C-->>B: kết quả đã lọc
  B-->>T: TransferOutcome {status, transactionRef, amount, counterpartyName}
  T->>T: Hiện màn kết thúc của Mini App
```

Quy tắc:

- **Mini App không có hàm confirm.** Nó chỉ tạo draft và xin host mở màn xác nhận.
- **Màn xác nhận hiển thị snapshot của backend**, không hiển thị dữ liệu Mini App truyền sang. Tên người nhận là kết quả tra cứu của backend.
- **Coordinator sở hữu giao dịch.** Mini App bị unmount (bấm back, lỗi render, kill switch) thì Promise bị reject, nhưng giao dịch đã gửi vẫn đi tới kết quả và hiện trong lịch sử.
- **Không tự gửi lại confirm.** Timeout hay mất mạng khi confirm thì chuyển `OUTCOME_UNKNOWN` và tra cứu theo `idempotencyKey`.
- **Backend tính lại mọi thứ khi confirm:** số dư, hạn mức, version snapshot, draft đã dùng chưa, và yêu cầu xác thực.

### Mini App nhận gì

```ts
// packages/sdk/src/bridge/catalog.ts
type TransferOutcome =
  | {
      status: 'COMPLETED';
      transactionRef: string;
      amount: number;
      counterpartyName: string;
      counterpartyAccount: string;
      note: string;
      completedAt: number;
    }
  | {status: 'PENDING'; amount: number; counterpartyName: string}
  | {
      status: 'FAILED';
      failureCode:
        'INSUFFICIENT_BALANCE' | 'AUTH_FAILED' | 'DRAFT_EXPIRED' | 'UNKNOWN';
    }
  | {status: 'CANCELLED'};
```

`amount` và `counterpartyName` lấy từ snapshot của backend, không lấy từ input của Mini App. `PENDING` nghĩa là chưa rõ kết quả: Mini App chỉ cần báo "đang xử lý, kiểm tra lịch sử trước khi chuyển lại". `CANCELLED` thì Mini App ở lại form.

---

## 6. Trạng thái giao dịch (trong coordinator)

Cài đặt ở `packages/host/src/transactions/coordinator.ts`.

```mermaid
stateDiagram-v2
  [*] --> PREPARING: requestReview(draftId)
  PREPARING --> REVIEW: có snapshot
  PREPARING --> FAILED: draft hết hạn
  REVIEW --> SUBMITTING: user bấm Xác nhận (key mới cho mỗi lần thử)
  SUBMITTING --> COMPLETED
  SUBMITTING --> FAILED: số dư, draft hết hạn, sai OTP lần 3
  SUBMITTING --> REVIEW: sai OTP (còn lượt)
  SUBMITTING --> OUTCOME_UNKNOWN: timeout / mất mạng
  OUTCOME_UNKNOWN --> COMPLETED: tra cứu
  OUTCOME_UNKNOWN --> FAILED: tra cứu: backend khóa ABANDONED
  PREPARING --> CANCELLED: user hủy
  REVIEW --> CANCELLED: user hủy / rời màn
```

| Trạng thái coordinator | Mini App nhận | Ghi chú                                                                        |
| ---------------------- | ------------- | ------------------------------------------------------------------------------ |
| PREPARING, REVIEW      | (đang chờ)    | Hủy được, chắc chắn chưa gửi gì                                                |
| CANCELLED              | `CANCELLED`   |                                                                                |
| SUBMITTING             | (đang chờ)    | Điểm không quay lại: `cancel()` bị bỏ qua, bấm Xác nhận lần nữa cũng bị bỏ qua |
| OUTCOME_UNKNOWN        | `PENDING`     | Khi cả tra cứu cũng lỗi                                                        |
| COMPLETED              | `COMPLETED`   | Backend báo đổi dữ liệu → Dashboard và `useBridgeQuery` tự cập nhật            |
| FAILED                 | `FAILED`      | Kèm `failureCode`                                                              |

Chưa làm, cần khi nối backend thật: `ACCEPTED` và `REVERSED` (kết quả bất đồng bộ), `STEP_UP_REQUIRED`, nhật ký lần thử ghi bền trước khi gửi (để khôi phục khi app bị kill), và chặn giao dịch có thể trùng khi đang `OUTCOME_UNKNOWN`.

Tiền là **số nguyên VND**. Không dùng số thập phân hay phép chia cho tiền.

---

## 7. Vòng đời Mini App và kill switch

| Trạng thái kill switch | Mở mới                          | Phiên đang mở                                | Lời gọi bridge     | Giao dịch đã gửi                |
| ---------------------- | ------------------------------- | -------------------------------------------- | ------------------ | ------------------------------- |
| `ENABLED`              | Cho phép                        | Chạy                                         | Cho phép           | Bình thường                     |
| `DISABLED_NEW_LAUNCH`  | Chặn, hiện màn bảo trì của host | Chạy đến khi đóng                            | Cho phép           | Bình thường                     |
| `REVOKED`              | Chặn                            | Đóng ngay, về Dashboard; handle hết hiệu lực | `MINIAPP_DISABLED` | Coordinator vẫn đưa tới kết quả |

- Host đọc config kill switch khi mở app, khi về foreground, trước khi mở Mini App, và định kỳ khi Mini App đang mở. Config có hạn; hết hạn hoặc không tải được thì **chặn thao tác ghi**, vẫn cho đọc.
- Backend cũng tắt được theo Mini App: chặn tạo draft và confirm mới, nhưng **không chặn tra cứu** giao dịch đã gửi.
- Hiện tại: `killSwitch.ts` đọc config trước khi mở Mini App và mỗi 5 giây khi Mini App đang mở. Config của mock **chưa có chữ ký**; config thật phải có chữ ký và version tăng dần.
- Demo: Dashboard có bảng "Demo controls" (chỉ ở `__DEV__`) để đổi kill switch của Chuyển tiền, hẹn giờ thu hồi sau 10 giây, và giả lập timeout khi xác nhận.

### Thứ tự khi hủy Mini App (unmount, đăng xuất, REVOKED)

1. Vô hiệu handle (`handle.revoke(code)`).
2. Reject các Promise đang chờ của Mini App đó với `SESSION_EXPIRED` hoặc `MINIAPP_DISABLED`.
3. Unmount Mini App; `useBridgeQuery` tự bỏ đăng ký khi unmount.
4. Khi `REVOKED`: về Dashboard (`popToTop`). Nếu màn xác nhận đang mở và chưa gửi, nó bị đóng và workflow chuyển `CANCELLED`.

Giao dịch thuộc coordinator nên **không bị hủy** theo các bước trên.

### Tương thích host và bundle

Chưa làm. Shared singleton yêu cầu đúng cùng phiên bản react, react-native, native module và `sdk`. Đề xuất: mỗi bundle Mini App ghi `runtimeVersion` (hash của `sdk/lib/dependencies.json` + version `sdk` + version catalog) vào manifest. Host chỉ nạp bundle có `runtimeVersion` khớp với chính nó.

---

## 8. An toàn

Nguyên tắc nghiệm thu: một tính năng chỉ hoàn thành khi chứng minh được nó vẫn bảo toàn tiền, quyền xác nhận, dữ liệu khách hàng và trạng thái giao dịch khi có lỗi hoặc bị dùng sai. Chạy đúng luồng bình thường là chưa đủ.

| Chủ đề             | Đã làm                                                                                | Còn lại                                                                |
| ------------------ | ------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Quyền của Mini App | Chỉ `bridge`; broker kiểm capability ở từng lời gọi; lint chặn import ngoài danh sách | —                                                                      |
| Xác nhận giao dịch | Màn xác nhận RN của host, snapshot từ backend, OTP demo `123456`, tối đa 3 lần sai    | Bước 4: màn native + sinh trắc, ký challenge                           |
| Retry              | Confirm không bao giờ tự gửi lại; timeout thì tra cứu theo `idempotencyKey`           | Nhật ký lần thử ghi bền để khôi phục khi app bị kill                   |
| Token              | —                                                                                     | Token giả vẫn trong AsyncStorage; bước 4 chuyển sang Keychain/Keystore |
| Phiên              | Đăng xuất tăng `sessionGeneration`, hủy giao dịch chưa gửi, reset dữ liệu mock        | —                                                                      |
| Ký bundle          | —                                                                                     | Vẫn chỉ `auth`; cần bật cho mọi remote                                 |
| Log                | —                                                                                     | `ErrorBoundary` vẫn `console.log` lỗi gốc                              |

**Tuân thủ:** khi đưa lên app ngân hàng thật tại Việt Nam, phân loại giao dịch, hình thức xác nhận tối thiểu và yêu cầu RASP theo Thông tư 50/2024/TT-NHNN (sửa đổi bởi Thông tư 77/2025/TT-NHNN). Việc tải code qua mạng cần Legal, Compliance và Security duyệt, kể cả theo chính sách App Store (Guideline 2.5.2) và Google Play. Compliance là bên chốt cách hiểu.

---

## 9. Cấu trúc package

```
packages/
├── sdk/
│   ├── lib/eslintMiniApp.js        rule ESLint dùng chung cho mọi Mini App
│   └── src/
│       ├── bridge/
│       │   ├── catalog.ts          nguồn duy nhất: method, capability, kind, kiểu
│       │   ├── errors.ts           mã lỗi + isBridgeError
│       │   ├── createBridge.ts     facade typed từ catalog
│       │   ├── BridgeProvider.tsx  context, useBridge, useBridgeQuery
│       │   └── testing.ts          createMockBridge(fixtures) cho test và chạy standalone
│       ├── auth/AuthContext.ts     chỉ host và auth dùng (lint cấm Mini App)
│       └── format, theme, types
├── host/
│   └── src/
│       ├── miniapps/
│       │   ├── registry.ts         Mini App, cách nạp, capability được cấp
│       │   ├── launcher.ts         openMiniApp: cổng mở Mini App, kiểm kill switch
│       │   ├── MiniAppHost.tsx     mount Mini App: tạo handle, gắn broker, theo dõi kill switch
│       │   └── killSwitch.ts       cache config, trạng thái theo Mini App
│       ├── bridge/
│       │   ├── handle.ts           handle + revoke + track lời gọi đang chờ
│       │   ├── broker.ts           kiểm từng lời gọi, đổi lỗi sang mã của catalog
│       │   ├── validate.ts         kiểm input chặt (từ chối field lạ)
│       │   └── handlers.ts         mỗi method làm gì sau khi qua broker
│       ├── transactions/
│       │   ├── coordinator.ts      máy trạng thái giao dịch
│       │   └── ReviewScreen.tsx    màn xác nhận (RN; bước 4 thay bằng native)
│       ├── mock-backend/           backend giả trong bộ nhớ; chỉ host import (lint cấm Mini App)
│       ├── state/accountStore.ts   useAccount: dữ liệu tài khoản cho màn của host
│       ├── session.ts              sessionGeneration
│       └── components/DevPanel.tsx điều khiển demo (kill switch, timeout)
├── auth/  transfer/  profile/      Mini App
```

`sdk` không còn giữ dữ liệu tài khoản. Dữ liệu thật nằm trong `host/src/mock-backend`; màn của host đọc qua `useAccount`, Mini App đọc qua bridge. Mock backend nằm trong host thay vì một package riêng để không phải thêm workspace package; tách ra khi có nhiều bên cần dùng.

---

## 10. Phát triển và tra cứu

| Dev cần biết                         | Xem ở đâu                                                                        |
| ------------------------------------ | -------------------------------------------------------------------------------- |
| Mini App gọi được method nào?        | `sdk/src/bridge/catalog.ts`; gọi sai tên hoặc sai kiểu là lỗi compile            |
| Mini App của mình có capability nào? | `host/src/miniapps/registry.ts`                                                  |
| Mã lỗi nào có thể trả về?            | `sdk/src/bridge/errors.ts`                                                       |
| Chạy Mini App không cần host?        | `src/App.tsx` của Mini App bọc `BridgeProvider` với `createMockBridge(fixtures)` |
| Đổi kill switch khi demo?            | Bảng "Demo controls" cuối Dashboard (chỉ `__DEV__`)                              |
| Shared deps và version?              | `sdk/lib/dependencies.json`                                                      |
| Port dev server?                     | host 8081 · transfer 9001 · profile 9002 · auth 9003                             |

Thêm Mini App mới:

1. Tạo package theo mẫu `transfer` (expose `./App`, native dep ở `peerDependencies`).
2. Nếu cần method mới: thêm vào catalog, cài đặt trong broker, thêm fixtures. PR này cần owner platform duyệt.
3. Thêm Mini App vào `registry.ts` với **ít capability nhất có thể**.
4. Thêm remote vào `host/rspack.config.ts` và khai báo kiểu trong `host/src/declarations.d.ts`.

---

## 11. Convention và lint

CI là cổng chặn; hook local chỉ giúp sửa sớm.

Rule ESLint cho Mini App nằm ở `packages/sdk/lib/eslintMiniApp.js`, được `transfer` và `profile` nạp trong `eslint.config.js`. Mini App mới phải nạp file này. Rule báo lỗi khi Mini App:

- import `host`, `mock-backend` hoặc Mini App khác;
- import đường dẫn con của `super-app-showcase-sdk`;
- import `AuthContext`, `useAuth` (dùng `bridge.session.*`);
- import `NativeModules`, `TurboModuleRegistry`, AsyncStorage;
- dùng `fetch`, `XMLHttpRequest`, `WebSocket`.

Kiểm catalog nằm trong `host/src/__tests__/broker-test.ts`: không có method `confirm*`; facade `bridge` có đúng và đủ các method của catalog; registry chỉ cấp capability có trong catalog.

| Quy ước  | Nội dung                                                                                     |
| -------- | -------------------------------------------------------------------------------------------- |
| Commit   | Conventional Commits; scope là tên package (`feat(transfer): ...`)                           |
| Tên file | Component, screen: `PascalCase.tsx`; còn lại `camelCase.ts`                                  |
| Tiền     | Số nguyên VND; hiển thị bằng `formatVND`, nhập bằng `formatAmountInput` / `parseAmountInput` |
| Lỗi      | Mini App dịch mã lỗi ra chuỗi; không hiển thị message kỹ thuật                               |
| Màu      | Lấy từ `colors` của `sdk`; không viết mã hex trong màn hình                                  |
| Log      | Không PII, token, số tài khoản đầy đủ                                                        |

---

## 12. Test

Chạy: `pnpm --filter host test`. Hiện có 35 test, đều nằm trong host.

| File (`host/src/__tests__/`) | Đã có                                                                                                                                                                                                                                                       |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `broker-test.ts`             | Catalog (không `confirm*`, facade khớp catalog); capability không được cấp; method lạ; phiên cũ; `REVOKED`; `DISABLED_NEW_LAUNCH`; config hết hạn chặn ghi; input có field lạ; đổi lỗi kỹ thuật thành `UNAVAILABLE`; handle bị thu hồi khi lời gọi đang chờ |
| `coordinator-test.ts`        | Snapshot từ backend; hoàn tất; double tap; sai OTP và hết lượt; hủy; timeout sau commit → tra cứu, không gửi lại; timeout trước commit → FAILED, không trừ tiền; tra cứu cũng lỗi → PENDING; hủy sau điểm không quay lại; `BUSY`                            |
| `mockBackend-test.ts`        | Tên người nhận do backend tra; đúng số dư và vượt 1 đồng; số tiền lẻ hoặc ≤ 0; cùng `idempotencyKey` chỉ trừ một lần; draft đã dùng hoặc sai version; ABANDONED chặn confirm đến muộn                                                                       |
| `Dashboard-test.tsx`         | Mở Mini App qua launcher; kill switch chặn mở; số dư cập nhật sau giao dịch                                                                                                                                                                                 |
| `App-test.tsx`               | Smoke test                                                                                                                                                                                                                                                  |

Chưa làm:

- Test cho Mini App (`transfer`, `profile`) với `createMockBridge`. Hai package này chưa cài Jest; script `test` vẫn chỉ `echo`.
- Test `MiniAppHost` (thu hồi khi đang mở, unmount giữa lúc đang chờ kết quả) và `ReviewScreen`.
- E2E: host nạp từng remote, double tap trên máy thật.

---

## 13. Code review

Máy kiểm trước (format, lint, type, test). Người review tập trung vào đúng lớp, đúng quyền, đúng tiền. Không merge khi CI đỏ.

| PR chạm vào                                      | Ai phải duyệt                                   |
| ------------------------------------------------ | ----------------------------------------------- |
| `sdk/src/bridge/catalog.ts`                      | Owner platform; thêm Security nếu là method ghi |
| `host/src/miniapps/registry.ts` (cấp capability) | Owner platform                                  |
| Broker, coordinator, màn xác nhận                | Owner platform + Security                       |
| `host/src/mock-backend`                          | Owner platform                                  |
| Mini App                                         | Team Mini App đó                                |
| `sdk/lib/dependencies.json`, native dep          | Owner host                                      |

### Rule review

| Mã     | Mức   | Rule                                                                                   |
| ------ | ----- | -------------------------------------------------------------------------------------- |
| SAS-01 | BLOCK | Mini App chỉ gọi ra ngoài qua `bridge`; không import host, mock-backend, Mini App khác |
| SAS-02 | BLOCK | Catalog không có method `confirm*`; thao tác ghi chỉ gửi ID và dữ liệu nhập            |
| SAS-03 | BLOCK | Màn xác nhận chỉ hiển thị snapshot lấy từ backend                                      |
| SAS-04 | BLOCK | Confirm không bao giờ tự gửi lại; chưa rõ kết quả thì tra cứu                          |
| SAS-05 | BLOCK | Broker kiểm handle, phiên, kill switch, capability ở **từng** lời gọi                  |
| SAS-06 | BLOCK | Capability cấp trong registry của host, ít nhất có thể                                 |
| SAS-07 | BLOCK | Không log PII, token, OTP, số tài khoản đầy đủ                                         |
| SAS-08 | BLOCK | Native dep chỉ trong `host`; Mini App khai `peerDependencies`                          |
| SAS-09 | WARN  | Method mới trong catalog có fixtures và test broker                                    |
| SAS-10 | WARN  | Đổi catalog theo kiểu breaking thì tăng MAJOR của `sdk`                                |
| SAS-11 | WARN  | Mini App hiển thị theo mã lỗi, không hiển thị message kỹ thuật                         |
| SAS-12 | NOTE  | Comment ghi lý do, không thuật lại code                                                |

BLOCK: chặn merge. WARN: sửa trước khi phát hành. NOTE: góp ý, người viết quyết định.

### Checklist PR chạm luồng tiền

1. Có đường nào trừ tiền mà không qua màn xác nhận của host không?
2. Màn xác nhận có lấy đúng snapshot (và version) từ backend không?
3. Retry hoặc khôi phục có thể tạo thêm giao dịch không?
4. Mini App bị unmount giữa chừng thì giao dịch có vẫn đi tới kết quả không?
5. Có dữ liệu nhạy cảm nào đi qua bridge, vào log hay AsyncStorage không?

---

## 14. Lộ trình chuyển đổi

Mỗi bước kết thúc ở trạng thái app chạy được và demo được.

```mermaid
flowchart LR
  S1["Bước 1<br/>Catalog + bridge<br/>Mini App bỏ bankStore"] --> S2
  S2["Bước 2<br/>Draft → màn xác nhận RN của host<br/>→ kết quả đã lọc"] --> S3
  S3["Bước 3<br/>Handle, registry, broker,<br/>kill switch"] --> S4
  S4["Bước 4<br/>Màn xác nhận native<br/>+ sinh trắc + Keychain"]
  S5["Bước 5<br/>mock-backend"] -.->|làm song song từ bước 2| S2
```

| Bước | Việc chính                                                                                                                                           | Điều kiện xong                                                                                                      |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| 1 ✅ | Thêm `catalog`, `createBridge`, `BridgeProvider`, `useBridge`, `createMockBridge` vào `sdk`. Chuyển Transfer, Profile sang `bridge`. Bật lint mục 11 | `transfer` và `profile` không còn import `bankStore`, `useAuth`; lint pass; Mini App chạy standalone với bridge giả |
| 2 ✅ | `transfer.createDraft`, `transfer.requestReview`; coordinator và `ReviewScreen` (RN) trong host; OTP giả (`123456`)                                  | Không còn đường trừ tiền từ Mini App; test coordinator pass; Mini App unmount giữa chừng vẫn ra kết quả đúng        |
| 3 ✅ | Registry, launcher, `MiniAppHost`, handle, broker kiểm từng lời gọi; kill switch ba trạng thái + màn dev để đổi                                      | Test broker pass; demo được `REVOKED` đóng Mini App đang mở mà giao dịch đã gửi vẫn hoàn tất                        |
| 4 ⏳ | TurboModule trong host: màn xác nhận native, sinh trắc (Face ID / vân tay), token trong Keychain/Keystore; `pnpm pods`                               | Xác nhận không còn đi qua JS; token không còn trong AsyncStorage; chạy trên máy thật iOS và Android                 |
| 5 ✅ | `host/src/mock-backend`: tài khoản, draft có version, confirm atomic, idempotency, tra cứu, kill switch, độ trễ và lỗi giả lập                       | Test backend pass; demo được timeout khi confirm → `PENDING` → tra cứu ra kết quả, không trừ tiền hai lần           |

✅ đã có code và test; ⏳ chưa làm. Phần "Chưa làm" ở mục 6, 7, 8 và 12 là việc còn lại của các bước đã xong.

Điểm dừng an toàn: dừng sau bước 3 vẫn có một kiến trúc dùng được cho demo: Mini App không tự trừ tiền và mọi lời gọi đều qua broker. Bước 4 là bước biến màn xác nhận thành chốt an toàn thật.

---

## Câu hỏi còn mở

- Ai là owner platform (catalog, broker, coordinator, registry)?
- `useBridgeQuery` tự viết hay dùng React Query với bridge làm `queryFn`?
- Màn xác nhận native ở bước 4: viết bằng Swift/Kotlin thuần, hay một màn RN riêng chạy trong runtime khác?
- Có cần cho phép Mini App giữ dữ liệu không nhạy cảm (ví dụ nháp form) qua một method `storage.*` trong catalog không?
