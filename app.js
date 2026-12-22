let adminEntryTaps = 0;
let adminEntryLastTap = 0;
const STORAGE_KEY = "matagochi-mvp-v1";
const IDB_NAME = "matagochi";
const IDB_STORE = "state";
const API_BASE_URL = (globalThis.MATAGOCHI_API_BASE_URL || "").replace(/\/$/, "");
const SYNC_ROOM_SALT = "matagochi-sync-v1";
const SYNC_MIN_CODE_LENGTH = 6;
const SYNC_DEBOUNCE_MS = 2000;
// 家族（2人以上）でつながっている間、画面が見えていれば、この間隔で相手の変更を取りにいく。
// 変わっていなければ ?since= の軽い問い合わせだけで済む（中身は受け取らない・書き戻さない）。
const SYNC_POLL_MS = 15_000;
const SYNC_ROOM_ID_PATTERN = /^[a-f0-9]{64}$/;

const defaultFamily = ["自分"];
const APP_VERSION = "20261222-servings-sync";
const emptyDraft = { sourceServings: null, servingsManual: false, catalog: null, title: "", videoUrl: "", source: "", author: "", mealType: "dinner", caption: "", note: "", stepTimes: [], stepTimesFrom: undefined };
const defaultRepeatCycle = "weekly";
const repeatOptions = [
  { id: "tomorrow", label: "明日でも", days: 1, tone: "hot" },
  { id: "weekly", label: "毎週", days: 7, tone: "good" },
  { id: "twice_month", label: "月２回", days: 14, tone: "good" },
  { id: "monthly", label: "月１回", days: 30, tone: "calm" },
  { id: "pause", label: "しばらくいい", days: 90, tone: "calm" },
  { id: "never", label: "リピなし", days: null, tone: "stop" }
];
const mealTypes = [
  { id: "breakfast", label: "朝ごはん", featured: false },
  { id: "lunch", label: "昼ごはん", featured: false },
  { id: "dinner", label: "夜ごはん", featured: true },
  { id: "bento", label: "お弁当", featured: false },
  { id: "side", label: "副菜", featured: false },
  { id: "prep", label: "作り置き", featured: false },
  { id: "snack", label: "おやつ", featured: false },
  { id: "soup", label: "汁物", featured: false }
];

const demoState = {
  view: "today",
  foodProfile: null,
  // わが家のごはん方針（profile-talk.js）。端末ごと・家族の同期には入れない。
  tasteProfile: null,
  // 本人が「家族に見せる」を選んだ方針（✓ の解釈IDだけ）。人ごと・家族の同期に入る（APP_MAP §37）。
  sharedPolicies: {},
  // 残っている食材（本人が確かめたもの）。家族で共有。{ items: { 名前: { at } }, updatedAt }（APP_MAP §14）。
  leftovers: { items: {}, updatedAt: "" },
  // 今夜の4皿の「パス」の覚え書き（この端末だけ・家族の同期にもAIにも送らない。APP_MAP §64-3）。
  passMemo: { rests: {}, log: {}, asked: {} },
  onboardingDraft: null,
  householdProfile: null,
  mealSlots: {},
  planDrafts: {},
  shoppingMarks: {},
  manualShopping: {},
  shopExtras: {},
  itemPrefs: {},
  portion: 1,
  portionByRecipe: {},
  lowSalt: {},
  pantryMeta: {},
  planLength: 3,
  onboarded: false,
  selectedRecipeId: "r2",
  editingRecipeId: null,
  draftExpanded: true,
  searchText: "",
  mealFilter: "all",
  showAllMealTypes: false,
  servingCount: defaultFamily.length,
  family: [...defaultFamily],
  originalIngredients: [],
  extractedIngredients: [],
  extractedSteps: [],
  fetchStatus: "",
  draftThumbnailUrl: "",
  planOverrides: {},
  shopping: { week: "", checked: {} },
  lastBackupAt: "",
  backupRemindSnoozedAt: "",
  settingsUpdatedAt: "",
  tombstones: { recipes: {}, evaluations: {} },
  me: "",
  requests: {},
  roles: { members: {}, updatedAt: "" },
  memberPrefs: {},
  round: { deadline: "", status: "", lastDeadline: "", updatedAt: "" },
  rhythm: { preset: "", shopTime: "17:00", dismissed: false, updatedAt: "" },
  shopDone: {},
  shopUndone: {},
  aisleOverrides: {},
  creatorNames: {},
  folders: {},
  starterPref: { show: true, asked: false, updatedAt: "" },
  skillProfile: null,
  skillPhoto: null,
  menuAlbum: [],
  trialFrom: "",
  trialServer: null,
  freePicks: {},
  plus: null,
  sync: { code: "", roomId: "", lastSyncAt: "" },
  draft: {
    sourceServings: null,
    catalog: null,
    title: "鮭ときのこの包み焼き",
    videoUrl: "https://www.instagram.com/reel/example-salmon/",
    source: "Instagram",
    mealType: "dinner",
    caption: "鮭 3切れ、しめじ 1袋、玉ねぎ 1個、バター 20g、しょうゆ 大さじ1。1. 玉ねぎを薄切り。2. 鮭としめじをホイルにのせる。3. バターとしょうゆを入れて包む。4. フライパンで12分蒸し焼き。",
    note: "平日夜に良さそう。ホイルなら洗い物が少ない。"
  },
  repeatDraft: {
    familyRepeatCycles: { "ママ": "weekly", "パパ": "weekly", "子ども1": "twice_month", "子ども2": "twice_month" },
    memo: "",
    photo: ""
  },
  recipes: [
    {
      id: "r1",
      title: "小松菜と卵の朝スープ",
      videoUrl: "https://short.example/komatsuna-egg",
      source: "TikTok",
      mealType: "breakfast",
      caption: "小松菜 1束、卵 2個、豆腐 1丁、だし 600ml。朝に温まるスープ。",
      ingredients: [
        ingredient("小松菜", "1束", "野菜"),
        ingredient("卵", "2個", "卵・乳製品"),
        ingredient("豆腐", "1丁", "大豆・加工品"),
        ingredient("だし", "600ml", "調味料")
      ],
      steps: ["小松菜と豆腐を食べやすく切る", "だしで煮る", "卵を回し入れて火を止める"],
      tags: ["朝", "野菜", "10分"],
      savedAt: "2026-06-16",
      note: "朝ごはんの固定枠にできそう。"
    },
    {
      id: "r2",
      title: "豚こまとキャベツの塩だれ炒め",
      videoUrl: "https://short.example/pork-cabbage",
      source: "Instagram",
      mealType: "dinner",
      caption: "豚こま 350g、キャベツ 半玉、にんじん 1本、塩だれ 大さじ3。夜の主菜。",
      ingredients: [
        ingredient("豚こま", "350g", "肉"),
        ingredient("キャベツ", "半玉", "野菜"),
        ingredient("にんじん", "1本", "野菜"),
        ingredient("塩だれ", "大さじ3", "調味料")
      ],
      steps: ["豚こまを炒める", "キャベツとにんじんを加える", "塩だれで味を整える"],
      tags: ["夜", "フライパン", "満足"],
      savedAt: "2026-06-15",
      note: "疲れた日の主菜。ごはんが進む。"
    },
    {
      id: "r3",
      title: "ツナときゅうりの冷やしうどん",
      videoUrl: "https://short.example/tuna-udon",
      source: "YouTube Shorts",
      mealType: "lunch",
      caption: "うどん 3玉、ツナ缶 2缶、きゅうり 2本、めんつゆ 適量。暑い日の昼。",
      ingredients: [
        ingredient("うどん", "3玉", "主食"),
        ingredient("ツナ缶", "2缶", "缶詰"),
        ingredient("きゅうり", "2本", "野菜"),
        ingredient("めんつゆ", "適量", "調味料")
      ],
      steps: ["うどんをゆでて冷やす", "きゅうりを切る", "ツナときゅうりをのせてめんつゆをかける"],
      tags: ["昼", "冷たい", "15分"],
      savedAt: "2026-06-14",
      note: "休日昼にも使える。"
    }
  ],
  evaluations: [
    {
      id: "e1",
      recipeId: "r2",
      cookedAt: "2026-06-17",
      familyRepeatCycles: { "ママ": "weekly", "パパ": "tomorrow", "子ども1": "weekly", "子ども2": "weekly" },
      memo: "キャベツ多めでもよく食べた。次はにんじん細め。",
      photoLabel: "夕食写真"
    },
    {
      id: "e2",
      recipeId: "r1",
      cookedAt: "2026-06-18",
      familyRepeatCycles: { "ママ": "twice_month", "パパ": "twice_month", "子ども1": "monthly", "子ども2": "monthly" },
      memo: "大人は好き。子どもには卵を多めに。",
      photoLabel: "朝スープ"
    }
  ]
};

let state = null;
let toastTimer = null;
let isCaptionImporting = false;
let sharedRecipeComparison = null;
let imageSession = null;
function getImageSession() { return imageSession ||= new globalThis.RecipeImageSession(); }
let idbAvailable = typeof indexedDB !== "undefined";
let syncTimer = null;
let syncInFlight = false;
let syncQueued = false;
let syncRenderPending = false;
let lastSyncedFingerprint = "";
let syncRuntimeStatus = "";

function ingredient(name, amount, category, group = "") {
  return group ? { name, amount, category, group } : { name, amount, category };
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(IDB_NAME, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(IDB_STORE)) {
        request.result.createObjectStore(IDB_STORE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function idbRead(key = "state") {
  return openDatabase().then((db) => new Promise((resolve, reject) => {
    const request = db.transaction(IDB_STORE, "readonly").objectStore(IDB_STORE).get(key);
    request.onsuccess = () => {
      db.close();
      resolve(request.result || null);
    };
    request.onerror = () => {
      db.close();
      reject(request.error);
    };
  }));
}

function idbWrite(serialized, key = "state") {
  return openDatabase().then((db) => new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, "readwrite");
    tx.objectStore(IDB_STORE).put(serialized, key);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  }));
}

function idbClear() {
  if (!idbAvailable) return Promise.resolve();
  return openDatabase().then((db) => new Promise((resolve) => {
    const tx = db.transaction(IDB_STORE, "readwrite");
    tx.objectStore(IDB_STORE).delete("state");
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      resolve();
    };
  })).catch(() => {});
}

async function loadStateAsync() {
  let indexed = null, pending = null;
  try { pending = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null'); } catch {}
  if (idbAvailable) {
    try { const stored = await idbRead(); if (stored) indexed = JSON.parse(stored); }
    catch { idbAvailable = false; }
  }
  const saved = pending && (!indexed || (pending.savedAtMs || 0) >= (indexed.savedAtMs || 0)) ? pending : indexed;
  if (!saved) return freshState();
  try { return normalizeState(saved); } catch { return freshState(); }
}

function requestPersistentStorage() {
  navigator.storage?.persist?.().catch(() => {});
}

function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  navigator.serviceWorker.register("./sw.js").catch(() => {});
  // ホーム画面のアプリ（iPhone）は閉じても裏で動き続け、古い版のままになりやすい。開いた時・戻った時に新しい版を確かめる（2026-10-04）。
  for (const type of ["pointerdown", "keydown", "input"]) document.addEventListener(type, () => { appTouched = true; }, { capture: true, passive: true });
  setTimeout(() => checkAppUpdate(), 3000);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") checkAppUpdate(); });
  // 入力の途中で帯を出さなかった時は、入力が終わったら出す（サーバーには聞き直さない）。
  setInterval(() => { if (appUpdatePending && !hasUnsavedWork()) showUpdateBar(); }, 15_000);
}

// 新しい版の確かめ：version.json（毎回サーバーから）と、いま動いている版（APP_VERSION）を比べる。
// 自動で読み込み直すのは、開いてからまだ何も触っていない時だけ（メモリの中の下書きが消えないように。review fix #143）。
// それ以外は帯「最新情報に更新する」で、本人が押した時だけ。保存していない入力がある間は帯を出さない・押しても読み込み直さない。
// 同じ版への自動の読み込み直しは1回まで。印（sessionStorage）を残せない時は自動で読み込み直さない（くり返さないように）。
let appUpdateCheckedAt = 0;
let appTouched = false;
let appUpdatePending = "";
// 保存していない入力・途中の操作（読み込み直すと消えるもの）があるか。
function hasUnsavedWork() {
  if (typeof authBusy !== "undefined" && (authBusy || googleAuthPending())) return true;
  if (document.activeElement?.matches?.("input, textarea, select")) return true;
  if (document.body?.classList?.contains("cook-mode-open")) return true;
  if (typeof recordDraft !== "undefined" && recordDraft) return true; // 記録の編集
  if (typeof talkTypeDraft !== "undefined" && talkTypeDraft) return true; // 晩ごはんタイプの質問の途中
  if (typeof timeFix !== "undefined" && timeFix) return true; // ▶ の時刻を直している途中
  if (state?.editingRecipeId || ["register", "playlist", "recordDetails"].includes(state?.view)) return true; // レシピの登録・編集
  return false;
}
async function checkAppUpdate({ now = Date.now() } = {}) {
  if (now - appUpdateCheckedAt < 60_000) return "skip";
  appUpdateCheckedAt = now;
  let version = "";
  try {
    const r = await fetch(`./version.json?t=${now}`, { cache: "no-store" });
    if (!r.ok) return "error";
    version = String((await r.json())?.version || "");
  } catch { return "error"; }
  if (!version || version === APP_VERSION) return "same";
  appUpdatePending = version;
  // 新しいサービスワーカーに替わるのを待ってから読み込み直す（古いサービスワーカーが古い画面を返さないように。5秒まで）。
  try {
    const reg = await navigator.serviceWorker?.getRegistration?.();
    await reg?.update?.();
    if (reg?.installing || reg?.waiting) await new Promise((resolve) => { navigator.serviceWorker.addEventListener("controllerchange", resolve, { once: true }); setTimeout(resolve, 5000); });
  } catch {}
  let marked = false;
  if (!appTouched && !hasUnsavedWork()) {
    try {
      if (sessionStorage.getItem("ripigochi-reloaded-for") !== version) {
        sessionStorage.setItem("ripigochi-reloaded-for", version);
        marked = sessionStorage.getItem("ripigochi-reloaded-for") === version;
      }
    } catch { marked = false; }
  }
  if (marked) { location.reload(); return "reload"; }
  if (hasUnsavedWork()) return "later";
  showUpdateBar();
  return "bar";
}
function showUpdateBar() {
  if (document.querySelector(".update-bar")) return;
  const bar = document.createElement("div");
  bar.className = "update-bar";
  bar.setAttribute("role", "status");
  // はじめての人でも迷わず押せる言葉に（UI_RULES §1-2）：何が起きるか・データは消えないこと・押した後のことを短く。
  bar.innerHTML = '<span><b>✨ 新しくなりました</b><small>献立や記録はそのまま残ります</small></span><button type="button" class="primary-button">最新情報に更新する</button>';
  bar.querySelector("button").addEventListener("click", () => {
    // 押す前に入力の途中になっていたら、読み込み直さない（入力が消えないように）。
    if (hasUnsavedWork()) { bar.remove(); showToast("入力の途中です。保存してから、もう一度お知らせします"); return; }
    location.reload();
  });
  document.body.append(bar);
}

function freshState() {
  return normalizeState({...clone(demoState), recipes: [], evaluations: [], draft: clone(emptyDraft), selectedRecipeId: null});
}

function normalizeState(saved) {
  const base = clone(demoState);
  const family = Array.isArray(saved.family) && saved.family.length ? saved.family : base.family;
  const savedView = saved.view === "ratings" ? "repeat" : saved.view;
  const view = ["today", "register", "playlist", "collection", "recipe", "plan", "shopping", "repeat", "recordDetails", "cooking", "settings", "pantry", "talk"].includes(savedView) ? savedView : base.view;
  return {
    ...base,
    ...saved,
    family,
    view,
    onboarded: saved.onboarded ?? true,
    editingRecipeId: null,
    draftExpanded: Boolean(saved.draftExpanded),
    servingCount: normalizeServingCount(saved.servingCount ?? family.length),
    draft: { ...base.draft, ...(saved.draft || {}) },
    draftThumbnailUrl: typeof saved.draftThumbnailUrl === "string" ? saved.draftThumbnailUrl : "",
    foodProfile: saved.foodProfile ? Lifestyle.profile(saved.foodProfile) : null,
    tasteProfile: typeof ProfileTalk === "undefined" ? saved.tasteProfile || null : ProfileTalk.normalize(saved.tasteProfile),
    sharedPolicies: typeof ProfileTalk === "undefined" ? {} : ProfileTalk.normalizeShared(saved.sharedPolicies),
    leftovers: normalizeLeftovers(saved.leftovers),
    passMemo: normalizePassMemo(saved.passMemo),
    onboardingDraft: saved.onboardingDraft ? Lifestyle.profile(saved.onboardingDraft) : null,
    householdProfile: saved.householdProfile ? {equipment:Lifestyle.profile(saved.householdProfile).equipment,pantry:Lifestyle.profile(saved.householdProfile).pantry,updatedAt:normalizeTimestamp(saved.householdProfile.updatedAt)} : null,
    mealSlots: Lifestyle.normalizeSlots(saved.mealSlots),
    planDrafts: normalizePlanDrafts(saved.planDrafts, saved.tombstones?.recipes),
    shoppingMarks: normalizeShoppingMarks(saved.shoppingMarks),
    manualShopping: normalizeManualShopping(saved.manualShopping),
    shopExtras: normalizeShopExtras(saved.shopExtras),
    itemPrefs: normalizeItemPrefs(saved.itemPrefs),
    portion: normalizePortion(saved.portion),
    portionByRecipe: normalizePortionMap(saved.portionByRecipe),
    lowSalt: normalizeLowSaltMap(saved.lowSalt),
    pantryMeta: normalizePantryMeta(saved.pantryMeta),
    planLength: Number(saved.planLength) === 7 ? 7 : 3,
    planOverrides: normalizePlanOverrides(saved.planOverrides),
    shopping: normalizeShopping(saved.shopping),
    lastBackupAt: normalizeDateInput(saved.lastBackupAt),
    backupRemindSnoozedAt: normalizeDateInput(saved.backupRemindSnoozedAt),
    settingsUpdatedAt: normalizeTimestamp(saved.settingsUpdatedAt),
    tombstones: normalizeTombstones(saved.tombstones),
    sync: normalizeSyncSettings(saved.sync),
    me: typeof saved.me === "string" ? saved.me.slice(0, 20) : "",
    requests: normalizeRequests(saved.requests),
    roles: normalizeRoles(saved.roles),
    memberPrefs: normalizeMemberPrefs(saved.memberPrefs),
    round: normalizeRound(saved.round),
    rhythm: normalizeRhythm(saved.rhythm),
    shopDone: normalizeShopDone(saved.shopDone),
    shopUndone: normalizeShopDone(saved.shopUndone),
    aisleOverrides: normalizeAisleOverrides(saved.aisleOverrides),
    creatorNames: normalizeCreatorNames(saved.creatorNames),
    folders: normalizeFolders(saved.folders),
    tasteSeeds: Array.isArray(saved.tasteSeeds) ? saved.tasteSeeds.filter((t) => t && typeof t.staple === "string").slice(0, 12).map(({ staple, protein, cuisine }) => ({ staple, protein, cuisine })) : [],
    starterPref: normalizeStarterPref(saved.starterPref),
    skillProfile: normalizeSkillProfile(saved.skillProfile),
    skillPhoto: normalizeSkillPhoto(saved.skillPhoto),
    menuAlbum: normalizeMenuAlbum(saved.menuAlbum),
    // 無料期間のはじまり。今までの人は、この版を開いた日から数える。
    trialFrom: normalizeDateInput(saved.trialFrom) || (saved.onboarded ? today() : ""),
    // サーバーのお試し（ログインしている時。端末だけに持つ・家族には同期しない。APP_MAP §75）
    trialServer: typeof normalizeTrialServer === "function" ? normalizeTrialServer(saved.trialServer) : null,
    freePicks: normalizeFreePicks(saved.freePicks),
    // プラスの状態（決済の前はプレビューだけ）：プラン・払い済みの最後の日・期間の始まり・お休みの週（APP_MAP §74）
    plus: saved.plus && /^\d{4}-\d{2}-\d{2}$/.test(saved.plus.until || "") ? { until: saved.plus.until, plan: saved.plus.plan === "four" ? "four" : "year", ...(/^\d{4}-\d{2}-\d{2}$/.test(saved.plus.since || "") ? { since: saved.plus.since } : {}), pauses: [...new Set((Array.isArray(saved.plus.pauses) ? saved.plus.pauses : []).filter((w) => /^\d{4}-\d{2}-\d{2}$/.test(w)))].sort().slice(-60) } : null,
    originalIngredients: normalizeIngredientList(saved.originalIngredients || []),
    extractedIngredients: normalizeIngredientList(saved.extractedIngredients || []),
    repeatDraft: normalizeRepeatDraft(saved.repeatDraft || saved.ratingDraft || base.repeatDraft, family),
    recipes: normalizeRecipes(Array.isArray(saved.recipes) ? saved.recipes : base.recipes),
    evaluations: normalizeEvaluations(Array.isArray(saved.evaluations) ? saved.evaluations : base.evaluations, family)
  };
}

function normalizePlanOverrides(overrides) {
  if (!overrides || typeof overrides !== "object") return {};
  return Object.fromEntries(
    Object.entries(overrides).filter(([date, recipeId]) => (
      normalizeDateInput(date) && typeof recipeId === "string" && date >= today()
    ))
  );
}

// 買い物の名前のまとめ（APP_MAP §79）で品の ID が変わった分を、新しい ID に寄せる（「長ネギ」の印 → 「長ねぎ」）。
// 同じ ID に重なった時は新しい方を残す。手で足した品（manual-…）は触らない。
function shopKeyNow(k) {
  if (String(k).startsWith("manual-") || typeof Lifestyle?.shoppingKey !== "function") return k;
  return Lifestyle.shoppingKey(k) || k;
}
function rekeyShopMap(entries, join) {
  const out = {};
  for (const [k, v] of entries) {
    const nk = shopKeyNow(k);
    const prev = out[nk];
    if (!prev) out[nk] = v;
    else {
      const [newer, older] = String(v.updatedAt || "") >= String(prev.updatedAt || "") ? [v, prev] : [prev, v];
      out[nk] = join ? join(newer, older) : newer;
    }
  }
  return out;
}
function normalizeShoppingMarks(raw) {
  return rekeyShopMap(
    Object.entries(raw || {})
      .filter(([, v]) => v && ["buy", "have", "purchased", "later", "sub", "skip"].includes(v.status))
      .map(([k, v]) => [
        k,
        {
          status: v.status,
          signature: String(v.signature || ""),
          subText: String(v.subText || "").slice(0, 50),
          updatedAt: normalizeTimestamp(v.updatedAt),
        },
      ]),
    // 同じ扱いの印が2つあった時は、どちらの分も「確かめた」ことにする
    (newer, older) => (newer.status === older.status && older.signature ? { ...newer, signature: [newer.signature, older.signature].filter(Boolean).join("|") } : newer),
  );
}
function normalizeItemPrefs(raw) {
  return rekeyShopMap(
    Object.entries(raw || {})
      // clear：取り消して記憶を消した印（同期で古い記憶が戻らないように残す）
      .filter(([, v]) => v && ["sub", "skip", "clear"].includes(v.action))
      .map(([k, v]) => [
        k,
        {
          action: v.action,
          subText: String(v.subText || "").slice(0, 50),
          // いつも代用・いつもパス（APP_MAP §79）
          ...(v.always === true && v.action !== "clear" ? { always: true } : {}),
          updatedAt: normalizeTimestamp(v.updatedAt),
        },
      ])
  );
}
function normalizePantryMeta(raw) {
  return Object.fromEntries(
    Object.entries(raw || {})
      .filter(([k, v]) => k && typeof k === "string" && v && typeof v === "object")
      .map(([k, v]) => [
        k,
        {
          lastBoughtAt: normalizeDateInput(v.lastBoughtAt) || "",
          cycleDays: v.cycleDays === 0 || v.cycleDays === "0" ? 0 : Number.isInteger(Number(v.cycleDays)) && Number(v.cycleDays) > 0 ? Number(v.cycleDays) : null,
          updatedAt: normalizeTimestamp(v.updatedAt),
        },
      ])
  );
}
function normalizeManualShopping(raw) {
  return Object.fromEntries(Object.entries(raw || {}).filter(([k,v])=>k.startsWith('manual-') && v && typeof v.name==='string').map(([k,v])=>[k,{name:v.name.slice(0,100),amount:String(v.amount||'').slice(0,80),deleted:!!v.deleted,updatedAt:normalizeTimestamp(v.updatedAt)}]));
}

// 🛒 もう一品（APP_MAP §84）。レシピは写し（献立の枠と同じ）。古すぎる・消した印の古いものは、ここで捨てる。
function normalizeShopExtras(raw) {
  const out = {};
  const old = new Date(Date.now() - 60 * 86400000).toISOString();
  for (const [k, v] of Object.entries(raw && typeof raw === "object" ? raw : {})) {
    if (!/^extra-[\w-]{1,60}$/.test(k) || !v || typeof v !== "object") continue;
    const updatedAt = normalizeTimestamp(v.updatedAt);
    if (updatedAt && updatedAt < old) continue;
    if (v.deleted) { out[k] = { deleted: true, updatedAt }; continue; }
    const r = v.recipe;
    if (!r || typeof r !== "object" || typeof r.id !== "string" || typeof r.title !== "string" || !Array.isArray(r.ingredients)) continue;
    const ts = (x) => (typeof x === "string" && x ? normalizeTimestamp(x) : "");
    const servings = Number(v.servings);
    out[k] = {
      recipe: { ...r, ingredients: r.ingredients.filter((i) => i && typeof i.name === "string") },
      servings: Number.isFinite(servings) && servings > 0 && servings <= 20 ? servings : undefined,
      addedAt: ts(v.addedAt) || updatedAt,
      updatedAt,
      ...(ts(v.boughtAt) ? { boughtAt: ts(v.boughtAt) } : {}),
      ...(ts(v.cookedAt) ? { cookedAt: ts(v.cookedAt) } : {}),
    };
    if (out[k].servings === undefined) delete out[k].servings;
  }
  return out;
}

function normalizeShopping(shopping) {
  if (!shopping || typeof shopping !== "object") return { week: "", checked: {} };
  return {
    week: normalizeDateInput(shopping.week),
    checked: shopping.checked && typeof shopping.checked === "object" ? { ...shopping.checked } : {}
  };
}

function normalizeRecipes(recipes) {
  return recipes.map((recipe) => {
    const ingredients = normalizeIngredientList(recipe.ingredients);
    const originalIngredients = normalizeIngredientList(recipe.originalIngredients || recipe.sourceIngredients || ingredients);
    const out = {
      ...recipe,
      sourceServings: recipe.sourceServings === undefined ? 1 : normalizeSourceServings(recipe.sourceServings),
      ingredients,
      originalIngredients: originalIngredients.length ? originalIngredients : clone(ingredients),
      steps: Array.isArray(recipe.steps) ? recipe.steps.map((step) => String(step || "").trim()).filter(Boolean) : [],
      author: String(recipe.author || "").trim().slice(0, 60)
    };
    // 埋め込み再生ができない動画の印は false の時だけ持つ。
    if (out.embeddable !== false) delete out.embeddable;
    return out;
  });
}

function normalizeIngredientList(items) {
  if (!Array.isArray(items)) return [];
  return items
    .map((item) => ingredient(item?.name || "", item?.amount || "適量", item?.category || "その他"))
    .filter((item) => item.name);
}

function normalizeSourceServings(value) {
  const count = Number(value);
  return Number.isInteger(count) && count > 0 && count <= 100 ? count : null;
}

function normalizeServingCount(value) {
  const count = Number.parseInt(value, 10);
  if (!Number.isFinite(count)) return 1;
  return Math.min(Math.max(count, 1), 12);
}

// 食べる量（2026-11-20 のユーザーの判断）：家族の人数とは別に、量を ×0.5〜2.0（0.25 きざみ）。
// まとめての値（state.portion）と、レシピごとの値（state.portionByRecipe。キーは動画 または レシピ）。レシピごとの値があればそちらが勝つ。
function normalizePortion(value) {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return 1;
  return Math.min(2, Math.max(0.5, Math.round(n * 4) / 4));
}
function normalizePortionMap(map) {
  const out = {};
  for (const [k, v] of Object.entries(map && typeof map === "object" ? map : {})) {
    if (typeof k === "string" && k && Number.isFinite(Number(v))) out[k] = normalizePortion(v);
  }
  return out;
}
// 🧂 減塩版（APP_MAP §83）：キーは portionKey と同じ（動画 または レシピ）。元のレシピは書きかえず、分量の差分だけ持つ。
function normalizeLowSaltMap(map) {
  const out = {};
  const str = (v, n) => (typeof v === "string" ? v.slice(0, n) : "");
  for (const [k, v] of Object.entries(map && typeof map === "object" ? map : {}).slice(0, 400)) {
    if (typeof k !== "string" || !k || k.length > 80 || !v || typeof v !== "object") continue;
    const changes = (Array.isArray(v.changes) ? v.changes : []).filter((c) => Number.isInteger(c?.i) && c.i >= 0 && c.i < 60 && typeof c.name === "string" && typeof c.from === "string" && typeof c.amount === "string").slice(0, 20)
      .map((c) => ({ i: c.i, name: str(c.name, 40), from: str(c.from, 30), amount: str(c.amount, 30), ...(c.why ? { why: str(c.why, 30) } : {}) }));
    if (!changes.length) continue;
    out[k] = { on: v.on !== false, changes, tips: (Array.isArray(v.tips) ? v.tips : []).filter((t) => typeof t === "string").map((t) => t.slice(0, 60)).slice(0, 3), source: v.source === "ai" ? "ai" : "table", updatedAt: normalizeTimestamp(v.updatedAt) };
  }
  return out;
}
function portionKey(recipe) {
  if (!recipe) return "";
  const vid = youtubeVideoId(recipe.videoUrl || "");
  return vid ? `v:${vid}` : `r:${recipe.starterId || recipe.id || ""}`;
}
function portionOf(recipe) {
  const own = state.portionByRecipe?.[portionKey(recipe)];
  return own !== undefined ? normalizePortion(own) : normalizePortion(state.portion);
}
const portionText = (n) => `×${Number.isInteger(n * 2) ? n.toFixed(1) : String(n)}`;

function getServingCount() {
  return normalizeServingCount(state.servingCount);
}
// 家族の人数を変える。まだ作っていない今日からの確定した献立にも同じ人数を入れる
// （買い物の分量も変わる。作った日・過ぎた日は記録なので変えない）。変えた日数を返す。
function setServingCount(value) {
  const next = normalizeServingCount(value);
  let before = null;
  try { before = typeof dailyShopping === "function" ? dailyShopping() : null; } catch { before = null; }
  state.servingCount = next;
  const from = today(), at = nowIso();
  let changed = 0;
  for (const [date, slot] of Object.entries(state.mealSlots || {})) {
    if (slot?.status !== "confirmed" || !slot.recipe || date < from || slot.servings === next) continue;
    slot.servings = next;
    // 買い物を済ませた後でも、買い物の対象に戻す（足りない分・買った量で足りるかの「要確認」を出す。
    // 以前の「今のレシピ・人数を反映」も枠を作り直して、この印を外していた）。
    delete slot.bought;
    slot.updatedAt = at;
    changed += 1;
  }
  touchSettings();
  if (changed) {
    if (before && typeof changedShopping === "function") changedShopping(before);
    showToast(`決めた献立（${changed}日分）も${next}人分にしました。買い物の分量も変わります`);
  }
  return changed;
}

function normalizeRepeatDraft(draft, family) {
  return {
    familyRepeatCycles: normalizeFamilyRepeatCycles(draft?.familyRepeatCycles, draft?.familyRatings, family, draft?.nextTiming),
    memo: draft?.memo || "",
    photo: draft?.photo || "",
    cookedAt: normalizeDateInput(draft?.cookedAt) || today(),
    mealType: normalizeRepeatMealType(draft?.mealType) || "dinner"
  };
}

function normalizeEvaluations(evaluations, family) {
  return evaluations
    .filter((evaluation) => evaluation && !String(evaluation.id || "").startsWith("demo-get-"))
    .map((evaluation) => ({
      ...evaluation,
      mealType: normalizeRepeatMealType(evaluation.mealType) || "",
      familyRepeatCycles: evaluation.preferencePending || evaluation.personalPreference ? Object.fromEntries(Object.entries(evaluation.familyRepeatCycles || {}).filter(([name,cycle])=>family.includes(name) && normalizeRepeatCycle(cycle))) : normalizeFamilyRepeatCycles(
        evaluation.familyRepeatCycles,
        evaluation.familyRatings,
        family,
        evaluation.nextTiming
      ),
      memo: evaluation.memo || "",
      photo: evaluation.photo || ""
    }));
}

function normalizeDateInput(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(value || "")) ? value : "";
}

function normalizeTimestamp(value) {
  return typeof value === "string" && !Number.isNaN(Date.parse(value)) ? value : "";
}

function normalizeTombstones(tombstones) {
  // 消したことの記録は半年で掃除する（それ以降に届いた古いバックアップからは復活しうる）
  const cutoff = new Date(Date.now() - 180 * 86400000).toISOString();
  const pick = (entries) => {
    if (!entries || typeof entries !== "object") return {};
    return Object.fromEntries(
      Object.entries(entries).filter(([, deletedAt]) => normalizeTimestamp(deletedAt) && deletedAt >= cutoff)
    );
  };
  return { recipes: pick(tombstones?.recipes), evaluations: pick(tombstones?.evaluations) };
}

function normalizeAisleOverrides(raw) {
  const ids = Aisles.AISLES.map(([id]) => id);
  return Object.fromEntries(Object.entries(raw && typeof raw === "object" ? raw : {}).filter(([k, v]) => k && ids.includes(v?.aisle)).map(([k, v]) => [k.slice(0, 60), { aisle: v.aisle, updatedAt: normalizeTimestamp(v.updatedAt) }]));
}

// 投稿者の略称：家庭で付けた呼び名。空文字は「自動の略称に戻す」の記録として残す（同期で消し忘れないため）。
function normalizeCreatorNames(raw) {
  return Object.fromEntries(Object.entries(raw && typeof raw === "object" ? raw : {})
    .filter(([k, v]) => /^(yt|name):/.test(k) && v && typeof v.alias === "string")
    .map(([k, v]) => [k.slice(0, 80), { alias: v.alias.trim().slice(0, 16), updatedAt: normalizeTimestamp(v.updatedAt) }]));
}

