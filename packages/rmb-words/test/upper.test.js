import test from 'node:test';
import assert from 'node:assert/strict';
import { toUpper, AmountError } from '../src/index.js';

test('整数、零的写法', () => {
  assert.equal(toUpper(0), '零元整');
  assert.equal(toUpper(10), '壹拾元整');
  assert.equal(toUpper(1004), '壹仟零肆元整');
  assert.equal(toUpper(100010), '壹拾万零壹拾元整');
  assert.equal(toUpper('100000000'), '壹亿元整');
  assert.equal(toUpper('1000000000000'), '壹万亿元整');
  assert.equal(toUpper('100000001'), '壹亿零壹元整');
});

test('角分与“零”', () => {
  assert.equal(toUpper('100.05'), '壹佰元零伍分');
  assert.equal(toUpper('0.5'), '伍角整');
  assert.equal(toUpper('0.05'), '伍分');
  assert.equal(toUpper('12.30'), '壹拾贰元叁角整');
  assert.equal(toUpper('-3.21', { prefix: '人民币' }), '人民币负叁元贰角壹分');
});

test('输入规整与舍入', () => {
  assert.equal(toUpper('¥１，２３４．５'), '壹仟贰佰叁拾肆元伍角整');
  assert.equal(toUpper('2.345'), '贰元叁角伍分');
  assert.equal(toUpper('2.345', { rounding: 'half-even' }), '贰元叁角肆分');
  assert.equal(toUpper(1e21 / 1e6), '壹仟万亿元整');
});

test('非法输入抛 AmountError', () => {
  assert.throws(() => toUpper(''), (err) => err instanceof AmountError && err.code === 'EMPTY');
  assert.throws(() => toUpper('12a'), (err) => err.code === 'NOT_A_NUMBER');
  assert.throws(() => toUpper('1.234', { rounding: 'reject' }), (err) => err.code === 'TOO_MANY_DECIMALS');
  assert.throws(() => toUpper('99999999999999999'), (err) => err.code === 'OUT_OF_RANGE');
  assert.throws(() => toUpper(Number.NaN), (err) => err.code === 'NOT_A_NUMBER');
});
