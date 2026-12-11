// 发布流程的回归测试（对应 README 里的 npm run build / npm pack -w rmb-words）：
//  - 不管 dist 在不在、构建跑过几遍，npm pack -w rmb-words 打出的 tarball 都要能
//    在断网的干净目录里装上，import/require 行为与仓库 src 一致，抛包里的 AmountError；
//  - tarball 和 site/dist 里不能出现共享包 @rmb-words/shared 源文件的路径、注释或全文；
//  - --enable-source-maps 下，包自身代码的栈帧要落到 node_modules/rmb-words/src/ 的
//    真实文件和行号上，共享包的帧不能冒充 src 下的文件。
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';

function run(cmd, args, options = {}) {
  return execFileSync(cmd, args, { cwd: repoRoot, encoding: 'utf8', ...options });
}

function* walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      yield* walk(full);
    } else if (entry.isFile()) {
      yield full;
    }
  }
}

// 共享包源码里的全文与注释行：产物里一概不能出现。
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

function assertNoSharedContent(content, label) {
  assert.ok(!content.includes('packages/shared'), `${label} 带出了共享包源文件路径`);
  for (const text of sharedTexts) {
    assert.ok(!content.includes(text), `${label} 带出了共享包源文件全文`);
  }
  for (const snippet of sharedSnippets) {
    assert.ok(!content.includes(snippet), `${label} 带出了共享包注释：${snippet}`);
  }
}

// 仓库 src 里抛出错误的行号，栈帧必须对上这些行。
function lineOf(file, marker) {
  const lines = fs.readFileSync(path.join(repoRoot, 'packages/rmb-words/src', file), 'utf8').split('\n');
  const index = lines.findIndex((line) => line.includes(marker));
  assert.ok(index >= 0, `src/${file} 里找不到 ${marker}`);
  return index + 1;
}
const UPPER_THROW_LINE = lineOf('upper.js', 'const fen = toFen(amount');
const PARSE_THROW_LINE = lineOf('parse.js', 'badText(text, \'缺少“元”\')');

