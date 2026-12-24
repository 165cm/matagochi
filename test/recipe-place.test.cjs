// レシピの画面の「🗓 献立に入れる」（2026-10-28 のユーザーの判断：見つけた料理を献立につなげる）。
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), vm = require("node:vm"), path = require("node:path");

function app() {
  const ctx = vm.createContext({ console, URL, Date, document: { querySelector: () => null, querySelectorAll: () => [] } });
  for (const f of ["dinner-persona.js", "taste.js", "taste-ui.js", "starter-recipes.js", "skills.js", "aisles.js", "lifestyle.js", "low-salt.js", "profile-talk.js", "talk-ui.js", "daily-ui.js", "playlist-import.js", "household.js", "skill-quiz.js", "cook-level.js", "weekly.js", "table-review.js", "cook-type.js", "plan-moves.js", "plus.js", "cook-mode.js", "folders.js", "install.js", "push.js", "tickets.js", "account.js", "discover.js"]) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, "..", f), "utf8"), ctx);
  }
  const src = fs.readFileSync(path.join(__dirname, "../app.js"), "utf8");
  vm.runInContext(src.slice(0, src.lastIndexOf('document.querySelectorAll(".tab")')), ctx);
  const run = (code) => vm.runInContext(code, ctx);
  run("state=freshState();state.onboarded=true;saveState=()=>{};render=()=>{};showToast=()=>{};state.foodProfile=Lifestyle.profile({servings:2,completed:true});");
  return run;
}
// 献立に入っていない、条件に合うおすすめを1つ。
const pickRecipe = (run) => run(`(() => { const used = new Set(dailyPlan().map((d) => (d.slot?.recipe || d.candidate?.recipe)?.id)); return Lifestyle.starters.find((r) => !used.has(r.id) && placeDays().every((d) => Lifestyle.fit(r, dailyProfile(), d.date).ok)).id; })()`);
const shown = (run, date) => run(`(() => { const d = dailyPlan().find((x) => x.date === "${date}"); return (d.slot?.recipe || d.candidate?.recipe)?.id || ""; })()`);

test("the recipe screen leads with 🗓 献立に入れる; video, folders, record, edit and delete move into ⋯", () => {
  const run = app();
  run('handleDailyAction("life-recipe-open",{recipe:"starter-03"})');
  let html = run("renderRecipeDetail()");
  assert.ok(html.includes("🗓 献立に入れる") && html.includes("🤍 保存"));
  assert.ok(html.indexOf("🗓 献立に入れる") < html.indexOf("材料 <small>"), "above the ingredients");
  run('handleDailyAction("life-save-starter",{recipe:"starter-03"})');
  html = run("renderRecipeDetail()");
  const menu = html.slice(html.indexOf('class="plan-more detail-more"'), html.indexOf("</details>", html.indexOf('class="plan-more detail-more"')));
  assert.ok(menu.includes("編集する") && menu.includes("削除する") && menu.includes("作った記録をつける"), "in the ⋯ menu");
  // 中身は同じ形の行だけ。削除は最後のまとまりで、赤はそれだけ
  assert.ok(!/text-button|secondary-button/.test(menu), "every item is a menu row");
  assert.equal(menu.match(/is-danger/g).length, 1);
  assert.ok(menu.lastIndexOf('class="menu-group"') < menu.indexOf("削除する") && menu.lastIndexOf("menu-row") <= menu.indexOf("is-danger"));
  assert.equal(run('moreMenu("x","",["",""])'), "", "no empty ⋯");
  assert.ok(!html.includes("🤍 保存"), "already saved");
  // 家族の画面を見ているだけの人：献立に入れるはない（リクエストのまま）
  run("isViewer = () => true");
  assert.ok(!run("renderRecipeDetail()").includes("🗓 献立に入れる"));
});

