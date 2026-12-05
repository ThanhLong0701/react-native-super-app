# Host và Mini App nói chuyện qua những lớp nào

> Bản tóm tắt dễ đọc. Chi tiết đầy đủ nằm ở [ARCHITECTURE_GUIDELINES.md](./ARCHITECTURE_GUIDELINES.md).

**Một câu:** Mini App chỉ **hỏi** qua `bridge`. Host **kiểm quyền rồi mới làm**. Những việc nhạy cảm (xác nhận chuyển tiền) do **host tự làm**. Mini App chỉ nhận kết quả.

Có thể hình dung như một tòa nhà văn phòng:

| Trong tòa nhà                      | Trong app                     |
| ---------------------------------- | ----------------------------- |
| Ban quản lý tòa nhà                | Host app                      |
| Khách đến làm việc                 | Mini App (Chuyển tiền, Hồ sơ) |
| Sổ đăng ký: khách nào vào được đâu | Registry + capability         |
| Thẻ ra vào phát cho khách          | Handle                        |
| Bảo vệ quẹt thẻ ở mỗi cửa          | Broker                        |
| Thông báo "tầng 3 đang sửa chữa"   | Kill switch                   |

Có hai chiều cần hiểu: **host mở Mini App**, và **Mini App gọi host**.

---

## Chiều 1: Host mở Mini App

```mermaid
flowchart LR
  A["Dashboard<br/>bấm Chuyển tiền"] --> B["Launcher<br/>kiểm kill switch"]
  B -->|bảo trì / thu hồi| X["Báo 'đang bảo trì'<br/>không mở"]
  B -->|cho phép| C["MiniAppHost<br/>tạo handle"]
  C --> D["Module Federation<br/>tải bundle Mini App"]
  D --> E["Mini App chạy<br/>nhận bridge"]
```

| #   | Lớp                   | Làm gì                                                                                                         | File                                                                  |
| --- | --------------------- | -------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| 1   | **Launcher**          | Hỏi server xem Mini App có đang bị tắt không. Bị tắt thì báo và dừng, không tải gì cả                          | [`launcher.ts`](../packages/host/src/miniapps/launcher.ts)            |
| 2   | **MiniAppHost**       | Kiểm kill switch thêm một lần. Tạo **handle** (thẻ ra vào) cho lần mở này                                      | [`MiniAppHost.tsx`](../packages/host/src/miniapps/MiniAppHost.tsx)    |
| 3   | **Module Federation** | Tải bundle JS của Mini App từ server (dev: port 9001, 9002). Lỗi tải thì `ErrorBoundary` báo "Không thể tải …" | [`registry.ts`](../packages/host/src/miniapps/registry.ts)            |
| 4   | **BridgeProvider**    | Đưa cho Mini App một `bridge` đã gắn sẵn handle của nó                                                         | [`BridgeProvider.tsx`](../packages/sdk/src/bridge/BridgeProvider.tsx) |

Sau bước 4, Mini App chỉ có **một cách** để nói chuyện với bên ngoài: `bridge`.

---

## Chiều 2: Mini App gọi host

Ví dụ Mini App Chuyển tiền gọi:

```ts
const {draftId} = await bridge.transfer.createDraft({toAccount, amount});
```

```mermaid
flowchart LR
  M["Mini App<br/>bridge.transfer.createDraft()"] --> F["① Facade<br/>đổi thành invoke('transfer.createDraft')"]
  F --> B["② Broker<br/>kiểm 6 điều kiện"]
  B -->|không qua| E["Mã lỗi<br/>trả về Mini App"]
  B -->|qua| H["③ Handler<br/>method này làm gì"]
  H --> BE["④ Backend<br/>(hiện là mock)"]
  BE --> H --> B --> M
```

| #   | Lớp         | Làm gì                                                                                                       | File                                                            |
| --- | ----------- | ------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------- |
| ①   | **Facade**  | Lớp vỏ cho dễ gọi: `bridge.transfer.createDraft(...)` thay vì gõ tên method dạng chuỗi. **Không kiểm quyền** | [`createBridge.ts`](../packages/sdk/src/bridge/createBridge.ts) |
| ②   | **Broker**  | Cửa kiểm duy nhất. Kiểm từng lời gọi, theo thứ tự ở bảng dưới                                                | [`broker.ts`](../packages/host/src/bridge/broker.ts)            |
| ③   | **Handler** | Quyết định method làm gì: gọi backend, hay giao cho coordinator                                              | [`handlers.ts`](../packages/host/src/bridge/handlers.ts)        |
| ④   | **Backend** | Nơi giữ dữ liệu thật và quyết định cuối cùng. Hiện là bản giả trong bộ nhớ; sau này là API thật              | [`mock-backend/`](../packages/host/src/mock-backend)            |

### Broker kiểm những gì

Trượt bước nào thì dừng ngay ở bước đó và trả mã lỗi. Handler không bao giờ được gọi.

