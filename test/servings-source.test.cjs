const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

// 👥 元のレシピの人数を見せる・直す入口（APP_MAP §52-14。2026-12-10 のユーザーの依頼）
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
const ball = {
  id: "r-ball", title: "豚こま大葉チーズボール", mealType: "dinner", sourceServings: 8, videoUrl: "https://www.youtube.com/watch?v=bFw8Z3CK2mM",
  ingredients: [{ name: "豚こま切れ肉", amount: "200g" }, { name: "醤油", amount: "大さじ1.5" }],
  steps: ["丸める", "焼く"],
};

test("servings source: the registered count is shown above the ingredients, with ways to fix it", () => {
  const run = setupApp();
  run(`state.recipes=[${JSON.stringify(ball)}];recipeDetailId='r-ball'`);
  let html = run("renderRecipeDetail()");
  assert.match(html, /👥 元のレシピは<b>8人分<\/b>/);
  assert.equal((html.match(/data-action="life-servings-set"/g) || []).length, 8, "1〜8人分 for this household");
  assert.match(html, /data-count="8" aria-pressed="true"/);
  assert.match(html, /data-action="life-obj-open"[^>]*data-category="servings"[^>]*>⚡️ 運営に知らせる/);
  assert.doesNotMatch(html, /admin\/catalog\.html/, "only the operator's device gets the admin link");
  run("devCode=()=>'dev'");
  html = run("renderRecipeDetail()");
  assert.match(html, /href="admin\/catalog\.html#recipe=bFw8Z3CK2mM"/);
  run("setRecipeServings('r-ball', 2)");
  html = run("renderRecipeDetail()");
  assert.match(html, /元のレシピは<b>2人分<\/b>（手動で設定）/);
  assert.equal((html.match(/手動で設定/g) || []).length, 1, "the old manual note is not shown twice");
});

test("servings source: unknown counts keep the old banner; recipes without a video get no report link", () => {
  const run = setupApp();
  run(`state.recipes=[${JSON.stringify({ ...ball, sourceServings: null })}];recipeDetailId='r-ball'`);
  assert.doesNotMatch(run("renderRecipeDetail()"), /servings-src/);
  run(`state.recipes=[${JSON.stringify({ ...ball, videoUrl: "" })}]`);
  const html = run("renderRecipeDetail()");
  assert.match(html, /servings-src/);
  assert.doesNotMatch(html, /運営に知らせる/);
});

test("servings source: the admin page opens the linked recipe's ingredients once the password is in", () => {
  const html = fs.readFileSync(path.join(__dirname, "..", "admin", "catalog.html"), "utf8");
  assert.match(html, /#recipe=\(\[\\w-\]\{11\}\)/);
  assert.match(html, /if \(linkRecipe\) \{ const id = linkRecipe; linkRecipe = ""; openRecipe\(id, \{ ingredients: true \}\); \}/);
});