test("placing on an undecided day puts the dish there; the sheet shows what is planned now", () => {
  const run = app();
  const id = pickRecipe(run);
  const date = run("placeDays().find((d) => d.slot?.status !== 'confirmed').date");
  run(`handleDailyAction("life-recipe-open",{recipe:${JSON.stringify(id)}}); handleDailyAction("life-place-open",{recipe:${JSON.stringify(id)}})`);
  const html = run("renderRecipeDetail()");
  assert.ok(html.includes("を、いつ？") && html.includes("いまの予定："));
  assert.ok(html.includes(`data-action="life-place" data-recipe="${id}" data-date="${date}"`));
  run(`handleDailyAction("life-place",{recipe:${JSON.stringify(id)},date:"${date}"})`);
  assert.equal(shown(run, date), id);
  assert.equal(run("placeRecipeId"), "", "the sheet closes");
  assert.ok(run(`renderRecipeDetail()`).includes("🗓 献立に入れる"));
  run(`handleDailyAction("life-place-open",{recipe:${JSON.stringify(id)}})`);
  assert.ok(run("renderRecipeDetail()").includes("この料理です"), "the day already has it");
});

test("placing on a decided day replaces the decided dish", () => {
  const run = app();
  const date = run("placeDays()[0].date");
  run(`confirmDaily({date:"${date}"}, dailyPlan().find((d) => d.date === "${date}").candidate.recipe)`);
  const id = pickRecipe(run);
  run(`handleDailyAction("life-recipe-open",{recipe:${JSON.stringify(id)}}); handleDailyAction("life-place",{recipe:${JSON.stringify(id)},date:"${date}"})`);
  assert.equal(run(`state.mealSlots["${date}"].status`), "confirmed");
  assert.equal(run(`state.mealSlots["${date}"].recipe.id`), id);
});

test("with the starter dishes hidden, a starter is saved first and then placed", () => {
  const run = app();
  const id = pickRecipe(run);
  const date = run("placeDays()[0].date");
  run(`handleDailyAction("life-recipe-open",{recipe:${JSON.stringify(id)}}); handleDailyAction("life-starters",{show:"false"})`);
  run(`handleDailyAction("life-place",{recipe:${JSON.stringify(id)},date:"${date}"})`);
  const own = run(`state.recipes.find((r) => r.starterId === ${JSON.stringify(id)})?.id || ""`);
  assert.ok(own, "saved as the person's recipe");
  assert.equal(shown(run, date), own);
  assert.equal(run("detailRecipe().id"), own, "the screen follows the saved copy");
});

// 2026-12-24 のユーザーの判断：条件はおすすめ用。自分で選んだレシピは、どの条件に合わなくても入れられる（知らせるだけ）。
const LONG = '{ id: "own-roast", title: "丸鶏のローストチキン", mealType: "dinner", ingredients: [{ name: "丸鶏", amount: "1羽" }], steps: ["オーブンで焼く"], planning: { minutes: 90, equipment: ["オーブン"], tasks: ["肉を切る"], easy: false, ingredientsVerified: true, conditionsConfirmed: true } }';
const openPlace = (run) => run('handleDailyAction("life-recipe-open",{recipe:"own-roast"}); handleDailyAction("life-place-open",{recipe:"own-roast"}); renderRecipeDetail()');

test("a dish that misses the time, equipment and task conditions can still be placed, with a note", () => {
  const run = app();
  run(`state.foodProfile = Lifestyle.profile({ servings: 2, completed: true, weekdayMinutes: 15, weekendMinutes: 15, skill: "easy", avoidTasks: ["肉を切る"], equipment: { オーブン: "none" } }); state.recipes.push(${LONG})`);
  const dates = JSON.parse(run("JSON.stringify(placeDays().map((d) => d.date))"));
  assert.ok(dates.length);
  const html = openPlace(run);
  for (const d of dates) assert.ok(html.includes(`data-action="life-place" data-recipe="own-roast" data-date="${d}"`), d);
  assert.ok(html.includes("約90分かかります（この日の目安は15分）") && html.includes("持っていない器具：オーブン") && html.includes("避けたい作業：肉を切る"));
  assert.ok(!html.includes("⚠️"), "no food warning");
  // 決めていない日
  run(`handleDailyAction("life-place",{recipe:"own-roast",date:"${dates[0]}"})`);
  assert.equal(shown(run, dates[0]), "own-roast");
  // そのまま決定でき、決めた後に時間・器具のことでは注意を出さない
  run(`confirmDaily(dailyPlan().find((d) => d.date === "${dates[0]}"))`);
  assert.equal(run(`state.mealSlots["${dates[0]}"].recipe.id`), "own-roast");
  assert.equal(run(`conditionWarning(state.mealSlots["${dates[0]}"].recipe, "${dates[0]}")`), "");
});

