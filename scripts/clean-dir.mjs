#!/usr/bin/env node
// 构建前清空输出目录（parcel build 自己不清理 dist，dev 服务器写进来的
// 开发版产物、旧的内容哈希文件都会留在里面）。用法：node clean-dir.mjs <dir>
import fs from 'node:fs';
import path from 'node:path';

const dir = path.resolve(process.argv[2] ?? 'dist');
fs.rmSync(dir, { recursive: true, force: true });
