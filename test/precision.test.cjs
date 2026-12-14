// 人数を変えた時、少ない量（塩2g・水3ml）が 5 にふくらまない。「1個（2cm角）」「1パック（6個入り）」の注記は変わらない。
const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm"), fs = require("node:fs"), path = require("node:path");

function app() {
  const ctx = vm.createContext({ console, URL, Date, document: { querySelector: () => null, querySelectorAll: () => [] } });
  for (const f of ["dinner-persona.js", "taste.js", "taste-ui.js", "starter-recipes.js", "skills.js", "aisles.js", "lifestyle.js", "low-salt.js", "profile-talk.js", "talk-ui.js", "daily-ui.js", "playlist-import.js", "household.js", "skill-quiz.js", "cook-level.js", "weekly.js", "table-review.js", "cook-type.js", "plan-moves.js", "plus.js", "cook-mode.js", "folders.js", "install.js", "push.js", "tickets.js", "account.js", "discover.js"]) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, "..", f), "utf8"), ctx);
  }
  const src = fs.readFileSync(path.join(__dirname, "../app.js"), "utf8");
  vm.runInContext(src.slice(0, src.lastIndexOf('document.querySelectorAll(".tab")')), ctx);
  const run = (code) => vm.runInContext(code, ctx);
  run("state=freshState();state.onboarded=true;saveState=()=>{};render=()=>{};showToast=()=>{};");
  return run;
}
const R = {
  id: "pr1", title: "麻婆豆腐", sourceServings: 2, steps: ["炒める"],
  ingredients: [
    { name: "塩", amount: "2g" },
    { name: "砂糖", amount: "1g" },
    { name: "水", amount: "3ml" },
    { name: "しょうが", amount: "1個（2cm角）" },
    { name: "豆腐", amount: "1パック（6個入り）" },
    { name: "豚ひき肉", amount: "200g" },
    { name: "醤油", amount: "大さじ1と1/2" },
    { name: "長ねぎ", amount: "1/2本" },
  ],
};
const expected1 = ["1g", "0.5g", "1.5ml", "1/2個（2cm角）", "1/2パック（6個入り）", "100g", "大さじ3/4", "1/4本"];

test("recipe: 2→1 person keeps small grams/ml precise and leaves the notes in brackets alone", () => {
  const run = app();
  run(`globalThis.r = ${JSON.stringify(R)}; state.portion = 1`);
  const got = R.ingredients.map((_, i) => run(`scaleIngredient(r, r.ingredients[${i}], 1)`));
  assert.deepEqual(got, expected1);
  assert.equal(run(`scaleAmountForServings('0.2g', 1, 2, '塩')`), '0.1g');
  assert.equal(run(`scaleAmountForServings('1g', 1, 4, '塩')`), '0.25g');
});

test("shopping: 2→1 person gives the same amounts as the recipe", () => {
  const run = app();
  run(`globalThis.r = ${JSON.stringify(R)}; state.portion = 1`);
  const got = R.ingredients.map((x) => run(`shoppingScale(${JSON.stringify(x.amount)}, 1, 2, r, ${JSON.stringify(x.name)})`));
  assert.deepEqual(got, expected1);
  const list = run(`Lifestyle.shopping({ slots: { a: { date: "2026-12-14", status: "confirmed", servings: 1, recipe: r } }, start: "2026-12-14", end: "2026-12-14", scale: shoppingScale, combine: combineAmounts, pantry: [], marks: {}, manual: {}, prefs: {}, extras: [] })`);
  const text = JSON.stringify(list);
  assert.match(text, /2cm角/);
  assert.match(text, /6個入り/);
  assert.doesNotMatch(text, /1cm角|3個入り|"5g"|"5ml"/);
});

test("more people: notes stay, big amounts keep their kitchen rounding and fractions", () => {
  const run = app();
  const s = (a, n, src, name = "") => run(`scaleAmountForServings(${JSON.stringify(a)}, ${n}, ${src}, ${JSON.stringify(name)})`);
  assert.equal(s("1個（2cm角）", 4, 2), "2個（2cm角）");
  assert.equal(s("1パック(6個入り)", 3, 2), "1と1/2パック(6個入り)");
  assert.equal(s("2g", 3, 2), "3g");
  assert.equal(s("15g", 1, 2), "7.5g");
  assert.equal(s("30g", 1, 2), "15g");
  assert.equal(s("70g", 1, 3), "25g");
  assert.equal(s("300g", 1, 2), "150g");
  assert.equal(s("120g", 3, 2), "180g");
  assert.equal(s("250ml", 3, 2), "380ml");
  assert.equal(s("大さじ1", 3, 2), "大さじ1と1/2");
  assert.equal(s("1/4個", 1, 2), "1/8個");
  assert.equal(s("少々（約0.5g）", 1, 2), "少々（約0.5g）");
});