function normalizeSyncSettings(sync) {
  const roomId = typeof sync?.roomId === "string" && SYNC_ROOM_ID_PATTERN.test(sync.roomId) ? sync.roomId : "";
  return {
    code: roomId && typeof sync?.code === "string" ? sync.code : "",
    roomId,
    lastSyncAt: roomId ? normalizeTimestamp(sync?.lastSyncAt) : "",
    // 最後にそろえた版と、その時の手元データの指紋。変わっていなければ中身をやりとりしない。
    revision: roomId && typeof sync?.revision === "string" ? sync.revision.slice(0, 80) : "",
    accountEmail: typeof sync?.accountEmail === "string" ? sync.accountEmail : "",
    paused: !!sync?.paused,
    backupKey: typeof sync?.backupKey === "string" ? sync.backupKey : "",
    planBase: sync?.planBase && typeof sync.planBase === "object" ? sync.planBase : null,
    conflicts: sync?.conflicts && typeof sync.conflicts === "object" ? sync.conflicts : {},
    deviceState: sync?.deviceState && typeof sync.deviceState === "object" ? sync.deviceState : null,
    submittedPlan: sync?.submittedPlan || null,
    reviewedProposal: sync?.reviewedProposal || null,
    sentHash: roomId && typeof sync?.sentHash === "string" ? sync.sentHash.slice(0, 64) : ""
  };
}

function normalizeRepeatMealType(value) {
  return mealSlots().some((meal) => meal.id === value) ? value : "";
}

function normalizeFamilyRepeatCycles(cycles, ratings, family, nextTiming = "") {
  const fallbackCycle = repeatCycleFromTiming(nextTiming);
  return family.reduce((result, name) => {
    const cycle = cycles?.[name];
    const rating = ratings?.[name];
    result[name] = normalizeRepeatCycle(cycle) || repeatCycleFromRating(rating) || fallbackCycle || defaultRepeatCycle;
    return result;
  }, {});
}

function normalizeRepeatCycle(value) {
  if (!value) return "";
  if (repeatOptions.some((option) => option.id === value)) return value;
  const option = repeatOptions.find((item) => item.label === value);
  return option?.id || "";
}

function repeatCycleFromRating(value) {
  const rating = Number(value);
  if (!Number.isFinite(rating)) return "";
  if (rating <= 1) return "never";
  if (rating === 2) return "pause";
  if (rating === 3) return "monthly";
  if (rating === 4) return "twice_month";
  return "weekly";
}

function repeatCycleFromTiming(value) {
  if (/リピなし|なし|もういい/.test(value)) return "never";
  if (/しばらく|当分/.test(value)) return "pause";
  if (/明日|すぐ/.test(value)) return "tomorrow";
  if (/毎週|来週|1週間|１週間/.test(value)) return "weekly";
  if (/月2|月２|2週間|２週間/.test(value)) return "twice_month";
  if (/月1|月１|1か月|１か月|1ヶ月|１ヶ月/.test(value)) return "monthly";
  return "";
}

// ブラウザに「このサイトのデータは消さないで」と頼む（iPhoneのSafariは7日使わないサイトのデータを消すことがある）。
// 初回設定が終わってから、開くたびに1回だけ。Chrome・Safariは画面に何も出さずに判断する。すでに守られていれば頼まない。
let persistAsked = false;
function requestPersistentStorage() {
  if (persistAsked || !state?.onboarded) return;
  persistAsked = true;
  const storage = globalThis.navigator?.storage;
  if (typeof storage?.persist !== "function") return;
  Promise.resolve(typeof storage.persisted === "function" ? storage.persisted() : false)
    .then((done) => (done ? true : storage.persist()))
    .catch(() => {});
}

let stateWriteQueue = Promise.resolve();
// パスの覚え書き：rests＝パスした料理を自動の献立で休ませる日（id → この日まで）／log＝「少なめ」になった特徴を見た日（特徴 → 日付の並び・30日まで）／
// asked＝「少なめにしますか？」への答え（特徴 → { answer: "less" | "keep", at }）。
function normalizePassMemo(v) {
  const o = v && typeof v === "object" ? v : {};
  const day = (x) => typeof x === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x);
  const rests = Object.fromEntries(Object.entries(o.rests || {}).filter(([k, d]) => k && day(d)).slice(-200));
  const log = Object.fromEntries(Object.entries(o.log || {}).filter(([k, list]) => /^[gst]:[a-z]+$/.test(k) && Array.isArray(list)).map(([k, list]) => [k, [...new Set(list.filter(day))].sort().slice(-30)]));
  const asked = Object.fromEntries(Object.entries(o.asked || {}).filter(([k, a]) => /^[gst]:[a-z]+$/.test(k) && a && ["less", "keep"].includes(a.answer)).map(([k, a]) => [k, { answer: a.answer, at: String(a.at || "") }]));
  return { rests, log, asked };
}
function saveState({ scheduleSync = true } = {}) {
  if (scheduleSync && state.sync?.planBase && syncEnabled()) captureAccountDrafts();
  state.savedAtMs = Math.max(Date.now(), (state.savedAtMs || 0) + 1);
  const serialized = JSON.stringify(state);
  // A synchronous recovery copy protects the last keystroke on reload before IDB commits.
  let recoverySaved = false;
  try { localStorage.setItem(STORAGE_KEY, serialized); recoverySaved = true; } catch {}
  if (scheduleSync) scheduleAutoSync();
  updateSyncSaveLabel();
  // 通知がオンなら、この先のお知らせを送り直す（中身が同じなら送らない）。
  if (typeof queuePushSync === "function") queuePushSync();
  if (idbAvailable) {
    stateWriteQueue = stateWriteQueue.catch(()=>{}).then(()=>idbWrite(serialized)).then(()=> {
      if (localStorage.getItem(STORAGE_KEY) === serialized) localStorage.removeItem(STORAGE_KEY);
    }).catch(()=>showToast("保存容量が上限に達しました。書き出して整理してください。"));
  } else if (!recoverySaved) showToast("保存できませんでした。書き出して整理してください。");
  requestPersistentStorage();
  if (typeof queueUsage === "function") queueUsage();
  return recoverySaved;
}

// お問い合わせ用の動作の状態（名前・メモ・写真・材料は入れない）。版・同期・これからの献立の作り方の状態だけ。
function appStatusText() {
  const ls = (k) => { try { return localStorage.getItem(k) || ""; } catch { return ""; } };
  const at = Number(ls("ripigochi-latest-at")) || 0;
  const slots = Object.values(state.mealSlots || {}).filter((sl) => sl?.date >= addDaysIso(today(), -14)).sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const lines = [
    `リピごち 動作の状態（${new Date().toLocaleString("ja-JP")}）`,
    `版：${APP_VERSION}`,
    `同期：${typeof syncEnabled === "function" && syncEnabled() ? "あり" : "なし"}／閲覧者：${typeof isViewer === "function" && isViewer() ? "はい" : "いいえ"}`,
    `最新の作り方の確かめ：${at ? new Date(at).toLocaleString("ja-JP") : "まだ"}`,
    `保存したレシピ：${state.recipes.length}件`,
    "献立（14日前から）：",
    ...slots.map((sl) => {
      const r = sl.recipe || {};
      const kind = typeof sourceKind === "function" ? sourceKind(r) : "";
      return `- ${sl.date} ${sl.status} 「${String(r.title || "").slice(0, 24)}」 手順${(r.steps || []).length} 動画:${(typeof videoOfRecipe === "function" && videoOfRecipe(r)) || "なし"} 種類:${kind || "目印なし"} 版:${String(r.sourceRevision || r.catalog?.revision || "").slice(0, 8) || "なし"}${r.sourcePending ? ` 新しい作り方あり(手順${(r.sourcePending.steps || []).length})` : ""}${r.sourceDismissed ? " このまま" : ""} 更新:${r.updatedAt || "なし"}`;
    }),
  ];
  return lines.join("\n");
}
function addDaysIso(date, n) { const d = new Date(`${date}T12:00:00`); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; }

function nowIso() {
  return new Date().toISOString();
}

function touchSettings() {
  state.settingsUpdatedAt = nowIso();
}

function generateId(prefix) {
  return `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}

function syncEnabled() {
  return Boolean(API_BASE_URL && state?.sync?.roomId && !state.sync.paused && (!state.sync.accountEmail || (account?.email === state.sync.accountEmail && authToken())));
}

function normalizeSyncCode(code) {
  return String(code || "").normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();
}

async function deriveSyncRoomId(code) {
  const bytes = new TextEncoder().encode(`${SYNC_ROOM_SALT}:${code}`);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

// 端末間で共有するのはデータ本体だけ。画面状態や入力中の下書きは端末ごとに残す。
function buildSyncPayload() {
  return {
    version: 1,
    planProtocol: 1,
    settingsUpdatedAt: state.settingsUpdatedAt || "",
    family: state.family,
    servingCount: getServingCount(),
    recipes: state.recipes,
    evaluations: state.evaluations,
    tombstones: state.tombstones,
    planOverrides: state.planOverrides,
    householdProfile: state.householdProfile,
    mealSlots: state.mealSlots,
    planDrafts: state.planDrafts || {},
    shoppingMarks: state.shoppingMarks,
    manualShopping: state.manualShopping,
    shopExtras: state.shopExtras || {},
    itemPrefs: state.itemPrefs || {},
    portion: normalizePortion(state.portion),
    portionByRecipe: state.portionByRecipe || {},
    lowSalt: state.lowSalt || {},
    pantryMeta: state.pantryMeta || {},
    requests: state.requests || {},
    roles: state.roles || { members: {}, updatedAt: "" },
    memberPrefs: state.memberPrefs || {},
    round: state.round || {},
    rhythm: state.rhythm || {},
    shopDone: state.shopDone || {},
    shopUndone: state.shopUndone || {},
    aisleOverrides: state.aisleOverrides || {},
    creatorNames: state.creatorNames || {},
    folders: state.folders || {},
    starterPref: state.starterPref || {},
    sharedPolicies: state.sharedPolicies || {},
    leftovers: state.leftovers || { items: {}, updatedAt: "" }
  };
}
// 残っている食材：名前（30字まで）と確かめた日時。30品まで。何度通しても同じ。
function normalizeLeftovers(raw) {
  // 30品を超える時は、確かめた日時が新しいものから残す（古いものがたまって、新しく足した物が落ちないように）。
  const entries = [];
  for (const [name, v] of Object.entries(raw?.items && typeof raw.items === "object" && !Array.isArray(raw.items) ? raw.items : {})) {
    const n = String(name || "").normalize("NFKC").trim().slice(0, 30);
    if (n && !entries.some(([x]) => x === n)) entries.push([n, { at: normalizeTimestamp(v?.at) }]);
  }
  entries.sort((a, b) => (b[1].at || "").localeCompare(a[1].at || "") || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  return { items: Object.fromEntries(entries.slice(0, 30)), updatedAt: normalizeTimestamp(raw?.updatedAt) };
}

function recipeStamp(recipe) {
  return recipe.updatedAt || recipe.savedAt || "";
}

function evaluationStamp(evaluation) {
  return evaluation.updatedAt || evaluation.cookedAt || "";
}

function mergeSyncPayloads(local, remote) {
  const tombstones = mergeTombstones(local.tombstones, remote.tombstones);
  const recipes = mergeItemsById(local.recipes, remote.recipes, tombstones.recipes, recipeStamp);
  recipes.sort((a, b) => String(b.savedAt || "").localeCompare(String(a.savedAt || "")));
  const evaluations = mergeItemsById(local.evaluations, remote.evaluations, tombstones.evaluations, evaluationStamp);
  evaluations.sort((a, b) => evaluationStamp(b).localeCompare(evaluationStamp(a)));
  const settingsSource = (local.settingsUpdatedAt || "") >= (remote.settingsUpdatedAt || "") ? local : remote;
  return {
    version: 1,
    settingsUpdatedAt: settingsSource.settingsUpdatedAt || "",
    family: Array.isArray(settingsSource.family) && settingsSource.family.length ? settingsSource.family : local.family,
    servingCount: settingsSource.servingCount,
    // 食べる量は人数と同じく「設定」：あとから変えた端末の値にそろえる（2026-11-20）
    portion: settingsSource.portion,
    portionByRecipe: settingsSource.portionByRecipe,
    recipes,
    evaluations,
    tombstones,
    planOverrides: { ...(remote.planOverrides || {}), ...(local.planOverrides || {}) },
    householdProfile: Object.values(Lifestyle.mergeMap({household:local.householdProfile || {updatedAt:''}}, {household:remote.householdProfile || {updatedAt:''}}))[0],
    mealSlots: Lifestyle.mergeMap(local.mealSlots, remote.mealSlots),
    shoppingMarks: Lifestyle.mergeMap(local.shoppingMarks, remote.shoppingMarks),
    manualShopping: Lifestyle.mergeMap(local.manualShopping, remote.manualShopping),
    shopExtras: Lifestyle.mergeMap(local.shopExtras || {}, remote.shopExtras || {}),
    itemPrefs: Lifestyle.mergeMap(local.itemPrefs || {}, remote.itemPrefs || {}),
    // 🧂 減塩版：レシピごとに、あとから変えた方（APP_MAP §83）
    lowSalt: Lifestyle.mergeMap(local.lowSalt || {}, remote.lowSalt || {}),
    pantryMeta: Lifestyle.mergeMap(local.pantryMeta || {}, remote.pantryMeta || {}),
    requests: Lifestyle.mergeMap(local.requests, remote.requests),
    roles: (remote.roles?.updatedAt || "") > (local.roles?.updatedAt || "") ? remote.roles : local.roles,
    memberPrefs: Lifestyle.mergeMap(local.memberPrefs, remote.memberPrefs),
    round: (remote.round?.updatedAt || "") > (local.round?.updatedAt || "") ? remote.round : local.round,
    rhythm: (remote.rhythm?.updatedAt || "") > (local.rhythm?.updatedAt || "") ? remote.rhythm : local.rhythm,
    ...mergeShopDone(local.shopDone, remote.shopDone, local.shopUndone, remote.shopUndone),
    aisleOverrides: Lifestyle.mergeMap(local.aisleOverrides, remote.aisleOverrides),
    creatorNames: Lifestyle.mergeMap(local.creatorNames, remote.creatorNames),
    folders: Lifestyle.mergeMap(local.folders, remote.folders),
    starterPref: (remote.starterPref?.updatedAt || "") > (local.starterPref?.updatedAt || "") ? remote.starterPref : local.starterPref,
    // 人ごとに新しいほう（止めた時も { on:false } を新しい日時で書くので、止めたことが相手の端末に届く）。
    // ほかの端末が書いた分は、サーバーから消えていたら送り返さない（古い版の書き戻しのあと、古い「見せる」が戻らないように）。
    // 残っている食材は、家族のだれかが最後に直したものを使う（まるごと新しいほう）。
    leftovers: (remote.leftovers?.updatedAt || "") > (local.leftovers?.updatedAt || "") ? remote.leftovers : local.leftovers,
    sharedPolicies: typeof ProfileTalk === "undefined" ? local.sharedPolicies || {} : ProfileTalk.mergeShared(local.sharedPolicies, remote.sharedPolicies, typeof deviceKey === "function" ? deviceKey() : "")
  };
}

function mergeTombstones(local, remote) {
  const merge = (a = {}, b = {}) => {
    const result = { ...a };
    Object.entries(b).forEach(([id, deletedAt]) => {
      if (!result[id] || result[id] < deletedAt) result[id] = deletedAt;
    });
    return result;
  };
  return {
    recipes: merge(local?.recipes, remote?.recipes),
    evaluations: merge(local?.evaluations, remote?.evaluations)
  };
}

function mergeItemsById(localItems, remoteItems, tombstones, stampOf) {
  const byId = new Map();
  [...(Array.isArray(remoteItems) ? remoteItems : []), ...(Array.isArray(localItems) ? localItems : [])].forEach((item) => {
    if (!item?.id) return;
    const existing = byId.get(item.id);
    if (!existing || stampOf(item) >= stampOf(existing)) byId.set(item.id, item);
  });
  return Array.from(byId.values()).filter((item) => {
    const deletedAt = tombstones[item.id];
    // 削除より後に更新された記録だけ復活を許す
    return !deletedAt || stampOf(item) > deletedAt;
  });
}

function applySyncPayload(payload) {
  const family = Array.isArray(payload.family) && payload.family.length ? payload.family : state.family;
  state.family = family;
  state.servingCount = normalizeServingCount(payload.servingCount ?? family.length);
  state.settingsUpdatedAt = normalizeTimestamp(payload.settingsUpdatedAt);
  state.recipes = normalizeRecipes(Array.isArray(payload.recipes) ? payload.recipes : []);
  state.evaluations = normalizeEvaluations(Array.isArray(payload.evaluations) ? payload.evaluations : [], family);
  state.tombstones = normalizeTombstones(payload.tombstones);
  state.planOverrides = normalizePlanOverrides(payload.planOverrides);
  state.mealSlots = Lifestyle.normalizeSlots(payload.mealSlots || state.mealSlots);
  state.planDrafts = normalizePlanDrafts(payload.planDrafts, payload.tombstones?.recipes);
  state.shoppingMarks = normalizeShoppingMarks(payload.shoppingMarks || state.shoppingMarks);
  state.manualShopping = normalizeManualShopping(payload.manualShopping || state.manualShopping);
  if (payload.shopExtras !== undefined) state.shopExtras = normalizeShopExtras(payload.shopExtras);
  state.itemPrefs = normalizeItemPrefs(payload.itemPrefs || state.itemPrefs);
  if (payload.portion !== undefined) state.portion = normalizePortion(payload.portion);
  if (payload.portionByRecipe !== undefined) state.portionByRecipe = normalizePortionMap(payload.portionByRecipe);
  if (payload.lowSalt !== undefined) state.lowSalt = normalizeLowSaltMap(payload.lowSalt);
  state.pantryMeta = normalizePantryMeta(payload.pantryMeta || state.pantryMeta);
  state.requests = normalizeRequests(payload.requests || state.requests);
  state.roles = normalizeRoles(payload.roles || state.roles);
  state.memberPrefs = normalizeMemberPrefs(payload.memberPrefs || state.memberPrefs);
  state.round = normalizeRound(payload.round || state.round);
  state.rhythm = normalizeRhythm(payload.rhythm || state.rhythm);
  state.shopDone = normalizeShopDone(payload.shopDone || state.shopDone);
  state.shopUndone = normalizeShopDone(payload.shopUndone || state.shopUndone);
  state.aisleOverrides = normalizeAisleOverrides(payload.aisleOverrides || state.aisleOverrides);
  state.creatorNames = normalizeCreatorNames(payload.creatorNames || state.creatorNames);
  state.folders = normalizeFolders(payload.folders || state.folders);
  state.starterPref = normalizeStarterPref(payload.starterPref || state.starterPref);
  if (typeof ProfileTalk !== "undefined") state.sharedPolicies = ProfileTalk.normalizeShared(payload.sharedPolicies || state.sharedPolicies);
  state.leftovers = normalizeLeftovers(payload.leftovers || state.leftovers);
  if (payload.householdProfile) state.householdProfile = {equipment:Lifestyle.profile(payload.householdProfile).equipment,pantry:Lifestyle.profile(payload.householdProfile).pantry,updatedAt:normalizeTimestamp(payload.householdProfile.updatedAt)};
  // Personal preferences/restrictions and the onboarding draft never leave this device via sync.
  state.repeatDraft = normalizeRepeatDraft(state.repeatDraft, family);
  if (state.selectedRecipeId && !recipeById(state.selectedRecipeId)) {
    state.selectedRecipeId = state.recipes[0]?.id || null;
  }
  if (state.editingRecipeId && !recipeById(state.editingRecipeId)) {
    state.editingRecipeId = null;
  }
  Object.keys(state.planOverrides).forEach((date) => {
    if (!allDinnerRecipes().some(r => r.id === state.planOverrides[date])) delete state.planOverrides[date];
  });
}

// 同期の取り込みで画面を描き直してはいけない時：入力の途中・料理モードのほか、画面の動画を再生している間
// （描き直すと動画の iframe が作り直されて、再生が止まり続きから見られない。review fix #146）。
function syncRenderBusy() {
  if (hasUnsavedWork()) return true;
  return typeof videoPlayer !== "undefined" && !!videoPlayer.playing && !!document.querySelector?.(".creator-credit .video-frame");
}
// 家族で見ている間の「相手の変更を取りにいく」を、いま動かしてよいか。
// 入力の途中・料理モード中などは、取り込みの描き直しで消えないように止める。
function shouldPollSync() {
  if (!state || !syncEnabled() || syncInFlight || (!state.sync.accountEmail && Object.keys(state.sync.conflicts || {}).length) || (authToken() && !account)) return false;
  if (typeof document !== "undefined" && document.visibilityState === "hidden") return false;
  if ((state.family || []).length < 2 && !state.sync.accountEmail) return false;
  return !syncRenderBusy();
}
// 入力の途中で描き直しを見送った分を、入力が終わったら描く。
function flushSyncRender() {
  if (!syncRenderPending || syncRenderBusy()) return false;
  syncRenderPending = false;
  render();
  return true;
}
function startSyncPolling() {
  setInterval(() => { if (!flushSyncRender() && shouldPollSync()) { if (account) ensureAccountSync().catch(e => { syncRuntimeStatus = syncErrorText(e); updateSyncSaveLabel(); }); else syncNow({ silent: true }); } }, SYNC_POLL_MS);
}

function scheduleAutoSync() {
  if (!syncEnabled()) return;
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => {
    if (!syncEnabled()) return;
    if (JSON.stringify(buildSyncPayload()) === lastSyncedFingerprint) return;
    if (account) ensureAccountSync().catch(e => { syncRuntimeStatus = syncErrorText(e); updateSyncSaveLabel(); });
    else syncNow({ silent: true });
  }, SYNC_DEBOUNCE_MS);
}

// サーバーの最新を取り込み→マージ→書き戻し。他端末が先に書いた場合(409)は取り直して繰り返す。
// ---- 同期の通信を小さくする ----
// 料理写真は同期データから外し、1枚ずつ一度だけ送る（データ内は "sync-photo:<SHA-256>"）。
// 相手の版が変わっていなければ中身は受け取らない。送るデータは圧縮する。
const PHOTO_REF = "sync-photo:";
const isDataPhoto = (v) => typeof v === "string" && v.startsWith("data:image/");
const photoHashes = new Map();
const photoCache = new Map();
async function sha256Hex(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
async function photoHash(url) {
  if (!photoHashes.has(url)) photoHashes.set(url, await sha256Hex(url));
  return photoHashes.get(url);
}
const knownPhotosKey = () => `ripigochi-photos-${state.sync.roomId.slice(0, 16)}`;
function knownPhotos() {
  try { return new Set(JSON.parse(localStorage.getItem(knownPhotosKey()) || "[]")); } catch { return new Set(); }
}
function rememberPhotos(set) { try { localStorage.setItem(knownPhotosKey(), JSON.stringify([...set].slice(-2000))); } catch {} }
const roomUrl = () => `${API_BASE_URL}/api/sync/rooms/${state.sync.roomId}`;
async function uploadPhoto(hash, data) {
  try { return (await fetchWithTimeout(`${roomUrl()}/photos/${hash}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ data }) }, 15_000)).ok; } catch { return false; }
}
async function downloadPhoto(hash) {
  if (photoCache.has(hash)) return photoCache.get(hash);
  try {
    const response = await fetchWithTimeout(`${roomUrl()}/photos/${hash}`, {}, 15_000);
    if (!response.ok) return "";
    const { data } = await response.json();
    if (!isDataPhoto(data) || (await sha256Hex(data)) !== hash) return "";
    photoCache.set(hash, data); photoHashes.set(data, hash);
    return data;
  } catch { return ""; }
}
// 送る形：送り済みの写真は参照に置き換える（まだの写真は1回の同期で20枚まで送る。送れなければそのまま埋め込む）。
async function toWire(payload) {
  const known = knownPhotos();
  let uploads = 0;
  const evaluations = [];
  for (const e of payload.evaluations || []) {
    if (!isDataPhoto(e.photo)) { evaluations.push(e); continue; }
    const hash = await photoHash(e.photo);
    if (!known.has(hash) && uploads < 20) { uploads++; if (await uploadPhoto(hash, e.photo)) known.add(hash); }
    evaluations.push(known.has(hash) ? { ...e, photo: PHOTO_REF + hash } : e);
  }
  rememberPhotos(known);
  return { ...payload, evaluations };
}
// 受け取った形：参照を写真に戻す（手元にある写真はそれを使い、ない写真だけ取りに行く）。
async function fromWire(data) {
  if (!Array.isArray(data?.evaluations)) return data;
  const local = new Map();
  for (const e of state.evaluations) if (isDataPhoto(e.photo)) local.set(await photoHash(e.photo), e.photo);
  const known = knownPhotos();
  const evaluations = [];
  for (const e of data.evaluations) {
    if (typeof e?.photo !== "string" || !e.photo.startsWith(PHOTO_REF)) { evaluations.push(e); continue; }
    const hash = e.photo.slice(PHOTO_REF.length);
    known.add(hash);
    const url = local.get(hash) || (await downloadPhoto(hash));
    // 取れなかった写真は参照のまま持っておき、次の同期でまた取りに行く（消して送り返さない）。
    evaluations.push(url ? { ...e, photo: url } : e);
  }
  rememberPhotos(known);
  return { ...data, evaluations };
}
async function resolvePendingPhotos() {
  let changed = false;
  for (const e of state.evaluations) {
    if (typeof e.photo !== "string" || !e.photo.startsWith(PHOTO_REF)) continue;
    const url = await downloadPhoto(e.photo.slice(PHOTO_REF.length));
    if (url) { e.photo = url; changed = true; }
  }
  return changed;
}
async function jsonRequestBody(value) {
  const text = JSON.stringify(value);
  if (typeof CompressionStream === "undefined" || text.length < 2048) return { body: text, headers: { "Content-Type": "application/json" } };
  const stream = new Blob([text]).stream().pipeThrough(new CompressionStream("gzip"));
  return { body: await new Response(stream).blob(), headers: { "Content-Type": "application/json", "Content-Encoding": "gzip" } };
}
// 献立は端末時計ではなく、最後に共有できた内容との差分でまとめる。
function normalizePlanDrafts(raw, deleted = {}) {
  return Object.fromEntries(Object.entries(raw && typeof raw === "object" ? raw : {}).filter(([date, r]) => /^\d{4}-\d{2}-\d{2}$/.test(date) && r?.id && r?.title && (!deleted?.[r.id] || recipeStamp(r) > deleted[r.id])).map(([date, r]) => [date, normalizeRecipes([r])[0]]).filter(([, r]) => r));
}
function captureAccountDrafts() {
  if (!state.sync?.accountEmail || !state.onboarded || isViewer()) return;
  const plan = dailyPlan();
  state.planDrafts ||= {};
  for (const day of plan) {
    if (state.mealSlots[day.date]?.status && state.mealSlots[day.date].status !== "removed") delete state.planDrafts[day.date];
    else if (state.planOverrides[day.date]) {
      const selected = allDinnerRecipes().find(r => r.id === state.planOverrides[day.date]);
      if (selected) state.planDrafts[day.date] = clone(selected);
    }
    else if (day.candidate?.recipe && !state.planDrafts[day.date]) state.planDrafts[day.date] = clone(day.candidate.recipe);
  }
}
function planSnapshot(payload) {
  const result = {};
  const slots = Lifestyle.normalizeSlots(payload.mealSlots || {}), overrides = payload.planOverrides || {}, drafts = normalizePlanDrafts(payload.planDrafts, payload.tombstones?.recipes);
  for (const date of new Set([...Object.keys(slots), ...Object.keys(overrides), ...Object.keys(drafts)])) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
    result[date] = { slot: slots[date] || null, override: overrides[date] || "", ...(drafts[date] ? { draft: drafts[date] } : {}) };
  }
  return clone(result);
}
function stablePlan(value) {
  if (Array.isArray(value)) return value.map(stablePlan);
  if (value && typeof value === "object") return Object.fromEntries(Object.keys(value).filter(k => k !== "updatedAt").sort().map(k => [k, stablePlan(value[k])]));
  return value;
}
const samePlan = (a, b) => JSON.stringify(stablePlan(a || null)) === JSON.stringify(stablePlan(b || null));
function mergePlans(local, remote, base) {
  const plan = {}, conflicts = {};
  for (const date of new Set([...Object.keys(local), ...Object.keys(remote), ...Object.keys(base || {})])) {
    const l = local[date] || null, r = remote[date] || null, b = base?.[date] || null;
    let value;
    if (samePlan(l, r)) value = l;
    else if (base && samePlan(l, b)) value = r;
    else if (base && samePlan(r, b)) value = l;
    else if (!base && (!l || !r)) value = l || r;
    else { conflicts[date] = { local: l, remote: r }; value = l; }
    if (value) plan[date] = value;
  }
  return { plan, conflicts };
}
function putPlan(payload, plan) {
  payload.mealSlots = {}; payload.planOverrides = {}; payload.planDrafts = {};
  for (const [date, value] of Object.entries(plan || {})) {
    if (value?.slot) payload.mealSlots[date] = clone(value.slot);
    if (value?.override) payload.planOverrides[date] = value.override;
    if (value?.draft) payload.planDrafts[date] = clone(value.draft);
  }
  return payload;
}
async function saveIntegrationBackup(roomId) {
  const key = `ripigochi-before-sync:${roomId}`;
  let exists;
  try { exists = localStorage.getItem(key); } catch {}
  if (!exists && idbAvailable) exists = await idbRead(key).catch(() => null);
  if (!exists) {
    const value = JSON.stringify({ at: nowIso(), payload: buildSyncPayload(), me: state.me });
    let saved = false;
    if (idbAvailable) { try { await idbWrite(value, key); saved = true; } catch {} }
    if (!saved) { try { localStorage.setItem(key, value); saved = true; } catch {} }
    if (!saved) throw new Error("統合前の献立を保存できませんでした。端末の空き容量を確かめてください。");
  }
  return key;
}
async function restoreIntegrationBackup() {
  if (syncInFlight || accountSyncConnecting) { showToast("保存が終わるまで少しお待ちください。"); return; }
  const key = state.sync.backupKey;
  let raw;
  try { raw = localStorage.getItem(key); } catch {}
  if (!raw && idbAvailable) raw = await idbRead(key).catch(() => null);
  if (!raw) { showToast("統合前のデータを読み込めませんでした。"); return; }
  if (!window.confirm("統合前の献立とレシピをこの端末に戻し、共有を一時停止します。ほかの端末のデータは変更しません。よろしいですか？")) return;
  const backup = JSON.parse(raw);
  clearTimeout(syncTimer);
  state.sync.paused = true; state.sync.conflicts = {};
  applySyncPayload(backup.payload);
  state.me = backup.me;
  saveState({ scheduleSync: false }); render();
}
function syncErrorText(error) {
  if (/統合前|保存先|合言葉|別の端末|ログイン|アプリを最新/.test(error?.message || "")) return error.message;
  return "つながりませんでした。変更はこの端末に残っています。もう一度お試しください。";
}
function syncSaveLabel() {
  if (state.sync?.paused) return "共有を一時停止中・この端末に保存";
  if (Object.keys(state.sync?.conflicts || {}).length) return "献立の確認が必要・未送信";
  if (syncInFlight || accountSyncConnecting) return "保存中…";
  if (authToken() && (!account || !state.sync?.accountEmail)) return "未送信・アカウントへの接続待ち";
  if (!syncEnabled()) return "この端末に保存";
  if (syncRuntimeStatus || JSON.stringify(buildSyncPayload()) !== lastSyncedFingerprint) return "未送信・この端末に保存";
  return "保存済み";
}
function updateSyncSaveLabel() {
  const el = document.querySelector?.("#sync-save-label");
  if (el) el.textContent = syncSaveLabel();
}
function planChoiceLabel(value) {
  if (!value) return "献立なし";
  if (value.slot?.status === "off") return "外食・中食";
  if (value.slot?.status === "removed") return "献立を取り消し";
  return value.slot?.recipe?.title || allDinnerRecipes().find(r => r.id === value.override)?.title || value.draft?.title || "未確定の献立";
}
function renderPlanConflictChoices(conflicts) {
  if(!Object.keys(conflicts).length)return "";
  if(isViewer())return '<p>献立の変更が重なっています。閲覧者は共有先の献立にそろえて再開できます。統合前のデータはこの端末に残ります。</p><button type="button" class="secondary-button" data-action="sync-viewer-accept">共有先の献立にそろえる</button>';
  if(!canResolvePlans())return `<h3>メイン端末で献立を確認してください</h3><p>${escapeHtml(mainDeviceName())}でリピごちを開くと、残す献立を選べます。この端末の変更は保存されています。</p>`;
  return `<h3>同じ日の献立が変更されています</h3><p>残す献立を選んでください。すべて選ぶまで共有先は書き換えません。</p>${Object.entries(conflicts).map(([date,c])=>`<div class="sync-plan-choice"><b>${escapeHtml(date)}</b><button type="button" class="secondary-button" data-action="sync-plan-local" data-date="${escapeAttr(date)}">この端末：${escapeHtml(planChoiceLabel(c.local ?? planSnapshot(state)[date]))}</button><button type="button" class="secondary-button" data-action="sync-plan-remote" data-date="${escapeAttr(date)}">${escapeHtml(c.sourceLabel || '共有先')}：${escapeHtml(planChoiceLabel(c.remote))}</button></div>`).join('')}`;
}
function renderSyncSavePanel() {
  const conflicts = state.sync?.conflicts || {};
  // 共有もログインもしていない1人の時は、伝えることがないので出さない（2026-10-27 のユーザーの判断。守り方は設定の「データの保護状態」で）。
  const restore = state.view === "settings" && state.sync?.backupKey;
  if (syncSaveLabel() === "この端末に保存" && !syncRuntimeStatus && !authToken() && !state.sync?.roomId && !restore) return "";
  // 「保存済み」「保存中…」「未送信」のように、押すことがない時は出さない（2026-10-28 のユーザーの判断：常に出ていると邪魔）。
  // 出すのは、保存の失敗・献立の重なり・共有の一時停止の時だけ。設定の画面では、いつでも確かめられるように出す。
  if (state.view !== "settings" && !syncRuntimeStatus && !Object.keys(conflicts).length && !state.sync?.paused) return "";
  return `<section class="sync-save-panel" aria-label="献立の保存状態"><p id="sync-save-label" role="status">${escapeHtml(syncSaveLabel())}</p>${renderPlanConflictChoices(conflicts)}${syncRuntimeStatus ? `<p class="small">${escapeHtml(syncRuntimeStatus)}</p>` : ""}${state.sync?.paused ? '<button type="button" class="secondary-button" data-action="sync-resume">共有を再開して献立を確かめる</button>' : authToken() || state.sync?.roomId ? '<button type="button" class="text-button" data-action="sync-retry">保存を確かめる</button>' : ""}${restore ? '<button type="button" class="text-button" data-action="sync-restore">統合前の献立に戻す</button>' : ""}</section>`;
}
async function handleSyncPlanAction(action, data) {
  if (action === "sync-viewer-accept") {
    if (!isViewer() || syncInFlight || accountSyncConnecting) return true;
    try {
      if (account && state.sync.deviceState) await deviceRequest({action:'withdraw'});
      state.sync.submittedPlan=null;state.sync.reviewedProposal=null;
      await syncNow({silent:true,acceptSharedPlan:true});
    } catch(e) { syncRuntimeStatus=syncErrorText(e); }
    render();return true;
  }
  if (action === "sync-restore") { await restoreIntegrationBackup(); return true; }
  if (action === "sync-retry" || action === "sync-resume") {
    state.sync.paused = false; saveState({ scheduleSync: false });
    if (authToken()) { if (!account) await loadAuth(); else await ensureAccountSync().catch(e => { syncRuntimeStatus = syncErrorText(e); }); }
    else await syncNow({ silent: true });
    render(); return true;
  }
  if (!["sync-plan-local", "sync-plan-remote"].includes(action)) return false;
  if(account && state.sync.deviceState) { try { await deviceRequest(); } catch(e) { showToast(syncErrorText(e)); return true; } }
  const c = state.sync.conflicts?.[data.date];
  if (!c || syncInFlight || !canResolvePlans() || isViewer()) return true;
  const plan = planSnapshot(state);
  let chosen = action === "sync-plan-local" ? (c.local ?? plan[data.date]) : c.remote;
  if (action === "sync-plan-local" && chosen?.slot?.recipe?.discover && typeof saveOwnRecipe === "function") {
    const own = saveOwnRecipe(chosen.slot.recipe);
    chosen = { ...chosen, slot: { ...chosen.slot, recipe: own } };
  }
  if (chosen) plan[data.date] = chosen; else delete plan[data.date];
  putPlan(state, plan);
  delete state.sync.conflicts[data.date];
  saveState(); render();
  if (!Object.keys(state.sync.conflicts).length) { if(account) await ensureAccountSync().catch(e=>{syncRuntimeStatus=syncErrorText(e);}); else await syncNow({ silent: true }); }
  return true;
}

