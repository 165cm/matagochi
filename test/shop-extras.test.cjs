const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

// 🛒 もう一品（2026-12-13 のユーザーの依頼。APP_MAP §84）：決めた献立のほかに作りたい品を、日を決めずに買い物に足す（最大3品）。
function fixedDate(iso) {
  const t = Date.parse(iso);
  return class extends Date { constructor(...a) { if (a.length) super(...a); else super(t); } static now() { return t; } };
}
function app(now = "2026-10-01T03:00:00Z") {
  const ctx = vm.createContext({ console, URL, Date: fixedDate(now), document: { querySelector: () => null, querySelectorAll: () => [] } });
  for (const f of ["dinner-persona.js", "taste.js", "taste-ui.js", "starter-recipes.js", "skills.js", "aisles.js", "lifestyle.js", "low-salt.js", "profile-talk.js", "talk-ui.js", "daily-ui.js", "playlist-import.js", "household.js", "skill-quiz.js", "cook-level.js", "weekly.js", "table-review.js", "cook-type.js", "plan-moves.js", "plus.js", "cook-mode.js", "folders.js", "install.js", "push.js", "tickets.js", "account.js", "discover.js", "app.js"]) {
    let s = fs.readFileSync(path.join(__dirname, "..", f), "utf8");
    if (f === "app.js") s = s.slice(0, s.lastIndexOf('document.querySelectorAll(".tab")'));
    vm.runInContext(s, ctx);
  }
  const run = (s) => vm.runInContext(s, ctx);
  run("state=freshState();state.onboarded=true;state.planLength=3;saveState=()=>{};render=()=>{};showToast=(m)=>{globalThis.lastToast=m};");
  return run;
}
const J = (run, code) => JSON.parse(run(`JSON.stringify(${code})`));
const dish = (id, date, ingredients) => `state.mealSlots[${JSON.stringify(date)}] = { date: ${JSON.stringify(date)}, status: "confirmed", servings: 2, updatedAt: nowIso(), recipe: { id: ${JSON.stringify(id)}, title: ${JSON.stringify(id)}, mealType: "dinner", sourceServings: 2, ingredients: ${JSON.stringify(ingredients)}, steps: ["作る"] } };`;
const own = (id, title, ingredients) => `state.recipes.push({ id: ${JSON.stringify(id)}, title: ${JSON.stringify(title)}, mealType: "side", source: "手入力", sourceServings: 2, ingredients: ${JSON.stringify(ingredients)}, steps: ["作る"], tags: [], planning: {} });`;
const setup = (run) => run([
  dish("肉じゃが", "2026-10-02", [{ name: "じゃがいも", amount: "2個" }, { name: "牛こま", amount: "200g" }]),
  own("r-potato", "ポテトサラダ", [{ name: "じゃがいも", amount: "3個" }, { name: "きゅうり", amount: "1本" }, { name: "マヨネーズ", amount: "大さじ3" }]),
  own("r-cookie", "クッキー", [{ name: "板チョコ", amount: "2枚" }]),
  own("r-egg", "煮卵", [{ name: "卵", amount: "4個" }]),
  own("r-jelly", "ゼリー", [{ name: "ゼラチン", amount: "5g" }]),
].join("\n"));
const addFromDetail = (run, id) => run(`recipeDetailId = ${JSON.stringify(id)}; state.view = "recipe"; handleDailyAction("life-extra-add", { recipe: ${JSON.stringify(id)} })`);
const names = (run, status = "buy") => J(run, `dailyShopping().filter((i) => i.status === ${JSON.stringify(status)}).map((i) => i.name)`);

