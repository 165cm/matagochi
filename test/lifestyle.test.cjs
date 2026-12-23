const test = require("node:test");
const assert = require("node:assert/strict");
const L = require("../lifestyle.js");
const fs = require("node:fs"),
  vm = require("node:vm"),
  path = require("node:path");
const start = "2026-09-23";
const addDays = (d, n) => {
  const t = new Date(d + "T12:00:00Z");
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
};
// now を渡すと、その時刻で時計を止める（曜日で結果が変わるテスト用）。
function fixedDate(iso) {
  const t = Date.parse(iso);
  return class extends Date {
    constructor(...a) { if (a.length) super(...a); else super(t); }
    static now() { return t; }
  };
}
function app({ now, api = "" } = {}) {
  const MATAGOCHI_API_BASE_URL = api;
  const ctx = vm.createContext({
    MATAGOCHI_API_BASE_URL,
    console,
    URL,
    Date: now ? fixedDate(now) : Date,
    document: { querySelector: () => null, querySelectorAll: () => [] },
  });
  for (const f of ["dinner-persona.js", "taste.js", "taste-ui.js", "starter-recipes.js", "skills.js", "aisles.js", "lifestyle.js", "low-salt.js", "profile-talk.js", "talk-ui.js", "daily-ui.js", "playlist-import.js", "household.js", "skill-quiz.js", "cook-level.js", "weekly.js", "table-review.js", "cook-type.js", "plan-moves.js", "plus.js", "cook-mode.js", "folders.js", "install.js", "push.js", "tickets.js", "account.js", "discover.js", "app.js"]) {
    let s = fs.readFileSync(path.join(__dirname, "..", f), "utf8");
    if (f === "app.js")
      s = s.slice(0, s.lastIndexOf('document.querySelectorAll(".tab")'));
    vm.runInContext(s, ctx);
  }
  const run = (s) => vm.runInContext(s, ctx);
  run("state=freshState();saveState=()=>{};render=()=>{};showToast=()=>{}");
  return run;
}
// 献立の決め方のテストは、中身の変わらない以前の48品（引退した starter-01〜48）で確かめる
// （2026-11-14 に最初の48品を作り直した。いま出す48品は L.starters）。
const OLD = L.curated.filter((r) => r.retired);
const profile = L.profile({
  equipment: Object.fromEntries(L.equipment.map((x) => [x, "have"])),
});
const propose = (p = profile, extra = {}) =>
  L.propose({ recipes: OLD, profile: p, start, addDays, ...extra });
test("unknown pantry and equipment are never assumed owned; partial profile survives round-trip", () => {
  const p = L.profile({
    step: 7,
    equipment: { コンロ: "none" },
    pantry: { 塩: "have" },
  });
  assert.equal(p.equipment.電子レンジ, undefined);
  assert.deepEqual(L.profile(JSON.parse(JSON.stringify(p))), p);
  assert.equal(propose(L.profile({}))[0].candidate.needsReview, true);
});
test("restriction and unavailable equipment apply without silently relaxing to fill empty days", () => {
  const p = L.profile({
    ...profile,
    restrictions: ["卵", "乳", "魚"],
    equipment: { ...profile.equipment, コンロ: "none" },
  });
  const days = propose(p, { recipes: OLD.slice(0, 12) });
  assert.equal(days.filter((x) => x.candidate).length, 0);
  const egg = propose(L.profile({ ...profile, restrictions: ["卵"] }));
  assert.ok(
    egg.every(
      (d) =>
        !d.candidate || !d.candidate.recipe.planning.contains.includes("卵"),
    ),
  );
});
test("unknown recipe ingredients or custom restrictions cannot be marked compliant", () => {
  const r = { ...L.curated[0], planning: undefined };
  assert.equal(L.fit(r, L.profile({ restrictions: ["卵"] }), start).ok, false);
  assert.equal(
    L.fit(L.curated[8], L.profile({ restrictions: ["特殊な食材"] }), start).ok,
    false,
  );
});
test("weekday/weekend time, tasks, and simplicity constraints apply", () => {
  const p = L.profile({
    ...profile,
    weekdayMinutes: 10,
    weekendMinutes: 30,
    avoidTasks: ["肉を切る"],
    skill: "easy",
  });
  assert.ok(
    propose(p).every(
      (d) => !d.candidate || d.candidate.recipe.planning.minutes <= 10,
    ),
  );
  assert.equal(L.fit(L.curated[2], p, "2026-09-26").ok, false);
  assert.equal(L.fit(L.curated[10], p, "2026-09-26").ok, true);
});
test("curated recipes are unique, single-dish, portioned and complete; serving two does not mutate source", () => {
  assert.equal(new Set(L.curated.map((r) => r.id)).size, 96);
  assert.equal(L.starters.length, 48, "the 48 dishes shown now");
  assert.equal(OLD.length, 48, "the 48 retired dishes are kept");
  assert.ok(L.starters.every((r) => !r.retired && Number(r.id.replace("starter-", "")) > 48));
  assert.ok(
    L.curated.every(
      (r) =>
        r.mealType === "dinner" &&
        r.sourceServings === 1 &&
        r.ingredients.length &&
        r.steps.length &&
        r.planning.equipment.length,
    ),
  );
  const run = app();
  run(
    'confirmDaily({date:today()},Lifestyle.curated[0]);state.mealSlots[today()].recipe.title="自分用"',
  );
  assert.equal(run("Lifestyle.curated[0].title"), "豆腐と卵のやさしい丼");
});
test("configured weekdays skip days and suggestions do not repeat", () => {
  const days = propose(L.profile({ ...profile, days: ["3", "5"] }), {
    length: 7,
  });
  assert.equal(days.filter((d) => d.off).length, 5);
  const ids = days.filter((d) => d.candidate).map((d) => d.candidate.recipe.id);
  assert.equal(new Set(ids).size, ids.length);
});
test("use-up expires after first week, preferred tastes change the ranking", () => {
  const p = L.profile({
    ...profile,
    tastes: ["中華風"],
    useUp: ["鮭"],
    useUpUntil: start,
  });
  assert.equal(propose(p)[0].candidate.recipe.id, "starter-11");
  assert.equal(
    propose(p, { start: addDays(start, 7) })[0].candidate.recipe.planning
      .tastes[0],
    "中華風",
  );
});
test("confirmed snapshots survive preference changes, source edits, reload and date advance", () => {
  const run = app();
  run(
    'confirmDaily({date:today()},Lifestyle.curated[0]);const title=state.mealSlots[today()].recipe.title;state.foodProfile=Lifestyle.profile({restrictions:["卵"]});state=normalizeState(JSON.parse(JSON.stringify(state)))',
  );
  assert.equal(run("dailyPlan()[0].slot.recipe.title===title"), true);
  assert.equal(run("dailyShopping().length>0"), true);
});
test("unconfirmed suggestions create no shopping; each confirmed snapshot uses its own serving count", () => {
  const run = app();
  assert.equal(run("dailyShopping().length"), 0);
  run(
    "confirmDaily({date:today()},Lifestyle.curated[0]);confirmDaily({date:addDays(today(),1)},Lifestyle.curated[0]);state.mealSlots[addDays(today(),1)].servings=2;state.draft.sourceServings=10",
  );
  assert.equal(
    run('dailyShopping().find(i=>i.name==="ごはん").amount'),
    "450g",
  );
});
test("purchased items need recheck after quantity change; unrelated marks survive", () => {
  const run = app();
  run(
    'confirmDaily({date:today()},Lifestyle.curated[0]);let item=dailyShopping().find(i=>i.name==="ごはん");state.shoppingMarks[item.id]={status:"purchased",signature:item.signature,updatedAt:nowIso()}',
  );
  assert.equal(
    run('dailyShopping().find(i=>i.name==="ごはん").status'),
    "purchased",
  );
  run("state.mealSlots[today()].servings=2");
  assert.equal(run('dailyShopping().find(i=>i.name==="ごはん").status'), "buy");
  assert.equal(run('dailyShopping().find(i=>i.name==="ごはん").recheck'), true);
});
test("known pantry excludes buying but explicit buy overrides ownership", () => {
  const run = app();
  run(
    'state.householdProfile={pantry:{しょうゆ:"have"}};confirmDaily({date:today()},Lifestyle.curated[0])',
  );
  assert.equal(
    run('dailyShopping().find(i=>i.name==="しょうゆ").status'),
    "have",
  );
  run(
    'state.shoppingMarks["しょうゆ"]={status:"buy",signature:"",updatedAt:nowIso()}',
  );
  assert.equal(
    run('dailyShopping().find(i=>i.name==="しょうゆ").status'),
    "buy",
  );
});
test("per-date merge preserves independent edits and skips; ties converge", () => {
  const a = {
    [start]: { date: start, status: "off", updatedAt: "2026-09-23T12:00:00Z" },
  };
  const b = {
    [addDays(start, 1)]: {
      date: addDays(start, 1),
      status: "removed",
      updatedAt: "2026-09-23T12:00:00Z",
    },
  };
  assert.equal(Object.keys(L.mergeMap(a, b)).length, 2);
  const c = { [start]: { ...a[start], status: "removed" } };
  assert.deepEqual(L.mergeMap(a, c), L.mergeMap(c, a));
});
test("sync excludes personal restrictions/preferences and drafts but includes household, plans, shopping", () => {
  const run = app();
  run(
    'state.foodProfile=Lifestyle.profile({restrictions:["卵"],dislikes:["なす"]});state.onboardingDraft=Lifestyle.profile({restrictions:["乳"]});state.householdProfile={pantry:{塩:"have"},equipment:{コンロ:"have"},updatedAt:nowIso()}',
  );
  const payload = JSON.parse(run("JSON.stringify(buildSyncPayload())"));
  assert.equal(payload.foodProfile, undefined);
  assert.equal(payload.onboardingDraft, undefined);
  assert.equal(payload.householdProfile.pantry.塩, "have");
  assert.ok(payload.mealSlots);
  assert.equal(JSON.stringify(payload).includes("なす"), false);
  run(
    'applySyncPayload(mergeSyncPayloads(buildSyncPayload(),{recipes:[],evaluations:[],householdProfile:{pantry:{塩:"none"},updatedAt:"2099-01-01T00:00:00Z"}}))',
  );
  assert.equal(run("state.foodProfile.restrictions[0]"), "卵");
});
test("legacy migration preserves recipes and checks without treating proposals as confirmed", () => {
  const run = app();
  run(
    "state=normalizeState({...clone(demoState),onboarded:true,shopping:{week:today(),checked:{米:true}}})",
  );
  assert.equal(run("state.recipes.length"), 3);
  assert.equal(run("state.shopping.checked.米"), true);
  assert.equal(run("Object.keys(state.mealSlots).length"), 0);
  assert.equal(run("state.onboarded"), true);
});
test("one-tap cooked is idempotent and does not invent a preference", () => {
  const run = app();
  run(
    "confirmDaily({date:today()},Lifestyle.curated[0]);dailyRecord(state.mealSlots[today()]);dailyRecord(state.mealSlots[today()]);state=normalizeState(JSON.parse(JSON.stringify(state)))",
  );
  assert.equal(run("state.evaluations.length"), 1);
  assert.equal(run("state.evaluations[0].preferencePending"), true);
  assert.equal(
    run("getRecipeRepeatSummary(state.evaluations[0].recipeId).unrecorded"),
    true,
  );
});
test("rendering profile summary escapes user-supplied text", () => {
  const run = app();
  assert.match(
    run('profileSummary(Lifestyle.profile({dislikes:["<img onerror=x>"]}))'),
    /&lt;img/,
  );
});
test("date advance keeps tomorrow snapshot and drops yesterday from shopping without deleting history", () => {
  const run = app();
  run(
    "confirmDaily({date:today()},Lifestyle.curated[0]);confirmDaily({date:addDays(today(),1)},Lifestyle.curated[8]);const tomorrow=addDays(today(),1);today=()=>tomorrow",
  );
  assert.equal(run("dailyPlan()[0].slot.recipe.id"), "starter-09");
  assert.equal(run("Object.keys(state.mealSlots).length"), 2);
  assert.equal(run('dailyShopping().some(i=>i.name==="豆腐")'), false);
});
test("personal edits and serving changes require explicit application to confirmed plans", () => {
  const run = app();
  run(
    'const own=saveOwnRecipe(Lifestyle.curated[0]);confirmDaily({date:today()},own);own.title="変更後";state.servingCount=2',
  );
  assert.equal(
    run("state.mealSlots[today()].recipe.title"),
    "豆腐と卵のやさしい丼",
  );
  assert.equal(run("slotHasUpdates(state.mealSlots[today()])"), true);
  run('handleDailyAction("life-refresh",{date:today()})');
  assert.equal(run("state.mealSlots[today()].recipe.title"), "変更後");
  assert.equal(run("state.mealSlots[today()].servings"), 2);
});
test("empty metadata never claims all equipment is verified", () => {
  assert.equal(
    L.fit(
      {
        ...L.curated[0],
        planning: { ...L.curated[0].planning, equipment: [] },
      },
      profile,
      start,
    ).needsReview,
    true,
  );
});
test("manual item tombstones survive normalization and household merge", () => {
  const run = app();
  run(
    'state.manualShopping={"manual-a":{name:"米",amount:"1袋",updatedAt:nowIso()}}',
  );
  assert.equal(run("dailyShopping().length"), 1);
  run(
    'handleDailyAction("life-remove-item",{id:"manual-a"});state=normalizeState(JSON.parse(JSON.stringify(state)))',
  );
  assert.equal(run("dailyShopping().length"), 0);
  assert.equal(
    run('buildSyncPayload().manualShopping["manual-a"].deleted'),
    true,
  );
});
test("removing a meal keeps a purchased check when remaining ingredients are already covered", () => {
  const run = app();
  run(
    'confirmDaily({date:today()},Lifestyle.curated[0]);confirmDaily({date:addDays(today(),1)},Lifestyle.curated[0]);let item=dailyShopping().find(i=>i.name==="ごはん");state.shoppingMarks[item.id]={status:"purchased",signature:item.signature,updatedAt:nowIso()};state.mealSlots[today()].status="cooked"',
  );
  assert.equal(
    run('dailyShopping().find(i=>i.name==="ごはん").status'),
    "purchased",
  );
});
test("a one-day cooking override does not change the weekly schedule", () => {
  const run = app();
  run(
    'state.foodProfile=Lifestyle.profile({days:[String((new Date().getDay()+1)%7)]});const previous=JSON.stringify(state.foodProfile.days);handleDailyAction("life-reopen",{date:today()})',
  );
  assert.equal(run("JSON.stringify(state.foodProfile.days)===previous"), true);
  assert.equal(run("!!dailyPlan()[0].candidate"), true);
});

test('equipment presets cover all tools once and preserve existing answers, including unknown', () => {
  const names=L.equipmentGroups.flatMap(g=>g.names);
  assert.deepEqual([...names].sort(), [...L.equipment].sort());
  assert.equal(new Set(names).size,names.length);
  const seeded=L.equipmentDefaults({コンロ:'none',電子レンジ:'unknown',圧力鍋:'have',蒸し器:'have'});
  assert.equal(seeded.フライパン,'have');
  assert.equal(seeded.ミキサー,'none');
  assert.equal(seeded.コンロ,'none');
  assert.equal(seeded.電子レンジ,'unknown');
  assert.equal(seeded.圧力鍋,'have');
  assert.equal(seeded.蒸し器,'have');
  assert.deepEqual(L.equipmentDefaults(seeded),seeded);
  assert.deepEqual(L.profile({}).equipment,{});
});
test('equipment tap switches ownership once and persists through normalization without changing pantry', () => {
  const run=app();
  run('state.onboardingDraft=Lifestyle.profile({equipment:Lifestyle.equipmentDefaults(),pantry:{塩:"unknown"}});handleDailyAction("life-equipment-toggle",{name:"フライパン"});state=normalizeState(JSON.parse(JSON.stringify(state)))');
  assert.equal(run('state.onboardingDraft.equipment.フライパン'),'none');
  run('handleDailyAction("life-equipment-toggle",{name:"フライパン"})');
  assert.equal(run('state.onboardingDraft.equipment.フライパン'),'have');
  assert.equal(run('state.onboardingDraft.pantry.塩'),'unknown');
});

test('pantry cards preserve unknown until tapped and toggle without changing equipment', () => {
  const run=app();
  run('state.onboardingDraft=Lifestyle.profile({equipment:{コンロ:"none"},pantry:{塩:"unknown",砂糖:"none"}})');
  assert.match(run('ownershipFields("pantry",["塩","砂糖"])'), /aria-pressed="mixed"/);
  assert.equal(run('state.onboardingDraft.pantry.塩'),'unknown');
  run('handleDailyAction("life-pantry-toggle",{name:"塩"});state=normalizeState(JSON.parse(JSON.stringify(state)))');
  assert.equal(run('state.onboardingDraft.pantry.塩'),'have');
  run('handleDailyAction("life-pantry-toggle",{name:"塩"})');
  assert.equal(run('state.onboardingDraft.pantry.塩'),'none');
  assert.equal(run('state.onboardingDraft.pantry.砂糖'),'none');
  assert.equal(run('state.onboardingDraft.equipment.コンロ'),'none');
});

test('quick setup persists only its three answers and does not mark detailed setup complete', () => {
 const run=app();
 run('handleDailyAction("life-quick",{});state.onboardingDraft.servings=2;state.onboardingDraft.restrictions=["卵"];handleDailyAction("life-quick-next",{});state=normalizeState(JSON.parse(JSON.stringify(state)))');
 assert.equal(run('state.onboardingDraft.quickSetupIndex'),1);
 run('state.onboardingDraft.weekdayMinutes=20;handleDailyAction("life-quick-next",{});handleDailyAction("life-finish",{})');
 assert.equal(run('state.onboarded'),true);
 assert.equal(run('state.foodProfile.completed'),false);
 assert.equal(run('state.foodProfile.quickSetupIndex'),null);
 assert.equal(run('state.foodProfile.weekdayMinutes'),20);
 assert.equal(run('state.foodProfile.restrictions[0]'),'卵');
 assert.equal(run('Object.keys(state.foodProfile.equipment).length'),0);
 assert.equal(run('Object.keys(state.mealSlots).length'),0);
 assert.equal(run('state.planLength'),3);
});