async function syncOnce({ full = false, acceptSharedPlan = false } = {}) {
  const room = state.sync.roomId;
  const stillHere = () => { if (state.sync.roomId !== room || !syncEnabled()) throw new Error("保存先が変わりました。もう一度確かめてください。"); };
  if (!state.sync.backupKey) { const key = await saveIntegrationBackup(room); stillHere(); state.sync.backupKey = key; }
  stillHere();
  let changedLocal = await resolvePendingPhotos();
  const since = !acceptSharedPlan && !full && state.sync.planBase && state.sync.revision ? state.sync.revision : "";
  const response = await fetchWithTimeout(since ? `${roomUrl()}?since=${encodeURIComponent(since)}` : roomUrl(), {}, 15_000);
  if (!response.ok) throw new Error("sync_fetch_failed");
  const remote = await response.json();
  stillHere();
  if (acceptSharedPlan && !remote.found) throw new Error("sync_fetch_failed");
  let payload = clone(buildSyncPayload());
  let baseRevision = remote.found ? remote.revision : "";
  if (remote.found && remote.unchanged) {
    // 相手は前回から変わっていない：手元も変わっていなければ、何も送らない。
    const localHash = await sha256Hex(JSON.stringify(payload));
    if (localHash === state.sync.sentHash) { lastSyncedFingerprint = JSON.stringify(payload); return { done: true, changedLocal }; }
  } else if (remote.found) {
    const remoteData = await fromWire(remote.data || {});
    stillHere();
    payload = clone(buildSyncPayload());
    const before = JSON.stringify(payload);
    const remotePlan = planSnapshot(remoteData);
    const plans = acceptSharedPlan ? {plan:remotePlan,conflicts:{}} : mergePlans(planSnapshot(payload), remotePlan, state.sync.planBase);
    const merged = putPlan(mergeSyncPayloads(payload, remoteData), plans.plan);
    state.sync.planBase = remotePlan;
    state.sync.conflicts = plans.conflicts;
    if (JSON.stringify(merged) !== before) {
      if (state.view === "register") captureDraft();
      applySyncPayload(merged);
      changedLocal = true;
    }
    payload = clone(buildSyncPayload());
    if (Object.keys(state.sync.conflicts).length) { saveState({ scheduleSync: false }); return { done: false, conflict: true, changedLocal: true }; }
  }
  captureAccountDrafts();
  payload = clone(buildSyncPayload());
  const wire = await toWire(payload);
  stillHere();
  if (remote.found && !remote.unchanged && JSON.stringify(wire) === JSON.stringify(remote.data)) {
    state.sync.revision = remote.revision;
    state.sync.sentHash = await sha256Hex(JSON.stringify(payload));
    lastSyncedFingerprint = JSON.stringify(payload);
    state.sync.planBase = planSnapshot(payload);
    return { done: true, changedLocal };
  }
  const request = await jsonRequestBody({ baseRevision, data: wire });
  stillHere();
  const putResponse = await fetchWithTimeout(roomUrl(), { method: "PUT", headers: request.headers, body: request.body }, 15_000);
  // 先に別の端末が保存していたら、次は中身ごと取り直してまとめる。
  if (putResponse.status === 409) { state.sync.revision = ""; return { done: false, changedLocal }; }
  if (!putResponse.ok) throw new Error("sync_push_failed");
  const saved = await putResponse.json().catch(() => ({}));
  stillHere();
  state.sync.planBase = planSnapshot(payload);
  state.sync.revision = typeof saved.revision === "string" ? saved.revision : "";
  state.sync.sentHash = await sha256Hex(JSON.stringify(payload));
  lastSyncedFingerprint = JSON.stringify(payload);
  return { done: true, changedLocal };
}

async function syncNow({ silent = false, fromAccount = false, acceptSharedPlan = false } = {}) {
  if (accountSyncConnecting && !fromAccount) { syncQueued = true; return false; }
  if (acceptSharedPlan && !isViewer()) return false;
  if (!syncEnabled() || (!acceptSharedPlan && Object.keys(state.sync.conflicts || {}).length) || (authToken() && !account)) return false;
  if (syncInFlight) {
    syncQueued = true;
    return false;
  }
  syncInFlight = true;
  updateSyncSaveLabel();
  let changedLocal = false;
  let succeeded = false;
  try {
    for (let attempt = 0; attempt < 3 && !succeeded; attempt += 1) {
      const result = await syncOnce({acceptSharedPlan});
      changedLocal = changedLocal || result.changedLocal;
      if (result.conflict) { if(account && state.sync.deviceState) await submitPlanForMain(); return false; }
      succeeded = result.done;
    }
    if (!succeeded) throw new Error("sync_conflict");
    state.sync.lastSyncAt = nowIso();
    syncRuntimeStatus = "";
    saveState({ scheduleSync: false });
    if (!silent) showToast("同期しました。");
  } catch (error) {
    syncRuntimeStatus = syncErrorText(error);
    if (changedLocal) saveState({ scheduleSync: false });
    if (!silent) showToast("同期に失敗しました。通信環境を確認してください。");
  } finally {
    syncInFlight = false;
    updateSyncSaveLabel();
    if (changedLocal) {
      // 返事を待っている間に入力が始まっていたら、描き直さない（入力が消えないように。入力が終わったら flushSyncRender が描く。review fix #146）。
      if (silent && syncRenderBusy()) syncRenderPending = true;
      else {
        if (state.view === "register") captureDraft();
        render();
      }
    }
    if (syncQueued) {
      syncQueued = false;
      scheduleAutoSync();
    }
  }
  return succeeded;
}

async function connectSync() {
  const rawCode = document.querySelector("#sync-code")?.value || "";
  const code = normalizeSyncCode(rawCode);
  if (code.length < SYNC_MIN_CODE_LENGTH) {
    showToast(`合言葉は${SYNC_MIN_CODE_LENGTH}文字以上にしてください。`);
    return;
  }
  if (!crypto?.subtle) {
    showToast("この環境では同期機能を使えません。");
    return;
  }
  const succeeded = await connectRoom(rawCode.trim());
  if (!succeeded && !Object.keys(state.sync.conflicts || {}).length) showToast("つながりませんでした。もう一度お試しください。");
  else if (succeeded) showToast("合言葉でつながりました。");
  render();
}

async function disconnectSync() {
  if (!window.confirm(account?.syncManaged ? "家族との共有をやめ、同じアカウントの端末だけの保存先に移ります。家族の端末にもデータは残ります。よろしいですか？" : "この端末の共有をやめます。データはこの端末に残り、家族の端末にも残ります。よろしいですか？")) return;
  if (syncInFlight || accountSyncConnecting) { showToast("保存が終わるまで少しお待ちください。"); return; }
  if (account?.syncManaged) {
    try { account = await authPost("sync", { switchRoom: true, expectedCode: account.syncCode }, true); }
    catch (e) { showToast(e.message); return; }
  }
  clearTimeout(syncTimer);
  state.sync = { code: "", roomId: "", lastSyncAt: "" };
  lastSyncedFingerprint = "";
  syncRuntimeStatus = "";
  saveState({ scheduleSync: false });
  showToast("共有をやめました。");
  render();
  refreshTickets();
  if (account) await ensureAccountSync().catch(e => { syncRuntimeStatus = syncErrorText(e); });
  else linkAccount({ leftRoom: true });
}

function formatSyncTime(iso) {
  const date = new Date(iso);
  if (!iso || Number.isNaN(date.getTime())) return "まだありません";
  return `${date.getMonth() + 1}月${date.getDate()}日 ${date.getHours()}:${String(date.getMinutes()).padStart(2, "0")}`;
}

function applySharedUrlFromLocation() {
  const params = new URLSearchParams(location.search);
  const sharedText = [params.get("url"), params.get("text"), params.get("title")]
    .filter(Boolean)
    .join(" ")
    .trim();
  if (!sharedText) return false;
  history.replaceState(null, "", location.pathname);
  if (!startRecipeFromText(sharedText)) return false;
  state.fetchStatus = "共有からURLを受け取りました。読み取っています…";
  saveState();
  return true;
}
// 共有・コピーされた文章からURLを取り出し、登録画面の下書きにする。
function startRecipeFromText(text) {
  const urlMatch = String(text || "").match(/https?:\/\/\S+/);
  if (!urlMatch) return false;
  const sharedUrl = urlMatch[0];
  const sharedTitle = String(text).replace(sharedUrl, "").replace(/\s+/g, " ").trim();
  if (!state.onboarded) {
    // オンボーディング前の共有はデモデータを持ち込まず、空の状態で始める
    state.recipes = [];
    state.evaluations = [];
    state.selectedRecipeId = null;
    state.repeatDraft = normalizeRepeatDraft({}, state.family);
    state.onboarded = true;
  }
  state.view = "register";
  state.editingRecipeId = null;
  entryMethod = "url";
  state.draft = {
    ...clone(emptyDraft),
    title: "",
    shareTitle: sharedTitle.length >= 2 ? sharedTitle.slice(0, 100) : "",
    videoUrl: sharedUrl,
    source: detectPlatform(sharedUrl).label
  };
  state.draftThumbnailUrl = "";
  state.originalIngredients = [];
  state.extractedIngredients = [];
  state.extractedSteps = [];
  state.draftExpanded = false;
  return true;
}
const isIOSDevice = () => { const n = globalThis.navigator || {}; return /iP(hone|ad|od)/.test(n.userAgent || "") || (n.platform === "MacIntel" && n.maxTouchPoints > 1); };
const isInstalledApp = () => !!globalThis.matchMedia?.("(display-mode: standalone)").matches || globalThis.navigator?.standalone === true;
let pasteNotice = "";
// iPhoneは共有メニューにWebアプリを出せないため、「リンクをコピー → ここで貼る」で保存する。
async function pasteRecipeUrl() {
  let text = "", denied = false;
  try { text = await navigator.clipboard.readText(); } catch { denied = true; }
  if (denied || !globalThis.navigator?.clipboard?.readText) {
    // 貼り付けが許可されない端末：URL欄を開いて、長押しで貼ってもらう。
    state.view = "register"; state.editingRecipeId = null; entryMethod = "url";
    state.draft = { ...clone(emptyDraft) }; state.extractedIngredients = []; state.extractedSteps = []; state.draftExpanded = false;
    state.fetchStatus = "この端末ではボタンから貼り付けできませんでした。URL欄を長押しして「ペースト」を選び、「読み取る」を押してください。";
    pasteNotice = "";
    saveState(); render();
    setTimeout(() => document.querySelector("#recipe-url")?.focus(), 60);
    return;
  }
  if (!startRecipeFromText(text)) {
    pasteNotice = "コピーしたURLが見つかりませんでした。SNSで「共有 → リンクをコピー」してから、もう一度押してください。";
    render();
    return;
  }
  pasteNotice = "";
  state.fetchStatus = "コピーしたURLを受け取りました。材料を読み取っています…";
  saveState();
  render();
  globalThis.scrollTo?.({ top: 0, behavior: "instant" });
  setTimeout(() => document.querySelector('[data-action="fetch-caption"]:not([disabled])')?.click(), 60);
}
// 動画の保存のしかたを見たか（今日の「やること」に1回だけ出す）。保存できない端末でも、開いている間は覚えておく。
let saveGuideMemo = false;
function saveGuideSeen() { if (saveGuideMemo) return true; try { return localStorage.getItem("ripigochi-save-guide") === "seen"; } catch { return false; } }
// ＋（レシピを追加）の画面の、動画の保存のしかた（2026-10-28 にレシピタブの上から移した）。
function renderSaveSteps() {
  const ios = isIOSDevice();
  const steps = ios || !isInstalledApp()
    ? ["YouTubeで、動画の<b>「共有」→「リンクをコピー」</b>", "下の <b>📋 コピーしたURLから保存</b> を押す", "材料と作り方を確かめて保存"]
    : ["YouTubeで、動画の<b>「共有」</b>", "一覧から <b>リピごち</b> を選ぶ（「リンクをコピー」→ 📋 でもOK）", "材料と作り方を確かめて保存"];
  const homeTip = !ios && !isInstalledApp() ? `<p class="save-guide-tip">${tip("ホーム画面に追加すると、YouTubeの共有メニューにリピごちが出ます")}</p>` : "";
  return `<ol class="save-steps">${steps.map((x) => `<li>${x}</li>`).join("")}</ol>${homeTip}`;
}

function setView(view) {
  imageSession?.cancel();
  if (imageFeedback?.tone === "pending") imageFeedback = null;
  if (state.view === "register") captureDraft();
  if (typeof resetCardTrayModals === "function" && view !== state.view) resetCardTrayModals();
  profileEditing = false;
  selecting = false; selectedRecipes = new Set();
  state.view = view;
  saveState();
  render();
  globalThis.scrollTo?.({top:0,behavior:"instant"});
}

// 1回の描き直しの間は、献立の計算（dailyPlan）を1回だけにする（献立の画面と今夜の4皿で何度も作り直さない。2026-11-07）。
function render() {
  if (typeof beginPlanMemo !== "function") return renderView();
  beginPlanMemo();
  try { return renderView(); } finally { endPlanMemo(); }
}
function renderView() {
  // Google側の画面が開いている間は元のiframeを壊さない。
  if (typeof googleAuthPending === "function" && googleAuthPending() && state.view === "settings") return;
  cancelAutoAdvance();
  // 🛒 もう一品を選ぶのは、レシピタブ・レシピの画面の間だけ（APP_MAP §84）。
  if (typeof extraPick !== "undefined" && extraPick && !["collection", "recipe"].includes(state.view)) extraPick = false;
  if (typeof authTransferPage === "function" && authTransferPage()) {
    document.body.classList.remove("is-onboarding");
    document.querySelector("#app").innerHTML = `<section class="panel"><h2>ホーム画面版へログインを引き継ぐ</h2><p>SafariでGoogleログインした後、使い切りコードをホーム画面版に貼り付けます。</p></section>${renderAccountPanel() || (authLoaded ? '<p>ログインの準備ができませんでした。通信を確かめて、もう一度お試しください。</p><button type="button" class="secondary-button" data-action="auth-load-retry">もう一度読み込む</button>' : '<p>ログインの準備をしています…</p>')}`;
    bindEvents(); mountGoogleButton(); return;
  }
  if (skillQuiz) {
    document.body.classList.add("is-onboarding");
    document.querySelector("#app").innerHTML = renderSkillQuiz();
    bindEvents();
    return;
  }
  if (joinInvite) {
    document.body.classList.add("is-onboarding");
    document.querySelector("#app").innerHTML = renderJoin();
    bindEvents();
    return;
  }
  if ((!state.onboarded && !(state.view === "recipe" && linkedRecipe)) || profileEditing) {
    renderOnboarding();
    return;
  }
  document.body.classList.remove("is-onboarding");
  document.body.classList.toggle("is-viewer", isViewer());
  if (needsViewerSetup()) {
    document.body.classList.add("is-onboarding");
    document.querySelector("#app").innerHTML = renderSyncSavePanel() + renderViewerSetup();
    bindEvents();
    return;
  }
  if (isViewer() && state.view === "repeat") state.view = "today";

  document.querySelectorAll(".tab").forEach((tab) => {
    tab.setAttribute("aria-current", tab.dataset.view === ({register:"collection",playlist:"collection",recipe:"collection",cooking:"plan",recordDetails:"repeat",pantry:"shopping"}[state.view] || state.view) ? "page" : "false");
    tab.classList.toggle("is-active", tab.dataset.view === ({register:"collection",playlist:"collection",recipe:"collection",cooking:"plan",recordDetails:"repeat",pantry:"shopping"}[state.view] || state.view));
  });

  const views = {
    today: renderToday,
    shopping: renderDailyShopping,
    cooking: renderCooking,
    recordDetails: renderRecordEditor,
    register: renderRecipeEntry,
    playlist: renderPlaylistImport,
    collection: renderCollection,
    recipe: renderRecipeDetail,
    plan: renderDailyPlan,
    repeat: () => renderReflection() + (isViewer() ? "" : renderRequestLog()),
    settings: renderSettings,
    pantry: renderPantryPage,
    talk: renderTalk
  };
  if (isViewer()) Object.assign(views, { today: renderViewerToday, plan: renderViewerPlan });
  document.querySelector("#app").innerHTML = renderSyncSavePanel() + views[state.view]() + renderLimitNotice() + renderMenuViewer() + renderFeedbackSheet() + renderObjectionSheet() + (Object.keys(state.sync?.conflicts || {}).length ? "" : paywall ? renderPaywall() : "");
  placePageChrome();
  bindEvents();
  if (state.view === "plan" && typeof placePlanPages === "function") placePlanPages();
  if (typeof bindSwapSheet === "function") bindSwapSheet();
  if (state.view === "settings") mountGoogleButton();
}

// App-bar pattern: the logo on 今日, the page name elsewhere; a page's own buttons sit at the right.
const PAGE_TITLES = { plan: "献立", shopping: "買い物", collection: "レシピ", recipe: "レシピ", register: "レシピを追加", playlist: "まとめて追加", repeat: "ふりかえり", recordDetails: "記録", cooking: "作る", settings: "設定", pantry: "常備品", talk: "ごはん方針" };
function placePageChrome() {
  const title = state.view === "register" && state.editingRecipeId ? "レシピを編集" : PAGE_TITLES[state.view] || "";
  const el = document.querySelector("#page-title");
  if (el) el.textContent = title;
  document.body.classList.toggle("has-page-title", !!title);
  const slot = document.querySelector("#topbar-actions");
  if (!slot) return;
  slot.innerHTML = "";
  const actions = document.querySelector("#app .page-actions");
  if (actions) slot.appendChild(actions);
}

function renderOnboarding() { renderProfileWizard(); }

let entryMethod = "url";
let imageFeedback = null;

function renderRecipeEntry() {
  const extracted = getDraftIngredients();
  const steps = state.extractedSteps;
  const editing = !!state.editingRecipeId;
  const busy = isCaptionImporting || imageSession?.busy;
  const showDetails = shouldShowDraftDetails() && !isCaptionImporting;
  // 登録済みレシピの編集では「保存方法」は不要。新規だけ、まず取り込み方を選ぶ。
  const entry = editing ? "" : `
    <section class="hero-card register-hero">
      <div class="entry-methods" role="group" aria-label="保存方法">
        ${[["url", "リンク", "SNSの動画"], ["image", "画像", "スクショ"], ["manual", "手入力", "自分のレシピ"]].map(([method, label, hint]) => `<button type="button" data-action="entry-method" data-method="${method}" aria-pressed="${entryMethod === method}" ${busy ? "disabled" : ""}><strong>${label}</strong><small>${hint}</small></button>`).join("")}
      </div>
      <div ${entryMethod === "url" ? "" : "hidden"}>
      ${state.draft.videoUrl ? "" : `${renderSaveSteps()}<button type="button" class="primary-button full-button paste-big" data-action="paste-recipe-url">📋 コピーしたURLから保存</button>${pasteNotice ? `<p class="notice small">${escapeHtml(pasteNotice)}</p>` : ""}<p class="muted small or-line">または、URLを貼りつけて</p>`}
      <div class="quick-url-row">
        <input id="recipe-url" class="input url-input" value="${escapeAttr(state.draft.videoUrl)}" placeholder="動画のURL（YouTube）" aria-label="動画のURL">
        <button class="primary-button fetch-button" type="button" data-action="fetch-caption" ${busy ? "disabled" : ""}>${isCaptionImporting ? "読み取り中…" : "読み取る"}</button>
      </div>
      ${playlistAvailable && !state.draft.videoUrl ? '<button class="secondary-button full-button paste-inline" type="button" data-action="go-view" data-view="playlist">📺 再生リストから、まとめて追加</button>' : ""}
      </div>
      ${state.draft.readInfo && youtubeVideoId(state.draft.videoUrl) ? renderReadSteps(busy) : `${state.fetchStatus ? `<p class="notice small">${escapeHtml(state.fetchStatus)}</p>` : ""}
      ${canReadDraftVideo() ? `<button type="button" class="primary-button full-button draft-video" data-action="draft-video" ${busy ? "disabled" : ""}>${draftVideoBusy ? "動画を読んでいます…（最大2分）" : "🎬 動画から作り方を読む"}</button>` : ""}`}
    </section>`;
  return `${entry}
    ${!editing && entryMethod === "image" ? renderImageImport() : ""}
    ${showDetails ? `
    <section class="panel entry-detail-panel">
      ${editing && canRereadRecipe(recipeById(state.editingRecipeId)) ? `<div class="reread-row"><button type="button" class="secondary-button" data-action="life-reread" data-recipe="${escapeAttr(state.editingRecipeId)}" ${rereadingId ? "disabled" : ""}>${rereadingId ? "動画を読んでいます…（最大2分）" : "🎬 動画から読み直す"}</button><small>作り方がおかしい時に。読み直した内容は、保存前にここで直せます。</small></div>` : ""}
      ${state.fetchStatus && editing ? `<p class="notice small">${escapeHtml(state.fetchStatus)}</p>` : ""}
      ${editing || isViewer() ? "" : '<div id="recipe-checklist"></div>'}
      <input id="recipe-title" class="input title-input" value="${escapeAttr(state.draft.title)}" placeholder="料理名" aria-label="料理名">
      ${state.draft.requiresImageReview ? `<p class="notice">${escapeHtml((state.draft.imageWarnings || []).join(" / ") || "AIは読み違えることがあります。元画像と材料・分量・手順を照合してください。")}</p>
      <label><input id="image-reviewed" type="checkbox" ${state.draft.imageReviewed ? "checked" : ""}> 元画像と材料・分量・手順を確認しました</label>` : ""}
      ${renderSourceServingsPicker()}
      <div class="ingredient-head"><h3>材料 <small class="muted">元レシピの分量のまま</small></h3>
        <span><button class="text-button" type="button" data-action="add-ingredient">＋ 追加</button>${getOriginalIngredients().length ? '<button class="text-button" type="button" data-action="reset-ingredients">取得時に戻す</button>' : ""}</span></div>
      <div class="ingredient-editor-list">
        ${extracted.map((item, index) => renderIngredientEditorRow(item, index)).join("") || ''}
      </div>
      <h3 class="subhead">作り方</h3>
      <textarea id="recipe-steps" class="textarea steps-input" placeholder="1行に1つずつ" aria-label="作り方（1行に1つ）">${escapeHtml(steps.join("\n"))}</textarea>
      <details class="entry-extra"><summary>出典・メモ・本文</summary>
        ${editing ? `<div class="field"><label for="recipe-url">動画のURL</label><input id="recipe-url" class="input" value="${escapeAttr(state.draft.videoUrl)}"></div>` : ""}
        <div class="two-col">
          <div class="field"><label for="recipe-source">動画元</label><input id="recipe-source" class="input" value="${escapeAttr(state.draft.source)}"></div>
          <div class="field"><label for="recipe-author">投稿者・チャンネル</label><input id="recipe-author" class="input" maxlength="60" placeholder="例：〇〇ごはん" value="${escapeAttr(state.draft.author || "")}"></div>
        </div>
        <div class="field"><label>種類</label>${renderMealTypePicker(state.draft.mealType)}</div>
        <div class="field"><label for="recipe-note">自分用メモ</label><input id="recipe-note" class="input" value="${escapeAttr(state.draft.note)}"></div>
        <div class="field"><label for="recipe-caption">動画の説明文</label><textarea id="recipe-caption" class="textarea">${escapeHtml(state.draft.caption)}</textarea>
          <button class="secondary-button" type="button" data-action="extract-caption">説明文から材料・作り方を読み直す</button></div>
      </details>
      ${state.draft.catalog && API_BASE_URL ? `<details class="entry-extra"><summary>共通レシピと比較・抽出ミスを報告</summary><div class="field">
        <label for="correction-reason">抽出ミスの報告理由（好みの変更は報告不要）</label>
        <input id="correction-reason" class="input" value="${escapeAttr(state.draft.correctionReason || '')}" placeholder="例：元動画では小さじ1でした">
        <p class="muted small">送信する内容はレシピ名・材料・手順・元の人数・報告理由です。理由に個人情報を書かないでください。運営が出典を確認してから共通レシピへ反映します。</p>
        <button class="secondary-button" type="button" data-action="report-correction">抽出ミスを報告</button>
        <button class="secondary-button" type="button" data-action="compare-common">共通レシピの最新版と比較</button>
      </div></details>` : ""}
      ${renderCommonComparison()}
    </section>
    <section class="panel ingredient-edit-panel">
      ${renderPlanningFields()}
      <button class="primary-button full-button save-recipe-button" type="button" data-action="save-recipe">${editing ? "更新する" : isViewer() ? "保存して🙋リクエスト" : "このレシピを保存する"}</button>
      ${editing ? `<button class="text-button full-button" type="button" data-action="cancel-edit">編集をやめる</button>` : ""}
    </section>
    ` : ""}
  `;
}

// 読み取りの2段階：① 説明欄（無料）→ ② 動画AI（1日の上限の1回）。どこまで読めたかを1目で。②は説明欄に作り方がない時だけ使う。
function renderReadSteps(busy) {
  const r = state.draft.readInfo || {};
  const desc = { ok: ["is-ok", "✓ 材料と作り方"], ingredients: ["is-part", "△ 材料だけ（作り方なし）"], steps: ["is-part", "△ 作り方だけ（材料なし）"], none: ["is-no", "✗ 見つからず"], fail: ["is-no", "✗ 読めず"] }[r.desc] || ["", ""];
  const needVideo = !state.extractedSteps.length;
  const video = draftVideoBusy ? ["is-run", "⏳ 読んでいます…（最大2分）"]
    : r.gone ? ["is-no", "✗ 動画を見られません"]
    : r.aiLimited && r.video !== "done" ? ["is-no", "⏸ 今日のAIの上限（明日また読めます）"]
    : r.video === "done" ? ["is-ok", `✓ 作り方${state.extractedSteps.length}ステップを書き出し`]
    : r.video === "fail" ? ["is-no", "✗ 読めず（今日の回数は戻しました）"]
    : needVideo ? ["is-todo", "説明欄にない作り方を、AIが動画の音声と画面から書き出します"]
    : ["is-skip", "— 必要なし"];
  return `<ol class="read-steps" aria-label="読み取り">
    <li class="rs ${desc[0]}"><p><b>① 📝 説明欄</b><small>無料</small></p><em>${desc[1]}</em></li>
    <li class="rs ${video[0]}"><p><b>② 🎬 動画AI</b><small>1日${ticketState?.limit || 10}回まで</small></p><em>${video[1]}</em>
      ${video[0] === "is-todo" && canReadDraftVideo() ? `<button type="button" class="primary-button full-button draft-video" data-action="draft-video" ${busy ? "disabled" : ""}>🎬 動画から読む</button>` : ""}</li>
  </ol>
  ${(r.desc === "fail" || r.aiLimited || r.gone) && state.fetchStatus ? `<p class="notice small read-reason" role="status">${escapeHtml(state.fetchStatus)}</p>` : ""}
  ${state.draft.embeddable === false ? `<p class="notice small read-reason">▶ この動画は、投稿者の設定でアプリの中では再生できません。レシピは保存でき、動画は YouTube で開いて見ます。</p>` : ""}`;
}
// 🧩 レシピの完成度：埋まった項目は ✓、足りない項目は ＋（タップでその欄へ）。それぞれ「埋めると何が良くなるか」を添える。
const CHECK_ITEMS = [
  { key: "title", icon: "🍳", label: "料理名", target: "#recipe-title", gain: "献立に名前で出ます" },
  { key: "ingredients", icon: "🥕", label: "材料", target: '[data-action="add-ingredient"]', gain: "買い物リストに入ります" },
  { key: "steps", icon: "📝", label: "作り方", target: "#recipe-steps", gain: "作る画面で見ながら作れます" },
  { key: "servings", icon: "👥", label: "何人分", target: ".servings-pick", gain: "家族の人数に分量を合わせます" },
  { key: "minutes", icon: "⏱", label: "時間", target: "#planning-panel", gain: "忙しい日に合う献立に入ります" },
  { key: "equipment", icon: "🔧", label: "器具", target: ".planning-edit", gain: "持っている器具で作れる日に入ります" },
];
function checklistDone() {
  const q = (sel) => document.querySelector(sel);
  const rows = [...document.querySelectorAll(".ingredient-name-input")].filter((el) => el.value.trim()).length;
  const steps = (q("#recipe-steps")?.value || "").split("\n").filter((l) => l.trim()).length;
  const minutes = Number(q("#planning-minutes")?.value) > 0;
  const equipment = !!q("#planning-no-equipment")?.checked || document.querySelectorAll('[data-planning-field="equipment"]:checked').length > 0;
  return { title: !!q("#recipe-title")?.value.trim(), ingredients: rows > 0, steps: steps > 0, servings: !!q("#source-servings")?.value, minutes, equipment, counts: { ingredients: rows, steps } };
}
let checklistWasFull = false;
function updateChecklist() {
  const box = document.querySelector("#recipe-checklist");
  if (!box) return;
  const d = checklistDone();
  const done = CHECK_ITEMS.filter((i) => d[i.key]).length, total = CHECK_ITEMS.length;
  const next = CHECK_ITEMS.find((i) => !d[i.key]);
  const count = (i) => (i.key === "ingredients" && d.counts.ingredients ? ` ${d.counts.ingredients}` : i.key === "steps" && d.counts.steps ? ` ${d.counts.steps}` : "");
  const full = done === total;
  box.innerHTML = `<div class="ck-card ${full ? "is-full" : ""}"><div class="ck-head"><b>🧩 レシピの完成度</b><span>${done}/${total}</span></div>
    <div class="ck-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${done}"><i style="width:${Math.round((done / total) * 100)}%"></i></div>
    <div class="ck-chips">${CHECK_ITEMS.map((i) => d[i.key]
      ? `<span class="ck-chip is-done">✓ ${i.icon}${i.label}${count(i)}</span>`
      : `<button type="button" class="ck-chip" data-action="checklist-go" data-target="${escapeAttr(i.target)}">＋ ${i.icon}${i.label}</button>`).join("")}</div>
    <p class="ck-hint">${full ? "🎉 かんぺき！献立・買い物・分量がぜんぶ正確になります" : `${next.icon} ${next.label}を入れると、${next.gain}`}</p></div>`;
  if (full && !checklistWasFull) box.querySelector(".ck-card")?.classList.add("pop");
  checklistWasFull = full;
}
// 元レシピの人数：数字をタップ。読み取れた時はそれを選択済みにし、未確認の時だけ赤で知らせる。
function renderSourceServingsPicker() {
  const n = state.draft.sourceServings;
  // 5人分以上のレシピはまれ。読み取れた時だけ、その数をボタンに足す。
  const options = [1, 2, 3, 4, ...(n > 4 ? [n] : [])];
  return `<div class="servings-pick ${n == null ? "is-unknown" : ""}">
    <input id="source-servings" type="hidden" value="${escapeAttr(n ?? "")}">
    <p><b>元のレシピは何人分？</b>${n != null && state.draft.servingsDetected ? '<small>動画から読み取り</small>' : n != null && (state.draft.servingsManual || (recipeById(state.editingRecipeId)?.sourceServingsBy === "manual" && recipeById(state.editingRecipeId)?.sourceServings === n)) ? '<small>手動で設定</small>' : ""}</p>
    <div class="servings-options" role="group" aria-label="元のレシピの人数">${options.map((k) => `<button type="button" class="choice-button" data-action="set-source-servings" data-count="${k}" aria-pressed="${n === k}">${k}</button>`).join("")}<button type="button" class="choice-button" data-action="set-source-servings" data-count="" aria-pressed="${n == null}">不明</button></div>
    ${n == null ? `<p class="servings-warn">わかれば選ぶ ${tip("選ぶと、家族の人数に合わせて分量を直します。不明なら分量はそのまま")}</p>` : ""}
  </div>`;
}

