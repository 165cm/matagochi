/* おすすめの料理：🔥今週の人気（YouTube・28日で入れ替わり）と、👨‍👩‍👧みんなの定番（アプリ内の集計）。
   好みの順（オンボーディングで選んだ料理・好きな料理に似ている順）に並べる。 */
const DISCOVER_KEY = "ripigochi-discover";
let discover = (() => { try { return JSON.parse(localStorage.getItem(DISCOVER_KEY) || "null") || { trends: [], popular: [], savedAt: "" }; } catch { return { trends: [], popular: [], savedAt: "" }; } })();
let discoverLoading = false;
const liveItem = (x) => !x.expiresAt || Date.parse(x.expiresAt) > Date.now();
// 保存できる量（約5MB）を超えた時は、新着を先頭から減らして保存し直す（画面では全部使える。次に開いた時は届くまで少なめ。§66）。
function saveDiscover() {
  try { localStorage.setItem(DISCOVER_KEY, JSON.stringify(discover)); return; } catch {}
  for (const n of [300, 120]) {
    try { localStorage.setItem(DISCOVER_KEY, JSON.stringify({ ...discover, trends: (discover.trends || []).slice(0, n) })); return; } catch {}
  }
}
// 期限（取得から28日）を過ぎた人気レシピは、端末からも消す。
function pruneDiscover() {
  const before = discover.trends.length;
  discover.trends = (discover.trends || []).filter(liveItem);
  if (discover.trends.length !== before) saveDiscover();
}
function tasteSegment() {
  let code = "any";
  try { const r = DinnerPersona.result(dailyProfile().dinnerPriorities || {}); if (/^[LR]{3}$/.test(r?.code || "")) code = r.code; } catch {}
  return `${code}-${Math.max(0, Math.min(5, Number(state.skillProfile?.level) || 0))}`;
}
let discoverTriedAt = 0;
// 新着として受け取る数の上限。2026-11-08 から、届いた新着を全部使う（以前は日ごとのくじの順で先頭120品だけ。
// 速くした #235 のあとに測って、400品でも保存量・速さとも問題なし。APP_MAP §66）。
// 上限は、料理が増えすぎた時の保険。超えた時だけ、自分の条件（食べられないもの・時間・器具）に合う料理を先に残す。
const DISCOVER_TREND_MAX = 600;
function keepTrends(items, max = DISCOVER_TREND_MAX) {
  const live = (items || []).filter(liveItem);
  if (live.length <= max) return live;
  let fits = () => true;
  try {
    const p = dailyProfile(), day = today();
    // 1品の形がおかしくても、ほかの料理の選び直しを止めない（その料理は残す側に）。
    fits = (x) => { try { return Lifestyle.fit(discoverRecipe(x, "trend"), p, day).ok; } catch { return true; } };
  } catch {}
  // 並びはサーバーの順（日ごとのくじ）のまま、合う料理を前へ（sort は安定）。
  const marked = live.map((x) => ({ x, ok: fits(x) }));
  marked.sort((a, b) => Number(b.ok) - Number(a.ok));
  return marked.slice(0, max).map((m) => m.x);
}
async function loadDiscover({ force = false } = {}) {
  if (!API_BASE_URL || discoverLoading) return;
  pruneDiscover();
  // 新しい版のアプリになった最初の1回は、待たずに取り直す（公開した直しや書き直しがすぐ届くように。2026-10-04）。
  // （15分を待たないだけ。取れなかった時の1分あける決まりはそのまま。）
  const newVersion = typeof APP_VERSION === "string" && discover.appVersion !== APP_VERSION;
  // 取り直しは15分ごと（読み出すだけで AI は使わない。管理の画面で直した書き直し・時刻が早く届くように。2026-10-04 に1時間から短くした）。
  // まだ1品もない時は覚えずに、次に開いた時また取りに行く。
  if (!force && !newVersion && discover.savedAt && discover.trends.length && Date.now() - Date.parse(discover.savedAt) < 15 * 60_000) return;
  // 取れなかった時（0品・通信エラー）は、1分あける。描き直すたびに取りに行って、画面が作り直され続けないように。
  if (!force && Date.now() - discoverTriedAt < 60_000) return;
  discoverTriedAt = Date.now();
  discoverLoading = true;
  // 描き直すかは、一覧の中身（書き直し・時刻も含む）で決める。取った時刻（savedAt）は毎回変わるので比べない（入力中の欄を消さない。review fix #141）。
  const before = JSON.stringify([discover.trends, discover.popular, discover.guides]);
  try {
    const [t, p] = await Promise.all([
      fetchWithTimeout(`${API_BASE_URL}/api/trends`, {}, 15_000).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetchWithTimeout(`${API_BASE_URL}/api/popular?segment=${encodeURIComponent(tasteSegment())}`, {}, 15_000).then((r) => (r.ok ? r.json() : null)).catch(() => null),
    ]);
    if (t?.items) discover.trends = keepTrends(t.items);
    if (p?.items) discover.popular = p.items.slice(0, 20);
    // 書き直した手順は、受け取った全部の料理の分を覚える（献立に入れた料理が、上限から外れていても使えるように。2026-10-04）。
    if (t?.items || p?.items) discover.guides = { trends: t?.items ? guidesOf(t.items) : discover.guides?.trends || {}, popular: p?.items ? guidesOf(p.items) : discover.guides?.popular || {} };
    if (t || p) { discover.savedAt = discover.trends.length ? new Date().toISOString() : ""; if (newVersion) discover.appVersion = APP_VERSION; saveDiscover(); }
  } finally { discoverLoading = false; }
  // 中身が変わった時だけ描き直す（入力中の欄を消さない）。
  if (before === JSON.stringify([discover.trends, discover.popular, discover.guides])) return;
  if (["collection", "plan"].includes(state.view) || FUNNEL[state.onboardingDraft?.quickSetupIndex] === "picks") render();
}
// サーバーの読み取り結果を、アプリのレシピの形に。読み取り専用の「おすすめ」として扱う（保存すると自分のレシピになる）。
function discoverRecipe(item, kind) {
  const ingredients = normalizeImportedIngredients(item.ingredients || []);
  const steps = (item.steps || []).map((s) => String(s || "").trim()).filter(Boolean);
  const recipe = { id: `${kind}-${item.videoId}`, title: item.title, ...(item.revision ? { sourceRevision: item.revision } : {}), ingredients, steps, stepTimes: stepTimesFor(steps, item.stepTimes), ...(item.stepTimesFrom ? { stepTimesFrom: item.stepTimesFrom } : {}), ...(recipeGuide({ steps, guide: item.guide, guideOf: item.guideOf }) ? { guide: item.guide, guideOf: item.guideOf } : {}), videoUrl: item.videoUrl, thumbnailUrl: item.thumbnailUrl, author: item.channelTitle || "", channelId: item.channelId || "", ...(/^https:\/\/yt\d\.(ggpht|googleusercontent)\.com\//.test(item.channelThumb || "") ? { channelThumb: item.channelThumb } : {}), ...(typeof item.catch === "string" && item.catch ? { catch: item.catch.slice(0, 40) } : {}), sourceServings: item.sourceServings ?? null, ...(item.embeddable === false ? { embeddable: false } : {}), mealType: "dinner", tags: item.tags || [], ...(typeof item.dish?.name === "string" && item.dish.name ? { dish: item.dish.name.slice(0, 20) } : {}), curated: true, discover: { kind, week: item.week || "", expiresAt: item.expiresAt || "" } };
  recipe.planning = aiPlanning(item.planning, { ingredients, steps }) || Lifestyle.suggestPlanning({ ingredients, steps });
  return recipe;
}
const discoverCache = { key: "", list: [] };
// おすすめの全体：今週の人気 → みんなの定番 → 最初から入っている定番。保存済み・非表示・同じ動画は除く。
function discoverRecipes() {
  pruneDiscover();
  const key = `${discover.savedAt}|${discover.trends.length}|${discover.popular.length}|${state.settingsUpdatedAt || ""}`;
  if (discoverCache.key !== key) {
    const seen = new Set();
    const out = [];
    for (const [items, kind] of [[discover.trends, "trend"], [discover.popular || [], "pop"]]) for (const item of items) {
      if (!item?.videoId || seen.has(item.videoId)) continue;
      seen.add(item.videoId);
      out.push(discoverRecipe(item, kind));
    }
    discoverCache.key = key; discoverCache.list = out;
  }
  const savedVideos = new Set(state.recipes.map((r) => youtubeVideoId(r.videoUrl)).filter(Boolean));
  const saved = new Set(state.recipes.map((r) => r.starterId).filter(Boolean));
  const hidden = starterHidden();
  return discoverCache.list.filter((r) => !saved.has(r.id) && !hidden.has(r.id) && !savedVideos.has(youtubeVideoId(r.videoUrl)));
}
// 一覧に出すかは「避けたい食材を含むか」だけで決める（時間・器具などは、献立に入れる時に確かめる）。
const discoverSafe = (r, profile = dailyProfile()) => Lifestyle.fit(r, profile, today()).reason !== "避けたい食材を含みます";
const findDiscover = (id) => discoverCache.list.find((r) => r.id === id) || null;
// 好みの近さ：選んだ料理・好きな料理と、主食・メインの素材・味の方向が近いほど上に。
function tasteSeeds() {
  const loved = state.recipes.filter((r) => Object.values({ ...likedCycles(r), ...recipeRatings(r) }).some((c) => c === "weekly" || c === "tomorrow"));
  return [...(state.tasteSeeds || []), ...loved.slice(0, 20).map((r) => Lifestyle.traits(r))];
}
function tasteScore(recipe, seeds = tasteSeeds()) {
  const t = Lifestyle.traits(recipe);
  let score = 0;
  for (const s of seeds) score += (s.staple === t.staple ? 1 : 0) + (s.protein === t.protein ? 2 : 0) + (s.cuisine === t.cuisine ? 1 : 0);
  return score;
}
function rankByTaste(list) {
  const seeds = tasteSeeds();
  const kindBonus = { trend: 2, pop: 3 };
  return list.map((r, i) => ({ r, s: tasteScore(r, seeds) + (kindBonus[r.discover?.kind] || 0), i })).sort((a, b) => b.s - a.s || a.i - b.i).map((x) => x.r);
}
function discoverLabel(recipe) {
  return recipe.discover?.kind === "trend" ? "🆕 新着" : recipe.discover?.kind === "pop" ? "👨‍👩‍👧 みんなの定番" : "定番";
}
// みんなの定番づくり：献立に入れた・作ったYouTubeレシピを、名前を伏せて送る（設定で止められる）。
const shareStatsOn = () => { try { return localStorage.getItem("ripigochi-share-stats") !== "off"; } catch { return true; } };
// 任意参加。好みのタイプ・端末番号・名前は送らない。
function shareRepeatOn() {
  try { return localStorage.getItem("ripigochi-share-repeat") === "on"; } catch { return false; }
}
function shareRepeat(recipe, cycle) {
  if (!API_BASE_URL || !shareRepeatOn() || !shareStatsOn() || !usageOn() || isViewer()) return;
  const videoId = youtubeVideoId(recipe?.videoUrl);
  if (!videoId) return;
  const kind = ["tomorrow", "weekly", "twice_month", "monthly"].includes(cycle) ? "repeatSoon" : "repeatLater";
  globalThis.fetch?.(`${API_BASE_URL}/api/popular/event`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ videoId, kind }) })?.catch(() => {});
}
function sharePopular(recipe, kind) {
  const videoId = youtubeVideoId(recipe?.videoUrl);
  if (!API_BASE_URL || !videoId || !shareStatsOn() || isViewer()) return;
  globalThis.fetch?.(`${API_BASE_URL}/api/popular/event`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ videoId, segment: tasteSegment(), kind }) })?.catch(() => {});
}
// 採用率のために、新着・みんなの定番の料理を献立の候補に出したことを知らせる（PR 4b）。同じ料理は1日1回だけ。名前は送らない。
function shareShown(plan) {
  if (!API_BASE_URL || !shareStatsOn() || isViewer()) return;
  const day = today();
  let sent = {};
  try { sent = JSON.parse(localStorage.getItem("ripigochi-shown") || "{}"); } catch {}
  if (sent.day !== day) sent = { day, ids: [] };
  const fresh = plan.map((d) => !d.slot && d.candidate?.recipe?.discover ? youtubeVideoId(d.candidate.recipe.videoUrl) : "").filter((id) => id && !sent.ids.includes(id));
  if (!fresh.length) return;
  for (const id of [...new Set(fresh)]) {
    sent.ids.push(id);
    globalThis.fetch?.(`${API_BASE_URL}/api/popular/event`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ videoId: id, segment: tasteSegment(), kind: "shown" }) })?.catch(() => {});
  }
  try { localStorage.setItem("ripigochi-shown", JSON.stringify(sent)); } catch {}
}
// オンボーディング：気になる料理を選ぶ（今週の人気が中心。足りなければ写真のある定番で埋める）。
function funnelPickCandidates() {
  const profile = Lifestyle.profile(profileDraft());
  // 絵のある料理を先に（絵がまだの料理は、主食ごとのイメージ写真で出る）。
  const curated = [...Lifestyle.starters].sort((a, b) => !!STARTER_PHOTOS[b.id] - !!STARTER_PHOTOS[a.id]);
  return [...discoverRecipes().filter((r) => discoverSafe(r, profile)), ...curated.filter((r) => Lifestyle.fit(r, profile, today()).ok)].slice(0, 12);
}
// 雑誌のように選べる一覧：写真の上に小さく「新着」、投稿者のアイコンと名前をはっきり、ひとことの解説つき。
// 一言キャッチがない料理は、ひと目でわかる事実を小さなタグで（⏱15分・フライパンひとつ・甘辛）。
function dishFacts(r) {
  const eq = r.planning?.equipment || [];
  const tool = eq.includes("電子レンジ") && !eq.includes("コンロ") ? "レンジだけ" : eq.length && eq.every((e) => ["フライパン", "コンロ", "包丁", "まな板", "計量スプーン"].includes(e)) ? "フライパンひとつ" : "";
  return [r.planning?.minutes ? `⏱${r.planning.minutes}分` : "", tool, (r.planning?.tastes || [])[0] || "", r.planning?.easy ? "かんたん" : ""].filter(Boolean).slice(0, 3);
}
function creatorAvatar(r) {
  const name = shortCreatorName(r.author || "");
  if (r.channelThumb) return `<img class="pick-avatar" src="${escapeAttr(r.channelThumb)}" alt="" loading="lazy" referrerpolicy="no-referrer">`;
  const hue = [...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 17);
  return `<span class="pick-avatar is-letter" style="--h:${hue}" aria-hidden="true">${escapeHtml(name.slice(0, 1) || "🍳")}</span>`;
}
function renderFunnelPicks() {
  const picks = new Set(profileDraft().picks || []);
  const list = funnelPickCandidates();
  const tiles = list.map((r) => `<button type="button" class="pick-tile is-mag" data-action="life-funnel-dish" data-recipe="${escapeAttr(r.id)}" aria-pressed="${picks.has(r.id)}"><span class="pick-photo">${dishTile(r)}${r.discover?.kind === "trend" ? '<span class="pick-badge">新着</span>' : ""}<i class="pick-check" aria-hidden="true"></i></span><span class="pick-title">${escapeHtml(r.title)}</span>${r.author ? `<span class="pick-creator">${creatorAvatar(r)}<span>${escapeHtml(shortCreatorName(r.author))}</span></span>` : ""}${r.catch ? `<span class="pick-blurb">${escapeHtml(r.catch)}</span>` : `<span class="pick-facts">${dishFacts(r).map((x) => `<i>${escapeHtml(x)}</i>`).join("")}</span>`}</button>`).join("");
  return [`😋 気になる料理を、選んで`, `<p class="small">最初の献立に入ります</p><div class="pick-grid is-mag">${tiles || '<p class="muted small">読み込んでいます…</p>'}</div>`];
}
function finishFunnelPicks() {
  const ids = profileDraft().picks || [];
  const chosen = ids.map((id) => findDiscover(id) || Lifestyle.curated.find((r) => r.id === id)).filter(Boolean);
  state.tasteSeeds = chosen.map((r) => Lifestyle.traits(r)).slice(0, 12);
  return chosen.map((r) => saveOwnRecipe(r));
}

