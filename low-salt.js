/* 🧂 減塩版（プラスの機能。APP_MAP §83）
   ・元のレシピは書きかえない。「どの材料を・どの分量に」の差分（changes）と、物足りなさの補い方（tips）だけを持つ
   ・減らすのは塩気の強い調味料の分量だけ。材料を足したり別の商品に替えたりはしない（買い物が増えないように）
   ・案は AI（サーバー）が出す。AI が使えない・おかしい時は、この決まった表（RULES）で減らす（0円・すぐ・電波なし）
   ・塩分の数字は AI に言わせない。減らす前と後を、アプリの計算（daily-ui.js estimateRecipeNutrition）で出す
   純粋な関数だけ（テストしやすいように）。 */
(function (root) {
  // 減らし方の表（2026-12-10）。上から順に見る（減塩しょうゆ・液体のスープは減らさない）。
  // factor：元の分量に掛ける数。tip：補い方の種類（TIPS）。
  const RULES = [
    { re: /減塩/, factor: 1 },
    { re: /薄口しょうゆ|うすくち醤油|薄口醤油|しょうゆ|醤油/, factor: 0.7, tip: "sour" },
    { re: /みそ|味噌/, factor: 0.75, tip: "umami" },
    { re: /白だし|めんつゆ/, factor: 0.7, tip: "umami" },
    { re: /ぽん酢|ポン酢|味ぽん|味ポン/, factor: 0.7, tip: "sour" },
    { re: /オイスターソース|焼肉のたれ|焼き肉のたれ|焼肉のタレ|ウスターソース|中濃ソース|とんかつソース|^ソース$/, factor: 0.7, tip: "aroma" },
    { re: /豆板醤|コチュジャン|甜麺醤/, factor: 0.75, tip: "aroma" },
    { re: /鶏ガラスープ|鶏がらスープ|中華だし|中華スープ|コンソメ|和風だし|だしの素|ほんだし|顆粒だし|ウェイパー|創味シャンタン|ブイヨン/, factor: 0.6, tip: "umami", stock: true },
    { re: /塩麹|塩こうじ/, factor: 0.7, tip: "aroma" },
    { re: /塩こしょう|塩コショウ/, factor: 0.6, tip: "aroma" },
    { re: /^塩$|食塩|粗塩|ハーブソルト|^塩[(（]/, factor: 0.5, tip: "aroma" },
  ];
  const TIPS = {
    sour: "🍋 物足りなければ、酢やレモンを少し（酸味で塩気を感じやすくなります）",
    umami: "🐟 だしやかつお節のうま味を濃いめに（薄さを感じにくくなります）",
    aroma: "🌶 こしょう・しょうが・にんにく・ねぎなど、香りを強めに",
    taste: "🥄 仕上げに味見して、足すなら少しずつ",
  };

  const half = (s) => String(s || "")
    .replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/／/g, "/").replace(/．/g, ".")
    .replace(/½/g, "1/2").replace(/⅓/g, "1/3").replace(/⅔/g, "2/3").replace(/¼/g, "1/4").replace(/¾/g, "3/4")
    .trim();
  // 「2」「1/2」「1と1/2」「1.5」→ 数
  function num(tok) {
    const s = String(tok || "").trim();
    let m = s.match(/^(\d+)\s*と\s*(\d+)\s*\/\s*(\d+)$/);
    if (m) return Number(m[3]) > 0 ? Number(m[1]) + Number(m[2]) / Number(m[3]) : null;
    m = s.match(/^(\d+)\s*\/\s*(\d+)$/);
    if (m) return Number(m[2]) > 0 ? Number(m[1]) / Number(m[2]) : null;
    m = s.match(/^\d+(?:\.\d+)?$/);
    return m ? Number(s) : null;
  }
  const NUM = "(\\d+\\s*と\\s*\\d+\\s*\\/\\s*\\d+|\\d+\\s*\\/\\s*\\d+|\\d+(?:\\.\\d+)?)";
  const TAIL = "\\s*(?:[（(][^）)]*[)）])?$";
  // 量れる分量だけ読む（範囲「1〜2」・「適量」などは読まない＝減らさない）。
  // 返り値：{ kind: "tsp"（小さじに直した数）| "g" | "ml" | "piece", val }
  function parse(amount) {
    const s = half(amount).replace(/^約\s*/, "");
    let m = s.match(new RegExp(`^(大さじ|小さじ)\\s*${NUM}${TAIL}`));
    if (m) { const v = num(m[2]); return v > 0 ? { kind: "tsp", val: m[1] === "大さじ" ? v * 3 : v } : null; }
    m = s.match(new RegExp(`^${NUM}\\s*(g|グラム|ml|mL|cc)${TAIL}`, "i"));
    if (m) { const v = num(m[1]); return v > 0 ? { kind: /g|グラム/i.test(m[2]) ? "g" : "ml", val: v } : null; }
    m = s.match(new RegExp(`^${NUM}\\s*(個|本|袋)${TAIL}`));
    if (m) { const v = num(m[1]); return v > 0 ? { kind: "piece", val: v, unit: m[2] } : null; }
    return null;
  }
  const FRAC = { 0.125: "1/8", 0.25: "1/4", 0.5: "1/2", 0.75: "3/4" };
  const frac = (x) => {
    const whole = Math.floor(x + 1e-9), rest = Math.round((x - whole) * 1000) / 1000;
    const tbl = { 0.125: "1/8", 0.25: "1/4", 0.333: "1/3", 0.5: "1/2", 0.667: "2/3", 0.75: "3/4" };
    const r = tbl[rest] || (rest ? FRAC[rest] : "");
    if (!r) return String(whole);
    return whole ? `${whole}と${r}` : r;
  };
  const nearest = (x, steps) => steps.reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a));
  // 小さじの数 → 家で量れる書き方（3 以上は大さじ。大さじは 1/4・1/3・1/2・2/3・3/4 きざみ、小さじは 1/4 きざみ・最小 1/8）
  function spoon(tsp) {
    if (tsp >= 3) {
      const t = tsp / 3, whole = Math.floor(t);
      const parts = [0, 0.25, 1 / 3, 0.5, 2 / 3, 0.75, 1];
      const p = nearest(t - whole, parts);
      const v = whole + p;
      return { val: v * 3, text: `大さじ${frac(Math.round(v * 1000) / 1000)}` };
    }
    const v = tsp < 0.25 ? 0.125 : Math.max(0.25, Math.round(tsp * 4) / 4);
    return { val: v, text: `小さじ${frac(v)}` };
  }
  // 分量を factor 倍に（量れる書き方で）。減らないなら null（元のまま）。
  function scaleAmount(amount, factor) {
    const p = parse(amount);
    if (!p || !(factor > 0) || factor >= 1) return null;
    const target = p.val * factor;
    let out;
    if (p.kind === "tsp") out = spoon(target);
    else if (p.kind === "piece") { const v = Math.max(0.5, Math.round(target * 2) / 2); out = { val: v, text: `${frac(v)}${p.unit}` }; }
    else { const v = Math.max(1, target >= 20 ? Math.round(target / 5) * 5 : Math.round(target)); out = { val: v, text: `${v}${p.kind}` }; }
    return out.val < p.val - 1e-9 ? out.text : null;
  }
  function ruleFor(name, amount = "") {
    const n = String(name || "").trim();
    const rule = RULES.find((r) => r.re.test(n));
    if (!rule || rule.factor >= 1) return null;
    // 水で溶いたスープ（鶏ガラスープ 400ml など）は、素の量が分からないので減らさない
    if (rule.stock && !/の素|顆粒|粉末|ほんだし|ウェイパー|創味シャンタン|キューブ|固形/.test(n)) {
      const p = parse(amount);
      if (!p || p.kind === "ml" || (p.kind === "g" && p.val >= 50) || /スープ$/.test(n) && p.kind !== "tsp") return null;
    }
    return rule;
  }
  // 決まった表で作る減塩版：{ changes: [{ i, name, from, amount }], tips }
  function fromTable(recipe) {
    const ings = Array.isArray(recipe?.ingredients) ? recipe.ingredients : [];
    const changes = [], kinds = new Set();
    ings.forEach((ing, i) => {
      const rule = ruleFor(ing?.name, ing?.amount);
      if (!rule) return;
      const amount = scaleAmount(ing.amount, rule.factor);
      if (!amount) return;
      changes.push({ i, name: String(ing.name), from: String(ing.amount), amount });
      if (rule.tip) kinds.add(rule.tip);
    });
    const tips = [...kinds].slice(0, 2).map((k) => TIPS[k]);
    if (changes.length) tips.push(TIPS.taste);
    return { changes, tips, source: "table" };
  }
  const clip = (v, n) => (typeof v === "string" ? v.replace(/[\u0000-\u001f<>]/g, " ").trim().slice(0, n) : "");
  // AI の案を確かめる：塩気の強い調味料だけ・量れる分量で・元より少なく・0 にしない。だめな行は捨てる。
  function fromAi(recipe, raw) {
    const ings = Array.isArray(recipe?.ingredients) ? recipe.ingredients : [];
    const seen = new Set(), changes = [];
    for (const c of Array.isArray(raw?.changes) ? raw.changes : []) {
      const i = Number(c?.no) - 1, ing = ings[i];
      if (!Number.isInteger(i) || !ing || seen.has(i) || !ruleFor(ing.name, ing.amount)) continue;
      const amount = clip(c.amount, 20), before = parse(ing.amount), after = parse(amount);
      if (!before || !after || after.kind !== before.kind || !(after.val > 0) || after.val >= before.val - 1e-9) continue;
      // 減らしすぎ（元の3割未満）は、味が崩れるので使わない
      if (after.val < before.val * 0.3) continue;
      seen.add(i);
      changes.push({ i, name: String(ing.name), from: String(ing.amount), amount, ...(clip(c.why, 30) ? { why: clip(c.why, 30) } : {}) });
    }
    const tips = (Array.isArray(raw?.tips) ? raw.tips : []).map((t) => clip(t, 40)).filter((t) => t && !/\d+(?:\.\d+)?\s*g|塩分|血圧|病気|治療|予防/.test(t)).slice(0, 3);
    return { changes, tips: changes.length ? tips : [], source: "ai" };
  }
  // 材料の一覧に減塩版を重ねる。元の分量が変わっている材料（作り方を直した後など）には重ねない。
  // 変えた材料には lowSaltFrom（元の分量）を付ける（画面で「動画は大さじ2」と見せる）。
  function apply(ingredients, variant) {
    const list = Array.isArray(ingredients) ? ingredients : [];
    const by = new Map((variant?.changes || []).map((c) => [c.i, c]));
    return list.map((ing, i) => {
      const c = by.get(i);
      if (!c || String(ing?.name || "") !== c.name || String(ing?.amount || "") !== c.from) return ing;
      return { ...ing, amount: c.amount, lowSaltFrom: c.from };
    });
  }
  // いまの材料に、まだ当てはまる変更の数（0 なら作り直しが要る）
  const liveCount = (ingredients, variant) => apply(ingredients, variant).filter((x) => x?.lowSaltFrom != null).length;

  const LowSalt = { RULES, TIPS, parse, scaleAmount, ruleFor, fromTable, fromAi, apply, liveCount };
  if (typeof module !== "undefined" && module.exports) module.exports = LowSalt;
  root.LowSalt = LowSalt;
})(typeof globalThis !== "undefined" ? globalThis : this);