function renderImageImport() {
  const images = imageSession?.images || [];
  const busy = imageSession?.busy || imageSession?.preparing || isCaptionImporting;
  return `<section class="panel image-import-panel">
    <h3>スクリーンショット・画像から取り込む</h3>
    <p class="muted small">材料や作り方が読めるスクショを、1品につき5枚まで。解析時にサーバーとGoogleのAIへ送信します。</p>
    <label for="recipe-images">画像を選ぶ（JPEG・PNG・WebP）</label>
    <input id="recipe-images" type="file" accept="image/jpeg,image/png,image/webp" multiple ${busy ? "disabled" : ""}>
    <label for="recipe-camera">写真を撮る</label>
    <input id="recipe-camera" type="file" accept="image/jpeg,image/png,image/webp" capture="environment" ${busy ? "disabled" : ""}>
    ${imageSession?.preparing ? '<p role="status">画像を縮小しています…</p>' : ""}
    <div class="image-previews">${images.map((image, index) => `<figure>
      <img src="${image.preview}" alt="選択したレシピ画像 ${index + 1}">
      <figcaption>画像 ${index + 1}</figcaption>
      <div class="actions"><button class="secondary-button" type="button" data-action="image-up" data-index="${index}" ${busy || index === 0 ? "disabled" : ""}>前へ</button>
      <button class="secondary-button" type="button" data-action="image-down" data-index="${index}" ${busy || index === images.length - 1 ? "disabled" : ""}>後へ</button>
      <button class="secondary-button" type="button" data-action="image-remove" data-index="${index}" ${busy ? "disabled" : ""}>画像を外す</button></div>
    </figure>`).join("")}</div>
    ${imageFeedback ? `<div class="image-feedback ${imageFeedback.tone}" role="${imageFeedback.tone === "error" ? "alert" : "status"}"><strong>${escapeHtml(imageFeedback.title)}</strong><p>${escapeHtml(imageFeedback.message)}</p>${imageFeedback.code ? `<small>確認コード: ${escapeHtml(imageFeedback.code)}</small>` : ""}</div>` : ""}
    <div class="actions"><button class="primary-button" type="button" data-action="analyze-images" ${busy || !images.length || !API_BASE_URL ? "disabled" : ""}>${imageSession?.busy ? "解析中…" : "画像を解析する"}</button>
    ${imageSession?.busy || imageSession?.preparing ? '<button class="secondary-button" type="button" data-action="cancel-images">キャンセルして手動入力</button>' : ""}
    ${images.length ? '<button class="text-button" type="button" data-action="clear-images">画像をすべて外す</button>' : ""}</div>
    <details class="entry-extra"><summary>画像の扱い・再試行について</summary><p class="muted small">画像や抽出結果は共通レシピに登録しません。元画像はアプリ側で恒久保存しません。キャンセルしても開始済みの解析は続く場合があります。結果を再取得できない場合は重複課金を防ぐため自動再解析を停止します。</p></details>
    ${!API_BASE_URL ? '<p class="notice">画像解析APIが未設定です。手動入力をご利用ください。</p>' : ""}
  </section>`;
}

async function handleRecipeImages(event) {
  captureDraft();
  const files = [...event.target.files];
  if (!files.length) return;
  const session = getImageSession();
  imageFeedback = null;
  const pending = session.add(files);
  render();
  try { await pending; }
  catch (error) { state.fetchStatus = error.message; imageFeedback = {tone:"error",title:"画像を読み込めませんでした",message:error.message}; showToast(error.message); }
  render();
}

function renderCommonComparison() {
  if (!sharedRecipeComparison || sharedRecipeComparison.catalog.id !== state.draft.catalog?.id) return "";
  const common = sharedRecipeComparison;
  const lines = recipe => [recipe.title, `元の人数: ${recipe.sourceServings ?? "未確認"}`,
    ...recipe.ingredients.map(item => `${item.name}: ${item.amount}`), ...recipe.steps];
  const rows = recipeDiff(lines({ ...state.draft, ingredients: state.extractedIngredients, steps: state.extractedSteps }), lines(common));
  const changes = rows.filter(row => row.kind !== "same");
  const renderRows = values => values.map(row => `<li class="diff-line diff-${row.kind}"><span>${{same:"共通",mine:"− 自分だけ",common:"＋ 共通版だけ"}[row.kind]}</span><p>${escapeHtml(row.text)}</p></li>`).join("");
  return `<section class="panel comparison-panel">
    <h3>変わるところを確認</h3><p class="muted small">オレンジは自分の内容、緑は共通版の内容です。</p>
    ${changes.length ? `<ul class="recipe-diff">${renderRows(changes)}</ul>` : '<p class="notice">レシピの内容は同じです。</p>'}
    <details class="entry-extra"><summary>変更のない内容も見る</summary><ul class="recipe-diff">${renderRows(rows)}</ul></details>
    <p class="muted small">共通版で下書きを置き換えます。保存するまでは元のレシピは変わりません。自分用メモは残ります。</p>
    <button class="secondary-button full-button" type="button" data-action="apply-common">共通版を下書きに取り込む</button>
    <button class="text-button" type="button" data-action="dismiss-common">比較を閉じる</button>
  </section>`;
}

// LCS keeps insertions from making all subsequent ingredient lines look changed.
function recipeDiff(mine, common) {
  const lengths = Array.from({length:mine.length + 1}, () => Array(common.length + 1).fill(0));
  for (let i = mine.length - 1; i >= 0; i--) for (let j = common.length - 1; j >= 0; j--)
    lengths[i][j] = mine[i] === common[j] ? lengths[i + 1][j + 1] + 1 : Math.max(lengths[i + 1][j], lengths[i][j + 1]);
  const rows = []; let i = 0, j = 0;
  while (i < mine.length || j < common.length) {
    if (i < mine.length && j < common.length && mine[i] === common[j]) { rows.push({kind:"same",text:mine[i++]}); j++; }
    else if (i < mine.length && (j === common.length || lengths[i + 1][j] >= lengths[i][j + 1])) rows.push({kind:"mine",text:mine[i++]});
    else rows.push({kind:"common",text:common[j++]});
  }
  return rows;
}

function shouldShowDraftDetails() {
  return Boolean(
    state.draftExpanded
    || state.editingRecipeId
    || state.draft.title
    || state.draft.caption
    || state.draft.note
    || state.extractedIngredients.length
    || state.extractedSteps.length
  );
}

function getDraftIngredients() {
  return state.extractedIngredients;
}

function getOriginalIngredients() {
  return state.originalIngredients?.length ? state.originalIngredients : [];
}

function renderServingStepper(servingCount) {
  return `
    <div class="serving-controls"><div class="serving-stepper" role="group" aria-label="材料の表示人数">
      <button class="stepper-button" type="button" data-action="adjust-serving" data-delta="-1" aria-label="人数を減らす">−</button>
      <strong>${servingCount}人分</strong>
      <button class="stepper-button" type="button" data-action="adjust-serving" data-delta="1" aria-label="人数を増やす">＋</button>
    </div><div class="serving-presets">
      <button class="secondary-button" type="button" data-action="choose-serving" data-count="1">1人分</button>
      <button class="secondary-button" type="button" data-action="choose-serving" data-count="2">2人分</button>
    </div></div>
  `;
}

function renderIngredientEditorRow(item, index) {
  return `<div class="ingredient-editor-row" data-index="${index}" data-category="${escapeAttr(item.category || "")}" data-group="${escapeAttr(item.group || "")}">
      <input id="ingredient-name-${index}" class="input ingredient-name-input" data-index="${index}" value="${escapeAttr(item.name)}" placeholder="材料名" aria-label="材料名">
      <input class="input ingredient-amount-select" data-index="${index}" value="${escapeAttr(item.amount)}" placeholder="分量" aria-label="${escapeAttr(item.name)}の分量">
      <button class="ingredient-delete-button" type="button" data-action="remove-ingredient" data-index="${index}" aria-label="${escapeAttr(item.name)}を削除">✕</button>
    </div>`;
}

// レシピタブ（2026-10-28 のユーザーの判断：初めての人がすぐ使える。案①②）。
// タブは「おすすめ」「わたしのレシピ」の2つ。上は検索 → 気分のボタン1行 → 写真の一覧。保存のしかたは ＋ の画面へ。
const QUICK_FILTERS = [
  ["quick", "⏱ 10分以内", (t) => t.includes("quick")],
  ["meat", "🍖 肉", (t) => ["chicken", "pork", "beef", "mince"].some((x) => t.includes(x))],
  ["fish", "🐟 魚", (t) => t.includes("fish")],
  ["eggtofu", "🥚 卵・豆腐", (t) => t.includes("egg") || t.includes("tofu")],
  ["veg", "🥬 野菜", (t) => t.includes("veg")],
  ["light", "🍋 さっぱり", (t) => t.includes("light")],
  ["spicy", "🌶 ピリ辛", (t) => t.includes("spicy")],
];
let quickFilter = "", facetsOpen = false, starterShown = 40;
const quickMatch = (r) => !quickFilter || !!QUICK_FILTERS.find((f) => f[0] === quickFilter)?.[2](recipeTags(r));
function renderQuickFilters(pool) {
  const chips = QUICK_FILTERS.map(([id, label, test]) => {
    const n = pool.filter((r) => facetMatch(r) && test(recipeTags(r))).length;
    return n || quickFilter === id ? `<button type="button" class="facet-chip quick-chip" data-action="life-quick-filter" data-value="${id}" aria-pressed="${quickFilter === id}">${label}</button>` : "";
  }).join("");
  const more = Object.values(recipeFacets).some(Boolean);
  return `<div class="quick-filters" role="group" aria-label="気分で絞る">${chips}<button type="button" class="facet-chip quick-more" data-action="life-facets-toggle" aria-expanded="${facetsOpen}">${facetsOpen ? "閉じる ▴" : more ? "もっと ●" : "もっと ▾"}</button></div>${facetsOpen ? renderFacets(pool) : ""}`;
}
// 💛 好きな料理から：写真12枚で選んだ料理の、新着の作り方の数（押すとその料理名で探す）。
function renderPickedDishes(starters) {
  const p = dailyProfile();
  if (!p.dishPicksAt || isViewer()) return "";
  const cards = FoodTaste.normalizePicks(p.dishPicks).map((id) => FoodTaste.IDEAL_OF[id]).map((d) => {
    const n = starters.filter((r) => FoodTaste.dishOf(r) === d).length;
    return n ? `<button type="button" class="pick-dish" data-action="life-dish-variants" data-dish="${escapeAttr(d.name)}"><img src="${escapeAttr(dishPickPhoto(d))}" alt="" loading="lazy"><b>${escapeHtml(d.label)}</b><small>作り方 ${n}つ</small></button>` : "";
  }).join("");
  return cards ? `<h3 class="recipe-section">💛 好きな料理から <small>写真で選んだ料理の作り方</small></h3><div class="pick-dish-row">${cards}</div>` : "";
}
// 家族と共有していると、保存したレシピは家族みんなのもの（2026-10-29 のユーザーの判断）。
const mineLabel = () => (syncEnabled() ? "わが家のレシピ" : "わたしのレシピ");
function renderCollection() {
  loadDiscover();
  if (!["starter", "saved", "folders", "book"].includes(recipeTab)) recipeTab = "starter";
  // おすすめを隠している人は、わたしのレシピだけ。
  if (recipeTab === "starter" && !showStarters()) recipeTab = "saved";
  // 🃏 図鑑（48品）はレシピタブの中（2026-11-15 のユーザーの判断。docs/UX_REDESIGN.md の3番・APP_MAP §78）
  const book = typeof bookProgress === "function" ? bookProgress() : null;
  const query = state.searchText.trim();
  const allSaved = getFilteredRecipes({ allMeals: true });
  const profile = dailyProfile();
  // おすすめ：好きな料理（写真12枚）に近い順。選んでいない人は今までの順（今週の人気・好みの順 → 写真のある定番）。
  let allStarters = starterRecipeList().sort((a, b) => !!b.discover - !!a.discover || (!a.discover && !b.discover ? !!STARTER_PHOTOS[b.id] - !!STARTER_PHOTOS[a.id] : 0));
  if (profile.dishPicksAt) {
    const score = new Map(allStarters.map((r) => [r.id, FoodTaste.pickScore(r, Lifestyle.axes(r), profile.dishPicks)?.score || 0]));
    allStarters = allStarters.sort((a, b) => score.get(b.id) - score.get(a.id));
  }
  // 探している時は、わたしのレシピとおすすめの両方から。
  const mineTab = recipeTab === "saved" && !query;
  const showSaved = mineTab || !!query;
  const showStartersHere = !mineTab;
  const pool = [...(showSaved ? allSaved : []), ...(showStartersHere ? allStarters : [])];
  const saved = showSaved ? allSaved.filter((r) => facetMatch(r) && quickMatch(r)) : [];
  let starters = showStartersHere ? allStarters.filter((r) => facetMatch(r) && quickMatch(r)) : [];
  // 同じ親（料理名）の料理は、絞り込んだあとで、いちばん上の1品にまとめる（「ほか◯つの作り方」で全部見られる）。探している時はまとめない。
  // 2026-11-14：最初から入っている料理も同じ料理名でまとめる。並びは集めた動画が先なので、動画の作り方が表に出る（APP_MAP §69）。
  starterVariants = new Map();
  if (!query) {
    const first = new Map();
    starters = starters.filter((r) => {
      const k = r.dish ? parentKeyOf(r) : "";
      if (!k) return true;
      const top = first.get(k);
      if (top) { starterVariants.get(top).count += 1; return false; }
      first.set(k, r.id); starterVariants.set(r.id, { count: 0, dish: r.dish });
      return true;
    });
  }
  const filtering = !!quickFilter || Object.values(recipeFacets).some(Boolean);
  const shownStarters = query || filtering || selecting ? starters : starters.slice(0, starterShown);
  selectable = [...saved.map((r) => `r:${r.id}`), ...(mineTab ? [] : shownStarters.map((r) => `s:${r.id}`))];
  const tab = (id, label, count) => `<button class="chip-tab" type="button" role="tab" aria-selected="${recipeTab === id || (id === "saved" && recipeTab === "folders")}" aria-pressed="${recipeTab === id || (id === "saved" && recipeTab === "folders")}" data-action="life-recipe-tab" data-tab="${id}">${label}${count ? ` <small>${count}</small>` : ""}</button>`;
  const head = `${isViewer() ? '<p class="page-hint">食べたいのは🙋で送ろう</p>' : `<div class="page-actions"><button type="button" class="round-icon round-add" data-action="go-view" data-view="register" aria-label="レシピを追加する"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button></div>`}
    <label class="search-pill"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/></svg><input id="recipe-search" type="search" placeholder="料理名・材料・投稿者で探す" aria-label="レシピを探す" value="${escapeAttr(state.searchText)}"></label>
    ${typeof renderExtraPickBar === "function" ? renderExtraPickBar() : ""}
    ${renderStarterHint()}
    <div class="recipe-tabs" role="tablist" aria-label="表示するレシピ">${showStarters() ? tab("starter", "おすすめ") : ""}${book ? tab("book", "🃏 図鑑", `${book.got}/${book.target}`) : ""}${tab("saved", mineLabel(), state.recipes.length)}</div>`;
  if (recipeTab === "book" && !query && book) return `${head}${renderCardBookInline()}${trayFlipId ? renderCardFlipModal() : ""}`;
  if (recipeTab === "folders" && !query) return `${head}<button type="button" class="text-button cooking-back" data-action="life-recipe-tab" data-tab="saved">‹ ${mineLabel()}</button>${renderFolders()}`;
  const grid = (tiles, empty) => `<section class="recipe-grid">${tiles || (filtering ? '<p class="muted small">この組み合わせの料理はありません。条件をひとつ外してみてください。</p>' : empty)}</section>`;
  if (mineTab) {
    const folders = folderList();
    const groups = autoDishGroups().filter((g) => g.savedCount);
    const cards = [
      ...folders.map((f) => { const top = folderRanking(f)[0] || folderMembers(f.key)[0]; const n = parentChildren(f.key).length || folderMembers(f.key).length; return `<button type="button" class="pick-dish" data-action="life-folder-open" data-folder="${f.key}">${top ? dishTile(top) : '<span class="pick-dish-empty">📁</span>'}<b>${escapeHtml(f.name)}</b><small>${n}つ</small></button>`; }),
      ...groups.slice(0, 8).map((g) => `<button type="button" class="pick-dish" data-action="life-dish-variants" data-dish="${escapeAttr(g.name)}">${g.kids[0] ? dishTile(g.kids[0]) : ""}<b>${escapeHtml(g.name)}</b><small>${g.kids.length}つ</small></button>`),
    ].join("");
    return `${head}
      ${cards || !isViewer() ? `<h3 class="recipe-section">📁 わが家の定番 <small>同じ料理の作り方をまとめたもの</small></h3>
      ${cards ? `<div class="pick-dish-row">${cards}</div>` : ""}<button type="button" class="text-button" data-action="life-recipe-tab" data-tab="folders">${cards ? (isViewer() ? "定番をまとめて見る ›" : "定番をまとめて見る・作る ›") : "＋ 定番を作る（食べ比べ・曜日の固定）"}</button>` : ""}
      <div class="recipe-section-row"><h3 class="recipe-section">保存したレシピ</h3>${isViewer() || !saved.length ? "" : `<button type="button" class="select-toggle" data-action="life-select" aria-pressed="${selecting}">${selecting ? "完了" : "選択"}</button>`}</div>
      ${state.recipes.length >= 4 ? renderQuickFilters(allSaved) : ""}
      ${grid(saved.map(renderRecipeTile).join(""), renderEmpty("まだ保存したレシピはありません。おすすめの🤍で保存できます。"))}
      ${saved.length && !isViewer() ? '<p class="muted small recipe-note">💡 🤍で保存したレシピは、献立に出やすくなります</p>' : ""}
      ${renderSelectBar()}`;
  }
  const tiles = [...saved.map(renderRecipeTile), ...shownStarters.map(renderStarterTile)].join("");
  const empty = query ? renderEmpty("一致するレシピはありません。") : renderEmpty("おすすめを読み込んでいます…");
  return `${head}
    ${renderQuickFilters(pool)}
    ${query || filtering ? "" : renderPickedDishes(allStarters)}
    ${query ? "" : `<h3 class="recipe-section">${profile.dishPicksAt ? "あなたに合いそうな順" : "おすすめ"} <small>${starters.length}品</small></h3>`}
    ${grid(tiles, empty)}
    ${shownStarters.length < starters.length ? `<button type="button" class="text-button full-button" data-action="life-starter-more">続きを見る（あと${starters.length - shownStarters.length}品）</button>` : ""}
    ${renderSelectBar()}
  `;
}

let recipeTab = "starter";
// 選択モード：タイルをタップで選び、まとめて削除（保存したレシピ）・非表示（おすすめ）にする。
let selecting = false, selectedRecipes = new Set(), selectable = [];
function selectMark(key) {
  return selecting ? `<button type="button" class="select-cover" data-action="life-select-toggle" data-key="${escapeAttr(key)}" aria-pressed="${selectedRecipes.has(key)}" aria-label="選ぶ"><i aria-hidden="true"></i></button>` : "";
}
function renderSelectBar() {
  if (!selecting || isViewer()) return "";
  const n = selectedRecipes.size, all = selectable.length && selectable.every((k) => selectedRecipes.has(k));
  const starters = [...selectedRecipes].filter((k) => k.startsWith("s:")).length;
  const label = !n ? "削除" : starters === n ? "非表示" : starters ? "削除・非表示" : "削除";
  return `<div class="select-space" aria-hidden="true"></div><div class="select-bar" role="toolbar" aria-label="選んだレシピ"><span><b>${n}</b>品を選択中</span><button type="button" class="text-button" data-action="life-select-all">${all ? "選択を解除" : `すべて選択（${selectable.length}）`}</button><button type="button" class="primary-button danger-fill" data-action="life-select-delete" ${n ? "" : "disabled"}>🗑 ${label}</button></div>`;
}
// 保存したレシピを消す（関連する食事の記録も消える）。1品でも複数でも同じ処理。
function removeRecipes(ids) {
  const deletedAt = nowIso(), gone = new Set(ids);
  ids.forEach((id) => { state.tombstones.recipes[id] = deletedAt; });
  state.evaluations.filter((item) => gone.has(item.recipeId)).forEach((item) => { state.tombstones.evaluations[item.id] = deletedAt; });
  state.recipes = state.recipes.filter((item) => !gone.has(item.id));
  state.evaluations = state.evaluations.filter((item) => !gone.has(item.recipeId));
  Object.keys(state.planOverrides).forEach((date) => { if (gone.has(state.planOverrides[date])) delete state.planOverrides[date]; });
  Object.keys(state.planDrafts || {}).forEach(date => { if (gone.has(state.planDrafts[date].id)) delete state.planDrafts[date]; });
  if (gone.has(state.editingRecipeId)) state.editingRecipeId = null;
  if (state.view === "recipe" && gone.has(recipeDetailId)) state.view = "collection";
  if (gone.has(state.selectedRecipeId)) state.selectedRecipeId = state.recipes[0]?.id || null;
}
function deleteSelectedRecipes() {
  const own = [...selectedRecipes].filter((k) => k.startsWith("r:")).map((k) => k.slice(2)).filter((id) => recipeById(id));
  const starters = [...selectedRecipes].filter((k) => k.startsWith("s:")).map((k) => k.slice(2));
  if (!own.length && !starters.length) return;
  const withRecords = own.filter((id) => state.evaluations.some((e) => e.recipeId === id)).length;
  const lines = [
    own.length ? `保存したレシピ ${own.length}品を削除します。${withRecords ? `うち${withRecords}品は、作った記録も消えます。` : ""}${syncEnabled() ? "家族の端末からも消えます。" : ""}` : "",
    starters.length ? `おすすめ ${starters.length}品を非表示にします（設定からいつでも戻せます）。` : "",
  ].filter(Boolean);
  if (!window.confirm(`${lines.join("\n")}\nよろしいですか？`)) return;
  if (own.length) removeRecipes(own);
  if (starters.length) state.starterPref = { ...normalizeStarterPref(state.starterPref), hidden: [...new Set([...(state.starterPref?.hidden || []), ...starters])], updatedAt: nowIso() };
  selectedRecipes = new Set(); selecting = false;
  saveState();
  showToast([own.length ? `${own.length}品を削除しました` : "", starters.length ? `おすすめ${starters.length}品を非表示にしました` : ""].filter(Boolean).join("・") + "。");
  render();
}
// 3 taps: 主食 → 素材 → 気分・作り方 (one choice per row; tap again to clear)
let recipeFacets = { home: "", staple: "", main: "", style: "", author: "" };
// わが家：repeat-aware shortcuts. 投稿者：names saved from YouTube / TikTok (or typed in).
const HOME_FACET = { id: "home", label: "わが家", options: [
  ["loved", "❤ 好き", (r) => Object.values({ ...likedCycles(r), ...recipeRatings(r) }).some((c) => c === "weekly" || c === "tomorrow")],
  ["long", "久しぶり", (r) => /^前回は(\d+)日前$/.test(lastEatenLabel(r)) && Number(lastEatenLabel(r).match(/\d+/)[0]) >= 14],
  ["new", "まだ作ってない", (r) => lastEatenLabel(r) === "はじめて"],
  ["request", "🙋 リクエスト", (r) => !!openRequestFor(r)],
] };
// 投稿者：保存した名前。無ければTikTokのURLにある @アカウント名。
const authorOf = (r) => (r.author || "").trim() || (String(r.videoUrl || "").match(/tiktok\.com\/(@[\w.]+)/i)?.[1] || "");
// 投稿者をまとめる鍵：YouTubeはチャンネルID（名前が変わっても同じ人）、それ以外は名前。
function creatorKey(r) {
  if (r.channelId) return `yt:${r.channelId}`;
  const name = authorOf(r);
  return name ? `name:${name}` : "";
}
// 長いチャンネル名から、自動で短い呼び名を作る。例：「リュウジのバズレシピ【料理研究家】」→「リュウジ」
function shortCreatorName(name) {
  let n = String(name || "").normalize("NFKC").replace(/[【\[（(<＜][^】\]）)>＞]*[】\]）)>＞]/g, " ").replace(/\s*[|｜/／・-]\s*.*$/, "").trim();
  n = n.replace(/\s*(公式)?\s*(チャンネル|ちゃんねる|channel|Channel|CHANNEL)$/, "").trim();
  const m = n.match(/^(.{2,8}?)\s*の\s*\S/);
  if (m && !/^[ぁ-ん]$/.test(m[1])) n = m[1];
  n = n.replace(/^@/, "").trim() || String(name || "").trim();
  return [...n].length > 12 ? [...n].slice(0, 12).join("") + "…" : n;
}
function creatorName(r) {
  const key = creatorKey(r);
  const own = key && state.creatorNames?.[key]?.alias;
  return own || shortCreatorName(authorOf(r));
}
function sourceOf(r) {
  const u = String(r.videoUrl || "").toLowerCase();
  if (/tiktok\.com/.test(u)) return "tiktok";
  if (/youtube\.com|youtu\.be/.test(u)) return "youtube";
  if (/instagram\.com/.test(u)) return "instagram";
  return "other";
}
const SOURCE_MARK = { youtube: ["▶", "YouTube"], tiktok: ["♪", "TikTok"], instagram: ["◎", "Instagram"], other: ["✎", "投稿者"] };
function creatorLabel(name, source) {
  const [mark, label] = SOURCE_MARK[source] || SOURCE_MARK.other;
  return `<span class="src-mark src-${source}" role="img" aria-label="${label}">${mark}</span>${escapeHtml(name)}`;
}
function creatorsIn(pool) {
  const map = new Map();
  for (const r of pool) {
    const key = creatorKey(r);
    if (!key) continue;
    const c = map.get(key) || { key, name: creatorName(r), full: authorOf(r), source: sourceOf(r), recipes: [] };
    c.recipes.push(r);
    map.set(key, c);
  }
  return [...map.values()].sort((a, b) => b.recipes.length - a.recipes.length || a.name.localeCompare(b.name, "ja"));
}
let creatorEditing = "";
function renderCreators(pool) {
  const list = creatorsIn(pool);
  if (!list.length) return '<p class="muted small">動画から保存したレシピが増えると、チャンネル・アカウントごとに並びます。</p>';
  return `<section class="creator-list" aria-label="チャンネル・アカウント">${list.map((c) => creatorEditing === c.key
    ? `<div class="creator-row is-editing"><label class="creator-rename">${creatorLabel(c.full, c.source)}<input id="creator-alias" class="input" maxlength="16" value="${escapeAttr(state.creatorNames?.[c.key]?.alias || c.name)}" aria-label="${escapeAttr(c.full)}の呼び名"></label><button type="button" class="primary-button" data-action="life-creator-save" data-key="${escapeAttr(c.key)}">保存</button><button type="button" class="text-button" data-action="life-creator-save" data-key="${escapeAttr(c.key)}" data-reset="true">自動に戻す</button></div>`
    : `<div class="creator-row"><button type="button" class="creator-open" data-action="life-creator" data-name="${escapeAttr(c.key)}"><span class="creator-name">${creatorLabel(c.name, c.source)}</span><span class="creator-thumbs">${c.recipes.slice(0, 3).map((r) => dishTile(r, "creator-thumb")).join("")}</span><small>${c.recipes.length}品</small></button>${isViewer() ? "" : `<button type="button" class="creator-edit" data-action="life-creator-edit" data-key="${escapeAttr(c.key)}" aria-label="${escapeAttr(c.full)}の呼び名を変える">✏️</button>`}</div>`).join("")}</section><p class="muted small creator-note">呼び名は家族で共有されます。✏️で好きな呼び方に変えられます。</p>`;
}
const tagCache = new Map();
function recipeTags(recipe) {
  const key = recipe.id + "|" + (recipe.updatedAt || "");
  if (!tagCache.has(key)) tagCache.set(key, Lifestyle.tags(recipe));
  return tagCache.get(key);
}
function facetMatch(recipe, skip = "") {
  const t = recipeTags(recipe);
  return Object.entries(recipeFacets).every(([facet, value]) => {
    if (facet === skip || !value) return true;
    if (facet === "home") return HOME_FACET.options.find((o) => o[0] === value)?.[2](recipe);
    if (facet === "author") return creatorKey(recipe) === value;
    return t.includes(value);
  });
}
function renderFacets(pool) {
  // 投稿者は「投稿者」タブで選ぶ。ここは料理の中身のタグだけ。
  const facets = [HOME_FACET, ...Lifestyle.FACETS];
  const rows = facets.map((f) => {
    const base = pool.filter((r) => facetMatch(r, f.id));
    const chips = f.options.map(([id, label, test]) => {
      const n = base.filter((r) => (test ? test(r) : recipeTags(r).includes(id))).length;
      const on = recipeFacets[f.id] === id;
      if (!n && !on) return "";
      return `<button type="button" class="facet-chip" data-action="life-facet" data-facet="${f.id}" data-value="${escapeAttr(id)}" aria-pressed="${on}">${label}<small>${n}</small></button>`;
    }).join("");
    if (!chips) return "";
    return `<div class="facet-row" data-facet="${f.id}"><span class="facet-label">${f.label}</span><div class="facet-chips" role="group" aria-label="${f.label}">${chips}</div></div>`;
  }).join("");
  const count = pool.filter((r) => facetMatch(r)).length;
  const any = Object.values(recipeFacets).some(Boolean);
  const picked = recipeFacets.author ? pool.find((r) => creatorKey(r) === recipeFacets.author) || state.recipes.find((r) => creatorKey(r) === recipeFacets.author) : null;
  const author = recipeFacets.author ? `<button type="button" class="facet-chip facet-author" data-action="life-facet" data-facet="author" data-value="${escapeAttr(recipeFacets.author)}" aria-pressed="true">${escapeHtml(picked ? creatorName(picked) : recipeFacets.author.replace(/^(yt|name):/, ""))} ✕</button>` : "";
  const legend = `<p class="facet-legend" aria-hidden="true">${facets.map((f) => `<span data-facet="${f.id}">${f.label}</span>`).join("")}</p>`;
  return `<section class="facets" aria-label="レシピを絞り込む">${author}${rows}${legend}${any ? `<p class="facet-result"><b>${count}品</b><button type="button" class="text-button" data-action="life-facet-clear">条件をクリア</button></p>` : ""}</section>`;
}
function tileMinutes(recipe) {
  return !isViewer() && recipe.planning?.minutes ? `<span class="tile-time">⏱ ${recipe.planning.minutes}分</span>` : "";
}
function renderRecipeTile(recipe) {
  const last = lastEatenLabel(recipe);
  return `
    <article class="recipe-tile recipe-card${selecting ? " is-selecting" : ""}">${selectMark(`r:${recipe.id}`)}
      <button type="button" class="tile-photo" data-action="life-recipe-open" data-recipe="${escapeAttr(recipe.id)}" aria-label="${escapeAttr(recipe.title)}のレシピを見る">${dishTile(recipe)}${tileMinutes(recipe)}</button>
      <span class="tile-mark tile-heart is-saved" aria-label="保存済み"><span aria-hidden="true">❤️</span></span>
      <button type="button" class="tile-title" data-action="life-recipe-open" data-recipe="${escapeAttr(recipe.id)}">${escapeHtml(recipe.title)}</button>
      ${requestButton(recipe)}
      <div class="tile-foot"><small class="muted">${(() => { const n = cookCount(recipe); return n ? `✓ ${n}回作った` : escapeHtml(last === "はじめて" ? "まだ作っていない" : last); })()}</small>
        ${isViewer() ? "" : `<details class="plan-more tile-more"><summary aria-label="${escapeAttr(recipe.title)}のメニュー">⋯</summary><div class="plan-more-menu">
          ${recipe.videoUrl ? `<a class="text-button" href="${escapeAttr(recipe.videoUrl)}" target="_blank" rel="noreferrer">動画を開く</a>` : ""}
          <button class="text-button" type="button" data-action="edit-recipe" data-recipe="${escapeAttr(recipe.id)}">編集</button>
          <button class="text-button" type="button" data-action="life-new-record" data-recipe="${escapeAttr(recipe.id)}">作った記録をつける</button>
          <button class="text-button danger" type="button" data-action="delete-recipe" data-recipe="${escapeAttr(recipe.id)}">削除</button>
        </div></details>`}</div>
    </article>`;
}
let starterVariants = new Map();
function renderStarterTile(recipe) {
  const v = starterVariants.get(recipe.id);
  return `
    <article class="recipe-tile is-starter${selecting ? " is-selecting" : ""}">${selectMark(`s:${recipe.id}`)}
      <button type="button" class="tile-photo" data-action="life-recipe-open" data-recipe="${escapeAttr(recipe.id)}" aria-label="${escapeAttr(recipe.title)}のレシピを見る">${dishTile(recipe)}${tileMinutes(recipe)}</button>
      ${isViewer() ? "" : `<button type="button" class="tile-mark tile-heart" data-action="life-save-starter" data-recipe="${escapeAttr(recipe.id)}" aria-label="${escapeAttr(recipe.title)}を保存"><span aria-hidden="true">🤍</span></button>`}
      <button type="button" class="tile-title" data-action="life-recipe-open" data-recipe="${escapeAttr(recipe.id)}">${escapeHtml(recipe.title)}</button>
      ${requestButton(recipe)}
      ${v?.count ? `<button type="button" class="tile-variants" data-action="life-dish-variants" data-dish="${escapeAttr(v.dish)}">ほか${v.count}つの作り方</button>` : ""}
    </article>`;
}

function renderMealTypePicker(selectedId) {
  const featured = mealTypes.filter((type) => type.featured);
  const hidden = mealTypes.filter((type) => !type.featured);
  return `
    <div class="meal-picker" role="group" aria-label="レシピタグ">
      ${featured.map((type) => renderMealTypeButton(type, selectedId)).join("")}
      <button class="choice-button meal-more-button ${state.showAllMealTypes ? "is-expanded" : ""}" type="button" data-action="toggle-meal-types">
        その他
      </button>
    </div>
    ${state.showAllMealTypes ? `
      <div class="meal-picker meal-picker-secondary" role="group" aria-label="その他のレシピタグ">
        ${hidden.map((type) => renderMealTypeButton(type, selectedId)).join("")}
      </div>
    ` : ""}
  `;
}