| Thứ tự | Câu hỏi                                                | Trượt thì Mini App nhận |
| ------ | ------------------------------------------------------ | ----------------------- |
| 1      | Method có trong catalog không?                         | `CAPABILITY_DENIED`     |
| 2      | Handle còn hiệu lực, phiên đăng nhập còn đúng không?   | `SESSION_EXPIRED`       |
| 3      | Mini App có đang bị thu hồi (`REVOKED`) không?         | `MINIAPP_DISABLED`      |
| 4      | Nếu là thao tác ghi: config kill switch còn hạn không? | `UNAVAILABLE`           |
| 5      | Registry có cấp quyền này cho Mini App không?          | `CAPABILITY_DENIED`     |
| 6      | Dữ liệu gửi lên đúng định dạng, không có field lạ?     | `INVALID_INPUT`         |

Broker biết các trạng thái này bằng cách **đọc** biến do nơi khác giữ:

- **Handle** bị vô hiệu khi Mini App đóng lại hoặc bị thu hồi.
- **Phiên** đổi số mỗi lần đăng xuất. Handle cũ mang số cũ nên bị từ chối.
- **Kill switch** là bản sao config host đọc từ server: trước khi mở Mini App, và mỗi 5 giây khi Mini App đang mở.

---

## Trường hợp đặc biệt: chuyển tiền

Chuyển tiền đi qua thêm hai lớp nữa của host: **coordinator** và **màn xác nhận**. Mini App **không có hàm xác nhận**.

```mermaid
sequenceDiagram
  participant M as Mini App Chuyển tiền
  participant B as Broker
  participant C as Coordinator (host)
  participant R as Màn xác nhận (host)
  participant BE as Backend

  M->>B: createDraft(người nhận, số tiền)
  B->>BE: tạo draft
  BE-->>M: draftId
  M->>B: requestReview(draftId)
  Note over M: Promise đang chờ...
  B->>C: start(draftId)
  C->>BE: lấy thông tin draft
  C->>R: mở màn xác nhận
  R->>C: người dùng nhập OTP, bấm Xác nhận
  C->>BE: confirm (gửi đúng 1 lần)
  BE-->>C: thành công
  C-->>M: {status: 'COMPLETED', ...}
  Note over M: Hiện màn kết quả
```

| Lớp              | Làm gì                                                                                                                              | File                                                                     |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| **Coordinator**  | Giữ vòng đời giao dịch. Mini App có đóng giữa chừng thì giao dịch vẫn chạy tới kết quả cuối. Timeout thì tra cứu, **không gửi lại** | [`coordinator.ts`](../packages/host/src/transactions/coordinator.ts)     |
| **Màn xác nhận** | Hiển thị số tiền và tên người nhận **do backend trả về**, không lấy từ Mini App. Nhận OTP (demo: `123456`)                          | [`ReviewScreen.tsx`](../packages/host/src/transactions/ReviewScreen.tsx) |

Mini App nhận về một trong bốn kết quả:

| `status`    | Nghĩa                                   | Mini App làm gì                    |
| ----------- | --------------------------------------- | ---------------------------------- |
| `COMPLETED` | Thành công                              | Hiện biên nhận                     |
| `PENDING`   | Chưa rõ kết quả (mạng lỗi khi xác nhận) | Báo "đang xử lý, kiểm tra lịch sử" |
| `FAILED`    | Thất bại, tiền chưa bị trừ              | Báo lý do                          |
| `CANCELLED` | Người dùng bấm Hủy                      | Ở lại form                         |

---

## Toàn cảnh

```
┌─────────────────────── Mini App (không tin) ───────────────────────┐
│  Màn hình  →  bridge.xxx.yyy()                                     │
└───────────────────────────────┬────────────────────────────────────┘
                                │  sdk: facade (chỉ cho dễ gọi)
┌───────────────────────────────▼──────────── Host ──────────────────┐
│  Broker      kiểm: catalog · handle · phiên · kill switch ·        │
│              config · capability · input                           │
│  Handler     method này làm gì                                     │
│  Coordinator + Màn xác nhận   (chỉ cho chuyển tiền)                │
└───────────────────────────────┬────────────────────────────────────┘
                                │
┌───────────────────────────────▼────────────────────────────────────┐
│  Backend    quyết định cuối cùng (hiện là mock trong bộ nhớ)       │
└────────────────────────────────────────────────────────────────────┘
```

## Ba điều cần nhớ

1. **Mini App không gọi thẳng backend, không đọc dữ liệu của host, không import Mini App khác.** Lint chặn những việc này ([`eslintMiniApp.js`](../packages/sdk/lib/eslintMiniApp.js)).
2. **Facade chỉ để dễ gọi, broker mới là chỗ kiểm quyền.** Gọi vòng qua facade thì broker vẫn chặn.
3. **Host và Mini App chạy chung một runtime JS**, nên broker chặn được lỗi lập trình, chưa chặn được một bundle bị sửa có chủ đích. Chốt an toàn thật là màn xác nhận native (chưa làm) và backend.