test('npm pack -w rmb-words 打出的 tarball 离网可装、行为与 src 一致、映射指到 src', { timeout: 300000 }, (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rmb-words-pack-'));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));

  // 连着构建几遍（演练 Parcel 缓存与幂等的 map 修正），再删掉 dist 模拟刚克隆的状态。
  run(npmCmd, ['run', 'build', '-w', 'rmb-words']);
  run(npmCmd, ['run', 'build', '-w', 'rmb-words']);
  fs.rmSync(path.join(repoRoot, 'packages/rmb-words/dist'), { recursive: true, force: true });

  const packOut = run(npmCmd, ['pack', '-w', 'rmb-words', '--pack-destination', tmp]);
  const tarball = path.join(tmp, packOut.trim().split('\n').at(-1).trim());
  assert.ok(fs.existsSync(tarball), `tarball 不存在：${tarball}`);

  const pkgDir = path.join(tmp, 'pkg');
  fs.mkdirSync(pkgDir);
  execFileSync('tar', ['-xzf', tarball, '-C', pkgDir]);
  const files = [...walk(pkgDir)].map((file) => path.relative(pkgDir, file)).sort();

  // 包里要有 dist 两份构建和随包的 src（栈帧要落到这些文件上）。
  for (const expected of [
    'package/dist/index.mjs',
    'package/dist/index.mjs.map',
    'package/dist/index.cjs',
    'package/dist/index.cjs.map',
    'package/src/index.js',
    'package/src/upper.js',
    'package/src/parse.js',
    'package/src/format.js',
  ]) {
    assert.ok(files.includes(expected), `tarball 缺少 ${expected}，实际：${files.join(', ')}`);
  }

  // 共享包只是构建期依赖，不能出现在发布依赖里（否则干净目录里安装会 404）。
  const pkg = JSON.parse(fs.readFileSync(path.join(pkgDir, 'package/package.json'), 'utf8'));
  assert.ok(!pkg.dependencies || !('@rmb-words/shared' in pkg.dependencies), 'dependencies 里还有 @rmb-words/shared');

  // tarball 任何文件里都找不到共享包源文件的路径、注释或全文；
  // dist 的代码文件里连共享包的名字都不该出现（已经打包进去了，不该再有外部引用；
  // map 的 sourcesContent 里是 rmb-words 自己的源码，含有 import 说明符是正常的）。
  for (const file of files) {
    const content = fs.readFileSync(path.join(pkgDir, file), 'utf8');
    assertNoSharedContent(content, `tarball:${file}`);
    if (file.startsWith('package/dist/') && !file.endsWith('.map')) {
      assert.ok(!content.includes('@rmb-words/shared'), `tarball:${file} 还引用着共享包`);
    }
  }

  // source map：自己的源码指到随包的 ../src/，共享包条目不带路径、不带全文。
  for (const mapFile of ['package/dist/index.mjs.map', 'package/dist/index.cjs.map']) {
    const map = JSON.parse(fs.readFileSync(path.join(pkgDir, mapFile), 'utf8'));
    for (const own of ['../src/index.js', '../src/upper.js', '../src/parse.js', '../src/format.js']) {
      assert.ok(map.sources.includes(own), `${mapFile} 的 sources 缺少 ${own}`);
    }
    for (const source of map.sources) {
      assert.ok(!source.includes('shared') && !source.startsWith('packages/'), `${mapFile} 的 sources 有问题：${source}`);
    }
    for (const content of map.sourcesContent ?? []) {
      if (content !== null) {
        assertNoSharedContent(content, `${mapFile} sourcesContent`);
      }
    }
    assert.ok(map.sourcesContent.filter((content) => content === null).length >= 4, `${mapFile} 里共享包的 sourcesContent 没清干净`);
  }

  // 断网（registry 指向死端口）的干净目录里安装。
  const appDir = path.join(tmp, 'app');
  fs.mkdirSync(appDir);
  fs.writeFileSync(path.join(appDir, 'package.json'), JSON.stringify({ name: 'smoke', private: true, version: '0.0.0' }));
  run(npmCmd, ['install', tarball, '--registry=http://127.0.0.1:9/', '--no-audit', '--no-fund'], { cwd: appDir });
  assert.ok(fs.existsSync(path.join(appDir, 'node_modules/rmb-words/src/upper.js')), '装上的包里没有 src/');
  assert.ok(!fs.existsSync(path.join(appDir, 'node_modules/@rmb-words')), '不该装上共享包');

  const env = {
    ...process.env,
    REPO_ROOT: repoRoot,
    EXPECT_UPPER_LINE: String(UPPER_THROW_LINE),
    EXPECT_PARSE_LINE: String(PARSE_THROW_LINE),
  };
  fs.writeFileSync(path.join(appDir, 'check.mjs'), CHECK_MJS);
  fs.writeFileSync(path.join(appDir, 'check.cjs'), CHECK_CJS);
  execFileSync(process.execPath, ['--enable-source-maps', 'check.mjs'], { cwd: appDir, env, stdio: 'pipe' });
  execFileSync(process.execPath, ['--enable-source-maps', 'check.cjs'], { cwd: appDir, env, stdio: 'pipe' });
});

test('site/dist 不带出共享包，演示页的映射照旧', { timeout: 300000 }, () => {
  const siteDist = path.join(repoRoot, 'site/dist');
  // 模拟跑过 npm run dev 之后 dist 里残留的开发版产物（dev 服务器会写 dist，
  // 里面带着共享包路径和全文）：构建必须清掉它们。
  fs.mkdirSync(siteDist, { recursive: true });
  const leftover = path.join(siteDist, 'site.devleftover.js');
  fs.writeFileSync(leftover, `// packages/shared/src/decimal.js\n${sharedTexts[0]}`);
  const leftoverMap = path.join(siteDist, 'site.devleftover.js.map');
  fs.writeFileSync(leftoverMap, JSON.stringify({ version: 3, sources: ['packages/shared/src/decimal.js'], sourcesContent: [sharedTexts[0]], mappings: '' }));

  run(npmCmd, ['run', 'build', '-w', 'site']);
  assert.ok(!fs.existsSync(leftover), '构建后 dev 残留还在');
  assert.ok(!fs.existsSync(leftoverMap), '构建后 dev 残留的 map 还在');

  const files = [...walk(siteDist)];
  assert.ok(files.some((file) => file.endsWith('.html')), 'site/dist 里没有 html');
  const maps = files.filter((file) => file.endsWith('.map'));
  assert.ok(maps.length > 0, 'site/dist 里没有 source map');
  for (const file of files) {
    assertNoSharedContent(fs.readFileSync(file, 'utf8'), `site/dist:${path.basename(file)}`);
  }
  const jsMap = JSON.parse(fs.readFileSync(maps.find((file) => file.endsWith('.js.map')), 'utf8'));
  for (const source of jsMap.sources) {
    assert.ok(!source.includes('shared'), `site 的 map 还带共享包路径：${source}`);
  }
  // rmb-words 自己的源映射保留，演示页调试不受影响。
  assert.ok(jsMap.sources.some((source) => source.includes('packages/rmb-words/src/upper.js')), 'site 的 map 丢了 rmb-words 的映射');
});