test("reviewed recipe metadata excludes conditional allergens and composite dislikes", () => {
  const byId = n => L.curated.find(r => r.id === `starter-${n}`);
  for (const [id, restriction] of [[21,"大豆"],[23,"卵"],[15,"魚"]])
    assert.equal(L.fit(byId(id), L.profile({...profile, restrictions:[restriction]}), start).ok, false);
  for (const [id, dislike] of [[34,"トマト"],[19,"きのこ"]])
    assert.equal(L.fit(byId(id), L.profile({...profile, dislikes:[dislike]}), start).ok, false);
  const p = L.profile({...profile, restrictions:["大豆"], weekdayMinutes:20, weekendMinutes:20});
  assert.equal(OLD.filter(r => L.fit(r,p,start).ok).length, 5);
  const days = propose(p,{length:7});
  assert.equal(days.filter(d => d.candidate).length,7);
  assert.equal(new Set(days.slice(0,5).map(d => d.candidate.recipe.id)).size,5);
  assert.ok(days.slice(5).every(d => d.candidate.repeated));
});
test("reuse never bypasses exclusions, unavailable tools, time or no-repeat ratings", () => {
  const only = L.curated.find(r => r.id === "starter-16");
  const args = {recipes:[only],length:7};
  assert.ok(propose(profile,args).every(d=>d.candidate));
  for (const p of [L.profile({...profile,restrictions:["肉"]}),L.profile({...profile,equipment:{電子レンジ:"none"}}),L.profile({...profile,weekdayMinutes:10,weekendMinutes:10})])
    assert.ok(propose(p,args).every(d=>d.candidate===null));
  assert.ok(propose(profile,{...args,repeatScore:()=>-Infinity}).every(d=>d.candidate===null));
});
test("tool defaults preserve explicit ownership and reviewed recipes stay within schema", () => {
  assert.equal(L.equipmentDefaults().耐熱ボウル,"have");
  assert.equal(L.equipmentDefaults({キッチンばさみ:"none",耐熱ボウル:"unknown"}).キッチンばさみ,"none");
  assert.equal(L.equipmentDefaults({耐熱ボウル:"unknown"}).耐熱ボウル,"unknown");
  for (const r of L.curated.slice(12)) {
    assert.ok(r.steps.length<=4);
    assert.ok(r.planning.equipment.every(e=>L.equipment.includes(e)));
    assert.ok(r.planning.contains.every(a=>L.restrictionOptions.includes(a)));
  }
});
test("new recipe metadata survives personal save, confirmation and reload", () => {
  const run = app();
  run('const added = Lifestyle.curated.find(r=>r.id==="starter-23"); const saved = saveOwnRecipe(added); confirmDaily({date:today()},saved); state=normalizeState(JSON.parse(JSON.stringify(state)))');
  assert.ok(run('state.mealSlots[today()].recipe.planning.contains.includes("卵")'));
  assert.ok(run('state.recipes.find(r=>r.starterId==="starter-23").planning.contains.includes("大豆")'));
  assert.equal(run('allDinnerRecipes().filter(r=>r.id==="starter-23").length'),0);
});

test("import planning suggestions never certify allergens or invent duration", () => {
  const draft=L.suggestPlanning({ingredients:[{name:"鶏肉"},{name:"しょうゆ"}],steps:["フライパンで肉を焼く"]});
  assert.equal(draft.minutes,null);assert.equal(draft.ingredientsVerified,false);
  assert.ok(draft.equipment.includes("コンロ"));assert.ok(draft.contains.includes("大豆"));
  const recipe={id:"saved",mealType:"dinner",ingredients:[{name:"トマト"}],steps:["切る"]};
  const p=L.profile({...profile,weekdayMinutes:20,skill:"easy",restrictions:["卵"]});
  assert.equal(L.fit(recipe,p,start).ok,false);
  assert.equal(L.reviewable(recipe,p,start),true);
  assert.equal(L.reviewable({...recipe,ingredients:[{name:"卵"}]},p,start),false);
  assert.equal(L.reviewable({...recipe,planning:{minutes:30}},p,start),false);
  const ready={...recipe,planning:{minutes:20,equipment:["包丁"],tasks:[],contains:[],easy:true,ingredientsVerified:true,conditionsConfirmed:true}};
  assert.equal(L.fit(ready,p,start).ok,true);
});
test("cooked rice uses rice pantry ownership only when explicitly available", () => {
  const args={slots:{[start]:{date:start,status:"confirmed",servings:1,recipe:{id:"rice",sourceServings:1,ingredients:[{name:"ごはん（炊飯済み）",amount:"150g",category:"主食"}]}}},start,end:start,scale:a=>a,combine:a=>a.join(" + ")};
  assert.equal(L.shopping({...args,pantry:{米:"have"}})[0].status,"have");
  assert.equal(L.shopping({...args,pantry:{米:"none"}})[0].status,"buy");
  assert.equal(L.shopping(args)[0].category,"主食");
});
test("past three days are recordable once, future and older slots are not", () => {
  const run=app();
  run('const yesterday=addDays(today(),-1);confirmDaily({date:yesterday},Lifestyle.curated[0]);dailyRecord(state.mealSlots[yesterday]);dailyRecord(state.mealSlots[yesterday]);');
  assert.equal(run('state.evaluations.length'),1);
  assert.equal(run('state.evaluations[0].cookedAt===yesterday'),true);
  // 作った直後には聞かない。献立のひと回りが終わったら（確定の献立が残っていない）、まとめて評価に出る。
  assert.equal(run('renderPreferencePrompt()'),"");
  assert.equal(run('renderRoundReview().includes("また食べたい")'),true);
  run('raterNames().forEach((n)=>handleDailyAction("life-rate",{id:state.evaluations[0].id,member:n,cycle:"monthly",batch:"1"}))');
  assert.equal(run('state.evaluations[0].familyRepeatCycles[state.family[0]]'),"monthly");
  assert.equal(run('state.evaluations[0].preferencePending'),false);
  assert.equal(run('renderRoundReview()'),"");
  assert.equal(run('canRecordDate(addDays(today(),-3))'),true);
  assert.equal(run('canRecordDate(addDays(today(),-4))'),false);
  run('confirmDaily({date:addDays(today(),1)},Lifestyle.curated[0]);dailyRecord(state.mealSlots[addDays(today(),1)])');
  assert.equal(run('state.evaluations.length'),1);
});
test("shopping renders one-tap checkboxes and aisle headings instead of status selects",()=>{
  const run=app();run('confirmDaily({date:today()},Lifestyle.curated[2])');
  const html=run('renderDailyShopping()');
  assert.ok(html.includes('type="checkbox" data-shopping-id='));
  assert.ok(html.includes('🥬 野菜・果物'));assert.ok(html.includes('🥩 肉'));
  assert.ok(!html.includes('<select'));
});
test("pantry page and setup share one pantry: either place updates the saved profile",()=>{
  const run=app();run('state.foodProfile=Lifestyle.profile({completed:true,pantry:{"しょうゆ":"have"}});state.view="shopping"');
  run('handleDailyAction("life-pantry-open",{})');assert.equal(run('state.view'),"pantry");
  assert.ok(run('renderPantryPage()').includes('data-action="life-pantry-set" data-name="しょうゆ"'));
  run('handleDailyAction("life-pantry-set",{name:"しょうゆ"})');
  assert.equal(run('state.householdProfile.pantry["しょうゆ"]'),"none");assert.equal(run('dailyProfile().pantry["しょうゆ"]'),"none");
  run('handleDailyAction("life-profile",{});profileDraft().step=8');assert.equal(run('profileDraft().pantry["しょうゆ"]'),"none");
  run('handleDailyAction("life-pantry-toggle",{name:"しょうゆ"})');assert.equal(run('state.householdProfile.pantry["しょうゆ"]'),"have");
  run('handleDailyAction("life-pantry-back",{})');assert.equal(run('state.view'),"shopping");
});
test("creators: channel names and TikTok handles group saved recipes and filter the grid",()=>{
  const run=app();
  run(`state.recipes.push({id:"t1",title:"A丼",mealType:"dinner",ingredients:[],steps:[],videoUrl:"https://www.tiktok.com/@kurashiru/video/1",author:""},{id:"t2",title:"B丼",mealType:"dinner",ingredients:[],steps:[],videoUrl:"https://www.youtube.com/watch?v=x",author:"リュウジ<b>"})`);
  assert.equal(run('authorOf(state.recipes.find(r=>r.id==="t1"))'),"@kurashiru");
  assert.equal(run('sourceOf(state.recipes.find(r=>r.id==="t2"))'),"youtube");
  const html=run('renderCreators(state.recipes)');
  assert.ok(html.includes("@kurashiru"));assert.ok(html.includes("リュウジ&lt;b&gt;"));assert.ok(!html.includes("リュウジ<b>"));
  // 投稿者のタブはやめて、検索で探す（2026-10-28）。TikTok の @アカウント名でも見つかる。
  run('state.searchText="kurashiru"');assert.ok(run('renderCollection()').includes("A丼"));
  run('state.searchText="リュウジ"');const found=run('renderCollection()');assert.ok(found.includes("B丼")&&!found.includes("A丼"));
  run('state.searchText=""');
  run('handleDailyAction("life-creator",{name:"@kurashiru"})');
  assert.equal(run('recipeFacets.author'),"@kurashiru");assert.equal(run('recipeTab'),"saved");
});
test("save guide: the steps and the paste button are on the ＋ screen (not on top of the recipe list); copied text becomes a draft",()=>{
  const run=app();run('state.onboarded=true;state.view="collection"');
  const list=run('renderCollection()');
  assert.ok(!list.includes('save-steps')&&!list.includes('paste-recipe-url'),"the list starts with the dishes");
  run('state.view="register";state.editingRecipeId=null;state.draft={...clone(emptyDraft)}');const html=run('renderRecipeEntry()');
  assert.ok(html.includes('class="save-steps"')&&html.includes('data-action="paste-recipe-url"'));
  // 今日の「やること」に1回だけ。やってみる → ＋ の画面、もう出ない
  run('state.skillProfile={level:2};talkProfile().dismissedAt="2026-10-01T00:00:00Z";state.foodProfile=Lifestyle.profile({servings:2,completed:true})');
  assert.ok(run('renderRecordTools()').includes("保存した動画を、献立に使えます"),"after the other questions, once");
  run('handleDailyAction("life-save-guide",{})');assert.equal(run('state.view'),"register");
  assert.ok(!run('renderRecordTools()').includes("保存した動画を、献立に使えます"));
  assert.equal(run('startRecipeFromText("そぼろ丼 https://www.tiktok.com/@kurashiru/video/1")'),true);
  assert.equal(run('state.view'),"register");assert.equal(run('state.draft.shareTitle'),"そぼろ丼");assert.equal(run('state.draft.title'),"");assert.equal(run('state.draft.source'),"TikTok");
  assert.equal(run('startRecipeFromText("URLなし")'),false);
});
test("register: servings are read from the caption; unknown servings keep amounts as written",()=>{
  const run=app();
  assert.equal(run('detectSourceServings("材料（2人分）豚こま 200g")'),2);
  assert.equal(run('detectSourceServings("3〜4人前です")'),3);
  assert.equal(run('detectSourceServings("豚こま 200g")'),null);
  assert.equal(run('scaleAmountForServings("200g",2,null)'),"200g");
  run('state.onboarded=true;state.view="register";state.draft={...clone(emptyDraft),title:"丼",videoUrl:"https://youtu.be/x"};state.extractedIngredients=[{name:"豚こま",amount:"200g",category:"肉"}];state.draftExpanded=true');
  const html=run('renderRecipeEntry()');
  assert.ok(html.includes('servings-pick is-unknown'));assert.ok(!html.includes('ingredient-category-input'));
  run('state.editingRecipeId="x"');assert.ok(!run('renderRecipeEntry()').includes('entry-methods'));
});
test("import fallback: when AI analysis failed, ingredients are read from the description; TikTok caption gives a short title",()=>{
  const run=app();
  run('state.draft={...clone(emptyDraft),videoUrl:"https://youtube.com/shorts/abcdefghijk"}');
  run(`applyImportedRecipe({title:"豚こま丼",caption:"説明文:\\n材料（2人分）\\n豚こま 200g\\n玉ねぎ 1個\\n作り方\\n1. 炒める",ingredients:[],steps:[],analysis:{ok:false,code:"analysis_uncertain"}})`);
  assert.equal(run('state.extractedIngredients.length'),2);assert.equal(run('state.draft.sourceServings'),2);assert.equal(run('state.extractedSteps[0]'),"炒める");
  assert.equal(run('tiktokTitle("#時短 豚こま丼の作り方 #料理\\n材料 豚こま 200g")'),"豚こま丼の作り方");
});
test("video-read recipes say so; nutrition lines never become ingredients",()=>{
  const run=app();
  run('state.draft={...clone(emptyDraft),videoUrl:"https://youtube.com/shorts/abcdefghijk"}');
  run(`applyImportedRecipe({title:"コールスロー",caption:"",ingredients:[{name:"キャベツ",amount:"1/2玉"}],steps:["切る","和える"],analyzedFrom:"video"})`);
  assert.equal(run('state.extractedSteps.length'),2);
  assert.deepEqual(JSON.parse(run('JSON.stringify(parseIngredients("キャベツ 1/2玉\\n酢 大さじ4\\n1人前あたり、約102kcal P2.1g 11.6g").map(i=>i.name))')),["キャベツ","酢"]);
});
test("fallback does not turn description chatter into steps",()=>{
  const run=app();
  run('state.draft={...clone(emptyDraft),videoUrl:"https://youtube.com/watch?v=abcdefghijk"}');
  run(`applyImportedRecipe({title:"コールスロー",caption:"キャベツ 1/2玉\\n酢 大さじ4\\nキャベツ使い切り\\n味付けはケンタッキー風で、甘味料を入れてほんのり甘めに、具材には玉ねぎを入れています",ingredients:[],steps:[],analysis:{ok:false,code:"incomplete_recipe"}})`);
  assert.equal(run('state.extractedSteps.length'),0);assert.equal(run('state.extractedIngredients.length'),2);
});
test("request replies: the requester hears it was planned or passed, the planner hears thanks",()=>{
  const run=app();
  run('state.onboarded=true;state.family=["パパ","むすめ"];state.me="むすめ";state.roles={members:{"パパ":"owner","むすめ":"viewer"},updatedAt:nowIso()};globalThis.localStorage&&localStorage.removeItem&&localStorage.removeItem("ripigochi-request-seen")');
  run('const r=Lifestyle.curated[4];state.requests={"req-1":{id:"req-1",recipeId:r.id,recipeTitle:r.title,from:"むすめ",date:addDays(today(),1),status:"open",createdAt:nowIso(),updatedAt:nowIso()}}');
  assert.equal(run('requestNews().length'),0,"nothing until the planner acts");
  run('state.me="パパ";handleHouseholdAction("life-apply-swap",{id:"req-1"})');
  assert.equal(run('state.requests["req-1"].adoptedDate'),run('addDays(today(),1)'));
  run('state.me="むすめ"');
  assert.equal(run('requestNews()[0].kind'),"planned");assert.ok(run('renderRequestNews()').includes("パパが献立に入れてくれたよ"));
  run('handleHouseholdAction("life-request-thanks",{id:"req-1",key:"req-1:planned"})');
  assert.equal(run('requestNews().length'),0);assert.ok(run('state.requests["req-1"].thanksAt'));
  run('state.me="パパ"');assert.equal(run('requestNews()[0].kind'),"thanks");
  run('state.requests["req-2"]={id:"req-2",recipeId:"x",recipeTitle:"餃子",from:"むすめ",status:"dismissed",createdAt:nowIso(),updatedAt:nowIso()};state.me="むすめ"');
  assert.ok(run('requestNews().some(n=>n.kind==="passed")'));
});
test("joining under a new name renames the invitee instead of adding a third person",()=>{
  const run=app();
  run('state.family=["パパ","むすめ"];state.roles={members:{"パパ":"owner","むすめ":"viewer"},updatedAt:nowIso()};state.memberPrefs={"むすめ":{restrictions:[],likes:[],done:true,updatedAt:nowIso()}};state.evaluations=[{id:"e1",recipeId:"x",recipeTitle:"丼",cookedAt:today(),familyRepeatCycles:{"むすめ":"weekly"}}]');
  run('renameHouseholdMember("むすめ","ゆい")');
  assert.deepEqual(JSON.parse(run('JSON.stringify(state.family)')),["パパ","ゆい"]);
  assert.equal(run('state.roles.members["ゆい"]'),"viewer");assert.equal(run('"むすめ" in state.roles.members'),false);
  assert.equal(run('state.memberPrefs["ゆい"].done'),true);assert.equal(run('state.evaluations[0].familyRepeatCycles["ゆい"]'),"weekly");
  run('joinInvite={code:"x",from:"パパ",to:"ゆい"};joinPick=""');
  const html=run('renderJoin()');assert.ok(html.includes('data-name="ゆい"'));assert.ok(html.includes('data-name="パパ"'));
});
test("playlist import keeps chatter out of steps and offers a video re-read",()=>{
  const run=app();
  run('state.onboarded=true');
  run(`globalThis.__r=playlistRecipe({title:"濃厚冷やし胡麻坦々うどん",url:"https://www.youtube.com/watch?v=abcdefghijk",description:"材料\\nうどん 1玉\\nごま 大さじ2\\n本当にレンジだけで作ったの？と全く信じて貰えなかったりw\\n#レンジレシピ #無限レシピ",channelTitle:"こったそ"},{id:"PL1",title:"料理"})`);
  assert.equal(run('__r.steps.length'),0);assert.equal(run('__r.ingredients.length'),2);
  run('state.recipes.unshift(__r);recipeDetailId=__r.id;state.view="recipe"');
  assert.ok(!run('renderRecipeDetail()').includes('data-action="life-reread"'),"no API here, so no re-read button");
});
test("AI-judged conditions need no check, unless the household has foods it cannot eat",()=>{
  const run=app();
  run('state.onboarded=true;state.foodProfile=Lifestyle.profile({servings:2,completed:true,restrictions:[]})');
  run('state.draft={...clone(emptyDraft),videoUrl:"https://youtu.be/abcdefghijk"}');
  run(`applyImportedRecipe({title:"丼",ingredients:[{name:"豚こま",amount:"200g"}],steps:["焼く","盛る"],planning:{minutes:20,easy:true,equipment:["コンロ","フライパン"],tasks:[],tastes:["和風"]}})`);
  assert.equal(run('state.draft.planning.aiJudged'),true);assert.equal(run('state.draft.planning.conditionsConfirmed'),true);assert.equal(run('state.draft.planning.ingredientsVerified'),true);
  assert.equal(run('state.draft.planning.minutes'),20);
  assert.ok(!run('renderPlanningFields()').includes("未確認で保存"));
  run('state.foodProfile=Lifestyle.profile({servings:2,completed:true,restrictions:["卵"]})');
  run(`applyImportedRecipe({title:"丼",ingredients:[{name:"卵",amount:"2個"}],steps:["焼く","盛る"],planning:{minutes:15,easy:true,equipment:["コンロ"]}})`);
  assert.equal(run('state.draft.planning.ingredientsVerified'),false);assert.ok(run('renderPlanningFields()').includes("食べられないもの（卵）"));
});
test("creators: short names, a shared nickname, and grouping by channel ID",()=>{
  const run=app();
  assert.equal(run('shortCreatorName("リュウジのバズレシピ【料理研究家】")'),"リュウジ");
  assert.equal(run('shortCreatorName("だれウマ【料理研究家】")'),"だれウマ");
  assert.equal(run('shortCreatorName("こったそ の自由気ままに")'),"こったそ");
  assert.equal(run('shortCreatorName("@kurashiru")'),"kurashiru");
  assert.equal(run('shortCreatorName("Kurashiru [クラシル] 公式チャンネル")'),"Kurashiru");
  run(`state.recipes.push({id:"c1",title:"A",mealType:"dinner",ingredients:[],steps:[],videoUrl:"https://youtu.be/aaaaaaaaaaa",author:"リュウジのバズレシピ",channelId:"UCabcdefghij123"},{id:"c2",title:"B",mealType:"dinner",ingredients:[],steps:[],videoUrl:"https://youtu.be/bbbbbbbbbbb",author:"料理のおにいさんリュウジ",channelId:"UCabcdefghij123"})`);
  assert.equal(run('creatorsIn(state.recipes).length'),1,"a renamed channel stays one creator");
  run('handleDailyAction("life-creator-edit",{key:"yt:UCabcdefghij123"})');
  run('document.querySelector=(q)=>q==="#creator-alias"?{value:"リュウジさん"}:null;handleDailyAction("life-creator-save",{key:"yt:UCabcdefghij123"})');
  assert.equal(run('creatorName(state.recipes.find(r=>r.id==="c1"))'),"リュウジさん");
  assert.ok(run('JSON.stringify(buildSyncPayload().creatorNames)').includes("リュウジさん"));
  run('handleDailyAction("life-creator",{name:"yt:UCabcdefghij123"})');
  assert.equal(run('state.recipes.filter(r=>facetMatch(r)).length'),2);
});
test("seasoning with soy sauce or mentsuyu is not mistaken for boiling in a pot", () => {
  const eq = (step) => L.suggestPlanning({ ingredients: [], steps: [step] }).equipment;
  assert.ok(!eq("しょうゆで味を整える").includes("鍋"));
  assert.ok(!eq("めんつゆで和える").includes("鍋"));
  assert.ok(eq("パスタをゆでる").includes("鍋"));
  assert.ok(eq("卵を茹でる").includes("鍋"));
});
test("shopping keeps concentration and product variants separate", () => {
  const items = L.shopping({ slots: { x: { date: start, status: "confirmed", servings: 1, recipe: { id: "x", sourceServings: 1, ingredients: [
    {name:"めんつゆ（3倍濃縮）",amount:"大さじ1"}, {name:"めんつゆ（ストレート）",amount:"大さじ2"}, {name:"ごはん（炊飯済み）",amount:"150g"}
  ]}}}, start, end:start, scale: a=>a, combine:a=>a.join(" + "), pantry:{米:"have"} });
  assert.equal(items.length,3);
  assert.ok(items.some(i=>i.name==="めんつゆ(3倍濃縮)"));
  assert.ok(items.some(i=>i.name==="めんつゆ(ストレート)"));
  assert.equal(items.find(i=>i.name==="ごはん").status,"have");
});

