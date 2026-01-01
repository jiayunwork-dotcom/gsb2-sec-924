import { toFen, splitFen } from '@rmb-words/shared';

function groupThousands(digits) {
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/**
 * 小写金额格式化：千分位、固定两位小数，负数把负号放在符号前面。
 * formatYuan('1234.5') → '¥1,234.50'；formatYuan(-3, { symbol: '' }) → '-3.00'
 */
export function formatYuan(amount, { symbol = '¥', rounding = 'half-up' } = {}) {
  const parts = splitFen(toFen(amount, { rounding }));
  const body = `${groupThousands(parts.yuan.toString())}.${parts.jiao}${parts.fen}`;
  return `${parts.negative ? '-' : ''}${symbol}${body}`;
}