const CHECK_MJS = String.raw`
import assert from 'node:assert/strict';
import { toUpper, parseUpper, formatYuan, AmountError, ERROR_CODES } from 'rmb-words';
const src = await import(process.env.REPO_ROOT + '/packages/rmb-words/src/index.js');

const inputs = ['0', '1004', '100010', '1000000000000', '100000001', '100.05', '0.5', '0.05', '12.30', '-3.21', '¥１，２３４．５', '2.345', 1e21 / 1e6, '9999999999999999.99'];
for (const input of inputs) {
  assert.equal(toUpper(input), src.toUpper(input), 'toUpper(' + input + ')');
  assert.equal(formatYuan(input), src.formatYuan(input), 'formatYuan(' + input + ')');
}
for (const text of ['壹佰元零伍分', '人民币壹万亿元整', '拾元', '伍角', '负叁圆贰角壹分', '两佰〇伍元整']) {
  assert.equal(parseUpper(text), src.parseUpper(text), 'parseUpper(' + text + ')');
}
assert.equal(ERROR_CODES.NOT_A_NUMBER, 'NOT_A_NUMBER');

let err;
try { toUpper('12a'); } catch (caught) { err = caught; }
assert.ok(err instanceof AmountError, '抛的不是包里导出的 AmountError');
assert.equal(err.name, 'AmountError');
assert.equal(err.code, 'NOT_A_NUMBER');
assert.match(err.stack, new RegExp('rmb-words/src/upper\\.js:' + process.env.EXPECT_UPPER_LINE + ':\\d+'), err.stack);
assert.ok(!err.stack.includes('packages/shared'), err.stack);
assert.ok(!err.stack.includes('@rmb-words'), err.stack);

try { parseUpper('壹佰'); } catch (caught) { err = caught; }
assert.ok(err instanceof AmountError, '抛的不是包里导出的 AmountError');
assert.match(err.stack, new RegExp('rmb-words/src/parse\\.js:' + process.env.EXPECT_PARSE_LINE + ':\\d+'), err.stack);
assert.ok(!err.stack.includes('packages/shared'), err.stack);
console.log('esm ok');
`;

const CHECK_CJS = String.raw`
const assert = require('node:assert/strict');
const { toUpper, parseUpper, formatYuan, AmountError } = require('rmb-words');

assert.equal(toUpper('100.05'), '壹佰元零伍分');
assert.equal(toUpper('-3.21', { prefix: '人民币' }), '人民币负叁元贰角壹分');
assert.equal(parseUpper('壹佰元零伍分'), '100.05');
assert.equal(formatYuan('1234.5'), '¥1,234.50');

let err;
try { toUpper('12a'); } catch (caught) { err = caught; }
assert.ok(err instanceof AmountError, '抛的不是包里导出的 AmountError');
assert.equal(err.code, 'NOT_A_NUMBER');
assert.match(err.stack, new RegExp('rmb-words/src/upper\\.js:' + process.env.EXPECT_UPPER_LINE + ':\\d+'), err.stack);
assert.ok(!err.stack.includes('packages/shared'), err.stack);
assert.ok(!err.stack.includes('@rmb-words'), err.stack);
console.log('cjs ok');
`;