test("rotation: pasta the day before yesterday leads to a rice dish with a friendly reason", () => {
  const pasta = { id: "p1", title: "納豆パスタ", mealType: "dinner", ingredients: [{ name: "パスタ" }, { name: "納豆" }], steps: [] };
  const history = [{ date: addDays(start, -2), recipe: pasta }];
  const plan = L.propose({ recipes: OLD, profile: L.profile({}), start, length: 3, addDays, history });
  const first = plan[0].candidate;
  assert.notEqual(L.traits(first.recipe).staple, "noodle");
  assert.ok(first.reasons[0].startsWith("一昨日はパスタ → "), first.reasons[0]);
});

test("rotation: consecutive plan days avoid the same staple when alternatives exist", () => {
  const plan = L.propose({ recipes: OLD, profile: L.profile({}), start, length: 3, addDays });
  const staples = plan.map((d) => L.traits(d.candidate.recipe).staple);
  assert.notEqual(staples[0], staples[1]);
  assert.notEqual(staples[1], staples[2]);
});

test("rotation: a dish eaten within the last week is not suggested again, even if never rated", () => {
  const eaten = L.curated[0];
  const history = [{ date: addDays(start, -3), recipe: eaten }];
  const plan = L.propose({ recipes: OLD, profile: L.profile({}), start, length: 3, addDays, history });
  assert.ok(plan.every((d) => d.candidate.recipe.id !== eaten.id));
  const r = L.rotation(eaten, start, history, (a, b) => Math.round((new Date(b) - new Date(a)) / 86400000));
  assert.equal(r.lastEatenDays, 3);
});

test("app history counts cooked-but-unrated meals and labels the last time", () => {
  const run = app();
  run(`const r=Lifestyle.curated[1]; state.mealSlots[addDays(today(),-2)]={date:addDays(today(),-2),status:"cooked",servings:1,recipe:clone(r),updatedAt:nowIso()};`);
  assert.equal(run("mealHistory().length"), 1);
  assert.equal(run("lastEatenLabel(Lifestyle.curated[1])"), "一昨日");
  assert.equal(run("lastEatenLabel(Lifestyle.curated[2])"), "はじめて");
  assert.ok(run("dailyPlan().every(d => !d.candidate || d.candidate.recipe.id !== Lifestyle.curated[1].id)"));
});

test("two people rate separately; both loving a dish shows ふたりとも好き", () => {
  const run = app();
  run('state.servingCount=2;const y=addDays(today(),-1);confirmDaily({date:y},Lifestyle.curated[0]);dailyRecord(state.mealSlots[y]);');
  assert.deepEqual(JSON.parse(run('JSON.stringify(raterNames())')), ["自分", "いっしょに食べた人"]);
  const id = run('state.evaluations[0].id');
  run(`handleDailyAction("life-rate",{id:"${id}",member:"自分",cycle:"weekly"})`);
  assert.equal(run('state.evaluations[0].preferencePending'), true);
  run(`handleDailyAction("life-rate",{id:"${id}",member:"いっしょに食べた人",cycle:"weekly"})`);
  assert.equal(run('state.evaluations[0].preferencePending'), false);
  assert.equal(run('state.family.length'), 2);
  assert.equal(run('bothLike(Lifestyle.curated[0])'), true);
  assert.equal(run('renderPreferencePrompt()'), "");
});

// ----- 周期（次に食べたい頃）とリクエスト -----
const gap = (a, b) => Math.round((new Date(b) - new Date(a)) / 86400000);
test("repeat cycle: the household waits for the longest cycle; before that the dish is held back", () => {
  const dish = L.curated[4];
  const ate = (days) => [{ date: addDays(start, -days), recipe: dish }];
  const cycles = { パパ: "weekly", むすめ: "twice_month" };
  const early = L.repeatFit(dish, start, ate(8), gap, cycles);
  assert.equal(early.interval, 14);
  assert.equal(early.due, false);
  assert.ok(early.score < 0);
  const due = L.repeatFit(dish, start, ate(15), gap, cycles);
  assert.equal(due.due, true);
  const plain = { パパ: "twice_month", むすめ: "twice_month" };
  assert.match(L.repeatFit(dish, start, ate(15), gap, plain).reason, /^ちょうどいい頃（15日ぶり）/);
  assert.match(L.repeatFit(dish, start, ate(30), gap, plain).reason, /^久しぶり/);
  assert.equal(L.repeatFit(dish, start, ate(30), gap, { パパ: "weekly", むすめ: "never" }).exclude, true);
  assert.equal(L.repeatFit(dish, start, ate(8), gap, { パパ: "weekly", むすめ: "weekly" }).reason, "ふたりの好物・8日ぶり");
  assert.equal(L.repeatFit(dish, start, ate(15), gap, { パパ: "weekly", むすめ: "twice_month" }).reason, "パパの好物・15日ぶり");
  assert.equal(L.repeatFit(dish, start, ate(9), gap, { パパ: "weekly" }).reason, "大好物・9日ぶり");
  assert.equal(L.repeatFit(dish, start, ate(9), gap, { パパ: "weekly", ママ: "tomorrow", むすめ: "weekly" }).reason, "みんなの好物・9日ぶり");
});

test("repeat cycle: a due favourite comes back; a dish nobody wants again never does", () => {
  const fav = L.curated[4], stop = L.curated[5];
  const history = [{ date: addDays(start, -10), recipe: fav }, { date: addDays(start, -40), recipe: stop }];
  const cyclesOf = (r) => (r.id === fav.id ? { パパ: "weekly", むすめ: "weekly" } : r.id === stop.id ? { パパ: "never" } : {});
  const plan = L.propose({ recipes: OLD, profile: L.profile({}), start, length: 7, addDays, history, cyclesOf });
  const ids = plan.map((d) => d.candidate?.recipe.id);
  assert.ok(ids.includes(fav.id), "favourite is back");
  assert.ok(!ids.includes(stop.id), "never is excluded");
  const day = plan.find((d) => d.candidate?.recipe.id === fav.id);
  assert.ok(day.candidate.reasons.some((r) => /^ふたりの好物・\d+日ぶり$/.test(r)), day.candidate.reasons.join());
});

test("requests go into the plan first with the requester's name", () => {
  const wanted = L.curated[20];
  const plan = L.propose({ recipes: OLD, profile: L.profile({}), start, length: 3, addDays, requestOf: (r) => (r.id === wanted.id ? { from: "むすめ" } : null) });
  const day = plan.find((d) => d.candidate?.recipe.id === wanted.id);
  assert.ok(day, "requested dish is planned");
  assert.equal(day.candidate.reasons[0], "むすめのリクエスト");
});

test("app: a request syncs as data, boosts the plan and is fulfilled by cooking", () => {
  const run = app();
  run('state.family=["パパ","むすめ"];state.me="むすめ";handleDailyAction("life-request",{recipe:"starter-20"})');
  assert.equal(run("openRequests().length"), 1);
  assert.ok(run("buildSyncPayload().requests") && run("Object.keys(buildSyncPayload().requests).length") === 1);
  assert.ok(run('dailyPlan().some(d=>d.candidate&&d.candidate.recipe.id==="starter-20")'));
  run('const d=dailyPlan().find(d=>d.candidate&&d.candidate.recipe.id==="starter-20");confirmDaily({date:today()},d.candidate.recipe);dailyRecord(state.mealSlots[today()])');
  assert.equal(run("openRequests().length"), 0);
  run('state=normalizeState(JSON.parse(JSON.stringify(state)))');
  assert.equal(run("Object.values(state.requests)[0].status"), "done");
});

test("app: invite members fill the placeholders and carry earlier ratings", () => {
  const run = app();
  run('state.family=["自分"];state.evaluations=[{id:"e1",recipeId:"starter-01",recipeTitle:"x",cookedAt:today(),mealType:"dinner",preferencePending:false,familyRepeatCycles:{"自分":"weekly"},memo:"",photo:"",updatedAt:nowIso()}];setMembers("パパ","むすめ")');
  assert.deepEqual(JSON.parse(run("JSON.stringify(state.family)")), ["パパ", "むすめ"]);
  assert.equal(run('state.evaluations[0].familyRepeatCycles["パパ"]'), "weekly");
  assert.equal(run("me()"), "パパ");
});

test("review (2026-11-08): a viewer who sends 「🙋 がいいと送る」 from the recipe page goes back to the plan", () => {
  const run = app();
  run('state.family=["パパ","むすめ"];state.me="むすめ";state.sync={code:"x",roomId:"a".repeat(64),lastSyncAt:""};state.roles={members:{"パパ":"owner","むすめ":"viewer"},updatedAt:nowIso()};syncEnabled=()=>true');
  const d = run("addDays(today(),1)");
  run(`handleDailyAction("life-swap",{date:${JSON.stringify(d)}})`);
  const id = run("swapCurrentIds()[0] || allDinnerRecipes()[0].id");
  run(`handleDailyAction("life-swap-detail",{recipe:${JSON.stringify(id)}})`);
  assert.equal(run("state.view"), "recipe");
  run(`handleDailyAction("life-request-swap",{date:${JSON.stringify(d)},recipe:${JSON.stringify(id)}})`);
  assert.equal(run("openRequests()[0].recipeId"), id);
  assert.equal(run("state.view"), "plan");
  assert.equal(run("swapDetailId"), "");
});

test("app: viewers see the plan but only send requests; the owner applies a dated request", () => {
  const run = app();
  run('state.family=["パパ","むすめ"];state.me="むすめ";state.sync={code:"x",roomId:"a".repeat(64),lastSyncAt:""};state.roles={members:{"パパ":"owner","むすめ":"viewer"},updatedAt:nowIso()};syncEnabled=()=>true');
  assert.equal(run("isViewer()"), true);
  assert.ok(!run("renderDailyPlan()").includes('data-action="life-confirm"'));
  run('handleDailyAction("life-confirm",{})');
  assert.equal(run("Object.keys(state.mealSlots).length"), 0);
  run('handleDailyAction("life-request-swap",{date:addDays(today(),1),recipe:"starter-60"})');
  assert.equal(run("openRequests()[0].date===addDays(today(),1)"), true);
  assert.equal(run("openRequestFor(Lifestyle.curated.find(r=>r.id==='starter-60'))"), null);
  run('state.me="パパ";handleDailyAction("life-apply-swap",{id:openRequests()[0].id})');
  assert.equal(run("state.planOverrides[addDays(today(),1)]"), "starter-60");
  assert.equal(run("openRequests().length"), 0);
  assert.equal(run('roleOf("新しい人")'), "viewer");
});

test("app: a viewer's 食べられないもの apply to the household plan and 好き counts as 毎週", () => {
  const run = app();
  run('state.family=["パパ","むすめ"];state.me="むすめ";state.memberPrefs={"むすめ":{restrictions:["卵"],likes:["starter-60"],done:true,updatedAt:nowIso()}}');
  assert.ok(run('dailyProfile().restrictions.includes("卵")'));
  assert.ok(run('dailyPlan().every(d=>!d.candidate||Lifestyle.fit(d.candidate.recipe,Lifestyle.profile({restrictions:["卵"]}),d.date).ok)'));
  assert.equal(run('likedCycles(Lifestyle.curated.find(r=>r.id==="starter-60"))["むすめ"]'), "weekly");
  assert.equal(run('Object.keys(normalizeMemberPrefs(buildSyncPayload().memberPrefs)).length'), 1);
});

test("app: shopping round — requests until the deadline, only 'feelings' after, locked when shopping is done", () => {
  const run = app();
  run('state.family=["パパ","むすめ"];state.me="むすめ";state.sync={code:"x",roomId:"a".repeat(64),lastSyncAt:""};state.roles={members:{"パパ":"owner","むすめ":"viewer"},updatedAt:nowIso()};syncEnabled=()=>true');
  assert.equal(run("roundPhase()"), "none");
  run('const f=new Date(Date.now()+3*3600000);state.round=normalizeRound({deadline:localStamp(f),status:"open",updatedAt:nowIso()})');
  assert.equal(run("roundPhase()"), "open");
  assert.match(run("roundMessage()"), /に買い物に行く予定。献立変更のリクエストがあればそれまでによろしく！$/);
  run('handleDailyAction("life-request-swap",{date:addDays(today(),1),recipe:"starter-60"})');
  assert.equal(run("openRequests().length"), 1);
  run('state.round=normalizeRound({deadline:localStamp(new Date(Date.now()-60000)),status:"open",updatedAt:nowIso()})');
  assert.equal(run("roundPhase()"), "closed");
  run('handleDailyAction("life-request-swap",{date:addDays(today(),2),recipe:"starter-79"})');
  assert.equal(run("openRequests().length"), 1, "swap is locked after the deadline");
  run('handleDailyAction("life-request",{recipe:"starter-71"})');
  assert.equal(run('openRequests().find(q=>q.recipeId==="starter-71").late'), true);
  run('state.me="パパ";handleDailyAction("life-round-done",{})');
  assert.equal(run("roundPhase()"), "done");
  assert.equal(run("normalizeRound(JSON.parse(JSON.stringify(state.round))).status"), "done");
});

test("app: the shared timeline moves 献立 → リクエスト → 買い物 → 完了", () => {
  const run = app();
  run('state.onboarded=true;state.family=["パパ","むすめ"];state.me="パパ";state.sync={code:"x",roomId:"a".repeat(64),lastSyncAt:""};syncEnabled=()=>true;state.roles={members:{"パパ":"owner","むすめ":"viewer"},updatedAt:nowIso()}');
  assert.equal(run("flowState().step"), "献立");
  run('state.round=normalizeRound({deadline:localStamp(new Date(Date.now()+3600000)),status:"open",updatedAt:nowIso()})');
  assert.equal(run("flowState().step"), "リクエスト");
  run('dailyPlan().forEach(d=>d.candidate&&confirmDaily(d,d.candidate.recipe))');
  assert.equal(run("flowState().step"), "買い物");
  run('handleDailyAction("life-round-done",{})');
  assert.equal(run("flowState().step"), "完了");
  assert.ok(run("renderFlow()").includes("is-now"));
});

test("app: 3-day rhythm splits the week into 月火水／木金土 with Sunday off and shopping the day before", () => {
  const run = app();
  run('today=()=>"2026-09-24";state.onboarded=true;state.rhythm=normalizeRhythm({preset:"3day",shopTime:"17:00",updatedAt:nowIso()})');
  const blocks = JSON.parse(run("JSON.stringify(currentBlocks())"));
  assert.deepEqual(blocks.map((b) => [b.start, b.end, b.shopAt]), [["2026-09-24", "2026-09-26", "2026-09-23T17:00"], ["2026-09-28", "2026-09-30", "2026-09-27T17:00"]]);
  assert.equal(run("rhythmPlanDays()"), 7);
  const plan = JSON.parse(run("JSON.stringify(dailyPlan().map(d=>[d.date,!!d.off]))"));
  assert.deepEqual(plan.find(([d]) => d === "2026-09-27"), ["2026-09-27", true], "Sunday is off");
  run('handleDailyAction("life-confirm",{block:"2026-09-24"})');
  assert.equal(run('blockStatus(currentBlocks()[0])'), "decided");
  assert.ok(!run('state.mealSlots["2026-09-28"]'), "the next block stays a draft");
  assert.equal(run("decidedUntil()"), "2026-09-26");
  run('handleDailyAction("life-block-shopped",{key:"2026-09-24"})');
  assert.equal(run('blockStatus(currentBlocks()[0])'), "shopped");
  assert.match(run("renderDailyPlan()"), /block-head is-shopped[\s\S]*買い物済み ✓/, "the page head shows it (the week calendar was removed on 2026-10-28)");
});

test("traits: パン粉 and フライパン do not make a dish a bread meal", () => {
  assert.notEqual(L.traits(L.curated.find((r) => /ハンバーグ/.test(r.title))).staple, "bread");
  assert.equal(L.traits(L.curated.find((r) => /ビリヤニ/.test(r.title))).staple, "rice");
  assert.equal(L.traits({ title: "たまごサンド", ingredients: [{ name: "食パン" }] }).staple, "bread");
});

test("tags: every starter gets a staple, a cuisine and a main ingredient; facets narrow in three taps", () => {
  for (const r of L.curated) {
    const t = L.tags(r);
    assert.ok(["rice", "noodle", "bread", "other"].some((x) => t.includes(x)), r.title);
    assert.ok(["japanese", "western", "chinese"].some((x) => t.includes(x)), r.title);
    assert.ok(["chicken", "pork", "beef", "mince", "fish", "egg", "tofu", "veg"].some((x) => t.includes(x)), r.title);
  }
  assert.ok(L.tags(L.curated.find((r) => /担々/.test(r.title))).includes("spicy"));
  const run = app();
  run('state.onboarded=true;recipeFacets={staple:"noodle",main:"",style:""}');
  const noodles = run("starterRecipeList().filter(r=>facetMatch(r)).length");
  run('recipeFacets.style="spicy"');
  const spicy = run("starterRecipeList().filter(r=>facetMatch(r)).length");
  assert.ok(noodles > spicy && spicy >= 1, `${noodles} > ${spicy}`);
});

test("app: saved SNS recipes keep the poster and can be filtered by 投稿者 and わが家", () => {
  const run = app();
  run('state.onboarded=true;state.recipes=normalizeRecipes([{...clone(Lifestyle.curated[3]),id:"r1",curated:undefined,author:"山田ごはん",mealType:"dinner"},{...clone(Lifestyle.curated[4]),id:"r2",curated:undefined,author:"",mealType:"dinner"}])');
  assert.equal(run('state.recipes[0].author'), "山田ごはん");
  run(`recipeFacets={home:"",staple:"",main:"",style:"",author:"name:山田ごはん"}`);
  assert.equal(run('state.recipes.filter(r=>facetMatch(r)).length'), 1);
  assert.ok(run(`renderFacets(state.recipes).includes("山田ごはん ✕")`));assert.ok(!run(`renderFacets(state.recipes).includes("投稿者")`));
  run('recipeFacets={home:"new",staple:"",main:"",style:"",author:""}');
  assert.equal(run('state.recipes.filter(r=>facetMatch(r)).length'), 2);
  assert.ok(run('getFilteredRecipes({allMeals:true}).length===2'));
  run('state.searchText="山田"');
  assert.equal(run('getFilteredRecipes({allMeals:true}).length'), 1);
});

