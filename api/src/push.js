import webpush from "web-push";
import { createHash } from "node:crypto";
import { ApiError } from "./errors.js";

// 通知（Web Push）。献立の予定は端末にあるので、端末が「この先2週間のお知らせ」を送ってきて、ここで時間どおりに届ける。
// 送る合図は GitHub Actions の定期実行（15分ごと）が /api/push/tick をノックする。何回呼ばれても、同じお知らせは1回だけ。
// 通知を送るための鍵（VAPID）は、はじめて使う時にサーバーが自分で作って保存する（人が鍵を扱わない）。
export const PUSH_MAX_ITEMS = 40;
const ADMIN_DEVICES = 5;
export const ADMIN_GAP = 15 * 60_000;
// 押すと開く画面（アプリの場所から見た相対の場所）：管理画面の「⚡️ 異議あり」タブ。
const ADMIN_URL = "admin/catalog.html#objections";
const DAY = 86_400_000;
const LATE = 2 * 3600_000; // 2時間より遅れたお知らせは送らない
// 通知の送り先は、ブラウザの通知サービスだけ（ほかのURLへは送らない）。
const PUSH_HOSTS = /^(fcm\.googleapis\.com|android\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[\w.-]+\.push\.apple\.com|[\w.-]+\.notify\.windows\.com)$/;
const keyOf = (endpoint) => createHash("sha256").update(endpoint).digest("hex").slice(0, 32);
const text = (v, n) => (typeof v === "string" ? v.replace(/[\u0000-\u001f]/g, " ").trim().slice(0, n) : "");