test("§84: a dish added as 'もう一品' puts its ingredients on this trip's list (merged with the plan), with no day", () => {
  const run = app();
  setup(run);
  assert.deepEqual(names(run).sort(), ["じゃがいも", "牛こま"].sort());
  // 買い物タブの「＋ もう一品」→ レシピタブで選ぶ → 「🛒 買い物に足す」
  run(`state.view = "shopping"; handleDailyAction("life-extra-pick", {})`);
  assert.equal(run("state.view"), "collection");
  assert.equal(run("extraPick"), true);
  run(`recipeDetailId = "r-potato"; state.view = "recipe";`);
  assert.match(run("renderRecipeDetail()"), /data-action="life-extra-add"[^>]*>🛒 買い物に足す（もう一品）/);
  addFromDetail(run, "r-potato");
  assert.equal(run("state.view"), "shopping", "goes back to the list");
  assert.equal(run("extraPick"), false);
  const items = J(run, "dailyShopping().filter((i) => i.status === 'buy').map((i) => ({ name: i.name, amount: i.amount, uses: i.uses }))");
  const potato = items.find((i) => i.name === "じゃがいも");
  assert.equal(run("dailyProfile().servings"), 1);
  assert.equal(potato.amount, "3.5個", "2個（肉じゃが・決めた枠の人数のまま）＋3個×1/2（もう一品は家庭の人数1人分に換算）");
  assert.deepEqual(potato.uses, ["肉じゃが", "ポテトサラダ（もう一品）"]);
  assert.ok(items.some((i) => i.name === "きゅうり"));
  const html = run("renderDailyShopping()");
  assert.match(html, /＋ もう一品/);
  assert.match(html, /ポテトサラダ/);
  assert.match(html, /use-day-badge is-extra/);
  assert.match(html, /＋ もう一品、買い物に足す <small>あと2品/);
  // 献立は変わらない（日を決めない）
  assert.equal(J(run, "Object.keys(state.mealSlots)").length, 1);
});

test("§84: at most 3 per trip, and the same dish is not added twice", () => {
  const run = app();
  setup(run);
  addFromDetail(run, "r-potato");
  addFromDetail(run, "r-potato");
  assert.match(run("globalThis.lastToast"), /もう買い物に入っています/);
  addFromDetail(run, "r-cookie");
  addFromDetail(run, "r-egg");
  assert.equal(run("unboughtExtras().length"), 3);
  addFromDetail(run, "r-jelly");
  assert.equal(run("unboughtExtras().length"), 3);
  assert.match(run("globalThis.lastToast"), /3品まで/);
  assert.doesNotMatch(run("renderDailyShopping()"), /data-action="life-extra-pick"/, "no add button when full");
  // レシピの画面の「いつ？」にも、空きがある時だけ「日は決めない」
  run(`recipeDetailId = "r-jelly"; state.view = "recipe"; placeRecipeId = "r-jelly";`);
  assert.doesNotMatch(run("renderRecipeDetail()"), /place-extra/);
});

test("§84: the 'いつ？' sheet on a recipe offers '日は決めない' to add it to the next shopping", () => {
  const run = app();
  setup(run);
  run(`recipeDetailId = "r-cookie"; state.view = "recipe"; placeRecipeId = "r-cookie";`);
  const html = run("renderRecipeDetail()");
  assert.match(html, /class="place-day place-extra" data-action="life-extra-add" data-recipe="r-cookie"/);
  assert.match(html, /🛒 日は決めない/);
  addFromDetail(run, "r-cookie");
  assert.ok(names(run).includes("板チョコ"));
  run(`recipeDetailId = "r-cookie"; state.view = "recipe"; placeRecipeId = "r-cookie";`);
  assert.match(run("renderRecipeDetail()"), /「もう一品」として買い物に入っています/);
});

test("§84: removing it takes its ingredients off; finishing the shopping marks it bought and keeps it until '作った'", () => {
  const run = app();
  setup(run);
  addFromDetail(run, "r-cookie");
  addFromDetail(run, "r-potato");
  const cookie = run(`unboughtExtras().find((x) => x.recipe.id === "r-cookie").id`);
  run(`handleDailyAction("life-extra-remove", { id: ${JSON.stringify(cookie)} })`);
  assert.equal(names(run).includes("板チョコ"), false);
  assert.equal(run("unboughtExtras().length"), 1);
  // 全部買って、買い物を終える
  run(`dailyShopping().filter((i) => i.status === "buy").forEach((i) => { state.shoppingMarks[i.id] = { status: "purchased", signature: i.signature, updatedAt: nowIso() }; }); state.round = { deadline: "2026-10-09T18:00", status: "open", updatedAt: nowIso() };`);
  run(`handleDailyAction("life-round-done", {})`);
  const x = J(run, "activeExtras()[0]");
  assert.ok(x.boughtAt, "bought on this trip");
  assert.equal(run("unboughtExtras().length"), 0);
  assert.equal(names(run).includes("きゅうり"), false, "not on the next list");
  const html = run("renderDailyShopping()");
  assert.match(html, /買ってある/);
  assert.match(html, /data-action="life-extra-cooked"/);
  run(`handleDailyAction("life-extra-cooked", { id: ${JSON.stringify(x.id)} })`);
  assert.equal(run("activeExtras().length"), 0);
});

