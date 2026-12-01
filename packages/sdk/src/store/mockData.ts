import type {BankState} from '../types';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

export const createInitialBankState = (): BankState => {
  const now = Date.now();
  return {
    user: {
      fullName: 'Nguyễn Văn An',
      email: 'an.nguyen@demobank.vn',
      phone: '0901 234 567',
      accountNumber: '1903 4567 8901',
      bankName: 'Demo Bank',
    },
    balance: 25_750_000,
    contacts: [
      {
        id: 'c1',
        name: 'Trần Thị Bình',
        accountNumber: '0071 0012 3456',
        bankName: 'Vietcombank',
      },
      {
        id: 'c2',
        name: 'Lê Minh Châu',
        accountNumber: '1902 8888 1234',
        bankName: 'Techcombank',
      },
      {
        id: 'c3',
        name: 'Phạm Quốc Dũng',
        accountNumber: '0451 0009 8765',
        bankName: 'MB Bank',
      },
    ],
    transactions: [
      {
        id: 'tx-1003',
        direction: 'in',
        amount: 15_000_000,
        counterpartyName: 'Công ty ABC',
        counterpartyAccount: '1234 5678 9012',
        note: 'Lương tháng 11',
        createdAt: now - 2 * HOUR,
      },
      {
        id: 'tx-1002',
        direction: 'out',
        amount: 350_000,
        counterpartyName: 'Lê Minh Châu',
        counterpartyAccount: '1902 8888 1234',
        note: 'Ăn trưa',
        createdAt: now - DAY,
      },
      {
        id: 'tx-1001',
        direction: 'out',
        amount: 1_200_000,
        counterpartyName: 'Điện lực TP.HCM',
        counterpartyAccount: '0000 1111 2222',
        note: 'Tiền điện tháng 10',
        createdAt: now - 3 * DAY,
      },
    ],
  };
};
