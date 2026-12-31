/* 無料とリピごちプラスの出し分け（2026-11-15 の作り直し。正本は docs/FREE_PAID_BOUNDARY.md・APP_MAP §74）。
   決済（Stripe）と一緒に本番で有効にする（GATING_LIVE）。それまでは ?paywall=1 のプレビューの時だけ効く。?plus=on で、この端末をプラス扱いにできる（試す用）。
   ・無料：毎日「今夜の1品」を決められる（今日は決してロックしない）。候補の入れ替えの回数は制限しない
   ・プラス：まとめて決める（明日から先の日）・まとめ買いの買い物リスト・食材の使い回し
   ・無料でも、明日から先の献立と買い物リストはチラ見せする（ぼかさない）。決める操作だけプラス
   ・決めた日・作った日はロックしない（お試し中に決めた分もそのまま）
   ・プラスは、同期している家族みんなで使える（決済と一緒に、サーバーの状態を state.plus に入れる）
   ・お休み週：4週プランは課金を止めて自動で再開（期限が1週のびる）。年額は次の更新で割引（10週分まで）。連続3週まで・1年で14週まで */
const GATING_LIVE = false;
let gatingOverride = null; // テスト用
function gatingOn() {
  if (gatingOverride !== null) return gatingOverride;
  return GATING_LIVE || paywallPreview();
}
function plusActive() {
  try {
    const q = new URLSearchParams(globalThis.location?.search || "").get("plus");
    if (q === "on" || q === "off") localStorage.setItem("ripigochi-plus", q);
    if (localStorage.getItem("ripigochi-plus") === "on") return true;
  } catch {}
  const until = plusUntil();
  return !!until && until >= today();
}
// お試しの終わり：ログインしていればサーバーの日（本人ごとに1回・延長も。APP_MAP §75）、なければ端末で始めた日から。
// サーバーのお試しは、ログインしている本人のものだけ使う（ログアウト・別のアカウントでは使わない。Codex review #250）
const trialServerMine = () => { const t = state.trialServer; return t && typeof authToken === "function" && authToken() && typeof account !== "undefined" && account?.email && t.email === account.email ? t : null; };
const trialEnd = () => trialServerMine()?.end || (state.trialFrom ? trialPlan(state.trialFrom).end : "");
const inTrial = (date = today()) => !state.trialFrom || date <= trialEnd();
const weekStartOf = (date) => addDays(date, -((dow(date) + 6) % 7));
const takenSlot = (slot) => slot?.status === "confirmed" || slot?.status === "cooked";
// この献立の中でロックする日（Set）：無料（お試しのあと）は、今日より先の、まだ決めていない日。
function lockedDates(plan = dailyPlan()) {
  const locked = new Set();
  if (!gatingOn() || plusActive()) return locked;
  for (const d of plan) {
    if (d.date <= today() || d.off || d.prestart || inTrial(d.date) || takenSlot(d.slot) || d.slot?.status === "off") continue;
    locked.add(d.date);
  }
  return locked;
}
const isLocked = (date, plan) => lockedDates(plan).has(date);
// 以前の「週3日」の選び直し（state.freePicks）は使わない。古い保存データを読めるように、形だけ残す。
function normalizeFreePicks(raw) {
  if (!raw || typeof raw !== "object") return {};
  return Object.fromEntries(Object.entries(raw).filter(([k, v]) => /^\d{4}-\d{2}-\d{2}$/.test(k) && Array.isArray(v)).map(([k, v]) => [k, v.filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).slice(0, 3)]));
}
// ── 表示（文字は最小限。説明はⓘに入れる）
const LOCK_TITLE = "🔒 今夜はプラスの日";
const WD_SHORT = ["日", "月", "火", "水", "木", "金", "土"];
// チラ見せのカード：料理の写真と名前は見せる。決める操作の代わりに「✨ まとめて決めるならプラス」。
function renderPeekCard(day) {
  const recipe = day.candidate?.recipe;
  const dateLabel = `${formatDate(day.date)}（${weekdayLabel(day.date)}）`;
  if (!recipe) return "";
  return `<article class="plan-card is-dish is-peek"><div class="plan-photo">${dishTile(recipe)}<i class="peek-lock" aria-hidden="true">🔒</i></div><div class="plan-body"><p class="plan-date">${dateLabel}${recipe.planning?.minutes ? ` · ⏱ ${recipe.planning.minutes}分` : ""}</p><strong class="plan-title">${escapeHtml(recipe.title)}</strong><button type="button" class="text-button peek-plus" data-action="life-plus-open" data-from="locked" aria-label="${escapeAttr(dateLabel)}も決める（リピごちプラス）">✨ プラスで決める</button></div></article>`;
}
// 買い物タブのチラ見せ：この先の献立（ロックの日）で買う物の名前だけ。数量・売り場・チェックはプラス。
function lockedShoppingPeek(plan = dailyPlan()) {
  const locks = lockedDates(plan);
  if (!locks.size) return null;
  const names = new Map();
  for (const d of plan) {
    if (!locks.has(d.date)) continue;
    for (const i of d.candidate?.recipe?.ingredients || []) {
      if (!i?.name || Lifestyle.keeps(i)) continue;
      const name = i.name.replace(/[（(].*$/, "") || i.name;
      const k = Lifestyle.key(name);
      if (!names.has(k)) names.set(k, name);
    }
  }
  return { days: locks.size, names: [...names.values()] };
}
function renderShoppingPeek() {
  if (isViewer()) return "";
  const peek = lockedShoppingPeek();
  if (!peek || !peek.names.length) return "";
  const shown = peek.names.slice(0, 12);
  return `<section class="shop-peek" aria-label="この先の買い物リスト（プラス）"><h3>🔒 この先${peek.days}日分の買い物</h3><p class="shop-peek-names">${shown.map(escapeHtml).join("・")}${peek.names.length > shown.length ? ` ほか${peek.names.length - shown.length}品` : ""}</p><p class="muted small">まとめて決めると、数量つきの1枚のリストに。使い回せる食材はまとめて買えます</p><button type="button" class="lock-plus" data-action="life-plus-open" data-from="shop">✨ まとめ買いはプラス</button></section>`;
}
// 案内の見出しと、プラスでできること（2026-11-15：見せ方は「考える回数」が主、「捨てる食材」が添え）
const PLUS_FROM = { receipt: "開発中のプラン・予定料金", locked: "🗓 この先も、まとめて決める", shop: "🛒 まとめ買いのリスト", pause: "⏸ お休み週", "low-salt": "🧂 ボタンひとつで減塩版" };
const PLUS_PERKS = [["🗓", "3日・5日分をまとめて決める"], ["🛒", "まとめ買いの買い物リスト"], ["🧺", "食材の使い回し"], ["⏸", "お休み週（自動で再開）"], ["🧂", "ボタンひとつで減塩版"]];
const PLUS_COPY = { main: "毎晩の「今日なに作ろう？」を、週1回に。", sub: "食材を使い回せる献立と買い物リストをまとめて準備。" };
function openPlus(from) {
  if (!PLUS_FROM[from]) return;
  paywall = { plan: "year", from };
  trackDaily("plus_view", { from });
}

// ── お休み週（2026-11-15 のユーザーの判断）。決済の前なので、状態は state.plus に持つ（決済と一緒にサーバーの状態に置き換える）。
// state.plus = { plan: "four" | "year", until: 払い済みの最後の日, since: 今の期間の始まり, pauses: [お休みにした週の月曜…] }
const PAUSE_RUN_MAX = 3; // 連続は3週まで
const PAUSE_YEAR_MAX = 14; // 1年（365日）で14週まで
const PAUSE_CREDIT_MAX = 10; // 年額の割引は10週分まで
const YEAR_WEEK_PRICE = Math.round(6000 / 52); // 年額の1週あたり（約115円）
const PAUSE_USES = [["🧳", "年末年始の帰省", "2週間"], ["🤒", "家族の風邪で作れない週", "1週"], ["🍱", "出張・繁忙期で外食ばかり", "1〜2週"], ["👶", "里帰り出産", "3週連続"]];
function plusState() {
  const x = state.plus;
  if (!x || !/^\d{4}-\d{2}-\d{2}$/.test(x.until || "")) return null;
  return { plan: x.plan === "four" ? "four" : "year", until: x.until, since: /^\d{4}-\d{2}-\d{2}$/.test(x.since || "") ? x.since : addDays(x.until, x.plan === "four" ? -27 : -364), pauses: [...new Set((x.pauses || []).filter((w) => /^\d{4}-\d{2}-\d{2}$/.test(w)))].sort() };
}
const termPauses = (s) => s.pauses.filter((w) => w >= weekStartOf(s.since));
// プラスの最後の日：4週プランは、いまの期間（のびた分も含む）の中で始まるお休みの週の数だけ、1週ずつのびる。
// 期間より後のお休みの予約は、その期間が来た時に数える（いまの請求日は動かさない。Codex review #249）。
function plusUntil() {
  const s = plusState();
  if (!s) return "";
  if (s.plan !== "four") return s.until;
  let end = s.until;
  for (const w of termPauses(s)) if (w <= end) end = addDays(end, 7);
  return end;
}
// 年額：次の更新で引く額（10週分まで）
function pauseCredit(s = plusState()) {
  if (!s || s.plan !== "year") return { weeks: 0, yen: 0 };
  const weeks = Math.min(PAUSE_CREDIT_MAX, termPauses(s).length);
  return { weeks, yen: weeks * YEAR_WEEK_PRICE };
}
const pausedWeek = (date) => (plusState()?.pauses || []).includes(weekStartOf(date));
// お休みにできる週か：来週の月曜から先（今週の月曜が今日ならその週も）・連続3週まで・1年で14週まで。
function pauseCheck(week, s = plusState()) {
  if (!s) return { ok: false, why: "プラスの時に使えます" };
  if (week < weekStartOf(today()) || (week === weekStartOf(today()) && week !== today())) return { ok: false, why: "始まった週はお休みにできません" };
  const set = new Set([...s.pauses, week]);
  let run = 1;
  for (let w = addDays(week, -7); set.has(w); w = addDays(w, -7)) run += 1;
  for (let w = addDays(week, 7); set.has(w); w = addDays(w, 7)) run += 1;
  if (run > PAUSE_RUN_MAX) return { ok: false, why: `続けてお休みできるのは${PAUSE_RUN_MAX}週までです` };
  // 1年：この週を含む365日のどこで数えても14週まで（前の1年・後ろの1年の両方で確かめる）
  const before = [...set].filter((w) => w <= week && daysBetween(w, week) < 365).length;
  const after = [...set].filter((w) => w >= week && daysBetween(week, w) < 365).length;
  if (Math.max(before, after) > PAUSE_YEAR_MAX) return { ok: false, why: `お休みは1年で${PAUSE_YEAR_MAX}週までです` };
  return { ok: true, why: "" };
}
function togglePause(week) {
  const s = plusState();
  if (!s) return false;
  if (s.pauses.includes(week)) {
    if (week < today()) { showToast("始まった週は戻せません。"); return false; }
    state.plus = { ...state.plus, pauses: s.pauses.filter((w) => w !== week) };
    showToast(`${formatDate(week)}からの週のお休みを取り消しました。`);
    trackDaily("pause_off", { week });
    return true;
  }
  const c = pauseCheck(week, s);
  if (!c.ok) { showToast(c.why); return false; }
  state.plus = { ...state.plus, pauses: [...s.pauses, week].sort() };
  const credit = pauseCredit();
  showToast(s.plan === "four" ? `${formatDate(week)}からの1週間をお休みにしました。その分、次の請求が1週のびます（自動で再開）。` : `${formatDate(week)}からの1週間をお休みにしました。${credit.weeks >= PAUSE_CREDIT_MAX && termPauses(plusState()).length > PAUSE_CREDIT_MAX ? "割引は10週分までです。" : `次の更新で${credit.yen.toLocaleString()}円引き。`}`);
  trackDaily("pause_on", { week, plan: s.plan });
  return true;
}
function renderPauseSettings() {
  const s = plusState();
  if (!s) return `<p class="muted small">リピごちプラスの時に、使わない週をお休みにできます。</p>${PAUSE_USES.length ? renderPauseUses() : ""}`;
  const weeks = Array.from({ length: 8 }, (_, i) => addDays(weekStartOf(today()), 7 * (i + (dow(today()) === 1 ? 0 : 1))));
  const used = s.pauses.filter((w) => Math.abs(daysBetween(w, today())) < 365).length;
  const credit = pauseCredit(s);
  const head = s.plan === "four"
    ? `<p class="pause-rule"><b>お休みの週は課金なし</b>。その分、次の請求日が1週のびて、終わったら自動で再開します。</p>`
    : `<p class="pause-rule"><b>お休みの週は、次の更新で割引</b>（1週 約${YEAR_WEEK_PRICE}円・${PAUSE_CREDIT_MAX}週分まで）。いまの割引：<b>${credit.yen.toLocaleString()}円</b>（${credit.weeks}週分）</p>`;
  const chip = (w) => {
    const on = s.pauses.includes(w);
    const c = on ? { ok: true } : pauseCheck(w, s);
    return `<button type="button" class="tool-chip pause-week" data-action="life-pause-week" data-week="${w}" aria-pressed="${on}" ${!on && !c.ok ? `disabled title="${escapeAttr(c.why)}"` : ""}>${md(w)}〜<small>${on ? "お休み" : "使う"}</small></button>`;
  };
  return `${head}<div class="tool-chips pause-weeks">${weeks.map(chip).join("")}</div>
    <p class="muted small">続けて${PAUSE_RUN_MAX}週まで・1年で${PAUSE_YEAR_MAX}週まで（あと${Math.max(0, PAUSE_YEAR_MAX - used)}週）。お休みの週は献立を出さず、通知も止めます</p>${renderPauseUses()}`;
}
function renderPauseUses() {
  return `<div class="pause-uses"><p class="small"><b>こんな時に、1タップでお休み</b></p><ul>${PAUSE_USES.map(([i, t, n]) => `<li><span aria-hidden="true">${i}</span>${escapeHtml(t)}<small>${escapeHtml(n)}</small></li>`).join("")}</ul></div>`;
}
// 設定の「✨ リピごちプラス」：プラスの時か、プレビューの時だけ出す
function renderPlusSettings() {
  const s = plusState();
  const preview = paywallPreview();
  const status = s ? `<dl class="planning-summary"><div><dt>プラン</dt><dd>${s.plan === "four" ? "4週 600円" : "1年 6,000円"}</dd></div><div><dt>${s.plan === "four" ? "次の請求" : "次の更新"}</dt><dd>${(() => { const d = addDays(plusUntil(), 1); return `${d.slice(0, 4) !== today().slice(0, 4) ? `${d.slice(0, 4)}年` : ""}${formatDate(d)}`; })()}</dd></div></dl>` : "";
  const demo = preview ? `<div class="pause-demo"><p class="muted small">プレビュー：決済の前なので、試しにプランを選べます</p><div class="tool-chips">${["four", "year"].map((id) => `<button type="button" class="tool-chip" data-action="life-plus-demo" data-plan="${id}" aria-pressed="${s?.plan === id}">${id === "four" ? "4週プラン" : "年額プラン"}</button>`).join("")}${s ? '<button type="button" class="text-button" data-action="life-plus-demo" data-plan="">プラスをやめる</button>' : ""}</div></div>` : "";
  return `${status}${s ? "" : renderTrialSettings()}<h3 class="quick-sub">⏸ お休み週</h3>${renderPauseSettings()}${demo}`;
}
function plusSettingsSummary() {
  const s = plusState();
  if (!s) return "プラスにすると、まとめて決める・お休み週が使えます";
  const n = s.pauses.filter((w) => w >= weekStartOf(today())).length;
  return `${s.plan === "four" ? "4週プラン" : "年額プラン"}${n ? `・お休み${n}週` : ""}`;
}
// ── お試しをサーバーで持つ（2026-11-15。APP_MAP §75）。ログインしている時だけ。端末で始めていたお試しは、始めた日を引き継ぐ。
let plusTrialBusy = false;
const DATE_RE_PLUS = /^\d{4}-\d{2}-\d{2}$/;
function normalizeTrialServer(raw) {
  if (!raw || !DATE_RE_PLUS.test(raw.start || "") || !DATE_RE_PLUS.test(raw.end || "") || typeof raw.email !== "string" || !raw.email) return null;
  return { start: raw.start, end: raw.end, extended: !!raw.extended, canExtend: !!raw.canExtend, email: raw.email.slice(0, 254), checkedOn: DATE_RE_PLUS.test(raw.checkedOn || "") ? raw.checkedOn : "" };
}
// 受け取ったお試しは、受け取りを始めた時の本人（email）にひも付けて保存する
function setTrialServer(data, email) {
  state.trialServer = data?.trial && email ? normalizeTrialServer({ ...data.trial, canExtend: data.canExtend, email, checkedOn: today() }) : null;
  saveState();
}
// ログアウトした時・別のアカウントに変わった時は捨てる（account.js の signOutLocal から）
function clearTrialServer() { if (state?.trialServer) { state.trialServer = null; saveState(); } }
async function plusApi(path, body) {
  const response = await fetchWithTimeout(`${API_BASE_URL}/api/plus/${path}`, body ? { method: "POST", headers: { "Content-Type": "application/json", ...authHeaders() }, body: JSON.stringify(body) } : { headers: authHeaders() }, 10_000);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error?.message || "つながりませんでした。");
  return data;
}
// ログインの確認のあと・ログインした時に呼ぶ。まだサーバーにお試しがなければ、端末で始めた日で始める。
// 画面に戻った時・設定を開いた時は、その日にまだ受け取っていなければ受け取り直す（延長できる時期に入ったら、ボタンが出るように。Codex review #250）
async function refreshPlusTrial({ ifStale = false } = {}) {
  if (!API_BASE_URL || typeof authToken !== "function" || !authToken() || !account?.email || !state?.onboarded || isViewer()) return;
  const token = authToken(), email = account.email;
  if (ifStale && trialServerMine()?.checkedOn === today()) return;
  if (state.trialServer && state.trialServer.email !== email) state.trialServer = null;
  try {
    let data = await plusApi("status");
    let started = false;
    if (!data.trial && state.trialFrom) {
      data = await plusApi("trial/start", { from: state.trialFrom });
      started = data?.trial?.start === today();
    }
    // 受け取りの途中でログアウト・別のアカウントに変わっていたら、保存しない
    if (authToken() !== token || account?.email !== email) return;
    if (started && typeof trackDaily === "function") trackDaily("trial_started", { source: "server" });
    setTrialServer(data, email);
    if (state.view === "settings") render();
  } catch {}
}
async function extendTrial() {
  if (plusTrialBusy) return;
  if (!authToken()) { showToast("お試しをのばすには、設定の「ログイン」からログインしてください。"); return; }
  plusTrialBusy = true; render();
  const token = authToken(), email = account?.email || "";
  try {
    const data = await plusApi("trial/extend", {});
    if (authToken() === token && account?.email === email) setTrialServer(data, email);
    trackDaily("trial_extended");
    showToast(`お試しを${formatDate(data.trial.end)}までのばしました。`);
  } catch (error) { showToast(error.message); }
  plusTrialBusy = false; render();
}
function renderTrialSettings() {
  const t = trialServerMine();
  const end = trialEnd();
  if (!end) return "";
  const active = today() <= end;
  const login = typeof authToken === "function" && authToken();
  const line = `<p class="pause-rule">${active ? `🎁 お試し中：<b>${formatDate(end)}まで</b>` : `お試しは${formatDate(end)}で終わりました`}${t?.extended ? "（延長ずみ）" : ""}</p>`;
  const extend = t?.canExtend ? `<button type="button" class="secondary-button" data-action="life-trial-extend" ${plusTrialBusy ? "disabled" : ""}>${plusTrialBusy ? "のばしています…" : "🎁 お試しをあと2週間のばす（1回だけ）"}</button>` : "";
  const note = login ? "" : '<p class="muted small">ログインすると、お試しが機種変更でも続き、1回だけ2週間のばせます</p>';
  return `<h3 class="quick-sub">🎁 無料お試し</h3>${line}${extend}${note}`;
}
function handlePlusAction(action, data) {
  if (action === "life-trial-extend") { extendTrial(); return true; }
  if (action === "life-plus-open") { openPlus(data.from); render(); return true; }
  if (action === "life-pause-week" && !isViewer()) { if (togglePause(data.week)) { touchSettings(); saveState(); if (typeof queuePushSync === "function") queuePushSync(); } render(); return true; }
  if (action === "life-plus-demo" && paywallPreview()) {
    state.plus = data.plan ? { plan: data.plan, since: today(), until: addDays(today(), data.plan === "four" ? 27 : 364), pauses: plusState()?.pauses || [] } : null;
    saveState(); render(); return true;
  }
  return false;
}