test("aisles: names decide the aisle, not the recipe's category; household fixes win and sync", () => {
  const A = require("../aisles.js");
  const cases = { "豚バラ薄切り肉": "meat", "鶏ガラスープの素": "seasoning", "にんにく（チューブ）": "seasoning", "しょうが": "veg", "ほうれんそう": "veg", "えのきだけ": "veg", "ツナ缶": "dry", "油揚げ": "daily", "牛乳": "chilled", "卵": "chilled", "納豆": "daily", "ごま油": "seasoning", "塩鮭": "fish", "冷凍うどん": "frozen", "中華麺": "staple", "パン粉": "dry", "豆腐": "daily" };
  for (const [name, aisle] of Object.entries(cases)) assert.equal(A.aisleOf(name, "その他"), aisle, name);
  assert.equal(A.aisleOf("謎の食材", "野菜"), "veg", "falls back to the recipe category");
  assert.equal(A.aisleOf("謎の食材"), "other");
  assert.equal(A.aisleOf("ツナ缶", "", { "ツナ缶": { aisle: "fish" } }), "fish");
  const run = app();
  run('state.aisleOverrides={"ツナ缶":{aisle:"fish",updatedAt:nowIso()},"x":{aisle:"bad"}}');
  assert.deepEqual(Object.keys(JSON.parse(run("JSON.stringify(normalizeAisleOverrides(buildSyncPayload().aisleOverrides))"))), ["ツナ缶"]);
});

test("app: after 買い物完了 the next plan gets a fresh list — old purchases and their amounts drop out", () => {
  const run = app();
  run('state.onboarded=true');
  const r = 'Lifestyle.curated.find(r=>r.id==="starter-03")';
  run(`confirmDaily({date:today()},${r});dailyShopping().forEach(i=>state.shoppingMarks[i.id]={status:"purchased",signature:i.signature,updatedAt:nowIso()})`);
  assert.ok(run('dailyShopping().every(i=>i.status==="purchased")'));
  run('state.shopDone={x:new Date(Date.now()+1000).toISOString()}');
  assert.equal(run("dailyShopping().length"), 0, "last trip is no longer on the list");
  run(`const later=new Date(Date.now()+2000).toISOString();confirmDaily({date:addDays(today(),1)},${r});state.mealSlots[addDays(today(),1)].updatedAt=later`);
  const items = JSON.parse(run("JSON.stringify(dailyShopping())"));
  assert.ok(items.length > 0);
  assert.ok(items.every((i) => i.status !== "purchased"), "nothing is pre-ticked from the last trip");
  const pork = items.find((i) => i.name === "豚こま切れ肉");
  assert.equal(pork.amount, JSON.parse(run(`JSON.stringify(${r}.ingredients.find(i=>i.name==="豚こま").amount)`)), "amount is only for the new meal");
  assert.ok(pork.uses.includes("豚こまキャベツ丼"));
  assert.ok(run("renderTripMeals()").includes("1食分"));
});

test("app: tapping a recipe opens a read-only detail; starters can be hidden from the list and the plan", () => {
  const run = app();
  run('state.onboarded=true;handleDailyAction("life-recipe-open",{recipe:"starter-03"})');
  assert.equal(run("state.view"), "recipe");
  const html = run("renderRecipeDetail()");
  assert.ok(html.includes("材料") && html.includes("作り方") && html.includes("豚こま"));
  assert.ok(html.includes("🤍 保存") && html.includes("🗓 献立に入れる"));
  run('handleDailyAction("life-save-starter",{recipe:"starter-03"})');
  assert.ok(run("!detailRecipe().curated"), "detail follows the saved copy");
  assert.ok(run('renderRecipeDetail().includes("編集する")'));
  run('handleDailyAction("life-starters",{show:"false"})');
  assert.equal(run("starterRecipeList().length"), 0);
  assert.ok(run("allDinnerRecipes().every(r=>!r.curated)"));
  assert.equal(run("normalizeStarterPref(buildSyncPayload().starterPref).show"), false);
  run('handleDailyAction("life-starters",{show:"true"})');
  assert.ok(run("starterRecipeList().length") > 0);
});

test("skills: every starter gets a 1–5 skill level from its steps; titles and draining do not count", () => {
  const S = require("../skills.js");
  const byId = (n) => L.curated.find((r) => r.id === `starter-${n}`);
  for (const r of L.curated) { const x = S.rate(r); assert.ok(x.level >= 1 && x.level <= 5, r.title); }
  assert.equal(S.rate(byId("04")).level, 1, "レンジで混ぜるだけ");
  assert.equal(S.rate(byId("29")).level, 1, "汁を切る is not knife work");
  assert.equal(S.rate(byId("08")).level, 2, "焼きうどん in the title is not searing");
  assert.ok(S.rate(byId("13")).level >= 4, "照り焼き: open, sear and glaze");
  assert.ok(S.rate(byId("26")).skills.includes("shallowfry"));
  assert.ok(L.tags(byId("04")).includes("easy"));
  assert.ok(!L.tags(byId("13")).includes("easy"));
});

test("trivia quiz (2026-10-28): fun facts first, a ★ hint only — the plan uses it only when the person says so; harder dishes are ranked lower, never removed", () => {
  const run = app();
  const bank = JSON.parse(run("JSON.stringify(SKILL_BANK)"));
  assert.ok(bank.length >= 40, "about 45 questions");
  assert.equal(new Set(bank.map((q) => q.id)).size, bank.length, "unique ids");
  for (const q of bank) { assert.equal(q.c.length, 4, q.id); assert.equal(new Set(q.c).size, 4, q.id); assert.ok(q.why && q.a >= 0 && q.a < 4, q.id); assert.ok(run(`!!SKILL_CATS["${q.cat}"]`), q.id); }
  for (const l of [1, 2, 3, 4, 5]) assert.ok(bank.filter((q) => q.level === l).length >= 7, `enough at ★${l}`);
  assert.ok(bank.filter((q) => q.cat === "food").length >= 8, "plenty of food trivia");
  const take = (rightWhen) => run(`startSkillQuiz();for(let i=0;i<10;i++){const q=SKILL_BANK.find(x=>x.id===skillQuiz.current.id);handleDailyAction("life-quiz-answer",{value:String((${rightWhen})(i,q)?q.a:(q.a+1)%4)});handleDailyAction("life-quiz-next",{})};JSON.stringify({...cbtResult(skillQuiz),done:skillQuiz.done,ids:new Set(skillQuiz.answers.map(a=>a.id)).size})`);
  const top = JSON.parse(take("() => true"));
  assert.deepEqual([top.correct, top.star, top.done, top.ids], [10, 5, true, 10]);
  const low = JSON.parse(take("() => false"));
  assert.deepEqual([low.correct, low.star], [0, 1]);
  // 結果：正解の数と★の目安だけ（点数・級・タイプの段々はない）。押さなければ献立は変わらない
  run('state.onboarded=true;startSkillQuiz();skillQuiz.theta=3.4;skillQuiz.answers=Array(10).fill({id:"f1",ok:true});skillQuiz.done=true');
  const html = run("renderSkillQuiz()");
  assert.match(html, /10<\/b><small>\/ 10問 正解[\s\S]*★★★☆☆[\s\S]*この★3で献立を並べる/);
  assert.ok(!/1000点|級|初段|昇級|いまここ/.test(html), "no score, rank or ladder");
  run('handleDailyAction("life-quiz-close",{})');
  assert.equal(run("state.skillProfile"), null, "closing does not change the plan");
  run('startSkillQuiz();skillQuiz.theta=3.4;skillQuiz.answers=Array(10).fill({id:"f1",ok:true});skillQuiz.done=true;handleDailyAction("life-quiz-save",{})');
  assert.deepEqual(JSON.parse(run("JSON.stringify([state.skillProfile.level,state.skillProfile.quizLevel,dailyProfile().skillLevel,skillQuiz])")), [3, 3, 3, null]);
  // 献立：★より難しい料理も外さない（候補は同じ数）。並ぶ順は下がり、選ばれたら「ちょっと挑戦」
  const S = require("../skills.js");
  const fitAll = (lv) => L.curated.filter((r) => L.fit(r, L.profile({ skillLevel: lv }), start).ok).length;
  assert.equal(fitAll(1), fitAll(0), "the same dishes stay in");
  const hard = L.curated.find((r) => S.rate(r).level >= 3);
  const easy = L.fit(hard, L.profile({}), start), ranked = L.fit(hard, L.profile({ skillLevel: 1 }), start);
  assert.ok(ranked.ok && ranked.challenge && ranked.score < easy.score, "a harder dish is kept but ranked lower");
  const plan = L.propose({ recipes: OLD, profile: L.profile({ skillLevel: 2 }), start, length: 7, addDays });
  assert.ok(plan.filter((d) => d.candidate && S.rate(d.candidate.recipe).level > 2).length <= 1, "with plenty of easier dishes, harder ones rarely come first");
  for (const d of plan.filter((d) => d.candidate && S.rate(d.candidate.recipe).level > 2)) assert.match(d.candidate.reasons[0], /^ちょっと挑戦/);
});

test("freshness: perishable, hard-to-freeze food goes first after shopping", () => {
  const f = (names) => L.freshness({ ingredients: names.map((name) => ({ name })) });
  assert.deepEqual([f(["もやし", "豚こま切れ肉"]).urgency, f(["ほうれん草"]).label, f(["冷凍えび", "ツナ缶"]).urgency, f(["じゃがいも", "玉ねぎ"]).urgency], [5, "葉もの野菜", 0, 0]);
  const dates = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const plan = L.propose({ recipes: OLD, profile: L.profile({}), start, length: 7, addDays, rounds: [dates] });
  const u = plan.map((d) => L.freshness(d.candidate.recipe).urgency);
  assert.ok(u[0] + u[1] > u[5] + u[6], `perishables early: ${u}`);
  assert.ok(u.slice(3).every((x) => x < 5), "nothing that spoils fast on day 4 and later");
  assert.match(plan.find((d) => L.freshness(d.candidate.recipe).urgency >= 3).candidate.reasons.join(), /日持ちしないので早めに/);
});

test("Today confirms the chosen skip kind and shows feedback only on the saved render", () => {
  for (const shift of [true, false]) {
    const run = app();
    run(`state.onboarded=true; state.view="today"; state.rhythm=null;
      confirmDaily({date:today()}, allDinnerRecipes()[0]);
      render=()=>{globalThis.screenHtml=renderToday()};
      saveState=()=>true;
      handleDailyAction("life-skip",{date:today()})`);
    assert.match(run("screenHtml"), /この内容で決める/);
    assert.doesNotMatch(run("screenHtml"), /yohaku-think/);
    assert.ok(run("screenHtml.includes(formatDate(shiftMoves(today())[0].to))"));
    run('handleDailyAction("life-skip-close",{})');
    assert.equal(run("state.mealSlots[today()].status"), "confirmed");
    run(`handleDailyAction("life-skip",{date:today()});
      document.querySelector=selector=>selector.includes("skip-kind") ? {value:"deli"} : selector==="#skip-shift" ? {checked:${shift}} : null;
      handleDailyAction("life-skip-kind",{date:today()})`);
    assert.equal(run("state.mealSlots[today()].kind"), "deli");
    assert.match(run("screenHtml"), shift ? /yohaku-rewrite/ : /yohaku-rest/);
    assert.doesNotMatch(run("renderToday()"), /yohaku-rewrite|yohaku-rest/);
  }
});

test("Today hides the suggestion behind other panels and only acknowledges saved quick ratings", () => {
  const run = app();
  run(`state.onboarded=true; state.view="today"; const meal=allDinnerRecipes()[0];
    dailyPlan=()=>[{date:today(),candidate:{recipe:meal,hint:"10分で作れます"}}]`);
  assert.match(run("renderToday()"), /yohaku-think/);
  assert.doesNotMatch(run("swapDate=today();renderToday()"), /yohaku-think/);
  run(`swapDate=""; state.mealSlots[today()]={date:today(),status:"cooked",recipe:meal};
    const recordId="meal-"+today();
    state.evaluations=[{id:recordId,recipeId:meal.id,cookedAt:today(),familyRepeatCycles:{}}];
    raterNames=()=>["自分"];render=()=>{globalThis.screenHtml=renderToday()};
    const rate=()=>handleDailyAction("life-rate",{id:recordId,member:"自分",cycle:"weekly",quick:"1"})`);
  assert.doesNotMatch(run("saveState=()=>false;rate();screenHtml"), /yohaku-note/);
  assert.match(run("saveState=()=>true;rate();screenHtml"), /yohaku-note/);
  assert.doesNotMatch(run("renderToday()"), /yohaku-note/);
});

test("eating out moves the bought dinners back a day; neighbours can swap", () => {
  const run = app();
  run(`state.onboarded=true;state.rhythm=null;const rs=allDinnerRecipes().slice(0,3);[0,1,2].forEach(i=>{confirmDaily({date:addDays(today(),i)},rs[i]);state.mealSlots[addDays(today(),i)].updatedAt="2026-01-01T00:00:00.000Z"});state.shopDone={x:"2026-01-02T00:00:00.000Z"};globalThis.T=rs.map(r=>r.title)`);
  const titles = JSON.parse(run("JSON.stringify(T)"));
  run('handleDailyAction("life-skip",{date:today()});handleDailyAction("life-skip-kind",{date:today(),kind:"out",shift:"true"})');
  const got = JSON.parse(run("JSON.stringify([0,1,2,3].map(i=>{const s=state.mealSlots[addDays(today(),i)];return s.status==='off'?s.kind:s.recipe.title}))"));
  assert.deepEqual(got, ["out", ...titles], "each dinner one day later; the last one spills over");
  assert.ok(run("[1,2,3].every(i=>state.mealSlots[addDays(today(),i)].bought)"), "still marked as bought");
  assert.equal(run("tripMeals().length"), 0, "moved dinners do not come back to the shopping list");
  assert.match(run("renderToday()"), /今日は外食[\s\S]*また次の晩ごはんで/);
  assert.match(run("renderDailyPlan()"), /🍽 外食[\s\S]*からずらしました/);
  run('handleDailyAction("life-move",{date:addDays(today(),1),dir:"down"})');
  assert.deepEqual(JSON.parse(run("JSON.stringify([1,2].map(i=>state.mealSlots[addDays(today(),i)].recipe.title))")), [titles[1], titles[0]], "swapped with the next day");
  run('handleDailyAction("life-skip-kind",{date:addDays(today(),3),kind:"deli",shift:"false"})');
  assert.equal(run("state.mealSlots[addDays(today(),3)].status+state.mealSlots[addDays(today(),3)].kind+(state.mealSlots[addDays(today(),4)]?.status||'none')"), "offdelinone", "without shifting, the dinner is dropped");
});

test("a full 30-day window never overwrites the final dinner with a partial shift", () => {
  const run = app();
  run(`state.onboarded=true; state.rhythm=null; skipDate=today();
    for(let offset=0;offset<=30;offset++){
      const date=addDays(today(),offset);
      state.mealSlots[date]={date,status:"confirmed",recipe:Lifestyle.starters[offset]};
    }
    const future=()=>JSON.stringify(Object.values(state.mealSlots).filter(slot=>slot.date>today()));
    const before=future()`);
  assert.match(run("renderSkipPanel(today())"), /30日以内に空きがありません/);
  assert.equal(run('skipDay(today(),"out","carry").count'), 0);
  assert.ok(run("future()===before"));
});

test("eating out on a weekday rhythm: cook the extra dinner on Saturday (recommended) or carry it to next week", () => {
  // 月曜の昼に固定する（週の途中だと「今のまとまり」が3日より短く、2日目・3日目の外食を試せない）。
  const setup = () => {
    const run = app({ now: "2026-09-28T03:00:00Z" });
    run(`state.onboarded=true;handleDailyAction("life-rhythm",{preset:"weekday"});globalThis.B=currentBlocks();handleDailyAction("life-confirm",{block:B[0].key});state.shopDone={...(state.shopDone||{}),[B[0].key]:nowIso()}`);
    return run;
  };
  let run = setup();
  const b = JSON.parse(run("JSON.stringify(B.map(x=>x.dates))"));
  const fri = run(`state.mealSlots["${b[0][b[0].length - 1]}"].recipe.title`);
  const sat = run(`addDays("${b[0][b[0].length - 1]}",1)`);
  run(`skipDate="${b[0][1]}"`);
  const panel = run(`renderSkipPanel("${b[0][1]}")`);
  const firstDestination = run("formatDate(B[0].dates[2])");
  assert.equal(panel.split(firstDestination).length - 1, 2, "both options show where the first dinner goes");
  assert.match(panel, /value="early" checked[\s\S]*<u>土曜日<\/u>も料理する（おすすめ）[\s\S]*value="carry"[\s\S]*次の自炊日まで持ち越す[\s\S]*value="none"/, "recommend Saturday, keep carry and none");
  run(`handleDailyAction("life-skip-kind",{date:"${b[0][1]}",kind:"out",mode:"early"})`);
  const s1 = JSON.parse(run(`JSON.stringify(state.mealSlots["${sat}"])`));
  assert.deepEqual([s1.recipe.title, s1.status, !!s1.bought], [fri, "confirmed", true], "Friday's dinner is cooked on Saturday");
  assert.equal(run(`state.mealSlots["${b[1][0]}"]?.status||"none"`), "none", "next week starts fresh");
  assert.match(run("renderDailyPlan()"), new RegExp(`${fri}`));
  // 次の自炊日まで持ち越す
  run = setup();
  run(`handleDailyAction("life-skip-kind",{date:"${b[0][1]}",kind:"out",mode:"carry"})`);
  const mon = JSON.parse(run(`JSON.stringify(state.mealSlots["${b[1][0]}"])`));
  assert.equal(mon.recipe.title, fri, "carried to next Monday");
  assert.ok(mon.bought && mon.status === "confirmed");
  assert.match(run("renderDailyPlan()"), /↪ [^<]+の分を持ち越し/);
  const plan = JSON.parse(run(`JSON.stringify(dailyPlan().filter(d=>${JSON.stringify(b[1])}.includes(d.date)).map(d=>d.slot?"slot":d.candidate?"new":"-"))`));
  assert.deepEqual(plan, ["slot", "new", "new", "new", "new"], "next week starts with the carried dinner and fills the rest");
  assert.equal(run(`dailyShopping().filter(i=>i.status==="buy"&&(i.uses||[]).includes("${fri}")).length`), 0, "not on any shopping list again");
  run(`handleDailyAction("life-skip-kind",{date:"${b[0][2]}",kind:"deli",mode:"carry"})`);
  assert.equal(run(`[0,1].map(i=>state.mealSlots[${JSON.stringify(b[1])}[i]]?.bought?"c":"-").join("")`), "cc", "a second night out carries one more");
});

