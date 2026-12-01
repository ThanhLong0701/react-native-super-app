const vndFormatter = new Intl.NumberFormat('vi-VN', {
  style: 'currency',
  currency: 'VND',
  maximumFractionDigits: 0,
});

export const formatVND = (amount: number): string =>
  vndFormatter.format(amount);

/** Formats a raw digit string with dot thousand separators: "1500000" → "1.500.000". */
export const formatAmountInput = (digits: string): string =>
  digits.replace(/\D/g, '').replace(/\B(?=(\d{3})+(?!\d))/g, '.');

export const parseAmountInput = (text: string): number =>
  Number(text.replace(/\D/g, '')) || 0;

export const formatDateTime = (timestamp: number): string => {
  const d = new Date(timestamp);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getHours())}:${pad(d.getMinutes())} ${pad(d.getDate())}/${pad(
    d.getMonth() + 1,
  )}/${d.getFullYear()}`;
};
