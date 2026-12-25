const test = require("node:test");
const assert = require("node:assert/strict");
const {spawnSync} = require("node:child_process");
const path = require("node:path");
const script = path.join(__dirname, "../scripts/promo.mjs");
function run(...args) {
  return spawnSync(process.execPath, [script, ...args], {encoding:"utf8", env:{}});
}
test("紹介動画は横、ショートは縦。企画確認はキー不要", () => {
  assert.match(run("plan","01-table").stdout, /16:9/);
  assert.match(run("plan","02-open").stdout, /9:16/);
});
test("実画面は自動生成せず、キーなしでは送信しない", () => {
  assert.match(run("plan","03-demo").stderr, /実画面録画/);
  assert.match(run("generate","02-open","unused.mp4").stderr, /未設定/);
});
