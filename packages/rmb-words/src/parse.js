import {
  ERROR_CODES,
  fail,
  digitValue,
  fenToDecimalString,
  MAX_FEN,
  NEGATIVE,
  YUAN_ALIASES,
  JIAO,
  FEN,
  ZHENG,
} from '@rmb-words/shared';

const SMALL_UNITS = new Map([
  ['拾', 10n],
  ['佰', 100n],
  ['仟', 1000n],
]);

function badText(text, detail) {
  fail(ERROR_CODES.BAD_UPPER_TEXT, `无法识别的大写金额（${detail}）：${text}`, text);
}

// 元以上的部分读回整数。
function readYuan(part, whole) {
  let total = 0n;
  let wanGroup = 0n;
  let section = 0n;
  let digit = null;
  for (const ch of part) {
    const value = digitValue(ch);
    if (value >= 0) {
      digit = BigInt(value);
    } else if (SMALL_UNITS.has(ch)) {
      const base = digit === null ? (section === 0n && wanGroup === 0n && total === 0n ? 1n : null) : digit;
      if (base === null) {
        badText(whole, `“${ch}”前缺数字`);
      }
      section += base * SMALL_UNITS.get(ch);
      digit = null;
    } else if (ch === '万') {
      wanGroup += (section + (digit ?? 0n)) * 10000n;
      section = 0n;
      digit = null;
    } else if (ch === '亿') {
      total = (total + wanGroup + section + (digit ?? 0n)) * 100000000n;
      wanGroup = 0n;
      section = 0n;
      digit = null;
    } else {
      badText(whole, `多余的字“${ch}”`);
    }
  }
  return total + wanGroup + section + (digit ?? 0n);
}

// 元以下：可选的“零”，然后 x角、x分，最后可以有“整”。
function readCents(part, whole) {
  const match = new RegExp(`^零?(?:(.)${JIAO})?零?(?:(.)${FEN})?(?:${ZHENG}|正)?$`).exec(part);
  if (!match) {
    badText(whole, '角分部分');
  }
  const jiao = match[1] === undefined ? 0 : digitValue(match[1]);
  const fen = match[2] === undefined ? 0 : digitValue(match[2]);
  if (jiao < 0 || fen < 0) {
    badText(whole, '角分不是大写数字');
  }
  return BigInt(jiao * 10 + fen);
}

/**
 * 把中文大写金额读回十进制字符串（两位小数），例如“壹佰元零伍分” → "100.05"。
 * 接受前缀“人民币”、俗写“圆”“两”“〇”。
 */
export function parseUpper(input) {
  let text = String(input ?? '').replace(/\s+/g, '').replace(/^人民币/, '');
  if (!text) {
    badText(String(input), '空文本');
  }
  const negative = text.startsWith(NEGATIVE);
  if (negative) {
    text = text.slice(1);
  }
  const yuanAt = Math.max(...YUAN_ALIASES.map((mark) => text.indexOf(mark)));
  const yuanPart = yuanAt >= 0 ? text.slice(0, yuanAt) : '';
  const centsPart = yuanAt >= 0 ? text.slice(yuanAt + 1) : text;
  if (yuanAt < 0 && !centsPart.includes(JIAO) && !centsPart.includes(FEN)) {
    badText(text, '缺少“元”');
  }
  const fen = readYuan(yuanPart, text) * 100n + readCents(centsPart, text);
  if (fen > MAX_FEN) {
    badText(text, '超出范围');
  }
  return fenToDecimalString(negative ? -fen : fen);
}