test("a saved recipe with no known time can be placed on any day, without a guess about it", () => {
  const run = app();
  run('state.foodProfile = Lifestyle.profile({ servings: 2, completed: true, weekdayMinutes: 30, weekendMinutes: 30 }); state.recipes.push({ id: "own-roast", title: "丸鶏のローストチキン", mealType: "dinner", ingredients: [{ name: "丸鶏" }], steps: ["焼く"] })');
  const date = run("placeDays()[0].date");
  const html = openPlace(run);
  assert.ok(html.includes(`data-recipe="own-roast" data-date="${date}"`) && !html.includes("かかります"));
  run(`handleDailyAction("life-place",{recipe:"own-roast",date:"${date}"})`);
  assert.equal(shown(run, date), "own-roast");
});

test("food someone cannot eat never blocks the choice, but is flagged before and after; auto suggestions still avoid it", () => {
  const run = app();
  run(`state.foodProfile = Lifestyle.profile({ servings: 2, completed: true, restrictions: ["肉"] }); state.recipes.push(${LONG})`);
  const date = run("placeDays()[0].date");
  assert.ok(!run("dailyPlan().some((d) => d.candidate?.recipe.id === 'own-roast')"), "not suggested");
  assert.ok(openPlace(run).includes("⚠️ 避けたい食材（肉）を含みます"));
  run(`handleDailyAction("life-place",{recipe:"own-roast",date:"${date}"})`);
  assert.equal(shown(run, date), "own-roast");
  assert.equal(run(`dailyPlan().find((d) => d.date === "${date}").candidate.warn`), "⚠ 避けたい食材あり");
  run(`confirmDaily(dailyPlan().find((d) => d.date === "${date}"))`);
  assert.ok(run(`conditionWarning(state.mealSlots["${date}"].recipe, "${date}")`).includes("避けたい食材（肉）"));
  // 照合できていないレシピ（原材料を確かめていない）も、入れられて、確かめるよう知らせる
  run('state.foodProfile = Lifestyle.profile({ servings: 2, completed: true, restrictions: ["えび"] }); state.recipes.find((r) => r.id === "own-roast").planning.ingredientsVerified = false');
  assert.ok(openPlace(run).includes("食べられない物（えび）が入っていないか、材料を確かめてください"));
});

test("もう一度、献立に入れる also ignores the conditions, taking a fitting day first", () => {
  const run = app();
  run(`state.foodProfile = Lifestyle.profile({ servings: 2, completed: true, weekdayMinutes: 15, weekendMinutes: 15 }); state.recipes.push(${LONG})`);
  const hit = JSON.parse(run('JSON.stringify(replanRecipe("own-roast"))'));
  assert.equal(run(`state.planOverrides["${hit.date}"]`), "own-roast");
  const other = app();
  other(`state.foodProfile = Lifestyle.profile({ servings: 2, completed: true, weekdayMinutes: 15, weekendMinutes: 120 }); state.recipes.push(${LONG})`);
  const day = JSON.parse(other('JSON.stringify(replanRecipe("own-roast"))')).date;
  if (other("dailyPlan().some((d) => !d.off && !d.prestart && [0, 6].includes(new Date(d.date + 'T12:00:00').getDay()))")) assert.ok([0, 6].includes(new Date(day + "T12:00:00").getDay()), "the weekend has time for it");
});

test('直リンクのレシピを保存でき、詳細の表示で時刻解析しない', () => {
 const run = app();
 run('linkedRecipe = {...Lifestyle.curated[0], id:"catalog-abcdefghijk", curated:true}; recipeDetailId=linkedRecipe.id; state.view="recipe"; ensureTimecodes=()=>{throw new Error("paid lookup");}');
 run('renderRecipeDetail()');
 run('handleDailyAction("life-save-starter",{recipe:"catalog-abcdefghijk"})');
 assert.equal(run('state.recipes.some(r=>r.starterId === "catalog-abcdefghijk")'),true);
});
