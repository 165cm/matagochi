import { ApiError } from "./errors.js";
import { tokyoDate, trialEndOf } from "./plusTrial.js";

// 紹介ページ（LP）のどのボタンから始めたか（APP_MAP §61）。plus.js の LP_BUTTONS と同じ並び。
export const LP_BUTTONS = ["header", "review", "hero", "pv", "steps", "skill", "type", "final", "sticky", "waitlist", "footer"];
export const LP_PV_EVENTS = ["lp_pv_play", "lp_pv_15", "lp_pv_30", "lp_pv_45"];

// 使われ方の集計（個人・家庭を特定しない）。端末ごとのランダムな番号で、1日1行：
//   何日目か（使い始めた日から）・その日に起きたこと（献立を決めた・作った・評価した…の回数）・同期しているか・家族の人数・レシピ数。
// 「1週間後にまた開いてくれているか」「ふたりの評価が何日目にたまるか」を確かめるため。設定から止められる。
export const USAGE_EVENTS = ["plan_confirmed", "plan_days", "plan_swapped", "plan_url_inserted", "meal_cooked", "meal_rated", "meal_skipped", "cooking_opened", "recipe_saved", "playlist_imported", "shopping_completed", "push_on", "feedback_sent", "paywall_view", "plus_view", "plus_intent", "trial_started", "free_pick", "talk_started", "talk_followup", "talk_fixed", "talk_saved", "meal_replanned", "swap_opened", "swap_removed", "swap_undo", "swap_more", "swap_closed", "pass_asked", "recipe_shared", "shared_joined", ...LP_BUTTONS.map((x) => `lp_start_${x}`), ...LP_PV_EVENTS];
const DAY_USERS = 20_000;
const DAY = 86_400_000;
const BUCKETS = [[0, 0], [1, 1], [2, 2], [3, 6], [7, 13], [14, 27], [28, 99999]];
const bucketOf = (n) => { const b = BUCKETS.find(([a, z]) => n >= a && n <= z); return b[0] === b[1] ? `d${b[0]}` : `d${b[0]}-${b[1] > 9999 ? "" : b[1]}`; };
const addDays = (date, n) => new Date(Date.parse(`${date}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
const daysInclusive = (a, b) => (!a || !b || a > b ? 0 : Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / DAY) + 1);
const rateOf = (qualified, eligible) => (eligible > 0 ? Math.round((qualified / eligible) * 1000) / 10 : null);

export const GATE_TARGETS = { week4Plan3: 50, trialShop2: 60, plusIntent: 20 };

// 課金の合格ライン（docs/FREE_PAID_BOUNDARY.md）：日別の匿名データから端末単位で集計。
// 不十分な期間（4週目や試用期間が終わっていない）や未計測（plan_days / trial_started なし）は成功扱いにしない。
function usageGateCollector({ from, to, scanTo = to, today = "" }) {
  const effectiveTo = [to, scanTo, today].filter(Boolean).sort()[0];
  const windowDays = daysInclusive(from, effectiveTo);

  const devices = new Map();
  let hasPlanDays = false;
  let hasTrialStarted = false;

  function collect(day, users) {
    if (day < from || day > effectiveTo) return;
    for (const [anon, row] of Object.entries(users || {})) {
      let dev = devices.get(anon);
      if (!dev) {
        dev = { cohortStart: "", trialStart: "", plusIntent: false, days: [] };
        // 初日の送信を確認できた端末だけを対象にする。途中参加や開始日の再設定を除く。
        if (row.n === 0) dev.first = { start: day, end: addDays(day, 6) };
        devices.set(anon, dev);
      }
      const n = Math.max(0, Math.floor(Number(row?.n) || 0));
      const inferredStart = addDays(day, -n);
      if (!dev.cohortStart || inferredStart < dev.cohortStart) dev.cohortStart = inferredStart;
      const e = row?.e || {};
      const first = dev.first;
      if (first && day <= first.end) {
        if (day !== first.start) first.returned = true;
        if (e.plan_confirmed) first.decided = true;
        if (e.shopping_completed) first.shopped = true;
        if (e.meal_cooked) first.cooked = true;
        if (e.meal_rated) first.rated = true;
      }
      const trialStarted = Math.max(0, Math.floor(Number(e.trial_started) || 0));
      if (trialStarted > 0) {
        hasTrialStarted = true;
        if (!dev.trialStart || day < dev.trialStart) dev.trialStart = day;
      }
      if ((Number(e.plus_intent) || 0) > 0) dev.plusIntent = true;
      const planDays = Math.max(0, Math.floor(Number(e.plan_days) || 0));
      const shopDone = Math.max(0, Math.floor(Number(e.shopping_completed) || 0));
      if (planDays > 0) hasPlanDays = true;
      if (planDays > 0 || shopDone > 0) dev.days.push({ day, planDays, shopDone });
    }
  }

  function firstWeek() {
    const result = { eligible: 0, pending: 0, returned: 0, decided: 0, shopped: 0, cooked: 0, rated: 0, decidedWithoutCooking: 0 };
    for (const { first } of devices.values()) {
      if (!first) continue;
      if (first.end > effectiveTo) { result.pending++; continue; }
      result.eligible++;
      for (const key of ["returned", "decided", "shopped", "cooked", "rated"]) if (first[key]) result[key]++;
      if (first.decided && !first.cooked) result.decidedWithoutCooking++;
    }
    return result;
  }
  return { collect, firstWeek, summary: () => gateSummary(devices, { from, to, effectiveTo, windowDays, hasPlanDays, hasTrialStarted }) };
}

export function summarizeUsageGates(dailyUsers, options) {
  const collector = usageGateCollector(options);
  for (const { day, users } of dailyUsers) collector.collect(day, users);
  return collector.summary();
}

function gateSummary(devices, { from, to, effectiveTo, windowDays, hasPlanDays, hasTrialStarted }) {
  let w4Eligible = 0, w4Qualified = 0, w4Pending = 0;
  for (const dev of devices.values()) {
    if (!dev.cohortStart || dev.cohortStart < from) continue;
    const w4Start = addDays(dev.cohortStart, 21);
    const w4End = addDays(dev.cohortStart, 27);
    if (w4End > effectiveTo) { w4Pending += 1; continue; }
    w4Eligible += 1;
    let meals = 0;
    for (const d of dev.days) if (d.day >= w4Start && d.day <= w4End) meals += d.planDays;
    if (meals >= 3) w4Qualified += 1;
  }
  const w4Met = w4Eligible > 0 && hasPlanDays && w4Qualified * 100 >= w4Eligible * GATE_TARGETS.week4Plan3;
  const w4Status = w4Eligible === 0
    ? (windowDays < 28 || w4Pending > 0 ? "insufficient_period" : "unmeasured")
    : (!hasPlanDays ? "unmeasured" : (w4Met ? "met" : "not_met"));

  let trEligible = 0, trQualified = 0, trPending = 0;
  for (const dev of devices.values()) {
    if (!dev.trialStart) continue;
    const tEnd = trialEndOf(dev.trialStart);
    if (tEnd > effectiveTo) { trPending += 1; continue; }
    trEligible += 1;
    let shops = 0;
    for (const d of dev.days) if (d.day >= dev.trialStart && d.day <= tEnd) shops += d.shopDone;
    if (shops >= 2) trQualified += 1;
  }
  const trMet = trEligible > 0 && hasTrialStarted && trQualified * 100 >= trEligible * GATE_TARGETS.trialShop2;
  const trStatus = !hasTrialStarted
    ? "unmeasured"
    : (trEligible === 0 ? "insufficient_period" : (trMet ? "met" : "not_met"));

  const piEligible = devices.size;
  let piQualified = 0;
  for (const dev of devices.values()) if (dev.plusIntent) piQualified += 1;
  const piMet = piEligible > 0 && piQualified * 100 >= piEligible * GATE_TARGETS.plusIntent;
  const piStatus = piEligible === 0 ? "unmeasured" : (piMet ? "met" : "not_met");

  return {
    ready: w4Met && trMet && piMet,
    window: { from, to, effectiveTo, days: windowDays },
    week4Plan3: { eligible: w4Eligible, qualified: w4Qualified, pending: w4Pending, measured: hasPlanDays, rate: rateOf(w4Qualified, w4Eligible), target: GATE_TARGETS.week4Plan3, met: w4Met, status: w4Status },
    trialShop2: { eligible: trEligible, qualified: trQualified, pending: trPending, measured: hasTrialStarted, rate: rateOf(trQualified, trEligible), target: GATE_TARGETS.trialShop2, met: trMet, status: trStatus },
    plusIntent: { eligible: piEligible, qualified: piQualified, measured: piQualified > 0, rate: rateOf(piQualified, piEligible), target: GATE_TARGETS.plusIntent, met: piMet, status: piStatus },
  };
}

// 直近とその前の7日間。日ごとの行を端末ごとにまとめ、識別子は返さない。
function weeklyCollector(end) {
  const weeks = [new Map(), new Map()];
  function collect(day, rows) {
    const index = Math.floor((Date.parse(end) - Date.parse(day)) / (7 * DAY));
    const week = weeks[index];
    if (!week) return;
    for (const [id, { e = {} }] of Object.entries(rows)) {
      const d = week.get(id) || { cooked: 0 };
      if (e.meal_cooked) d.cooked++;
      if (e.plan_confirmed) d.decided = true;
      if (e.shopping_completed) d.shopped = true;
      if (e.meal_rated) d.rated = true;
      week.set(id, d);
    }
  }
  function summary() {
    const [current, prior] = weeks;
    const counts = weeks.map(week => {
      const devices = [...week.values()];
      const count = key => devices.filter(d => d[key]).length;
      return { active: week.size, decided: count("decided"), shopped: count("shopped"),
        cooked: count("cooked"), rated: count("rated"), regular: devices.filter(d => d.cooked >= 3).length };
    });
    const returned = [...prior.keys()].filter(id => current.has(id)).length;
    return { current: counts[0], prior: counts[1], returned, retention: rateOf(returned, prior.size) };
  }
  return { collect, summary };
}

export function createUsageBook(store, { now = Date.now } = {}) {
  const key = (day) => `usage/${day}`;
  return {
    async record(body) {
      if (!store) throw new ApiError(503, "catalog_not_configured", "保存先が未設定です。");
      const anon = String(body?.anon || "");
      const day = String(body?.day || "");
      if (!/^[a-z0-9]{8,40}$/.test(anon)) throw new ApiError(400, "invalid_usage", "集計の形式が違います。");
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || Math.abs(Date.parse(day + "T12:00:00Z") - now()) > 2 * DAY) throw new ApiError(400, "invalid_usage", "日付が違います。");
      const n = Math.max(0, Math.min(3650, Math.floor(Number(body?.n) || 0)));
      const events = {};
      for (const name of USAGE_EVENTS) { const c = Math.floor(Number(body?.events?.[name]) || 0); if (c > 0) events[name] = Math.min(99, c); }
      const row = { n, e: events, s: body?.synced ? 1 : 0, m: Math.max(1, Math.min(9, Math.floor(Number(body?.members) || 1))), r: Math.max(0, Math.min(999, Math.floor(Number(body?.recipes) || 0))), v: String(body?.v || "").slice(0, 32) };
      for (let attempt = 0; attempt < 8; attempt++) {
        const entry = await store.get(key(day));
        const users = entry?.envelope.users || {};
        if (!users[anon] && Object.keys(users).length >= DAY_USERS) return { ok: true };
        const prev = users[anon];
        const merged = prev ? { ...row, n: Math.min(prev.n, row.n), e: Object.fromEntries(USAGE_EVENTS.map((k) => [k, Math.max(prev.e?.[k] || 0, row.e[k] || 0)]).filter(([, v]) => v)) } : row;
        if (await store.put(key(day), { users: { ...users, [anon]: merged } }, { ifGeneration: entry?.generation ?? 0 })) return { ok: true };
      }
      throw new ApiError(429, "usage_busy", "混み合っています。");
    },
    // 管理者：期間の集計。日ごとの人数、何日目ごとの人数（また開いてくれているか）、その日に作った・評価した人の割合、課金合格ライン。
    async report(from, to) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to) || from > to) throw new ApiError(400, "invalid_range", "from・to は YYYY-MM-DD です。");
      const days = [];
      for (let t = Date.parse(from + "T12:00:00Z"); t <= Date.parse(to + "T12:00:00Z") && days.length < 120; t += DAY) days.push(new Date(t).toISOString().slice(0, 10));
      const byDay = [], byAge = {}, share = { sent: 0, joined: 0 }, lp = { started: 0, newDevices: 0, buttons: Object.fromEntries(LP_BUTTONS.map((x) => [x, 0])), pv: { play: 0, s15: 0, s30: 0, s45: 0, decided: 0 } };
      const weekly = days.length >= 14 && days.at(-1) <= tokyoDate(now()) ? weeklyCollector(days.at(-1)) : null;
      const collector = usageGateCollector({ from, to, scanTo: days[days.length - 1], today: tokyoDate(now()) });
      for (const day of days) {
        const userMap = (await store.get(key(day)))?.envelope.users || {};
        collector.collect(day, userMap);
        weekly?.collect(day, userMap);
        const users = Object.values(userMap);
        const rate = (ev) => users.length ? Math.round((users.filter((u) => u.e?.[ev]).length / users.length) * 100) : 0;
        byDay.push({ day, users: users.length, synced: users.filter((u) => u.s).length, cooked: rate("meal_cooked"), rated: rate("meal_rated"), decided: rate("plan_confirmed"), replanned: rate("meal_replanned") });
        // 📤 レシピを送る：送った回数・送られたレシピから始めた人（APP_MAP §87）
        for (const u of users) { share.sent += u.e?.recipe_shared || 0; if (u.e?.shared_joined) share.joined += 1; }
        // 紹介ページのボタンごとの、始めた台数（APP_MAP §61）。newDevices は同じ期間に始めた全部の台数。
        for (const u of users) {
          if (u.n === 0) lp.newDevices += 1;
          const button = LP_BUTTONS.find((x) => u.e?.[`lp_start_${x}`]);
          if (button) { lp.started += 1; lp.buttons[button] += 1; }
          if (u.e?.lp_pv_play) {
            lp.pv.play += 1;
            if (u.e.lp_pv_15) lp.pv.s15 += 1;
            if (u.e.lp_pv_30) lp.pv.s30 += 1;
            if (u.e.lp_pv_45) lp.pv.s45 += 1;
            if (u.e.plan_confirmed) lp.pv.decided += 1;
          }
        }
        for (const u of users) { const b = bucketOf(u.n); byAge[b] ||= { users: 0, cooked: 0, rated: 0, decided: 0 }; byAge[b].users += 1; for (const [k, ev] of [["cooked", "meal_cooked"], ["rated", "meal_rated"], ["decided", "plan_confirmed"]]) if (u.e?.[ev]) byAge[b][k] += 1; }
      }
      return { from, to, byDay, byAge, share, lp, firstWeek: collector.firstWeek(), weekly: weekly?.summary() ?? null, gates: collector.summary() };
    }
  };
}
