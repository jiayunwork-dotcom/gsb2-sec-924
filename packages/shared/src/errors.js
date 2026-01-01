// 金额相关的错误统一用 AmountError，code 供调用方分支处理，message 给人看。
export const ERROR_CODES = Object.freeze({
  EMPTY: 'EMPTY',
  NOT_A_NUMBER: 'NOT_A_NUMBER',
  TOO_MANY_DECIMALS: 'TOO_MANY_DECIMALS',
  OUT_OF_RANGE: 'OUT_OF_RANGE',
  BAD_UPPER_TEXT: 'BAD_UPPER_TEXT',
});

export class AmountError extends Error {
  constructor(code, message, input) {
    super(message);
    this.name = 'AmountError';
    this.code = code;
    this.input = input;
  }
}

export function fail(code, message, input) {
  throw new AmountError(code, message, input);
}
