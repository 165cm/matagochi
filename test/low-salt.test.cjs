const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const LowSalt = require("../low-salt.js");

// 🧂 減塩版（APP_MAP §83。2026-12-10 のユーザーの依頼：ボタンひとつで減塩レシピに）
function setupApp() {
  const t = new Date("2026-12-10T12:00:00+09:00").getTime();
  const D = class extends Date { constructor(...a) { if (a.length === 0) super(t); else super(...a); } static now() { return t; } };
  const ctx = vm.createContext({ console, URL, Date: D, document: { querySelector: () => null, querySelectorAll: () => [] }, window: {} });
  for (const f of ["dinner-persona.js", "taste.js", "taste-ui.js", "starter-recipes.js", "skills.js", "aisles.js", "lifestyle.js", "low-salt.js", "profile-talk.js", "talk-ui.js", "daily-ui.js", "playlist-import.js", "household.js", "skill-quiz.js", "cook-level.js", "weekly.js", "cook-type.js", "plan-moves.js", "plus.js", "cook-mode.js", "folders.js", "install.js", "push.js", "tickets.js", "account.js", "discover.js", "app.js"]) {
    let s = fs.readFileSync(path.join(__dirname, "..", f), "utf8");
    if (f === "app.js") s = s.slice(0, s.lastIndexOf('document.querySelectorAll(".tab")'));
    vm.runInContext(s, ctx);
  }
  const run = (s) => vm.runInContext(s, ctx);
  run("state=freshState();state.onboarded=true;saveState=()=>{};render=()=>{};showToast=()=>{}");
  return run;
}
const ginger = {
  id: "r-ginger", title: "豚の生姜焼き", mealType: "dinner", sourceServings: 2, videoUrl: "https://www.youtube.com/watch?v=abcDEF12345",
  ingredients: [{ name: "豚ロース", amount: "200g" }, { name: "しょうゆ", amount: "大さじ2" }, { name: "みりん", amount: "大さじ2" }, { name: "塩", amount: "少々" }, { name: "鶏ガラスープ", amount: "200ml" }, { name: "減塩しょうゆ", amount: "大さじ1" }],
  steps: ["豚肉を焼く", "しょうゆとみりんを絡める"],
};

test("low salt table: only salty seasonings with measurable amounts are cut, in amounts you can measure at home", () => {
  const v = LowSalt.fromTable(ginger);
  assert.deepEqual(v.changes.map((c) => [c.name, c.from, c.amount]), [["しょうゆ", "大さじ2", "大さじ1と1/3"]], "salt 少々, liquid soup and reduced-salt soy are left alone");
  assert.ok(v.tips.length >= 2 && v.tips.length <= 3);
  assert.equal(LowSalt.scaleAmount("小さじ1/4", 0.5), "小さじ1/8");
  assert.equal(LowSalt.scaleAmount("大さじ1", 0.7), "小さじ2");
  assert.equal(LowSalt.scaleAmount("1個", 0.6), "1/2個");
  assert.equal(LowSalt.scaleAmount("50ml", 0.7), "35ml");
  assert.equal(LowSalt.scaleAmount("大さじ1〜2", 0.7), null, "ranges are not touched");
  assert.equal(LowSalt.scaleAmount("小さじ1/8", 0.5), null, "never rounds up or down to the same amount");
});

test("low salt AI answer: kept only when it cuts a salty seasoning, stays measurable and is not cut too far", () => {
  const v = LowSalt.fromAi(ginger, { changes: [
    { no: 2, amount: "大さじ1と1/2", why: "タレなので" },
    { no: 3, amount: "大さじ1" }, // みりんは塩分がない
    { no: 6, amount: "小さじ1" }, // 減塩しょうゆは減らさない
    { no: 2, amount: "小さじ1" }, // 2回目
    { no: 1, amount: "100g" },
  ], tips: ["仕上げにしょうがを足す", "塩分2gに抑えます", "血圧に良い"] });
  assert.deepEqual(v.changes.map((c) => [c.i, c.amount, c.why]), [[1, "大さじ1と1/2", "タレなので"]]);
  assert.deepEqual(v.tips, ["仕上げにしょうがを足す"], "no grams of salt or health claims from the AI");
  assert.equal(LowSalt.fromAi(ginger, { changes: [{ no: 2, amount: "大さじ3" }] }).changes.length, 0, "never more than the original");
  assert.equal(LowSalt.fromAi(ginger, { changes: [{ no: 2, amount: "小さじ1" }] }).changes.length, 0, "not below 30% of the original");
});

test("low salt: the app's own salt calculation reads the new amounts and shows before → after", () => {
  const run = setupApp();
  for (const a of ["大さじ1と1/3", "小さじ1/8", "小さじ2", "1/2個", "35ml", "大さじ2/3"]) {
    const q = JSON.parse(run(`JSON.stringify(parseAmountQuantity(${JSON.stringify(a)}))`));
    assert.ok(q.val > 0 && !q.invalid && !q.ambiguous, `${a} is understood by the salt calculation`);
  }
  run(`state.recipes=[${JSON.stringify(ginger)}]`);
  const v = LowSalt.fromTable(ginger);
  const sum = JSON.parse(run(`JSON.stringify(lowSaltSummary(state.recipes[0], ${JSON.stringify(v)}))`));
  assert.ok(sum.pct > 0, "the salt goes down");
  assert.match(sum.text, /→/);
});

