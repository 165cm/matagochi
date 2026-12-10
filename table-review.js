/* 📮 わたしの食卓レビュー（APP_MAP §82。2026-11-24 のユーザーの判断）
   ふりかえりの「わたしの食卓」から、期間（2026年・今週・1か月）を選び、表紙の一皿を選んで、SNS に出せる縦長の画像を作る。
   主役は「絵（色鉛筆のイラスト）」と「ひとこと」。数字は1行の補足。％・連続・前より減ったは出さない（記録していない日を失敗に見せない）。
   - 数えるのは端末の記録（state.evaluations）だけ。AI は写真を色鉛筆の絵にする時だけ（お試し合計3枚・サーバーが数える）
   - 画像に描くのは、同じ場所の絵（assets/）・端末の写真・AI の絵（サーバーから受け取って端末に置いたもの）だけ（外の画像は書き出せない）
   - 家族の名前・メモ・評価・撮影日時は描かない
   判定は純粋な関数（Node のテストでも使う）、画面はその下。 */
(function (root) {
  const pad = (n) => String(n).padStart(2, "0");
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const addDays = (date, n) => { const d = new Date(`${date}T12:00:00`); d.setDate(d.getDate() + n); return iso(d); };
  const dayOf = (e) => String(e?.cookedAt || "").slice(0, 10);
  const validDay = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s);
  const between = (a, b) => Math.round((Date.parse(`${b}T12:00:00`) - Date.parse(`${a}T12:00:00`)) / 86400000);

  // 期間：今週はレシートと同じ（金〜日は今週、月〜木は先週）。1か月は暦の月（今月）。2026年は暦の年（今日まで）。
  // 暦の月。back＝さかのぼる月の数（0＝今月で、今日まで。前の月は末日まで）。last はカレンダーに並べる最後の日
  function monthPeriod(now, back = 0) {
    const [y, m] = now.split("-").map(Number);
    const d = new Date(y, m - 1 - Math.max(0, back), 1, 12);
    const Y = d.getFullYear(), M = d.getMonth() + 1;
    const last = `${Y}-${pad(M)}-${pad(new Date(Y, M, 0, 12).getDate())}`;
    const label = Y === y ? `${M}月` : `${Y}年${M}月`;
    return { key: "month", start: `${Y}-${pad(M)}-01`, end: back > 0 ? last : now, last, title: `${label}のわたしの食卓`, chip: label };
  }
  function periods(now, monthBack = 0) {
    const d = new Date(`${now}T12:00:00`).getDay();
    const monday = addDays(now, -((d + 6) % 7));
    const week = d >= 5 || d === 0 ? { start: monday, end: now, word: "今週" } : { start: addDays(monday, -7), end: addDays(monday, -1), word: "先週" };
    const y = now.slice(0, 4);
    return [
      { key: "year", start: `${y}-01-01`, end: now, title: `${y}年のわたしの食卓`, chip: `${y}年` },
      monthPeriod(now, monthBack),
      { key: "week", start: week.start, end: week.end, title: `${week.word}の夜ごはん`, chip: week.word },
    ];
  }
  // 期間の記録（デモ・日付のないものは除く。同じ記録は1回だけ）
  function records(evaluations, period) {
    const seen = new Set();
    return (evaluations || []).filter((e) => {
      const day = dayOf(e);
      if (!e || !validDay(day) || String(e.id || "").startsWith("demo-") || day < period.start || day > period.end) return false;
      const k = e.id || `${day}|${e.recipeId}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }
  // 料理（親）の名前でまとめる鍵：同じ料理の別の作り方も「はじめて」にしない
  const dishKey = (r, e) => String(r?.dish || r?.title || e?.recipeTitle || e?.recipeId || "").replace(/\s+/g, "");
  const VEG = /野菜|きのこ/;

  // まとめ。recipeOf(e) → レシピ、lovers(recipe) → 「明日でも／毎週」の人数（いちばん新しい評価）、members → 評価する人の数
  function summarize({ evaluations = [], period, recipeOf = () => null, lovers = () => 0, members = 1 } = {}) {
    const list = records(evaluations, period).sort((a, b) => String(b.cookedAt).localeCompare(String(a.cookedAt)));
    const before = (evaluations || []).filter((e) => e && validDay(dayOf(e)) && dayOf(e) < period.start && !String(e.id || "").startsWith("demo-"));
    const pastKeys = new Set(before.map((e) => dishKey(recipeOf(e), e)));
    const items = new Map();
    for (const e of list) {
      const r = recipeOf(e) || { id: e.recipeId, title: e.recipeTitle || "", ingredients: [] };
      const k = e.recipeId || dishKey(r, e);
      const it = items.get(k) || { key: k, recipe: r, records: [], times: 0, love: lovers(r), photo: "" };
      it.records.push(e); it.times += 1;
      if (!it.photo && typeof e.photo === "string" && e.photo.startsWith("data:image/")) it.photo = e.id;
      items.set(k, it);
    }
    const all = [...items.values()];
    const days = new Set(list.map(dayOf)).size;
    const firstKeys = new Set(all.filter((it) => !pastKeys.has(dishKey(it.recipe, it.records[0]))).map((it) => dishKey(it.recipe, it.records[0])));
    // おかえり：期間の中で、前に作った日から28日以上あいて戻ってきた料理（いちばん長くあいたもの）
    let welcome = null;
    for (const it of all) {
      const mine = (evaluations || []).filter((e) => e && (e.recipeId === it.key || dishKey(recipeOf(e), e) === dishKey(it.recipe, it.records[0])) && validDay(dayOf(e))).map(dayOf).sort();
      for (let i = 1; i < mine.length; i++) {
        const gap = between(mine[i - 1], mine[i]);
        if (mine[i] >= period.start && mine[i] <= period.end && gap >= 28 && (!welcome || gap > welcome.days)) welcome = { title: it.recipe.title, days: gap };
      }
    }
    const minutes = (r) => Number(r?.minutes ?? r?.planning?.minutes ?? r?.time);
    const quick = list.filter((e) => { const m = minutes(recipeOf(e)); return m > 0 && m <= 15; }).length;
    const veg = new Set();
    for (const it of all) for (const i of it.recipe.ingredients || []) {
      const name = Array.isArray(i) ? i[0] : i?.name, cat = Array.isArray(i) ? i[2] : i?.category;
      if (name && VEG.test(String(cat || ""))) veg.add(String(name).replace(/[（(].*$/, ""));
    }
    const loved = all.filter((it) => it.love > 0);
    const together = members >= 2 ? all.filter((it) => it.love >= members).length : 0;
    return { count: list.length, days, kinds: all.length, items: all, firstTimes: firstKeys.size, welcome, quick, veg: veg.size, loved: loved.length, together, empty: !list.length };
  }
  // 表紙のおすすめ：今週＝また食べたい → 新しい順／1か月＝作った回数／2026年＝また食べたい × 回数
  function recommend(periodKey, items) {
    const list = [...(items || [])];
    if (!list.length) return null;
    const score = { week: (it) => it.love * 10 + it.times, month: (it) => it.times * 10 + it.love, year: (it) => it.love * 3 + it.times * 2 }[periodKey] || ((it) => it.times);
    // 写真がある料理を少しだけ先に（自分の食卓らしさ）
    return list.map((it, i) => ({ it, s: score(it) + (it.photo ? 0.5 : 0) - i * 0.001 })).sort((a, b) => b.s - a.s)[0].it;
  }
  // ひとこと（1行）。期間ごとに先に見る種類を変える。どれも「家庭的な一面」：がんばりだけでなく上手に手を抜くことも
  function phrase(periodKey, s, { solo = true } = {}) {
    if (!s || s.empty) return "";
    const c = {
      welcome: s.welcome && `おかえり、${s.welcome.title}。${s.welcome.days >= 56 ? `${Math.round(s.welcome.days / 7)}週間` : `${s.welcome.days}日`}ぶり`,
      together: !solo && s.together >= 1 && `ふたりの「また食べたい」が${s.together}皿`,
      loved: s.loved >= 2 && `「また食べたい」が${s.loved}皿`,
      quick: s.quick >= 2 && `15分ごはんに助けられた夜が${s.quick}回`,
      first: s.firstTimes >= 2 && `はじめての料理に${s.firstTimes}回`,
      veg: s.veg >= 5 && `${s.veg}種類の野菜を使いました`,
    };
    const order = { week: ["together", "quick", "loved", "welcome", "first", "veg"], month: ["welcome", "first", "together", "quick", "loved", "veg"], year: ["together", "first", "welcome", "veg", "loved", "quick"] }[periodKey] || ["first"];
    for (const k of order) if (c[k]) return c[k];
    return s.count === 1 ? "この一皿から、わたしの食卓" : `${s.count}回の夜ごはん、おつかれさま`;
  }
  // 📅 カレンダー（日曜始まり。いまの「わたしの食卓」のカレンダーと同じ）。月の頭の空きは null。今日より先の日は later
  function calendarDays(period, evaluations) {
    const byDay = new Map();
    for (const e of records(evaluations, period)) byDay.set(dayOf(e), [...(byDay.get(dayOf(e)) || []), e]);
    const last = period.last || period.end;
    const lead = new Date(`${period.start}T12:00:00`).getDay();
    return [...Array(lead).fill(null), ...Array.from({ length: between(period.start, last) + 1 }, (_, i) => {
      const date = addDays(period.start, i);
      return { date, day: i + 1, later: date > period.end, recs: byDay.get(date) || [] };
    })];
  }
  // 作ったレシピの一覧（はじめて作った日の順。同じレシピは1行にして日付を並べる）。動画の URL は http(s) のものだけ
  const safeUrl = (u) => { const t = String(u || "").trim(); return /^https?:\/\/\S+$/i.test(t) ? t : ""; };
  function recipeList(s) {
    return (s?.items || []).map((it) => ({
      title: String(it.recipe?.title || it.records[0]?.recipeTitle || "わが家の一皿"),
      author: String(it.recipe?.author || "").trim(),
      url: safeUrl(it.recipe?.videoUrl),
      days: [...new Set(it.records.map(dayOf))].sort(),
      first: it.records[0]?.id || "",
    })).sort((a, b) => a.days[0].localeCompare(b.days[0]));
  }
  // 作っていない週の行は消す（残った週だけを大きく並べる。2026-12-10 のユーザーの判断）
  function calendarWeeks(cells) {
    const weeks = [];
    for (let i = 0; i < (cells || []).length; i += 7) {
      const w = cells.slice(i, i + 7);
      while (w.length < 7) w.push(null);
      if (w.some((c) => c && c.recs.length)) weeks.push(w);
    }
    return weeks;
  }
  // 専用ページに送る日ごとの料理（同じ日の同じレシピは1つ。絵は画面の側で足す）。家族の名前・メモ・評価は入れない
  function pageDays(cells, recipeOf = () => null) {
    return (cells || []).filter((c) => c && c.recs.length).map((c) => {
      const seen = new Set();
      const items = [];
      for (const e of c.recs) {
        const r = recipeOf(e) || {};
        const k = e.recipeId || r.title;
        if (seen.has(k) || items.length >= 4) continue;
        seen.add(k);
        items.push({ record: e, recipe: r, title: String(r.title || e.recipeTitle || "わが家の一皿"), url: safeUrl(r.videoUrl), author: String(r.author || "").trim() });
      }
      return { date: c.date, items };
    });
  }
  const numbers = (s) => (s && !s.empty ? `${s.count}皿・${s.kinds}種類` : "");
  // 共通の色鉛筆の絵（最初から入っている48品。assets/illust/<id>.webp）
  const SHARED = new Set(Array.from({ length: 48 }, (_, i) => `starter-${51 + i}`));
  const sharedIllust = (recipe) => { const id = [recipe?.id, recipe?.starterId].find((x) => SHARED.has(String(x || ""))); return id ? `assets/illust/${id}.webp` : ""; };
  // できた画像を使ってよいのは、いまの選び方（期間・表紙・絵・料理名）で作った画像の時だけ（選び直した直後に古い画像を出さない。Codex review #275）
  const outReady = (out, key, busy = "") => !!(out && out.url && out.file && key && out.key === key && !busy);
  const api = { periods, monthPeriod, calendarDays, calendarWeeks, pageDays, recipeList, records, summarize, recommend, phrase, numbers, sharedIllust, outReady };
  root.TableReview = api;
  if (typeof module !== "undefined") module.exports = api;
})(globalThis);

/* ---- 画面（ブラウザのみ） ---- */
let reviewView = null; // { period, cover（記録ID）, art: "pencil"|"photo"|"app", showName, busy, error, monthBack（さかのぼる月）, form: "calendar"|"cover"（月の時の形）, calArt: "photo"|"art" }
let reviewTrial = null; // サーバーの { used, total, left, paused }
let reviewOut = { key: "", file: null, url: "" };
let reviewBuilding = ""; // いま作っている画像の鍵（同じものを二重に作らない）
const ILLUST_STORE = "ripigochi-illust";
// 作った絵は、開いている間はメモリにも持つ（端末の保存がいっぱいで書けなくても、その場で共有・保存できるように。Codex review #275）
const illustMemo = {};
const illustCache = () => { let saved = {}; try { saved = JSON.parse(localStorage.getItem(ILLUST_STORE) || "{}") || {}; } catch {} return { ...saved, ...illustMemo }; };
function saveIllust(recordId, dataUrl) {
  // 作った絵は端末だけに置く（同期しない）。古いものから消して6枚まで（容量を食わないように）。
  illustMemo[recordId] = { url: dataUrl, at: Date.now() };
  const keep = Object.entries(illustCache()).sort((a, b) => b[1].at - a[1].at);
  // 入りきらない時は、古い絵から減らしてもう一度（新しい絵はメモリにあるので消えない）
  for (let n = 6; n >= 1; n--) {
    try { localStorage.setItem(ILLUST_STORE, JSON.stringify(Object.fromEntries(keep.slice(0, n)))); return true; } catch {}
  }
  return false;
}
const reviewRecipeOf = (e) => recipeById(e.recipeId) || Lifestyle.curated.find((c) => c.id === e.recipeId) || { id: e.recipeId, title: e.recipeTitle || "わが家の一皿", ingredients: [] };
function reviewData() {
  const ps = TableReview.periods(today(), reviewView.monthBack || 0);
  const period = ps.find((p) => p.key === reviewView.period) || ps[0];
  const names = typeof raterNames === "function" ? raterNames() : [];
  const lovers = (r) => Object.values(recipeRatings(r)).filter((c) => c === "weekly" || c === "tomorrow").length;
  const s = TableReview.summarize({ evaluations: state.evaluations, period, recipeOf: reviewRecipeOf, lovers, members: Math.max(1, names.length) });
  const cover = s.items.find((it) => it.records.some((e) => e.id === reviewView.cover)) || TableReview.recommend(period.key, s.items);
  return { ps, period, s, cover, solo: names.length < 2 };
}
// 月の時は 📅 カレンダー（日ごとの絵と料理名＋動画のリンクの一覧）も選べる
const reviewIsCal = () => !!reviewView && reviewView.period === "month" && reviewView.form === "calendar";
// いちばん古い記録の月まで、さかのぼれる
function reviewMonthMax() {
  const days = (state.evaluations || []).filter((e) => !String(e.id || "").startsWith("demo-")).map((e) => String(e.cookedAt || "").slice(0, 7)).filter((m) => /^\d{4}-\d{2}$/.test(m)).sort();
  if (!days.length) return 0;
  const [y, m] = today().split("-").map(Number), [y0, m0] = days[0].split("-").map(Number);
  return Math.max(0, (y - y0) * 12 + (m - m0));
}
const recordOf = (id) => state.evaluations.find((e) => e.id === id);
// 表紙の絵の候補：AI の色鉛筆（作った絵）・共通の色鉛筆・写真・アプリの絵
function coverArts(cover) {
  if (!cover) return {};
  const photoRec = cover.records.find((e) => isDataPhoto(e.photo));
  const made = cover.records.map((e) => illustCache()[e.id]).find(Boolean);
  return {
    illust: made?.url || "",
    shared: TableReview.sharedIllust(cover.recipe),
    photo: photoRec?.photo || "",
    photoId: photoRec?.id || "",
    app: appArt(cover.recipe),
  };
}
// 同じ場所のアプリの絵（ない時は主食ごとの絵）
function appArt(recipe) {
  const app = cardImageInfo(recipe).url;
  const t = Lifestyle.traits(recipe || {});
  return /^assets\//.test(app) && !/photo-unavailable/.test(app) ? app : `assets/dishes/fallback-${{ rice: "rice", noodle: "noodle", bread: "bread" }[t.staple] || "okazu"}.webp`;
}
// カレンダーのマスの絵：📷 写真 ＝ その日の写真 → 色鉛筆 → アプリの絵／🖼 絵 ＝ 写真は使わない
function calArt(e, recipe) {
  if (reviewView?.calArt !== "art" && isDataPhoto(e.photo)) return e.photo;
  return illustCache()[e.id]?.url || TableReview.sharedIllust(recipe) || appArt(recipe);
}
function chosenArt(arts) {
  const art = reviewView.art;
  if (art === "photo" && arts.photo) return { src: arts.photo, ai: false };
  if (art === "app") return { src: arts.app, ai: false };
  if (arts.illust) return { src: arts.illust, ai: true };
  if (arts.shared) return { src: arts.shared, ai: true };
  if (arts.photo) return { src: arts.photo, ai: false };
  return { src: arts.app, ai: false };
}
function openTableReview() {
  // ふりかえりで前の月を見ている時は、その月から
  const back = typeof reflMonth === "number" && reflMonth < 0 ? -reflMonth : 0;
  reviewView = { period: back ? "month" : "year", cover: "", art: "pencil", showName: true, busy: "", error: "", monthBack: back, form: "calendar", calArt: "photo", pagePhotos: false };
  reviewOut = { key: "", file: null, url: "" }; reviewBuilding = "";
  if (API_BASE_URL && typeof ticketHeaders === "function") {
    fetch(`${API_BASE_URL}/api/illust`, { headers: ticketHeaders() }).then((r) => (r.ok ? r.json() : null)).then((v) => { if (v && reviewView) { reviewTrial = v; render(); } }).catch(() => {});
  }
}
function closeTableReview() {
  if (reviewOut.url) URL.revokeObjectURL(reviewOut.url);
  reviewView = null; reviewOut = { key: "", file: null, url: "" }; reviewBuilding = "";
  document.body?.classList?.remove("has-sheet");
}
function renderTableReview() {
  if (!reviewView) return "";
  if (reviewView.viewing) return renderReviewPageViewer();
  const { ps, period, s, cover, solo } = reviewData();
  const chips = ps.map((p) => `<button type="button" class="chip-button" data-action="review-period" data-period="${p.key}" aria-pressed="${p.key === period.key}">${escapeHtml(p.key === "month" ? "月" : p.chip)}</button>`).join("");
  const monthBar = period.key === "month" ? `<div class="month-nav tr-month"><button type="button" class="round-icon" data-action="review-month" data-delta="1" aria-label="前の月" ${(reviewView.monthBack || 0) >= reviewMonthMax() ? "disabled" : ""}>‹</button><strong>${escapeHtml(period.chip)}</strong><button type="button" class="round-icon" data-action="review-month" data-delta="-1" aria-label="次の月" ${reviewView.monthBack ? "" : "disabled"}>›</button></div>
    <div class="tr-arts" role="group" aria-label="形"><button type="button" class="chip-button" data-action="review-form" data-form="calendar" aria-pressed="${reviewIsCal()}">📅 カレンダー</button><button type="button" class="chip-button" data-action="review-form" data-form="cover" aria-pressed="${!reviewIsCal()}">🖼 表紙の一皿</button></div>` : "";
  let body;
  if (s.empty) {
    body = `<div class="tr-empty">${yohaku("bowl")}<p>この期間の記録は、まだありません。</p><p class="muted small">「作った」を押すと、ここで1枚にできます。</p></div>`;
  } else if (reviewIsCal()) {
    body = renderReviewCalendar(period, s);
  } else {
    const arts = coverArts(cover);
    const thumbs = s.items.slice(0, 12).map((it) => {
      const id = it.records[0].id;
      const on = it === cover;
      return `<button type="button" class="tr-pick" data-action="review-cover" data-id="${escapeAttr(id)}" aria-pressed="${on}" aria-label="${escapeAttr(`${it.recipe.title}を表紙にする`)}">${isDataPhoto(recordOf(it.photo)?.photo) ? `<img src="${escapeAttr(recordOf(it.photo).photo)}" alt="">` : dishTile(it.recipe)}</button>`;
    }).join("");
    const left = reviewTrial ? reviewTrial.left : null;
    const canDraw = !!(API_BASE_URL && arts.photo && !arts.illust && (left === null || left > 0) && !reviewTrial?.paused);
    const artBtn = (key, label, ok) => (ok ? `<button type="button" class="chip-button" data-action="review-art" data-art="${key}" aria-pressed="${reviewView.art === key}">${label}</button>` : "");
    const drawBtn = canDraw && !reviewView.busy ? `<button type="button" class="primary-button tr-draw" data-action="review-draw">🖍 写真を色鉛筆に${left !== null ? `（お試し のこり${left}枚）` : ""}</button>` : "";
    const used = arts.photo && !arts.illust && left === 0 ? `<p class="muted small">色鉛筆のお試し（${reviewTrial.total}枚）は使い切りました。写真・アプリの絵で作れます。</p>` : "";
    const ready = reviewReady();
    body = `<p class="tr-label">表紙の一皿</p><div class="tr-picks">${thumbs}</div>
      <div class="tr-arts" role="group" aria-label="絵">${artBtn("pencil", "🖍 色鉛筆", arts.illust || arts.shared)}${artBtn("photo", "📷 写真", arts.photo)}${artBtn("app", "🖼 アプリの絵", true)}<label class="tr-name"><input type="checkbox" data-action="review-name" ${reviewView.showName ? "checked" : ""}> 料理名</label></div>
      ${drawBtn}${used}
      <div class="tr-preview">${reviewView.busy === "drawing" ? `<div class="tr-wait">${yohaku("wait")}<p>色鉛筆で描いています…</p><small>10〜20秒ほど</small></div>` : ready ? `<img src="${escapeAttr(reviewOut.url)}" alt="${escapeAttr(`${period.title}の画像`)}">` : `<div class="tr-wait"><p>画像を作っています…</p></div>`}</div>
      ${reviewView.error ? `<p class="tr-error" role="alert">${escapeHtml(reviewView.error)}</p>` : ""}
      <div class="tr-actions"><button type="button" class="primary-button" data-action="review-share" ${ready ? "" : "disabled"}>📤 シェア</button><button type="button" class="secondary-button" data-action="review-save" ${ready ? "" : "disabled"}>⬇ 保存</button><button type="button" class="text-button" data-action="review-copy">🔗 文をコピー</button></div>
      <p class="muted small">家族の名前・メモ・評価は画像に入りません。</p>`;
    queueMicrotask(() => buildReviewImage().catch(() => {}));
  }
  return `<div class="tr-overlay" role="dialog" aria-modal="true" aria-label="わたしの食卓レビュー"><div class="tr-backdrop" data-action="review-close"></div><section class="tr-sheet">
    <header class="tr-head"><h3>📮 わたしの食卓レビュー</h3><button type="button" class="round-icon" data-action="review-close" aria-label="閉じる">×</button></header>
    <div class="tr-periods" role="group" aria-label="期間">${chips}</div>${monthBar}${body}</section></div>`;
}
// ---- 🌐 月の専用ページ（2026-12-10 のユーザーの判断：長い文を送りつけない。URL は推測できない16文字・写真は選んだ時だけ）
const PAGE_STORE = "ripigochi-month-pages";
const reviewPages = () => { try { return JSON.parse(localStorage.getItem(PAGE_STORE) || "{}") || {}; } catch { return {}; } };
const reviewPageOf = (period) => { const p = reviewPages()[period?.start?.slice(0, 7)]; return p && /^[A-Za-z0-9]{16}$/.test(String(p.id || "")) ? p : null; };
function setReviewPage(month, page) {
  const all = reviewPages();
  if (page) all[month] = page; else delete all[month];
  try { localStorage.setItem(PAGE_STORE, JSON.stringify(all)); } catch {}
}
const reviewPageUrl = (id) => { try { return new URL(`m/?id=${id}`, location.href.split(/[?#]/)[0].replace(/[^/]*$/, "")).href; } catch { return `https://165cm.github.io/matagochi/m/?id=${id}`; } };
function renderReviewPage(period) {
  if (!API_BASE_URL) return "";
  const page = reviewPageOf(period);
  const busy = reviewView.busy === "page";
  if (!page) {
    return `<div class="tr-page"><p class="tr-page-title">🌐 URL で見せる</p><p class="muted small">カレンダーと、レシピの動画のリンク・家族の評価（名前なし）をまとめた専用ページを作ります。URL を知っている人だけが見られます（検索には出ません）。</p>
      <label class="tr-name"><input type="checkbox" data-action="review-page-photos" ${reviewView.pagePhotos ? "checked" : ""}> 📷 自分で撮った写真ものせる</label>
      <button type="button" class="primary-button" data-action="review-page-make" ${busy ? "disabled" : ""}>${busy ? "作っています…" : "🌐 ページを作る"}</button></div>`;
  }
  const url = reviewPageUrl(page.id);
  return `<div class="tr-page"><p class="tr-page-title">🌐 公開中のページ${page.photos ? "（写真あり）" : ""}</p><input id="tr-page-url" class="tr-page-url" type="text" readonly value="${escapeAttr(url)}" aria-label="ページの URL" data-action="review-page-select">
    <div class="tr-actions"><button type="button" class="primary-button" data-action="review-page-share">📤 URL を送る</button><button type="button" class="secondary-button" data-action="review-page-copy">📋 コピー</button><button type="button" class="secondary-button" data-action="review-page-view">👀 ページを見る</button></div>
    <div class="tr-actions"><button type="button" class="secondary-button" data-action="review-page-make" ${busy ? "disabled" : ""}>${busy ? "更新しています…" : "🔄 最新にする"}</button><button type="button" class="text-button" data-action="review-page-stop" ${busy ? "disabled" : ""}>公開をやめる</button></div>
    <label class="tr-name"><input type="checkbox" data-action="review-page-photos" ${reviewView.pagePhotos ? "checked" : ""}> 📷 自分で撮った写真ものせる（「最新にする」で反映）</label></div>`;
}
// 家族の評価（次に食べたい頃の種類だけ。名前は送らない。2026-12-10 のユーザーの判断）
const pageRatings = (recipe) => { try { return Object.values(recipeRatings(recipe || {})).filter(Boolean); } catch { return []; } };
// ページの絵は小さくして送る（240px の正方形・WebP）。写真は選んだ時だけ。それ以外は色鉛筆 → 同じ場所のアプリの絵（パスだけ送る）
async function smallImage(src) {
  const im = await loadImg(src);
  const c = document.createElement("canvas"); c.width = c.height = 240;
  const k = Math.max(240 / im.width, 240 / im.height); const w = im.width * k, h = im.height * k;
  c.getContext("2d").drawImage(im, (240 - w) / 2, (240 - h) / 2, w, h);
  const out = c.toDataURL("image/webp", 0.8);
  return out.startsWith("data:image/webp") ? out : c.toDataURL("image/jpeg", 0.8);
}
// 絵の順（2026-12-10 のユーザーの判断）：①「写真ものせる」を選んだ時は自分の写真 ②動画のサムネイル（ページが動画の ID から出す）③色鉛筆 ④アプリの絵
// 画像（canvas）には外の画像を描かないので、ここでは動画の ID だけを送る
async function pageArt(e, recipe, photos) {
  if (photos && isDataPhoto(e.photo)) { try { return { img: await smallImage(e.photo), thumb: "" }; } catch {} }
  const id = typeof youtubeVideoId === "function" ? youtubeVideoId(recipe?.videoUrl || "") : "";
  const thumb = /^[\w-]{11}$/.test(id) ? id : "";
  const data = illustCache()[e.id]?.url || "";
  if (data) { try { return { img: await smallImage(data), thumb }; } catch {} }
  return { img: TableReview.sharedIllust(recipe) || appArt(recipe), thumb };
}
async function makeReviewPage() {
  if (!reviewView || reviewView.busy) return;
  const { period } = reviewData();
  const month = period.start.slice(0, 7), photos = !!reviewView.pagePhotos;
  reviewView.busy = "page"; reviewView.error = ""; render();
  try {
    const days = TableReview.pageDays(TableReview.calendarDays(period, state.evaluations), reviewRecipeOf);
    const body = { month, title: period.title, days: [] };
    for (const d of days) body.days.push({ date: d.date, items: await Promise.all(d.items.map(async (it) => ({ title: it.title, url: it.url, author: it.author, ratings: pageRatings(it.recipe), ...(await pageArt(it.record, it.recipe, photos)) }))) });
    const res = await fetch(`${API_BASE_URL}/api/month-page`, { method: "POST", headers: { "Content-Type": "application/json", ...ticketHeaders() }, body: JSON.stringify(body) });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(out?.error?.message || "ページを作れませんでした。");
    setReviewPage(month, { id: out.id, updatedAt: out.updatedAt, photos });
    showToast("🌐 ページを作りました。「📤 URL を送る」で共有できます");
  } catch (error) {
    if (reviewView) reviewView.error = String(error?.message || "ページを作れませんでした。");
  }
  if (reviewView) { reviewView.busy = ""; render(); }
}
async function stopReviewPage() {
  const { period } = reviewData();
  const month = period.start.slice(0, 7);
  if (!confirm("このページの公開をやめますか？ 送った URL は開けなくなります。")) return;
  reviewView.busy = "page"; render();
  try {
    const res = await fetch(`${API_BASE_URL}/api/month-page/stop`, { method: "POST", headers: { "Content-Type": "application/json", ...ticketHeaders() }, body: JSON.stringify({ month }) });
    if (!res.ok) throw new Error();
    setReviewPage(month, null);
    showToast("公開をやめました");
  } catch { if (reviewView) reviewView.error = "公開をやめられませんでした。時間をおいてお試しください。"; }
  if (reviewView) { reviewView.busy = ""; render(); }
}
async function shareReviewPage() {
  const { period } = reviewData();
  const page = reviewPageOf(period);
  if (!page) return;
  const url = reviewPageUrl(page.id);
  try { if (navigator.share) { await navigator.share({ title: period.title, text: `${period.title} 🍳`, url }); return; } } catch (error) { if (error?.name === "AbortError") return; }
  copyReviewPageUrl();
}
// URL のコピー：クリップボード → 選んでコピー（古い端末）→ どちらもだめなら、URL の欄を選んだ状態にして「長押しでコピー」（2026-12-10：コピーできずに詰む）
async function copyReviewPageUrl() {
  const page = reviewPageOf(reviewData().period);
  if (!page) return;
  const url = reviewPageUrl(page.id);
  try { await navigator.clipboard.writeText(url); showToast("📋 URL をコピーしました"); return; } catch {}
  const box = document.getElementById("tr-page-url");
  try { box?.focus(); box?.select(); box?.setSelectionRange?.(0, url.length); if (document.execCommand?.("copy")) { showToast("📋 URL をコピーしました"); return; } } catch {}
  showToast("URL の欄を長押しして「コピー」を選んでください");
}
// 👀 ページを見る：アプリの中に重ねて開く（ホーム画面のアプリでは、ページへ移ると戻るボタンがなく詰むため。2026-12-10）
function renderReviewPageViewer() {
  const page = reviewPageOf(reviewData().period);
  if (!page) { reviewView.viewing = false; return renderTableReview(); }
  const url = reviewPageUrl(page.id);
  return `<div class="tr-viewer" role="dialog" aria-modal="true" aria-label="公開中のページ"><header class="tr-viewer-bar"><button type="button" class="secondary-button" data-action="review-page-back">‹ 戻る</button><span>公開中のページ</span><button type="button" class="primary-button" data-action="review-page-share">📤 送る</button></header>
    <iframe class="tr-viewer-frame" src="${escapeAttr(`${url}&in=app`)}" title="公開中のページ" referrerpolicy="no-referrer"></iframe></div>`;
}
// 📅 カレンダーの形：画像のプレビュー・共有・専用ページと、作ったレシピの一覧
function renderReviewCalendar(period, s) {
  const ready = reviewReady();
  const artBtn = (key, label) => `<button type="button" class="chip-button" data-action="review-cal-art" data-art="${key}" aria-pressed="${(reviewView.calArt || "photo") === key}">${label}</button>`;
  const md = (d) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;
  const rows = TableReview.recipeList(s).map((r) => {
    const it = s.items.find((x) => x.records.some((e) => e.id === r.first));
    const e = it?.records.find((x) => isDataPhoto(x.photo)) || it?.records[0] || {};
    return `<li><img src="${escapeAttr(calArt(e, it?.recipe))}" alt="" loading="lazy"><div><b>${escapeHtml(r.title)}</b><small>${escapeHtml(r.days.map(md).join("・"))}${r.author ? `／${escapeHtml(r.author)}` : ""}</small></div>${r.url ? `<a class="text-button" href="${escapeAttr(r.url)}" target="_blank" rel="noreferrer">▶ 動画</a>` : ""}</li>`;
  }).join("");
  queueMicrotask(() => buildReviewImage().catch(() => {}));
  return `<div class="tr-arts" role="group" aria-label="絵">${artBtn("photo", "📷 写真を使う")}${artBtn("art", "🖼 絵だけ")}</div>
    <div class="tr-preview">${ready ? `<img src="${escapeAttr(reviewOut.url)}" alt="${escapeAttr(`${period.title}のカレンダー`)}">` : `<div class="tr-wait"><p>画像を作っています…</p></div>`}</div>
    <div class="tr-actions"><button type="button" class="primary-button" data-action="review-share" ${ready ? "" : "disabled"}>📤 シェア</button><button type="button" class="secondary-button" data-action="review-save" ${ready ? "" : "disabled"}>⬇ 保存</button></div>
    ${reviewView.error ? `<p class="tr-error" role="alert">${escapeHtml(reviewView.error)}</p>` : ""}
    ${renderReviewPage(period)}
    <p class="tr-label">作ったレシピ ${s.items.length}品</p>
    <ul class="tr-list">${rows}</ul>
    <p class="muted small">家族の名前・メモは入りません（ページには評価の種類だけ・名前なし）。</p>`;
}
// ---- 画像づくり（1080×1920）。プレビューの時に作っておき、📤 を押したらすぐ共有する（iPhone の Safari は、押してから待つと共有を断る）
const loadImg = (src) => new Promise((ok, ng) => { const im = new Image(); im.onload = () => ok(im); im.onerror = ng; im.decoding = "async"; im.src = src; });
function wrapText(ctx, text, maxWidth) {
  const lines = []; let line = "";
  for (const ch of String(text)) { if (ctx.measureText(line + ch).width > maxWidth && line) { lines.push(line); line = ch; } else line += ch; }
  if (line) lines.push(line);
  return lines.slice(0, 3);
}
function roundRect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
// いまの選び方の鍵（期間・表紙・絵・料理名・ひとこと・数字）
function reviewKey(d = reviewData()) {
  if (!reviewView || !d.cover) return "";
  if (reviewIsCal()) return JSON.stringify(["cal", !!reviewPageOf(d.period), d.period.start, d.period.end, d.period.last, reviewView.calArt, d.s.count, TableReview.calendarDays(d.period, state.evaluations).map((c) => (c ? c.recs.map((e) => { const a = calArt(e, reviewRecipeOf(e)); return `${e.id}:${reviewRecipeOf(e).title}:${a.length}:${a.slice(-24)}`; }).join("|") : ""))]);
  const art = chosenArt(coverArts(d.cover));
  return JSON.stringify([d.period.key, d.period.start, d.period.end, d.cover.key, art.src.length, art.src.slice(-40), reviewView.showName, TableReview.phrase(d.period.key, d.s, { solo: d.solo }), d.s.count, d.s.kinds]);
}
const reviewReady = () => !!reviewView && TableReview.outReady(reviewOut, reviewKey(), reviewView.busy);
const REVIEW_FONT = `"Hiragino Maru Gothic ProN","Hiragino Sans","Noto Sans JP","Yu Gothic",sans-serif`;
// 下：よはく・アプリの名前（検索で見つかる名前）
async function drawReviewFooter(ctx, W, H, font) {
  const yo = await loadImg(`assets/yohaku/happy.webp`).catch(() => null);
  if (yo) ctx.drawImage(yo, 90, H - 260, 170, 170 * (yo.height / yo.width));
  ctx.textAlign = "left"; ctx.fillStyle = "#3b2f25"; ctx.font = `700 60px ${font}`; ctx.fillText("リピごち", 300, H - 170);
  ctx.fillStyle = "#8a7a68"; ctx.font = `400 30px ${font}`; ctx.fillText("「今日なに食べる？」を、過去の食卓から。", 300, H - 118);
}
// 決まった行数に収める（はみ出す時は最後の行を「…」に）
function clipLines(ctx, text, maxWidth, n) {
  const lines = []; let line = "";
  for (const ch of String(text)) { if (ctx.measureText(line + ch).width > maxWidth && line) { lines.push(line); line = ch; } else line += ch; }
  if (line) lines.push(line);
  if (lines.length <= n) return lines;
  let last = lines[n - 1];
  while (last && ctx.measureText(last + "…").width > maxWidth) last = last.slice(0, -1);
  return [...lines.slice(0, n - 1), last + "…"];
}
// 📅 カレンダーの画像（1080×1920）：日曜始まり。作った日のマスに絵と料理名（同じ日に2品以上は「+1」）
async function buildCalendarImage() {
  const d = reviewData();
  const { period, s } = d;
  const key = reviewKey(d);
  if (!key || reviewOut.key === key || reviewBuilding === key) return;
  reviewBuilding = key;
  const W = 1080, H = 1920, font = REVIEW_FONT;
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#fbf6ec"; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#3b2f25"; ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
  ctx.font = `700 64px ${font}`; ctx.fillText(period.title, W / 2, 150);
  ctx.fillStyle = "#8a7a68"; ctx.font = `400 34px ${font}`; ctx.fillText(TableReview.numbers(s), W / 2, 210);
  // 作っていない週の行は消し、残った週でマスを大きくする（2026-12-10 のユーザーの判断）
  const weeks = TableReview.calendarWeeks(TableReview.calendarDays(period, state.evaluations));
  const rows = weeks.length, GX = 24, CW = 147, RH = Math.min(440, Math.floor(1320 / Math.max(1, rows)));
  const TOP = 320 + Math.max(0, Math.floor((1320 - RH * rows) / 2)); // 週が少ない時は、まん中に
  ctx.font = `700 28px ${font}`;
  ["日", "月", "火", "水", "木", "金", "土"].forEach((w, i) => { ctx.fillStyle = i === 0 ? "#b5532f" : i === 6 ? "#4f6f8f" : "#8a7a68"; ctx.fillText(w, GX + CW * i + CW / 2, TOP - 22); });
  const imgs = new Map();
  const imgOf = (src) => { if (!imgs.has(src)) imgs.set(src, loadImg(src).catch(() => null)); return imgs.get(src); };
  const IW = CW - 16, NAME = RH >= 300 ? 24 : 21, LINES = RH >= 300 ? 3 : 2;
  const IH = Math.max(80, Math.min(Math.round(IW * 1.6), RH - 48 - LINES * (NAME + 4) - 14));
  for (let row = 0; row < rows; row++) for (let col = 0; col < 7; col++) {
    const cell = weeks[row][col];
    if (!cell) continue;
    const x = GX + CW * col, y = TOP + RH * row;
    roundRect(ctx, x + 4, y + 4, CW - 8, RH - 8, 18);
    ctx.fillStyle = cell.recs.length ? "#ffffff" : cell.later ? "rgba(239,230,214,.35)" : "#f4ecdf"; ctx.fill();
    ctx.textAlign = "left"; ctx.fillStyle = cell.later ? "#c9bba8" : "#6b5b4b"; ctx.font = `700 26px ${font}`; ctx.fillText(String(cell.day), x + 16, y + 36);
    if (!cell.recs.length) continue;
    const e = cell.recs[0], r = reviewRecipeOf(e);
    const ix = x + (CW - IW) / 2, iy = y + 48;
    const img = (await imgOf(calArt(e, r))) || (await imgOf(appArt(r)));
    ctx.save(); roundRect(ctx, ix, iy, IW, IH, 16); ctx.clip(); ctx.fillStyle = "#efe6d6"; ctx.fillRect(ix, iy, IW, IH);
    if (img) { const k = Math.max(IW / img.width, IH / img.height); const w = img.width * k, h = img.height * k; ctx.drawImage(img, ix + (IW - w) / 2, iy + (IH - h) / 2, w, h); }
    ctx.restore();
    if (cell.recs.length > 1) { ctx.fillStyle = "rgba(59,47,37,.78)"; roundRect(ctx, ix + IW - 48, iy + 6, 42, 30, 15); ctx.fill(); ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.font = `700 21px ${font}`; ctx.fillText(`+${cell.recs.length - 1}`, ix + IW - 27, iy + 28); }
    ctx.textAlign = "center"; ctx.fillStyle = "#3b2f25"; ctx.font = `700 ${NAME}px ${font}`;
    clipLines(ctx, r.title || "わが家の一皿", CW - 14, LINES).forEach((l, j) => ctx.fillText(l, x + CW / 2, iy + IH + NAME + 8 + j * (NAME + 4)));
  }
  ctx.textAlign = "center"; ctx.fillStyle = "#8a7a68"; ctx.font = `400 28px ${font}`;
  ctx.fillText(reviewPageOf(period) ? "レシピの動画は、URL のページから" : "", W / 2, TOP + RH * rows + 44);
  await drawReviewFooter(ctx, W, H, font);
  const blob = await new Promise((ok) => c.toBlob(ok, "image/png"));
  if (reviewBuilding !== key) return; // 作っている間に選び直した
  reviewBuilding = "";
  if (!blob) return;
  if (reviewOut.url) URL.revokeObjectURL(reviewOut.url);
  reviewOut = { key, file: new File([blob], `ripigochi-${period.start.slice(0, 7)}.png`, { type: "image/png" }), url: URL.createObjectURL(blob) };
  if (reviewView) render();
}
async function buildReviewImage() {
  if (!reviewView || reviewView.busy === "drawing") return;
  if (reviewIsCal()) return buildCalendarImage();
  const { period, s, cover, solo } = reviewData();
  if (!cover) return;
  const art = chosenArt(coverArts(cover));
  const line = TableReview.phrase(period.key, s, { solo });
  const key = reviewKey({ period, s, cover, solo });
  if (reviewOut.key === key || reviewBuilding === key) return;
  reviewBuilding = key;
  const W = 1080, H = 1920, font = REVIEW_FONT;
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#fbf6ec"; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#3b2f25"; ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
  ctx.font = `700 64px ${font}`; ctx.fillText(period.title, W / 2, 170);
  ctx.fillStyle = "#8a7a68"; ctx.font = `400 34px ${font}`;
  const first = s.items.flatMap((it) => it.records).map((e) => e.cookedAt.slice(0, 10)).sort()[0] || period.start;
  const range = `${formatDate(period.key === "year" ? first : period.start)}〜${formatDate(period.end)}`;
  ctx.fillText(range, W / 2, 225);
  // 読めなかったら、アプリの絵にする（その時は「AIイラスト」の印も付けない）
  let img, ai = art.ai;
  try { img = await loadImg(art.src); } catch { ai = false; img = await loadImg(coverArts(cover).app).catch(() => null); }
  const S = 900, X = (W - S) / 2, Y = 280;
  ctx.save(); roundRect(ctx, X, Y, S, S, 36); ctx.clip();
  ctx.fillStyle = "#efe6d6"; ctx.fillRect(X, Y, S, S);
  if (img) { const k = Math.max(S / img.width, S / img.height); const w = img.width * k, h = img.height * k; ctx.drawImage(img, X + (S - w) / 2, Y + (S - h) / 2, w, h); }
  ctx.restore();
  if (ai && img) { ctx.fillStyle = "rgba(255,255,255,.82)"; roundRect(ctx, X + S - 180, Y + S - 58, 160, 40, 20); ctx.fill(); ctx.fillStyle = "#6b5b4b"; ctx.font = `400 24px ${font}`; ctx.fillText("AIイラスト", X + S - 100, Y + S - 30); }
  let y = Y + S + 90;
  ctx.fillStyle = "#3b2f25";
  if (reviewView.showName && cover.recipe.title) { ctx.font = `700 50px ${font}`; for (const l of wrapText(ctx, cover.recipe.title, 900).slice(0, 2)) { ctx.fillText(l, W / 2, y); y += 64; } y += 20; }
  ctx.font = `700 56px ${font}`; ctx.fillStyle = "#b5532f";
  for (const l of wrapText(ctx, line, 940)) { ctx.fillText(l, W / 2, y); y += 74; }
  ctx.fillStyle = "#8a7a68"; ctx.font = `400 38px ${font}`; ctx.fillText(TableReview.numbers(s), W / 2, y + 10);
  await drawReviewFooter(ctx, W, H, font);
  const blob = await new Promise((ok) => c.toBlob(ok, "image/png"));
  if (reviewBuilding !== key) return; // 作っている間に選び直した
  reviewBuilding = "";
  if (!blob) return;
  if (reviewOut.url) URL.revokeObjectURL(reviewOut.url);
  reviewOut = { key, file: new File([blob], `ripigochi-${period.key}.png`, { type: "image/png" }), url: URL.createObjectURL(blob) };
  if (reviewView) render();
}
const reviewLink = () => { try { return new URL("lp/?from=review", location.href.split(/[?#]/)[0].replace(/[^/]*$/, "")).href; } catch { return "https://165cm.github.io/matagochi/lp/?from=review"; } };
// 投稿の文は短く（長い一覧は送らない。2026-12-10 のユーザーの判断）。専用ページがあれば、その URL
const reviewText = () => { const { period } = reviewData(); const page = reviewIsCal() && reviewPageOf(period); return page ? `${period.title} 🍳\n${reviewPageUrl(page.id)}\n#リピごち` : `${period.title} 🍳\n#リピごち\n${reviewLink()}`; };
// 写真を縮めて送る（1MB 以下・1024px）
async function photoForIllust(dataUrl) {
  const im = await loadImg(dataUrl);
  const k = Math.min(1, 1024 / Math.max(im.width, im.height));
  const c = document.createElement("canvas"); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
  c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.85).split(",")[1];
}
async function drawIllustForCover() {
  const { cover } = reviewData();
  const arts = coverArts(cover);
  if (!arts.photo || reviewView.busy) return;
  reviewView.busy = "drawing"; reviewView.error = ""; render();
  try {
    const res = await fetch(`${API_BASE_URL}/api/illust`, { method: "POST", headers: { "Content-Type": "application/json", ...ticketHeaders() }, body: JSON.stringify({ image: { mimeType: "image/jpeg", data: await photoForIllust(arts.photo) }, dish: cover.recipe.title || "" }) });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body?.error?.message || "イラストを描けませんでした。");
    // 受け取った絵は小さくして端末に置く（800px の WebP）
    const im = await loadImg(`data:${body.image.mimeType};base64,${body.image.data}`);
    const c = document.createElement("canvas"); c.width = c.height = Math.min(800, im.width);
    c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
    saveIllust(arts.photoId, c.toDataURL("image/webp", 0.86));
    reviewTrial = { ...(reviewTrial || {}), left: body.left, total: body.total };
    if (reviewView) reviewView.art = "pencil";
  } catch (error) {
    if (reviewView) reviewView.error = String(error?.message || "イラストを描けませんでした。");
  }
  if (reviewView) { reviewView.busy = ""; render(); }
}
async function shareReview() {
  if (!reviewReady()) return;
  const file = reviewOut.file;
  const data = { files: [file], text: reviewText() };
  try {
    if (navigator.canShare?.({ files: [file] })) { await navigator.share(data); return; }
  } catch (error) { if (error?.name === "AbortError") return; }
  saveReview();
}
function saveReview() {
  if (!reviewReady()) return;
  const a = document.createElement("a");
  a.href = reviewOut.url; a.download = reviewOut.file?.name || "ripigochi.png"; a.target = "_blank"; a.rel = "noopener";
  document.body.appendChild(a); a.click(); a.remove();
  showToast("保存できない時は、画像を長押しして「写真に保存」");
}
function handleTableReviewAction(action, data) {
  if (action === "review-open") { openTableReview(); render(); return true; }
  if (!reviewView) return false;
  if (action === "review-close") { closeTableReview(); render(); return true; }
  if (action === "review-period") { reviewView.period = data.period; reviewView.cover = ""; reviewView.error = ""; render(); return true; }
  if (action === "review-month") { reviewView.monthBack = Math.min(reviewMonthMax(), Math.max(0, (reviewView.monthBack || 0) + Number(data.delta || 0))); reviewView.cover = ""; reviewView.error = ""; render(); return true; }
  if (action === "review-form") { reviewView.form = data.form === "cover" ? "cover" : "calendar"; render(); return true; }
  if (action === "review-page-make") { makeReviewPage(); return true; }
  if (action === "review-page-stop") { stopReviewPage(); return true; }
  if (action === "review-page-share") { shareReviewPage(); return true; }
  if (action === "review-page-copy") { copyReviewPageUrl(); return true; }
  if (action === "review-page-select") { try { document.getElementById("tr-page-url")?.select(); } catch {} return true; }
  if (action === "review-page-view") { reviewView.viewing = true; render(); return true; }
  if (action === "review-page-back") { reviewView.viewing = false; render(); return true; }
  if (action === "review-page-photos") { reviewView.pagePhotos = !reviewView.pagePhotos; render(); return true; }
  if (action === "review-cal-art") { reviewView.calArt = data.art === "art" ? "art" : "photo"; render(); return true; }
  if (action === "review-cover") { reviewView.cover = data.id; reviewView.error = ""; render(); return true; }
  if (action === "review-art") { reviewView.art = data.art; render(); return true; }
  if (action === "review-name") { reviewView.showName = !reviewView.showName; render(); return true; }
  if (action === "review-draw") { drawIllustForCover(); return true; }
  if (action === "review-share") { shareReview(); return true; }
  if (action === "review-save") { saveReview(); return true; }
  if (action === "review-copy") {
    navigator.clipboard?.writeText(reviewText()).then(() => showToast("📋 コピーしました。投稿に貼ってください"), () => showToast("コピーできませんでした"));
    return true;
  }
  return false;
}
// Esc で閉じる（開いている時だけ）
if (typeof document !== "undefined") document.addEventListener?.("keydown", (ev) => { if (ev.key === "Escape" && reviewView) { if (reviewView.viewing) reviewView.viewing = false; else closeTableReview(); render(); } });
