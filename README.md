# rmb-words

金额中文大写的小工具，一个仓库里放三样东西（npm workspaces）：

| 目录 | 包名 | 说明 |
| --- | --- | --- |
| `packages/rmb-words` | `rmb-words` | 发布到 npm 的公开包，用 [Parcel](https://parceljs.org/) 的库目标构建出 ES 模块和 CommonJS 两份 |
| `packages/shared` | `@rmb-words/shared` | 内部包（`private`），金额解析、舍入和大写字表，`rmb-words` 和演示站都用它，不单独发布 |
| `site` | `rmb-words-site` | 在线演示页，同样用 Parcel 构建 |

## 命令（在仓库根目录跑）

| 命令 | 用途 |
| --- | --- |
| `npm install` | 安装依赖并链接各 workspace |
| `npm run build` | 构建全部：`packages/rmb-words/dist/` 和 `site/dist/` |
| `npm run dev` | 演示页的本地开发服务器（默认 http://localhost:1234） |
| `npm test` | 单元测试（`node --test`） |
| `npm pack -w rmb-words` | 打出要发布的 tarball，发布前可以先看看里面有什么 |

## 发布

1. `npm run build`
2. `npm publish -w rmb-words`（发布的内容和 `npm pack -w rmb-words` 打出来的一样）
3. 把 `site/dist/` 整个目录同步到 GitHub Pages。

使用方在自己的项目里 `npm install rmb-words` 就能用，`import` 和 `require` 都支持，用法见 `packages/rmb-words/README.md`。