function renderMealTypeButton(type, selectedId) {
  return `
    <button class="choice-button ${type.id === selectedId ? "is-active" : ""}" type="button" data-action="set-meal-type" data-meal="${type.id}">
      ${escapeHtml(type.label)}
    </button>
  `;
}

function renderMealFilter() {
  const featured = mealTypes.filter((type) => type.featured);
  return `
    <div class="meal-filter" role="group" aria-label="保存済みレシピの絞り込み">
      <button class="choice-button ${state.mealFilter === "all" ? "is-active" : ""}" type="button" data-action="filter-meal" data-meal="all">すべて</button>
      ${featured.map((type) => `
        <button class="choice-button ${state.mealFilter === type.id ? "is-active" : ""}" type="button" data-action="filter-meal" data-meal="${type.id}">
          ${escapeHtml(type.label)}
        </button>
      `).join("")}
      <button class="choice-button ${state.mealFilter === "other" ? "is-active" : ""}" type="button" data-action="filter-meal" data-meal="other">その他</button>
    </div>
  `;
}

function youtubeVideoId(url) {
  const value = String(url || "");
  const match = value.match(/youtube\.com\/shorts\/([\w-]{6,})/)
    || value.match(/youtu\.be\/([\w-]{6,})/)
    || value.match(/youtube\.com\/watch\?[^#]*v=([\w-]{6,})/);
  return match ? match[1] : "";
}

// Photos for starter recipes (image only; the text is the recipe's own).
const STARTER_PHOTOS = {
  "starter-13": "assets/dishes/teriyaki.webp",
  "starter-02": "assets/dishes/tomato-pasta.webp",
  "starter-28": "assets/dishes/porkkimchi.webp",
  "starter-05": "assets/dishes/kinoko-udon.webp",
  "starter-01": "assets/dishes/tofu-egg.webp",
  "starter-06": "assets/dishes/tomato-cheese.webp",
};
// Split from AI-generated 3x2 sheets (scripts/split-dish-sheet.py); keep in sync with sw.js.
const STARTER_SHEET_PHOTOS = ["03", "04", "07", "08", "09", "10", "11", "12", "14", "15", "16", "17", "18", "19", "20", "21", "22", "23", "24", "25", "26", "27", "29", "30", "31", "32", "33", "34", "35", "36", "37", "38", "39", "40", "41", "42", "43", "44", "45", "46", "47", "48", "51", "52", "53", "54", "55", "59", "60", "61", "62", "65", "66", "67", "69", "70", "71", "75", "76", "77", "78", "83", "84", "85", "86", "87", "90", "91", "92", "93", "94", "95", "96", "56", "57", "58", "63", "64", "68", "72", "73", "74", "79", "80", "81", "82", "88", "89", "97", "98"];
STARTER_SHEET_PHOTOS.forEach((n) => { STARTER_PHOTOS[`starter-${n}`] = `assets/dishes/starter-${n}.webp`; });
function recipeThumbnail(recipe) {
  if (recipe.thumbnailUrl) return recipe.thumbnailUrl;
  const starter = STARTER_PHOTOS[recipe.id] || STARTER_PHOTOS[recipe.starterId];
  if (starter) return starter;
  const videoId = youtubeVideoId(recipe.videoUrl);
  if (videoId) return `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`;
  return getRecipeEvaluationHistory(recipe.id).find((evaluation) => isDataPhoto(evaluation.photo))?.photo || "";
}

// 保存済みURLが失効・配信先に接続できない時も、同じ動画の画像を順に試す。
function recipeImageSources(recipe) {
  const sources = [recipeThumbnail(recipe)];
  const id = youtubeVideoId(recipe.videoUrl);
  if (id) sources.push(`https://img.youtube.com/vi/${id}/hqdefault.jpg`, `https://i.ytimg.com/vi/${id}/hqdefault.jpg`);
  return [...new Set(sources.filter(Boolean))];
}
function recipeImageFallback() {
  return "assets/dishes/photo-unavailable-pot.webp";
}
function renderRecipeImage(recipe, cls, alt = "") {
  const [src, ...remaining] = recipeImageSources(recipe);
  return `<img class="${escapeAttr(cls)}" src="${escapeAttr(src)}" alt="${escapeAttr(alt)}" loading="lazy" referrerpolicy="no-referrer" data-image-sources="${escapeAttr(JSON.stringify(remaining))}" data-image-fallback="${recipeImageFallback(recipe)}" onerror="recoverRecipeImage(this)">`;
}
function recoverRecipeImage(img) {
  let remaining = [];
  try { remaining = JSON.parse(img.dataset.imageSources || "[]"); } catch {}
  if (remaining.length) {
    const next = remaining.shift();
    img.dataset.imageSources = JSON.stringify(remaining);
    img.src = next;
    return;
  }
  // 実際の料理写真ではないと明示。全配信先に失敗しても透明な空欄にしない。
  img.onerror = null;
  const tile = document.createElement("span");
  tile.className = `${img.className} dish-load-failed`;
  tile.setAttribute("role", "img");
  tile.setAttribute("aria-label", "料理写真を読み込めませんでした。できたてを、楽しみに。");
  tile.style.backgroundImage = `url("${img.dataset.imageFallback}")`;
  tile.setAttribute("title", "料理写真を読み込めませんでした");
  img.replaceWith(tile);
}

function renderRecipeThumb(recipe) {
  const thumb = recipeThumbnail(recipe);
  if (!thumb) return "";
  return `
    <a class="recipe-thumb-link" href="${escapeAttr(recipe.videoUrl)}" target="_blank" rel="noreferrer" aria-label="${escapeAttr(recipe.title)}の動画を開く">
      ${renderRecipeImage(recipe, "recipe-thumb")}
    </a>
  `;
}

function renderRecipeCard(recipe) {
  const summary = getRecipeRepeatSummary(recipe.id);
  return `
    <article class="recipe-card">
      <div class="recipe-top">
        ${renderRecipeThumb(recipe)}
        <div>
          <strong>${escapeHtml(recipe.title)}</strong>
          <p class="muted small">${mealLabel(recipe.mealType)} / ${escapeHtml(recipe.source)} / 保存 ${escapeHtml(recipe.savedAt)}</p>
        </div>
        <span class="badge ${summary.badgeClass}">${escapeHtml(summary.badgeLabel)}</span>
      </div>
      <p class="muted small">${escapeHtml(recipe.note)}</p>
      <div class="chip-row">
        ${recipe.ingredients.slice(0, 5).map((item) => renderIngredientChip(item, recipe.sourceServings)).join("")}
      </div>
      <div class="actions">
        ${recipe.videoUrl ? `<a class="primary-button link-button" href="${escapeAttr(recipe.videoUrl)}" target="_blank" rel="noreferrer">動画を開く</a>` : ""}
        <button class="secondary-button" type="button" data-action="record-repeat" data-recipe="${escapeAttr(recipe.id)}">食事の記録</button>
      </div>
      <div class="actions">
        <button class="secondary-button" type="button" data-action="edit-recipe" data-recipe="${escapeAttr(recipe.id)}">編集</button>
        <button class="secondary-button danger" type="button" data-action="delete-recipe" data-recipe="${escapeAttr(recipe.id)}">削除</button>
      </div>
    </article>
  `;
}

function renderIngredientChip(item, sourceServings) {
  return `<span class="chip">${escapeHtml(item.name)} ${escapeHtml(displayIngredientAmount(item, sourceServings))}</span>`;
}

function renderMealPlan() {
  const plan = buildWeeklyPlan();
  const dueCount = getMealCandidates().filter((candidate) => !candidate.summary.unrecorded && candidate.daysUntil <= 7).length;
  const excludedCount = excludedRepeatCount();

  return `
    <section class="hero-card">
      <div class="section-head">
        <div>
          <h2>今週の献立</h2>
          <p>夜ごはんを1日1品、また食べたい周期から提案します。</p>
        </div>
        <span class="badge">${plan.filter((day) => day.candidate).length}/7日</span>
      </div>
      <div class="hero-row">
        <div class="hero-stat"><strong>${dueCount}</strong><span>今週食べ頃</span></div>
        <div class="hero-stat"><strong>${unrecordedCount()}</strong><span>周期未設定</span></div>
        <div class="hero-stat"><strong>${excludedCount}</strong><span>リピなし</span></div>
      </div>
    </section>

    <section class="panel meal-board">
      <div class="section-head">
        <div>
          <h3>7日分の提案</h3>
          <p>同じレシピが重ならないよう、食べ頃が近い順に入れます。</p>
        </div>
      </div>
      <div class="weekday-list">
        ${plan.map(renderPlanDay).join("")}
      </div>
    </section>

    ${renderShoppingList()}

    <section class="panel">
      <div class="section-head">
        <div>
          <h3>食べ頃候補</h3>
          <p>夜ごはんの一品を、また食べたい順に表示します。</p>
        </div>
      </div>
      <div class="recipe-list">
        ${getMealCandidates().slice(0, 8).map(renderCandidateCard).join("") || renderEmpty("夜ごはんのレシピを保存すると候補が表示されます。")}
      </div>
    </section>
  `;
}

function renderPlanDay(day) {
  if (!day.candidate) {
    return `
      <div class="day-row">
        <div class="day-label">${escapeHtml(day.label)}</div>
        <div class="slot is-empty">
          <span class="slot-meal">${escapeHtml(day.dateLabel)}</span>
          <strong class="slot-title">候補なし</strong>
          <span class="slot-meta">夜ごはんのレシピを追加してください</span>
        </div>
      </div>
    `;
  }

  const { recipe, summary, reason } = day.candidate;
  const isToday = day.date === today();
  const hasHistory = getRecipeEvaluationHistory(recipe.id).length > 0;
  return `
    <div class="day-row">
      <div class="day-label">${escapeHtml(day.label)}</div>
      <div class="slot ${day.pinned ? "is-pinned" : ""}">
        <span class="slot-meal">${escapeHtml(day.dateLabel)} / ${escapeHtml(mealLabel(recipe.mealType))}${day.pinned ? " / 差し替え済み" : ""}</span>
        <strong class="slot-title">${escapeHtml(recipe.title)}</strong>
        <span class="slot-meta">${escapeHtml(summary.badgeLabel)}・${escapeHtml(reason)}</span>
        <div class="slot-actions">
          ${isToday ? `<button class="secondary-button slot-button" type="button" data-action="${hasHistory ? "quick-record" : "record-repeat"}" data-recipe="${escapeAttr(recipe.id)}">作った！</button>` : ""}
          <button class="text-button slot-button" type="button" data-action="swap-plan-day" data-date="${escapeAttr(day.date)}">差し替え</button>
          ${day.pinned ? `<button class="text-button slot-button" type="button" data-action="reset-plan-day" data-date="${escapeAttr(day.date)}">自動にもどす</button>` : ""}
        </div>
      </div>
    </div>
  `;
}

function shoppingWeekKey() {
  const offset = (new Date(dateValue(today())).getDay() + 6) % 7;
  return addDays(today(), -offset);
}

function getShoppingChecks() {
  if (state.shopping?.week !== shoppingWeekKey()) {
    state.shopping = { week: shoppingWeekKey(), checked: {} };
  }
  return state.shopping;
}

function buildShoppingList() { return dailyShopping(); }

function combineAmounts(amounts, ingredientName = "") {
  if (typeof Lifestyle !== "undefined" && typeof Lifestyle.combineAmounts === "function") {
    return Lifestyle.combineAmounts(amounts, ingredientName);
  }
  const parsedList = amounts.map((amount) => parseAmountParts(amount));
  const first = parsedList[0];
  if (first && parsedList.every((parts) => parts && parts.unit === first.unit && parts.prefix === first.prefix)) {
    const total = parsedList.reduce((sum, parts) => sum + parts.value, 0);
    return formatAmountFromParts(first, total);
  }
  return uniqueValues(amounts).join(" + ");
}

function renderShoppingList() {
  const items = buildShoppingList();
  if (!items.length) {
    return `
      <section class="panel">
        <div class="section-head">
          <div>
            <h3>買い物リスト</h3>
            <p>献立候補ができると、材料をまとめてここに出します。</p>
          </div>
        </div>
        ${renderEmpty("今週の候補がまだありません。")}
      </section>
    `;
  }
  const checks = getShoppingChecks();
  const remaining = items.filter((item) => !checks.checked[item.name]).length;
  let lastCategory = "";
  const rows = items.map((item) => {
    const heading = item.category !== lastCategory ? `<p class="shopping-category">${escapeHtml(item.category)}</p>` : "";
    lastCategory = item.category;
    const checked = Boolean(checks.checked[item.name]);
    return `
      ${heading}
      <label class="shopping-item ${checked ? "is-checked" : ""}">
        <input type="checkbox" class="shopping-check" data-name="${escapeAttr(item.name)}" ${checked ? "checked" : ""}>
        <span class="shopping-name">${escapeHtml(item.name)}</span>
        <span class="shopping-amount">${escapeHtml(item.amount)}</span>
      </label>
    `;
  }).join("");
  return `
    <section class="panel shopping-panel">
      <div class="section-head">
        <div>
          <h3>買い物リスト</h3>
          <p>今週の献立候補の材料を${getServingCount()}人分でまとめました。</p>
        </div>
        <span class="badge ${remaining ? "" : "hot"}">残り${remaining}品</span>
      </div>
      <div class="shopping-list">${rows}</div>
      <div class="actions">
        <button class="secondary-button" type="button" data-action="copy-shopping">リストをコピー</button>
        <button class="secondary-button" type="button" data-action="share-shopping">共有する</button>
      </div>
    </section>
  `;
}

function shoppingListText() {
  const src = typeof shopPageItems === "function" ? shopPageItems() : dailyShopping();
  const buyItems = src.filter((item) => item.status === "buy");
  const items = buyItems.length ? buyItems : src.filter((item) => item.status === "purchased");
  const head = buyItems.length ? `買い物リスト（リピごち ${formatDate(today())}）` : `購入済みメモ（リピごち ${formatDate(today())}）`;
  return items.length ? [head, ...items.map((item) => `・${item.name} ${item.amount}`)].join("\n") : "";
}

async function copyTextToClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    document.body.append(textarea);
    textarea.select();
    const copied = document.execCommand("copy");
    textarea.remove();
    return copied;
  }
}

function renderCandidateCard(candidate) {
  const { recipe, summary, reason } = candidate;
  const hasHistory = getRecipeEvaluationHistory(recipe.id).length > 0;
  return `
    <article class="recipe-card">
      <div class="recipe-top">
        ${renderRecipeThumb(recipe)}
        <div>
          <strong>${escapeHtml(recipe.title)}</strong>
          <p class="muted small">${escapeHtml(reason)}</p>
        </div>
        <span class="badge ${summary.badgeClass}">${escapeHtml(summary.badgeLabel)}</span>
      </div>
      <p class="muted small">${escapeHtml(recipe.note)}</p>
      <div class="actions">
        <button class="secondary-button" type="button" data-action="${hasHistory ? "quick-record" : "record-repeat"}" data-recipe="${escapeAttr(recipe.id)}">${hasHistory ? "作った！" : "食事の記録"}</button>
        ${recipe.videoUrl ? `<a class="primary-button link-button" href="${escapeAttr(recipe.videoUrl)}" target="_blank" rel="noreferrer">動画を開く</a>` : ""}
      </div>
    </article>
  `;
}

function renderRepeatCycles() {
  const repeatRecipes = getRepeatRecipes();
  const weekReview = buildRepeatWeekReview();
  const todayCandidate = weekReview.days.find((day) => day.date === today())?.slots.find((slot) => slot.candidate)?.candidate
    || buildWeeklyPlan()[0]?.candidate;
  const firstMissing = weekReview.missing[0]?.candidate;
  const focusCandidate = firstMissing || todayCandidate;
  const todayRecipe = focusCandidate?.recipe;
  const selected = repeatRecipes.find((recipe) => recipe.id === state.selectedRecipeId)
    || repeatRecipes.find((recipe) => recipe.id === todayRecipe?.id)
    || repeatRecipes[0]
    || state.recipes[0];
  if (selected && state.selectedRecipeId !== selected.id) state.selectedRecipeId = selected.id;
  const history = selected ? getRecipeEvaluationHistory(selected.id) : [];
  const summary = selected ? getRecipeRepeatSummary(selected.id) : null;

  return `
    <section class="hero-card repeat-week-card">
      <div class="section-head compact-head">
        <div>
          <h2>直近1週間の記録</h2>
          <p>献立候補の記入漏れを朝昼晩で確認します。</p>
        </div>
        <span class="badge ${weekReview.missing.length ? "warn" : ""}">未記入 ${weekReview.missing.length}件</span>
      </div>
      ${renderRepeatWeekGrid(weekReview.days)}
      <div class="missing-strip">
        <strong>評価未記入のごちそう</strong>
        <div class="missing-chip-row">
          ${weekReview.missing.slice(0, 3).map(renderMissingChip).join("") || `<span class="chip">記入漏れなし</span>`}
        </div>
      </div>
    </section>

    <section class="hero-card repeat-focus-card">
      <span class="badge">${firstMissing ? "次に評価" : "今日の候補"}</span>
      ${focusCandidate ? `
        <div class="repeat-focus-main">
          <div>
            <h2>${escapeHtml(focusCandidate.recipe.title)}</h2>
            <p>${escapeHtml(focusCandidate.reason)} / ${escapeHtml(repeatRecipeMeta(focusCandidate.recipe))}</p>
          </div>
          <button class="secondary-button" type="button" data-action="select-repeat-recipe" data-recipe="${escapeAttr(focusCandidate.recipe.id)}">評価する</button>
        </div>
      ` : `
        <div class="repeat-focus-main">
          <div>
            <h2>今日の候補なし</h2>
            <p>レシピを保存すると、ここからすぐ評価できます。</p>
          </div>
        </div>
      `}
    </section>

    ${selected ? `
      <section class="panel repeat-entry-panel">
        <div class="rating-target">
          <div>
            <span class="badge">${escapeHtml(summary?.badgeLabel || "未記録")}</span>
            <strong>${escapeHtml(selected.title)}</strong>
            <p class="muted small">${escapeHtml(repeatRecipeMeta(selected))}</p>
          </div>
          ${renderRepeatPhotoPicker(selected.id)}
        </div>
        <div class="repeat-date-row">
          <label for="repeat-cooked-at">食べた日</label>
          <input id="repeat-cooked-at" class="input" type="date" ${editingEvaluationId.startsWith("meal-") ? "readonly" : ""} value="${escapeAttr(state.repeatDraft.cookedAt || today())}">
          <span class="muted small">${escapeHtml(firstDateText(history))}</span>
        </div>
        ${renderRepeatMealPicker(state.repeatDraft.mealType || selected.mealType)}
        <div class="feedback-list">
          ${state.family.map((name) => renderRepeatInput(name)).join("")}
        </div>
        <div class="repeat-compact-fields">
          <textarea id="repeat-memo" class="textarea compact-textarea" placeholder="メモ（例: 次は具を多めに）">${escapeHtml(state.repeatDraft.memo)}</textarea>
        </div>
        <input id="repeat-photo" type="file" accept="image/*" hidden>
        ${state.repeatDraft.photo ? `<button class="secondary-button danger full-button compact-remove" type="button" data-action="remove-photo">写真を外す</button>` : ""}
        <button class="primary-button full-button" type="button" data-action="save-repeat">食事の記録を保存</button>
      </section>

      <section class="panel">
        <details class="repeat-picker">
          <summary>ほかのレシピを選ぶ</summary>
          ${renderMealFilter()}
          <div class="repeat-recipe-list">
            ${repeatRecipes.map((recipe) => renderRepeatRecipeRow(recipe, selected?.id)).join("") || renderEmpty("表示できるレシピがありません。")}
          </div>
        </details>
        <details class="repeat-picker">
          <summary>直近5回の履歴</summary>
          <div class="recipe-list compact-history">
            ${history.slice(0, 5).map(renderEvaluationCard).join("") || renderEmpty("まだ食事の記録がありません。")}
          </div>
        </details>
      </section>
    ` : ""}
  `;
}

function renderRepeatInput(name) {
  const cycle = normalizeRepeatCycle(state.repeatDraft.familyRepeatCycles[name]) || defaultRepeatCycle;
  const timeOptions = repeatOptions.filter((option) => option.id !== "never");
  const noRepeat = repeatOptions.find((option) => option.id === "never");
  return `
    <div class="rating-row repeat-meter-row">
      <div class="repeat-person">
        <span class="family-avatar" aria-hidden="true">${escapeHtml(familyInitial(name))}</span>
        <strong>${escapeHtml(name)}</strong>
        <span>${escapeHtml(repeatLabel(cycle))}</span>
      </div>
      <div class="repeat-choice-wrap" role="group" aria-label="${name}の次に食べたい頃">
        <div class="mood-meter" aria-label="${name}の食べたい気持ちメーター">
          ${timeOptions.map((option, index) => `
            <button class="mood-button mood-${option.id} ${option.id === cycle ? "is-active" : ""}" type="button" data-action="set-cycle" data-person="${escapeAttr(name)}" data-cycle="${option.id}" aria-label="${name} ${option.label}">
              <span class="mood-dot" aria-hidden="true"></span>
              <span>${option.label}</span>
              <small>${repeatMoodHint(index)}</small>
            </button>
          `).join("")}
        </div>
        <button class="no-repeat-button ${noRepeat.id === cycle ? "is-active" : ""}" type="button" data-action="set-cycle" data-person="${escapeAttr(name)}" data-cycle="${noRepeat.id}" aria-label="${name} ${noRepeat.label}">
          ${noRepeat.label}
        </button>
      </div>
    </div>
  `;
}

function repeatMoodHint(index) {
  return ["すぐ", "好き", "ほどよく", "たまに", "お休み"][index] || "";
}

function renderRepeatMealPicker(selectedId) {
  return `
    <div class="repeat-meal-picker" role="group" aria-label="食べた時間帯">
      <span>時間帯</span>
      ${mealSlots().map((meal) => `
        <button class="choice-button ${meal.id === selectedId ? "is-active" : ""}" type="button" data-action="set-repeat-meal" data-meal="${meal.id}">
          ${meal.icon} ${escapeHtml(meal.shortLabel)}
        </button>
      `).join("")}
    </div>
  `;
}

function renderRepeatWeekGrid(days) {
  return `
    <div class="repeat-week-grid" aria-label="直近1週間の朝昼晩の記録">
      <div class="week-corner"></div>
      ${days.map((day) => `<div class="week-day ${day.date === today() ? "is-today" : ""}">${escapeHtml(shortDateLabel(day.date))}</div>`).join("")}
      ${mealSlots().map((meal) => `
        <div class="week-meal-label">${meal.icon}<span>${escapeHtml(meal.shortLabel)}</span></div>
        ${days.map((day) => renderWeekCell(day, meal.id)).join("")}
      `).join("")}
    </div>
  `;
}

function renderWeekCell(day, mealId) {
  const slot = day.slots.find((item) => item.mealId === mealId);
  if (!slot?.candidate) return `<div class="week-cell is-empty">-</div>`;
  const status = slot.completed ? "済" : "未";
  const className = slot.completed ? "is-done" : "is-missing";
  return `
    <button class="week-cell ${className}" type="button" data-action="select-repeat-recipe" data-recipe="${escapeAttr(slot.candidate.recipe.id)}">
      <span>${status}</span>
      <small>${escapeHtml(shortRecipeTitle(slot.candidate.recipe.title))}</small>
    </button>
  `;
}

function renderMissingChip(item) {
  return `
    <button class="missing-chip" type="button" data-action="select-repeat-recipe" data-recipe="${escapeAttr(item.candidate.recipe.id)}">
      ${escapeHtml(shortDateLabel(item.date))} ${escapeHtml(item.meal.icon)} ${escapeHtml(shortRecipeTitle(item.candidate.recipe.title))}
    </button>
  `;
}

function renderRepeatPhotoPicker(recipeId) {
  const latest = getRecipeEvaluationHistory(recipeId).find((evaluation) => isDataPhoto(evaluation.photo));
  const photo = state.repeatDraft.photo || latest?.photo || "";
  return `
    <label class="repeat-photo-tap" for="repeat-photo" title="写真を追加">
      ${photo ? `<img src="${escapeAttr(photo)}" alt="料理写真">` : `<span>写真<br>追加</span>`}
    </label>
  `;
}

function renderRepeatRecipeRow(recipe, selectedId) {
  const summary = getRecipeRepeatSummary(recipe.id);
  return `
    <button class="repeat-recipe-row ${recipe.id === selectedId ? "is-active" : ""}" type="button" data-action="select-repeat-recipe" data-recipe="${escapeAttr(recipe.id)}">
      ${renderLatestPhoto(recipe.id)}
      <span>
        <strong>${escapeHtml(recipe.title)}</strong>
        <small>${escapeHtml(repeatRecipeMeta(recipe))}</small>
      </span>
      <span class="badge ${summary.badgeClass}">${escapeHtml(summary.count ? `${summary.count}回` : "未記録")}</span>
    </button>
  `;
}

function renderLatestPhoto(recipeId) {
  const recipe = recipeById(recipeId);
  const photo = getRecipeEvaluationHistory(recipeId).find((evaluation) => isDataPhoto(evaluation.photo))?.photo
    || (recipe ? recipeThumbnail(recipe) : "");
  return photo
    ? `<img class="repeat-thumb" src="${escapeAttr(photo)}" alt="料理写真" loading="lazy" onerror="this.outerHTML='<span class=&quot;repeat-thumb is-empty&quot;>写真</span>'">`
    : `<span class="repeat-thumb is-empty" aria-hidden="true">写真</span>`;
}

function repeatRecipeMeta(recipe) {
  const history = getRecipeEvaluationHistory(recipe.id);
  const latest = history[0];
  const lastDate = latest ? formatDate(latest.cookedAt) : "まだ食べた記録なし";
  return `${mealLabel(recipe.mealType)} / 直近 ${lastDate} / ${history.length}回`;
}

function firstDateText(history) {
  if (!history.length) return "初回として記録";
  const first = history[history.length - 1];
  return `初回 ${formatDate(first.cookedAt)} / ${history.length}回`;
}

function getRecipeEvaluationHistory(recipeId) {
  return state.evaluations
    .filter((evaluation) => evaluation.recipeId === recipeId)
    .sort((a, b) => dateValue(b.cookedAt) - dateValue(a.cookedAt));
}

function evaluationMealType(evaluation) {
  const recipe = recipeById(evaluation.recipeId);
  return normalizeRepeatMealType(evaluation.mealType) || normalizeRepeatMealType(recipe?.mealType) || "dinner";
}

function getRepeatRecipes() {
  return state.recipes
    .filter(matchesMealFilter)
    .sort((a, b) => {
      const latestA = getRecipeEvaluationHistory(a.id)[0]?.cookedAt || "";
      const latestB = getRecipeEvaluationHistory(b.id)[0]?.cookedAt || "";
      const dateDiff = dateValue(latestB) - dateValue(latestA);
      if (dateDiff) return dateDiff;
      return a.title.localeCompare(b.title, "ja");
    });
}

function buildRepeatWeekReview() {
  const plan = buildWeeklyPlan();
  const slots = mealSlots();
  const start = addDays(today(), -6);
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = addDays(start, index);
    const daySlots = slots.map((meal) => ({ mealId: meal.id, meal, candidate: null, completed: false }));

    state.evaluations
      .filter((evaluation) => evaluation.cookedAt === date)
      .forEach((evaluation) => {
        const recipe = recipeById(evaluation.recipeId);
        if (!recipe) return;
        const mealId = normalizeRepeatMealType(evaluation.mealType) || (slots.some((meal) => meal.id === recipe.mealType) ? recipe.mealType : "dinner");
        const slot = daySlots.find((item) => item.mealId === mealId);
        if (slot && !slot.candidate) {
          slot.candidate = { recipe };
          slot.completed = true;
        }
      });

    const planDay = plan.find((day) => day.date === date);
    if (date === today() && planDay?.candidate) {
      const mealId = slots.some((meal) => meal.id === planDay.candidate.recipe.mealType)
        ? planDay.candidate.recipe.mealType
        : "dinner";
      const slot = daySlots.find((item) => item.mealId === mealId);
      if (slot && !slot.candidate) {
        slot.candidate = planDay.candidate;
        slot.completed = state.evaluations.some((evaluation) => (
          evaluation.recipeId === planDay.candidate.recipe.id && evaluation.cookedAt === date
        ));
      }
    }
    return { date, slots: daySlots };
  });
  return {
    days,
    missing: days.flatMap((day) => day.slots
      .filter((slot) => slot.candidate && !slot.completed)
      .map((slot) => ({ date: day.date, meal: slot.meal, candidate: slot.candidate })))
  };
}

function mealSlots() {
  return [
    { id: "breakfast", shortLabel: "朝", icon: "☀️" },
    { id: "lunch", shortLabel: "昼", icon: "🍙" },
    { id: "dinner", shortLabel: "夜", icon: "🌙" }
  ];
}

function shortDateLabel(date) {
  const [, month, day] = date.split("-");
  return `${Number(month)}/${Number(day)}`;
}

function shortRecipeTitle(title) {
  const value = String(title || "");
  return value.length > 5 ? `${value.slice(0, 5)}…` : value;
}

function familyInitial(name) {
  return String(name || "?").trim().slice(0, 1) || "?";
}

function renderEvaluationCard(evaluation) {
  const summary = summarizeRepeatCycles(evaluation.familyRepeatCycles);
  return `
    <article class="recipe-card">
      <div class="recipe-top">
        <div>
          <strong>${formatDate(evaluation.cookedAt)} / ${escapeHtml(mealLabel(evaluationMealType(evaluation)))}</strong>
          <p class="muted small">${escapeHtml(summary.description)}</p>
        </div>
        <span class="badge ${summary.badgeClass}">${escapeHtml(summary.shortLabel)}</span>
      </div>
      <p class="muted small">${escapeHtml(evaluation.memo)}</p>
      ${isDataPhoto(evaluation.photo) ? `<img class="eval-photo" src="${escapeAttr(evaluation.photo)}" alt="料理写真">` : ""}
      <div class="chip-row">
        ${state.family.map((name) => `<span class="chip">${name}: ${escapeHtml(repeatLabel(evaluation.familyRepeatCycles?.[name]) || "-")}</span>`).join("")}
      </div>
      <button class="secondary-button danger full-button" type="button" data-action="delete-evaluation" data-eval="${escapeAttr(evaluation.id)}">この記録を削除</button>
    </article>
  `;
}

// 設定：1行ずつ「項目｜今の設定」を並べ、タップしたものだけ開く（開くのは1つずつ）。
let settingsOpen = "";
function settingRow(id, icon, label, summary, body) {
  return `<details class="setting-row" id="setting-${id}" name="settings" ${settingsOpen === id ? "open" : ""}><summary><span class="setting-icon" aria-hidden="true">${icon}</span><span class="setting-text"><b>${label}</b><small>${escapeHtml(summary)}</small></span><i aria-hidden="true">›</i></summary><div class="setting-body">${body}</div></details>`;
}
function openSetting(id) {
  settingsOpen = id;
  if (id === "plus" && typeof refreshPlusTrial === "function") refreshPlusTrial({ ifStale: true });
  render();
  document.querySelector(`#setting-${id}`)?.scrollIntoView({ block: "start" });
}

function dataProtectionStatus() {
  const recipes = state.recipes.length;
  const evaluations = state.evaluations.length;
  const total = recipes + evaluations;
  const cloudSynced = syncEnabled() && Boolean(state.sync?.lastSyncAt);
  const hasAccount = typeof account !== "undefined" && Boolean(account);
  const installed = (typeof isInstalledApp === "function" && isInstalledApp()) || (typeof installInfo === "function" && Boolean(installInfo()?.installed));
  const lastBackup = state.lastBackupAt || "";
  const recentBackup = Boolean(lastBackup) && daysBetween(lastBackup, today()) < 30;
  const level = (cloudSynced || recentBackup) ? "safe" : (hasAccount || installed || Boolean(lastBackup)) ? "partial" : "local";
  const badge = level === "safe" ? "🟢 保護ずみ" : level === "partial" ? "🟡 一部保護" : "🟠 この端末のみ";
  return { recipes, evaluations, total, cloudSynced, hasAccount, installed, lastBackup, recentBackup, level, badge };
}

function renderDataProtectionCard() {
  const st = dataProtectionStatus();
  const sub = st.cloudSynced
    ? `クラウド共有中（最終同期：${formatSyncTime(state.sync.lastSyncAt)}）· 好み・食材制限はバックアップファイルにも残せます`
    : st.recentBackup
      ? `最終バックアップ：${formatDate(st.lastBackup)} · 端末変更時もファイルから復元できます`
      : st.total
        ? `レシピ${st.recipes}品・記録${st.evaluations}回がこのブラウザだけに保存されています。消去や機種変更に備えて保護できます。`
        : "レシピや記録が増えたら、ファイル書き出しやクラウド共有で保護できます。";
  const shareBtn = typeof navigator !== "undefined" && typeof navigator.share === "function"
    ? `<button class="secondary-button" type="button" data-action="share-backup">📤 共有・ファイル保存</button>`
    : "";
  const cloudBtn = !isViewer() && !st.cloudSynced && typeof shareAvailable === "function" && shareAvailable()
    ? `<button class="secondary-button" type="button" data-action="life-share-open">☁️ 家族・別端末と共有</button>`
    : "";
  return `
    <section class="panel data-protection-card is-${st.level}" aria-label="データの保護状態">
      <div class="dp-head">
        <strong>🛡 データの保護状態</strong>
        <span class="dp-badge is-${st.level}">${st.badge}</span>
      </div>
      <p class="muted small dp-sub">${escapeHtml(sub)}</p>
      <div class="dp-pills" role="list" aria-label="保護の内訳">
        <span class="dp-pill ${st.cloudSynced ? "is-on" : ""}" role="listitem">${st.cloudSynced ? "✓" : "○"} クラウド共有</span>
        <span class="dp-pill ${st.recentBackup ? "is-on" : ""}" role="listitem">${st.recentBackup ? "✓" : "○"} バックアップ${st.lastBackup ? `（${escapeHtml(formatDate(st.lastBackup))}）` : ""}</span>
        <span class="dp-pill ${st.hasAccount ? "is-on" : ""}" role="listitem">${st.hasAccount ? "✓" : "○"} アカウント</span>
        <span class="dp-pill ${st.installed ? "is-on" : ""}" role="listitem">${st.installed ? "✓" : "○"} ホーム画面</span>
      </div>
      <p class="muted small">この端末の献立・保存レシピ・評価・買い物情報をファイルに残します。切り替え前に、保存したファイルと献立の日付・料理をご確認ください。</p>
      <div class="actions dp-actions">
        <button class="primary-button" type="button" data-action="export-data">💾 バックアップを保存</button>
        ${shareBtn}
        ${cloudBtn}
      </div>
    </section>
  `;
}