test("ホーム画面に追加: after the first plan, again after the first cook, then weekly up to 3 times", () => {
  const run = app();
  run(`globalThis.__store={};globalThis.localStorage={getItem:(k)=>__store[k]??null,setItem:(k,v)=>{__store[k]=String(v)},removeItem:(k)=>{delete __store[k]}};installPlatform=()=>"ios";state.onboarded=true`);
  assert.equal(run("installDue()"), false, "not before a plan is decided");
  run(`confirmDaily({date:today()},allDinnerRecipes()[0])`);
  assert.equal(run("installDue()"), true, "after the first plan");
  const card = run("renderInstallCard()");
  assert.match(card, /共有ボタン[\s\S]*ホーム画面に追加[\s\S]*「追加」/, "iPhone: the three steps");
  assert.match(card, /通知[\s\S]*消えにくく/, "why it matters");
  run('handleDailyAction("life-install-later",{})');
  assert.equal(run("installDue()"), false, "closed: quiet for now");
  run("noteInstallCook()");
  assert.equal(run("installDue()"), true, "the first cooked dinner brings it back once");
  run('handleDailyAction("life-install-later",{})');
  assert.equal(run("installDue()"), false);
  run(`const i=installInfo();i.lastAt=new Date(Date.now()-8*86400000).toISOString();saveInstall(i)`);
  assert.equal(run("installDue()"), true, "a week later");
  run('handleDailyAction("life-install-later",{})');
  run(`const j=installInfo();j.lastAt=new Date(Date.now()-30*86400000).toISOString();saveInstall(j)`);
  assert.equal(run("installDue()"), false, "never more than three times");
  run(`installPlatform=()=>"inapp"`);
  assert.match(run("renderInstallSettings()"), /ブラウザで開く[\s\S]*life-install-copy/, "in LINE: open in the browser first");
  run(`installPlatform=()=>"android";installPrompt={prompt(){},userChoice:Promise.resolve({outcome:"dismissed"})}`);
  assert.match(run("renderInstallSettings()"), /life-install-prompt/, "Android: one button");
  run(`saveInstall({...installInfo(),installed:true})`);
  assert.match(run("renderSettings()"), /ホーム画面に追加[\s\S]*追加ずみ/);
});

test("通知: the next two weeks of reminders come from the plan and change as it does", () => {
  const run = app();
  run(`globalThis.__store={};globalThis.localStorage={getItem:(k)=>__store[k]??null,setItem:(k,v)=>{__store[k]=String(v)},removeItem:(k)=>{delete __store[k]}};state.onboarded=true;handleDailyAction("life-rhythm",{preset:"weekday"});globalThis.B=currentBlocks().find(b=>blockStatus(b)==="open")`);
  const ids = () => JSON.parse(run("JSON.stringify(pushSchedule().map(x=>x.id))"));
  const key = run("B?.key||''");
  let list = ids();
  if (key) {
    const [decideAhead, shopAhead] = JSON.parse(run("JSON.stringify([new Date(B.shopAt)-3*3600e3>Date.now(),new Date(B.shopAt)-30*60e3>Date.now()])"));
    assert.equal(list.includes(`decide-${key}`), decideAhead, "decide 3 hours before shopping, while still ahead");
    assert.equal(list.includes(`shop-${key}`), shopAhead, "shop 30 minutes before");
    run('handleDailyAction("life-confirm",{block:B.key})');
    list = ids();
    assert.ok(!list.includes(`decide-${key}`), "once decided, no decide reminder");
    assert.equal(list.includes(`shop-${key}`), shopAhead, "the shopping reminder stays");
    run('state.shopDone={...(state.shopDone||{}),[B.key]:nowIso()}');
    assert.ok(!ids().includes(`shop-${key}`), "after shopping, no shopping reminder");
  }
  assert.ok(ids().some((id) => id.startsWith("tonight-")), "tonight reminders for planned days");
  assert.ok(!ids().some((id) => id.startsWith("record-")), "the record reminder is off by default");
  run(`savePush({...pushInfo(),record:true,tonight:false})`);
  assert.ok(!ids().some((id) => id.startsWith("tonight-")));
  const item = JSON.parse(run("JSON.stringify(pushSchedule()[0]||null)"));
  if (item) assert.ok(Date.parse(item.at) > Date.now() && /^\?view=/.test(item.url || "?view=today"));
  assert.match(run("renderSettings()"), /🔔[\s\S]*通知/);
});

test("定番フォルダ: one dish, many ways; once a week, pinned weekdays, a top-5 ranking", () => {
  const run = app();
  assert.equal(run('dishNameOf("【悪魔の】レンジで明太子パスタ｜リュウジのバズレシピ")'), "明太子パスタ");
  assert.equal(run('dishNameOf("簡単！やみつき 鶏むね肉の照り焼き #shorts")'), "鶏むね肉の照り焼き");
  run(`state.onboarded=true;state.rhythm=null;const b=Lifestyle.curated.find(r=>r.id==="starter-03");
    state.recipes=["A","B","C","D","E","F"].map((x,i)=>({...JSON.parse(JSON.stringify(b)),id:"v"+x,curated:undefined,starterId:undefined,title:(i%2?"たらこ":"明太子")+"パスタ "+x,author:"作者"+x,videoUrl:"https://www.youtube.com/watch?v=aaaaaaaaaa"+x,savedAt:"2026-01-0"+(i+1)}));
    handleDailyAction("life-folder-add",{recipe:"vA",folder:"new"})`);
  const key = run("Object.keys(state.folders)[0]");
  assert.equal(run(`state.folders["${key}"].name`), "明太子パスタ");
  assert.equal(run('suggestFolder("たらこパスタ B")?.name'), "明太子パスタ", "たらこ counts as 明太子");
  run(`["vB","vC","vD","vE","vF"].forEach(id=>handleDailyAction("life-folder-add",{recipe:id,folder:"${key}"}))`);
  assert.equal(run('childText(recipeById("vA"))'), "▶作者A流", "a short child name: icon + poster + 流");
  const plan = JSON.parse(run("JSON.stringify(dailyPlan().map(d=>d.candidate?.recipe.folder||''))"));
  assert.ok(plan.filter(Boolean).length <= 1, `the folder appears once in the plan: ${plan}`);
  assert.equal(run("planRecipes().filter(r=>r.folder).length"), 1, "one way per folder goes to the planner");
  const tue = run('(()=>{for(let i=0;i<7;i++){const d=addDays(today(),i);if(new Date(d+"T12:00:00").getDay()===2)return d}})()');
  run(`setFolderPin("${key}","2");state.planLength=7`);
  const pinned = JSON.parse(run(`JSON.stringify(dailyPlan().filter(d=>d.candidate?.recipe.folder).map(d=>[d.date,d.candidate.reasons[0]]))`));
  assert.deepEqual(pinned, [[tue, "📌 毎週火曜"]], "pinned to Tuesday, and only there");
  assert.match(run("renderDailyPlan()"), /明太子パスタ<span class="child-name">/);
  // ランキング：5位までに入れると、5位は圏外へ
  run(`["vA","vB","vC","vD","vE"].forEach((id,i)=>handleDailyAction("life-rank",{folder:"${key}",recipe:id,pos:String(i+1)}))`);
  run(`handleDailyAction("life-rank",{folder:"${key}",recipe:"vF",pos:"2"})`);
  assert.equal(run(`state.folders["${key}"].ranking.join()`), "vA,vF,vB,vC,vD", "vE drops out of the top 5");
  run(`handleDailyAction("life-rank",{folder:"${key}",recipe:"vA",pos:"out"})`);
  assert.equal(run(`state.folders["${key}"].ranking.join()`), "vF,vB,vC,vD");
  // 作ったあと：何位？を聞く
  run(`const d=today();confirmDaily({date:d},recipeById("vE"));dailyRecord(state.mealSlots[d]);preferencePromptId=""`);
  assert.match(run("renderRankPrompt()"), /明太子パスタ[\s\S]*作者E[\s\S]*5位[\s\S]*圏外/);
  // 選択：まだ作っていない作り方 → ランキング → ほかの作り方を探す
  run(`swapDate=addDays(today(),1);state.mealSlots[swapDate]=undefined;delete state.mealSlots[swapDate];state.planOverrides[swapDate]="vA"`);
  // 今夜の4皿（§64）：最初の組はフォルダの作り方（まだ作っていない → ランキング。順位は写真の札）。🔀 でほかの料理へ
  assert.match(run("renderSwapChoices()"), /明太子パスタ<\/b>の作り方[\s\S]*ほかの作り方を探す[\s\S]*swap-grid[\s\S]*🥇/);
  assert.match(run("renderSwapChoices()"), /data-action="life-swap-remove"/, "each card can be removed (消去法)");
  assert.match(run('recipeTab="folders";folderOpen="' + key + '";renderFolders()'), /毎週[\s\S]*ランキング[\s\S]*ほかの「明太子パスタ」の作り方を探す/);
  run(`handleDailyAction("life-folder-delete",{folder:"${key}"})`);
  assert.equal(run("state.recipes.filter(r=>r.folder).length+':'+folderList().length"), "0:0", "deleting the folder keeps the recipes");
});

test("定番フォルダ: make one by name, then add recipes from a picker", () => {
  const run = app();
  run(`state.onboarded=true;recipeTab="folders"`);
  assert.match(run("renderFolders()"), /data-folder-create[\s\S]*料理名/, "a create form even with no folders");
  const key = run(`createFolder("照り焼き")`);
  assert.equal(run(`createFolder("照り焼き ")`), key, "the same name is not made twice");
  run(`folderOpen="${key}";folderPicking=true`);
  const html = run("renderFolders()");
  assert.match(html, /まだ作り方がありません[\s\S]*＋ レシピを入れる/);
  const first = run(`(()=>{const m=/data-action="life-folder-add" data-recipe="([^"]+)"/.exec(renderFolderPicker(state.folders["${key}"]));return m[1]})()`);
  assert.match(run(`allDinnerRecipes().find(r=>r.id==="${first}").title`), /照り焼き/, "recipes with a similar name come first");
  run(`handleDailyAction("life-folder-add",{recipe:"${first}",folder:"${key}"})`);
  assert.equal(run(`folderMembers("${key}").length`), 1, "a starter is saved as your own recipe and put in the folder");
  assert.doesNotMatch(run(`renderFolderPicker(state.folders["${key}"])`), new RegExp(`data-recipe="${first}"`), "already in: not offered again");
});

test("speed (2026-11-07): remembered answers per recipe follow edits, and are copies", () => {
  const r = { id: "m1", title: "鶏の照り焼き", ingredients: [{ name: "鶏もも肉", amount: "1枚" }], steps: ["焼く"] };
  assert.equal(L.traits(r).protein, "meat");
  assert.ok(L.tags(r).includes("chicken"));
  // 材料を書きかえたら、覚えた答えは使わない
  r.title = "鮭の照り焼き"; r.ingredients = [{ name: "鮭", amount: "2切れ" }];
  assert.equal(L.traits(r).protein, "fish");
  assert.ok(L.tags(r).includes("fish") && !L.tags(r).includes("chicken"));
  r.ingredients.push({ name: "キャベツ", amount: "1/4個" });
  assert.ok(L.useUpKeys(r).has("キャベツ"), "pushing into the same array also counts");
  // 返す値は写し（書きかえても次の答えは変わらない）
  L.tags(r).push("x"); L.traits(r).protein = "veg"; L.useUpKeys(r).clear();
  assert.ok(!L.tags(r).includes("x"));
  assert.equal(L.traits(r).protein, "fish");
  assert.ok(L.useUpKeys(r).has("キャベツ"));
  // 手順を変えたら、難しさも計算し直す
  const S = require("../skills.js");
  const d = { id: "m2", steps: ["混ぜる"] };
  assert.equal(S.rate(d).level, 1);
  d.steps = ["たっぷりの揚げ油で揚げる"];
  assert.equal(S.rate(d).level, 5);
});

test("speed (2026-11-07): one screen draw makes the plan once, even with the 4-dish sheet open", () => {
  const run = app();
  run(`state.onboarded=true;state.rhythm=null;state.view="plan";swapDate=addDays(today(),1);globalThis.planCalls=0;const orig=dailyPlanNow;dailyPlanNow=(...a)=>{planCalls++;return orig(...a);}`);
  // render() と同じく、描き直しの始めと終わりで囲む
  run("beginPlanMemo(); try { renderDailyPlan(); renderSwapChoices(); renderToday(); } finally { endPlanMemo(); }");
  assert.equal(run("planCalls"), 1);
  run("planCalls=0; dailyPlan(); dailyPlan()");
  assert.equal(run("planCalls"), 2, "outside a draw, nothing is remembered (state may have changed)");
});