// ── β版のあいだ：課金ボタンを押してくれた人に「お気持ちありがとう」。意見を送ってくれた人には、正式版で3か月無料の招待コードを届ける。
const BETA = !GATING_LIVE;
let feedbackSheet = null; // { step: "thanks" | "form" | "sent", from, busy, error }
function openFeedback(from = "", step = "form") { feedbackSheet = { step, from, busy: false, error: "" }; paywall = null; trackDaily("feedback_open", { from, step }); render(); }
async function sendFeedback() {
  if (!feedbackSheet || feedbackSheet.busy) return;
  const message = String(document.querySelector("#fb-message")?.value || "").trim();
  const contact = String(document.querySelector("#fb-contact")?.value || "").trim();
  if (message.length < 2) { feedbackSheet.error = "ご意見を入力してください。"; render(); return; }
  feedbackSheet = { ...feedbackSheet, busy: true, error: "", message, contact };
  render();
  try {
    const response = await fetchWithTimeout(`${API_BASE_URL}/api/feedback`, { method: "POST", headers: { "Content-Type": "application/json", ...ticketHeaders() }, body: JSON.stringify({ message, contact, where: feedbackSheet.from, version: APP_VERSION }) }, 15_000);
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error?.message || "送れませんでした。");
    feedbackSheet = { step: "sent", from: feedbackSheet.from, withContact: !!contact };
    trackDaily("feedback_sent", { from: feedbackSheet.from });
  } catch (error) {
    feedbackSheet = { ...feedbackSheet, busy: false, error: error.message || "送れませんでした。" };
  }
  render();
}
function renderFeedbackSheet() {
  const f = feedbackSheet;
  if (!f) return "";
  const close = '<button type="button" class="tk-close" data-action="life-fb-close" aria-label="閉じる">×</button>';
  let body;
  if (f.step === "thanks") body = `<div class="fb-head"><p class="fb-title">💐 お気持ち、ありがとう！</p>${close}</div>
    <p class="fb-lead">ベータ版のあいだは、<b>ぜんぶ無料</b>でお使いください。有料のプランを始める前に、必ずお知らせします。</p>
    <p class="fb-gift">🎁 改善してほしいことを送ってくれた方に、正式版で<b>3か月無料</b>の招待コードを。</p>
    <button type="button" class="primary-button full-button" data-action="life-fb-form">✍️ 意見を送る</button>
    <button type="button" class="text-button full-button" data-action="life-fb-close">閉じる</button>`;
  else if (f.step === "sent") body = `<div class="fb-head"><p class="fb-title">✅ 届きました！</p>${close}</div>
    <p class="fb-lead">ありがとうございます。いただいた声で、リピごちを良くしていきます。</p>
    ${f.withContact ? '<p class="fb-gift">🎁 招待コードは、正式版の公開時にメールでお届けします。</p>' : '<p class="fb-gift">🎁 招待コードは、正式版の公開時にこのアプリでお知らせします。</p>'}
    <button type="button" class="primary-button full-button" data-action="life-fb-close">OK</button>`;
  else body = `<div class="fb-head"><p class="fb-title">💬 意見・お問い合わせ</p>${close}</div>
    <textarea id="fb-message" class="input fb-message" maxlength="2000" rows="5" placeholder="使いにくいところ、ほしい機能、うれしかったこと…">${escapeHtml(f.message || "")}</textarea>
    <label class="fb-contact"><span>メール（任意） ${tip("招待コードや、お返事の連絡先に使います")}</span><input id="fb-contact" class="input" type="email" inputmode="email" autocomplete="email" maxlength="254" placeholder="you@example.com" value="${escapeAttr(f.contact || "")}"></label>
    ${f.error ? `<p class="form-error">${escapeHtml(f.error)}</p>` : ""}
    <button type="button" class="primary-button full-button" data-action="life-fb-send" ${f.busy ? "disabled" : ""}>${f.busy ? "送っています…" : "送る"}</button>
    ${BETA ? '<p class="muted small fb-note">🎁 送ってくれた方に、正式版で3か月無料の招待コード</p>' : ""}`;
  return `<div class="quota-sheet fb-sheet" role="dialog" aria-modal="true" aria-label="意見を送る"><div class="quota-card">${body}</div></div>`;
}
// ── 「⚡️ 異議あり」：レシピの間違い（人数・材料・手順・時刻）を運営に知らせる。construction2nd の「この問題に異議あり！」をまねた（APP_MAP §52-11）。
const OBJECTION_CATEGORIES = [
  { id: "servings", icon: "👥", label: "何人分か（人数）が違う" },
  { id: "ingredients", icon: "🥕", label: "材料・分量が違う" },
  { id: "steps", icon: "📝", label: "作り方（手順）が違う" },
  { id: "times", icon: "⏱", label: "動画の時刻がずれている" },
  { id: "other", icon: "💬", label: "その他ツッコミ" },
];
let objectionSheet = null; // { recipeId, date, category, suggested, comment, step: "form" | "sent", busy, error, applied }
function objectionRecipe(o = objectionSheet) {
  if (!o) return null;
  // 作る画面の提案中の料理（献立の枠にまだない）も、その日の候補から探す（Claude review #216）。
  const candidate = () => (o.date && typeof dailyPlan === "function" ? dailyPlan().find((d) => d.date === o.date)?.candidate?.recipe : null);
  return (o.date && state.mealSlots?.[o.date]?.recipe?.id === o.recipeId ? state.mealSlots[o.date].recipe : null)
    || (candidate()?.id === o.recipeId ? candidate() : null)
    || state.recipes.find((r) => r.id === o.recipeId)
    || Object.values(state.mealSlots || {}).find((sl) => sl?.recipe?.id === o.recipeId)?.recipe
    || (typeof detailRecipe === "function" && detailRecipe()?.id === o.recipeId ? detailRecipe() : null);
}
function openObjection(data) {
  const r = objectionRecipe({ recipeId: data.recipe, date: data.date || "" });
  if (!r) return;
  // レシピ全体への異議。どこが違うかは選んでもらう（呼び出し元が決めた時だけ選んでおく）。
  const category = OBJECTION_CATEGORIES.some((c) => c.id === data.category) ? data.category : "";
  objectionSheet = { recipeId: r.id, date: data.date || "", category, suggested: null, comment: "", step: "form", busy: false, error: "" };
  trackDaily("objection_open", { category: category || "none" });
}
// 打っている途中のひとことを覚えておく（ほかの理由で画面が描き直されても消えないように。Claude review #216）。
if (typeof document !== "undefined" && typeof document.addEventListener === "function") document.addEventListener("input", (e) => { if (e.target?.id === "obj-comment" && objectionSheet) objectionSheet.comment = String(e.target.value || "").slice(0, 500); });
const objectionComment = () => String(document.querySelector("#obj-comment")?.value ?? objectionSheet?.comment ?? "").slice(0, 500);
async function sendObjection() {
  const o = objectionSheet;
  if (!o || o.busy) return;
  const r = objectionRecipe(o);
  if (!r) { objectionSheet = null; render(); return; }
  const comment = objectionComment().trim();
  if (!o.category) { objectionSheet = { ...o, comment, error: "どこに異議があるか選んでください。" }; render(); return; }
  if (o.category === "other" && comment.length < 2) { objectionSheet = { ...o, comment, error: "どこが違うか、ひとこと書いてください。" }; render(); return; }
  const shown = r.sourceServings ?? null, by = r.sourceServingsBy || "";
  // 正しい人数を選んだら、この家庭のレシピ（と献立の写し）はすぐその人数にする（運営の確認を待たない）。
  let applied = 0;
  if (o.category === "servings" && o.suggested && o.suggested !== shown && !isViewer() && typeof setRecipeServings === "function") {
    applied = setRecipeServings(r.id, o.suggested, { date: o.date });
    if (applied) saveState();
  }
  objectionSheet = { ...o, comment, busy: true, error: "", applied: applied ? o.suggested : 0 };
  render();
  try {
    if (!API_BASE_URL) throw new Error("いまは送れません。");
    const body = { videoId: youtubeVideoId(r.videoUrl) || "", title: r.title || "", category: o.category, comment, where: state.view, version: APP_VERSION,
      ...(o.category === "servings" ? { servings: { shown, by, suggested: o.suggested || null } } : {}) };
    const response = await fetchWithTimeout(`${API_BASE_URL}/api/recipes/objections`, { method: "POST", headers: { "Content-Type": "application/json", ...ticketHeaders() }, body: JSON.stringify(body) }, 15_000);
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error?.message || "送れませんでした。");
    objectionSheet = { ...objectionSheet, step: "sent", busy: false };
    trackDaily("objection_sent", { category: o.category });
  } catch (error) {
    objectionSheet = { ...objectionSheet, busy: false, error: `${error.message || "送れませんでした。"} 時間をおいて、もう一度お試しください。` };
  }
  render();
}
function renderObjectionSheet() {
  const o = objectionSheet;
  if (!o) return "";
  const r = objectionRecipe(o);
  if (!r) return "";
  const close = '<button type="button" class="tk-close" data-action="life-obj-close" aria-label="閉じる">×</button>';
  const head = `<div class="fb-head obj-head"><span class="obj-bolt" aria-hidden="true">⚡️</span><div><p class="fb-title">このレシピに異議あり！</p><p class="obj-sub">${escapeHtml(r.title || "")}</p></div>${close}</div>`;
  let body;
  if (o.step === "sent") body = `${head}<div class="obj-done"><div class="obj-scale" aria-hidden="true">⚖️</div><p class="fb-title">異議申し立てを受け付けました！</p>
    <p class="fb-lead">ツッコミありがとうございます！<br>動画と見比べて確かめ、必要なら直します⚡️</p>
    ${o.applied ? `<p class="fb-gift">この家庭のレシピは、<b>${o.applied}人分</b>にしました。</p>` : ""}</div>
    <button type="button" class="primary-button full-button" data-action="life-obj-close">OK</button>`;
  else {
    const shown = r.sourceServings == null ? "未確認" : `${r.sourceServings}人分${r.sourceServingsBy === "manual" ? "（手動で設定）" : ""}`;
    body = `${head}<p class="obj-lead">「人数が違う！」「手順が足りない」など、違和感があれば5秒でツッコミを！</p>
    <p class="obj-label">どこに異議がありますか？（タップで選択）</p>
    <div class="obj-cats">${OBJECTION_CATEGORIES.map((c) => `<button type="button" class="obj-cat" data-action="life-obj-cat" data-category="${c.id}" aria-pressed="${o.category === c.id}"><span aria-hidden="true">${c.icon}</span>${escapeHtml(c.label)}</button>`).join("")}</div>
    ${o.category === "servings" ? `<p class="obj-label">いまは <b>${escapeHtml(shown)}</b>。正しくは何人分？（わかれば）</p>
    <div class="servings-options" role="group" aria-label="正しい人数">${[1, 2, 3, 4].map((k) => `<button type="button" class="choice-button" data-action="life-obj-servings" data-count="${k}" aria-pressed="${o.suggested === k}">${k}人分</button>`).join("")}<button type="button" class="choice-button" data-action="life-obj-servings" data-count="" aria-pressed="${!o.suggested}">不明</button></div>
    ${o.suggested && !isViewer() ? `<p class="muted small">送ると、この家庭のレシピも${o.suggested}人分になります。</p>` : ""}` : ""}
    <label class="obj-label" for="obj-comment">ひとことツッコミ（${o.category === "other" ? "必須" : "任意"}）</label>
    <textarea id="obj-comment" class="input fb-message" maxlength="500" rows="2" placeholder="例：説明欄に「2人分」と書いてあります">${escapeHtml(o.comment || "")}</textarea>
    <p class="muted small obj-note">※ 運営に届きます。お名前など個人情報は書かないでください。</p>
    ${o.error ? `<p class="form-error">${escapeHtml(o.error)}</p>` : ""}
    <button type="button" class="obj-submit full-button" data-action="life-obj-send" ${o.busy ? "disabled" : ""}>${o.busy ? "送っています…" : "⚡️ 異議を申し立てる！（送る）"}</button>`;
  }
  return `<div class="quota-sheet fb-sheet obj-sheet" role="dialog" aria-modal="true" aria-label="異議あり"><div class="quota-card">${body}</div></div>`;
}
function handleObjectionAction(action, data) {
  if (!action.startsWith("life-obj-")) return false;
  if (action === "life-obj-open") openObjection(data);
  else if (!objectionSheet) return true;
  else if (action === "life-obj-cat") objectionSheet = { ...objectionSheet, comment: objectionComment(), category: data.category, error: "" };
  else if (action === "life-obj-servings") { const n = Number(data.count); objectionSheet = { ...objectionSheet, comment: objectionComment(), suggested: Number.isInteger(n) && n > 0 ? n : null }; }
  else if (action === "life-obj-send") { sendObjection(); return true; }
  else if (action === "life-obj-close") objectionSheet = null;
  render();
  return true;
}
function handleFeedbackAction(action, data) {
  if (handleObjectionAction(action, data)) return true;
  if (action === "life-usage-toggle") { try { localStorage.setItem("ripigochi-usage", usageOn() ? "off" : "on"); } catch {} render(); return true; }
  if (!action.startsWith("life-fb")) return false;
  if (action === "life-fb-open") openFeedback(data.from || "settings", "form");
  else if (action === "life-fb-thanks") openFeedback(data.from || "", "thanks");
  else if (action === "life-fb-form") { feedbackSheet = { ...feedbackSheet, step: "form" }; render(); }
  else if (action === "life-fb-send") sendFeedback();
  else if (action === "life-fb-close") { feedbackSheet = null; render(); }
  return true;
}

