import { createHash } from "node:crypto";
import { ApiError } from "./errors.js";

// 🧂 減塩版の案（プラスの機能。APP_MAP §83）。
// - AI が出すのは「何番の材料を、どの分量に」と、物足りなさの補い方（tips）だけ。塩分の数字は出させない（数字はアプリが計算する）
// - ここでは形だけ確かめる（番号・文字の長さ・数）。塩気の強い調味料か・元より少ないかは、端末（low-salt.js fromAi）が確かめる
// - 同じ動画の同じ材料・手順なら、答えを保存して使い回す（AI を呼ばない・1日の回数も数えない）。自分で書いたレシピ（動画なし）は保存しない
// - AI を呼ぶ時だけ、家庭の1日の上限（tickets）の1回。失敗したら戻す
export const LOW_SALT_CACHE_VERSION = 1;
const text = (v, n) => (typeof v === "string" ? v.replace(/[\u0000-\u001f]/g, " ").trim().slice(0, n) : "");

export function cleanLowSaltRequest(body) {
  const ingredients = (Array.isArray(body?.ingredients) ? body.ingredients : []).slice(0, 40)
    .map((x) => ({ name: text(x?.name, 40), amount: text(x?.amount, 30) }));
  const steps = (Array.isArray(body?.steps) ? body.steps : []).slice(0, 30).map((s) => text(s, 300));
  if (!ingredients.some((x) => x.name)) throw new ApiError(400, "invalid_recipe", "材料がありません。");
  const videoId = /^[\w-]{11}$/.test(String(body?.videoId || "")) ? String(body.videoId) : "";
  return { title: text(body?.title, 80), ingredients, steps, videoId };
}

export function normalizeLowSalt(raw, count) {
  const changes = [];
  const seen = new Set();
  for (const c of Array.isArray(raw?.changes) ? raw.changes : []) {
    const no = Math.round(Number(c?.no));
    const amount = text(c?.amount, 20);
    if (!Number.isInteger(no) || no < 1 || no > count || seen.has(no) || !amount) continue;
    seen.add(no);
    changes.push({ no, amount, ...(text(c?.why, 30) ? { why: text(c.why, 30) } : {}) });
  }
  const tips = (Array.isArray(raw?.tips) ? raw.tips : []).map((t) => text(t, 40)).filter(Boolean).slice(0, 3);
  return { changes: changes.slice(0, 12), tips };
}

const cacheKey = (r) => `low-salt/v${LOW_SALT_CACHE_VERSION}/${r.videoId}/${createHash("sha256").update(JSON.stringify([r.title, r.ingredients, r.steps])).digest("hex").slice(0, 24)}`;

export function createLowSaltDesk(store, { propose, tickets, reserveBudget = async () => {} } = {}) {
  return {
    async convert(body, household = "", { unlimited = false } = {}) {
      const recipe = cleanLowSaltRequest(body);
      const key = recipe.videoId && store ? cacheKey(recipe) : "";
      if (key) {
        const hit = await store.get(key).catch(() => null);
        if (hit?.envelope?.changes) return { ...normalizeLowSalt(hit.envelope, recipe.ingredients.length), cached: true };
      }
      if (!propose) throw new ApiError(503, "ai_not_configured", "AI の準備ができていません。");
      if (!unlimited) {
        if (!tickets) throw new ApiError(503, "catalog_not_configured", "保存先が未設定です。");
        if (!household) throw new ApiError(400, "household_required", "家庭の識別子がありません。");
      }
      if (tickets) await tickets.spend(household, { unlimited });
      let out;
      try {
        await reserveBudget();
        out = normalizeLowSalt(await propose(recipe), recipe.ingredients.length);
      } catch (error) {
        if (tickets) await tickets.refund(household, { unlimited }).catch(() => {});
        throw error;
      }
      if (key && out.changes.length) await store.put(key, out).catch(() => {});
      return { ...out, cached: false };
    },
  };
}
