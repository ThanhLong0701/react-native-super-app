import {isBridgeError} from 'super-app-showcase-sdk';
import type {
  BridgeErrorCode,
  TransferFailureCode,
} from 'super-app-showcase-sdk';

// The bridge returns codes; display strings belong to the mini app.
const ERROR_MESSAGES: Record<BridgeErrorCode, string> = {
  CAPABILITY_DENIED: 'Không thể thực hiện thao tác này',
  MINIAPP_DISABLED: 'Tính năng tạm ngưng hoạt động',
  SESSION_EXPIRED: 'Phiên đăng nhập đã hết hạn',
  INVALID_INPUT: 'Thông tin chuyển tiền không hợp lệ',
  INSUFFICIENT_BALANCE: 'Số dư không đủ',
  DRAFT_EXPIRED: 'Giao dịch đã hết hạn, vui lòng tạo lại',
  BUSY: 'Đang có một giao dịch chờ xác nhận',
  UNAVAILABLE: 'Không thể kết nối, vui lòng thử lại',
};

export const errorMessage = (error: unknown): string =>
  isBridgeError(error)
    ? ERROR_MESSAGES[error.code]
    : 'Đã có lỗi, vui lòng thử lại';

export const FAILURE_MESSAGES: Record<TransferFailureCode, string> = {
  INSUFFICIENT_BALANCE: 'Số dư không đủ. Tiền chưa bị trừ.',
  AUTH_FAILED: 'Xác thực không thành công. Tiền chưa bị trừ.',
  DRAFT_EXPIRED: 'Giao dịch đã hết hạn. Tiền chưa bị trừ.',
  UNKNOWN: 'Giao dịch không thành công. Tiền chưa bị trừ.',
};