// ── 使われ方の集計（個人・家庭を特定しない）。端末ごとのランダムな番号で、その日に起きたことの回数だけを送る。設定で止められる。
// 紹介ページ（LP）のどのボタンから始めたか（APP_MAP §61）。ボタンを足す時は api/src/usage.js の LP_BUTTONS も。
const LP_BUTTONS = ["header", "review", "hero", "pv", "steps", "skill", "type", "final", "sticky", "waitlist", "footer"];
const LP_PV_EVENTS = ["lp_pv_play", "lp_pv_15", "lp_pv_30", "lp_pv_45"];
// 開いた時は端末に覚えるだけ（送らない）。初回設定を終えた時に、最後に押したボタンを1回だけ数える。
function noteLpStart(params) {
  const button = params.get("lp");
  if (state.onboarded || !LP_BUTTONS.includes(button)) return;
  state.lpStart = button;
  saveState({ scheduleSync: false });
}
// 紹介ページで45秒PVを見た進み具合（端末内 localStorage）を初回設定完了時に1回だけ取り出す。
function consumeLpPvEvents() {
  try {
    const raw = localStorage.getItem("ripigochi-lp-pv");
    if (!raw) return [];
    localStorage.removeItem("ripigochi-lp-pv");
    const d = JSON.parse(raw) || {};
    const out = [];
    if (d.play) out.push("lp_pv_play");
    if (d.s15) out.push("lp_pv_15");
    if (d.s30) out.push("lp_pv_30");
    if (d.s45) out.push("lp_pv_45");
    return out;
  } catch { return []; }
}
const USAGE_EVENTS = ["plan_confirmed", "plan_days", "plan_swapped", "plan_url_inserted", "meal_cooked", "meal_rated", "meal_skipped", "cooking_opened", "recipe_saved", "playlist_imported", "shopping_completed", "push_on", "feedback_sent", "objection_sent", "paywall_view", "plus_view", "plus_intent", "trial_started", "free_pick", "talk_started", "talk_followup", "talk_fixed", "talk_saved", "meal_replanned", "swap_opened", "swap_removed", "swap_undo", "swap_more", "swap_closed", "pass_asked", "recipe_shared", "shared_joined", ...LP_BUTTONS.map((x) => `lp_start_${x}`), ...LP_PV_EVENTS];
const usageOn = () => { try { return localStorage.getItem("ripigochi-usage") !== "off"; } catch { return false; } };
function anonId() {
  try {
    let id = localStorage.getItem("ripigochi-anon");
    if (!/^[a-z0-9]{8,40}$/.test(id || "")) { id = (Math.random().toString(36).slice(2) + Date.now().toString(36)).replace(/[^a-z0-9]/g, "").slice(0, 24); localStorage.setItem("ripigochi-anon", id); }
    return id;
  } catch { return ""; }
}
const localDay = (iso) => { const d = new Date(iso); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
function usageEventWeight(e) {
  if (e?.name !== "plan_days") return 1;
  const raw = e.days ?? e.count ?? e.meals;
  if (raw === undefined || raw === null) return 1;
  const n = Math.floor(Number(raw));
  return Number.isFinite(n) && n > 0 ? Math.min(99, n) : 0;
}
function usageSummary(day = today()) {
  const start = state.trialFrom || day;
  const events = {};
  for (const e of state.experienceEvents || []) {
    if (!USAGE_EVENTS.includes(e?.name) || !e.at || localDay(e.at) !== day) continue;
    const w = usageEventWeight(e);
    if (w > 0) events[e.name] = Math.min(99, (events[e.name] || 0) + w);
  }
  return { anon: anonId(), day, n: Math.max(0, daysBetween(start, day)), events, synced: typeof syncEnabled === "function" && syncEnabled(), members: (state.family || []).length || 1, recipes: (state.recipes || []).length, v: APP_VERSION };
}
let usageTimer = null;
function queueUsage(delay = 8000) {
  if (!API_BASE_URL || !state?.onboarded || !usageOn() || isViewer?.()) return;
  clearTimeout(usageTimer);
  usageTimer = setTimeout(async () => {
    const body = usageSummary();
    if (!body.anon) return;
    const hash = JSON.stringify(body);
    try { if (localStorage.getItem("ripigochi-usage-sent") === hash) return; } catch {}
    try {
      const response = await fetchWithTimeout(`${API_BASE_URL}/api/usage`, { method: "POST", headers: { "Content-Type": "application/json" }, body: hash }, 10_000);
      if (response.ok) try { localStorage.setItem("ripigochi-usage-sent", hash); } catch {}
    } catch {}
  }, delay);
}
