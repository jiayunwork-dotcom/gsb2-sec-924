import { ERROR_CODES, fail } from './errors.js';

// 金额一律换算成“分”的整数（BigInt）再处理，避免浮点误差。
// 上限取四节大写能写下的最大值：9999 9999 9999 9999.99 元。
export const MAX_FEN = 999999999999999999n;

const FULL_WIDTH_OFFSET = 0xfee0;

// 全角数字、全角小数点和千分位逗号、人民币符号、空白都先规整掉。
export function normalizeInput(raw) {
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw)) {
      fail(ERROR_CODES.NOT_A_NUMBER, `不是有限数字：${raw}`, raw);
    }
    return numberToPlain(raw);
  }
  if (typeof raw === 'bigint') {
    return raw.toString();
  }
  const text = String(raw ?? '')
    .replace(/[\uff10-\uff19\uff0e\uff0c\uff0d]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - FULL_WIDTH_OFFSET))
    .replace(/[¥￥\s]/g, '')
    .replace(/,/g, '');
  if (!text) {
    fail(ERROR_CODES.EMPTY, '金额不能为空', raw);
  }
  return text;
}

// 数字转成不带指数的十进制字符串：1e21 以上 JS 会写成指数形式。
function numberToPlain(value) {
  const text = String(value);
  if (!/e/i.test(text)) {
    return text;
  }
  const [mantissa, exponentText] = text.toLowerCase().split('e');
  const exponent = Number(exponentText);
  const negative = mantissa.startsWith('-');
  const digits = mantissa.replace(/^-/, '').replace('.', '');
  const pointAt = mantissa.replace(/^-/, '').indexOf('.');
  const intLength = (pointAt < 0 ? digits.length : pointAt) + exponent;
  let plain;
  if (intLength <= 0) {
    plain = `0.${'0'.repeat(-intLength)}${digits}`;
  } else if (intLength >= digits.length) {
    plain = digits + '0'.repeat(intLength - digits.length);
  } else {
    plain = `${digits.slice(0, intLength)}.${digits.slice(intLength)}`;
  }
  return negative ? `-${plain}` : plain;
}

/**
 * 把输入解析成分。
 * rounding: 'half-up'（四舍五入，默认）| 'half-even'（银行家舍入）| 'reject'（多于两位小数直接报错）
 */
export function toFen(raw, { rounding = 'half-up' } = {}) {
  const text = normalizeInput(raw);
  const match = /^([+-]?)(\d*)(?:\.(\d*))?$/.exec(text);
  if (!match || (match[2] === '' && (match[3] ?? '') === '')) {
    fail(ERROR_CODES.NOT_A_NUMBER, `不是合法的金额：${text}`, raw);
  }
  const [, sign, intPart, fracPart = ''] = match;
  const kept = (fracPart + '00').slice(0, 2);
  const rest = fracPart.slice(2);
  if (rest && /[1-9]/.test(rest) && rounding === 'reject') {
    fail(ERROR_CODES.TOO_MANY_DECIMALS, `金额最多两位小数：${text}`, raw);
  }
  let fen = BigInt(intPart || '0') * 100n + BigInt(kept);
  fen += roundingCarry(fen, rest, rounding);
  if (fen > MAX_FEN) {
    fail(ERROR_CODES.OUT_OF_RANGE, `金额超出可书写范围：${text}`, raw);
  }
  return sign === '-' && fen !== 0n ? -fen : fen;
}

function roundingCarry(fen, rest, rounding) {
  if (!rest || rounding === 'reject') {
    return 0n;
  }
  const first = Number(rest[0]);
  if (first > 5) {
    return 1n;
  }
  if (first < 5) {
    return 0n;
  }
  const tail = rest.slice(1);
  if (rounding === 'half-even' && !/[1-9]/.test(tail)) {
    return fen % 2n === 0n ? 0n : 1n;
  }
  return 1n;
}

// 分拆成元、角、分三段，供大写和格式化使用。
export function splitFen(fen) {
  const negative = fen < 0n;
  const abs = negative ? -fen : fen;
  return {
    negative,
    yuan: abs / 100n,
    jiao: Number((abs / 10n) % 10n),
    fen: Number(abs % 10n),
  };
}

export function fenToDecimalString(fen) {
  const { negative, yuan, jiao, fen: f } = splitFen(fen);
  return `${negative ? '-' : ''}${yuan}.${jiao}${f}`;
}