export function validSubscription(sub) {
  let url;
  try { url = new URL(sub?.endpoint); } catch { throw new ApiError(400, "invalid_subscription", "通知の登録情報が正しくありません。"); }
  if (url.protocol !== "https:" || !PUSH_HOSTS.test(url.hostname) || String(sub.endpoint).length > 800) throw new ApiError(400, "invalid_subscription", "この通知サービスには対応していません。");
  const p256dh = text(sub?.keys?.p256dh, 200), auth = text(sub?.keys?.auth, 100);
  if (!/^[\w-]+$/.test(p256dh) || !/^[\w-]+$/.test(auth)) throw new ApiError(400, "invalid_subscription", "通知の登録情報が正しくありません。");
  return { endpoint: String(sub.endpoint), keys: { p256dh, auth } };
}
export function cleanSchedule(raw, now = Date.now()) {
  const list = Array.isArray(raw) ? raw : [];
  const seen = new Set();
  return list.map((x) => ({ id: text(x?.id, 60), at: Date.parse(x?.at), title: text(x?.title, 60), body: text(x?.body, 160), url: /^[?#][\w\-=&%#.]*$/.test(x?.url || "") ? x.url : "" }))
    .filter((x) => x.id && x.title && Number.isFinite(x.at) && x.at > now - LATE && x.at < now + 21 * DAY && !seen.has(x.id) && seen.add(x.id))
    .sort((a, b) => a.at - b.at).slice(0, PUSH_MAX_ITEMS)
    .map((x) => ({ ...x, at: new Date(x.at).toISOString() }));
}

export function createPushDesk(store, { readOperations = null, send = (sub, payload, options) => webpush.sendNotification(sub, payload, options), subject = "https://165cm.github.io/matagochi/", now = Date.now } = {}) {
  const required = () => { if (!store) throw new ApiError(503, "catalog_not_configured", "保存先が未設定です。"); };
  let vapid = null;
  async function keys() {
    if (vapid) return vapid;
    for (let i = 0; i < 4; i += 1) {
      const got = await store.get("push/vapid");
      if (got?.envelope?.publicKey) return (vapid = got.envelope);
      const made = webpush.generateVAPIDKeys();
      if (await store.put("push/vapid", made, { ifGeneration: got?.generation ?? 0 }).catch(() => null)) return (vapid = made);
    }
    throw new ApiError(503, "push_unavailable", "通知の準備ができませんでした。");
  }
  async function updateIndex(change) {
    for (let i = 0; i < 6; i += 1) {
      const got = await store.get("push/index");
      const list = new Set(got?.envelope?.subs || []);
      change(list);
      if (await store.put("push/index", { subs: [...list].slice(-5000) }, { ifGeneration: got?.generation ?? 0 }).catch(() => null)) return;
    }
  }
  async function deliver(doc, item) {
    const k = await keys();
    const payload = JSON.stringify({ title: item.title, body: item.body, url: item.url || "", tag: item.id });
    await send(doc.subscription, payload, { TTL: 7200, urgency: "normal", vapidDetails: { subject, publicKey: k.publicKey, privateKey: k.privateKey } });
  }
  // 運営の端末に送る（同時に送る。届かなくなった端末は外す）。送れた数を返す。subs を渡せば読み直さない。
  async function sendAdmins(item, subs = null) {
    const list = subs || (await store.get("push/admin"))?.envelope?.subs || [];
    const dead = [];
    const results = await Promise.all(list.map((x) => deliver(x, item).then(() => true, (error) => { if ([404, 410].includes(error?.statusCode)) dead.push(x.key); return false; })));
    if (dead.length) {
      for (let i = 0; i < 4; i += 1) {
        const got = await store.get("push/admin");
        if (!got) break;
        if (await store.put("push/admin", { subs: (got.envelope.subs || []).filter((x) => !dead.includes(x.key)) }, { ifGeneration: got.generation }).catch(() => null)) break;
      }
    }
    return results.filter(Boolean).length;
  }
  // tick の排他取得後にだけ実行。成功した端末ごとに、費用は月・段階別、補充は日別に記録。
  async function checkOperations(t) {
    const hour = new Date(t + 9 * 3600000).getUTCHours();
    if (!readOperations || hour < 8 || hour >= 21) return;
    const subs = ((await store.get("push/admin"))?.envelope?.subs || []).filter(s => s.operations);
    if (!subs.length) return;
    const alerts = await readOperations();
    for (const sub of subs) {
      const sent = { ...sub.sentOps };
      let changed = false;
      for (const alert of alerts) {
        const prev = sent[alert.group];
        if (prev?.period === alert.period && prev.level >= alert.level) continue;
        if (await sendAdmins(alert, [sub])) {
          sent[alert.group] = { period: alert.period, level: alert.level };
          changed = true;
        }
      }
      if (!changed) continue;
      for (let i = 0; i < 4; i++) {
        const got = await store.get("push/admin");
        const list = got?.envelope?.subs || [];
        const entry = list.find(x => x.key === sub.key && x.at === sub.at);
        if (!entry) break;
        entry.sentOps = sent;
        if (await store.put("push/admin", { subs: list }, { ifGeneration: got.generation })) break;
      }
    }
  }
  // 知らせのまとめの記録：送った時刻を進め、送った分だけ待ちの数を減らす／待ちの数を足す。
  async function markAdminSent(t, covered) {
    for (let i = 0; i < 6; i += 1) {
      const got = await store.get("push/admin-notify");
      const doc = got?.envelope || {};
      if (await store.put("push/admin-notify", { lastAt: new Date(t).toISOString(), pending: Math.max(0, (doc.pending || 0) - covered) }, { ifGeneration: got?.generation ?? 0 }).catch(() => null)) return;
    }
  }
  async function countAdmin(n) {
    for (let i = 0; i < 6; i += 1) {
      const got = await store.get("push/admin-notify");
      const doc = got?.envelope || { lastAt: "", pending: 0 };
      if (await store.put("push/admin-notify", { ...doc, pending: (doc.pending || 0) + n }, { ifGeneration: got?.generation ?? 0 }).catch(() => null)) return;
    }
  }
  return {
    async publicKey() { required(); return { publicKey: (await keys()).publicKey }; },
    // 登録と、この先のお知らせの更新（同じ端末なら上書き。送ったものは覚えておく）。
    async subscribe(body, household = "") {
      required();
      const subscription = validSubscription(body?.subscription);
      const key = keyOf(subscription.endpoint);
      const schedule = cleanSchedule(body?.schedule, now());
      for (let i = 0; i < 4; i += 1) {
        const got = await store.get(`push/subs/${key}`);
        const sent = (got?.envelope?.sent || []).filter((id) => schedule.some((x) => x.id === id));
        const doc = { subscription, household: text(household, 80), schedule, sent, updatedAt: new Date(now()).toISOString() };
        if (await store.put(`push/subs/${key}`, doc, { ifGeneration: got?.generation ?? 0 }).catch(() => null)) {
          if (!got?.envelope || got.envelope.deleted) await updateIndex((s) => s.add(key));
          return { ok: true, items: schedule.length };
        }
      }
      throw new ApiError(429, "push_busy", "混雑しています。");
    },
    async unsubscribe(body) {
      required();
      const key = keyOf(String(body?.endpoint || ""));
      const got = await store.get(`push/subs/${key}`);
      if (got) await store.put(`push/subs/${key}`, { deleted: true }, { ifGeneration: got.generation }).catch(() => {});
      await updateIndex((s) => s.delete(key));
      return { ok: true };
    },
    // テスト通知（1つの端末で1日3回まで）。
    async test(body) {
      required();
      const key = keyOf(String(body?.endpoint || ""));
      const got = await store.get(`push/subs/${key}`);
      if (!got?.envelope?.subscription) throw new ApiError(404, "not_subscribed", "通知がまだオンになっていません。");
      const day = new Date(now()).toISOString().slice(0, 10);
      const tests = got.envelope.tests?.day === day ? got.envelope.tests.n : 0;
      if (tests >= 3) throw new ApiError(429, "push_test_quota", "テストは今日はここまでです。");
      await store.put(`push/subs/${key}`, { ...got.envelope, tests: { day, n: tests + 1 } }, { ifGeneration: got.generation }).catch(() => {});
      await deliver(got.envelope, { id: `test-${now()}`, title: "🔔 リピごち", body: "通知が届きました。献立を決める日や、今夜の一品をお知らせします。", url: "" })
        .catch((error) => { throw new ApiError(502, "push_failed", `通知を送れませんでした（${error?.statusCode || "?"}）。`); });
      return { ok: true };
    },
    // ── 運営への知らせ（「⚡️ 異議あり」が届いた時。APP_MAP §52-12）。運営の端末を5台まで覚える。
    async adminSubscribe(body) {
      required();
      const subscription = validSubscription(body?.subscription);
      const key = keyOf(subscription.endpoint);
      for (let i = 0; i < 6; i += 1) {
        const got = await store.get("push/admin");
        const sentOps = got?.envelope?.subs?.find(x => x.key === key)?.sentOps || {};
        const subs = [...(got?.envelope?.subs || []).filter((x) => x.key !== key), { key, subscription, operations: body.operations === true, sentOps, at: new Date(now()).toISOString() }].slice(-ADMIN_DEVICES);
        if (await store.put("push/admin", { subs }, { ifGeneration: got?.generation ?? 0 }).catch(() => null)) return { ok: true, devices: subs.length, operations: body.operations === true };
      }
      throw new ApiError(429, "push_busy", "混雑しています。");
    },
    // 端末の登録を外す（登録の宛先を知っている端末だけが外せる）。
    async adminUnsubscribe(body) {
      required();
      const key = keyOf(String(body?.endpoint || ""));
      for (let i = 0; i < 6; i += 1) {
        const got = await store.get("push/admin");
        const subs = (got?.envelope?.subs || []).filter((x) => x.key !== key);
        if (!got || subs.length === got.envelope.subs?.length) return { ok: true };
        if (await store.put("push/admin", { subs }, { ifGeneration: got.generation }).catch(() => null)) return { ok: true };
      }
      throw new ApiError(429, "push_busy", "通知の停止ができませんでした。もう一度お試しください。");
    },
    async adminDevices() {
      required();
      const subs = (await store.get("push/admin"))?.envelope?.subs || [];
      return { devices: subs.length, operations: subs.filter(s => s.operations).length };
    },
    // 異議を運営の端末へ。続けて届いた時は15分に1回にまとめる（間の分は数だけ数えて、次の知らせ・定期実行で送る）。
    // 送れてから「送った時刻」を進める（送れなかった時は数に足して、定期実行で送り直す。Claude review #217）。
    async notifyAdmins(item = {}) {
      required();
      const subs = (await store.get("push/admin"))?.envelope?.subs || [];
      if (!subs.length) return { sent: 0 };
      const t = now();
      const got = await store.get("push/admin-notify");
      const doc = got?.envelope || { lastAt: "", pending: 0 };
      if (doc.lastAt && t - Date.parse(doc.lastAt) < ADMIN_GAP) { await countAdmin(1); return { queued: true }; }
      const more = doc.pending || 0;
      const sent = await sendAdmins({ id: `objection-${t}`, title: text(item.title, 60) || "⚡️ 異議あり", body: `${text(item.body, 140)}${more ? `（ほか${more}件）` : ""}`, url: ADMIN_URL }, subs);
      if (sent) await markAdminSent(t, more); else await countAdmin(1);
      return { sent };
    },
    // 登録した端末にだけ、試しに送る（ほかの運営の端末には送らない。Claude review #217）。
    async adminTest(body = {}) {
      required();
      const key = keyOf(String(body?.endpoint || ""));
      const subs = ((await store.get("push/admin"))?.envelope?.subs || []).filter((x) => x.key === key);
      if (!subs.length) throw new ApiError(404, "not_subscribed", "この端末はまだ登録されていません。");
      const n = await sendAdmins({ id: `admin-test-${now()}`, title: "⚡️ リピごち 運営", body: "この端末に「異議あり」の知らせが届きます。", url: ADMIN_URL }, subs);
      if (!n) throw new ApiError(502, "push_failed", "通知を送れませんでした。");
      return { ok: true, sent: n };
    },
    // 定期実行：時間になったお知らせを送る。4分以内に呼ばれたら何もしない。
    async tick() {
      required();
      const t = now();
      const last = await store.get("push/tick");
      if (last && t - Date.parse(last.envelope.at) < 4 * 60_000) return { skipped: true };
      if (!(await store.put("push/tick", { at: new Date(t).toISOString() }, { ifGeneration: last?.generation ?? 0 }).catch(() => null))) return { skipped: true };
      const subs = (await store.get("push/index"))?.envelope?.subs || [];
      let sent = 0, gone = 0;
      for (const key of subs) {
        const got = await store.get(`push/subs/${key}`);
        const doc = got?.envelope;
        if (!doc?.subscription) continue;
        const due = (doc.schedule || []).filter((x) => !doc.sent?.includes(x.id) && Date.parse(x.at) <= t && Date.parse(x.at) > t - LATE);
        if (!due.length) continue;
        // 同じ端末に一度にたくさん届かないよう、いちばん新しい1つだけ送り、ほかは送ったことにする。
        const item = due[due.length - 1];
        let dead = false;
        await deliver(doc, item).then(() => { sent += 1; }).catch((error) => { if ([404, 410].includes(error?.statusCode)) dead = true; });
        if (dead) { gone += 1; await store.put(`push/subs/${key}`, { deleted: true }, { ifGeneration: got.generation }).catch(() => {}); await updateIndex((s) => s.delete(key)); continue; }
        await store.put(`push/subs/${key}`, { ...doc, sent: [...(doc.sent || []), ...due.map((x) => x.id)].slice(-80) }, { ifGeneration: got.generation }).catch(() => {});
      }
      // まとめて待たせていた異議の知らせ（15分たった分）。送れた時だけ数を減らす。
      const waiting = (await store.get("push/admin-notify"))?.envelope;
      if (waiting?.pending > 0 && t - (Date.parse(waiting.lastAt || "") || 0) >= ADMIN_GAP) {
        const n = waiting.pending;
        if (await sendAdmins({ id: `objection-${t}`, title: "⚡️ 異議あり", body: `新しい知らせが${n}件あります。`, url: ADMIN_URL }).catch(() => 0)) await markAdminSent(t, n);
      }
      await checkOperations(t).catch(() => console.warn("運営通知の点検に失敗しました"));
      return { sent, gone, subs: subs.length };
    }
  };
}