/* ---- 投稿者へのリスペクト：公式プレーヤーで見ながら作る・出典を主役に・チャンネル登録へ ---- */
// 覚えやすく書き直した手順（AI。APP_MAP §49）：[{ text, from:[元の手順の番号（0から）] }]。元の手順と合う時だけ使う（合わなければ元の手順を出す）。
// 元の手順の「指紋」（サーバーの api/src/rewrite.js stepsKey と同じ計算：FNV-1a 32bit の16進）。中身が変われば書き直しは使わない。
function stepsKey(steps) {
  const s = (Array.isArray(steps) ? steps : []).map((x) => String(x || "").trim()).join("\n");
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, "0");
}
// 一覧の料理から、書き直しだけを { videoId: { guide, guideOf } } に。
function guidesOf(items) {
  const out = {};
  for (const x of items || []) if (x?.videoId && Array.isArray(x.guide) && typeof x.guideOf === "string") out[x.videoId] = { guide: x.guide, guideOf: x.guideOf };
  return out;
}
function guideFor(recipe, g, of) {
  const n = (recipe?.steps || []).length;
  if (!Array.isArray(g) || !g.length || g.length > 30 || n < 2) return null;
  if (of !== stepsKey(recipe.steps)) return null;
  const ok = g.every((x) => typeof x?.text === "string" && x.text.trim() && Array.isArray(x.from) && x.from.length && x.from.every((j) => Number.isInteger(j) && j >= 0 && j < n));
  return ok ? g : null;
}
function recipeGuide(recipe) {
  const own = guideFor(recipe, recipe?.guide, recipe?.guideOf);
  if (own) return own;
  // 献立に入れた・保存した料理は、その時の写し。あとから付いた書き直しも、新着・みんなの定番の同じ動画から使う
  // （元の手順が同じ時だけ。2026-10-04 のお試しで、献立の料理に書き直しが出なかったため）。
  const id = typeof youtubeVideoId === "function" ? youtubeVideoId(recipe?.videoUrl) : "";
  if (!id) return null;
  // 新着とみんなの定番の両方を順に見て、いまの元の手順に合う最初の書き直しを使う（古い書き直しが先にあっても止まらない。review fix #141）。
  const kept = [discover.guides?.trends?.[id], discover.guides?.popular?.[id]].filter(Boolean).map((x) => ({ videoId: id, ...x }));
  for (const x of [...(discover.trends || []), ...(discover.popular || []), ...kept]) {
    if (x?.videoId !== id) continue;
    const g = guideFor(recipe, x.guide, x.guideOf);
    if (g) return g;
  }
  return null;
}
// ----- 端末に保存したレシピを、運営が直した最新の版にする（2026-10-31 のユーザーの判断。APP_MAP §52-9） -----
// 献立に入れた・保存した新着・みんなの定番は、その時の写し（starterId が trend-/pop-）。運営があとで手順・時刻・材料を直したら：
// ・使う人が直していない（受け取った時の指紋 sourcePrint と同じ）→ 自動で入れ替えて「📝 作り方が新しくなりました」
// ・使う人が直した／取り込みで作ったレシピ（catalog.id）→ 入れ替えず、レシピの画面に「新しい作り方にする」を出す（sourcePending）
// ・指紋のない以前の写しは、直していないとみなして入れ替える（ユーザーの判断 A）。メモ・評価・作った記録はそのまま。
const LATEST_KEY = "ripigochi-latest-at";
const LATEST_EVERY_MS = 6 * 3600_000;
const latestAsked = new Map(); // レシピを開いた時の問い合わせ（同じレシピは10分に1回）
function sourcePrint(r) {
  return stepsKey([...(r?.steps || []), "\u0001", ...(r?.stepTimes || []).map((t) => (Number.isFinite(t) ? String(t) : "")), "\u0001", ...(r?.ingredients || []).map((i) => `${i?.name || ""}|${i?.amount || ""}`)]);
}
// 写しの種類：新着・みんなの定番の写し（starterId、または献立の枠に入った時のおすすめの番号が trend-/pop-）／取り込みで作ったレシピ（catalog.id）／それ以外は使う人のレシピ（入れ替えない）。
const sourceKind = (r) => (/^(trend|pop)-/.test(String(r?.starterId || "")) || /^(trend|pop)-/.test(String(r?.id || "")) ? "copy" : r?.catalog?.id ? "import" : "");
// アプリが自分で書いた時刻（動画・字幕から探した時刻、運営が消した時刻）は、使う人が直したことにしない（指紋を合わせ直す。Claude review #212）。
function keepSourceBaseline(own, change) {
  const clean = !!own?.sourcePrint && sourcePrint(own) === own.sourcePrint;
  change();
  if (clean) own.sourcePrint = sourcePrint(own);
}
const ingredientsPrint = (list) => (list || []).map((i) => `${i?.name || ""}|${i?.amount || ""}`).join("\n");
// これからの献立（作る前）の枠。枠は、その時のレシピの写しを自分で持っている（作る画面・料理モード・買い物はこちらを見る）。
// 保存したレシピとはレシピの番号で結ばれていないことがあるので、動画で見つける（2026-10-31・作る画面だけ古いままだった）。
const videoOfRecipe = (r) => youtubeVideoId(r?.videoUrl);
// 対象：これからの献立と、まだ「作った！」にしていない決めた献立（日付が過ぎていても14日前まで。2026-11-01：10/31の献立が11/01に外れていた）。
const upcomingSlots = () => Object.values(state.mealSlots || {}).filter((sl) => sl?.recipe && !["cooked", "off", "removed"].includes(sl.status) && videoOfRecipe(sl.recipe) && (sl.date >= today() || (sl.status === "confirmed" && sl.date >= addDaysIso(today(), -14))));
const upcomingSlotsOf = (vid) => upcomingSlots().filter((sl) => videoOfRecipe(sl.recipe) === vid);
function latestFields(item) {
  const steps = (item.steps || []).map((x) => String(x || "").trim()).filter(Boolean);
  const ingredients = normalizeImportedIngredients(item.ingredients || []);
  const fresh = { steps, stepTimes: stepTimesFor(steps, item.stepTimes), ingredients, sourceServings: item.sourceServings ?? null };
  // 作る時間・道具も、新しい手順に合わせる（取り込みと同じ決め方）。
  const planning = typeof aiPlanning === "function" ? aiPlanning(item.planning, { ingredients, steps }) : null;
  if (planning) fresh.planning = planning;
  if (item.stepTimesFrom) fresh.stepTimesFrom = item.stepTimesFrom;
  if (Array.isArray(item.guide) && typeof item.guideOf === "string") Object.assign(fresh, { guide: item.guide, guideOf: item.guideOf });
  return fresh;
}
function applyLatest(r, revision, fresh) {
  for (const k of ["stepTimesFrom", "guide", "guideOf"]) delete r[k];
  // 元の人数：使う人が手で決めた人数と、運営の版で「不明」の時は、いまの人数のまま（2026-11-02・設定しても未確認に戻っていた）。
  if (r.sourceServingsBy === "manual" || fresh.sourceServings == null) { fresh = { ...fresh }; delete fresh.sourceServings; }
  else delete r.sourceServingsBy;
  Object.assign(r, fresh, { sourceRevision: revision, sourceUpdatedAt: nowIso(), updatedAt: nowIso() });
  if (r.catalog?.id) r.catalog = { ...r.catalog, revision };
  r.sourcePrint = sourcePrint(r);
  delete r.sourcePending;
  delete r.sourceDismissed;
}
// 1つの写し（保存したレシピ、または献立の枠の写し）を、最新の版に合わせる。変わったら true。
// slot：献立の枠（決めた献立で材料が変わる時は、買い物リストが黙って変わらないよう、自動では入れ替えずボタンにする）。
function updateCopy(r, item, slot = null) {
  // 2026-11-01（Gemini の相談の答え）：日時の前後や「版だけ覚える」で推し量らず、最新と中身が違うかだけを見る。
  // 「このままにする」を押した版は出さない。
  if (r.sourceDismissed === item.revision) return false;
  const fresh = latestFields(item);
  if (fresh.steps.length < 2) return false;
  // 元の人数の違い（運営が「⚡️ 異議あり」で直した時。APP_MAP §52-12）も中身の違いとして、ふつうの入れ替えの決まりに乗せる（Claude review #217）。
  // 手で決めた人数は見ない。人数が分かっている写しは、受け取った版のままなら見ない（#216 より前に手で決めた、印のない人数を守る）。
  const known0 = r.sourceRevision || r.catalog?.revision || "";
  const servingsDiff = fresh.sourceServings != null && r.sourceServingsBy !== "manual" && fresh.sourceServings !== (r.sourceServings ?? null) && (r.sourceServings == null || known0 !== item.revision);
  // 中身が同じ：版を覚えるだけ（知らせない）。
  if (!servingsDiff && sourcePrint({ ...r, ...fresh }) === sourcePrint(r)) {
    if (r.sourceRevision === item.revision && !r.sourcePending) return false;
    r.sourceRevision = item.revision; r.sourcePrint = sourcePrint(r); if (r.catalog?.id) r.catalog = { ...r.catalog, revision: item.revision }; delete r.sourcePending;
    return true;
  }
  const kind = sourceKind(r);
  // 受け取った版のままで中身が違う＝使う人が直した（指紋が違う／取り込みの時に直した）。そのままにする（Claude review #215）。
  const known = r.sourceRevision || r.catalog?.revision || "";
  if (known === item.revision && (r.sourcePrint ? sourcePrint(r) !== r.sourcePrint : kind === "import")) return false;
  // 目印も版もない保存したレシピ（自分で書いたレシピなど）は、自動ではボタンを出さない（「🔄 最新の作り方を読み込む」で選べる）。
  // 献立の枠は、作る画面で困らないよう出す（Claude review #215）。
  if (!slot && !kind && !r.sourceRevision) return false;
  // 自動で入れ替えるのは、使う人が直していない新着・定番の写しで、決めた献立の材料が変わらない時だけ。それ以外は「新しい作り方にする／このままにする」。
  const edited = kind !== "copy" || (!!r.sourcePrint && sourcePrint(r) !== r.sourcePrint);
  // 決めた献立で材料か人数（買い物の分量）が変わる時は、自動では入れ替えない。
  const planned = !!slot && slot.status === "confirmed" && (ingredientsPrint(fresh.ingredients) !== ingredientsPrint(r.ingredients) || servingsDiff);
  if (!edited && !planned) { applyLatest(r, item.revision, fresh); if (slot) slot.updatedAt = nowIso(); return true; }
  if (r.sourcePending?.revision === item.revision) return false;
  r.sourcePending = { revision: item.revision, ...fresh, ...(planned && !edited ? { planned: true } : {}) };
  // 家族の端末にもボタンが届くよう、更新日時を進める（同期は更新日時の新しいほうを使う）。
  if (slot) slot.updatedAt = nowIso(); else r.updatedAt = nowIso();
  return true;
}
// 料理モードで作っている最中は入れ替えない（手順の番号がずれる）。
const cookingNow = () => { const el = typeof document !== "undefined" ? document.getElementById?.("cook-mode") : null; return !!el && !el.hidden && !el.classList?.contains("is-closed"); };
let latestRetry = null, latestRetried = false;
// カタログにない動画（使う人が自分で書いたレシピなど）は、1日は聞き直さない（Claude review #214）。
const LATEST_NONE_KEY = "ripigochi-latest-none";
const latestNone = () => { try { const m = JSON.parse(localStorage.getItem(LATEST_NONE_KEY) || "{}"); return m && typeof m === "object" ? m : {}; } catch { return {}; } };
// videos：この動画だけ確かめる（レシピ・作る画面を開いた時）。ないときは、保存した写しと、これからの献立の枠の全部（6時間に1回）。
async function refreshSavedRecipes({ videos = null, force = false } = {}) {
  const askedAt = Date.now();
  if (!API_BASE_URL || (typeof isViewer === "function" && isViewer()) || cookingNow()) return false;
  if (!videos && !force) { try { if (Date.now() - Number(localStorage.getItem(LATEST_KEY) || 0) < LATEST_EVERY_MS) return false; } catch {} }
  const copies = [
    ...state.recipes.filter((r) => videoOfRecipe(r)).map((r) => ({ r, slot: null })),
    ...upcomingSlots().map((sl) => ({ r: sl.recipe, slot: sl })),
  ].filter((x) => !videos || videos.includes(videoOfRecipe(x.r)));
  const none = latestNone();
  // 目印のあるレシピ（写し・取り込み）は毎回。目印のないレシピの動画は、カタログになかった日から1日は聞かない。
  const ids = [...new Set(copies.filter((x) => sourceKind(x.r) || x.r.sourceRevision || !(Date.now() - (none[videoOfRecipe(x.r)] || 0) < 86_400_000)).map((x) => videoOfRecipe(x.r)))];
  if (!ids.length) return false;
  // 50件ずつ聞く（全部の写しを確かめる）。答えが取れなかった時は、6時間の間隔を始めず、2分後にもう一度だけ確かめる。
  const items = {};
  for (let i = 0; i < ids.length; i += 50) {
    const data = await fetchWithTimeout(`${API_BASE_URL}/api/recipes/latest`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ videoIds: ids.slice(i, i + 50) }) }, 15_000).then((x) => (x.ok ? x.json() : null)).catch(() => null);
    if (!data?.items) {
      // もう一度だけ（その答えも取れなければ、次にアプリを開いた時まで待つ）。
      if (!videos && !latestRetry && !latestRetried) { latestRetried = true; latestRetry = setTimeout(() => { latestRetry = null; refreshSavedRecipes({ force: true }); }, 120_000); latestRetry?.unref?.(); }
      return false;
    }
    Object.assign(items, data.items);
  }
  if (!videos) { latestRetried = false; try { localStorage.setItem(LATEST_KEY, String(Date.now())); } catch {} }
  // カタログになかった動画を覚える（50件の窓で増え続けないよう、1日より古いものは捨てる）。
  try { const m = Object.fromEntries(Object.entries(latestNone()).filter(([, t]) => Date.now() - t < 86_400_000)); for (const id of ids) if (!items[id]) m[id] = Date.now(); localStorage.setItem(LATEST_NONE_KEY, JSON.stringify(m)); } catch {}
  if (cookingNow()) return false;
  let changed = false;
  for (const { r, slot } of copies) {
    const item = items[videoOfRecipe(r)];
    if (item?.revision && updateCopy(r, item, slot)) changed = true;
  }
  if (changed) {
    saveState();
    // 作る画面は、開いてすぐ（5秒以内）なら描き直す。それより後は、再生中の動画が最初に戻らないよう描き直さず知らせる。
    if (state.view === "cooking") { if (Date.now() - askedAt < 5000) render(); else showToast?.("📝 作り方が新しくなりました。献立から開き直すと反映されます"); }
    else if (["recipe", "plan", "collection", "today"].includes(state.view)) render();
  }
  return changed;
}
// レシピ・作る画面を開いた時：その動画だけ、10分に1回まで最新を確かめる。
function ensureLatest(r) {
  const vid = videoOfRecipe(r);
  if (!vid) return;
  const last = latestAsked.get(vid) || 0;
  if (Date.now() - last < 10 * 60_000) return;
  latestAsked.set(vid, Date.now());
  refreshSavedRecipes({ videos: [vid] });
}
// 押したレシピ（保存したレシピ・その日の枠）と、同じ動画の保存したレシピ・まだ作っていない献立の枠（番号がずれていても動画でそろえる。Gemini review #215）。
function pendingTargets(own, slot, vid) {
  const list = [...(own ? [{ r: own, slot: null }] : []), ...(slot?.recipe ? [{ r: slot.recipe, slot }] : [])];
  if (vid) {
    for (const r of state.recipes) if (videoOfRecipe(r) === vid && !list.some((t) => t.r === r)) list.push({ r, slot: null });
    for (const sl of upcomingSlotsOf(vid)) if (!list.some((t) => t.r === sl.recipe)) list.push({ r: sl.recipe, slot: sl });
  }
  return list;
}
// 押したボタンのレシピ（id）・その日の献立の枠（date）から、そろえる相手を集める。
function sourceTargets(id, date = "") {
  const own = state.recipes.find((x) => x.id === id);
  const slot = date && state.mealSlots?.[date]?.recipe ? state.mealSlots[date] : null;
  return pendingTargets(own, slot, videoOfRecipe(own || slot?.recipe));
}
// 「新しい作り方にする」：保存したレシピと、同じ動画のこれからの献立の枠の、待っている版を入れる。
function applySourcePending(id, date = "") {
  const targets = sourceTargets(id, date);
  let done = false;
  for (const { r, slot } of targets) {
    if (!r.sourcePending) continue;
    const { revision, planned, ...fresh } = r.sourcePending;
    applyLatest(r, revision, fresh);
    if (slot) slot.updatedAt = nowIso();
    done = true;
  }
  if (done) saveState();
  return done;
}
// 「このままにする」：その版はもう出さない（保存したレシピと、同じ動画の献立の枠）。
function keepSourceAsIs(id, date = "") {
  const targets = sourceTargets(id, date);
  let done = false;
  for (const { r, slot } of targets) {
    if (!r.sourcePending) continue;
    r.sourceDismissed = r.sourcePending.revision;
    delete r.sourcePending;
    if (slot) slot.updatedAt = nowIso(); else r.updatedAt = nowIso();
    done = true;
  }
  if (done) saveState();
  return done;
}
// 「🔄 最新の作り方を読み込む」（使う人が押した時だけ）：日付・目印・版に関係なく、サーバーの最新の作り方にする。
// date があれば、その日の献立の枠の写し（作る画面）。なければ保存したレシピ。結果："updated" | "same" | "none" | "error"。
async function reloadLatest({ recipeId = "", date = "" } = {}) {
  const slot = date ? state.mealSlots?.[date] : null;
  const r = slot?.recipe || state.recipes.find((x) => x.id === recipeId);
  const vid = videoOfRecipe(r);
  if (!r || !vid || !API_BASE_URL) return "none";
  const data = await fetchWithTimeout(`${API_BASE_URL}/api/recipes/latest`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ videoIds: [vid] }) }, 15_000).then((x) => (x.ok ? x.json() : null)).catch(() => null);
  if (!data?.items) return "error";
  // 読み込みの間に料理モードを開いた時は、手順の番号がずれないよう入れ替えない（Gemini review #215）。
  if (cookingNow()) return "cooking";
  const item = data.items[vid];
  if (!item?.revision) return "none";
  const fresh = latestFields(item);
  if (fresh.steps.length < 2) return "none";
  // 押したレシピに加え、同じ動画の保存したレシピと、まだ作っていない献立の枠もそろえる（片方だけ古く残らないように。Claude review #215）。
  const targets = pendingTargets(slot ? null : r, slot?.recipe ? slot : null, vid);
  let updated = false;
  for (const t of targets) {
    if (sourcePrint({ ...t.r, ...fresh }) === sourcePrint(t.r)) { t.r.sourceRevision = item.revision; t.r.sourcePrint = sourcePrint(t.r); delete t.r.sourcePending; continue; }
    applyLatest(t.r, item.revision, fresh);
    delete t.r.sourceDismissed;
    if (t.slot) t.slot.updatedAt = nowIso();
    updated = true;
  }
  saveState();
  return updated ? "updated" : "same";
}
// 手順ごとの動画の時刻は、手順の数と合う時だけ使う。
function stepTimesFor(steps, times) {
  // 時刻が手順より少ない時（長いレシピの後ろの方など）は、足りない分を「なし」に。
  return Array.isArray(times) && Array.isArray(steps) && times.length <= steps.length && times.some((t) => Number.isFinite(t)) ? steps.map((_, i) => (Number.isFinite(times[i]) ? times[i] : null)) : [];
}
let videoStartAt = { key: "", seconds: 0 };
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
// 以前に読み取ったレシピには時刻がないので、開いた時にサーバーに探してもらう（一度探した動画は全員で使い回し）。
const timecodes = new Map();
const timecodeKey = (recipe) => `${youtubeVideoId(recipe?.videoUrl)}|${(recipe?.steps || []).join("\n")}`;
// 確かさの順：だれかが直した時刻・YouTubeの字幕・説明欄のタイムスタンプ（サーバーから）→ レシピに入っている時刻 → AIが動画から探した時刻。
const TRUSTED_TIMES = new Set(["fix", "transcript", "chapters", "completion"]);
let timeFix = null; // 時刻を直している間：{ key, recipeId, times }
function isTimecodeFixed(recipe) {
  const key = timecodeKey(recipe);
  if (timeFix?.key === key) return true;
  const entry = timecodes.get(key);
  if (entry?.cleared || entry?.source === "fix" || entry?.source === "transcript") return true;
  if (recipe?.stepTimesFrom === "admin" || recipe?.stepTimesFrom === "fix" || recipe?.stepTimesFrom === "transcript" || recipe?.stepTimesFrom === "completion") return true;
  return false;
}
function recipeStepTimes(recipe) {
  const key = timecodeKey(recipe);
  if (timeFix?.key === key) return timeFix.times;
  const entry = timecodes.get(key);
  // 運営がすべて消した時刻（cleared）は、手元に古い時刻があっても使わない。
  if (entry?.cleared) return entry.times;
  if (recipe?.stepTimesFrom === "completion" && entry?.source !== "fix" && entry?.source !== "completion") return recipe.stepTimes;
  const fixed = isTimecodeFixed(recipe);
  const refine = (arr) => (!fixed && typeof CookMode !== "undefined" && typeof CookMode.refineTimes === "function" && Array.isArray(arr) && arr.some((t) => Number.isFinite(t)) ? CookMode.refineTimes(recipe?.steps || [], arr, { durationSeconds: recipe?.durationSeconds }) : arr);
  if (entry?.times?.length && TRUSTED_TIMES.has(entry.source)) return (entry.source === "fix" || entry.source === "transcript" || entry.source === "completion") ? entry.times : refine(entry.times);
  if (recipe?.stepTimes?.some((t) => Number.isFinite(t))) return fixed ? recipe.stepTimes : refine(recipe.stepTimes);
  return refine(entry?.times || []);
}
function saveQuickTimeFix(recipe, stepIndex, newSeconds) {
  if (!recipe || !Array.isArray(recipe.steps) || stepIndex < 0 || stepIndex >= recipe.steps.length || !Number.isFinite(newSeconds)) return;
  const key = timecodeKey(recipe);
  const current = recipeStepTimes(recipe);
  const roundSec = (s) => (Number.isFinite(s) ? Math.max(0, Math.round(s * 10) / 10) : null);
  const times = recipe.steps.map((_, i) => (i === stepIndex ? roundSec(newSeconds) : roundSec(current[i])));
  timecodes.set(key, { status: "done", at: Date.now(), times, source: "fix" });
  recipe.stepTimes = times;
  recipe.stepTimesFrom = "fix";
  const own = state.recipes?.find((r) => r.id === recipe.id && timecodeKey(r) === key);
  if (own) { own.stepTimes = times; own.stepTimesFrom = "fix"; saveState(); }
  if (["recipe", "cooking"].includes(state.view)) patchStepTimes(recipe);
  if (API_BASE_URL && youtubeVideoId(recipe.videoUrl) && recipe.steps.length >= 2) {
    globalThis.fetch?.(`${API_BASE_URL}/api/import/youtube/timecodes`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", "X-Household": householdKey() },
      body: JSON.stringify({ url: recipe.videoUrl, steps: recipe.steps, stepTimes: times }),
    }).catch(() => {});
  }
}
function timecodesLoading(recipe) { return timecodes.get(timecodeKey(recipe))?.status === "loading"; }
// 見出しの横の小さな案内：探している間と、見つからなかった時（理由つき）。
function timecodeHint(recipe) {
  const entry = timecodes.get(timecodeKey(recipe));
  if (timeFix?.key === timecodeKey(recipe) || entry?.cleared) return "";
  if (entry?.status === "loading") return "▶ の場面を探しています…";
  if (entry?.status === "none") return `▶ の場面は付けられませんでした（${entry.reason}）`;
  if (entry?.source === "fix") return "▶ はみんなで直した時刻です";
  if (entry?.source === "transcript") return "▶ は動画の字幕から合わせた時刻です";
  if (entry?.source === "chapters") return "▶ は投稿者のタイムスタンプです";
  return "";
}
const hasOwnTimes = (recipe) => recipe?.stepTimes?.some((t) => Number.isFinite(t));
function ensureTimecodes(recipe) {
  if (!API_BASE_URL || !recipe || !youtubeVideoId(recipe.videoUrl) || (recipe.steps || []).length < 2) return;
  const key = timecodeKey(recipe);
  const prev = timecodes.get(key);
  if (prev && (prev.status !== "none" || Date.now() - prev.at < 60_000)) return; // 失敗は1分たてば、開き直した時にもう一度
  // 時刻がもうあるレシピは、説明欄のタイムスタンプや、だれかが直した時刻だけを確かめる（動画はAIに見せない）。
  const peek = hasOwnTimes(recipe);
  timecodes.set(key, { status: peek ? "peek" : "loading" });
  globalThis.fetch?.(`${API_BASE_URL}/api/import/youtube/timecodes`, { method: "POST", headers: { "Content-Type": "application/json", "X-Household": householdKey() }, body: JSON.stringify({ url: recipe.videoUrl, steps: recipe.steps, ...(peek ? { peek: true } : {}) }) })
    .then(async (r) => { const data = await r.json().catch(() => ({})); return r.ok ? data : { error: data.error?.message || `エラー ${r.status}` }; })
    .catch(() => ({ error: "通信できませんでした" }))
    .then((data) => {
      // 運営がすべて消した時刻：「見つからなかった」とは分けて、手元の古い時刻も消す。
      if (data?.cleared) {
        const none = (recipe.steps || []).map(() => null);
        timecodes.set(key, { status: "done", at: Date.now(), times: none, source: "fix", cleared: true });
        const own = state.recipes.find((r) => r.id === recipe.id && timecodeKey(r) === key);
        if (own && hasOwnTimes(own)) { keepSourceBaseline(own, () => { own.stepTimes = none; }); saveState(); }
        if (["recipe", "cooking"].includes(state.view)) patchStepTimes(recipe);
        return;
      }
      const times = stepTimesFor(recipe.steps, data?.stepTimes);
      if (peek) timecodes.set(key, { status: "done", at: Date.now(), times, source: times.length ? data.source : "" });
      else timecodes.set(key, { status: times.length ? "done" : "none", at: Date.now(), times, source: data?.source || "", reason: times.length ? "" : data?.error || "動画の中に場面が見つかりませんでした" });
      // 自分のレシピなら、見つけた時刻を出所（fix や transcript）とともに保存しておく（再起動後も正しく保護）。
      const own = state.recipes.find((r) => r.id === recipe.id && timecodeKey(r) === key);
      if (own && times.length && (!peek || TRUSTED_TIMES.has(data.source))) {
        keepSourceBaseline(own, () => { own.stepTimes = times; });
        if (data.source === "fix" || data.source === "transcript") {
          own.stepTimesFrom = data.source;
          recipe.stepTimesFrom = data.source;
        }
        saveState();
      }
      // 画面全体は描き直さない（再生中の動画が最初に戻らないように）。▶ と案内だけ差し替える。
      if (["recipe", "cooking"].includes(state.view)) patchStepTimes(recipe);
    });
}
function patchStepTimes(recipe) {
  const list = [...document.querySelectorAll("[data-steps-of]")].find((el) => el.dataset.stepsOf === recipe.id);
  if (!list) return;
  const bind = (root) => root.querySelectorAll("[data-action]").forEach((b) => b.addEventListener("click", handleAction));
  list.querySelectorAll("[data-step-slot]").forEach((el) => { el.innerHTML = stepTimeSlotInner(recipe, Number(el.dataset.stepSlot)); bind(el); });
  // 書き直した手順の ▶（まとめた最初の元の手順の時刻）。時刻を直している間は「動画では」を開いて、元の手順ごとに 📍 を押せるように。
  list.querySelectorAll("[data-guide-slot]").forEach((el) => { el.innerHTML = stepTimeButton(recipe, Number(el.dataset.guideSlot)); bind(el); });
  if (timeFix?.key === timecodeKey(recipe)) list.querySelectorAll("details.guide-src").forEach((d) => { d.open = true; });
  document.querySelectorAll(".timecode-hint").forEach((el) => { const hint = timecodeHint(recipe); el.textContent = hint ? `${el.dataset.sep || ""}${hint}` : ""; });
  document.querySelectorAll("[data-timefix-for]").forEach((el) => { el.outerHTML = timeFixBar(recipe); });
  document.querySelectorAll("[data-timefix-for]").forEach((el) => bind(el));
}
// 手順の番号のすぐ後ろに置く「▶ m:ss」の入れ物。直している間は「📍今の場面」も出す。
function stepTimeSlotInner(recipe, index) {
  if (timeFix?.key !== timecodeKey(recipe)) return stepTimeButton(recipe, index);
  const t = timeFix.times[index];
  return `${Number.isFinite(t) ? stepTimeButton(recipe, index) : '<span class="step-time is-empty">--:--</span>'}<button type="button" class="step-here" data-action="life-time-here" data-index="${index}" aria-label="この手順の時刻を、いま再生している場面にする">📍今の場面</button>`;
}
const stepTimeSlot = (recipe, index) => `<span class="step-time-slot" data-step-slot="${index}">${stepTimeSlotInner(recipe, index)}</span>`;
const timecodeHintHtml = (recipe, sep = "") => { const hint = timecodeHint(recipe); return `<span class="timecode-hint" data-sep="${escapeAttr(sep)}">${hint ? escapeHtml(sep + hint) : ""}</span>`; };
// 「時刻を直す」の帯。直している間は、使い方と「保存してみんなと共有」。
function timeFixBar(recipe) {
  const canFix = youtubeVideoId(recipe?.videoUrl) && (recipe?.steps || []).length >= 2 && API_BASE_URL;
  const open = timeFix?.key === timecodeKey(recipe);
  const body = !canFix ? "" : open
    ? `<div class="timefix-open"><p class="small">動画を再生して、手順が始まったところで <b>📍今の場面</b> を押してください。</p><div class="timefix-actions"><button type="button" class="primary-button" data-action="life-time-save">保存してみんなと共有</button><button type="button" class="text-button" data-action="life-time-cancel">やめる</button></div></div>`
    : recipeStepTimes(recipe).some((t) => Number.isFinite(t)) ? `<p class="timefix-note">※ ▶ の時刻がずれていたら、<button type="button" class="link-inline timefix-start" data-action="life-time-fix" data-recipe="${escapeAttr(recipe.id)}">直せます</button>（みんなと共有されます）</p>` : "";
  return `<div class="timefix" data-timefix-for="${escapeAttr(recipe?.id || "")}">${body}</div>`;
}
function currentTimeRecipe() {
  const id = document.querySelector("[data-timefix-for]")?.dataset.timefixFor;
  return state.view === "cooking" ? (state.mealSlots?.[cookingDate]?.recipe || dailyPlan().find((d) => d.date === cookingDate)?.candidate?.recipe) : (typeof detailRecipe === "function" ? detailRecipe() : null) || recipeById(id);
}
function handleTimeFixAction(action, data) {
  const recipe = currentTimeRecipe();
  if (!recipe) return false;
  if (action === "life-time-fix") { const times = recipeStepTimes(recipe); timeFix = { key: timecodeKey(recipe), times: recipe.steps.map((_, i) => (Number.isFinite(times[i]) ? times[i] : null)) }; patchStepTimes(recipe); return true; }
  if (action === "life-time-cancel") { timeFix = null; patchStepTimes(recipe); return true; }
  if (action === "life-time-here") {
    if (!Number.isFinite(videoPlayer.currentTime)) { showToast("先に動画を再生してから押してください。"); return true; }
    // 押すのが少し遅れがちなので、1秒だけ前に。
    timeFix.times[Number(data.index)] = Math.max(0, Math.floor(videoPlayer.currentTime) - 1);
    patchStepTimes(recipe); return true;
  }
  if (action === "life-time-save") {
    const times = timeFix.times;
    globalThis.fetch?.(`${API_BASE_URL}/api/import/youtube/timecodes`, { method: "PUT", headers: { "Content-Type": "application/json", "X-Household": householdKey() }, body: JSON.stringify({ url: recipe.videoUrl, steps: recipe.steps, stepTimes: times }) })
      .then(async (r) => { const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error?.message || "保存できませんでした。"); return d; })
      .then((d) => {
        const saved = stepTimesFor(recipe.steps, d.stepTimes);
        timecodes.set(timeFix.key, { status: "done", at: Date.now(), times: saved, source: "fix" });
        recipe.stepTimesFrom = "fix";
        const own = state.recipes.find((r) => r.id === recipe.id && timecodeKey(r) === timeFix.key);
        if (own) { own.stepTimes = saved; own.stepTimesFrom = "fix"; saveState(); }
        timeFix = null; patchStepTimes(recipe);
        showToast("直した時刻を保存しました。同じ動画を見るみんなにも使われます。");
      })
      .catch((error) => showToast(error.message));
    return true;
  }
  return false;
}
/* ---- 動画プレーヤーの操作：ページを動かさずにその場面へ。縦持ちは画面上に小さく残し、横持ちは左に動画・右に手順 ---- */
const videoPlayer = { ready: false, playing: false, closed: false, currentTime: null };
const landscapeSplit = () => !!globalThis.matchMedia?.("(orientation: landscape) and (max-height: 520px)").matches;
function playerFrame() { return document.querySelector(".creator-credit .video-frame"); }
function playerCommand(func, args = []) { playerFrame()?.querySelector("iframe")?.contentWindow?.postMessage(JSON.stringify({ event: "command", func, args }), "*"); }
function playVideoAt(seconds) {
  const iframe = playerFrame()?.querySelector("iframe");
  if (!iframe) return false;
  if (videoPlayer.ready) { playerCommand("seekTo", [seconds, true]); playerCommand("playVideo"); }
  else {
    // まだ動画の準備ができていない時は、その場面から始まる動画に差し替える（ページはそのまま）。
    const url = new URL(iframe.src);
    url.searchParams.set("start", String(Math.floor(seconds))); url.searchParams.set("autoplay", "1");
    iframe.src = url.toString();
  }
  videoPlayer.playing = true; videoPlayer.closed = false; videoPlayer.currentTime = seconds;
  dockVideo();
  return true;
}
function closeVideoDock() { playerCommand("pauseVideo"); videoPlayer.playing = false; videoPlayer.closed = true; dockVideo(); }
// 縦持ちで動画が画面の上に隠れたら、再生中のあいだは画面の上に小さく残す。
function dockVideo() {
  const frame = playerFrame();
  if (!frame) return;
  const top = document.querySelector(".topbar")?.getBoundingClientRect().bottom || 0;
  const hidden = frame.getBoundingClientRect().bottom < top + 40;
  frame.classList.toggle("is-docked", !landscapeSplit() && videoPlayer.playing && !videoPlayer.closed && hidden);
}
function bindVideoPlayer() {
  const iframe = playerFrame()?.querySelector("iframe");
  videoPlayer.ready = false; videoPlayer.playing = false; videoPlayer.closed = false; videoPlayer.currentTime = null;
  // 動画の再生・一時停止を知らせてもらう（YouTube の埋め込みプレーヤーの取り決め）。
  iframe?.addEventListener("load", () => { videoPlayer.ready = false; iframe.contentWindow?.postMessage(JSON.stringify({ event: "listening", id: "ripigochi", channel: "widget" }), "*"); });
}
if (globalThis.addEventListener && !globalThis.__videoPlayerBound) {
  globalThis.__videoPlayerBound = true;
  globalThis.addEventListener("message", (event) => {
    if (!/youtube(-nocookie)?\.com$/.test(new URL(event.origin || "http://x").hostname)) return;
    let data; try { data = typeof event.data === "string" ? JSON.parse(event.data) : event.data; } catch { return; }
    if (["onReady", "initialDelivery", "infoDelivery"].includes(data?.event)) videoPlayer.ready = true;
    if (Number.isFinite(data?.info?.currentTime)) videoPlayer.currentTime = data.info.currentTime;
    const st = data?.info?.playerState;
    if (st !== undefined) { videoPlayer.playing = st === 1 || st === 3; if (videoPlayer.playing) videoPlayer.closed = false; dockVideo(); }
  });
  globalThis.addEventListener("scroll", () => dockVideo(), { passive: true });
  globalThis.addEventListener("resize", () => dockVideo());
}
function stepTimeButton(recipe, index) {
  const t = recipeStepTimes(recipe)[index];
  if (!Number.isFinite(t) || !youtubeVideoId(recipe.videoUrl)) return "";
  // 埋め込み再生ができない動画は、YouTube のその時刻を開く。
  if (recipe.embeddable === false) return `<a class="step-time" href="https://www.youtube.com/watch?v=${encodeURIComponent(youtubeVideoId(recipe.videoUrl))}&t=${Math.floor(t)}s" target="_blank" rel="noopener" aria-label="この手順を YouTube の${mmss(t)}から見る">▶ ${mmss(t)}</a>`;
  return `<button type="button" class="step-time" data-action="life-video-at" data-recipe="${escapeAttr(recipe.id)}" data-seconds="${t}" aria-label="この手順を動画の${mmss(t)}から見る">▶ ${mmss(t)}</button>`;
}
function creatorLink(recipe) {
  if (recipe.channelId) return `https://www.youtube.com/channel/${encodeURIComponent(recipe.channelId)}?sub_confirmation=1`;
  const tiktok = String(recipe.videoUrl || "").match(/tiktok\.com\/(@[\w.]+)/i);
  if (tiktok) return `https://www.tiktok.com/${tiktok[1]}`;
  return recipe.videoUrl || "";
}
function renderCreatorCredit(recipe) {
  if (!recipe?.videoUrl) return "";
  const id = youtubeVideoId(recipe.videoUrl);
  const start = videoStartAt.key === recipe.id ? videoStartAt.seconds : 0;
  // 公式の埋め込みプレーヤー（動画を複製しない。再生回数・広告収益への反映は YouTube の仕組みによる）。
  const shorts = /youtube\.com\/shorts\//i.test(recipe.videoUrl);
  // 投稿者が埋め込み再生を許可していない動画は、アプリの中で再生せず、YouTube で開く。
  const player = id && recipe.embeddable === false ? `<a class="video-open" href="${escapeAttr(recipe.videoUrl)}" target="_blank" rel="noopener">▶ YouTubeで動画を見る<small>投稿者の設定で、アプリの中では再生できません</small></a>`
    : id ? `<div class="video-frame${shorts ? " is-shorts" : ""}"><iframe src="https://www.youtube.com/embed/${id}?playsinline=1&rel=0&enablejsapi=1${globalThis.location?.origin ? `&origin=${encodeURIComponent(globalThis.location.origin)}` : ""}${start ? `&start=${start}&autoplay=1` : ""}" title="${escapeAttr(recipe.title)}の動画" loading="lazy" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe><button type="button" class="video-undock" data-action="life-video-close" aria-label="小さな動画を閉じる">×</button></div>` : "";
  const name = recipe.author || (id ? "YouTubeの投稿者" : "投稿者");
  const link = creatorLink(recipe);
  const isYouTube = !!id;
  return `<section class="creator-credit" aria-label="レシピの出典">${player}<div class="credit-row"><p class="credit-name"><small>レシピ・動画</small><b>${escapeHtml(name)}</b></p>${link ? `<a class="subscribe-button" href="${escapeAttr(link)}" target="_blank" rel="noopener">${isYouTube && recipe.channelId ? "チャンネル登録" : "投稿者を見る"}</a>` : ""}</div><p class="credit-note small">${isYouTube ? (recipe.embeddable === false ? "コツや火加減は動画で。手順の「▶」から、YouTube のその場面を開けます。" : "コツや火加減は動画で。手順の「▶」から、その場面を再生できます。") : "元の動画で、コツや火加減も確かめてください。"} <a href="creators.html" target="_blank" rel="noopener">投稿者の方へ</a></p></section>`;
}

