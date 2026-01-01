// 大写数字与单位表。财务票据只认这一套写法：零壹贰叁肆伍陆柒捌玖，拾佰仟，万亿。
export const UPPER_DIGITS = ['零', '壹', '贰', '叁', '肆', '伍', '陆', '柒', '捌', '玖'];

// 四位一节，节内从低到高的位权。
export const SECTION_UNITS = ['', '拾', '佰', '仟'];

// 节与节之间的大单位，从低到高；第三节是“亿”，第四节是“万亿”。
export const BIG_UNITS = ['', '万', '亿', '万亿'];

export const YUAN = '元';
export const JIAO = '角';
export const FEN = '分';
export const ZHENG = '整';
export const NEGATIVE = '负';

// 读回时接受的同义写法（票据上偶尔会出现“圆”、俗写的“两”）。
export const DIGIT_ALIASES = new Map([
  ['〇', 0],
  ['两', 2],
]);
export const YUAN_ALIASES = ['元', '圆'];

export function digitValue(char) {
  const index = UPPER_DIGITS.indexOf(char);
  if (index >= 0) {
    return index;
  }
  return DIGIT_ALIASES.has(char) ? DIGIT_ALIASES.get(char) : -1;
}