function renderSettings() {
  if (isViewer()) return `
    ${renderAccountPanel()}
    ${renderDataProtectionCard()}
    ${renderSharePanel()}
    <section class="panel settings-food"><h2>わたしの設定</h2>
      <p class="muted small">食べられないもの：${escapeHtml(memberPrefs().restrictions.join("・") || "なし")}</p>
      <button class="secondary-button full-button" type="button" data-action="life-viewer-redo">食べられないもの・好きなものを変える</button>
    </section>`;
  const p = dailyProfile();
  const sp = skillProfile();
  const leave = [...p.restrictions, ...p.dislikes];
  return `
    ${betaNote()}
    ${renderAccountPanel()}
    ${renderDataProtectionCard()}
    <section class="settings-list" aria-label="設定">
    ${settingRow("food", "🍽️", "食生活", `${getServingCount()}人分${normalizePortion(state.portion) !== 1 ? `（量${portionText(normalizePortion(state.portion))}）` : ""}・平日${p.weekdayMinutes ? `${p.weekdayMinutes}分` : "未指定"}${leave.length ? `・${leave.slice(0, 3).join("、")}${leave.length > 3 ? " ほか" : ""}を除く` : ""}`, `<div class="settings-row"><span>人数</span><div class="settings-stepper"><button class="plan-icon" type="button" data-action="adjust-serving" data-delta="-1" aria-label="1人減らす" ${getServingCount() <= 1 ? "disabled" : ""}>−</button><strong aria-live="polite">${getServingCount()}人分</strong><button class="plan-icon" type="button" data-action="adjust-serving" data-delta="1" aria-label="1人増やす" ${getServingCount() >= 12 ? "disabled" : ""}>＋</button></div></div>
      <div class="settings-row"><span>食べる量 ${tip("家族がよく食べる・少なめの時に。材料の量に、この倍率をかけます（レシピごとにも変えられます）")}</span><div class="settings-stepper"><button class="plan-icon" type="button" data-action="adjust-portion" data-delta="-0.25" aria-label="食べる量を減らす" ${normalizePortion(state.portion) <= 0.5 ? "disabled" : ""}>−</button><strong aria-live="polite">${portionText(normalizePortion(state.portion))}</strong><button class="plan-icon" type="button" data-action="adjust-portion" data-delta="0.25" aria-label="食べる量を増やす" ${normalizePortion(state.portion) >= 2 ? "disabled" : ""}>＋</button></div></div>
      ${(() => { const p = dailyProfile(); return `<dl class="planning-summary"><div><dt>平日の時間</dt><dd>${p.weekdayMinutes ? `${p.weekdayMinutes}分以内` : "未指定"}</dd></div><div><dt>食べられない</dt><dd>${escapeHtml(p.restrictions.join("・") || "未指定")}</dd></div><div><dt>苦手</dt><dd>${escapeHtml(p.dislikes.join("・") || "未指定")}</dd></div></dl>`; })()}
      ${isViewer() ? "" : `<h3 class="quick-sub">献立の寄せ方</h3>${renderPlanTunes()}`}
      <button class="primary-button full-button" data-action="life-profile">${state.onboardingDraft ? "設定の続きをする" : "好み・器具・常備品も変更する"}</button><button class="secondary-button full-button" data-action="life-pantry-open">🫙 常備品だけ変える</button><p class="muted small">材料は元レシピの人数から、この人数分に換算します。同期するのは器具・常備品・確定した献立・買い物で、食材制限と好みは共有しません。</p>`)}
    ${(() => { const t = renderTalkSetting(); return settingRow("talk", "💬", "わが家のごはん方針", t.summary, t.body); })()}
    ${isViewer() || !(plusState() || paywallPreview()) ? "" : settingRow("plus", "✨", "リピごちプラス", plusSettingsSummary(), renderPlusSettings())}
    ${settingRow("rhythm", "🗓", "献立のリズム", rhythmOn() ? `${RHYTHMS[state.rhythm.preset].label}（${rhythmShape(rhythmBlocks())}）・買い物${state.rhythm.shopBefore === 0 ? "初日" : "前日"}${state.rhythm.shopTime}` : "未設定", renderRhythmSettings())}
    ${isViewer() ? "" : settingRow("skill", "🔪", "料理の腕前", sp ? `${Skills.stars(sp.level)} ${SKILL_TYPES[sp.level].name}` : "未設定（すべての料理を同じように並べる）", renderSkillSettings())}
    ${isViewer() ? "" : settingRow("starters", "🍳", "おすすめレシピ", showStarters() ? "使う" : "使わない（自分のレシピだけ）", renderStarterSettings())}
    ${settingRow("share", "👫", "ふたりで使う", syncEnabled() ? `${state.family.join("・")}でつながっています` : "まだつながっていません", renderSharePanel() + (syncEnabled() ? "" : renderSyncPanel()))}
    ${settingRow("family", "👪", "家族メンバー", `${state.family.join("・")}（${state.family.length}人）`, `<div class="member-list">
        ${state.family.map((name, index) => `
          <div class="member-row">
            <input class="input member-name" data-index="${index}" value="${escapeAttr(name)}" aria-label="メンバー名">
            <button class="secondary-button danger" type="button" data-action="remove-member" data-index="${index}" ${state.family.length <= 1 ? "disabled" : ""}>削除</button>
          </div>
        `).join("")}
      </div>
      <button class="secondary-button full-button" type="button" data-action="add-member">メンバーを追加</button>`)}
    ${settingRow("push", "🔔", "通知", { on: "オン", off: "オフ", install: "ホーム画面に追加すると使えます", denied: "ブロックされています", unsupported: "このブラウザは非対応" }[pushState()], renderPushSettings())}
    ${settingRow("install", "📲", "ホーム画面に追加", isInstalledApp() || installInfo().installed ? "追加ずみ" : "記録が消えにくく、すぐ開ける", renderInstallSettings())}
    ${settingRow("backup", "💾", "バックアップ", `前回の書き出し：${state.lastBackupAt ? formatDate(state.lastBackupAt) : "まだありません"}`, `<p class="notice">この端末のブラウザにだけ保存されています。書き出したファイルを保管しておくと、別の端末や再インストール後に読み込んで復元できます。</p>
      <p class="muted small">前回の書き出し: ${state.lastBackupAt ? formatDate(state.lastBackupAt) : "まだありません"}</p>
      <div class="actions">
        <button class="primary-button" type="button" data-action="export-data">書き出す</button>
        ${typeof navigator !== "undefined" && typeof navigator.share === "function" ? '<button class="secondary-button" type="button" data-action="share-backup">共有・ファイル保存</button>' : ""}
        <button class="secondary-button" type="button" data-action="import-data">読み込む</button>
      </div>
      <input id="import-file" type="file" accept="application/json,.json" hidden>`)}
    ${settingRow("feedback", "💬", "意見・お問い合わせ", "使いにくい所・ほしい機能を送る", `${dailyButton("life-fb-open", "✍️ 意見を送る", 'data-from="settings"', true)}<button type="button" class="role-toggle" data-action="life-usage-toggle" aria-pressed="${usageOn()}"><span>使われ方の集計に協力する<small>何日目か・その日に献立を決めた／作った／評価したの回数だけ ${tip("端末ごとのランダムな番号で送ります。名前・料理・写真・メモは送りません")}</small></span><i aria-hidden="true"></i></button>${renderAdminPush()}`)}
    ${settingRow("legal", "📄", "規約とポリシー", "利用規約・プライバシー・特商法", `<ul class="legal-links"><li><a href="legal/terms.html" target="_blank" rel="noopener">利用規約</a></li><li><a href="legal/privacy.html" target="_blank" rel="noopener">プライバシーポリシー</a></li><li><a href="legal/tokushoho.html" target="_blank" rel="noopener">特定商取引法に基づく表記</a></li></ul><p class="muted small">お問い合わせ：<a href="mailto:papazon@nomadkazoku.com">papazon@nomadkazoku.com</a></p>`)}
    ${settingRow("reset", "⚠️", "全件削除", "レシピ・記録を消す／使い直す", `<button class="secondary-button danger full-button" type="button" data-action="reset-all-data">レシピと食事の記録を全件削除</button>
      <button class="secondary-button danger full-button" type="button" data-action="reset-everything">はじめから使い直す（全データ削除）</button>`)}
    </section>
    <p class="app-version"><button type="button" class="app-version-entry" data-action="admin-entry">リピごち 版 ${APP_VERSION}</button></p>
    <p class="app-version-actions"><button type="button" class="text-button" data-action="check-app-version">🔄 新しい版を確かめる</button><button type="button" class="text-button" data-action="copy-app-status">📋 動作の状態をコピー（お問い合わせ用）</button></p>
  `;
}

// 以前からの「合言葉」でつなぐ方法。招待リンクと同じ同期ルームを使う。
function renderSyncPanel() {
  if (!API_BASE_URL) return "";
  return `
    <details class="panel legacy-sync">
      <summary>合言葉でつなぐ（以前の方法）</summary>
      <div class="field">
        <label for="sync-code">家族の合言葉（${SYNC_MIN_CODE_LENGTH}文字以上）</label>
        <input id="sync-code" class="input" type="text" placeholder="例: たなかけ・ごはん・2026" autocomplete="off">
      </div>
      <button class="secondary-button full-button" type="button" data-action="sync-connect">この合言葉でつなぐ</button>
      <p class="notice">合言葉を知っている人はだれでもこのデータを見たり変えたりできます。推測されにくい合言葉にしてください。</p>
    </details>`;
}

function bindEvents() {
  bindPushSettings();
  // 🧩 完成度：入力・タップのたびに数え直す（画面は描き直さない）。
  const checklist = document.querySelector("#recipe-checklist");
  if (checklist) {
    checklistWasFull = false;
    updateChecklist();
    const panel = checklist.closest("main") || document;
    ["input", "change"].forEach((ev) => panel.addEventListener(ev, updateChecklist));
    panel.addEventListener("click", () => setTimeout(updateChecklist, 0));
  }
  bindFolderForms();
  document.querySelectorAll("details.setting-row").forEach((el) => el.addEventListener("toggle", () => {
    if (!el.isConnected) return;
    const id = el.id.replace("setting-", "");
    if (el.open) {
      settingsOpen = id;
      if (id === "plus" && typeof refreshPlusTrial === "function") refreshPlusTrial({ ifStale: true });
      document.querySelectorAll("details.setting-row[open]").forEach((other) => { if (other !== el) other.open = false; });
    } else if (settingsOpen === id) settingsOpen = "";
  }));
  bindDailyEvents();
  bindPlaylistEvents();
  document.querySelectorAll('.ingredient-name-input, #recipe-steps').forEach(input=>input.addEventListener('input',()=> {
    const checkbox=document.querySelector('#planning-verified'); if(checkbox)checkbox.checked=false;
    const conditions=document.querySelector('#planning-confirmed'); if(conditions)conditions.checked=false;
    if(state.draft.planning) { state.draft.planning.ingredientsVerified=false; state.draft.planning.conditionsConfirmed=false; }
  }));

  document.querySelectorAll("#recipe-url, #recipe-title, #recipe-source, #recipe-caption, #recipe-note, #recipe-steps, #source-servings, .ingredient-name-input, .ingredient-amount-select, .ingredient-category-input").forEach(input => {
    input.addEventListener("input", () => {
      // Keep edits made during image decoding/network work before its completion renders.
      if (imageSession?.busy || imageSession?.preparing) captureDraft();
    });
  });
  document.querySelector("#recipe-images")?.addEventListener("change", handleRecipeImages);
  document.querySelector("#recipe-camera")?.addEventListener("change", handleRecipeImages);
  document.querySelectorAll("[data-action]").forEach((element) => {
    element.addEventListener("click", handleAction);
  });

  const search = document.querySelector("#recipe-search");
  const applySearch = () => {
    const caret = search.selectionStart;
    state.searchText = search.value;
    saveState();
    render();
    const next = document.querySelector("#recipe-search");
    next?.focus();
    next?.setSelectionRange(caret, caret);
  };
  // Re-rendering mid-composition would break Japanese input; wait for the IME to commit.
  search?.addEventListener("input", (event) => { if (!event.isComposing) applySearch(); });
  search?.addEventListener("compositionend", applySearch);

  document.querySelector("#serving-count")?.addEventListener("change", (event) => {
    setServingCount(event.target.value);
    saveState();
    render();
  });

  document.querySelectorAll(".ingredient-name-input, .ingredient-amount-select, .ingredient-category-input, #source-servings").forEach((input) => {
    input.addEventListener("change", () => {
      captureDraft();
      state.draftExpanded = true;
      saveState();
      render();
    });
  });

  document.querySelector("#repeat-recipe")?.addEventListener("change", (event) => {
    state.selectedRecipeId = event.target.value;
    saveState();
    render();
  });

  document.querySelectorAll(".member-name").forEach((input) => {
    input.addEventListener("change", (event) => {
      renameMember(Number(event.target.dataset.index), event.target.value);
    });
  });

  document.querySelector("#import-file")?.addEventListener("change", handleImportFile);

  document.querySelector("#repeat-photo")?.addEventListener("change", handlePhotoFile);

  document.querySelectorAll(".shopping-check").forEach((input) => {
    input.addEventListener("change", (event) => {
      const checks = getShoppingChecks();
      const name = event.target.dataset.name;
      if (event.target.checked) {
        checks.checked[name] = true;
      } else {
        delete checks.checked[name];
      }
      saveState();
      render();
    });
  });
}