test("§84: with a rhythm, finishing a block marks it bought and '買い物前に戻す' puts it back on the list", () => {
  const run = app();
  run(`state.rhythm = normalizeRhythm({ preset: "3day" }); startRhythm(new Date("2026-10-01T12:00:00+09:00"), { tonight: true });`);
  const blocks = J(run, "shopBlocks()");
  const d = blocks.current.dates[0];
  run(dish("肉じゃが", d, [{ name: "じゃがいも", amount: "2個" }]));
  run(own("r-cookie", "クッキー", [{ name: "板チョコ", amount: "2枚" }]));
  addFromDetail(run, "r-cookie");
  assert.ok(names(run).includes("板チョコ"));
  run(`handleDailyAction("life-block-shopped", { key: ${JSON.stringify(blocks.current.key)} })`);
  const doneAt = run(`state.shopDone[${JSON.stringify(blocks.current.key)}]`);
  assert.equal(J(run, "activeExtras()[0].boughtAt"), doneAt);
  run(`handleDailyAction("life-shop-page", { page: ${JSON.stringify(blocks.current.key)} })`);
  const html = run("renderDailyShopping()");
  assert.match(html, /購入済みリスト[\s\S]*板チョコ/, "shown in the bought list of that trip");
  run(`handleDailyAction("life-block-unshop", { key: ${JSON.stringify(blocks.current.key)} })`);
  assert.equal(J(run, "activeExtras()[0].boughtAt || ''"), "");
  assert.ok(names(run).concat(names(run, "purchased")).includes("板チョコ"));
});

test("§84: synced between family devices (newest wins), survives a reload, and a viewer cannot add", () => {
  const run = app();
  setup(run);
  addFromDetail(run, "r-potato");
  const id = run("unboughtExtras()[0].id");
  run(`state = normalizeState(JSON.parse(JSON.stringify(state))); saveState=()=>{}; render=()=>{};`);
  assert.equal(run("unboughtExtras()[0].recipe.title"), "ポテトサラダ");
  const merged = J(run, `normalizeShopExtras(mergeSyncPayloads(buildSyncPayload(), { ...buildSyncPayload(), shopExtras: { [${JSON.stringify(id)}]: { deleted: true, updatedAt: new Date(Date.now() + 1000).toISOString() } } }).shopExtras)`);
  assert.equal(merged[id].deleted, true);
  assert.deepEqual(J(run, `Object.keys(normalizeShopExtras({ "bad": { recipe: { id: "x", title: "x", ingredients: [] } }, "extra-ok": { recipe: { id: "x" } } }))`), [], "broken entries are dropped");
  // 見るだけの家族
  run(`isViewer = () => true;`);
  assert.equal(run(`addShopExtra(recipeById("r-cookie"))`), false);
  const html = run("renderDailyShopping()");
  assert.match(html, /ポテトサラダ/, "the viewer still sees it");
  assert.doesNotMatch(html, /life-extra-pick|life-extra-remove/);
});

test("§84 (Codex review #286): a bought 'もう一品' keeps its card and '✓ 作った' after adding another, and when it was the only thing bought", () => {
  const buyAll = (run) => run(`dailyShopping().filter((i) => i.status === "buy").forEach((i) => { state.shoppingMarks[i.id] = { status: "purchased", signature: i.signature, updatedAt: nowIso() }; }); state.round = { deadline: "2026-10-09T18:00", status: "open", updatedAt: nowIso() }; handleDailyAction("life-round-done", {});`);
  // 献立なしで、もう一品だけを買った
  const run = app();
  run(own("r-cookie", "クッキー", [{ name: "板チョコ", amount: "2枚" }]));
  run(own("r-egg", "煮卵", [{ name: "卵", amount: "4個" }]));
  addFromDetail(run, "r-cookie");
  buyAll(run);
  let html = run("renderDailyShopping()");
  assert.match(html, /クッキー[\s\S]*買ってある/);
  assert.match(html, /data-action="life-extra-cooked"/);
  // 次の買い物に別の一品を足しても、先に買った品は残る
  addFromDetail(run, "r-egg");
  html = run("renderDailyShopping()");
  assert.match(html, /クッキー[\s\S]*買ってある/);
  assert.match(html, /data-action="life-extra-cooked"/);
  assert.match(html, /煮卵/);
});
