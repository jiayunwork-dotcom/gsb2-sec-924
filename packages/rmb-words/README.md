# rmb-words

把金额写成中文大写，也能把大写读回数字。

```js
import { toUpper, parseUpper, formatYuan } from 'rmb-words';
// CommonJS：const { toUpper } = require('rmb-words');

toUpper('1,004.05', { prefix: '人民币' }); // '人民币壹仟零肆元零伍分'
parseUpper('壹佰元零伍分');                  // '100.05'
formatYuan(-1234.5);                       // '-¥1,234.50'
```

- 输入可以是数字、BigInt 或字符串（可带 `¥`、千分位逗号、全角数字）。
- `rounding`：`'half-up'`（默认，四舍五入到分）、`'half-even'`（银行家舍入）、`'reject'`（多于两位小数直接报错）。
- 出错时抛 `AmountError`，`code` 取 `ERROR_CODES` 里的值。

## 调试

包里同时有 ES 模块（`dist/index.mjs`）和 CommonJS（`dist/index.cjs`）两份构建，都带 source map。
在 Node 里加 `--enable-source-maps` 运行时，报错堆栈会指到本包 `src/` 下的源文件和行号。