async function handleAction(event) {
  cancelAutoAdvance();
  let { action } = event.currentTarget.dataset;
  const saveUnreviewed = action === "save-recipe-unreviewed";
  if (saveUnreviewed) action = "save-recipe";
  if (viewerBlocked(action)) return;
  if (action === "life-select") { selecting = !selecting; selectedRecipes = new Set(); render(); return; }
  if (action === "life-select-toggle") { const k = event.currentTarget.dataset.key; selectedRecipes.has(k) ? selectedRecipes.delete(k) : selectedRecipes.add(k); render(); return; }
  if (action === "life-select-all") { selectedRecipes = selectable.every((k) => selectedRecipes.has(k)) ? new Set() : new Set(selectable); render(); return; }
  if (action === "life-select-delete") { deleteSelectedRecipes(); return; }
  if (action.startsWith("sync-") && await handleSyncPlanAction(action, event.currentTarget.dataset)) return;
  if (action.startsWith("auth-") && (await handleAuthAction(action))) return;
  if (handleTicketAction(action, event.currentTarget.dataset)) return;
  if (handleDailyAction(action, event.currentTarget.dataset)) return;
  if (action === "paste-recipe-url") { await pasteRecipeUrl(); return; }
  if (action === "set-source-servings") { captureDraft(); const n = Number(event.currentTarget.dataset.count); state.draft.sourceServings = Number.isInteger(n) && n > 0 ? n : null; state.draft.servingsDetected = false; state.draft.servingsManual = state.draft.sourceServings != null; saveState(); render(); return; }
  if (handlePlaylistAction(action, event.currentTarget.dataset)) return;

  if (["image-up", "image-down", "image-remove", "clear-images", "cancel-images"].includes(action)) {
    captureDraft();
    const session = getImageSession();
    const index = Number(event.currentTarget.dataset.index);
    if (action === "image-up") session.move(index, -1);
    if (action === "image-down") session.move(index, 1);
    if (action === "image-remove") session.remove(index);
    if (action === "clear-images") { session.clear(); imageFeedback = null; }
    if (action === "cancel-images") { imageFeedback = {tone:"error",title:"受け取りを中止しました",message:"画像を見ながら手入力できます。"}; session.cancel(); state.draftExpanded = true; state.fetchStatus = "画像解析の受け取りを中止しました。画像を見ながら手動入力できます。"; }
    saveState(); render(); return;
  }
  if (action === "analyze-images") {
    captureDraft();
    if (isCaptionImporting || imageSession?.busy) return;
    const session = getImageSession();
    if (session.busy || session.preparing) return;
    const originalDraft = JSON.stringify([state.draft, state.extractedIngredients, state.extractedSteps]);
    const operationVersion = session.version;
    const originalUrl = state.draft.videoUrl;
    const editingId = state.editingRecipeId;
    const pending = session.analyze(API_BASE_URL);
    imageFeedback = {tone:"pending",title:"レシピを読み取っています…",message:"通常は数十秒かかります。この画面でお待ちください。"};
    state.fetchStatus = "画像を解析しています。送信後もキャンセルして手動入力できます。";
    render();
    try {
      const result = await pending;
      if (!result || state.view !== "register" || state.editingRecipeId !== editingId) return;
      captureDraft();
      if (JSON.stringify([state.draft, state.extractedIngredients, state.extractedSteps]) !== originalDraft) {
        state.fetchStatus = "解析中に入力が変更されたため、結果の上書きを止めました。同じ画像で再取得できます。";
        imageFeedback = {tone:"error",title:"入力内容を保護しました",message:state.fetchStatus};
        return;
      }
      captureDraft();
      if (state.draft.videoUrl !== originalUrl) return;
      state.draft = { ...state.draft, title: result.title || state.draft.title, catalog: null, sourceServings: result.sourceServings, servingsManual: false,
        planning: undefined, source: state.draft.videoUrl ? detectPlatform(state.draft.videoUrl).label : "画像から取り込み", requiresImageReview: true, imageReviewed: false, imageWarnings: result.warnings || [] };
      state.originalIngredients = clone(result.ingredients);
      state.extractedIngredients = clone(result.ingredients);
      state.extractedSteps = [...result.steps];
      state.draftExpanded = true;
      state.fetchStatus = result.cacheHit ? "直前の画像解析結果を再利用しました。元画像と照合して保存してください。" : "画像から下書きを作りました。元画像と照合して保存してください。";
      imageFeedback = {tone:"success",title:"読み取り完了",message:"下の材料・作り方を確認し、最後に保存してください。"};
      saveState();
    } catch (error) {
      if (state.view === "register" && state.editingRecipeId === editingId && state.draft.videoUrl === originalUrl && session.version === operationVersion) {
        captureDraft();
        state.fetchStatus = error.name === "AbortError" ? "受け取りを中止しました。同じ画像で再試行するか手動入力をご利用ください。" : error.message;
        imageFeedback = {tone:"error",title:"読み取りを完了できませんでした",message:state.fetchStatus || "通信を確認して、もう一度お試しください。",code:error.code || ""};
        state.draftExpanded = true; saveState();
      }
    } finally { render(); document.querySelector(".image-feedback")?.scrollIntoView?.({block:"nearest"}); }
    return;
  }
  if (["go-view", "edit-recipe", "cancel-edit", "start-empty", "start-demo"].includes(action)) { imageSession?.cancel(); imageFeedback = null; }


  if (action === "start-demo") {
    state = clone(demoState);
    state.extractedIngredients = parseIngredients(state.draft.caption);
      detectDraftServings();
    state.originalIngredients = clone(state.extractedIngredients);
    state.extractedSteps = parseCookingSteps(state.draft.caption);
    state.onboarded = true;
    state.view = "register";
    saveState();
    showToast("サンプルデータを読み込みました。");
    render();
    return;
  }

  if (action === "start-empty") {
    state = clone(demoState);
    state.onboarded = true;
    state.recipes = [];
    state.evaluations = [];
    state.selectedRecipeId = null;
    state.draft = clone(emptyDraft);
    state.draftExpanded = false;
    state.repeatDraft = normalizeRepeatDraft({}, state.family);
    state.originalIngredients = [];
    state.extractedIngredients = [];
    state.extractedSteps = [];
    saveState();
    showToast("空の状態ではじめます。");
    render();
    return;
  }

  if (action === "extract-caption") {
    captureDraft();
    state.draftExpanded = true;
    state.extractedIngredients = parseIngredients(state.draft.caption);
      detectDraftServings();
    state.originalIngredients = clone(state.extractedIngredients);
    state.extractedSteps = parseCookingSteps(state.draft.caption);
    saveState();
    showToast("材料と調理方法を抽出しました。");
    render();
  }

  if (action === "fetch-caption") {
    captureDraft();
    state.draftExpanded = true;
    if (isCaptionImporting || imageSession?.busy) return;

    const platform = detectPlatform(state.draft.videoUrl);

    if (isTikTokPlatform(platform)) {
      isCaptionImporting = true;
      state.fetchStatus = "TikTokの動画情報を取得しています。";
      saveState();
      render();
      try {
        const preview = await fetchTikTokPreview(state.draft.videoUrl);
        // TikTokの「title」は説明文の全文。本文として読み取り、料理名は1行目から作る。
        if (preview.title && !state.draft.caption) state.draft.caption = preview.title;
        state.draft.title = tiktokTitle(preview.title) || state.draft.title || state.draft.shareTitle || "";
        if (preview.videoUrl) state.draft.videoUrl = preview.videoUrl;
        state.draft.source = "TikTok";
        state.draft.author = state.draft.author || preview.author.slice(0, 60);
        state.draftThumbnailUrl = preview.thumbnailUrl || "";
        state.fetchStatus = "TikTokの説明文から読み取りました。材料と作り方を確かめてください（説明文に材料がない動画もあります）。";
        showToast("動画情報を取得しました。");
      } catch {
        state.draft.source = platform.label;
        state.draft.title = state.draft.title || state.draft.shareTitle || "";
        state.fetchStatus = "TikTokの動画情報を取得できませんでした。キャプションを貼り付けて材料メモを作れます。";
        showToast("URL取得に失敗しました。");
      }
      state.extractedIngredients = parseIngredients(state.draft.caption);
      detectDraftServings();
      state.originalIngredients = clone(state.extractedIngredients);
      state.extractedSteps = parseCookingSteps(state.draft.caption);
      isCaptionImporting = false;
      saveState();
      render();
      return;
    }

    if (!API_BASE_URL || !isYouTubePlatform(platform)) {
      const result = prepareCaptionImport(state.draft.videoUrl);
      state.draft.source = result.platform.label;
      state.draft.title = state.draft.title || state.draft.shareTitle || "";
      state.fetchStatus = result.message;
      state.extractedIngredients = parseIngredients(state.draft.caption);
      detectDraftServings();
      state.originalIngredients = clone(state.extractedIngredients);
      state.extractedSteps = parseCookingSteps(state.draft.caption);
      saveState();
      showToast(result.toast);
      render();
      return;
    }

    isCaptionImporting = true;
    state.fetchStatus = "YouTubeの説明文を読んでいます。";
    saveState();
    render();

    const importingUrl = state.draft.videoUrl;
    try {
      const result = await importRecipeFromYouTube(importingUrl);
      if (state.draft.videoUrl !== importingUrl) return;
      applyImportedRecipe(result);
      // 読み取りの2段階（① 説明欄 → ② 動画AI）のどこまで読めたか。
      const hasIng = state.extractedIngredients.length > 0, hasSteps = state.extractedSteps.length > 0;
      const reason = result.analysis?.ok === false ? importReason(result.analysis.code) : null;
      state.draft.readInfo = {
        desc: hasIng && hasSteps ? "ok" : hasIng ? "ingredients" : hasSteps ? "steps" : "none",
        video: String(result.analyzedFrom || "").startsWith("video") ? "done" : "todo",
        ...(reason?.ai ? { aiLimited: true } : {}),
      };
      if (state.draft.readInfo.video === "done") state.draft.readInfo.desc = "none";
      // 伝えることだけ短く。作り方がない時は、すぐ下の「🎬 動画から読む」へ。
      state.fetchStatus = !state.extractedSteps.length && !reason?.ai
        ? "📝 説明欄に作り方がありません。🎬 で動画から読めます（あとで献立からでもOK）"
        : result.analyzedFrom === "video-clip" || result.analyzedFrom === "video"
          ? "🎬 動画から読み取りました。確かめて保存"
          : reason?.ai
          ? `⏸ ${reason.text}`
          : result.analysis?.ok === false
          ? "📝 説明欄から読み取りました。確かめて保存"
          : result.cacheHit ? "✅ 読み取り済みのレシピです。確かめて保存" : "✅ 読み取りました。確かめて保存";
      saveState();
    } catch (error) {
      if (state.draft.videoUrl !== importingUrl) return;
      const reason = importReason(error.code);
      state.draft.readInfo = { desc: "fail", video: "todo", ...(reason?.ai ? { aiLimited: true } : {}), ...(["video_not_found", "non_public_video"].includes(error.code) ? { gone: true } : {}) };
      state.fetchStatus = ["video_not_found", "non_public_video", "invalid_url", "unsupported_url"].includes(error.code)
        ? error.message
        : `${error.message || "読み取れませんでした。"} 動画の説明文をコピーして「出典・メモ・本文」の説明文欄に貼ると、そこから読み取れます。`;
      state.extractedIngredients = parseIngredients(state.draft.caption);
      detectDraftServings();
      state.originalIngredients = clone(state.extractedIngredients);
      state.extractedSteps = parseCookingSteps(state.draft.caption);
      saveState();
      showToast("URL取得に失敗しました。");
    } finally {
      isCaptionImporting = false;
      render();
    }
  }

  if (action === "draft-video") { captureDraft(); withDailyLimit(() => readDraftFromVideo()); return; }

  if (action === "set-meal-type") {
    captureDraft();
    state.draftExpanded = true;
    state.draft.mealType = event.currentTarget.dataset.meal || "dinner";
    saveState();
    render();
  }

  if (action === "toggle-meal-types") {
    captureDraft();
    state.draftExpanded = true;
    state.showAllMealTypes = !state.showAllMealTypes;
    saveState();
    render();
  }

  if (action === "filter-meal") {
    state.mealFilter = event.currentTarget.dataset.meal || "all";
    saveState();
    render();
  }

  if (action === "entry-method") {
    if (isCaptionImporting || imageSession?.busy || imageSession?.preparing) return;
    captureDraft();
    entryMethod = event.currentTarget.dataset.method;
    if (entryMethod === "manual") state.draftExpanded = true;
    render();
    return;
  }

  if (action === "show-manual-entry") {
    captureDraft();
    state.draftExpanded = true;
    state.fetchStatus = state.draft.videoUrl ? "URL取得できない場合は、キャプションを貼り付けて材料メモを作れます。" : "";
    saveState();
    render();
    return;
  }

  if (action === "go-view") {
    if (state.view === "register") captureDraft();
    setView(event.currentTarget.dataset.view || "collection");
    return;
  }

  if (action === "choose-serving") {
    if (state.view === "register") captureDraft();
    setServingCount(event.currentTarget.dataset.count);
    saveState(); render(); return;
  }

  if (action === "adjust-portion") {
    const delta = Number(event.currentTarget.dataset.delta) || 0;
    state.portion = normalizePortion(normalizePortion(state.portion) + delta);
    // まとめての値と同じになったレシピごとの値は、もう要らない
    for (const [k, v] of Object.entries(state.portionByRecipe || {})) if (v === state.portion) delete state.portionByRecipe[k];
    touchSettings(); saveState(); render(); return;
  }

  if (action === "adjust-serving") {
    if (state.view === "register") captureDraft();
    const delta = Number.parseInt(event.currentTarget.dataset.delta, 10) || 0;
    setServingCount(getServingCount() + delta);
    saveState();
    render();
    return;
  }

  if (action === "set-family-serving") {
    if (state.view === "register") captureDraft();
    setServingCount(state.family.length);
    saveState();
    render();
    return;
  }

  if (action === "checklist-go") {
    const el = document.querySelector(event.currentTarget.dataset.target);
    if (el?.tagName === "DETAILS") el.open = true;
    el?.scrollIntoView({ block: "center", behavior: "smooth" });
    if (el && /^(INPUT|TEXTAREA)$/.test(el.tagName)) setTimeout(() => el.focus({ preventScroll: true }), 300);
    else if (el?.dataset?.action === "add-ingredient") el.click();
    el?.closest(".servings-pick, #planning-panel")?.classList.add("ck-flash");
    return;
  }
  if (action === "add-ingredient") {
    captureDraft();
    state.draftExpanded = true;
    state.extractedIngredients.push(ingredient("新しい材料", "適量", "その他"));
    saveState();
    render();
    return;
  }

  if (action === "remove-ingredient") {
    captureDraft();
    const index = Number.parseInt(event.currentTarget.dataset.index, 10);
    if (Number.isInteger(index)) {
      state.extractedIngredients.splice(index, 1);
      saveState();
      render();
    }
    return;
  }

  if (action === "reset-ingredients") {
    captureDraft();
    const original = getOriginalIngredients();
    state.extractedIngredients = clone(original.length ? original : parseIngredients(state.draft.caption));
    state.draftExpanded = true;
    saveState();
    showToast("取得時の材料に戻しました。");
    render();
    return;
  }

  if (action === "adjust-ingredient-amount") {
    captureDraft();
    const index = Number.parseInt(event.currentTarget.dataset.index, 10);
    const delta = Number.parseInt(event.currentTarget.dataset.delta, 10) || 0;
    if (state.extractedIngredients[index]) {
      state.extractedIngredients[index].amount = adjustAmount(state.extractedIngredients[index].amount, delta);
      saveState();
      render();
    }
    return;
  }

  if (action === "compare-common") {
    captureDraft();
    if (!state.draft.catalog) return;
    const catalogId = state.draft.catalog.id;
    event.currentTarget.disabled = true;
    try {
      const response = await fetch(`${API_BASE_URL}/api/recipes/${encodeURIComponent(catalogId)}`);
      const result = await response.json();
      if (!response.ok) throw new Error(result.error?.message || "取得できませんでした。");
      if (state.draft.catalog?.id === catalogId) sharedRecipeComparison = result;
    } catch (error) { showToast(error.message); }
    render(); return;
  }
  if (action === "dismiss-common") {
    captureDraft(); sharedRecipeComparison = null; render(); return;
  }
  if (action === "apply-common") {
    captureDraft();
    if (sharedRecipeComparison?.catalog.id !== state.draft.catalog?.id) return;
    const common = sharedRecipeComparison;
    state.draft = { ...state.draft, title: common.title, sourceServings: common.sourceServings, servingsManual: false, catalog: clone(common.catalog) };
    state.originalIngredients = clone(common.ingredients);
    state.extractedIngredients = clone(common.ingredients);
    state.extractedSteps = [...common.steps];
    sharedRecipeComparison = null;
    saveState(); render(); return;
  }

  if (action === "report-correction") {
    captureDraft();
    saveState();
    if (!state.draft.catalog || !state.draft.correctionReason?.trim()) {
      showToast("抽出ミスの理由を入力してください。");
      return;
    }
    event.currentTarget.disabled = true;
    try {
      const response = await fetch(`${API_BASE_URL}/api/recipes/corrections`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ catalogId: state.draft.catalog.id, baseRevision: state.draft.catalog.revision,
          reason: state.draft.correctionReason,
          recipe: { title: state.draft.title, ingredients: state.extractedIngredients, steps: state.extractedSteps, sourceServings: state.draft.sourceServings } })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error?.message || "報告できませんでした。");
      state.fetchStatus = "修正提案を送りました。自分の変更は「保存する／更新する」で保存してください。";
      state.draft.correctionReason = "";
      saveState();
      showToast("修正提案を送りました。");
    } catch (error) { showToast(error.message); }
    finally { render(); }
    return;
  }

  if (action === "save-recipe") {
    captureDraft();
    if (state.draft.requiresImageReview && !state.draft.imageReviewed) {
      showToast("元画像と材料・分量・手順を確認し、確認済みにチェックしてください。");
      return;
    }
    if (!state.draft.title) {
      showToast("レシピ名を入力してください。");
      render();
      return;
    }
    if (!state.draft.planning) state.draft.planning = Lifestyle.suggestPlanning({ingredients:state.extractedIngredients,steps:state.extractedSteps});
    trackDaily("recipe_saved");
    const planning = state.draft.planning;
    // 「確認した」にチェックしていなければ、未確認のまま保存する（止めない）。チェックしたのに条件が欠けている時だけ知らせる。
    const unchecked = !planning?.conditionsConfirmed || !planning?.ingredientsVerified;
    if (state.draft.mealType === "dinner" && !saveUnreviewed && !isViewer() && !unchecked &&
        (!planning.minutes || planning.easy == null || !(planning.equipment?.length || planning.noEquipment))) {
      showToast("献立に使う時間・器具・食材区分を確認してください。未確認のまま保存することもできます。");
      document.querySelector("#planning-panel")?.scrollIntoView({block:"start",behavior:"smooth"});
      return;
    }
    if ((saveUnreviewed || isViewer() || unchecked) && planning) { planning.conditionsConfirmed=false; planning.ingredientsVerified=false; }
    const ingredients = clone(state.extractedIngredients);
    const originalIngredients = state.originalIngredients.length ? clone(state.originalIngredients) : clone(ingredients);
    const steps = state.extractedSteps;
    const existing = state.editingRecipeId ? recipeById(state.editingRecipeId) : null;
    if (existing) {
      // 元の人数：手でタップして決めた時は「手動で設定」の印をつける。印のある人数を変えずに保存した時は、印を残す（2026-11-02）。
      if (state.draft.sourceServings == null) delete existing.sourceServingsBy;
      else if (state.draft.servingsManual) existing.sourceServingsBy = "manual";
      else if (existing.sourceServings !== state.draft.sourceServings) delete existing.sourceServingsBy;
      existing.sourceServings = state.draft.sourceServings;
      // 献立の枠の写し（作る画面・買い物リストが見る）にも、決めた人数を届ける（設定しても作る画面に未確認が出続けていた）。
      if (typeof setRecipeServings === "function") setRecipeServings(existing.id, existing.sourceServings, { by: existing.sourceServingsBy || "" });
      existing.catalog = state.draft.catalog;
      existing.title = state.draft.title;
      existing.videoUrl = state.draft.videoUrl;
      existing.source = state.draft.source;
      existing.mealType = state.draft.mealType;
      existing.caption = state.draft.caption;
      existing.ingredients = ingredients;
      existing.originalIngredients = originalIngredients;
      // 手順を直したら、書き直した手順（AI）は合わなくなるので外す。
      if (JSON.stringify(existing.steps || []) !== JSON.stringify(steps)) delete existing.guide;
      existing.steps = steps;
      existing.tags = [mealLabel(state.draft.mealType), state.draft.source, "動画"];
      existing.author = state.draft.author || "";
      if (state.draft.channelId) existing.channelId = state.draft.channelId;
      if (state.draft.embeddable === false) existing.embeddable = false;
      // 手順ごとの動画の時刻は、手順の数が変わっていなければ残す。
      existing.stepTimes = stepTimesFor(steps, state.draft.stepTimes);
      if (state.draft.stepTimesFrom) existing.stepTimesFrom = state.draft.stepTimesFrom;
      existing.note = state.draft.note;
      existing.planning = state.draft.planning || undefined;
      existing.thumbnailUrl = state.draftThumbnailUrl || existing.thumbnailUrl || "";
      existing.updatedAt = nowIso();
      state.selectedRecipeId = existing.id;
      state.editingRecipeId = null;
      state.draft = clone(emptyDraft);
      state.draftThumbnailUrl = "";
      state.draftExpanded = false;
      state.originalIngredients = [];
      state.extractedIngredients = [];
      state.extractedSteps = [];
      state.fetchStatus = "";
      state.view = reviewReturnDate ? "plan" : recipeDetailId === existing.id ? "recipe" : "collection";
      if (reviewReturnDate) { swapDate = reviewReturnDate; reviewReturnDate = ""; }
      imageSession?.clear();
      imageFeedback = null;
      saveState();
      showToast("レシピを更新しました。");
      render();
    } else {
      const recipe = {
        id: generateId("r"),
        sourceServings: state.draft.sourceServings,
        ...(state.draft.sourceServings != null && state.draft.servingsManual ? { sourceServingsBy: "manual" } : {}),
        catalog: state.draft.catalog,
        title: state.draft.title,
        videoUrl: state.draft.videoUrl,
        source: state.draft.source,
        author: state.draft.author || "",
        channelId: state.draft.channelId || "",
        ...(state.draft.embeddable === false ? { embeddable: false } : {}),
        stepTimes: stepTimesFor(steps, state.draft.stepTimes),
        ...(state.draft.stepTimesFrom ? { stepTimesFrom: state.draft.stepTimesFrom } : {}),
        mealType: state.draft.mealType,
        caption: state.draft.caption,
        ingredients,
        originalIngredients,
        steps,
        tags: [mealLabel(state.draft.mealType), state.draft.source, "動画"],
        savedAt: today(),
        updatedAt: nowIso(),
        note: state.draft.note,
        planning: state.draft.planning || undefined,
        thumbnailUrl: state.draftThumbnailUrl || "",
        // 定番フォルダの「ほかの作り方を探す」から取り込んだ時は、そのフォルダに入れる。
        ...(pendingFolder && state.folders?.[pendingFolder] ? { folder: pendingFolder } : {})
      };
      const intoFolder = recipe.folder ? state.folders[recipe.folder] : null;
      pendingFolder = "";
      state.recipes.unshift(recipe);
      state.selectedRecipeId = recipe.id;
      // 見るだけの家族が保存したレシピは、そのまま「食べたい」リクエストになる。
      const asRequest = isViewer() && requestsEnabled() && recipe.mealType === "dinner";
      if (asRequest) {
        const id = generateId("req-");
        state.requests[id] = { id, recipeId: recipe.id, recipeTitle: recipe.title, from: me(), status: "open", late: !canSwapRequest(), createdAt: nowIso(), updatedAt: nowIso() };
      }
      state.draft = clone(emptyDraft);
      state.draftThumbnailUrl = "";
      state.draftExpanded = false;
      state.originalIngredients = [];
      state.extractedIngredients = [];
      state.extractedSteps = [];
      state.fetchStatus = "";
      state.view = "collection";
      if (intoFolder) { recipeTab = "folders"; folderOpen = intoFolder.key; }
      // 献立の🔗から来た時は、保存したらその日に入れて献立へ戻る。
      const insertTo = urlInsertDate && recipe.mealType === "dinner" && !asRequest ? urlInsertDate : "";
      urlInsertDate = "";
      if (insertTo) { placeOnDate(insertTo, recipe); state.view = "plan"; }
      imageSession?.clear();
      imageFeedback = null;
      saveState();
      showToast(insertTo ? `${formatDate(insertTo)}の献立に入れました。` : intoFolder ? `「${intoFolder.name}」フォルダに入れました。` : asRequest ? `保存して、${deciderName()}に🙋リクエストしました。` : "レシピを保存しました。");
      render();
    }
  }

  if (action === "edit-recipe") {
    const recipe = recipeById(event.currentTarget.dataset.recipe);
    if (recipe) {
      sharedRecipeComparison = null;
      state.editingRecipeId = recipe.id;
      state.draft = {
        sourceServings: recipe.sourceServings === undefined ? 1 : recipe.sourceServings,
        catalog: recipe.catalog || null,
        title: recipe.title,
        videoUrl: recipe.videoUrl,
        source: recipe.source,
        author: recipe.author || "",
        mealType: recipe.mealType,
        caption: recipe.caption,
        note: recipe.note,
        planning: recipe.planning ? clone(recipe.planning) : undefined
      };
      state.originalIngredients = clone(recipe.originalIngredients || recipe.ingredients);
      state.extractedIngredients = clone(recipe.ingredients);
      state.extractedSteps = [...recipe.steps];
      state.draftThumbnailUrl = recipe.thumbnailUrl || "";
      state.fetchStatus = "";
      state.draftExpanded = true;
      state.view = "register";
      saveState();
      render();
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  if (action === "cancel-edit") {
    reviewReturnDate = "";
    state.editingRecipeId = null;
    state.draft = clone(emptyDraft);
    state.draftThumbnailUrl = "";
    state.draftExpanded = false;
    state.originalIngredients = [];
    state.extractedIngredients = [];
    state.extractedSteps = [];
    state.fetchStatus = "";
    saveState();
    render();
  }

  if (action === "delete-recipe") {
    const id = event.currentTarget.dataset.recipe;
    const recipe = recipeById(id);
    if (recipe && window.confirm(`「${recipe.title}」を削除します。関連する食事の記録も消えます。${syncEnabled() ? "共有中の家族の端末からも消えます。" : ""}よろしいですか？`)) {
      removeRecipes([id]);
      saveState();
      showToast("レシピを削除しました。");
      render();
    }
    return;
  }

  if (action === "delete-evaluation") {
    const id = event.currentTarget.dataset.eval;
    if (window.confirm("この食事の記録を削除します。よろしいですか？")) {
      state.tombstones.evaluations[id] = nowIso();
      const date = id.startsWith('meal-') ? id.slice(5) : '';
      if (state.mealSlots[date]?.status === 'cooked') state.mealSlots[date] = {...state.mealSlots[date],status:'confirmed',updatedAt:nowIso()};
      state.evaluations = state.evaluations.filter((item) => item.id !== id);
      saveState();
      showToast("食事の記録を削除しました。");
      render();
    }
    return;
  }

  if (action === "add-member") {
    addMember();
  }

  if (action === "remove-member") {
    removeMember(Number(event.currentTarget.dataset.index));
  }

  if (action === "export-data") {
    exportData();
  }

  if (action === "admin-entry") {
    const now = Date.now();
    adminEntryTaps = now - adminEntryLastTap <= 2000 ? adminEntryTaps + 1 : 1;
    adminEntryLastTap = now;
    if (adminEntryTaps >= 5) {
      adminEntryTaps = 0;
      window.location.assign(new URL("admin/catalog.html", window.location.href).href);
    }
    return;
  }

  // 設定：新しい版を確かめる（押した時だけ。新しい版があれば、その場で読み込み直す。2026-11-01）。
  if (action === "check-app-version") {
    const version = await fetch(`./version.json?t=${Date.now()}`, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((j) => String(j?.version || "")).catch(() => "");
    if (!version) { showToast("つながりませんでした。少し待ってからもう一度押してください"); return; }
    if (version === APP_VERSION) { showToast(`最新の状態です（版 ${APP_VERSION}）`); return; }
    if (hasUnsavedWork()) { showToast("入力の途中です。保存してから、もう一度押してください"); return; }
    showToast("新しい版を読み込んでいます…");
    // 新しいサービスワーカーに替わるのを待ってから読み込み直す（古いサービスワーカーが古い画面を返さないように。5秒まで。Claude review #215）。
    try {
      const reg = await navigator.serviceWorker?.getRegistration?.();
      await reg?.update?.();
      if (reg?.installing || reg?.waiting) await new Promise((resolve) => { navigator.serviceWorker.addEventListener("controllerchange", resolve, { once: true }); setTimeout(resolve, 5000); });
    } catch {}
    // 自動の読み込み直しの印（1回まで）とは別の印で、読み込み直した後の「最新版になりました」を出す。
    try { sessionStorage.setItem("ripigochi-manual-update", version); } catch {}
    location.reload();
    return;
  }

  // 設定：動作の状態をコピー（お問い合わせ用。名前・メモ・写真は入れない。2026-11-01）。
  if (action === "copy-app-status") {
    const text = appStatusText();
    try { await navigator.clipboard.writeText(text); showToast("動作の状態をコピーしました。お問い合わせに貼り付けてください"); }
    catch { window.prompt?.("この文字をコピーしてください", text); }
    return;
  }

  if (action === "share-backup") {
    await shareBackupData();
    return;
  }

  if (action === "sync-connect") {
    await connectSync();
    return;
  }

  if (action === "sync-now") {
    await syncNow();
    render();
    return;
  }

  if (action === "sync-disconnect") {
    disconnectSync();
    return;
  }

  if (action === "import-data") {
    document.querySelector("#import-file")?.click();
    return;
  }

  if (action === "reset-all-data") {
    resetAllUserData();
    return;
  }

  if (action === "reset-everything") {
    resetEverything();
    return;
  }

  if (action === "snooze-backup") {
    state.backupRemindSnoozedAt = today();
    saveState();
    showToast("2週間後にもう一度お知らせします。");
    render();
    return;
  }

  if (action === "swap-plan-day") {
    swapPlanDay(event.currentTarget.dataset.date);
    return;
  }

  if (action === "reset-plan-day") {
    delete state.planOverrides[event.currentTarget.dataset.date];
    saveState();
    render();
    return;
  }

  if (action === "quick-record") {
    quickRecordRepeat(event.currentTarget.dataset.recipe);
    return;
  }

  if (action === "copy-shopping" || action === "share-shopping") {
    const text = shoppingListText();
    if (!text) {
      showToast("買うものはすべてチェック済みです。");
      return;
    }
    if (action === "share-shopping" && navigator.share) {
      navigator.share({ text }).catch(() => {});
      return;
    }
    const copied = await copyTextToClipboard(text);
    showToast(copied ? "買い物リストをコピーしました。" : "コピーできませんでした。");
    return;
  }

  if (action === "record-repeat") {
    state.selectedRecipeId = event.currentTarget.dataset.recipe;
    state.repeatDraft.mealType = recipeById(state.selectedRecipeId)?.mealType || state.repeatDraft.mealType || "dinner";
    applyRepeatDraftDefaults(state.selectedRecipeId);
    state.view = "recordDetails";
    saveState();
    render();
  }

  if (action === "select-repeat-recipe") {
    state.selectedRecipeId = event.currentTarget.dataset.recipe;
    state.repeatDraft.mealType = recipeById(state.selectedRecipeId)?.mealType || state.repeatDraft.mealType || "dinner";
    applyRepeatDraftDefaults(state.selectedRecipeId);
    saveState();
    render();
  }

  if (action === "set-repeat-meal") {
    state.repeatDraft.mealType = normalizeRepeatMealType(event.currentTarget.dataset.meal) || "dinner";
    saveState();
    render();
  }

  if (action === "set-cycle") {
    const person = event.currentTarget.dataset.person;
    const cycle = normalizeRepeatCycle(event.currentTarget.dataset.cycle) || defaultRepeatCycle;
    state.repeatDraft.familyRepeatCycles[person] = cycle;
    saveState();
    render();
  }

  if (action === "save-repeat") {
    captureRepeatDraft();
    const evaluation = {
      id: generateId("e"),
      recipeId: state.selectedRecipeId,
      cookedAt: state.repeatDraft.cookedAt || today(),
      mealType: state.repeatDraft.mealType || recipeById(state.selectedRecipeId)?.mealType || "dinner",
      familyRepeatCycles: { ...state.repeatDraft.familyRepeatCycles },
      memo: state.repeatDraft.memo,
      photo: state.repeatDraft.photo || "",
      photoLabel: "食卓写真",
      updatedAt: nowIso()
    };
    const dailyEntry = state.evaluations.find(e=>e.id===editingEvaluationId) || state.evaluations.find(e=>e.id===`meal-${evaluation.cookedAt}` && e.recipeId===evaluation.recipeId);
    if (dailyEntry) Object.assign(dailyEntry, evaluation, {id:dailyEntry.id, preferencePending:false, personalPreference:false});
    else state.evaluations.unshift(evaluation);
    editingEvaluationId = "";
    state.repeatDraft.photo = "";
    state.repeatDraft.cookedAt = today();
    state.repeatDraft.mealType = recipeById(state.selectedRecipeId)?.mealType || "dinner";
    saveState();
    showToast("食事の記録を保存しました。");
    render();
  }

  if (action === "remove-photo") {
    state.repeatDraft.photo = "";
    saveState();
    render();
  }
}

function captureDraft() {
  capturePlanningFields();
  const urlInput = document.querySelector("#recipe-url");
  const currentUrl = urlInput ? urlInput.value.trim() : state.draft.videoUrl || "";
  const platform = detectPlatform(currentUrl);
  captureIngredientEdits();
  const stepsInput = document.querySelector("#recipe-steps");
  if (stepsInput) state.extractedSteps = stepsInput.value.split("\n").map((line) => line.trim()).filter(Boolean);
  const sourceInput = document.querySelector("#source-servings");
  const count = Number(sourceInput?.value);
  state.draft = {
    ...state.draft,
    catalog: currentUrl === state.draft.videoUrl ? state.draft.catalog : null,
    correctionReason: document.querySelector("#correction-reason")?.value || "",
    imageReviewed: document.querySelector("#image-reviewed")?.checked || false,
    sourceServings: sourceInput ? (Number.isInteger(count) && count > 0 && count <= 100 ? count : null) : state.draft.sourceServings,
    title: document.querySelector("#recipe-title") ? document.querySelector("#recipe-title").value.trim() : state.draft.title || "",
    videoUrl: currentUrl,
    source: document.querySelector("#recipe-source")?.value.trim() || platform.label,
    author: (document.querySelector("#recipe-author")?.value ?? state.draft.author ?? "").trim().slice(0, 60),
    mealType: state.draft.mealType || "dinner",
    caption: document.querySelector("#recipe-caption") ? document.querySelector("#recipe-caption").value.trim() : state.draft.caption || "",
    note: document.querySelector("#recipe-note") ? document.querySelector("#recipe-note").value.trim() : state.draft.note || ""
  };
}

function captureIngredientEdits() {
  const rows = Array.from(document.querySelectorAll(".ingredient-editor-row"));
  if (!rows.length) return;
  state.extractedIngredients = rows
    .map((row) => {
      const name = row.querySelector(".ingredient-name-input")?.value.trim() || "";
      const amount = row.querySelector(".ingredient-amount-select")?.value.trim() || "適量";
      const category = row.dataset.category || "その他";
      return ingredient(name, amount, category, row.dataset.group || "");
    })
    .filter((item) => item.name);
}

function captureRepeatDraft() {
  state.repeatDraft.memo = document.querySelector("#repeat-memo")?.value.trim() || "";
  state.repeatDraft.cookedAt = normalizeDateInput(document.querySelector("#repeat-cooked-at")?.value) || today();
  state.repeatDraft.mealType = normalizeRepeatMealType(state.repeatDraft.mealType) || "dinner";
}

function renameMember(index, rawValue) {
  const next = rawValue.trim();
  const previous = state.family[index];
  if (!next || next === previous) {
    render();
    return;
  }
  if (state.family.some((name, i) => i !== index && name === next)) {
    showToast("同じ名前のメンバーがいます。");
    render();
    return;
  }
  state.family[index] = next;
  migrateMemberKey(previous, next);
  touchSettings();
  saveState();
  showToast("メンバー名を変更しました。");
  render();
}

function migrateMemberKey(previous, next) {
  const move = (cycles) => {
    if (cycles && Object.prototype.hasOwnProperty.call(cycles, previous)) {
      cycles[next] = cycles[previous];
      delete cycles[previous];
    }
  };
  move(state.repeatDraft.familyRepeatCycles);
  state.evaluations.forEach((evaluation) => {
    if (evaluation.familyRepeatCycles && Object.prototype.hasOwnProperty.call(evaluation.familyRepeatCycles, previous)) {
      move(evaluation.familyRepeatCycles);
      // 改名を他端末の食事の記録にも同期で反映させる
      evaluation.updatedAt = nowIso();
    }
  });
}

function addMember() {
  const wasFamilySized = getServingCount() === state.family.length;
  let index = state.family.length + 1;
  let name = `メンバー${index}`;
  while (state.family.includes(name)) {
    index += 1;
    name = `メンバー${index}`;
  }
  state.family.push(name);
  if (wasFamilySized) state.servingCount = normalizeServingCount(state.family.length);
  state.repeatDraft.familyRepeatCycles[name] = defaultRepeatCycle;
  touchSettings();
  saveState();
  showToast("メンバーを追加しました。名前を編集してください。");
  render();
}

function removeMember(index) {
  if (state.family.length <= 1) return;
  const name = state.family[index];
  if (!window.confirm(`「${name}」を家族メンバーから外します。よろしいですか？`)) return;
  const wasFamilySized = getServingCount() === state.family.length;
  state.family.splice(index, 1);
  if (wasFamilySized) state.servingCount = normalizeServingCount(state.family.length);
  delete state.repeatDraft.familyRepeatCycles[name];
  touchSettings();
  saveState();
  showToast("メンバーを削除しました。");
  render();
}

function applyRepeatDraftDefaults(recipeId) {
  const latest = getRecipeEvaluationHistory(recipeId)[0];
  if (!latest) return;
  state.repeatDraft.familyRepeatCycles = normalizeFamilyRepeatCycles(latest.familyRepeatCycles, null, state.family);
}

function quickRecordRepeat(recipeId) {
  const recipe = recipeById(recipeId);
  if (!recipe) return;
  const latest = getRecipeEvaluationHistory(recipeId)[0];
  if (!latest) {
    state.selectedRecipeId = recipeId;
    state.repeatDraft.mealType = recipe.mealType || "dinner";
    state.view = "repeat";
    saveState();
    showToast("初回は家族の周期を選んで記録してください。");
    render();
    return;
  }
  state.evaluations.unshift({
    id: generateId("e"),
    recipeId,
    cookedAt: today(),
    mealType: normalizeRepeatMealType(recipe.mealType) || "dinner",
    familyRepeatCycles: normalizeFamilyRepeatCycles(latest.familyRepeatCycles, null, state.family),
    memo: "",
    photo: "",
    photoLabel: "食卓写真",
    updatedAt: nowIso()
  });
  saveState();
  showToast("前回の周期のまま記録しました。変更はリピ画面からできます。");
  render();
}

function swapPlanDay(date) {
  if (!date) return;
  const candidates = getMealCandidates();
  if (candidates.length < 2) {
    showToast("差し替えられる候補がまだありません。");
    return;
  }
  const plan = buildWeeklyPlan();
  const day = plan.find((item) => item.date === date);
  const currentId = day?.candidate?.recipe.id || "";
  // 自動配置の日は再構築で並び直せるので、差し替え済みの日のレシピだけ重複を避ける
  const pinnedElsewhere = new Set(
    plan.filter((item) => item.date !== date && item.pinned && item.candidate).map((item) => item.candidate.recipe.id)
  );
  const startIndex = Math.max(candidates.findIndex((item) => item.recipe.id === currentId), 0);
  for (let step = 1; step <= candidates.length; step += 1) {
    const next = candidates[(startIndex + step) % candidates.length];
    if (next.recipe.id !== currentId && !pinnedElsewhere.has(next.recipe.id)) {
      state.planOverrides[date] = next.recipe.id;
      saveState();
      showToast(`${formatDate(date)}を「${next.recipe.title}」に差し替えました。`);
      render();
      return;
    }
  }
  showToast("差し替えられる候補がまだありません。");
}

function resetEverything() {
  const message = `この端末に保存したレシピ、食事の記録、家族メンバー設定をすべて削除して、最初の状態に戻します。${syncEnabled() ? "共有はこの端末だけ解除され、家族の端末のデータは残ります。" : ""}よろしいですか？`;
  if (!window.confirm(message)) return;
  clearTimeout(syncTimer);
  lastSyncedFingerprint = "";
  syncRuntimeStatus = "";
  localStorage.removeItem(STORAGE_KEY);
  stateWriteQueue.catch(()=>{}).then(()=>idbClear()).then(() => {
    localStorage.removeItem(STORAGE_KEY);
    state = freshState();
    state.onboarded = false;
    profileEditing = false;
    showToast("データをリセットしました。");
    render();
  });
}

function resetAllUserData() {
  const message = `保存したレシピ、材料メモ、食事の記録、料理写真をすべて削除します。家族メンバー設定は残ります。${syncEnabled() ? "共有中の家族の端末からも消えます。" : ""}よろしいですか？`;
  if (!window.confirm(message)) return;
  const deletedAt = nowIso();
  state.recipes.forEach((recipe) => {
    state.tombstones.recipes[recipe.id] = deletedAt;
  });
  state.evaluations.forEach((evaluation) => {
    state.tombstones.evaluations[evaluation.id] = deletedAt;
  });
  state.recipes = [];
  state.evaluations = [];
  state.selectedRecipeId = null;
  state.editingRecipeId = null;
  state.searchText = "";
  state.mealFilter = "all";
  state.showAllMealTypes = false;
  state.draft = clone(emptyDraft);
  state.repeatDraft = normalizeRepeatDraft({}, state.family);
  state.draftExpanded = false;
  state.originalIngredients = [];
  state.extractedIngredients = [];
  state.extractedSteps = [];
  state.draftThumbnailUrl = "";
  Object.keys(state.mealSlots || {}).forEach(date=>state.mealSlots[date]={date,status:'removed',updatedAt:deletedAt});
  Object.keys(state.manualShopping || {}).forEach(id=>state.manualShopping[id]={...state.manualShopping[id],deleted:true,updatedAt:deletedAt});
  Object.keys(state.shopExtras || {}).forEach(id=>state.shopExtras[id]={...state.shopExtras[id],deleted:true,updatedAt:deletedAt});
  state.shoppingMarks = {};
  state.planOverrides = {};
  state.shopping = { week: "", checked: {} };
  state.fetchStatus = "";
  state.view = "collection";
  state.onboarded = true;
  saveState();
  showToast("レシピと食事の記録を全件削除しました。");
  render();
}

function buildDeviceBackup() {
  // Keep the raw state intact; derived suggestions are a separate verification copy.
  const backup = clone(state);
  backup.backupManifest = {
    version: 1, appVersion: APP_VERSION, exportedAt: new Date().toISOString(),
    displayedPlan: dailyPlan().map(day => ({
      date: day.date, off: Boolean(day.off || day.slot?.status === "off"),
      slot: day.slot ? clone(day.slot) : null,
      recipe: day.slot?.recipe ? clone(day.slot.recipe) : day.candidate?.recipe ? clone(day.candidate.recipe) : null,
    })),
  };
  return backup;
}

function exportData(backup = buildDeviceBackup()) {
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `matagochi-backup-${today()}.json`;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  state.lastBackupAt = today();
  saveState({ scheduleSync: false });
  showToast("データを書き出しました。");
  render();
}

async function shareBackupData() {
  const backup = buildDeviceBackup();
  const json = JSON.stringify(backup, null, 2);
  const fileName = `matagochi-backup-${today()}.json`;
  try {
    if (typeof navigator !== "undefined" && typeof navigator.share === "function" && typeof File === "function") {
      const file = new File([json], fileName, { type: "application/json" });
      if (!navigator.canShare || navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: `リピごち バックアップ（${today()}）` });
        state.lastBackupAt = today();
        saveState({ scheduleSync: false });
        showToast("バックアップを共有・保存しました。");
        render();
        return;
      }
    }
  } catch (error) {
    if (error?.name === "AbortError") return;
  }
  exportData(backup);
}

function backupReminderDue() {
  if (!state.recipes.length && !state.evaluations.length) return false;
  // 同期済みならサーバー側にもコピーがあるので、バックアップ催促は控える
  if (syncEnabled() && state.sync.lastSyncAt) return false;
  const reference = [state.lastBackupAt, state.backupRemindSnoozedAt].filter(Boolean).sort().pop();
  if (!reference) return state.recipes.length + state.evaluations.length >= 3;
  return daysBetween(reference, today()) >= 14;
}

function renderBackupReminder() {
  if (!backupReminderDue() || isViewer()) return "";
  const lastText = state.lastBackupAt
    ? `前回の書き出しは${formatDate(state.lastBackupAt)}です。`
    : "まだ一度も書き出していません。";
  const countText = `レシピ${state.recipes.length}品・記録${state.evaluations.length}回`;
  const shareBtn = typeof navigator !== "undefined" && typeof navigator.share === "function"
    ? `<button class="secondary-button" type="button" data-action="share-backup">📤 共有・ファイル保存</button>`
    : "";
  const syncBtn = typeof shareAvailable === "function" && shareAvailable() && !syncEnabled()
    ? `<button class="secondary-button" type="button" data-action="life-share-open">☁️ クラウド共有</button>`
    : `<button class="secondary-button" type="button" data-action="go-view" data-view="settings">⚙️ 設定・引き継ぎ</button>`;
  return `
    <section class="panel backup-reminder" role="region" aria-label="バックアップのおすすめ">
      <div class="section-head">
        <div>
          <h3>🛡 バックアップのおすすめ（${escapeHtml(countText)}）</h3>
          <p>データはこの端末にだけ保存されています。${escapeHtml(lastText)}</p>
        </div>
      </div>
      <div class="actions">
        <button class="primary-button" type="button" data-action="export-data">💾 いま書き出す</button>
        ${shareBtn}
        ${syncBtn}
        <button class="secondary-button" type="button" data-action="snooze-backup">2週間後に再通知</button>
      </div>
    </section>
  `;
}

function handleImportFile(event) {
  const file = event.target.files?.[0];
  event.target.value = "";
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(String(reader.result));
      if (!Array.isArray(parsed.recipes) || !Array.isArray(parsed.evaluations)) {
        throw new Error("invalid");
      }
      if (!window.confirm("読み込むと、今のデータはバックアップの内容で置き換わります。よろしいですか？")) return;
      state = normalizeState(parsed);
      saveState();
      showToast("データを読み込みました。");
      render();
    } catch {
      showToast("読み込めませんでした。書き出したJSONファイルを選んでください。");
    }
  };
  reader.readAsText(file);
}

function handlePhotoFile(event) {
  const file = event.target.files?.[0];
  event.target.value = "";
  if (!file) return;
  if (!file.type.startsWith("image/")) {
    showToast("画像ファイルを選んでください。");
    return;
  }
  resizeImage(file)
    .then((dataUrl) => {
      state.repeatDraft.photo = dataUrl;
      saveState();
      showToast("写真を追加しました。");
      render();
    })
    .catch(() => showToast("写真を読み込めませんでした。"));
}

function resizeImage(file, maxSize = 960, quality = 0.7) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const image = new Image();
      image.onerror = reject;
      image.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(image.width, image.height));
        const width = Math.round(image.width * scale);
        const height = Math.round(image.height * scale);
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        canvas.getContext("2d").drawImage(image, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      image.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function recipeById(id) {
  return state.recipes.find((recipe) => recipe.id === id);
}

function getFilteredRecipes({ allMeals = false } = {}) {
  const query = state.searchText.trim().toLowerCase();
  return state.recipes.filter((recipe) => {
    if (!allMeals && !matchesMealFilter(recipe)) return false;
    if (!query) return true;
    const haystack = [
      recipe.title,
      recipe.caption,
      recipe.note,
      recipe.source,
      authorOf(recipe),
      mealLabel(recipe.mealType),
      ...recipe.ingredients.map((item) => item.name)
    ].join(" ").toLowerCase();
    return haystack.includes(query);
  });
}

function matchesMealFilter(recipe) {
  if (!state.mealFilter || state.mealFilter === "all") return true;
  if (state.mealFilter === "other") {
    return !mealTypes.find((type) => type.id === recipe.mealType)?.featured;
  }
  return recipe.mealType === state.mealFilter;
}

function parseIngredients(caption) {
  const categories = [
    ["野菜", /小松菜|ほうれん草|キャベツ|にんじん|玉ねぎ|きゅうり|しめじ|トマト|野菜/],
    ["肉", /鶏|豚|牛|ひき肉|こま/],
    ["魚", /鮭|さば|ツナ|魚/],
    ["卵・乳製品", /卵|バター|牛乳|チーズ/],
    ["大豆・加工品", /豆腐|厚揚げ|納豆/],
    ["主食", /ごはん|うどん|麺|パン|米/],
    ["缶詰", /缶/],
    ["調味料", /しょうゆ|塩|だし|めんつゆ|カレー粉|たれ|油|砂糖|みそ/]
  ];
  const categoryOf = (name) => categories.find(([, pattern]) => pattern.test(name))?.[0] || "その他";
  // 1行1材料の説明文（「鶏むね肉 500g」「塩 ひとつまみ」）は行ごとに読む。「作り方」以降は材料ではない。
  const AMOUNT = /(?:大さじ|小さじ|カップ)\s*[\d０-９./／½]+(?:\s*[〜~]\s*[\d./]+)?|[\d０-９./／]+\s*(?:kg|g|ml|mL|cc|L|個|本|袋|枚|丁|缶|玉|膳|切れ|片|かけ|合|束|房|株|パック|杯|尾|匹|cm)(?:\s*[（(][^）)]*[）)])?|少々|適量|ひとつまみ|一つまみ|お好みで|お好み|半玉|半分|1\/2個/;
  const lines = String(caption || "").split(/\n/).map((l) => l.trim());
  const stop = lines.findIndex((l) => /^[【\[■●◆<＜]?\s*(?:作り方|手順|つくり方)/.test(l));
  const byLine = (stop >= 0 ? lines.slice(0, stop) : lines).map((line) => {
    const clean = line.replace(/^[・\-－*●○◎■□◆◇☆★✓✔︎]+\s*/, "").replace(/^[A-ZＡ-Ｚa-z]\s*[.．:：]\s*/, "").trim();
    if (!clean || /kcal|カロリー|糖質|たんぱく質|タンパク質|脂質|炭水化物|PFC|1人前あたり|1人分あたり/i.test(clean) || /^[【\[]?\s*(?:材料|用意するもの)/.test(clean) || /人分|人前/.test(clean) && !AMOUNT.test(clean.replace(/\d+\s*(?:人分|人前)/, ""))) return null;
    const m = clean.match(new RegExp(`^(.+?)[\\s　:：…･・\\.]*(${AMOUNT.source})\\s*$`));
    if (!m) return null;
    const name = m[1].replace(/[\s　:：…]+$/, "").trim();
    return name && name.length <= 30 ? ingredient(name, m[2].trim(), categoryOf(name)) : null;
  }).filter(Boolean);
  if (byLine.length >= 2) return byLine;
  const matches = caption.match(/[^、。,.]+?(?:\s|　)?(?:\d+[個本袋枚丁缶玉膳切れgml]+|半玉|適量|大さじ\d+|小さじ\d+)/g) || [];
  const parsed = matches.map((match) => {
    const cleaned = match.trim().replace(/^と/, "");
    const amountMatch = cleaned.match(/(\d+[個本袋枚丁缶玉膳切れgml]+|半玉|適量|大さじ\d+|小さじ\d+)$/);
    const amount = amountMatch ? amountMatch[0] : "適量";
    const name = cleaned.replace(amount, "").trim().replace(/^[【\[]?(?:材料|用意するもの)[】\]]?\s*(?:[（(][^）)]*[）)])?\s*[:：]?\s*/, "").trim();
    const category = categories.find(([, pattern]) => pattern.test(name))?.[0] || "その他";
    return ingredient(name, amount, category);
  }).filter((item) => item.name);

  return parsed;
}

// numberedOnly：サーバーが手順なしと判断した説明文から、感想や宣伝を手順として拾わない。
function parseCookingSteps(caption, { numberedOnly = false } = {}) {
  const normalized = caption
    .replaceAll("\n", "。")
    .replace(/作り方[:：]/g, "。")
    .replace(/手順[:：]/g, "。");
  const numbered = normalized.match(/(?:^|。)\s*(?:\d+\.|[①②③④⑤⑥⑦⑧⑨]|\d+[）)])\s*[^。]+/g)?.map((x) => x.replace(/^。?\s*/, ""));
  if (numberedOnly && !numbered?.length) return [];
  const candidates = numbered?.length ? numbered : normalized.split(/[。.!！]/);
  const cookingWords = /切|炒|焼|煮|蒸|混ぜ|和え|のせ|かけ|包|入れ|加え|ゆで|冷や|仕上げ|レンジ|チン|盛/;
  // 番号つきの手順はそのまま採用（「焼く」のような短い手順も落とさない）。
  return candidates
    .map((step) => step.replace(/^(?:\d+\.|[①②③④⑤⑥]|\d+[）)])\s*/, "").trim())
    .filter((step) => numbered?.length ? step.length >= 2 : step.length >= 5 && cookingWords.test(step))
    .slice(0, 12);
}

function detectPlatform(url) {
  const value = url.toLowerCase();
  if (/instagram\.com\/(reel|p)\//.test(value)) {
    return { label: "Instagram", supported: true, help: "Reel URLを保存できます。キャプション取得はバックエンド連携で有効化します。" };
  }
  if (/facebook\.com\/.*(reel|watch|videos)|fb\.watch/.test(value)) {
    return { label: "Facebook", supported: true, help: "Facebook動画URLを保存できます。公開投稿以外はログイン連携が必要です。" };
  }
  if (/tiktok\.com\/@.+\/video|vm\.tiktok\.com|vt\.tiktok\.com/.test(value)) {
    return { label: "TikTok", supported: true, help: "TikTok動画URLを保存できます。説明文取得はサーバー側の取得処理で対応します。" };
  }
  if (/youtube\.com\/shorts\/|youtu\.be\//.test(value)) {
    return { id: "youtube", label: "YouTube Shorts", supported: true, help: "Shorts URLを保存できます。API設定済み環境では説明文から材料メモを作成できます。" };
  }
  if (/youtube\.com\/watch\?/.test(value)) {
    return { id: "youtube", label: "YouTube", supported: true, help: "YouTube URLを保存できます。API設定済み環境では説明文から材料メモを作成できます。" };
  }
  if (!value) {
    return { label: "ショート動画", supported: false, help: "URLを入力すると対応サービスを判定します。" };
  }
  return { label: "その他", supported: false, help: "Instagram / Facebook / TikTok / YouTube Shorts のURLを想定しています。" };
}