/* ---- 作った人の声を投稿者に届ける（つくれぽ型）：コメントで伝える・作ってみたをシェア ---- */
const hashtagOf = (name) => String(name || "").replace(/[\s【】\[\]（）()・|｜:：!！?？#＃"'「」]/g, "").slice(0, 30);
function renderCreatorThanks(recipe, evaluation) {
  if (!recipe?.videoUrl || !evaluation) return "";
  const name = recipe.author || "投稿者";
  return `<div class="creator-thanks"><p class="small">🙏 <b>${escapeHtml(name)}</b>さんのレシピでした</p><div class="thanks-actions"><a class="secondary-button" href="${escapeAttr(recipe.videoUrl)}" target="_blank" rel="noopener">💬 「作ったよ」を伝える</a><button type="button" class="secondary-button" data-action="life-share-cooked" data-id="${escapeAttr(evaluation.id)}">📣 作ってみたをシェア</button>${shareButton(recipe, "secondary-button", "📤 このレシピを家族や友だちに送る")}</div><p class="muted small">動画のコメントは、投稿者のいちばんの励みになります。</p></div>`;
}
// 写真があれば、写真に料理名と出典を入れた画像にして共有（端末の中だけで作る）。なければ文章とリンクだけ。
async function cookedCard(photo, title, credit) {
  const img = new Image();
  img.src = photo;
  await img.decode();
  const w = 1080, h = 1350, canvas = document.createElement("canvas");
  canvas.width = w; canvas.height = h;
  const g = canvas.getContext("2d");
  const scale = Math.max(w / img.width, h / img.height);
  g.drawImage(img, (w - img.width * scale) / 2, (h - img.height * scale) / 2, img.width * scale, img.height * scale);
  const grad = g.createLinearGradient(0, h * 0.6, 0, h);
  grad.addColorStop(0, "rgba(0,0,0,0)"); grad.addColorStop(1, "rgba(0,0,0,.7)");
  g.fillStyle = grad; g.fillRect(0, h * 0.6, w, h * 0.4);
  g.fillStyle = "#fff";
  g.font = "bold 64px sans-serif"; g.fillText(title.slice(0, 16), 60, h - 170);
  g.font = "bold 40px sans-serif"; g.fillText(`レシピ：${credit}`.slice(0, 26), 60, h - 100);
  g.font = "32px sans-serif"; g.fillText("作ってみた！ #リピごち", 60, h - 48);
  const blob = await new Promise((r) => canvas.toBlob(r, "image/jpeg", 0.88));
  return new File([blob], "ripigochi.jpg", { type: "image/jpeg" });
}
// 📤 レシピの画面を送る（APP_MAP §87）。送るのは共通のレシピの URL だけ（メモ・直した内容・評価は入れない）。
// 共通のレシピが無い・外された動画は、動画そのものの URL を送る。
const shareable = new Map(); // 動画ID → 共通のレシピの料理名・投稿者名（開けない時は null。確かめている間は Promise）
const recipeToShare = (id) => (linkedRecipe?.id === id ? linkedRecipe : null) || recipeById(id) || findDiscover(id);
// 共有の画面は、押してすぐでないと開けない（通信を待つと断られる）。「送る」を出した時に、先に確かめておく（Codex review #298）。
function prepareShare(recipeId) {
  const videoId = youtubeVideoId(recipeToShare(recipeId)?.videoUrl);
  if (!videoId || shareable.has(videoId)) return;
  const check = (async () => {
    const response = await fetchWithTimeout(`${API_BASE_URL}/api/recipes/youtube-${encodeURIComponent(videoId)}`, {}, 15000);
    if (!response.ok && response.status !== 404) throw new Error("unavailable");
    if (!response.ok) return null;
    // 家庭で直した料理名・投稿者名は送らない（Codex review #298）
    const item = await response.json();
    return { title: String(item?.title || ""), author: String(item?.channelTitle || "") };
  })();
  shareable.set(videoId, check);
  check.then((ok) => shareable.set(videoId, ok), () => shareable.delete(videoId));
}
// 「送る」のボタン（レシピの画面の上・作った後の記録）。動画のないレシピには出さない。
function shareButton(recipe, cls, label) {
  if (!youtubeVideoId(recipe?.videoUrl) || !recipeToShare(recipe.id)) return "";
  prepareShare(recipe.id);
  return `<button type="button" class="${cls}" data-action="life-share-recipe" data-recipe="${escapeAttr(recipe.id)}" aria-label="このレシピを送る">${label}</button>`;
}
function countShare() { trackDaily("recipe_shared"); saveState({ scheduleSync: false }); }
async function shareRecipe(recipeId) {
  const recipe = recipeToShare(recipeId);
  const videoId = youtubeVideoId(recipe?.videoUrl);
  if (!videoId) return;
  prepareShare(recipeId);
  let open = shareable.get(videoId);
  if (open instanceof Promise) {
    try { open = await open; }
    catch { showToast("つながりませんでした。少し待ってからもう一度押してください"); return; }
  }
  // openExternalBrowser=1：LINE の中の画面ではなく、いつものブラウザで開く（LINE の中で始めると、次に開いた時に設定が見つからない）。
  const url = open ? `${location.origin}${location.pathname}?recipe=${videoId}&openExternalBrowser=1` : `https://www.youtube.com/watch?v=${videoId}`;
  const text = `🍳 ${open?.title ? `「${open.title}」` : "この料理、どう？"}${open?.author ? `\n動画：${open.author}さん` : ""}${open ? "\n材料と作り方はこちら（登録なしで見られます）" : ""}`;
  // LINE や共有シートの「コピー」は url の欄を落とすことがあるので、リンクは文章の中に入れる（household.js shareMessage と同じ）。
  const message = `${text}\n${url}`;
  try {
    if (navigator.share) { await navigator.share({ text: message }); countShare(); return; }
  } catch (error) { if (error?.name === "AbortError") return; }
  try { await navigator.clipboard.writeText(message); countShare(); showToast(`📋 ${open ? "レシピ" : "動画"}のリンクをコピーしました。LINEなどに貼ってください`); }
  catch { showToast("もう一度「送る」を押してください"); }
}
async function shareCooked(evaluationId) {
  const e = state.evaluations.find((x) => x.id === evaluationId);
  const recipe = e && (recipeById(e.recipeId) || findDiscover(e.recipeId));
  if (!recipe?.videoUrl) return;
  const credit = recipe.author || "投稿者";
  const text = `${credit}さんの「${recipe.title}」を作ってみました！\n#${hashtagOf(credit)} #リピごち`;
  try {
    const files = isDataPhoto(e.photo) ? [await cookedCard(e.photo, recipe.title, credit)] : [];
    const data = files.length && navigator.canShare?.({ files }) ? { files, text: `${text}\n${recipe.videoUrl}` } : { text, url: recipe.videoUrl };
    if (navigator.share) { await navigator.share(data); return; }
  } catch (error) { if (error?.name === "AbortError") return; }
  try { await navigator.clipboard.writeText(`${text}\n${recipe.videoUrl}`); showToast("シェアする文章をコピーしました。SNSに貼ってください。"); }
  catch { showToast("この端末ではシェアできませんでした。"); }
}
