import { toUpper, parseUpper, formatYuan, AmountError } from 'rmb-words';
import { normalizeInput, MAX_FEN, fenToDecimalString } from '@rmb-words/shared';

const $ = (id) => document.getElementById(id);

// 输入框下方的提示：显示规整后的写法，让人知道全角、逗号被怎么理解了。
function describeInput(raw) {
  if (!raw.trim()) {
    return `最多可写到 ${fenToDecimalString(MAX_FEN)} 元`;
  }
  try {
    return `按 ${normalizeInput(raw)} 计算`;
  } catch {
    return '';
  }
}

function showError(target, error) {
  target.textContent = error instanceof AmountError ? error.message : '出错了';
  target.classList.add('error');
}

function renderUpper() {
  const raw = $('amount').value;
  const rounding = $('rounding').value;
  $('hint').textContent = describeInput(raw);
  for (const id of ['upper', 'formatted']) {
    $(id).classList.remove('error');
  }
  if (!raw.trim()) {
    $('upper').textContent = '';
    $('formatted').textContent = '';
    return;
  }
  try {
    $('upper').textContent = toUpper(raw, { prefix: '人民币', rounding });
    $('formatted').textContent = formatYuan(raw, { rounding });
  } catch (error) {
    showError($('upper'), error);
    $('formatted').textContent = '';
  }
}

function renderDecimal() {
  const text = $('upper-text').value;
  $('decimal').classList.remove('error');
  if (!text.trim()) {
    $('decimal').textContent = '';
    return;
  }
  try {
    $('decimal').textContent = formatYuan(parseUpper(text));
  } catch (error) {
    showError($('decimal'), error);
  }
}

$('amount').addEventListener('input', renderUpper);
$('rounding').addEventListener('change', renderUpper);
$('upper-text').addEventListener('input', renderDecimal);
for (const form of document.forms) {
  form.addEventListener('submit', (event) => event.preventDefault());
}
renderUpper();