function prepareCaptionImport(url) {
  const platform = detectPlatform(url);
  if (!platform.supported) {
    return {
      platform,
      toast: "対応サービスのURLを入力してください。",
      message: "対応URLを入力すると動画元を自動判定します。"
    };
  }
  return {
    platform,
    toast: `${platform.label}のURLを認識しました。`,
    message: `${platform.label} のURLを認識しました。静的MVPではSNSページから直接キャプション取得は行わず、貼り付けたキャプションから材料と調理方法を抽出します。バックエンド追加後はこのボタンを実取得に差し替えできます。`
  };
}

function isYouTubePlatform(platform) {
  return platform.id === "youtube" || /^YouTube/.test(platform.label);
}

function isTikTokPlatform(platform) {
  return platform.label === "TikTok";
}

function tiktokTitle(text) {
  const line = String(text || "").split(/\n/).map((l) => l.replace(/#[^\s#]+/g, "").trim()).find(Boolean) || "";
  return line.length > 40 ? line.slice(0, 40) + "…" : line;
}
// 応答が返らないまま「読み取り中」で止まらないよう、上限時間を決めて知らせる。
async function fetchWithTimeout(url, options = {}, ms = 45_000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } catch (error) {
    throw new Error(error?.name === "AbortError" ? "読み取りに時間がかかっています。通信のよい所でもう一度お試しください。" : "サーバーに接続できませんでした。通信状態を確かめて、もう一度お試しください。");
  } finally {
    clearTimeout(timer);
  }
}
async function fetchTikTokPreview(videoUrl) {
  const endpoint = API_BASE_URL
    ? `${API_BASE_URL}/api/oembed/tiktok?url=${encodeURIComponent(videoUrl)}`
    : `https://www.tiktok.com/oembed?url=${encodeURIComponent(videoUrl)}`;
  const response = await fetchWithTimeout(endpoint, {}, 20_000);
  if (!response.ok) throw new Error("TikTokの動画情報を取得できませんでした。");
  const data = await response.json();
  return {
    title: String(data.title || "").trim(),
    thumbnailUrl: String(data.thumbnailUrl || data.thumbnail_url || "").trim(),
    author: String(data.author || data.author_name || "").trim(),
    videoUrl: String(data.videoUrl || "").trim()
  };
}

async function importRecipeFromYouTube(videoUrl, { mode = "" } = {}) {
  const response = await fetchWithTimeout(`${API_BASE_URL}/api/import/youtube`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...ticketHeaders() },
    body: JSON.stringify(mode ? { url: videoUrl, mode } : { url: videoUrl })
  }, 180_000);
  const data = await response.json().catch(() => ({}));
  if (data.tickets) setTickets(data.tickets);
  if (!response.ok && isLimitError(data.error)) {
    const error = new Error(data.error.message);
    error.code = "daily_limit";
    throw error;
  }
  if (!response.ok) {
    const code = data.error?.code || "";
    const error = new Error(importReason(code)?.text || `${data.error?.message || "YouTubeの説明文を取得できませんでした。"}${code ? "" : `（HTTP ${response.status}）`}`);
    error.code = code;
    throw error;
  }
  return data;
}
// 動画の読み取りが止まった理由ごとの案内（docs/PERSONALIZE_PLAN.md §6：削除・非公開・上限・読み取りの失敗を区別する）。
// ai：AI の上限・停止中。今日は 🎬 動画から読む を出さない（押しても同じ理由で止まる）。どの場合も、料理名と URL だけで保存でき、材料・作り方は手で入れられる。
const IMPORT_REASONS = {
  video_not_found: { text: "動画が見つかりません（削除されたか、URLが違います）。URLを確かめてください。" },
  non_public_video: { text: "非公開・限定公開の動画は読み取れません。料理名を入れれば、URLだけで保存できます。" },
  invalid_url: { text: "YouTubeの動画のURLではないようです。URLを確かめてください。" },
  unsupported_url: { text: "この形のURLは読み取れません。動画のページのURLを貼ってください。" },
  youtube_timeout: { text: "YouTubeからの取得に時間がかかっています。少し待ってから、もう一度お試しください。" },
  youtube_api_error: { text: "YouTubeの動画の情報を取得できませんでした。少し待ってから、もう一度お試しください。" },
  // short：献立から「動画で作り方をそろえる」など、画面を開かずに知らせる時の短い文。
  analysis_budget_exceeded: { ai: true, short: "今日はAIで読み取れる上限に達しました。明日また読めます（レシピを開いて手でも入れられます）。", text: "今日はAIで読み取れる上限に達しました。説明欄から読める分だけ入れました。URLと料理名はこのまま保存でき、材料・作り方は手でも入れられます（明日また🎬で読めます）。" },
  analysis_busy: { ai: true, short: "AIの読み取りが混み合っています。少し待ってから、もう一度お試しください。", text: "AIの読み取りが混み合っています。説明欄から読める分だけ入れました。このまま保存して、あとでもう一度読むこともできます。" },
  analysis_disabled: { ai: true, short: "AIの読み取りはいまお休み中です。レシピを開いて手で入れられます。", text: "AIの読み取りはいまお休み中です。説明欄から読める分だけ入れました。URLと料理名はこのまま保存でき、材料・作り方は手でも入れられます。" },
  analysis_cooldown: { text: "少し前に読み取りに失敗しました。1分ほど待ってから、もう一度お試しください。" },
  analysis_pending: { text: "いま同じ動画を読み取っています。少し待ってから、もう一度お試しください。" },
  incomplete_recipe: { text: "説明欄から材料と作り方を読み取れませんでした。" },
  empty_description: { text: "説明欄が空でした。" },
  analysis_uncertain: { text: "説明欄にレシピが見つかりませんでした。" },
  video_analysis_failed: { text: "AIで読み取れませんでした。" },
};
const importReason = (code) => (Object.prototype.hasOwnProperty.call(IMPORT_REASONS, code) ? IMPORT_REASONS[code] : null);

// 「材料（2人分）」「2人前」「二人分」「材料（2人）」などを本文・タイトルから読み取る。読めなければ未確認のまま。
// サーバーの api/src/servings.js と同じルール。「1人分あたり◯kcal」など栄養の表示は読まない。材料の見出しの近くを優先。
const SERVINGS_KANJI = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 };
const SERVINGS_NUM = "(\\d{1,2}|[一二三四五六七八九十])";
const SERVINGS_PATTERNS = [
  new RegExp(`${SERVINGS_NUM}\\s*(?:[〜~\\-－−–ー]\\s*${SERVINGS_NUM}\\s*)?(?:人|名)\\s*(?:分|前|份|用)`, "g"),
  new RegExp(`材料\\s*[（(【\\[]\\s*${SERVINGS_NUM}\\s*(?:[〜~\\-－−–ー]\\s*${SERVINGS_NUM}\\s*)?(?:人|名)\\s*[）)】\\]]`, "g"),
  /(ひとり|ふたり)\s*(?:分|前)/g,
  /serves?\s*(\d{1,2})|(\d{1,2})\s*servings?/gi,
];
function detectSourceServings(text) {
  const t = String(text || "").normalize("NFKC");
  const found = [];
  for (const re of SERVINGS_PATTERNS) {
    re.lastIndex = 0;
    for (const m of t.matchAll(re)) {
      const raw = m[1] || m[2];
      const n = raw === "ひとり" ? 1 : raw === "ふたり" ? 2 : /^\d+$/.test(raw) ? Number(raw) : SERVINGS_KANJI[raw];
      if (!n || n < 1 || n > 20) continue;
      const before = t.slice(Math.max(0, m.index - 24), m.index);
      const after = t.slice(m.index + m[0].length, m.index + m[0].length + 16);
      if (/^\s*[)）】\]]?\s*(?:あたり|当たり|[:：]?\s*\d+(?:\.\d+)?\s*(?:kcal|キロカロリー|g\b))/i.test(after) || /(?:カロリー|kcal|栄養|糖質|塩分|たんぱく質|タンパク質|脂質)[^\n]{0,8}$/i.test(before)) continue;
      found.push({ n, index: m.index, near: /材料|用意するもの|ingredients/i.test(before) });
    }
  }
  found.sort((a, b) => Number(b.near) - Number(a.near) || a.index - b.index);
  return found[0]?.n ?? null;
}
function detectDraftServings() {
  if (state.draft.sourceServings != null) return;
  const n = detectSourceServings(`${state.draft.caption || ""} ${state.draft.title || ""}`);
  if (n) { state.draft.sourceServings = n; state.draft.servingsDetected = true; }
}

// AIが判定した献立の条件。時間・手間・器具は確定。含む食材は、食べられないものがある家庭だけ確認してもらう。
function aiPlanning(ai, recipe) {
  if (!ai || !(ai.minutes || ai.equipment?.length)) return undefined;
  const base = Lifestyle.suggestPlanning(recipe);
  const restricted = dailyProfile().restrictions.length > 0;
  return { ...base, minutes: ai.minutes || base.minutes, easy: typeof ai.easy === "boolean" ? ai.easy : base.easy,
    equipment: ai.equipment?.length ? ai.equipment : base.equipment, noEquipment: false,
    tasks: ai.tasks || base.tasks, tastes: ai.tastes || base.tastes,
    aiJudged: true, conditionsConfirmed: true, ingredientsVerified: !restricted };
}
// 新しく取り込むレシピ：説明文に作り方がなかった時だけ、ボタンで動画を読む（1日の上限の1回）。
let draftVideoBusy = false;
function canReadDraftVideo() {
  return !state.editingRecipeId && !!API_BASE_URL && !!youtubeVideoId(state.draft.videoUrl) && !isCaptionImporting && !!state.draft.title && !state.extractedSteps?.length;
}
async function readDraftFromVideo() {
  if (draftVideoBusy || !canReadDraftVideo()) return;
  captureDraft();
  const url = state.draft.videoUrl;
  draftVideoBusy = isCaptionImporting = true;
  state.fetchStatus = "動画の音声と画面から作り方を読んでいます（長い動画は2分ほどかかります）。";
  render();
  try {
    const result = await importRecipeFromYouTube(url, { mode: "video" });
    if (state.draft.videoUrl !== url) return;
    const info = state.draft.readInfo;
    applyImportedRecipe(result);
    // サーバーは、動画の読み取りが AI の上限などで止まっても、説明欄の結果を 200 で返す（analysis.ok:false）。その時も理由を出す。
    const reason = !result.analyzedFrom?.startsWith("video") && result.analysis?.ok === false ? importReason(result.analysis.code) : null;
    state.draft.readInfo = { desc: info?.desc || "none", video: result.analyzedFrom?.startsWith("video") && state.extractedSteps.length ? "done" : "fail", ...(reason?.ai || info?.aiLimited ? { aiLimited: true } : {}) };
    state.fetchStatus = reason?.ai
      ? reason.text
      : result.analyzedFrom?.startsWith("video")
      ? `${result.analyzedFrom === "video-clip" ? "動画の最初の10分から" : "動画の音声と画面から"}読み取りました。材料と作り方を確かめてください。`
      : "動画からも作り方を読み取れませんでした（今日の回数は戻しました）。動画を見ながら入力してください。";
    saveState();
  } catch (error) {
    if (isLimitError(error)) showLimitReached();
    else {
      // 上限・停止中：今日は 🎬 を出さない（回数はサーバーが戻す）。
      if (importReason(error.code)?.ai && state.draft.readInfo) state.draft.readInfo.aiLimited = true;
      state.fetchStatus = error.message || "読み取れませんでした。";
      showToast(error.message || "読み取れませんでした。");
    }
  } finally {
    draftVideoBusy = isCaptionImporting = false;
    render();
  }
}
function applyImportedRecipe(result) {
  const platform = detectPlatform(state.draft.videoUrl);
  state.draft = {
    ...state.draft,
    planning: undefined,
    requiresImageReview: false,
    imageReviewed: false,
    imageWarnings: [],
    sourceServings: result.sourceServings ?? detectSourceServings(`${result.caption || ""} ${result.title || ""}`),
    servingsManual: false,
    servingsDetected: result.sourceServings == null && !!detectSourceServings(`${result.caption || ""} ${result.title || ""}`),
    catalog: result.catalog || null,
    title: result.title || state.draft.title || state.draft.shareTitle || "",
    videoUrl: result.videoUrl || state.draft.videoUrl,
    source: result.source || platform.label,
    author: state.draft.author || String(result.channelTitle || result.author || "").trim().slice(0, 60),
    channelId: result.channelId || state.draft.channelId || "",
    // 埋め込み再生を許可していない動画：アプリの中では再生せず、YouTube で開く。
    embeddable: result.embeddable === false ? false : undefined,
    stepTimes: Array.isArray(result.stepTimes) ? result.stepTimes : [],
    stepTimesFrom: result.stepTimesFrom || undefined,
    caption: result.caption || state.draft.caption,
    note: state.draft.note || result.note || ""
  };
  state.draft.planning = aiPlanning(result.planning, { ingredients: result.ingredients || [], steps: result.steps || [] });
  // AI分析が失敗しても説明文は届く。材料はアプリ側で説明文から読み取る。
  const imported = normalizeImportedIngredients(result.ingredients);
  state.originalIngredients = imported.length ? imported : parseIngredients(state.draft.caption || "");
  state.extractedIngredients = clone(state.originalIngredients);
  state.extractedSteps = Array.isArray(result.steps) && result.steps.length
    ? result.steps.map((step) => String(step || "").trim()).filter(Boolean)
    : parseCookingSteps(state.draft.caption, { numberedOnly: true });
}

function normalizeImportedIngredients(items) {
  if (!Array.isArray(items) || !items.length) return parseIngredients(state.draft.caption);
  return items
    .map((item) => ingredient(item.name || "", item.amount || "適量", item.category || "その他", String(item.group || "").slice(0, 12)))
    .filter((item) => item.name);
}

function displayIngredientAmount(item, sourceServings) {
  return scaleAmountForServings(item.amount, getServingCount(), sourceServings, item.name);
}

function buildAmountOptions(amount) {
  const current = String(amount || "適量").trim() || "適量";
  const parsed = parseAmountParts(current);
  if (!parsed) {
    return uniqueValues([current, "少々", "適量", "1個", "2個", "3個"]);
  }
  const values = [];
  for (let i = -3; i <= 5; i += 1) {
    const nextValue = parsed.value + parsed.step * i;
    if (nextValue > 0) values.push(formatAmountFromParts(parsed, nextValue));
  }
  values.push(current);
  return uniqueValues(values);
}

function adjustAmount(amount, delta) {
  const current = String(amount || "適量").trim() || "適量";
  const parsed = parseAmountParts(current);
  if (!parsed) return delta > 0 ? "1個" : current;
  return formatAmountFromParts(parsed, Math.max(parsed.step, parsed.value + parsed.step * delta));
}

function parseAmountParts(amount) {
  if (typeof Lifestyle !== "undefined" && typeof Lifestyle.parseAmountParts === "function") {
    return Lifestyle.parseAmountParts(amount);
  }
  const value = String(amount || "").trim();
  const halfMatch = value.match(/^半(.+)$/);
  if (halfMatch) {
    return { prefix: "", value: 0.5, unit: halfMatch[1], step: 0.5 };
  }
  const match = value.match(/^(大さじ|小さじ)?(\d+(?:\.\d+)?)(.*)$/);
  if (!match) return null;
  const prefix = match[1] || "";
  const number = Number(match[2]);
  const unit = match[3] || "";
  if (!Number.isFinite(number)) return null;
  return { prefix, value: number, unit, step: amountStep(prefix, unit, number) };
}

function amountStep(prefix, unit, value) {
  if (/大さじ|小さじ/.test(prefix) || /杯|合/.test(unit)) return 0.5;
  if (/g|ml|ｍｌ|グラム/.test(unit)) {
    if (value >= 100) return 25;
    if (value >= 20) return 10;
    return 5;
  }
  if (/玉|丁|袋|缶|束|本|枚|個|切れ|膳/.test(unit)) return 1;
  return 0.5;
}

function formatAmountFromParts(parts, value) {
  return `${parts.prefix}${formatScaledNumber(value)}${parts.unit}`;
}

function uniqueValues(values) {
  return [...new Set(values.filter(Boolean))];
}

// 元のレシピの人数。分からない時は、主役の材料の量からの目安（Lifestyle.estimateServings。2026-11-20）。{ n, estimated }
function recipeServingsBase(recipe) {
  const n = normalizeSourceServings(recipe?.sourceServings);
  if (n !== null) return { n, estimated: false };
  const e = recipe && typeof Lifestyle?.estimateServings === "function" ? Lifestyle.estimateServings(recipe) : null;
  return { n: e, estimated: !!e };
}
// 材料1つの分量を、家族の人数に（元の人数が分からない時は目安で）。
const scaleIngredient = (recipe, item, servings) => scaleAmountForServings(item.amount, servings, recipeServingsBase(recipe).n, item.name, portionOf(recipe));
// かけ算した分量を、台所で量りやすい数にそろえる（2026-11-20 のユーザーの判断）。
//   g・ml：10 きざみ（100 未満は 5、20 未満は 1、10 未満は少量の精度を維持）／大さじ・小さじ・個・本・枚・切れなど：1/2 きざみ（1 より小さい時は 1/8・1/4・1/3・1/2・2/3・3/4 のどれか）／卵は1個きざみ（最低1個）
const METRIC_UNIT = /^(g|ｇ|グラム|ml|mL|ｍｌ|cc|ミリリットル)/i;
const PIECE_UNIT = /^(個|本|枚|切れ|玉|丁|袋|缶|束|株|房|かけ|片|尾|パック|カップ|合|杯)/;
function roundForKitchen(value, prefix, unit, name = "") {
  if (METRIC_UNIT.test(unit)) {
    if (value < 10) return Number(value.toPrecision(4));
    const step = value >= 100 ? 10 : value >= 20 ? 5 : 1;
    return Math.max(step, Math.round(value / step) * step);
  }
  if (/卵|たまご|玉子/.test(name) && /^個/.test(unit)) return Math.max(1, Math.round(value));
  if (prefix || PIECE_UNIT.test(unit)) {
    if (value >= 1) return Math.round(value * 2) / 2;
    const [n, d] = NICE_FRACTIONS.reduce((best, f) => (Math.abs(value - f[0] / f[1]) < Math.abs(value - best[0] / best[1]) ? f : best));
    return n / d;
  }
  return value;
}
// 1以上の端数は「1と1/2」のように（レシピの書き方）。
function formatKitchenNumber(value) {
  const whole = Math.floor(value + 1e-9), rest = value - whole;
  if (rest < 0.02) return String(whole);
  const hit = NICE_FRACTIONS.find(([n, d]) => Math.abs(rest - n / d) < 0.02);
  if (!hit) return formatScaledNumber(value);
  return whole ? `${whole}と${hit[0]}/${hit[1]}` : `${hit[0]}/${hit[1]}`;
}
// factor：食べる量（×0.5〜2.0）。元の人数が分からない時は、動画の分量にこの倍率だけをかける。
function scaleAmountForServings(amount, servingCount, sourceServings = 1, name = "", factor = 1) {
  const value = String(amount || "").trim();
  sourceServings = normalizeSourceServings(sourceServings);
  factor = normalizePortion(factor);
  if (sourceServings === null && factor === 1) return value || "適量";
  const count = sourceServings === null ? factor : (normalizeServingCount(servingCount) * factor) / sourceServings;
  if (!value || count === 1 || /適量|少々|お好み|ひとつまみ/.test(value)) return value || "適量";

  // 「1個（2cm角）」「1パック（6個入り）」のカッコの注記は、人数で変えずにそのまま残す。
  const note = value.match(/^(.*?)\s*([（(][^）)]*[）)])\s*$/);
  if (note && note[1]) return `${scaleAmountForServings(note[1], servingCount, sourceServings, name, factor)}${note[2]}`;
  const halfMatch = value.match(/^半(.+)$/);
  if (halfMatch) {
    return `${formatKitchenNumber(roundForKitchen(0.5 * count, "", halfMatch[1], name))}${halfMatch[1]}`;
  }
  // 「大さじ1と1/2」「1/4個」「200g」のように、数が1つだけの分量は、台所で量りやすい数にそろえる。
  const one = value.normalize("NFKC").match(/^(大さじ|小さじ)?\s*(?:(\d+)と(\d+)\/(\d+)|(\d+)\/(\d+)|(\d+(?:\.\d+)?))\s*([^\d]*)$/);
  if (one) {
    const base = one[2] ? Number(one[2]) + Number(one[3]) / Number(one[4]) : one[5] ? Number(one[5]) / Number(one[6]) : Number(one[7]);
    const prefix = one[1] || "", unit = one[8] || "";
    if (!Number.isFinite(base)) return value;
    const rounded = roundForKitchen(base * count, prefix, unit, name);
    const text = !prefix && METRIC_UNIT.test(unit) ? String(count < 1 ? Math.min(base, rounded) : Math.max(base, rounded)) : formatKitchenNumber(rounded);
    return `${prefix}${text}${unit}`;
  }
  return value.replace(/(\d+)\s*\/\s*(\d+)|\d+(?:\.\d+)?/g, (match, numerator, denominator) => {
    const base = numerator ? Number(numerator) / Number(denominator) : Number(match);
    return formatScaledNumber(base * count);
  });
}

// 1より小さい量は、レシピでよく使う分数に（0.125→1/8、0.5→1/2、0.33→1/3）。
const NICE_FRACTIONS = [[1, 8], [1, 4], [1, 3], [1, 2], [2, 3], [3, 4]];
function formatScaledNumber(value) {
  if (!Number.isFinite(value)) return "";
  if (value > 0 && value < 1) {
    const hit = NICE_FRACTIONS.find(([n, d]) => Math.abs(value - n / d) < 0.02);
    if (hit) return `${hit[0]}/${hit[1]}`;
  }
  const rounded = Math.round(value * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : String(rounded).replace(/\.?0+$/, "");
}

function getRecipeRepeatSummary(recipeId) {
  const evaluations = state.evaluations
    .filter((evaluation) => evaluation.recipeId === recipeId && !evaluation.preferencePending)
    .sort((a, b) => dateValue(b.cookedAt) - dateValue(a.cookedAt));
  if (!evaluations.length) {
    return {
      count: 0,
      averageDays: null,
      shortLabel: "未設定",
      badgeLabel: "評価まだ",
      badgeClass: "warn",
      description: "まだ周期未設定",
      nextDate: today(),
      daysUntil: 0,
      excluded: false,
      unrecorded: true
    };
  }

  const latest = evaluations[0];
  const summary = summarizeRepeatCycles(latest.familyRepeatCycles);
  if (summary.excluded) {
    return {
      ...summary,
      count: evaluations.length,
      nextDate: "",
      daysUntil: Infinity,
      unrecorded: false
    };
  }

  const nextDate = addDays(latest.cookedAt, Math.round(summary.averageDays));
  const daysUntil = daysBetween(today(), nextDate);
  return {
    ...summary,
    count: evaluations.length,
    nextDate,
    daysUntil,
    description: `${formatDate(latest.cookedAt)}に記録 / 次は${formatDate(nextDate)}頃`,
    unrecorded: false
  };
}

function summarizeRepeatCycles(cycles) {
  const values = state.family
    .map((name) => normalizeRepeatCycle(cycles?.[name]))
    .filter(Boolean);
  if (!values.length) values.push(defaultRepeatCycle);
  const validOptions = values
    .map((cycle) => repeatOptions.find((option) => option.id === cycle))
    .filter((option) => option && option.days !== null);
  const neverCount = values.filter((cycle) => cycle === "never").length;
  if (!validOptions.length) {
    return {
      averageDays: null,
      shortLabel: "リピなし",
      badgeLabel: "リピなし",
      badgeClass: "stop",
      description: "家族全員がリピなし",
      excluded: true
    };
  }

  const averageDays = validOptions.reduce((sum, option) => sum + option.days, 0) / validOptions.length;
  const nearest = nearestRepeatOption(averageDays);
  const mixed = new Set(values).size > 1;
  const shortLabel = nearest.label;
  const badgeLabel = `${nearest.label}${mixed ? "平均" : ""}`;
  return {
    averageDays,
    shortLabel,
    badgeLabel,
    badgeClass: nearest.tone === "hot" ? "hot" : "",
    description: neverCount ? `${badgeLabel} / リピなし ${neverCount}人` : badgeLabel,
    excluded: false
  };
}

function nearestRepeatOption(days) {
  return repeatOptions
    .filter((option) => option.days !== null)
    .reduce((best, option) => {
      if (!best) return option;
      return Math.abs(option.days - days) < Math.abs(best.days - days) ? option : best;
    }, null);
}

function repeatLabel(id) {
  return repeatOptions.find((option) => option.id === normalizeRepeatCycle(id))?.label || "";
}

function buildWeeklyPlan() {
  const candidates = getMealCandidates();
  const used = new Set();
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = addDays(today(), index);
    return {
      date,
      label: weekdayLabel(date),
      dateLabel: formatDate(date),
      candidate: null,
      pinned: false
    };
  });

  days.forEach((day) => {
    const overrideId = state.planOverrides?.[day.date];
    if (!overrideId || used.has(overrideId)) return;
    const candidate = candidates.find((item) => item.recipe.id === overrideId);
    if (candidate) {
      day.candidate = candidate;
      day.pinned = true;
      used.add(overrideId);
    }
  });

  days.forEach((day) => {
    if (day.candidate) return;
    const candidate = candidates.find((item) => !used.has(item.recipe.id) && item.dueDate <= day.date)
      || candidates.find((item) => !used.has(item.recipe.id));
    if (candidate) used.add(candidate.recipe.id);
    day.candidate = candidate;
  });

  return days;
}

function getMealCandidates() {
  return state.recipes
    .filter((recipe) => recipe.mealType === "dinner")
    .map((recipe) => {
      const summary = getRecipeRepeatSummary(recipe.id);
      if (summary.excluded) return null;
      const dueDate = summary.unrecorded ? today() : summary.nextDate;
      const daysUntil = summary.unrecorded ? 0 : summary.daysUntil;
      return {
        recipe,
        summary,
        dueDate,
        daysUntil,
        reason: candidateReason(summary, dueDate, daysUntil)
      };
    })
    .filter(Boolean)
    .sort((a, b) => {
      if (a.summary.unrecorded !== b.summary.unrecorded) return a.summary.unrecorded ? 1 : -1;
      return a.daysUntil - b.daysUntil || a.recipe.title.localeCompare(b.recipe.title, "ja");
    });
}

function candidateReason(summary, dueDate, daysUntil) {
  if (summary.unrecorded) return "まだ周期未設定";
  if (daysUntil < 0) return `${Math.abs(daysUntil)}日過ぎています`;
  if (daysUntil === 0) return "今日が食べ頃";
  if (daysUntil <= 7) return `あと${daysUntil}日で食べ頃`;
  return `${formatDate(dueDate)}頃に再登場`;
}

function repeatReadyCount() {
  return getMealCandidates().filter((candidate) => candidate.daysUntil <= 7).length;
}

function unrecordedCount() {
  return state.recipes.filter((recipe) => getRecipeRepeatSummary(recipe.id).unrecorded).length;
}

function excludedRepeatCount() {
  return state.recipes.filter((recipe) => getRecipeRepeatSummary(recipe.id).excluded).length;
}

function countIngredientNames() {
  return new Set(state.recipes.flatMap((recipe) => recipe.ingredients.map((item) => item.name))).size;
}

function mealLabel(id) {
  return mealTypes.find((type) => type.id === id)?.label || "未分類";
}

function dateValue(date) {
  return new Date(`${date}T00:00:00`).getTime();
}

function addDays(date, days) {
  const next = new Date(dateValue(date));
  next.setDate(next.getDate() + days);
  const year = next.getFullYear();
  const month = String(next.getMonth() + 1).padStart(2, "0");
  const day = String(next.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function daysBetween(from, to) {
  return Math.round((dateValue(to) - dateValue(from)) / 86400000);
}

function weekdayLabel(date) {
  const labels = ["日", "月", "火", "水", "木", "金", "土"];
  return labels[new Date(dateValue(date)).getDay()];
}

function today() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatDate(date) {
  const [, month, day] = date.split("-");
  return `${Number(month)}月${Number(day)}日`;
}

function renderEmpty(message) {
  return `<div class="empty-state">${typeof yohaku === "function" ? yohaku("bowl") : ""}<p>${message}</p></div>`;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function escapeAttr(value) {
  return escapeHtml(value).replaceAll('"', "&quot;");
}

function showToast(message) {
  clearTimeout(toastTimer);
  document.querySelector(".toast")?.remove();
  const toast = document.createElement("div");
  toast.className = "toast";
  toast.textContent = message;
  document.body.append(toast);
  toastTimer = setTimeout(() => toast.remove(), 2200);
}

document.querySelectorAll(".tab").forEach((tab) => {
  tab.addEventListener("click", () => setView(tab.dataset.view));
});

document.querySelector("#profile-button")?.addEventListener("click", () => setView("settings"));

document.addEventListener("visibilitychange", () => {
  // アプリに戻ってきたら、他の端末の変更を取り込む
  if (document.visibilityState === "visible" && state) {
    if (authToken() && !account) loadAuth();
    else if (account) { ensureAccountSync().catch(e => { syncRuntimeStatus = syncErrorText(e); updateSyncSaveLabel(); }); if (typeof refreshPlusTrial === "function") refreshPlusTrial({ ifStale: true }); }
    else if (syncEnabled()) syncNow({ silent: true });
  }
});

(async function init() {
  registerServiceWorker();
  state = await loadStateAsync();
  state.view = "today";
  readInviteFromLocation();
  if (authTransferPage()) state.view = "settings";
  const skillParams = new URLSearchParams(location.search);
  if (skillParams.get("skill") === "1") {
    history.replaceState(null, "", location.pathname);
    startSkillQuiz(skillParams.get("from") === "lp");
  }
  const linkedVideo = new URLSearchParams(location.search).get("recipe");
  if (/^[\w-]{11}$/.test(linkedVideo || "")) {
    try {
      const response = await fetchWithTimeout(`${API_BASE_URL}/api/recipes/youtube-${encodeURIComponent(linkedVideo)}`, {}, 15000);
      if (!response.ok) throw new Error("not_found");
      const item = await response.json();
      linkedRecipe = discoverRecipe({ ...item, videoId: linkedVideo, videoUrl: `https://www.youtube.com/watch?v=${linkedVideo}`, revision: item.catalog?.revision }, "catalog");
      recipeDetailId = linkedRecipe.id;
      state.view = "recipe";
    } catch { setTimeout(() => showToast("レシピを開けませんでした。少し待ってからもう一度お試しください。"), 500); }
  }
  const hasSharedUrl = applySharedUrlFromLocation();
  if (!hasSharedUrl && new URLSearchParams(location.search).get("quiz") === "1") {
    const draft = profileDraft();
    draft.tasteReturnStep = draft.step === 4 ? 5 : draft.step;
    draft.step = 4;
    profileEditing = state.onboarded;
    const query = new URLSearchParams(location.search);
    query.delete("quiz");
    history.replaceState(null, "", location.pathname + (query.size ? "?" + query : ""));
    saveState({scheduleSync:false});
  }
  if (!hasSharedUrl && new URLSearchParams(location.search).get("start") === "quick") {
    profileEditing=true;
    profileDraft().quickSetupIndex=0;
    profileDraft().period=3;
    history.replaceState(null,"",location.pathname);
    saveState({scheduleSync:false});
  }
  // 通知から開いた時：?view=plan など
  const viewParam = new URLSearchParams(location.search).get("view");
  if (!linkedRecipe && !hasSharedUrl && state.onboarded && ["today", "plan", "shopping"].includes(viewParam)) {
    state.view = viewParam;
    history.replaceState(null, "", location.pathname);
  }
  if (!hasSharedUrl && new URLSearchParams(location.search).get("start") === "preview") {
    state.onboarded=true;state.planLength=3;state.view="plan";
    saveState({scheduleSync:false});
  }
  requestPersistentStorage();
  render();
  checkPlaylistAvailability();
  if (hasSharedUrl) {
    showToast("共有されたURLを受け取りました。");
    setTimeout(() => document.querySelector('[data-action="fetch-caption"]:not([disabled])')?.click(), 300);
  }
  if (!authToken() && syncEnabled()) syncNow({ silent: true });
  startSyncPolling();
  refreshTickets();
  loadAuth();
  loadDiscover();
  // 新しい版に自動で読み込み直した直後に、1回だけ知らせる（スマホでも新しくなったと分かるように。2026-11-01）。
  try {
    if ((sessionStorage.getItem("ripigochi-reloaded-for") === APP_VERSION || sessionStorage.getItem("ripigochi-manual-update") === APP_VERSION) && sessionStorage.getItem("ripigochi-updated-shown") !== APP_VERSION) {
      sessionStorage.setItem("ripigochi-updated-shown", APP_VERSION);
      setTimeout(() => showToast(`✨ 最新版になりました（版 ${APP_VERSION}）`), 800);
    }
  } catch {}
  // 端末に保存した新着・定番の写しを、運営が直した最新の版に（6時間に1回。APP_MAP §52-9）。
  setTimeout(() => refreshSavedRecipes(), 3000);
})();
// Like a browser toolbar: bars slide away while scrolling down, come back on scroll up.
(() => {
  let lastY = window.scrollY, ticking = false;
  window.addEventListener("scroll", () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      const y = window.scrollY, dy = y - lastY;
      const atBottom = y + innerHeight >= document.documentElement.scrollHeight - 4;
      if (y < 48 || dy < -6 || atBottom) document.body.classList.remove("bars-hidden");
      else if (dy > 6) document.body.classList.add("bars-hidden");
      if (Math.abs(dy) > 6 || y < 48) lastY = y;
      ticking = false;
    });
  }, { passive: true });
})();