test("今夜の4皿 (§64): four photos of different kinds (main, rice/noodle, taste); a photo opens the recipe, where you choose or go back", () => {
  const run = app();
  run(`state.onboarded=true;state.rhythm=null;swapDate=addDays(today(),1)`);
  const html = run("renderSwapChoices()");
  const ids = [...html.matchAll(/data-action="life-swap-detail" data-recipe="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(!/まだ作っていない|評価順ベスト3|ほかの候補|変えたい理由は？|🔀/.test(html), "the old headings, the why-question and the shuffle are gone");
  assert.equal(ids.length, 4, "four photos");
  const trait = (id, k) => run(`Lifestyle.traits(allDinnerRecipes().find((r) => r.id === ${JSON.stringify(id)})).${k}`);
  assert.ok(new Set(ids.map((id) => trait(id, "protein"))).size >= 3, "different main ingredients");
  assert.ok(new Set(ids.map((id) => trait(id, "staple"))).size >= 2, "not four rice bowls");
  assert.ok(!html.includes('data-action="life-choose"'), "nothing is chosen by a single tap");
  // 2026-11-08（2回目）：写真の上には重ねない。写真のすぐ下の1行に「⏱時間 · 札」と「✕ パス」、その下に料理名
  // 絵がまだの料理は、主食ごとのイメージ写真（dish-fallback）
  assert.match(html, /<span class="swap-photo">(?:<img[^>]*>|<span class="dish-tile dish-fallback[^"]*"[^>]*><small[^>]*>イメージ<\/small><\/span>)<\/span><\/button><div class="swap-meta"><small class="swap-min">[^<]*<\/small><button type="button" class="swap-x"[\s\S]*?<\/div><button[^>]*><strong class="swap-name">/);
  // 広い画面（タブレット・パソコン）や縦に長いスマホでは6皿
  run("globalThis.innerWidth = 1024; globalThis.innerHeight = 768");
  assert.equal([...run("renderSwapChoices()").matchAll(/data-action="life-swap-detail" data-recipe="/g)].length, 6);
  assert.match(run("renderSwapChoices()"), /🔄 別の6皿/);
  run("globalThis.innerWidth = 430; globalThis.innerHeight = 932");
  assert.equal([...run("renderSwapChoices()").matchAll(/data-action="life-swap-detail" data-recipe="/g)].length, 6);
  // Safari のアドレスバーで見えている高さが縮んでも、画面の高さが900以上なら6皿のまま（下へ動かすたびに入れ替わらない）
  run("globalThis.innerHeight = 760; globalThis.screen = { width: 430, height: 932 }");
  assert.equal(run("swapSize()"), 6);
  run("globalThis.screen = { width: 390, height: 844 }; globalThis.innerHeight = 760");
  assert.equal(run("swapSize()"), 4);
  run("delete globalThis.screen");
  run("globalThis.innerWidth = 390; globalThis.innerHeight = 844");
  assert.equal([...run("renderSwapChoices()").matchAll(/data-action="life-swap-detail" data-recipe="/g)].length, 4);
  run("delete globalThis.innerWidth; delete globalThis.innerHeight");
  // 写真 → レシピ（上は「‹ 4皿に戻る」、下に「✓ この料理にする／‹ 4皿に戻る」）
  run(`handleDailyAction("life-swap-detail",{recipe:${JSON.stringify(ids[1])}})`);
  assert.equal(run("state.view"), "recipe");
  let detail = run("renderRecipeDetail()");
  assert.match(detail, /data-action="life-swap-back">‹ 4皿に戻る[\s\S]*swap-pickbar[\s\S]*data-action="life-choose"[\s\S]*✓ この料理にする[\s\S]*life-swap-back/);
  assert.ok(!detail.includes("life-place-open"), "not the usual 「献立に入れる」");
  // 戻ると4皿（パスなどはそのまま）
  run(`handleDailyAction("life-swap-back",{})`);
  assert.equal(run("state.view"), "plan");
  assert.equal(run("swapDate"), run("addDays(today(),1)"));
  // もう一度開いて決める → 献立の画面へ
  run(`handleDailyAction("life-swap-detail",{recipe:${JSON.stringify(ids[1])}})`);
  run(`handleDailyAction("life-choose",{recipe:${JSON.stringify(ids[1])},date:addDays(today(),1)})`);
  assert.equal(run("state.planOverrides[addDays(today(),1)]"), ids[1]);
  assert.equal(run("swapDate"), "");
  assert.equal(run("state.view"), "plan");
  // ふつうにレシピを開いた時は、いつもの画面
  run(`handleDailyAction("life-recipe-open",{recipe:${JSON.stringify(ids[1])}})`);
  assert.ok(run("renderRecipeDetail()").includes("life-place-open"));
});

test("今夜の4皿 §64-2 消去法: ✕ swaps one card in place, what was removed is pushed back for now, and it can be undone", () => {
  const run = app();
  run(`state.onboarded=true;state.rhythm=null;swapDate=addDays(today(),1)`);
  const ids = () => [...run("renderSwapChoices()").matchAll(/data-action="life-swap-detail" data-recipe="([^"]+)"/g)].map((m) => m[1]);
  const before = ids();
  assert.match(run("renderSwapChoices()"), /swap-bubble">食べたくないのは「✕ パス」してね/);
  run(`handleDailyAction("life-swap-remove",{recipe:${JSON.stringify(before[2])}})`);
  const after = ids();
  assert.equal(after.length, 4);
  assert.deepEqual([after[0], after[1], after[3]], [before[0], before[1], before[3]], "the other three stay where they are");
  assert.ok(!before.includes(after[2]), "a new dish in the same place");
  assert.deepEqual(ids(), after, "the same when drawn again");
  // 日によって先にパスした1品が魚になる。次の2品だけで判定する。
  run(`handleDailyAction("life-swap-undo",{})`);
  assert.equal(run("swapRemoved.length"), 0);
  // 魚を2品消すと「🙅 少なめに：🐟 魚」。並ぶ料理から魚が外れる
  // 魚だけが共通の2品。「こってり」「ピリ辛」も共通だとそちらが少なめになり、主食（おかず・丼）まで同じだと
  // 「魚か、おかずか分からない」で少なめにしないので、主食の違う2品を選ぶ（2026-11-14 に最初の48品を作り直した）
  const fish = JSON.parse(run(`(() => {
    const list = swapCandidates().ok.filter((x) => Lifestyle.traits(x.r).protein === "fish" && !["rich", "spicy"].some((t) => Lifestyle.tags(x.r).includes(t)));
    const a = list[0], b = list.find((x) => Lifestyle.traits(x.r).staple !== Lifestyle.traits(a.r).staple);
    return JSON.stringify([a.r.id, b.r.id]);
  })()`));
  fish.forEach((id) => run(`handleDailyAction("life-swap-remove",{recipe:${JSON.stringify(id)}})`));
  const html = run("renderSwapChoices()");
  assert.match(html, /少なめ：<\/span><button[^>]*data-action="life-swap-unlearn" data-key="g:fish"[^>]*>魚 ✕/, "少なめ：[魚 ✕]");
  assert.match(html, /swap-bubble">魚の気分じゃないんだね/, "よはく says it for you");
  const isFish = (id) => run(`Lifestyle.traits(allDinnerRecipes().find((r) => r.id === ${JSON.stringify(id)})).protein`) === "fish";
  // 残している料理は動かさない。次にパスした枠に入る料理から、魚を後ろへ（Codex review #234）
  const keep = ids();
  run(`handleDailyAction("life-swap-remove",{recipe:${JSON.stringify(keep[0])}})`);
  const now = ids();
  assert.deepEqual(now.slice(1), keep.slice(1), "the other three stay");
  assert.ok(!isFish(now[0]), "the new one is not fish");
  // 「🐟 魚 ✕」で、魚は数えない（戻せる）
  run(`handleDailyAction("life-swap-unlearn",{key:"g:fish"})`);
  assert.doesNotMatch(run("renderSwapChoices()"), /data-key="g:fish"/);
  // ↩ 1つ戻す
  const n = run("swapRemoved.length");
  run(`handleDailyAction("life-swap-undo",{})`);
  assert.equal(run("swapRemoved.length"), n - 1);
  // 好みとしては残さない（ごはん方針・記録は変わらない）
  assert.equal(run("JSON.stringify(state.tasteProfile?.decisions || {})"), "{}");
  // 4皿とも消す
  const four = ids();
  run(`handleDailyAction("life-swap-remove-all",{})`);
  assert.ok(ids().every((id) => !four.includes(id)), "four new ones");
  assert.ok(run(`JSON.stringify(state.experienceEvents.map((e) => e.name))`).includes("swap_removed"));
});

test("今夜の4皿 (§64): one card per dish name, an honest end (only what was loaded), and the plan card shows one reason badge", () => {
  const run = app();
  run(`state.onboarded=true;state.rhythm=null;swapDate=addDays(today(),1)`);
  const seen = [];
  for (let i = 0; i < 80; i += 1) {
    const page = [...run("renderSwapChoices()").matchAll(/data-action="life-swap-detail" data-recipe="([^"]+)"/g)].map((m) => m[1]);
    if (!page.length) break;
    seen.push(...page.filter((id) => !seen.includes(id)));
    run(`handleDailyAction("life-swap-remove-all",{})`);
  }
  assert.match(run("renderSwapChoices()"), /読み込み済みの候補はここまで/);
  const parents = seen.map((id) => run(`parentKeyOf(allDinnerRecipes().find((r) => r.id === ${JSON.stringify(id)}))`)).filter(Boolean);
  assert.equal(new Set(parents).size, parents.length, "no dish name twice");
  assert.match(run(`planBadge({ candidate: { repeat: { reason: "ふたりの好物・8日ぶり" } } })`), /😋 好物/);
  assert.equal(run(`planBadge({ candidate: { chosen: true } })`), "");
});

test("今夜の4皿 §64-2 (第3回): 「🔄 別の4皿」 learns nothing, 「魚の丼」 alone is not read as 魚 or 丼, 鶏 does not push 豚 down as much, a 🐟 mood stops 魚 少なめ", () => {
  const run = app();
  run(`state.onboarded=true;state.rhythm=null;swapDate=addDays(today(),1)`);
  run(`handleDailyAction("life-swap-remove-all",{})`);
  assert.doesNotMatch(run("renderSwapChoices()"), /life-swap-unlearn/, "no 少なめ from a bulk change");
  assert.match(run("renderSwapChoices()"), /ぜんぶちがった？[\s\S]*↩ 戻す/);
  // 魚の丼だけを2品パス → 魚か丼か分からないので、どちらも「少なめ」に出さない
  run(`swapRemoved=[]`);
  const pair = JSON.parse(run(`JSON.stringify(allDinnerRecipes().filter((r) => { const t = Lifestyle.traits(r); return t.protein === "fish" && t.staple === "rice"; }).slice(0, 2).map((r) => r.id))`));
  assert.equal(pair.length, 2, "two fish rice bowls in the starters");
  pair.forEach((id) => run(`swapRemoved.push({ id: ${JSON.stringify(id)}, bulk: false })`));
  const ev = `swapEvidence(swapRemoved.map((e) => allDinnerRecipes().find((r) => r.id === e.id)))`;
  assert.ok(run(`${ev}.unsure.has("g:fish") && ${ev}.unsure.has("s:rice")`));
  assert.deepEqual(JSON.parse(run(`JSON.stringify(swapLearned(${ev}))`)), []);
  // 鶏を1品パス：鶏の料理は、豚の料理よりずっと後ろへ（「肉」で二重に足さない）
  const chicken = run(`allDinnerRecipes().filter((r) => Lifestyle.tags(r).includes("chicken"))[0].id`);
  run(`swapRemoved=[{ id: ${JSON.stringify(chicken)}, bulk: false }]`);
  const pen = (tag) => Number(run(`(() => { const e = ${ev}; const r = allDinnerRecipes().find((x) => x.id !== ${JSON.stringify(chicken)} && Lifestyle.tags(x).includes("${tag}") && !Lifestyle.tags(x).includes("chicken") === ("${tag}" !== "chicken") && Lifestyle.traits(x).staple === Lifestyle.traits(allDinnerRecipes().find((y) => y.id === ${JSON.stringify(chicken)})).staple); return r ? swapPenalty(r, e) : -1; })()`));
  const c = pen("chicken"), p = pen("pork");
  if (c >= 0 && p >= 0) assert.ok(c - p >= 1, `chicken ${c} vs pork ${p}`);
  // 気分の札で「🐟 魚」を選んでいたら、魚は「少なめ」にしない
  // 魚で、食べ方の形がちがう2品（魚の丼と魚の麺 など）→ 魚が理由とわかる
  const fish = JSON.parse(run(`JSON.stringify((() => { const f = allDinnerRecipes().filter((r) => Lifestyle.traits(r).protein === "fish"); const a = f[0]; const b = f.find((r) => Lifestyle.traits(r).staple !== Lifestyle.traits(a).staple); return [a.id, b.id]; })())`));
  run(`swapRemoved=${JSON.stringify(fish.map((id) => ({ id, bulk: false })))}`);
  assert.ok(run(`swapLearned(${ev}).includes("g:fish")`));
  run(`swapMood="fish"`);
  assert.ok(!run(`swapLearned(${ev}).includes("g:fish")`), "your own 🐟 choice wins");
});

test("2026-11-08: よはく says what you mean (a guess after one pass, sure after two, and when you take it back)", () => {
  const run = app();
  run(`state.onboarded=true;state.rhythm=null;swapDate=addDays(today(),1)`);
  const bubble = () => (run("renderSwapChoices()").match(/swap-bubble">([^<]+)</) || [])[1];
  assert.match(bubble(), /「✕ パス」してね/);
  const rich = JSON.parse(run(`JSON.stringify(swapCandidates().ok.filter((x) => Lifestyle.tags(x.r).includes("rich")).map((x) => x.r.id))`));
  assert.ok(rich.length >= 2, "two rich dishes in the starters");
  run(`handleDailyAction("life-swap-remove",{recipe:${JSON.stringify(rich[0])}})`);
  assert.match(bubble(), /じゃない気分かな？/, "a guess after one");
  run(`handleDailyAction("life-swap-remove",{recipe:${JSON.stringify(rich[1])}})`);
  const html = run("renderSwapChoices()");
  if (/data-key="t:rich"/.test(html)) assert.match(bubble(), /こってりの気分じゃないんだね/);
  run(`handleDailyAction("life-swap-undo",{})`);
  assert.equal(bubble(), "戻したよ");
  run(`handleDailyAction("life-swap-mood",{mood:"quick"})`);
  assert.equal(bubble(), "15分以内だね。しぼったよ");
  assert.match(run("renderSwapChoices()"), /class="yohaku yohaku-\w+ swap-yohaku"/, "one よはく in the sheet");
});

test("review #234: passing a second card keeps the dish that came into the first card", () => {
  const run = app();
  run(`state.onboarded=true;state.rhythm=null;swapDate=addDays(today(),1)`);
  const ids = () => [...run("renderSwapChoices()").matchAll(/data-action="life-swap-detail" data-recipe="([^"]+)"/g)].map((m) => m[1]);
  const first = ids();
  run(`handleDailyAction("life-swap-remove",{recipe:${JSON.stringify(first[0])}})`);
  const a = ids();
  run(`handleDailyAction("life-swap-remove",{recipe:${JSON.stringify(a[3])}})`);
  const b = ids();
  assert.equal(b[0], a[0], "the dish that came in first stays");
  assert.deepEqual(b.slice(1, 3), a.slice(1, 3));
  assert.notEqual(b[3], a[3]);

});

test("review #234: a passed dish also rests when it sits in a saved automatic draft (not in a dish you chose yourself)", () => {
  const run = app();
  run(`state.onboarded=true;state.rhythm=null;state.family=["わたし"];state.me="わたし"`);
  const d1 = run("addDays(today(),1)"), d2 = run("addDays(today(),2)");
  // 2日後の自動提案を保存したことにする（ログイン中の captureAccountDrafts と同じ形）
  const draft = run(`dailyPlan().find((x) => x.date === ${JSON.stringify(d2)}).candidate.recipe.id`);
  run(`state.planDrafts = { [${JSON.stringify(d2)}]: clone(allDinnerRecipes().find((r) => r.id === ${JSON.stringify(draft)})) }`);
  assert.equal(run(`dailyPlan().find((x) => x.date === ${JSON.stringify(d2)}).candidate.recipe.id`), draft);
  run(`handleDailyAction("life-swap",{date:${JSON.stringify(d1)}})`);
  run(`handleDailyAction("life-swap-remove",{recipe:${JSON.stringify(draft)}})`);
  run(`handleDailyAction("life-close-swap",{})`);
  assert.notEqual(run(`dailyPlan().find((x) => x.date === ${JSON.stringify(d2)}).candidate?.recipe.id`), draft, "the draft does not keep it");
  // 自分で選んだ日は、そのまま
  run(`state.planOverrides[${JSON.stringify(d2)}] = ${JSON.stringify(draft)}`);
  assert.equal(run(`dailyPlan().find((x) => x.date === ${JSON.stringify(d2)}).candidate.recipe.id`), draft);
});

test("今夜の4皿 §64-3 (ユーザーの判断 B): a passed dish rests 3 days in the automatic plan; 少なめ on 3 different days asks once; the answer can be undone", () => {
  const run = app();
  run(`state.onboarded=true;state.rhythm=null;state.family=["わたし"];state.me="わたし"`);
  const d = run("addDays(today(),1)");
  run(`handleDailyAction("life-swap",{date:${JSON.stringify(d)}})`);
  const autoIds = () => JSON.parse(run(`JSON.stringify(dailyPlan().filter((x) => x.candidate && !x.slot).map((x) => x.candidate.recipe.id))`));
  // 自動の献立に入っている料理をパスすると、閉じたあと3日はほかの日にも自動では出ない
  const target = autoIds().find((id) => run(`swapCurrentIds().includes(${JSON.stringify(id)})`)) || run("swapCurrentIds()[0]");
  run(`handleDailyAction("life-swap-remove",{recipe:${JSON.stringify(target)}})`);
  run(`handleDailyAction("life-close-swap",{})`);
  assert.equal(run(`state.passMemo.rests[${JSON.stringify(target)}]`), run("addDays(today(),3)"));
  assert.ok(!autoIds().includes(target), "not in the automatic plan for now");
  // 「少なめ」が別の日に3回 → 今日の画面で1回だけ聞く
  run(`state.passMemo.log = { "g:fish": [addDays(today(),-20), addDays(today(),-9), today()] }`);
  let todo = run("renderRecordTools()");
  assert.match(todo, /3回、<b>🐟 魚<\/b>をパスしました。献立でも少なめにしますか？/);
  run(`handleDailyAction("life-pass-ask",{key:"g:fish",answer:"less"})`);
  assert.equal(run(`state.passMemo.asked["g:fish"].answer`), "less");
  assert.doesNotMatch(run("renderRecordTools()"), /少なめにしますか/, "asked once");
  const fishDish = run(`allDinnerRecipes().find((r) => Lifestyle.traits(r).protein === "fish").id`);
  assert.equal(Number(run(`passLessOf(allDinnerRecipes().find((r) => r.id === ${JSON.stringify(fishDish)}))`)), 6);
  assert.match(run("renderStarterSettings()"), /少なめにしている：<b>🐟 魚<\/b>[\s\S]*life-pass-unless/);
  run(`handleDailyAction("life-pass-unless",{})`);
  assert.equal(run(`passLessOf(allDinnerRecipes().find((r) => r.id === ${JSON.stringify(fishDish)}))`), 0);
  // 2回では聞かない・古い日は数えない
  run(`state.passMemo.asked = {}; state.passMemo.log = { "s:noodle": [addDays(today(),-40), addDays(today(),-3), today()] }`);
  assert.doesNotMatch(run("renderRecordTools()"), /少なめにしますか/);
  // 端末の中だけ（家族の同期に入れない）
  assert.ok(!run("JSON.stringify(buildSyncPayload())").includes("passMemo"));
});

test("cooking skill (2026-10-28): just pick a ★ — no XP, levels, badges or exams; clearing goes back to the plain order", () => {
  const run = app();
  run('state.onboarded=true');
  let html = run("renderSkillSettings()");
  assert.ok(!/lv-badge|バッジ|昇級|XP|経験値/.test(html), "no game parts");
  assert.ok(html.includes("life-quick-skill") && html.includes("豆知識クイズ"), "pick a ★, or play the quiz");
  run('handleDailyAction("life-quick-skill",{level:"2"})');
  assert.deepEqual(JSON.parse(run("JSON.stringify([state.skillProfile.level,state.skillProfile.diagnosed,dailyProfile().skillLevel])")), [2, false, 2]);
  assert.match(run("renderSkillSettings()"), /data-level="2" aria-pressed="true"/);
  run('handleDailyAction("life-skill-clear",{})');
  assert.equal(run("state.skillProfile"), null);
  assert.equal(run("dailyProfile().skillLevel"), 0);
  // 「作った」のあとに経験値の表示はない
  assert.equal(run("typeof celebrateCook"), "undefined");
});

test("rhythm: starting mid-block begins at the next whole block; days before it are 'いつもどおり'", () => {
  const run = app();
  run('state.onboarded=true;handleDailyAction("life-rhythm",{preset:"3day"})');
  const from = run("state.rhythm.startFrom");
  assert.ok(from >= run("today()"), "starts today or later");
  assert.ok(run(`currentBlocks()[0].start === "${from}"`));
  assert.ok(run(`currentBlocks()[0].shopAt > localStamp(new Date())`), "its shopping time is still ahead");
  const pre = JSON.parse(run("JSON.stringify(dailyPlan().filter(d=>d.date<state.rhythm.startFrom).map(d=>!!d.prestart))"));
  assert.ok(pre.every(Boolean));
  run('confirmDaily({date:today()},Lifestyle.curated[0]);handleDailyAction("life-rhythm",{preset:"week"})');
  assert.equal(run("state.rhythm.startFrom"), "", "already-decided meals keep the rhythm starting now");
});

test("persona: plain-language features, one per answered axis", () => {
  const P = require("../dinner-persona.js");
  const answers = P.questions.map((q) => ({ id: q.id, choice: q.leftScore < 0 ? "left" : "right" }));
  const r = P.result(answers);
  assert.equal(r.features.length, 3);
  assert.ok(r.features.every(([icon, text]) => icon && text.length <= 20));
  assert.ok(!/今夜|今日の気分/.test(JSON.stringify(P.characters)));
});

test("hidden starter recipes leave the list and the planner; bulk delete removes recipes and their records", () => {
  const run = app();
  run(`state.onboarded=true; state.recipes=[{...clone(Lifestyle.curated[0]),id:"own1",curated:undefined,mealType:"dinner"},{...clone(Lifestyle.curated[1]),id:"own2",curated:undefined,mealType:"dinner"}];
    state.evaluations=[{id:"e1",recipeId:"own1",cookedAt:today(),familyRepeatCycles:{}}];
    state.starterPref=normalizeStarterPref({hidden:["${L.curated[5].id}", 3, "${L.curated[5].id}"]});`);
  assert.equal(run("JSON.stringify(state.starterPref.hidden)"), JSON.stringify([L.curated[5].id]));
  assert.equal(run(`allDinnerRecipes().some((r)=>r.id==="${L.curated[5].id}")`), false);
  assert.equal(run(`starterRecipeList().some((r)=>r.id==="${L.curated[5].id}")`), false);
  run(`removeRecipes(["own1"])`);
  assert.equal(run("state.recipes.map((r)=>r.id).join()"), "own2");
  assert.equal(run("state.evaluations.length"), 0);
  assert.ok(run("!!state.tombstones.recipes.own1 && !!state.tombstones.evaluations.e1"));
});

test("the first-run funnel (2026-11-15): eight screens — people, who eats, foods to avoid, time, meal shape, rhythm, dishes, result — and it ends on real facts", () => {
  const run = app();
  const key = () => run("FUNNEL[state.onboardingDraft.quickSetupIndex]");
  assert.deepEqual(JSON.parse(run("JSON.stringify(FUNNEL)")), [0, "eaters", 4, 3, "shape", 1, "picks", "result"]);
  run(`handleDailyAction("life-quick",{})`);
  assert.equal(key(), 0, "how many people first");
  run(`handleDailyAction("life-servings",{count:"4"})`);
  assert.equal(key(), "eaters");
  run(`handleDailyAction("life-eater",{value:"partner"}); handleDailyAction("life-eater",{value:"kids"}); handleDailyAction("life-quick-next",{})`);
  assert.equal(key(), 4, "then foods to avoid");
  run(`state.onboardingDraft.restrictions=["えび"]; handleDailyAction("life-quick-next",{})`);
  assert.equal(key(), 3, "then the weeknight time (no kitchen tools, no skill)");
  run(`handleDailyAction("life-minutes",{minutes:"45"}); handleDailyAction("life-quick-next",{})`);
  assert.equal(key(), "shape", "then the usual shape of dinner");
  assert.ok(/おかず＋ごはん/.test(run("renderFunnelStep('shape')[1]")));
  run(`handleDailyAction("life-shape",{value:"okazu"})`);
  assert.equal(key(), 1, "a tap moves on to the rhythm");
  run(`handleDailyAction("life-quick-next",{})`);
  assert.equal(run("state.rhythm.preset"), "weekday", "the rhythm starts on weekdays");
  assert.equal(key(), "picks", "then the dishes to try");
  run(`handleDailyAction("life-quick-next",{}); state = normalizeState(JSON.parse(JSON.stringify(state))); saveState=()=>{};render=()=>{};`);
  assert.equal(key(), "result", "a reload keeps the place");
  const lines = JSON.parse(run("JSON.stringify(resultLines(state.onboardingDraft))"));
  assert.deepEqual(lines.slice(0, 5), ["🍽 4人分（パートナー・子どもと）", "🚫 えびは入れない", "⏱ 平日 45分以内", "🍚 いつもの形：おかず＋ごはん", "🍳 基本の道具"]);
  assert.ok(!lines.some((l) => /しています/.test(l)), "no pretending to work");
  assert.equal(run("renderFunnelStep('result')[1].includes('life-finish')"), true);
  run(`handleDailyAction("life-finish",{})`);
  assert.equal(run("state.onboarded"), true);
  assert.equal(run("state.servingCount"), 4);
  assert.equal(run("state.foodProfile.mealShape"), "okazu", "the shape is kept for the plan");
  assert.equal(run("state.view"), "plan", "no saved policy: the plan");
  assert.ok(/料理の腕前|ごはん方針/.test(run("renderRecordTools()")), "skill and policy are optional in records, one at a time");
});

test("first-run funnel: people part-way through an older order continue on the same (or next remaining) screen, once", () => {
  const run = app();
  const at = (list, oldKey, v) => {
    run(`state.onboardingDraft = Lifestyle.profile({ quickSetupIndex: ${list}.indexOf(${JSON.stringify(oldKey)}) })${v ? `; state.onboardingDraft.funnelV = ${v}` : ""}; state.onboardingDraft = normalizeState(JSON.parse(JSON.stringify(state))).onboardingDraft;`);
    return run("FUNNEL[profileDraft().quickSetupIndex]");
  };
  // 21段階（funnelV なし）
  assert.equal(at("FUNNEL_V1", "pain"), 0);
  assert.equal(at("FUNNEL_V1", "eaters"), "eaters");
  assert.equal(at("FUNNEL_V1", "chains"), 1, "the dinner-type steps (then the talk) move on to the rhythm");
  assert.equal(at("FUNNEL_V1", "remind"), "result");
  assert.equal(at("FUNNEL_V1", 3), 3);
  assert.equal(at("FUNNEL_V1", "building"), "result");
  // 15画面（funnelV 2）
  assert.equal(at("FUNNEL_V2", "equipment", 2), 3, "kitchen tools → the time");
  assert.equal(at("FUNNEL_V2", 2, 2), 1, "skill → the rhythm");
  assert.equal(at("FUNNEL_V2", "talk", 2), 1);
  assert.equal(at("FUNNEL_V2", "loss", 2), 1);
  assert.equal(at("FUNNEL_V2", "goal", 2), 1);
  assert.equal(at("FUNNEL_V2", "picks", 2), "picks");
  assert.equal(at("FUNNEL_V2", "remind", 2), "result");
  // 7画面（funnelV 3）：同じ画面のまま（形の画面は、時間より後ろにいる人には出ない）
  assert.equal(at("FUNNEL_V3", 3, 3), 3);
  assert.equal(at("FUNNEL_V3", 1, 3), 1);
  assert.equal(at("FUNNEL_V3", "picks", 3), "picks");
  // 移し替えは一度だけ
  run(`state.onboardingDraft = Lifestyle.profile({ quickSetupIndex: FUNNEL_V2.indexOf("talk") }); state.onboardingDraft.funnelV = 2; profileDraft(); handleDailyAction("life-quick-next",{}); state = normalizeState(JSON.parse(JSON.stringify(state))); saveState=()=>{};render=()=>{};`);
  assert.equal(run("FUNNEL[profileDraft().quickSetupIndex]"), "picks");
  assert.equal(run("state.onboardingDraft.funnelV"), 4);
});

test("the policy talk (no longer in the first run) can still be started and finished from today", () => {
  const run = app();
  run(`handleDailyAction("life-quick",{}); state.onboardingDraft.quickSetupIndex = FUNNEL.indexOf("result"); handleDailyAction("life-finish",{})`);
  assert.equal(run("talkInFunnel()"), false);
  // 追加の質問は一度に1つ：腕前（スキル）を決めると、次はごはん方針。
  run(`state.skillProfile = { level: 2, growth: "steady", diagnosed: false }`);
  assert.ok(run("renderRecordTools()").includes("ごはん方針"));
});

test("the dinner type (no longer in the first run) still scores the same", () => {
  const run = app();
  run(`handleDailyAction("life-quick",{})`);
  run(`handleDailyAction("life-ratio",{part:"wd",kind:"out",delta:"1"}); handleDailyAction("life-ratio",{part:"we",kind:"deli",delta:"1"})`);
  assert.equal(run("JSON.stringify(partOf(state.onboardingDraft,'wd'))"), JSON.stringify({ self: 2, out: 2, take: 1, deli: 0 }), "weekdays stay 5: more eating out comes from cooking");
  assert.equal(run("JSON.stringify(ratioOf(state.onboardingDraft))"), JSON.stringify({ self: 2, out: 3, take: 1, deli: 1 }), "together, 7 nights");
  run(`handleDailyAction("life-staple",{value:"rice"}); handleDailyAction("life-staple",{value:"noodle"}); ["ichiran","ohsho","sukiya","mcd"].forEach((value) => handleDailyAction("life-chain",{value})); handleDailyAction("life-priority",{value:"fast"})`);
  assert.equal(run("state.onboardingDraft.chains.join()"), "ichiran,ohsho,sukiya", "three shops at most");
  assert.equal(run("cookTypeOf(state.onboardingDraft).code"), "CKQ");
  assert.match(run("renderCookTypeCard(cookTypeOf(state.onboardingDraft))"), /cs-grade g-[SABCDEFG]/);
  // お店からの系統の推し量りはやめた（2026-10-28。好きな味は料理名の写真12枚に一本化）。
  assert.equal(run("typeof chainTastes"), "undefined");
  assert.equal(run("[combinedSkill(3, 4), combinedSkill(2, null), combinedSkill(null, 5)].join()"), "4,2,5");
});

test("the paywall: yearly by default, a free trial of the odd days plus two weeks from Monday, closing just closes", () => {
  const run = app();
  run(`state.onboarded = true; state.foodProfile = Lifestyle.profile({ servings: 2, completed: true, goal: "time" }); openPaywall()`);
  assert.equal(run("paywall.plan"), "year", "the yearly plan is chosen by default");
  assert.equal(run("JSON.stringify(trialPlan('2026-09-30'))"), JSON.stringify({ start: "2026-10-05", end: "2026-10-18", notify: "2026-10-16", charge: "2026-10-19" }), "Wednesday: the rest of the week, then Mon 10/5 for two weeks");
  assert.equal(run("trialPlan('2026-10-05').start"), "2026-10-05", "a Monday starts the two weeks that day");
  assert.match(run("renderPaywall()"), /まるごと2週間/);
  run(`handleDailyAction("life-pay-close",{})`);
  assert.equal(run("paywall"), null);
});

test("trend recipes: ranked by chosen dishes, saved when planned, removed after their 28 days", () => {
  const run = app();
  run(`state.onboarded = true; state.foodProfile = Lifestyle.profile({ servings: 2, completed: true });
    const item = (id, title, ing, days) => ({ videoId: id, title, videoUrl: "https://www.youtube.com/watch?v=" + id, expiresAt: new Date(Date.now() + days * 86400000).toISOString(), ingredients: ing.map((name) => ({ name, amount: "適量" })), steps: ["切る", "焼く"], planning: { minutes: 15, equipment: ["フライパン"], tastes: ["和風"] } });
    discover = { trends: [item("aaaaaaaaaaa", "豚こま焼き", ["豚こま", "玉ねぎ", "しょうゆ"], 10), item("bbbbbbbbbbb", "鮭のムニエル", ["鮭", "バター", "小麦粉"], 10), item("ccccccccccc", "古い人気", ["鶏肉", "塩", "油"], -1)], popular: [], savedAt: new Date().toISOString() };
    state.tasteSeeds = [Lifestyle.traits({ title: "鮭の塩焼き", ingredients: [{ name: "鮭" }] })];`);
  assert.equal(run("discoverRecipes().length"), 2, "expired trends are dropped");
  assert.equal(run("rankByTaste(discoverRecipes())[0].title"), "鮭のムニエル", "closest to the chosen dishes first");
  run(`confirmDaily({ date: today() }, discoverRecipes()[0])`);
  assert.equal(run("state.mealSlots[today()].recipe.discover"), undefined, "a planned trend becomes the user's own recipe");
  assert.equal(run("state.recipes.length"), 1);
  assert.equal(run("discoverRecipes().length"), 1, "and leaves the suggestions");
});

test("trend recipes are listed unless they contain avoided foods, even when time or checks would keep them out of the plan", () => {
  const run = app();
  run(`state.onboarded = true; state.foodProfile = Lifestyle.profile({ servings: 2, completed: true, restrictions: ["卵"], weekdayMinutes: 10 });
    const item = (id, title, ing) => ({ videoId: id, title, videoUrl: "https://www.youtube.com/watch?v=" + id, expiresAt: new Date(Date.now() + 86400000 * 5).toISOString(), ingredients: ing.map((name) => ({ name, amount: "適量" })), steps: ["切る", "焼く"], planning: { minutes: 30, equipment: ["フライパン"], tastes: ["和風"] } });
    discover = { trends: [item("aaaaaaaaaaa", "豚の生姜焼き", ["豚こま", "しょうが", "しょうゆ"]), item("bbbbbbbbbbb", "ふわとろ卵丼", ["卵", "ごはん", "だし"])], popular: [], savedAt: new Date().toISOString() };`);
  assert.equal(run("starterRecipeList().filter((r) => r.discover).map((r) => r.title).join()"), "豚の生姜焼き");
});

test("reason: meat two days running → fish, said in one line", () => {
  const meat = { id: "m", title: "豚のしょうが焼き", ingredients: [{ name: "豚こま" }] };
  const fish = { id: "f", title: "鮭のムニエル", ingredients: [{ name: "生鮭" }] };
  const tl = [{ date: addDays(start, -1), recipe: meat }, { date: addDays(start, -2), recipe: { ...meat, id: "m2", title: "鶏の照り焼き" } }];
  assert.equal(L.rotation(fish, start, tl, gap).reason, "肉続き → 魚");
  assert.equal(L.rotation(fish, start, tl.slice(0, 1), gap).reason, "昨日は肉 → 魚");
});

test("reason: season adds a small nudge and a short label", () => {
  const dish = { title: "さんまの塩焼き", ingredients: [{ name: "さんま" }] };
  assert.deepEqual(L.season(dish, "2026-10-01"), { score: 2, reason: "🍂 旬のさんま" });
  assert.equal(L.season(dish, "2026-05-01").reason, "");
  assert.equal(L.season({ ingredients: [{ name: "冷凍かぼちゃ" }] }, "2026-10-01").reason, "");
  assert.equal(L.season({ ingredients: [{ name: "片栗粉" }] }, "2026-10-01").reason, "");
});

test("insights: shows how many more ratings are needed, then per-person likes, staples and exclusions", () => {
  const R = {
    a: { id: "a", title: "ざるうどん", ingredients: [{ name: "うどん" }] },
    b: { id: "b", title: "焼きそば", ingredients: [{ name: "中華麺" }, { name: "豚こま" }] },
    c: { id: "c", title: "鮭の塩焼き", ingredients: [{ name: "生鮭" }] },
    d: { id: "d", title: "ゴーヤチャンプルー", ingredients: [{ name: "ゴーヤ" }] },
  };
  const ev = (recipeId, day, cycles) => ({ recipeId, cookedAt: `2026-09-${day}`, familyRepeatCycles: cycles });
  const family = ["パパ", "ママ"];
  const few = L.insights({ evaluations: [ev("a", "01", { パパ: "weekly", ママ: "monthly" })], recipeOf: (id) => R[id], family });
  assert.equal(few.left, 2);
  const evaluations = [
    ev("a", "01", { パパ: "weekly", ママ: "monthly" }),
    ev("b", "03", { パパ: "tomorrow", ママ: "twice_month" }),
    ev("c", "05", { パパ: "weekly", ママ: "weekly" }),
    ev("c", "12", { パパ: "weekly", ママ: "weekly" }),
    ev("d", "07", { パパ: "monthly", ママ: "never" }),
  ];
  const texts = L.insights({ evaluations, recipeOf: (id) => R[id], family }).items.map((x) => x.text);
  assert.deepEqual(texts, ["🍜 パパは麺が好き", "🏆 ふたりの定番：鮭の塩焼き", "🙅 1品は献立に出しません"]);
});

test("a dish the user decided on goes into that day even when it misses the conditions", () => {
  const long = { id: "mine-long", title: "じっくり煮込みカレー", mealType: "dinner", ingredients: [{ name: "牛肉" }], steps: ["煮込む"], planning: { minutes: 120, easy: false, equipment: ["鍋"], tasks: [], conditionsConfirmed: true, ingredientsVerified: true } };
  const recipes = [...L.curated, long];
  const profile = L.profile({ restrictions: ["牛肉"] });
  assert.equal(L.fit(long, profile, start).ok, false);
  const plan = L.propose({ recipes, profile, start, length: 3, addDays, overrides: { [addDays(start, 1)]: long.id } });
  const day = plan[1];
  assert.equal(day.candidate.recipe.id, long.id);
  assert.equal(day.candidate.forced, true);
  assert.equal(day.candidate.chosen, true);
  assert.equal(day.candidate.warn, "⚠ 避けたい食材あり");
  assert.ok(!plan.filter((d, i) => i !== 1).some((d) => d.candidate?.recipe.id === long.id));
});

test("insights: a half-finished rating (only one person so far) still counts", () => {
  const R = { a: { id: "a", title: "ざるうどん", ingredients: [{ name: "うどん" }] }, b: { id: "b", title: "焼きそば", ingredients: [{ name: "中華麺" }] }, c: { id: "c", title: "鮭の塩焼き", ingredients: [{ name: "生鮭" }] } };
  const ev = (recipeId, cycles) => ({ recipeId, cookedAt: "2026-09-01", preferencePending: true, familyRepeatCycles: cycles });
  const out = L.insights({ evaluations: [ev("a", { パパ: "weekly" }), ev("b", { パパ: "weekly" }), ev("c", { パパ: "monthly" })], recipeOf: (id) => R[id], family: ["パパ", "ママ"] });
  assert.equal(out.left, 0);
  assert.deepEqual(out.items.map((x) => x.text), ["🍜 パパは麺が好き"]);
});

test("round review waits while tonight's dish is still ahead, and lists every dish of the round together", () => {
  const run = app();
  run('state.family=["パパ","ママ"];[-2,-1].forEach((k,i)=>{const d=addDays(today(),k);confirmDaily({date:d},Lifestyle.curated[i+1]);dailyRecord(state.mealSlots[d]);});confirmDaily({date:today()},Lifestyle.curated[5])');
  assert.equal(run('reviewDue()'), false, "tonight is still to cook");
  assert.ok(run('renderRoundReview({where:"plan"})').includes("前回の2品"));
  run('dailyRecord(state.mealSlots[today()])');
  assert.equal(run('reviewDue()'), true);
  const html = run('renderRoundReview()');
  assert.equal((html.match(/class="rv-row"/g) || []).length, 3);
  assert.ok(html.includes('data-member="パパ" aria-selected="true"'));
});

test("servings are read from 二人分・材料（2人）, ignoring nutrition lines; the picker shows 1〜4", () => {
  const run = app();
  assert.equal(run('detectSourceServings("1人分あたり 420kcal\\n【材料】（二人分）\\n豚バラ")'), 2);
  assert.equal(run('detectSourceServings("材料（2人）")'), 2);
  assert.equal(run('detectSourceServings("カロリー（1人分）450kcal")'), null);
  run('state.draft.sourceServings=null');
  const html = run('renderSourceServingsPicker()');
  assert.ok(html.includes('data-count="4"') && !html.includes('data-count="5"'));
  run('state.draft.sourceServings=6');
  assert.ok(run('renderSourceServingsPicker()').includes('data-count="6"'));
});

test("cook mode: step times become timer buttons, but 8分目 and 3分の1 do not", () => {
  const run = app();
  const t = (s) => JSON.parse(run(`JSON.stringify(CookMode.timesIn(${JSON.stringify(s)}))`));
  assert.deepEqual(t("中火で8分焼く"), [480]);
  assert.deepEqual(t("30秒レンジにかける"), [30]);
  assert.deepEqual(t("1分30秒ゆでる"), [90]);
  assert.deepEqual(t("5〜6分煮る"), [300]);
  assert.deepEqual(t("２分半蒸す"), [150]);
  assert.deepEqual(t("1時間漬ける"), [3600]);
  assert.deepEqual(t("水を8分目まで入れ、大根は3分の1を使う"), []);
  assert.deepEqual(t("4等分に切る"), []);
  const html = run('CookMode.stepHtml("<b>中火で8分</b>焼く")');
  assert.ok(html.includes('data-cook-timer="480"'));
  assert.ok(html.includes("&lt;b&gt;"), "step text stays escaped");
});

test("cook: sauce ingredients group by A/☆ or the AI's group, and each step lists what it uses", () => {
  const run = app();
  const ings = [
    { name: "豚こま切れ肉", amount: "200g" }, { name: "キャベツ", amount: "1/4個" }, { name: "サラダ油", amount: "大さじ1" },
    { name: "Aしょうゆ", amount: "大さじ2" }, { name: "(A)みりん", amount: "大さじ2" }, { name: "砂糖", amount: "小さじ1", group: "A" },
    { name: "塩", amount: "少々" }, { name: "水", amount: "100ml" },
  ];
  const J = (code) => JSON.parse(run(`JSON.stringify(${code})`));
  const g = J(`CookMode.groupsOf(${JSON.stringify(ings)}).map(x=>[x.name,x.group])`);
  assert.deepEqual(g.slice(3, 6), [["しょうゆ", "A"], ["みりん", "A"], ["砂糖", "A"]]);
  const uses = (step) => { const u = J(`CookMode.stepUses(${JSON.stringify(step)}, ${JSON.stringify(ings)})`); return [u.items.map((x) => x.name), u.groups.map((x) => x.group)]; };
  assert.deepEqual(uses("フライパンにサラダ油を熱し、豚肉を炒める"), [["豚こま切れ肉", "サラダ油"], []]);
  assert.deepEqual(uses("キャベツを加え、Aを回し入れる"), [["キャベツ"], ["A"]]);
  assert.deepEqual(uses("水気をきって、塩で味をととのえる"), [["塩"], []], "水気 is not 水");
  const html = run(`CookMode.ingredientsHtml(${JSON.stringify(ings)}, (x) => x.amount)`);
  assert.ok(html.includes("🥣 A（合わせ調味料）"));
});

test("cook mode: each step loops from its time to the next step's time", () => {
  const run = app();
  run('CookMode.setRecipe({ title: "t", steps: ["a","b","c"], timesOf: () => [5, null, 40], ingredients: [] })');
  assert.deepEqual(JSON.parse(run("JSON.stringify(CookMode.segment(0))")), { start: 5, end: 40 });
  assert.equal(run("CookMode.segment(1)"), null);
  assert.deepEqual(JSON.parse(run("JSON.stringify(CookMode.segment(2))")), { start: 40, end: null });
});

test("家にある: seasonings and dry goods are kept as pantry items, fresh food only for this plan", () => {
  const k = (name, category) => L.keeps({ name, category });
  for (const n of ["しょうゆ", "中濃ソース", "ごま油", "片栗粉", "鶏ガラスープの素", "ツナ缶", "カレールウ", "乾燥わかめ", "おろしにんにく（チューブ）"]) assert.equal(k(n), true, n);
  for (const n of ["豚こま切れ肉", "塩鮭", "油揚げ", "卵", "キャベツ", "牛乳", "豆腐"]) assert.equal(k(n), false, n);
  assert.equal(k("白だし", "調味料"), true);
});

test("家にある on a seasoning remembers it as a pantry item; 買う on a pantry item marks it as run out; both can be undone", () => {
  const run = app();
  run('state.foodProfile=Lifestyle.profile({completed:true});confirmDaily({date:today()},{...Lifestyle.curated[2],ingredients:[{name:"しょうゆ",amount:"大さじ1",category:"調味料"},{name:"キャベツ",amount:"1/4個",category:"野菜"}]})');
  const id = (n) => run(`dailyShopping().find(i=>i.name==="${n}").id`);
  run(`handleDailyAction("life-shopping-status",{id:"${id("しょうゆ")}",status:"have"})`);
  assert.equal(run('dailyProfile().pantry["しょうゆ"]'), "have");
  assert.match(run("shopUndo.text"), /常備品/);
  run(`handleDailyAction("life-shopping-status",{id:"${id("キャベツ")}",status:"have"})`);
  assert.equal(run('dailyProfile().pantry["キャベツ"]'), undefined, "fresh food is only for this plan");
  run(`handleDailyAction("life-shopping-status",{id:"${id("しょうゆ")}",status:"buy"})`);
  assert.equal(run('dailyProfile().pantry["しょうゆ"]'), "none");
  run('handleDailyAction("life-shop-undo",{})');
  assert.equal(run('dailyProfile().pantry["しょうゆ"]'), "have");
});

test("latestRatings: a newer record rated by one person keeps the other person's earlier rating", () => {
  const ev = (recipeId, day, cycles, updatedAt = "") => ({ recipeId, cookedAt: `2026-09-${day}`, updatedAt, familyRepeatCycles: cycles });
  const rows = L.latestRatings([
    ev("a", "01", { パパ: "monthly", ママ: "weekly" }),
    ev("a", "10", { パパ: "tomorrow" }), // ママはまだ答えていない（未回答は低評価ではない）
    ev("a", "12", {}), // 作っただけ
    ev("b", "05", {}),
  ]);
  assert.deepEqual(rows.get("a").cycles, { パパ: "tomorrow", ママ: "weekly" });
  assert.deepEqual(rows.get("a").at, { パパ: "2026-09-10", ママ: "2026-09-01" });
  assert.equal(rows.has("b"), false, "a dish nobody rated has no row");
  // 同じ日の記録は、あとで直した方（updatedAt）を使う。
  const same = L.latestRatings([ev("c", "03", { ママ: "never" }, "2026-09-03T10:00:00Z"), ev("c", "03", { ママ: "weekly" }, "2026-09-03T21:00:00Z")]);
  assert.equal(same.get("c").cycles.ママ, "weekly");
  // 自分用のコピーと元の定番をまとめる。
  const merged = L.latestRatings([ev("starter-x", "01", { パパ: "weekly" }), ev("mine-x", "02", { ママ: "weekly" })], () => "x");
  assert.deepEqual(merged.get("x").cycles, { パパ: "weekly", ママ: "weekly" });
});

test("insights: the other person's earlier 'love' is not lost when a newer record is only half rated", () => {
  const R = { a: { id: "a", title: "鮭の塩焼き", ingredients: [{ name: "生鮭" }] }, b: { id: "b", title: "ざるうどん", ingredients: [{ name: "うどん" }] }, c: { id: "c", title: "焼きそば", ingredients: [{ name: "中華麺" }] } };
  const ev = (recipeId, day, cycles) => ({ recipeId, cookedAt: `2026-09-${day}`, familyRepeatCycles: cycles });
  const evaluations = [
    ev("a", "01", { パパ: "weekly", ママ: "weekly" }),
    ev("a", "08", { パパ: "weekly" }), // 新しい記録はパパだけ
    ev("b", "02", { パパ: "monthly", ママ: "monthly" }),
    ev("c", "03", { パパ: "monthly", ママ: "monthly" }),
  ];
  const texts = L.insights({ evaluations, recipeOf: (id) => R[id], family: ["パパ", "ママ"] }).items.map((x) => x.text);
  assert.ok(texts.includes("🏆 ふたりの定番：鮭の塩焼き"), texts.join(" / "));
});

test("recipeRatings (献立の周期) uses each person's own latest rating across copies of the dish", () => {
  const run = app();
  run(`state.family=["パパ","ママ"]; const r=Lifestyle.curated[0]; state.recipes=[{...r,id:"mine-1",starterId:r.id}];
    state.evaluations=[{id:"e1",recipeId:r.id,cookedAt:"2026-09-01",familyRepeatCycles:{パパ:"monthly",ママ:"weekly"}},{id:"e2",recipeId:"mine-1",cookedAt:"2026-09-10",familyRepeatCycles:{パパ:"tomorrow"}}];`);
  assert.equal(run(`JSON.stringify(recipeRatings(Lifestyle.curated[0]))`), JSON.stringify({ パパ: "tomorrow", ママ: "weekly" }));
  assert.equal(run(`bothLike(Lifestyle.curated[0])`), true);
});

test("review fix (PR 2a): saving the detailed settings does not jump to the first suggestion or replace a talk in progress", () => {
  const run = app();
  // 設定済みの人：方針を保存したことがあり、いまは続きの会話（味の質問）の途中
  run(`state.onboarded=true; state.view="settings";
    state.tasteProfile = ProfileTalk.snapshot(ProfileTalk.answer(ProfileTalk.empty(), { member: talkWho(), q: "hard", value: "clean", at: "2026-09-29T00:00:00Z" }), { member: talkWho(), at: "2026-09-29T00:00:01Z" });
    state.tasteProfile.session = { member: talkWho(), stage: "ask", confirmId: "", q: "taste", startedAt: "2026-09-30T00:00:00Z", updatedAt: "2026-09-30T00:00:00Z" };
    handleDailyAction("life-profile",{}); handleDailyAction("life-finish",{});`);
  assert.equal(run("state.view"), "plan", "the detailed settings save as before");
  assert.equal(run("state.tasteProfile.session.stage"), "ask", "the talk in progress is kept");
  assert.equal(run("state.tasteProfile.session.q"), "taste");
  // かんたん設定のやり直し（設定済みの人）でも出さない
  run(`state.tasteProfile.session = null; handleDailyAction("life-quick",{}); state.onboardingDraft.quickSetupIndex = FUNNEL.indexOf("result"); handleDailyAction("life-finish",{})`);
  assert.equal(run("state.view"), "plan");
  assert.equal(run("state.tasteProfile.session"), null);
});

test("review fix (PR 2a): the result screen states how many dishes were picked, not that all of them go into the first plan", () => {
  const run = app();
  run(`handleDailyAction("life-quick",{}); state.onboardingDraft.picks = Array.from({ length: 10 }, (_, i) => "p" + i);`);
  const lines = JSON.parse(run("JSON.stringify(resultLines(state.onboardingDraft))"));
  assert.ok(lines.includes("📌 気になる料理を10品選択済み"), lines.join(" / "));
  assert.ok(!lines.some((l) => /最初の献立に/.test(l)));
});

test("repeat sharing requires consent, omits names and ignores edits", () => {
  const run = app({ api: "https://example.invalid" });
  run(`const prefs = new Map(), sent = [];
    globalThis.localStorage = {getItem:k=>prefs.get(k),setItem:(k,v)=>prefs.set(k,v)};
    globalThis.fetch = (url, options) => { if (url.endsWith("/popular/event")) sent.push(JSON.parse(options.body)); };
    const dish = {id:"dish",title:"料理",videoUrl:"https://www.youtube.com/watch?v=abcdefghijk"};
    state.recipes=[dish]; state.family=["自分"];
    state.evaluations=[{id:"meal",recipeId:"dish",familyRepeatCycles:{},cookedAt:today()}];
    shareRepeat(dish,"weekly");`);
  assert.equal(run("sent.length"), 0);
  run(`handleDailyAction("life-share-repeat", {});
    if (!shareRepeatOn()) throw new Error("consent toggle did not persist");
    prefs.set("ripigochi-usage","off");shareRepeat(dish,"weekly");prefs.clear();
    prefs.set("ripigochi-share-repeat","on");prefs.set("ripigochi-share-stats","off");shareRepeat(dish,"weekly");
    prefs.delete("ripigochi-share-stats");shareRepeat({},"weekly");
    handleDailyAction("life-rate",{id:"meal",member:"自分",cycle:"monthly"});
    handleDailyAction("life-rate",{id:"meal",member:"自分",cycle:"never"});`);
  assert.deepEqual(JSON.parse(run("JSON.stringify(sent)")), [{videoId:"abcdefghijk",kind:"repeatSoon"}]);
});
test("changing the family size after confirming updates today's and later confirmed dinners (not cooked or past ones)", () => {
  const run = app();
  run(
    'confirmDaily({date:today()},Lifestyle.curated[0]);confirmDaily({date:addDays(today(),1)},Lifestyle.curated[0]);confirmDaily({date:addDays(today(),2)},Lifestyle.curated[0]);' +
    'state.mealSlots[addDays(today(),2)].status="cooked";state.mealSlots[addDays(today(),-1)]={...clone(state.mealSlots[today()]),date:addDays(today(),-1),servings:1};state.servingCount=1;' +
    'for(const d of [0,1,2]) state.mealSlots[addDays(today(),d)].servings=1',
  );
  const before = run('dailyShopping().find(i=>i.name==="ごはん").amount');
  assert.equal(run("setServingCount(3)"), 2);
  assert.equal(run("state.mealSlots[today()].servings"), 3);
  assert.equal(run("state.mealSlots[addDays(today(),1)].servings"), 3);
  assert.equal(run("state.mealSlots[addDays(today(),2)].servings"), 1);
  assert.equal(run("state.mealSlots[addDays(today(),-1)].servings"), 1);
  assert.notEqual(run('dailyShopping().find(i=>i.name==="ごはん").amount'), before);
  assert.equal(run("slotHasUpdates(state.mealSlots[today()])"), false);
  assert.equal(run("setServingCount(3)"), 0);
});
test("families of 6 or more keep their size in the plan (settings allow up to 12)", () => {
  assert.equal(L.profile({ servings: 6 }).servings, 6);
  assert.equal(L.profile({ servings: 12 }).servings, 12);
  assert.equal(L.profile({ servings: 13 }).servings, 1);
  const run = app();
  run("confirmDaily({date:today()},Lifestyle.curated[0]);setServingCount(7)");
  assert.equal(run("dailyProfile().servings"), 7);
  assert.equal(run("normalizeState(JSON.parse(JSON.stringify(state))).mealSlots[today()].servings"), 7);
});
test("review fix #296: changing the family size after shopping puts the dish back on the shopping list for a recheck", () => {
  const run = app();
  run(
    'confirmDaily({date:today()},Lifestyle.curated[0]);state.servingCount=1;state.mealSlots[today()].servings=1;' +
    'const item=dailyShopping().find(i=>i.name==="ごはん");state.shoppingMarks[item.id]={status:"purchased",signature:item.signature,updatedAt:nowIso()};' +
    'state.mealSlots[today()].bought=nowIso();state.lastShoppedAt=nowIso()',
  );
  run("setServingCount(3)");
  assert.equal(run("state.mealSlots[today()].bought"), undefined);
  assert.equal(run("!!tripSlots()[today()]"), true);
  const rice = run('JSON.stringify(dailyShopping().find(i=>i.name==="ごはん"))');
  assert.ok(rice && JSON.parse(rice).recheck === true);
});
test("step text amounts follow the serving count and portion; times, cuts and per-person counts stay as written", () => {
  const run = app();
  const html = (st, n, src = 2) => run(`CookMode.stepHtml(${JSON.stringify(st)},"1",{amount:(a)=>scaleAmountForServings(a,${n},${src},"",1),from:"動画"})`);
  const four = html("しょうゆ大さじ2、水200mlと卵2個を加えて3分煮る。玉ねぎ1個を4等分、2cm幅。豚肉2〜3枚。1人2個ずつ", 4);
  assert.ok(four.includes('<b class="step-amt">大さじ4</b><small class="step-amt-orig">（動画は大さじ2）</small>'));
  assert.ok(four.includes('<b class="step-amt">400ml</b>'));
  assert.ok(four.includes('<b class="step-amt">4個</b>'));
  assert.ok(four.includes('<b class="step-amt">2個</b>'));
  assert.ok(four.includes('<b class="step-amt">4〜6枚</b>'));
  assert.ok(four.includes("4等分") && four.includes("2cm幅") && four.includes("1人2個ずつ"));
  assert.ok(four.includes('data-cook-timer="180"'));
  const same = html("しょうゆ大さじ2を加える", 2);
  assert.ok(!same.includes("step-amt"));
  // 元の人数が分からず目安も出ない時は、食べる量の倍率だけ（×1なら変えない）
  assert.ok(!run(`CookMode.stepHtml("水200ml","1",{amount:(a)=>scaleAmountForServings(a,4,null,"",1)})`).includes("step-amt"));
  assert.ok(run(`CookMode.stepHtml("水200ml","1",{amount:(a)=>scaleAmountForServings(a,4,null,"",1.5)})`).includes('<b class="step-amt">300ml</b>'));
});
test("the cooking screen shows step amounts for the family size", () => {
  const run = app();
  run('state.servingCount=4;const r={...clone(Lifestyle.curated[0]),id:"step-amt",sourceServings:2,steps:["しょうゆ大さじ2を回し入れる"],guide:undefined};state.recipes.push(r)');
  const out = run('cookSections(state.recipes.find(x=>x.id==="step-amt"),4).steps');
  assert.ok(out.includes('<b class="step-amt">大さじ4</b>'));
});
test("review fix #297: 「1枚ずつ」「大さじ1ずつ」stay as written; eggs in step text round like the ingredient list", () => {
  const run = app();
  const html = (st, n, src, f = 1) => run(`CookMode.stepHtml(${JSON.stringify(st)},"1",{amount:(a,name)=>scaleAmountForServings(a,${n},${src},name,${f}),from:"動画"})`);
  const t = html("皮を1枚ずつ汁で湿らせ、油を大さじ1ずつ足す。1〜2枚ずつのせる。しょうゆ大さじ2と砂糖", 4, 2);
  assert.ok(t.includes("1枚ずつ") && t.includes("大さじ1ずつ") && t.includes("1〜2枚ずつ"));
  assert.ok(t.includes('<b class="step-amt">大さじ4</b>'));
  const egg = html("卵2個を溶く", 3, 2);
  assert.ok(egg.includes('<b class="step-amt">3個</b>'));
  assert.equal(run('scaleIngredient({sourceServings:2},{name:"卵",amount:"2個"},3)'), "3個");
  const egg2 = html("卵2個を溶く", 2, 2, 1.25);
  assert.equal((egg2.match(/step-amt">([^<]*)</) || [])[1], run('scaleAmountForServings("2個",2,2,"卵",1.25)'));
});
test("review fix #297: the egg rounding applies only to the egg, not to the next ingredient in the same sentence", () => {
  const run = app();
  const t = run(`CookMode.stepHtml("卵2個と玉ねぎ1個を混ぜる","1",{amount:(a,name)=>scaleAmountForServings(a,1,2,name,1),from:"動画"})`);
  assert.ok(t.includes('<b class="step-amt">1個</b><small class="step-amt-orig">（動画は2個）</small>'));
  assert.ok(t.includes(`<b class="step-amt">${run('scaleIngredient({sourceServings:2},{name:"玉ねぎ",amount:"1個"},1)')}</b>`));
  assert.ok(t.includes('<b class="step-amt">1/2個</b>'));
});
test("review fix #297: per-person amounts (1人あたり2個・1人分大さじ1・ひとり1枚) stay as written", () => {
  const run = app();
  const t = run(`CookMode.stepHtml("1人あたり2個を盛り付ける。1人分大さじ1のタレ、ひとり1枚をのせる。2人分の具に、しょうゆ大さじ2","1",{amount:(a,name)=>scaleAmountForServings(a,4,2,name,1),from:"動画"})`);
  assert.ok(t.includes("1人あたり2個") && t.includes("1人分大さじ1") && t.includes("ひとり1枚"));
  assert.ok(t.includes('<b class="step-amt">大さじ4</b>'));
  assert.equal((t.match(/step-amt"/g) || []).length, 1);
});
test("review fix #297: 「2分の1」is scaled as one fraction; 「6枚切り」is a bread size, not an amount", () => {
  const run = app();
  const html = (st) => run(`CookMode.stepHtml(${JSON.stringify(st)},"1",{amount:(a,name)=>scaleAmountForServings(a,4,2,name,1),from:"動画"})`);
  const f = html("玉ねぎ2分の1個、しょうゆ大さじ2分の1を混ぜ、2分煮る");
  assert.ok(f.includes('<b class="step-amt">1個</b><small class="step-amt-orig">（動画は2分の1個）</small>'));
  assert.ok(f.includes('<b class="step-amt">大さじ1</b><small class="step-amt-orig">（動画は大さじ2分の1）</small>'));
  assert.ok(f.includes('data-cook-timer="120"'));
  const b = html("食パン（6枚切り）2枚を焼く。8枚切1枚。鮭2切れ");
  assert.ok(b.includes("6枚切り") && b.includes("8枚切"));
  assert.ok(b.includes('<b class="step-amt">4枚</b>') && b.includes('<b class="step-amt">2枚</b>') && b.includes('<b class="step-amt">4切れ</b>'));
});

test("sharing a recipe sends only the common recipe link; missing ones send the video, and a failed connection sends nothing", async () => {
  const run = app();
  run('globalThis.sent=[];globalThis.toasts=[];showToast=(t)=>toasts.push(t);globalThis.location={origin:"https://example.com",pathname:"/matagochi/",search:"",hash:""};globalThis.navigator={share:async(d)=>{sent.push(d)}};globalThis.status=200;globalThis.calls=0;fetchWithTimeout=async()=>{calls++;if(!status)throw new Error("offline");return {ok:status===200,status,json:async()=>({title:"もとの料理名",channelTitle:"もとの作り手"})}}');
  run('for(const [id,v] of [["a","abcdefghij1"],["b","abcdefghij2"],["c","abcdefghij3"]]) state.recipes.push({id,title:"料理"+id,author:"作り手",note:"ひみつのメモ",videoUrl:"https://www.youtube.com/watch?v="+v,ingredients:[],steps:[]})');
  await run('shareRecipe("a")'); await run('shareRecipe("a")');
  assert.equal(run("calls"), 1);
  assert.ok(run("sent[0].text").endsWith("\nhttps://example.com/matagochi/?recipe=abcdefghij1&openExternalBrowser=1"), "the link is inside the text");
  assert.equal(run("sent[0].url"), undefined, "not sent twice");
  assert.ok(run("sent[0].text").includes("もとの料理名") && run("sent[0].text").includes("もとの作り手") && !run("JSON.stringify(sent)").includes("料理a"));
  assert.ok(!run("JSON.stringify(sent)").includes("ひみつ"));
  run("status=404"); await run('shareRecipe("b")');
  assert.ok(run("sent[2].text").endsWith("\nhttps://www.youtube.com/watch?v=abcdefghij2"));
  assert.ok(!run("sent[2].text").includes("料理b"), "an edited name never goes out");
  run("status=0"); await run('shareRecipe("c")');
  assert.equal(run("sent.length"), 3);
  assert.ok(run("toasts.at(-1)").includes("つながりませんでした"));
  run("status=200"); await run('shareRecipe("c")');
  assert.equal(run("sent.length"), 4);
  assert.equal(run('state.experienceEvents.filter((e)=>e.name==="recipe_shared").length'), 4, "only what was actually sent");
  run('navigator.share=async()=>{const e=new Error();e.name="AbortError";throw e}'); await run('shareRecipe("c")');
  assert.equal(run('state.experienceEvents.filter((e)=>e.name==="recipe_shared").length'), 4, "closing the sheet does not count");
});
test("review fix #298: once checked ahead, the share sheet opens within the tap itself (no waiting on the network)", async () => {
  const run = app();
  run('globalThis.sent=[];globalThis.calls=0;globalThis.location={origin:"https://example.com",pathname:"/",search:"",hash:""};globalThis.navigator={share:async(d)=>{sent.push(d)}};fetchWithTimeout=async()=>{calls++;return {ok:true,status:200,json:async()=>({title:"料理"})}};state.recipes.push({id:"a",title:"料理",videoUrl:"https://www.youtube.com/watch?v=abcdefghij1",ingredients:[],steps:[]})');
  run('prepareShare("a");prepareShare("a")');
  await new Promise((r) => setTimeout(r, 5));
  assert.equal(run('shareRecipe("a");sent.length'), 1);
  assert.equal(run("calls"), 1);
});
