import test from 'node:test';
import assert from 'node:assert/strict';
import { toFen, splitFen, fenToDecimalString, normalizeInput } from '../src/index.js';

test('规整输入', () => {
  assert.equal(normalizeInput(' ¥1,234.50 '), '1234.50');
  assert.equal(normalizeInput('１２．３'), '12.3');
  assert.equal(normalizeInput(1.5e21), '1500000000000000000000');
  assert.equal(normalizeInput(12n), '12');
});

test('换算成分并舍入', () => {
  assert.equal(toFen('12.345'), 1235n);
  assert.equal(toFen('12.345', { rounding: 'half-even' }), 1234n);
  assert.equal(toFen('12.3451', { rounding: 'half-even' }), 1235n);
  assert.equal(toFen('12.355', { rounding: 'half-even' }), 1236n);
  assert.equal(toFen('-0.001'), 0n);
  assert.equal(toFen('.5'), 50n);
});

test('拆成元角分', () => {
  assert.deepEqual(splitFen(-1234n), { negative: true, yuan: 12n, jiao: 3, fen: 4 });
  assert.equal(fenToDecimalString(5n), '0.05');
});
