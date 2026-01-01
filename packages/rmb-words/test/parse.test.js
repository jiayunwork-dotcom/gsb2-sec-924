import test from 'node:test';
import assert from 'node:assert/strict';
import { parseUpper, toUpper, formatYuan } from '../src/index.js';

test('读回大写金额', () => {
  assert.equal(parseUpper('壹佰元零伍分'), '100.05');
  assert.equal(parseUpper('人民币壹万亿元整'), '1000000000000.00');
  assert.equal(parseUpper('拾元'), '10.00');
  assert.equal(parseUpper('伍角'), '0.50');
  assert.equal(parseUpper('负叁圆贰角壹分'), '-3.21');
  assert.equal(parseUpper('两佰〇伍元整'), '205.00');
});

test('大写与读回互为往返', () => {
  for (const amount of ['0.01', '7.10', '1004.05', '100010.00', '305000000.90', '1000000000001.00']) {
    assert.equal(parseUpper(toUpper(amount)), amount);
  }
});

test('读不懂的大写抛错', () => {
  assert.throws(() => parseUpper(''), (err) => err.code === 'BAD_UPPER_TEXT');
  assert.throws(() => parseUpper('壹佰'), (err) => err.code === 'BAD_UPPER_TEXT');
  assert.throws(() => parseUpper('壹佰元伍厘'), (err) => err.code === 'BAD_UPPER_TEXT');
  assert.throws(() => parseUpper('佰拾元'), (err) => err.code === 'BAD_UPPER_TEXT');
});

test('小写金额格式化', () => {
  assert.equal(formatYuan('1234.5'), '¥1,234.50');
  assert.equal(formatYuan(-1234.5), '-¥1,234.50');
  assert.equal(formatYuan('0.005'), '¥0.01');
  assert.equal(formatYuan(3, { symbol: '' }), '3.00');
});
