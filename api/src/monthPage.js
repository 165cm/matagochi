import { randomBytes } from "node:crypto";
import { ApiError } from "./errors.js";

// 📅 月の食卓の専用ページ（APP_MAP §82。2026-12-10 のユーザーの判断）
// - 本人が「ページを作る」を押した時だけ、その月のカレンダー（日付・料理名・動画の URL・作り手・絵）を置く
// - URL は推測できない16文字（家庭の ID・年月からは作らない。番号を変えて他の家庭を見られないように）
// - 同じ家庭・同じ月は同じ URL のまま中身を新しくする。「公開をやめる」で消す
// - 絵は、同じ場所のアプリの絵（assets/…）か、端末が小さくした画像（data URL）だけ。写真は本人が選んだ時だけ端末が送る
// - 家族の評価は「次に食べたい頃」の種類だけ（名前は受け取らない。2026-12-10 のユーザーの判断）。メモは受け取らない。見る人に家庭の ID は返さない
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const ID = /^[A-Za-z0-9]{16}$/;
const ASSET = /^assets\/[\w./-]{1,160}\.(webp|png|jpe?g)$/;
const DATA = /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/;
export const MONTH_PAGE_MAX_IMAGE = 80_000; // 1枚の data URL の文字数（240px の WebP なら 10〜30KB）
export const MONTH_PAGE_MAX_TOTAL = 3_000_000; // 1ページの絵の合計の文字数
const MAX_ITEMS_PER_DAY = 4;
const CYCLES = ["tomorrow", "weekly", "twice_month", "monthly", "pause", "never"];
const ratingsOf = (v) => (Array.isArray(v) ? v.filter((c) => CYCLES.includes(c)).slice(0, 8).sort((a, b) => CYCLES.indexOf(a) - CYCLES.indexOf(b)) : []);
const B62 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";

const text = (v, n) => (typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, n) : "");
const link = (v) => { const t = typeof v === "string" ? v.trim() : ""; return t.length <= 400 && /^https?:\/\/[^\s"'<>]+$/i.test(t) ? t : ""; };
export function newPageId(bytes = randomBytes) {
  let out = "";
  while (out.length < 16) for (const b of bytes(24)) if (b < 248 && out.length < 16) out += B62[b % 62];
  return out;
}

// 送られた中身を、決まった形にそろえる（知らない欄は捨てる）
export function cleanMonthPage(body) {
  const month = String(body?.month || "");
  if (!MONTH.test(month)) throw new ApiError(400, "invalid_month", "年月の形が正しくありません。");
  if (!Array.isArray(body?.days) || body.days.length > 31) throw new ApiError(400, "invalid_days", "日付の一覧が正しくありません。");
  let total = 0;
  const seen = new Set();
  const days = [];
  for (const d of body.days) {
    const date = String(d?.date || "");
    if (!date.startsWith(`${month}-`) || !/^\d{4}-\d{2}-\d{2}$/.test(date) || seen.has(date)) throw new ApiError(400, "invalid_days", "日付の一覧が正しくありません。");
    seen.add(date);
    const items = (Array.isArray(d.items) ? d.items : []).slice(0, MAX_ITEMS_PER_DAY).map((it) => {
      let img = typeof it?.img === "string" ? it.img : "";
      if (DATA.test(img)) {
        if (img.length > MONTH_PAGE_MAX_IMAGE) throw new ApiError(413, "image_too_large", "絵の容量が上限を超えています。");
        total += img.length;
      } else if (!ASSET.test(img) || img.includes("..")) img = "";
      // thumb：YouTube の動画の ID（11文字）。ページはそのサムネイルを先に出し、読めない時は img（2026-12-10 のユーザーの判断）
      const thumb = typeof it?.thumb === "string" && /^[\w-]{11}$/.test(it.thumb) ? it.thumb : "";
      return { title: text(it?.title, 60) || "わが家の一皿", url: link(it?.url), author: text(it?.author, 40), img, thumb, ratings: ratingsOf(it?.ratings) };
    });
    if (items.length) days.push({ date, items });
  }
  if (!days.length) throw new ApiError(400, "invalid_days", "この月の記録がありません。");
  if (total > MONTH_PAGE_MAX_TOTAL) throw new ApiError(413, "page_too_large", "ページの容量が上限を超えています。写真を外してお試しください。");
  days.sort((a, b) => a.date.localeCompare(b.date));
  return { month, title: text(body.title, 40) || `${Number(month.slice(5))}月のわたしの食卓`, days };
}

export function createMonthPages(store, { now = Date.now, makeId = newPageId } = {}) {
  const ready = () => { if (!store) throw new ApiError(503, "catalog_not_configured", "保存先が未設定です。"); };
  const pageKey = (id) => `month-page/${id}`;
  const ownKey = (household, month) => `month-page-own/${household}/${month}`;
  return {
    // 作る・新しくする。同じ家庭・同じ月なら同じ URL
    async publish(body, household) {
      ready();
      if (!household) throw new ApiError(400, "household_required", "家庭の識別子がありません。");
      const page = cleanMonthPage(body);
      const own = await store.get(ownKey(household, page.month));
      let id = ID.test(String(own?.envelope?.id || "")) ? own.envelope.id : "";
      const before = id ? await store.get(pageKey(id)) : null;
      if (!id) {
        for (let i = 0; i < 5 && !id; i++) { const next = makeId(); if (!(await store.get(pageKey(next)))) id = next; }
        if (!id) throw new ApiError(503, "page_busy", "混雑しています。しばらくしてからお試しください。");
      }
      const at = new Date(now()).toISOString();
      const saved = await store.put(pageKey(id), { ...page, household, createdAt: before?.envelope?.createdAt || at, updatedAt: at });
      if (!saved) throw new ApiError(503, "page_busy", "混雑しています。しばらくしてからお試しください。");
      if (!own) await store.put(ownKey(household, page.month), { id });
      return { id, month: page.month, updatedAt: at };
    },
    // 見る（だれでも。家庭の ID は返さない）
    async read(id) {
      ready();
      if (!ID.test(String(id || ""))) throw new ApiError(404, "page_not_found", "ページが見つかりません。");
      const got = await store.get(pageKey(id));
      if (!got?.envelope) throw new ApiError(404, "page_not_found", "ページが見つかりません（公開をやめたのかもしれません）。");
      const { household, ...page } = got.envelope;
      return page;
    },
    // 公開をやめる（作った家庭だけ）
    async remove(month, household) {
      ready();
      if (!household) throw new ApiError(400, "household_required", "家庭の識別子がありません。");
      if (!MONTH.test(String(month || ""))) throw new ApiError(400, "invalid_month", "年月の形が正しくありません。");
      const own = await store.get(ownKey(household, month));
      const id = own?.envelope?.id;
      if (ID.test(String(id || ""))) await store.remove(pageKey(id));
      await store.remove(ownKey(household, month));
      return { removed: !!id };
    },
  };
}
