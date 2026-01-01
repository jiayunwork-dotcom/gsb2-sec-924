import {
  toFen,
  splitFen,
  UPPER_DIGITS,
  SECTION_UNITS,
  BIG_UNITS,
  YUAN,
  JIAO,
  FEN,
  ZHENG,
  NEGATIVE,
} from '@rmb-words/shared';

// 一节（0–9999）写成大写，节内连续的零只写一个，末尾的零不写。
function sectionToUpper(value) {
  let text = '';
  let pendingZero = false;
  for (let pos = 3; pos >= 0; pos -= 1) {
    const digit = Math.floor(value / 10 ** pos) % 10;
    if (digit === 0) {
      pendingZero = text !== '';
      continue;
    }
    if (pendingZero) {
      text += UPPER_DIGITS[0];
      pendingZero = false;
    }
    text += UPPER_DIGITS[digit] + SECTION_UNITS[pos];
  }
  return text;
}

function sectionsOf(yuan) {
  const sections = [];
  let rest = yuan;
  while (rest > 0n) {
    sections.push(Number(rest % 10000n));
    rest /= 10000n;
  }
  return sections;
}

// 元以上的部分。高位节非零而本节不满千（或整节为零、更低位还有数）时补一个“零”。
function yuanToUpper(yuan) {
  const sections = sectionsOf(yuan);
  let text = '';
  let needZero = false;
  for (let index = sections.length - 1; index >= 0; index -= 1) {
    const value = sections[index];
    if (value === 0) {
      needZero = text !== '';
      continue;
    }
    if (text !== '' && (needZero || value < 1000)) {
      text += UPPER_DIGITS[0];
    }
    text += sectionToUpper(value) + BIG_UNITS[index];
    needZero = false;
  }
  return text;
}

/**
 * 金额写成中文大写。
 * amount：数字、BigInt 或字符串（可带 ¥、千分位逗号、全角数字）。
 * options.prefix：前缀，例如 '人民币'；options.rounding：同 toFen。
 */
export function toUpper(amount, { prefix = '', rounding = 'half-up' } = {}) {
  const fen = toFen(amount, { rounding });
  const parts = splitFen(fen);
  let text = parts.negative ? NEGATIVE : '';
  if (parts.yuan === 0n && parts.jiao === 0 && parts.fen === 0) {
    return `${prefix}${UPPER_DIGITS[0]}${YUAN}${ZHENG}`;
  }
  if (parts.yuan > 0n) {
    text += yuanToUpper(parts.yuan) + YUAN;
  }
  if (parts.jiao > 0) {
    text += UPPER_DIGITS[parts.jiao] + JIAO;
  } else if (parts.fen > 0 && parts.yuan > 0n) {
    text += UPPER_DIGITS[0];
  }
  if (parts.fen > 0) {
    text += UPPER_DIGITS[parts.fen] + FEN;
  } else {
    text += ZHENG;
  }
  return prefix + text;
}
