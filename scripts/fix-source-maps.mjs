#!/usr/bin/env node
// 构建之后修一遍 <distDir> 里的 source map（npm run build 的 postbuild 会调）：
//
// 1. 共享包 @rmb-words/shared 不发布，它的源文件路径、注释和全文都不能留在产物里。
//    把指向 packages/shared 的 sources 条目改成裸文件名（不再是任何真实路径），
//    并清掉对应的 sourcesContent；再按共享包源码里的注释片段兜底扫一遍。
// 2. 加 --lib-src 时（packages/rmb-words 自己），把 packages/rmb-words/src/*.js
//    改写成 ../src/*.js —— tarball 里 dist 的上一级就是随包发布的 src/，
//    这样 --enable-source-maps 的堆栈会落到 node_modules/rmb-words/src/ 的真实文件上。
//
// 脚本可以反复跑：已经改过的 map 再跑一遍不会有变化。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const args = process.argv.slice(2);
const distDir = path.resolve(args.find((arg) => !arg.startsWith('-')) ?? 'dist');
const libSrc = args.includes('--lib-src');

// 共享包源码的全文和注释行，用来识别（并清掉）混进产物里的共享包内容。
const sharedSrcDir = path.join(repoRoot, 'packages/shared/src');
const sharedTexts = fs
  .readdirSync(sharedSrcDir)
  .filter((name) => name.endsWith('.js'))
  .map((name) => fs.readFileSync(path.join(sharedSrcDir, name), 'utf8'));
const sharedSnippets = sharedTexts.flatMap((text) =>
  text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => (line.startsWith('//') || line.startsWith('*')) && line.length >= 8),
);

function isSharedSource(source) {
  const norm = source.replace(/\\/g, '/');
  return norm.includes('packages/shared/') || norm.includes('@rmb-words/shared');
}

function isSharedContent(content) {
  if (typeof content !== 'string' || content === '') {
    return false;
  }
  return (
    sharedTexts.some((text) => content === text || content.includes(text)) ||
    sharedSnippets.some((snippet) => content.includes(snippet))
  );
}

function* walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      yield* walk(full);
    } else if (entry.isFile() && entry.name.endsWith('.map')) {
      yield full;
    }
  }
}

function fixMap(mapPath) {
  const map = JSON.parse(fs.readFileSync(mapPath, 'utf8'));
  if (!Array.isArray(map.sources)) {
    return;
  }
  // sourceRoot 先并进 sources，统一成相对 map 文件本身的路径，之后不再保留 sourceRoot。
  const sourceRoot = typeof map.sourceRoot === 'string' ? map.sourceRoot : '';
  const sharedIndexes = new Set();
  map.sources = map.sources.map((source, index) => {
    if (typeof source !== 'string') {
      return source;
    }
    let norm = source.replace(/\\/g, '/');
    if (sourceRoot && !/^[a-z][a-z0-9+.-]*:/i.test(norm) && !norm.startsWith('/')) {
      norm = path.posix.normalize(path.posix.join(sourceRoot, norm));
    }
    if (isSharedSource(norm)) {
      sharedIndexes.add(index);
      return path.posix.basename(norm);
    }
    const own = /(?:^|\/)packages\/rmb-words\/src\/([^/]+)$/.exec(norm);
    if (libSrc && own) {
      return `../src/${own[1]}`;
    }
    return norm;
  });
  if (sourceRoot !== '') {
    delete map.sourceRoot;
  }
  if (Array.isArray(map.sourcesContent)) {
    map.sourcesContent = map.sourcesContent.map((content, index) =>
      sharedIndexes.has(index) || isSharedContent(content) ? null : content,
    );
  }
  fs.writeFileSync(mapPath, JSON.stringify(map));
}

// 兜底检查：构建产物（js/css/html 等）里不允许出现共享包的注释或全文，
// 一旦 library 构建的压缩被关掉之类的情况发生，让 build 直接失败。
function assertNoSharedLeak(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      assertNoSharedLeak(full);
    } else if (entry.isFile() && !entry.name.endsWith('.map')) {
      const content = fs.readFileSync(full, 'utf8');
      if (isSharedContent(content) || content.includes('packages/shared/') || content.includes('@rmb-words/shared')) {
        throw new Error(`${full} 里发现了共享包 @rmb-words/shared 的内容，请检查构建配置`);
      }
    }
  }
}

for (const mapPath of walk(distDir)) {
  fixMap(mapPath);
}
assertNoSharedLeak(distDir);