test("low salt screen: offer → on (amounts with the original beside them) → off → stale after the recipe changes", () => {
  const run = setupApp();
  run(`state.recipes=[${JSON.stringify(ginger)}];recipeDetailId='r-ginger'`);
  let html = run("renderRecipeDetail()");
  assert.match(html, /data-action="life-lowsalt-make"/);
  assert.match(html, /🧂 減塩版にする/);
  run(`state.lowSalt[portionKey(state.recipes[0])]={on:true,changes:${JSON.stringify(LowSalt.fromTable(ginger).changes)},tips:["🍋 酢を少し"],source:"table",updatedAt:"2026-12-10T03:00:00.000Z"}`);
  html = run("renderRecipeDetail()");
  assert.match(html, /aria-pressed="true"/);
  assert.match(html, /<li><span>しょうゆ<\/span><span>🧂大さじ2\/3（動画は大さじ1）<\/span>/, "the new amount and the video's amount side by side (1 serving of a 2-serving video)");
  assert.match(html, /🥄 しょうゆ <b>🧂大さじ2\/3（動画は大さじ1）<\/b>/, "the step shows it too (cooking mode uses the same list)");
  assert.match(html, /🍋 酢を少し/);
  assert.equal(run("state.recipes[0].ingredients[1].amount"), "大さじ2", "the recipe itself is never rewritten");
  run("handleLowSaltAction('life-lowsalt-toggle',{recipe:'r-ginger'})");
  html = run("renderRecipeDetail()");
  assert.doesNotMatch(html, /動画は大さじ1/);
  assert.match(html, /いまは元の分量です/);
  run("handleLowSaltAction('life-lowsalt-toggle',{recipe:'r-ginger'})");
  run("state.recipes[0].ingredients[1].amount='大さじ3'");
  html = run("renderRecipeDetail()");
  assert.doesNotMatch(html, /🧂大さじ/, "a variant made for other amounts is not applied");
  assert.match(html, /作り直せます/);
});

test("low salt: kept through saving and sync (newer change wins), broken entries dropped", () => {
  const run = setupApp();
  const entry = (on, at) => ({ on, changes: [{ i: 1, name: "しょうゆ", from: "大さじ2", amount: "大さじ1と1/3" }], tips: ["a"], source: "ai", updatedAt: at });
  const merged = JSON.parse(run(`JSON.stringify(normalizeLowSaltMap(mergeSyncPayloads({...buildSyncPayload(), lowSalt:{"v:abcDEF12345":${JSON.stringify(entry(true, "2026-12-10T01:00:00.000Z"))}}}, {...buildSyncPayload(), lowSalt:{"v:abcDEF12345":${JSON.stringify(entry(false, "2026-12-10T02:00:00.000Z"))}}}).lowSalt))`));
  assert.equal(merged["v:abcDEF12345"].on, false);
  const clean = JSON.parse(run(`JSON.stringify(normalizeLowSaltMap({ok:${JSON.stringify(entry(true, ""))}, bad:{on:true,changes:[{i:"x"}]}, worse:"x"}))`));
  assert.deepEqual(Object.keys(clean), ["ok"]);
});

test("low salt: the per-serving salt follows the 'amount to eat' setting like the ingredient list (Codex review #283)", () => {
  const run = setupApp();
  const plain = { ...ginger, ingredients: ginger.ingredients.filter((x) => !["塩", "鶏ガラスープ"].includes(x.name)) };
  run(`state.recipes=[${JSON.stringify(plain)}]`);
  const v = JSON.stringify(LowSalt.fromTable(plain));
  const one = JSON.parse(run(`JSON.stringify(lowSaltSummary(state.recipes[0], ${v}))`));
  run("state.portionByRecipe[portionKey(state.recipes[0])]=0.5");
  const half = JSON.parse(run(`JSON.stringify(lowSaltSummary(state.recipes[0], ${v}))`));
  const nums = (t) => t.match(/[\d.]+(?=g)/g).map(Number);
  assert.ok(one.whole && half.whole);
  assert.deepEqual(nums(half.text), nums(one.text).map((x) => Math.round(x * 5) / 10));
  assert.equal(half.pct, one.pct);
});

test("low salt: shown per person even when some salt is '少々' (2026-12-10 user); whole recipe only when servings are unknown", () => {
  const run = setupApp();
  run(`state.recipes=[${JSON.stringify(ginger)}]`);
  const v = JSON.stringify(LowSalt.fromTable(ginger));
  const sum = JSON.parse(run(`JSON.stringify(lowSaltSummary(state.recipes[0], ${v}))`));
  assert.match(sum.text, /^1人分の塩分 約[\d.]+g → 約[\d.]+g（分量の分かる調味料だけ）$/);
  assert.ok(sum.partial);
  run("state.recipes[0].sourceServings=null");
  const unknown = JSON.parse(run(`JSON.stringify(lowSaltSummary(state.recipes[0], ${v}))`));
  assert.match(unknown.text, /何人分か分からないので、レシピ全体で/);
});
