/* Pure planning rules, shared by the browser and Node regression tests. */
(function (root) {
  const Taste = typeof module !== "undefined" && module.exports ? require("./taste.js") : root.FoodTaste;
  const Persona = typeof module !== "undefined" && module.exports ? require("./dinner-persona.js") : root.DinnerPersona;
  const SkillDB = () => (typeof module !== "undefined" && module.exports ? require("./skills.js") : root.Skills);
  const Starter = typeof module !== "undefined" && module.exports ? require("./starter-recipes.js") : root.StarterRecipes;
  const copy = (value) => JSON.parse(JSON.stringify(value));
  // 料理ごとの答えを覚えて使い回す（同じ料理なら答えが変わらない判定だけ。2026-11-07：400品でも速く）。
  // 料理の中身（料理名・材料・手順など sigOf の文字）が変わったら計算し直す。返す値は写しにする（呼んだ側が書きかえても覚えた値は変わらない）。
  function memoByRecipe(fn, sigOf, out = (v) => v) {
    const cache = new WeakMap();
    return function (recipe, ...rest) {
      if (!recipe || typeof recipe !== "object" || rest.length) return fn(recipe, ...rest);
      const sig = sigOf(recipe);
      const hit = cache.get(recipe);
      if (hit && hit.sig === sig) return out(hit.value);
      const value = fn(recipe);
      cache.set(recipe, { sig, value });
      return out(value);
    };
  }
  const namesSig = (r) => (r.ingredients || []).map((i) => (i && i.name) || "").join("\u0001");
  const recipeSig = (r) => [r.title || "", namesSig(r), (r.steps || []).join("\u0001"), (r.planning?.equipment || []).join("\u0001"), r.planning?.minutes || "", (r.planning?.tastes || r.tags || []).join("\u0001"), r.id || "", r.starterId || ""].join("\u0002");
  // 人数：1〜12人（アプリの設定と同じ範囲）。それ以外は1人分。
  const servingsOf = (value) => {
    const n = Number(value);
    return Number.isInteger(n) && n >= 1 && n <= 12 ? n : 1;
  };
  const list = (value) =>
    Array.isArray(value)
      ? [
          ...new Set(
            value
              .filter((x) => typeof x === "string")
              .map((x) => x.trim())
              .filter(Boolean),
          ),
        ]
      : [];
  const ownership = (value) =>
    Object.fromEntries(
      Object.entries(value || {}).filter(
        ([k, v]) => k.length < 100 && ["have", "none", "unknown"].includes(v),
      ),
    );
  const equipment = [
    "コンロ",
    "電子レンジ",
    "炊飯器",
    "オーブン",
    "トースター",
    "フライパン",
    "鍋",
    "包丁",
    "まな板",
    "キッチンばさみ",
    "耐熱ボウル",
    "ざる",
    "計量スプーン",
    "はかり",
    "ふた",
    "電気ケトル",
    "圧力鍋",
    "ミキサー",
    "ホットプレート",
  ];
  // Product defaults, not measured ownership statistics. Apply only when this setup screen is visited.
  const equipmentGroups = [
    {label: "基本の道具", hint: "まずはここから。未回答の基本の道具は「ある」が初期値です。", defaultValue: "have", names: ["コンロ", "電子レンジ", "フライパン", "鍋", "包丁", "まな板", "ざる", "ふた", "計量スプーン", "キッチンばさみ", "耐熱ボウル"]},
    {label: "あると便利", hint: "持っているものをタップして追加しましょう。", defaultValue: "none", names: ["炊飯器", "トースター", "電気ケトル"]},
    {label: "こだわりの道具", hint: "使える道具があれば、料理の幅が広がります。", defaultValue: "none", names: ["オーブン", "はかり", "圧力鍋", "ミキサー", "ホットプレート"]}
  ];
  function equipmentDefaults(current = {}) {
    return {...Object.fromEntries(equipmentGroups.flatMap(group => group.names.map(name => [name, group.defaultValue]))), ...current};
  }
  // スーパーの売り場（棚）をイメージした常備品の分類（詳しい設定の5画面とも対応）
  const pantry = {
    "調味料・油": [
      "塩",
      "砂糖",
      "しょうゆ",
      "みそ",
      "酢",
      "みりん",
      "料理酒",
      "サラダ油",
      "オリーブ油",
      "ごま油",
    ],
    "つゆ・たれ・ソース": [
      "めんつゆ",
      "白だし",
      "ポン酢",
      "マヨネーズ",
      "ケチャップ",
      "中濃ソース",
      "焼肉のたれ",
    ],
    "だし・中華・スパイス": [
      "和風だし",
      "鶏ガラスープの素",
      "コンソメ",
      "オイスターソース",
      "豆板醤",
      "こしょう",
      "にんにく",
      "しょうが",
      "カレー粉",
      "七味",
    ],
    "粉・乾物・缶詰": [
      "小麦粉",
      "片栗粉",
      "パン粉",
      "ごま",
      "のり",
      "乾燥わかめ",
      "かつお節",
      "ツナ缶",
      "トマト缶",
    ],
    "米・パン・麺・冷蔵": [
      "米",
      "パスタ",
      "うどん",
      "食パン",
      "バター",
    ],
  };

  // 品目ごとのデフォルト賞味期限・開封後の買い替え目安（日）
  const DEFAULT_PANTRY_CYCLES = {
    食パン: 7,
    牛乳: 7,
    豆乳: 7,
    豆腐: 7,
    納豆: 7,
    卵: 14,
    ヨーグルト: 14,
    ハム: 14,
    ベーコン: 14,
    ウインナー: 14,
    チーズ: 21,
    ピザ用チーズ: 21,
    スライスチーズ: 21,
    米: 30,
    バター: 30,
    めんつゆ: 30,
    白だし: 30,
    にんにく: 30,
    しょうが: 30,
    マヨネーズ: 60,
    ポン酢: 60,
    焼肉のたれ: 60,
    ドレッシング: 60,
    サラダ油: 60,
    オリーブ油: 60,
    ごま油: 60,
    にんにくチューブ: 60,
    しょうがチューブ: 60,
    わさび: 60,
    からし: 60,
    しょうゆ: 90,
    みりん: 90,
    料理酒: 90,
    みそ: 90,
    ケチャップ: 90,
    中濃ソース: 90,
    ウスターソース: 90,
    オイスターソース: 90,
    豆板醤: 90,
    コチュジャン: 90,
    ラー油: 90,
    ごま: 90,
    すりごま: 90,
    のり: 90,
    かつお節: 90,
    酢: 180,
    小麦粉: 180,
    薄力粉: 180,
    強力粉: 180,
    片栗粉: 180,
    パン粉: 180,
    和風だし: 180,
    鶏ガラスープの素: 180,
    コンソメ: 180,
    こしょう: 180,
    カレー粉: 180,
    七味: 180,
    パスタ: 180,
    うどん: 180,
    乾燥わかめ: 180,
    塩: 365,
    砂糖: 365,
    ツナ缶: 365,
    トマト缶: 365,
  };

  function defaultPantryCycle(name) {
    if (!name) return 90;
    const raw = String(name).normalize("NFKC").trim();
    const k = shoppingName(raw);
    if (DEFAULT_PANTRY_CYCLES[raw]) return DEFAULT_PANTRY_CYCLES[raw];
    if (DEFAULT_PANTRY_CYCLES[k]) return DEFAULT_PANTRY_CYCLES[k];
    if (/食パン|牛乳|豆乳|豆腐|納豆|もやし|生麺/.test(k)) return 7;
    if (/卵|たまご|玉子|ヨーグルト|ハム|ベーコン|ウインナー|ソーセージ/.test(k)) return 14;
    if (/米|バター|マーガリン|チーズ|めんつゆ|白だし/.test(k)) return 30;
    if (/マヨ|ポン酢|ぽん酢|たれ|タレ|ドレッシング|チューブ|わさび|からし|(?:油|オイル)$/.test(k) && !/ラー油|オイスター/.test(k)) return 60;
    if (/しょうゆ|醤油|みりん|酒|みそ|味噌|ケチャップ|ソース|豆板醤|コチュジャン|甜麺醤|ラー油|ごま|胡麻|のり|海苔|かつお節/.test(k)) return 90;
    if (/塩|砂糖|はちみつ|蜂蜜|缶/.test(k)) return 365;
    if (/酢|粉|だし|出汁|コンソメ|鶏ガラ|ブイヨン|こしょう|胡椒|スパイス|カレー|七味|一味|パスタ|スパゲ|麺|そば|そうめん|わかめ|ひじき|昆布|乾|ルウ|ルー/.test(k)) return 180;
    return 90;
  }

  const SUBSTITUTE_HINTS = {
    みりん: "酒＋砂糖（3:1）",
    料理酒: "白ワイン または 水",
    酒: "白ワイン または 水",
    砂糖: "みりん または はちみつ",
    はちみつ: "砂糖 または メープルシロップ",
    コンソメ: "鶏ガラスープの素 または 和風だし",
    鶏ガラスープの素: "コンソメ または 中華だし",
    和風だし: "めんつゆ または 白だし",
    めんつゆ: "しょうゆ＋みりん＋和風だし",
    白だし: "めんつゆ（薄め）または 和風だし＋塩",
    片栗粉: "小麦粉 または コーンスターチ",
    小麦粉: "片栗粉 または 米粉",
    パン粉: "食パン（すりおろし）または クラッカー",
    バター: "マーガリン または サラダ油",
    生クリーム: "牛乳＋バター",
    牛乳: "豆乳 または 水＋スキムミルク",
    ヨーグルト: "牛乳＋レモン汁",
    マヨネーズ: "ヨーグルト＋塩こしょう＋油",
    ケチャップ: "トマト缶＋砂糖＋酢",
    中濃ソース: "ウスターソース＋ケチャップ",
    オイスターソース: "しょうゆ＋砂糖＋中華だし",
    豆板醤: "味噌＋一味唐辛子＋醤油",
    コチュジャン: "味噌＋砂糖＋一味唐辛子",
    甜麺醤: "赤味噌＋砂糖＋ごま油",
    レモン汁: "酢 または ポン酢",
    酢: "レモン汁",
    ごま油: "サラダ油＋すりごま",
    にんにく: "にんにくチューブ または 生姜",
    しょうが: "生姜チューブ または にんにく",
    ローリエ: "省略可（なしでもOK）",
    パセリ: "省略可（彩り用）",
    トマト缶: "生トマト（刻み）または ケチャップ＋水",
    白ワイン: "料理酒 または 酒＋レモン汁少々",
    赤ワイン: "料理酒 または ぶどうジュース＋酢",
    ベーコン: "豚バラ肉 または ウインナー",
    ウインナー: "ベーコン または ハム"
  };

  function substituteHint(name) {
    if (!name) return "";
    const k = shoppingName(name);
    return SUBSTITUTE_HINTS[k] || SUBSTITUTE_HINTS[name] || "";
  }

  // スーパーの売り場（棚）ベースで常備品を分類する
  const PANTRY_SHELVES = [
    "調味料・油",
    "つゆ・たれ・ソース",
    "だし・中華・スパイス",
    "粉・乾物・缶詰",
    "米・パン・麺",
    "冷蔵・冷凍",
    "その他",
  ];

  function pantryCategoryOf(name) {
    if (!name) return "その他";
    const raw = String(name).normalize("NFKC").trim();
    const k = shoppingName(raw);
    if (/^冷凍|冷凍食品|[（(]冷凍|バター|マーガリン|チーズ|牛乳|豆乳|ヨーグルト|生クリーム|卵|たまご|玉子|豆腐|納豆|油揚げ|キムチ|漬物|梅干し|ハム|ベーコン|ウインナー/.test(raw)) {
      return "冷蔵・冷凍";
    }
    if (/米|ごはん|ご飯|パスタ|スパゲ|マカロニ|うどん|そば|蕎麦|そうめん|ラーメン|中華麺|食パン|(?<!フライ)パン(?!粉)|もち|餅|オートミール|シリアル/.test(k)) {
      return "米・パン・麺";
    }
    if (/(?<!カレー)粉(?!チーズ|花椒|山椒)|パン粉|コーンスターチ|ベーキングパウダー|ゼラチン|ホットケーキ|缶|レトルト|ルウ|ルー|のり|海苔|わかめ|ひじき|昆布|かつお節|削り節|干し|切り干し|高野豆腐|ごま(?!油|だれ|ドレッシング)|胡麻(?!油|だれ)|はるさめ|春雨|ふりかけ|ナッツ/.test(k)) {
      return "粉・乾物・缶詰";
    }
    if (/めんつゆ|白だし|ポン酢|ぽん酢|味ぽん|マヨ|ケチャップ|(?:中濃|ウスター|とんかつ|お好み)ソース|^ソース$|たれ|タレ|ドレッシング/.test(k) && !/オイスター|チリソース/.test(k)) {
      return "つゆ・たれ・ソース";
    }
    if (/だし|出汁|スープの素|鶏ガラ|コンソメ|ブイヨン|オイスター|ナンプラー|豆板醤|コチュジャン|甜麺醤|ラー油|チリソース|タバスコ|チューブ|こしょう|胡椒|にんにく|ニンニク|しょうが|生姜|カレー粉|スパイス|七味|一味|山椒|花椒|唐辛子|わさび|からし|マスタード|ハーブ|ローリエ/.test(raw)) {
      return "だし・中華・スパイス";
    }
    if (/塩|砂糖|はちみつ|蜂蜜|しょうゆ|醤油|みそ|味噌|酢|みりん|料理酒|酒|ワイン|(?:油|オイル)$/.test(k)) {
      return "調味料・油";
    }
    for (const [cat, items] of Object.entries(pantry)) {
      if (items.some((i) => i === name || shoppingName(i) === k)) {
        return cat === "米・パン・麺・冷蔵" ? "米・パン・麺" : cat;
      }
    }
    return "その他";
  }
  // Source threshold: at least 80% in MyVoice 2024 or Nadia 2026. Only missing answers are seeded.
  const pantryCommon = ["塩", "しょうゆ", "こしょう", "砂糖", "みそ", "マヨネーズ", "ケチャップ", "めんつゆ", "酢"];
  function pantryDefaults(current = {}, names = []) {
    return {...Object.fromEntries(names.filter(n => pantryCommon.includes(n)).map(n => [n, "have"])), ...current};
  }
  const PLAN_LEANS = ["fish", "meat", "quick", "light"];
  function profile(raw = {}) {
    return {
      detailedSetup: raw.detailedSetup === true,
      // 初回設定の順番の版（2＝2026-09-30 の整理後・3＝2026-10-28 の7画面）。途中の人の移し替えに使う（daily-ui.js migrateFunnel）。
      ...([2, 3, 4].includes(raw.funnelV) ? { funnelV: raw.funnelV } : {}),
      // いつもの夜ごはんの形（2026-11-15。初回設定で聞く）：okazu＝おかず＋ごはん／onedish＝丼・麺など1皿／mix＝どちらも
      ...(["okazu", "onedish", "mix"].includes(raw.mealShape) ? { mealShape: raw.mealShape } : {}),
      // 最初の献立を見て「寄せたい」と押した方向（魚・肉・手軽・さっぱり）。献立の点数に足すだけで、条件はゆるめない。
      planLean: Array.isArray(raw.planLean) ? [...new Set(raw.planLean.filter((x) => PLAN_LEANS.includes(x)))] : [],
      // 初回設定の確認の画面で選んだ「今夜から（true）／明日から（false）」。選んでいなければ持たない（時刻で決める）。
      ...(typeof raw.startTonight === "boolean" ? { startTonight: raw.startTonight } : {}),
      quickSetupIndex: Number.isInteger(raw.quickSetupIndex) && raw.quickSetupIndex >= 0 && raw.quickSetupIndex <= 20 ? raw.quickSetupIndex : null,
      picks: Array.isArray(raw.picks) ? raw.picks.filter((x) => typeof x === "string" && x.length < 40).slice(0, 12) : [],
      // はじめの質問（悩み・保存した動画・食費）。献立には使わず、案内の言葉と目安に使う。
      ...(raw.remindAdded === true ? { remindAdded: true } : {}),
      // 晩ごはんタイプ診断：1週間の割合・主食・外食のお店・いちばん大事なこと。
      ...(raw.ratio && typeof raw.ratio === "object" ? { ratio: Object.fromEntries(["wd", "we"].filter((part) => raw.ratio[part] && typeof raw.ratio[part] === "object").map((part) => [part, Object.fromEntries(["self", "out", "take", "deli"].map((k) => [k, Math.max(0, Math.min(part === "wd" ? 5 : 2, Math.round(Number(raw.ratio[part][k]) || 0)))]))])) } : {}),
      ...(raw.ratioSet === true ? { ratioSet: true } : {}),
      ...(Array.isArray(raw.staples) ? { staples: raw.staples.filter((x) => ["rice", "noodle", "bread", "other"].includes(x)) } : {}),
      ...(Array.isArray(raw.chains) ? { chains: raw.chains.filter((x) => /^[a-z]{2,12}$/.test(x)).slice(0, 3) } : {}),
      ...(typeof raw.priority === "string" && /^[a-z]{3,8}$/.test(raw.priority) ? { priority: raw.priority } : {}),
      ...(Array.isArray(raw.eaters) ? { eaters: raw.eaters.filter((x) => ["me", "partner", "kids", "teens", "parents", "friends"].includes(x)) } : {}),
      ...Object.fromEntries(["goal", "pain", "savedVideos", "foodBudget"].filter((k) => typeof raw[k] === "string" && raw[k].length < 20).map((k) => [k, raw[k]])),
      version: 1,
      completed: raw.completed === true,
      step: Math.min(15, Math.max(0, Number(raw.step) || 0)),
      // 初回設定の 5 は「5人以上」。設定の人数（最大12人）もそのまま使う（以前は6人以上が1人分になっていた）。
      servings: servingsOf(raw.servings),
      days: list(raw.days),
      period: Number(raw.period) === 7 ? 7 : 3,
      restrictions: list(raw.restrictions),
      dislikes: list(raw.dislikes),
      tastes: list(raw.tastes),
      tasteVotes: Taste.normalize(raw.tasteVotes),
      // 好きな料理（理想の12品から選んだもの・taste.js IDEAL）。選んだ時刻があれば、以前の味の答えより先に使う。
      dishPicks: Taste.normalizePicks(raw.dishPicks),
      ...(typeof raw.dishPicksAt === "string" && /^\d{4}-\d{2}-\d{2}T/.test(raw.dishPicksAt) ? { dishPicksAt: raw.dishPicksAt.slice(0, 30) } : {}),
      dinnerPriorities: Persona.normalize(raw.dinnerPriorities),
      tasteReturnStep: Number.isInteger(raw.tasteReturnStep) && raw.tasteReturnStep >= 0 && raw.tasteReturnStep <= 15 ? raw.tasteReturnStep : null,
      // 時計のダイヤルで5分きざみ（5〜60分）。
      weekdayMinutes: Number.isInteger(Number(raw.weekdayMinutes)) && Number(raw.weekdayMinutes) >= 5 && Number(raw.weekdayMinutes) <= 60 && Number(raw.weekdayMinutes) % 5 === 0
        ? Number(raw.weekdayMinutes)
        : null,
      weekendMinutes: [10, 20, 30, 60].includes(Number(raw.weekendMinutes))
        ? Number(raw.weekendMinutes)
        : null,
      skill: ["easy", "any"].includes(raw.skill) ? raw.skill : "unknown",
      // 料理スキル診断の結果（0＝未診断）と、レベルアップするかどうか
      skillLevel: [1, 2, 3, 4, 5].includes(Number(raw.skillLevel)) ? Number(raw.skillLevel) : 0,
      skillGrowth: raw.skillGrowth === "grow" ? "grow" : "steady",
      avoidTasks: list(raw.avoidTasks),
      equipment: ownership(raw.equipment),
      pantry: ownership(raw.pantry),
      shoppingFrequency: ["daily", "3days", "weekly"].includes(
        raw.shoppingFrequency,
      )
        ? raw.shoppingFrequency
        : "unknown",
      savings: raw.savings === true,
      useUp: list(raw.useUp),
      useUpUntil: typeof raw.useUpUntil === "string" ? raw.useUpUntil : "",
      // 本人が「残っている」と確かめた食材（家族で共有・daily-ui.js が今の分だけ入れる）。使い切りたい食材と同じ加点。
      leftovers: list(raw.leftovers),
      answered: list(raw.answered),
      startedAt: raw.startedAt || "",
      completedAt: raw.completedAt || "",
    };
  }
  const aliases = {
    醤油: "しょうゆ",
    玉ねぎ: "たまねぎ",
    玉葱: "たまねぎ",
    葱: "ねぎ",
    胡椒: "こしょう",
    鶏肉: "鶏",
    豚肉: "豚",
    牛肉: "牛",
    卵: "卵",
    たまご: "卵",
    小麦粉: "小麦",
    オリーブオイル: "オリーブ油",
    胡麻油: "ごま油",
  };
  const key = (value) => {
    const n = String(value || "")
      .normalize("NFKC")
      .replace(/\s/g, "")
      .toLowerCase();
    return aliases[n] || n;
  };
  const matches = (a, b) => key(a).includes(key(b)) || key(b).includes(key(a));
  function suggestPlanning(recipe) {
    const names = (recipe.ingredients || []).map(i => i.name).join(" ");
    const steps = (recipe.steps || []).join(" ");
    const equipment = [];
    if (/レンジ|[56]00[WＷ]/i.test(steps)) equipment.push("電子レンジ", "耐熱ボウル");
    if (/フライパン|炒め|炒める|揚げ/.test(steps)) equipment.push("コンロ", "フライパン");
    // "しょうゆで" / "めんつゆで" are seasonings, not boiling.
    if (/鍋|(?<![うつ])ゆで|茹で|煮る|煮込/.test(steps)) equipment.push("コンロ", "鍋");
    if (/切|刻/.test(steps)) equipment.push("包丁", "まな板");
    if (/はさみ|ハサミ/.test(steps)) equipment.push("キッチンばさみ");
    if (/ふた|蓋/.test(steps)) equipment.push("ふた");
    if (/オーブン/.test(steps)) equipment.push("オーブン");
    if (/トースター/.test(steps)) equipment.push("トースター");
    const rules = {
      卵:/卵|たまご|玉子|マヨネーズ|パン粉|粉チーズ/,
      乳:/牛乳|チーズ|バター|生クリーム|ヨーグルト|パン粉|鶏ガラ/,
      小麦:/小麦|しょうゆ|醤油|うどん|パスタ|パン|餃子|めんつゆ|ポン酢|豆板醤|鶏ガラ/,
      大豆:/大豆|豆腐|豆乳|納豆|みそ|味噌|しょうゆ|醤油|油揚げ|厚揚げ|サラダ油|ツナ|めんつゆ|ポン酢|豆板醤|鶏ガラ/,
      魚:/魚|鮭|さけ|サーモン|さば|鯖|ツナ|かつお|鰹|しらす|たら(?!ご)|鱈|ぶり(?!お)|鰤|まぐろ|鮪|あじ(?!あ)|鯵|いわし|鰯|さんま|秋刀魚|かじき|梶木|めんつゆ|ポン酢|ナンプラー|みそ|味噌|キムチ/,
      肉:/肉|鶏|ささみ|笹身|手羽|豚|牛(?!乳|蒡)|合いびき|合びき|合挽|挽き肉|挽肉|ベーコン|ハム|ソーセージ|ウインナー|鶏ガラ/,
      えび:/えび|エビ|海老|キムチ/, かに:/かに|カニ|蟹/,
      そば:/そば|蕎麦/, 落花生:/落花生|ピーナッツ/, くるみ:/くるみ|クルミ/,
    };
    // 表記ゆれ：半角を全角にした名前と、カタカナをひらがなにした名前の両方で照らす（タラ → たら、ササミ → ささみ）。カタカナで書いた決まりは元の名前で当たる。
    const full = names.normalize("NFKC");
    const hira = full.replace(/[\u30a1-\u30f6]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
    const contains = Object.entries(rules).filter(([, re]) => re.test(full) || re.test(hira)).map(([c]) => c);
    const tasks = [];
    if (/肉/.test(names) && /切|刻/.test(steps)) tasks.push("肉を切る");
    if (/揚げ/.test(steps)) tasks.push("揚げる");
    if (/長時間|[456789]0分|[1-9]時間/.test(steps)) tasks.push("長く煮込む");
    return {minutes:null, equipment:list(equipment), contains, tasks, tastes:[], easy:null,
      ingredientsVerified:false, conditionsConfirmed:false};
  }
  function reviewable(recipe, p, date) {
    if (fit(recipe, p, date).reason === "避けたい食材を含みます") return false;
    const meta = recipe.planning || {};
    const inferred = suggestPlanning(recipe);
    const known = [...(meta.contains || []), ...inferred.contains,
      ...(recipe.ingredients || []).flatMap(i => [i.name, ...(i.allergens || []), ...(i.label_check || [])])];
    if ([...p.restrictions, ...p.dislikes].some(x => known.some(n => matches(n,x)))) return false;
    if (meta.equipment?.some(e => p.equipment[e] === "none") || meta.tasks?.some(t => p.avoidTasks.includes(t))) return false;
    const minutes = [0,6].includes(new Date(date+"T12:00:00").getDay()) ? p.weekendMinutes : p.weekdayMinutes;
    if (minutes && meta.minutes > minutes || p.skill === "easy" && meta.easy === false) return false;
    return !meta.minutes || !meta.ingredientsVerified || !meta.conditionsConfirmed;
  }
  // 腕前（★）より難しい料理の、上回る★ひとつごとに下げる点数（好きな味 8・使い切り 20 と同じくらいの重さ）。
  const SKILL_PENALTY = 15;
  function fit(recipe, p, date) {
    const meta = recipe.planning;
    const names = (recipe.ingredients || []).map((x) => x.name);
    const searchable = [...names, ...(meta?.contains || []),
      ...(recipe.ingredients || []).flatMap(i => [...(i.allergens || []), ...(i.label_check || [])]),
      ...names.flatMap(n => [
        ...(/ケチャップ|中濃ソース/.test(n) ? ["トマト"] : []),
        ...(/みそ|しめじ/.test(n) ? ["きのこ"] : []),
      ])];
    // 食べられないもの（restrictions）は、原材料の印がなくても、材料名からの推測（suggestPlanning の contains：豚こま → 肉、鮭 → 魚、しょうゆ → 小麦 など）でも外す。
    // 苦手（dislikes）は材料名と印だけで見る（だしのような推測で外しすぎない）。
    const inferred = p.restrictions.length ? suggestPlanning(recipe).contains : [];
    const blocked = p.restrictions.find((x) => [...searchable, ...inferred].some((n) => matches(n, x)))
      || p.dislikes.find((x) => searchable.some((n) => matches(n, x)));
    if (blocked) return { ok: false, food: true, blocked, reason: "避けたい食材を含みます" };
    if (
      p.restrictions.length &&
      (!meta?.ingredientsVerified ||
        p.restrictions.some((x) => !restrictionOptions.includes(x)))
    )
      return { ok: false, food: true, reason: "食材制限との照合に確認が必要です" };
    if (meta?.equipment?.some((x) => p.equipment[x] === "none"))
      return { ok: false, reason: "持っていない器具が必要です" };
    if (meta?.tasks?.some((x) => p.avoidTasks.includes(x)))
      return { ok: false, reason: "避けたい調理作業を含みます" };
    const weekend = [0, 6].includes(new Date(date + "T12:00:00").getDay());
    const minutes = weekend ? p.weekendMinutes : p.weekdayMinutes;
    if (minutes && (!meta?.minutes || meta.minutes > minutes))
      return { ok: false, reason: "調理時間の条件を確認してください" };
    if (p.skill === "easy" && !meta?.easy)
      return { ok: false, reason: "調理の難易度が未確認です" };
    if (p.avoidTasks.length && !meta?.tasks)
      return { ok: false, reason: "調理作業が未確認です" };
    if (!meta?.ingredientsVerified || !meta.minutes || meta.easy == null || !meta.tasks || (!meta.noEquipment && !meta.equipment?.length) || meta.conditionsConfirmed === false) return {ok:false, needsReview:true, reason:"調理条件の確認が必要です"};
    // 料理の腕前（★）：難しい料理も外さず、並べる順を下げるだけ（2026-10-28 のユーザーの判断「並べ替えに」。候補を減らさない）。
    // ★がひとつ上の料理には「ちょっと挑戦」の印。下げる幅は、上回る★ひとつごとに SKILL_PENALTY 点。
    const need = SkillDB()?.rate(recipe).level || 1;
    const over = p.skillLevel ? Math.max(0, need - p.skillLevel) : 0;
    const challenge = over > 0;
    const knownEquipment =
      meta?.noEquipment === true || !!meta?.equipment?.length &&
      meta.equipment.every((x) => p.equipment[x] === "have");
    const reasons = [];
    if (minutes && meta?.minutes) reasons.push(`${meta.minutes}分目安`);
    if (knownEquipment) reasons.push("手持ちの器具で");
    else reasons.push("器具を確認してから");
    const pantryCount = names.filter((x) => p.pantry[x] === "have").length;
    if (pantryCount) reasons.push(`常備品${pantryCount}つを活用`);
    const useUp =
      p.useUpUntil >= date &&
      p.useUp.some((x) => names.some((n) => matches(n, x)));
    if (useUp) reasons.push("使い切りたい食材入り");
    // 残っている食材（確かめたもの）を使う料理。加点は「使い切りたい」と合わせて1回だけ。
    const leftover = (p.leftovers || []).find((x) => names.some((n) => matches(n, x)));
    if (leftover) reasons.push(`🧺 残りの${leftover}を使う`);
    // 好きな味：料理名の写真で選んだ料理（2026-10-28 から）。まだ選んでいない人は、以前の答え（8枚の写真・系統）のまま。
    let tasteScore = 0;
    if (p.dishPicksAt) {
      const hit = Taste.pickScore(recipe, axes(recipe), p.dishPicks);
      if (hit?.direct) reasons.push(`💛 選んだ${hit.label}`);
      else if (hit?.axis >= 6) reasons.push("好きな味");
      tasteScore = hit?.score || 0;
    } else {
      const votedTastes = Taste.preferredTastes(p.tasteVotes);
      const taste = meta?.tastes?.some((x) => (Taste.normalize(p.tasteVotes).length ? votedTastes : p.tastes).includes(x));
      const likedTitles = Taste.result(p.tasteVotes).likes.map(c => c.title);
      const exactLike = likedTitles.includes(recipe.title);
      if (exactLike) reasons.push("食べたいと選んだ一皿");
      if (taste) reasons.push("好きな味");
      tasteScore = (exactLike ? 12 : 0) + (taste ? 8 : 0);
    }
    const priorities = Persona.planning(p.dinnerPriorities, meta, pantryCount);
    reasons.push(...priorities.reasons);
    return {
      ok: true,
      reasons,
      score: priorities.score + (useUp || leftover ? 20 : 0) + tasteScore + pantryCount * 2 - over * SKILL_PENALTY,
      needsReview: !knownEquipment || !meta?.ingredientsVerified,
      challenge,
      skillNeed: need,
    };
  }
  // 自分で選んだ料理を入れる時の知らせ（止めない。2026-12-24 のユーザーの判断「条件はオススメ用。自分で選んだレシピは自由に」。APP_MAP §37）。
  // food：食べられないもの・苦手（目立たせる）／kitchen：器具・避けたい作業／time：その日の時間の目安を超える。分からないだけの条件は出さない。
  function cautions(recipe, p, date) {
    const f = fit(recipe, p, date), meta = recipe.planning || {};
    const weekend = [0, 6].includes(new Date(date + "T12:00:00").getDay());
    const limit = weekend ? p.weekendMinutes : p.weekdayMinutes;
    const tools = (meta.equipment || []).filter((x) => p.equipment[x] === "none");
    const tasks = (meta.tasks || []).filter((x) => p.avoidTasks.includes(x));
    return {
      food: !f.food ? "" : f.blocked ? `避けたい食材（${f.blocked}）を含みます` : `食べられない物（${p.restrictions.join("・")}）が入っていないか、材料を確かめてください`,
      kitchen: [tools.length ? `持っていない器具：${tools.join("・")}` : "", tasks.length ? `避けたい作業：${tasks.join("・")}` : ""].filter(Boolean).join("／"),
      time: limit && meta.minutes > limit ? `約${meta.minutes}分かかります（この日の目安は${limit}分）` : "",
    };
  }
  // 条件で候補が足りない時の緩和の提案：どの条件（時間・スキルなど）を少し広げれば、何品増えるかを数える。
  // ★安全のため、食べられないもの（restrictions）と苦手（dislikes）は絶対に緩めない（提案もしない）。
  function widenHints({
    recipes = [],
    profile: p,
    dates = [],
    cyclesOf = () => ({}),
    autoBlocked = () => false,
    repeatScore = () => 0,
  }) {
    if (!p) return [];
    const dinners = (recipes || []).filter(
      (r) =>
        r &&
        r.mealType === "dinner" &&
        repeatScore(r) !== -Infinity &&
        !autoBlocked(r) &&
        !Object.values(cyclesOf(r) || {}).includes("never"),
    );
    const isWe = (d) => [0, 6].includes(new Date(d + "T12:00:00").getDay());
    const targetDates = dates.length ? dates : ["2026-10-01", "2026-10-03"];
    const hasWd = targetDates.some((d) => !isWe(d));
    const hasWe = targetDates.some((d) => isWe(d));
    const wdDate = targetDates.find((d) => !isWe(d)) || "2026-10-01";
    const weDate = targetDates.find((d) => isWe(d)) || "2026-10-03";

    const hints = [];

    // 1. 平日の調理時間 (weekdayMinutes)
    if (hasWd && p.weekdayMinutes && p.weekdayMinutes < 60) {
      const next = [15, 20, 30, 45, 60].find((m) => m > p.weekdayMinutes);
      if (next) {
        const p2 = { ...p, weekdayMinutes: next };
        const gain = dinners.filter((r) => !fit(r, p, wdDate).ok && fit(r, p2, wdDate).ok).length;
        if (gain > 0) {
          hints.push({
            key: "weekdayMinutes",
            value: next,
            gain,
            label: `平日${p.weekdayMinutes}分→${next}分（＋${gain}品）`,
          });
        }
      }
    }

    // 2. 休日の調理時間 (weekendMinutes)
    if (hasWe && p.weekendMinutes && p.weekendMinutes < 60) {
      const next = [20, 30, 60].find((m) => m > p.weekendMinutes);
      if (next) {
        const p2 = { ...p, weekendMinutes: next };
        const gain = dinners.filter((r) => !fit(r, p, weDate).ok && fit(r, p2, weDate).ok).length;
        if (gain > 0) {
          hints.push({
            key: "weekendMinutes",
            value: next,
            gain,
            label: `休日${p.weekendMinutes}分→${next}分（＋${gain}品）`,
          });
        }
      }
    }

    // 3. 料理の腕前は献立から外さない（並べる順だけ）ので、広げる案は出さない（2026-10-28）。

    // 4. かんたん優先 (skill === "easy")
    if (p.skill === "easy") {
      const p2 = { ...p, skill: "any" };
      const refDate = hasWd ? wdDate : weDate;
      const gain = dinners.filter((r) => !fit(r, p, refDate).ok && fit(r, p2, refDate).ok).length;
      if (gain > 0) {
        hints.push({
          key: "skill",
          value: "any",
          gain,
          label: `かんたん以外も（＋${gain}品）`,
        });
      }
    }

    return hints.sort((a, b) => b.gain - a.gain).slice(0, 2);
  }
  const restrictionOptions = [
    "卵",
    "乳",
    "小麦",
    "えび",
    "かに",
    "そば",
    "落花生",
    "くるみ",
    "大豆",
    "魚",
    "肉",
  ];
  // --- Rotation: remember what was eaten recently so dinners don't repeat by type ---
  const NOODLE = /パスタ|スパゲ|うどん|そば|ラーメン|焼きそば|そうめん|麺/;
  // 主役の見分け方（2026-10-28：集まったレシピの棚卸しで見つかった間違いを直した）。
  // ・魚はカタカナ・漢字の名前も（ブリ・鰤・カレイ・サーモン・サバ・鯖…）。
  // ・だし・調味料に入っている魚や肉は、主役に数えない（かつお節・ほんだし・鶏ガラスープの素・コンソメ・魚醤 など）。
  const MEAT_RE = /鶏|豚|牛(?!乳)|ひき肉|挽き肉|挽肉|合いびき|合挽|ささみ|手羽|チキン|ポーク|ビーフ|ハム|ベーコン|ウインナー|ソーセージ|ミンチ|レバー|砂肝|鴨|ラム肉|肉/;
  const FISH_RE = /鮭|さけ|サケ|サーモン|さば|サバ|鯖|ぶり|ブリ|鰤|かれい|カレイ|鰈|たら(?!し)|タラ|鱈|あじ|アジ|鯵|いわし|イワシ|鰯|さんま|サンマ|秋刀魚|まぐろ|マグロ|鮪|かつお|カツオ|鰹|鯛|めかじき|かじき|カジキ|ひらめ|すずき|うなぎ|ししゃも|えび|エビ|海老|いか|イカ|たこ(?!焼)|タコ(?!ライス)|ほたて|ホタテ|帆立|あさり|アサリ|しじみ|かき|カキ|牡蠣|しらす|ちりめん|ツナ|明太|たらこ|かに(?!かま)|カニ(?!カマ)|蟹|白身|切り身|魚/;
  const SEASONING_RE = /(かつお|カツオ|鰹)(節|ぶし|だし|風味)|削り節|花かつお|だしの素|ほんだし|顆粒だし|和風だし|白だし|めんつゆ|魚醤|ナンプラー|オイスター(ソース)?|えびせん|鶏ガラ|鶏がら|ガラスープ|コンソメ|ブイヨン|豚骨|とんこつ|牛脂|中華だし|ウェイパー|味の素/g;
  const mainText = (s) => String(s || "").replace(SEASONING_RE, " ");
  // 元のレシピの人数が分からない時の目安（2026-11-20 のユーザーの判断「A：目安の人数を出す」）。主役の材料の量から決まったルールで推し量る（0円）。
  //   肉・魚：100g で1人分（鶏もも・むね1枚＝2人分、切り身・1尾・1缶＝1人分、1パック＝2人分、しょうが焼き用などの薄い1枚＝1/2人分）
  //   主食（肉・魚がない時）：パスタ100g・うどんなど1玉＝1人分、お米1合＝2人分、ごはん150g・1杯＝1人分
  //   豆腐（ほかにない時）：1丁＝2人分
  // どれも当てはまらなければ null（分量は動画のまま）。1〜8人分にまるめる。
  const amountNumber = (s) => {
    const m = String(s || "").normalize("NFKC").match(/(\d+)\s*\/\s*(\d+)|\d+(?:\.\d+)?/);
    return m ? (m[1] ? Number(m[1]) / Number(m[2]) : Number(m[0])) : null;
  };
  const gramsOf = (s) => { const m = String(s || "").normalize("NFKC").match(/(\d+(?:\.\d+)?)\s*(?:g|グラム)/i); return m ? Number(m[1]) : null; };
  function estimateServings(recipe) {
    let protein = 0, staple = 0, tofu = 0;
    for (const i of recipe?.ingredients || []) {
      const name = String(i?.name || ""), amount = String(i?.amount || "").normalize("NFKC");
      const g = gramsOf(amount), n = amountNumber(amount);
      const main = mainText(name);
      if (MEAT_RE.test(main) || FISH_RE.test(main)) {
        if (g) protein += g / 100;
        else if (n && /枚/.test(amount)) protein += n * (/もも|むね|胸|モモ|ムネ/.test(name) ? 2 : 0.5);
        else if (n && /切れ|切り身|尾|缶/.test(amount)) protein += n;
        else if (n && /パック/.test(amount)) protein += n * 2;
      } else if (/パスタ|スパゲ|マカロニ/.test(name)) { if (g) staple += g / 100; }
      else if (/うどん|そば|中華麺|ラーメン|焼きそば|そうめん/.test(name)) { if (g) staple += g / 200; else if (n && /玉|袋|束|人分/.test(amount)) staple += n; }
      else if (/^(米|お米|白米)$/.test(name.trim())) { if (n && /合/.test(amount)) staple += n * 2; }
      else if (/ごはん|ご飯|白飯/.test(name)) { if (g) staple += g / 150; else if (n && /杯|膳/.test(amount)) staple += n; }
      else if (/豆腐/.test(name) && n && /丁/.test(amount)) tofu += n * 2;
    }
    const x = protein >= 0.5 ? protein : staple >= 0.5 ? staple : tofu;
    return x >= 0.5 ? Math.min(8, Math.max(1, Math.round(x))) : null;
  }
  const traits = memoByRecipe(traitsRaw, recipeSig, (v) => ({ ...v }));
  function traitsRaw(recipe) {
    const title = String(recipe?.title || "");
    const raw = (recipe?.ingredients || []).map((i) => i.name).join(" ");
    const names = mainText(raw);
    // 主食・系統は、調味料も手がかりにする（オイスターソース → 中華 など）。主役だけ、だし・調味料を除いて見る。
    const text = title + " " + raw;
    const staple = NOODLE.test(text) ? "noodle"
      : /(?<!フライ)パン(?!粉)|トースト|サンド/.test(text) ? "bread"
      : /ごはん|米|丼|チャーハン|リゾット|カレー|ライス|おにぎり|雑炊|ビリヤニ/.test(text) ? "rice" : "other";
    const where = names.trim() ? names : mainText(title);
    const protein = MEAT_RE.test(where) ? "meat" : FISH_RE.test(where) ? "fish" : /卵|たまご|玉子|豆腐|厚揚げ|油揚げ|納豆|豆乳/.test(where) ? "eggtofu" : "veg";
    const tastes = recipe?.planning?.tastes || recipe?.tags || [];
    const cuisine = tastes.includes("中華風") ? "chinese" : tastes.includes("洋風") ? "western" : tastes.includes("和風") ? "japanese"
      : /豆板醤|オイスター|キムチ|麻婆|担々|ナンプラー/.test(text) ? "chinese"
      : /パスタ|チーズ|トマト|ケチャップ|バター|リゾット/.test(text) ? "western" : "japanese";
    return { staple, protein, cuisine };
  }
  // ----- Tags for browsing (3 taps: 主食 → 素材 → 気分・作り方) -----
  const FACETS = [
    { id: "staple", label: "主食", options: [["rice", "ごはん"], ["noodle", "麺"], ["bread", "パン"], ["other", "おかず"]] },
    { id: "main", label: "素材", options: [["chicken", "鶏"], ["pork", "豚"], ["beef", "牛"], ["mince", "ひき肉"], ["fish", "魚"], ["egg", "卵"], ["tofu", "豆腐・大豆"], ["veg", "野菜が主役"]] },
    { id: "style", label: "気分・作り方", options: [["easy", "かんたん★1〜2"], ["quick", "10分以内"], ["micro", "レンジ"], ["pan", "フライパン"], ["pot", "鍋"], ["spicy", "ピリ辛"], ["light", "さっぱり"], ["rich", "こってり"], ["soup", "汁もの"], ["japanese", "和風"], ["western", "洋風"], ["chinese", "中華"], ["ethnic", "エスニック"]] },
  ];
  const TAG_RULES = {
    chicken: /鶏|ささみ|手羽|チキン/, pork: /豚|ベーコン|ハム|ウインナー|ソーセージ/, beef: /牛(?!乳)/,
    mince: /ひき肉|挽き肉|挽肉|合いびき|合挽|ミンチ|そぼろ|つくね|ハンバーグ|小籠包/, fish: FISH_RE,
    egg: /卵|たまご|玉子/, tofu: /豆腐|厚揚げ|油揚げ|納豆|豆乳|大豆/,
    // 「甘辛」「塩辛」「辛子（からし）」と、仕上げの一味・七味はピリ辛に数えない。
    spicy: /(?<![甘塩])辛(?!子)|唐辛子|鷹の爪|キムチ|豆板醤|コチュジャン|ラー油|担々|坦々|麻辣|花椒|ガパオ|カレー|ヤンニョム|チリ|タバスコ|柚子胡椒|ゆずこしょう/,
    light: /ポン酢|酢|冷や|梅|レモン|しそ|大葉|おろし|蒸し/,
    rich: /バター|チーズ|マヨ|クリーム|カルボナーラ|揚げ|甘辛|照り焼き|ハンバーグ/,
    soup: /スープ|汁|麻辣湯/, ethnic: /ナンプラー|ガパオ|タコライス|ビリヤニ|ヤンニョム|コチュジャン|エスニック/,
    micro: /レンジ/, pan: /フライパン|炒め|焼き/, pot: /鍋|ゆで|茹で|煮/,
  };
  const tags = memoByRecipe(tagsRaw, recipeSig, (v) => [...v]);
  function tagsRaw(recipe = {}) {
    const names = (recipe.ingredients || []).map((x) => x.name).join(" ");
    const text = [recipe.title, names, ...(recipe.steps || []), ...(recipe.planning?.equipment || [])].join(" ");
    const t = traits(recipe);
    const out = new Set([t.staple, t.cuisine]);
    // 主役は料理名と材料から（だし・調味料の魚や肉は除く）。味（ピリ辛・さっぱり・こってり・汁もの）も料理名と材料から
    // （作り方の「蒸し焼きにする」「お好みで七味」などで決めない）。作り方の道具（レンジ・鍋など）だけ作り方も見る。
    const MAIN = ["chicken", "pork", "beef", "mince", "fish", "egg", "tofu"], MOOD = ["spicy", "light", "rich", "soup", "ethnic"];
    for (const [tag, re] of Object.entries(TAG_RULES)) {
      const where = MAIN.includes(tag) ? mainText(`${recipe.title} ${names}`) : MOOD.includes(tag) ? `${recipe.title} ${names}` : text;
      if (re.test(where)) out.add(tag);
    }
    if (!["chicken", "pork", "beef", "mince", "fish"].some((x) => out.has(x))) out.add("veg");
    if (recipe.planning?.minutes && recipe.planning.minutes <= 10) out.add("quick");
    if (SkillDB()?.rate(recipe).level <= 2) out.add("easy");
    return [...out];
  }
  // 好きな味の3つの軸：主役（肉・魚・卵豆腐・野菜）・系統（和・洋・中華・エスニック）・味（ピリ辛・さっぱり・こってり・ふつう）。
  // 料理名の写真の加点と、集まったレシピの棚卸し（scripts/catalog-taste.cjs）で同じ決め方を使う。
  function axes(recipe) {
    const t = traits(recipe);
    const where = `${recipe?.title || ""} ${(recipe?.ingredients || []).map((x) => x.name).join(" ")}`;
    const has = (k) => TAG_RULES[k].test(where);
    return {
      protein: t.protein,
      cuisine: has("ethnic") ? "ethnic" : t.cuisine,
      mood: has("spicy") ? "spicy" : has("light") && !has("rich") ? "light" : has("rich") ? "rich" : "plain",
    };
  }
  const stapleLabel = { rice: "ごはんもの", noodle: "麺", bread: "パン", other: "おかず" };
  const proteinLabel = { meat: "肉", fish: "魚", eggtofu: "卵・豆腐", veg: "野菜" };
  function stapleName(recipe) {
    const m = String(recipe?.title || "").match(/パスタ|うどん|そば|ラーメン|焼きそば|そうめん|カレー|チャーハン|丼/);
    if (m) return m[0] === "丼" ? "丼もの" : m[0];
    return stapleLabel[traits(recipe).staple];
  }
  const dayWord = (gap) => (gap === 1 ? "昨日" : gap === 2 ? "一昨日" : `${gap}日前`);
  // 同じ親の料理名（dish・APP_MAP §48）も同じ料理として数える（前回からの日数・好物の頃合いは親で見る）。
  const sameDish = (a, b) => !!a && !!b && (a.id === b.id || (!!a.folder && a.folder === b.folder) || (!!a.dish && a.dish === b.dish) || (!!a.starterId && a.starterId === b.id) || (!!b.starterId && b.starterId === a.id) || (!!a.starterId && a.starterId === b.starterId) || (!!a.title && a.title === b.title));
  // timeline: [{date, recipe}] of meals already eaten or already picked, any order.
  // Penalises the same staple / protein / cuisine within three days. Repeating the same
  // dish is handled by the repeat cycle (repeatFit), not here.
  function rotation(recipe, date, timeline, daysBetween) {
    const t = traits(recipe);
    let penalty = 0;
    let lastEatenDays = null;
    let reason = "";
    const recent = timeline
      .map((m) => ({ ...m, gap: daysBetween(m.date, date) }))
      .filter((m) => m.gap > 0 && m.recipe)
      .sort((a, b) => a.gap - b.gap);
    for (const m of recent) {
      if (sameDish(m.recipe, recipe) && lastEatenDays === null) lastEatenDays = m.gap;
      if (m.gap > 3) continue;
      const w = 4 - m.gap; // yesterday 3, day before 2, three days ago 1
      const mt = traits(m.recipe);
      if (mt.staple === t.staple && t.staple !== "other") penalty += 5 * w;
      if (mt.protein === t.protein) penalty += 3 * w;
      if (mt.cuisine === t.cuisine) penalty += 1 * w;
    }
    const prev = recent.find((m) => m.gap <= 2 && traits(m.recipe).staple !== t.staple && traits(m.recipe).staple !== "other");
    if (prev && t.staple !== "other") reason = `${dayWord(prev.gap)}は${stapleName(prev.recipe)} → ${stapleLabel[t.staple]}`;
    else {
      // 主菜の素材：肉が続いたら魚、など。直近2日で見る。
      const near = recent.filter((m) => m.gap <= 2).map((m) => ({ gap: m.gap, protein: traits(m.recipe).protein }));
      const last = near[0];
      if (last && last.protein !== t.protein && ["meat", "fish"].includes(last.protein)) {
        const run = near.length >= 2 && near[1].protein === last.protein;
        reason = run ? `${proteinLabel[last.protein]}続き → ${proteinLabel[t.protein]}` : `${dayWord(last.gap)}は${proteinLabel[last.protein]} → ${proteinLabel[t.protein]}`;
      }
    }
    return { penalty, reason, lastEatenDays, traits: t };
  }
  // Repeat cycles: how often each person wants a dish again (days).
  const CYCLE_DAYS = { tomorrow: 1, weekly: 7, twice_month: 14, monthly: 30, pause: 90 };
  const UNRATED_INTERVAL = 14; // eaten but nobody has said how often yet
  const LOVED = ["tomorrow", "weekly"];
  // cycles: {person: cycleId}. The household waits until everyone wants it again (longest cycle).
  function repeatFit(recipe, date, timeline, daysBetween, cycles = {}) {
    const values = Object.values(cycles || {}).filter(Boolean);
    if (values.includes("never")) return { exclude: true, known: true, score: 0, reason: "" };
    const days = values.map((c) => CYCLE_DAYS[c]).filter(Boolean);
    const interval = days.length ? Math.max(...days) : UNRATED_INTERVAL;
    const loves = values.filter((c) => LOVED.includes(c)).length;
    const gaps = timeline.filter((m) => m.recipe && sameDish(m.recipe, recipe)).map((m) => daysBetween(m.date, date)).filter((g) => g > 0);
    const last = gaps.length ? Math.min(...gaps) : null;
    let score = loves * 6;
    const bothLove = values.length >= 2 && loves === values.length;
    const who = values.length === 2 ? "ふたり" : "みんな";
    if (last === null) return { exclude: false, known: false, due: false, interval, last, loves, bothLove, score, reason: bothLove ? `${who}の好物` : "" };
    const ratio = last / interval;
    let reason = "";
    if (ratio < 1) score -= 60 * (1 - ratio); // まだ早い
    else {
      score += 20 + Math.min(15, (ratio - 1) * 15);
      // だれが食べたいか ＋ 前回からの日数を1行で（献立カードで切れない長さ）。
      const fans = Object.keys(cycles || {}).filter((k) => LOVED.includes(cycles[k]));
      if (bothLove) reason = `${who}の${interval <= 1 ? "大" : ""}好物・${last}日ぶり`;
      else if (fans.length && values.length === 1) reason = `大好物・${last}日ぶり`;
      else if (fans.length) reason = `${fans.join("・")}の好物・${last}日ぶり`;
      else reason = ratio >= 2 ? `久しぶり（${last}日ぶり）` : `ちょうどいい頃（${last}日ぶり）`;
    }
    return { exclude: false, known: true, due: ratio >= 1, interval, last, ratio, loves, bothLove, score, reason };
  }
  // 旬：月ごとに、その季節においしい食材。候補を少しだけ前へ出し、理由に添える。
  const SEASONS = [
    { months: [3, 4, 5], icon: "🌸", items: [[/たけのこ|筍/, "たけのこ"], [/菜の花/, "菜の花"], [/新玉/, "新玉ねぎ"], [/春キャベツ/, "春キャベツ"], [/アスパラ/, "アスパラ"], [/そら豆/, "そら豆"], [/あさり/, "あさり"]] },
    { months: [6, 7, 8], icon: "🌻", items: [[/なす|茄子/, "なす"], [/トマト/, "トマト"], [/きゅうり/, "きゅうり"], [/ゴーヤ/, "ゴーヤ"], [/オクラ/, "オクラ"], [/とうもろこし|コーン(?!スターチ|フレーク)/, "とうもろこし"], [/ピーマン/, "ピーマン"], [/ズッキーニ/, "ズッキーニ"]] },
    { months: [9, 10, 11], icon: "🍂", items: [[/さんま|秋刀魚/, "さんま"], [/鮭|さけ|秋鮭/, "鮭"], [/さつまいも/, "さつまいも"], [/かぼちゃ/, "かぼちゃ"], [/(?<!片)栗(?!粉)/, "栗"], [/しめじ|まいたけ|しいたけ|エリンギ|えのき|きのこ/, "きのこ"]] },
    { months: [12, 1, 2], icon: "⛄", items: [[/白菜/, "白菜"], [/大根/, "大根"], [/ぶり|鰤/, "ぶり"], [/かぶ/, "かぶ"], [/牡蠣|カキ/, "牡蠣"], [/たら(?!こ)|鱈/, "たら"], [/春菊/, "春菊"], [/ほうれん草|ほうれんそう/, "ほうれん草"]] },
  ];
  function season(recipe = {}, date = "") {
    const month = Number(String(date).slice(5, 7));
    const s = SEASONS.find((x) => x.months.includes(month));
    if (!s) return { score: 0, reason: "" };
    for (const i of recipe.ingredients || []) {
      const name = String(i?.name || "");
      if (KEEPS.test(name)) continue;
      const hit = s.items.find(([re]) => re.test(name));
      if (hit) return { score: 2, reason: `${s.icon} 旬の${hit[1]}` };
    }
    return { score: 0, reason: "" };
  }
  const SCORE = { request: 80, saved: 5 };
  // 夜ごはんの形と、寄せたい方向（2026-11-15。APP_MAP §71）。好みの重さは「旬」より強く、「リクエスト」や「好物の頃合い」より弱い。
  const SHAPE_SCORE = 10;
  const LEAN_SCORE = 10;
  function shapeLeanScore(recipe, p) {
    const t = traits(recipe);
    const tg = tags(recipe);
    const min = recipe?.planning?.minutes || 0;
    let n = 0;
    if (p.mealShape === "okazu") n += t.staple === "other" ? SHAPE_SCORE : -SHAPE_SCORE * 0.8;
    if (p.mealShape === "onedish") n += t.staple === "other" ? -SHAPE_SCORE * 0.6 : SHAPE_SCORE * 0.6;
    for (const l of p.planLean || []) {
      if (l === "fish" && t.protein === "fish") n += LEAN_SCORE;
      if (l === "meat" && t.protein === "meat") n += LEAN_SCORE;
      if (l === "quick" && min > 0) n += min <= 10 ? LEAN_SCORE : min <= 15 ? LEAN_SCORE * 0.6 : 0;
      if (l === "light" && tg.includes("light")) n += LEAN_SCORE;
    }
    return n;
  }
  // ほかの理由がない日の、短い理由（献立の全部の日に理由を出すため）。合った方向 → 形 → 時間 → 味 の順。
  function hintOf(recipe, p) {
    const t = traits(recipe);
    const tg = tags(recipe);
    const min = recipe?.planning?.minutes || 0;
    const lean = p.planLean || [];
    if (lean.includes("fish") && t.protein === "fish") return "🐟 魚を増やした日";
    if (lean.includes("meat") && t.protein === "meat") return "🥩 お肉の日";
    if (lean.includes("light") && tg.includes("light")) return "🍋 さっぱりめ";
    if (lean.includes("quick") && min && min <= 15) return `⚡ ${min}分で作れる`;
    if (p.mealShape === "okazu" && t.staple === "other") return "🍚 ごはんに合うおかず";
    if (p.mealShape === "onedish" && t.staple !== "other") return t.staple === "noodle" ? "🍜 1皿で完結" : "🍚 1皿で完結";
    if (min && min <= 10) return `⚡ ${min}分で作れる`;
    if (tg.includes("light")) return "🍋 さっぱり";
    if (tg.includes("spicy")) return "🌶 ピリ辛";
    if (t.staple === "other") return "🍚 ごはんに合うおかず";
    return min ? `⏱ ${min}分` : "🍵 定番の味";
  }
  const MAX_NEW_PER_PLAN = 1;
  // 献立の日付と料理の id から決まる数（同じ点数の候補の並びに使う。FNV-1a）。
  function tieRank(date, id) {
    let h = 2166136261;
    for (const c of `${date}|${id}`) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619) >>> 0; }
    return h;
  }
  // 日持ち：傷みやすく、冷凍しにくい食材ほど急ぐ（5がいちばん急ぐ）。買い物のあと、急ぐ料理から先に作る。
  // [食材名の正規表現, 急ぎ度, 表示名]。冷凍できる肉は低め、生で食べる葉物・もやし・刺身は高め。
  const FRESHNESS = [
    [/刺身|さしみ|生食用|まぐろ|サーモン/, 5, "刺身"],
    [/もやし|豆苗|かいわれ|スプラウト/, 5, "もやし・豆苗"],
    [/レタス|水菜|春菊|ほうれん草|ほうれんそう|小松菜|ニラ|にら|大葉|青じそ|三つ葉|パクチー|ベビーリーフ|サラダ菜/, 4, "葉もの野菜"],
    [/あじ|いわし|さば|さんま|鮭|さけ|たら|ぶり|かじき|えび|いか|たこ|あさり|しじみ|白身魚|切り身/, 4, "魚介"],
    [/ひき肉|挽き肉|ミンチ/, 3, "ひき肉"],
    [/豆腐|とうふ/, 3, "豆腐"],
    [/鶏|ささみ|手羽/, 2, "鶏肉"],
    [/きゅうり|トマト|なす|ピーマン|ズッキーニ|オクラ|ブロッコリー|アスパラ|とうもろこし/, 2, "夏野菜・ブロッコリー"],
    [/豚|牛|薄切り肉|こま切れ/, 1, "肉"],
    [/しめじ|えのき|しいたけ|まいたけ|エリンギ|きのこ|マッシュルーム/, 1, "きのこ"],
    [/生クリーム|牛乳/, 1, "乳製品"],
  ];
  // 冷凍品・乾物・缶詰・加工品は急がない（「冷凍えび」「ツナ缶」など）。
  const KEEPS = /冷凍|缶|乾燥|干し|ツナ|ベーコン|ハム|ソーセージ|ウインナー|ちくわ|かまぼこ|カニカマ|練り物/;
  const freshness = memoByRecipe(freshnessRaw, namesSig, (v) => ({ ...v }));
  function freshnessRaw(recipe = {}) {
    let urgency = 0, total = 0, label = "";
    for (const i of recipe.ingredients || []) {
      const name = String(i?.name || "");
      if (KEEPS.test(name)) continue;
      const hit = FRESHNESS.find(([re]) => re.test(name));
      if (!hit) continue;
      total += hit[1];
      if (hit[1] > urgency) { urgency = hit[1]; label = hit[2]; }
    }
    return { urgency, total, label };
  }
  // 使い回し：1回の買い物で「丸ごと買うと余りやすい」食材（キャベツ・大根・豆腐など）を、同じ買い物のまとまりの別の日の料理でも使う。
  // [食材名の正規表現, 表示名]。薬味・缶詰・加工品は数えない（KEEPS）。主食・主菜・味付けの「かぶらない」を壊さないよう、点数は小さな加点だけ。
  const USE_UP = [
    [/キャベツ|きゃべつ/, "キャベツ"], [/白菜/, "白菜"], [/大根/, "大根"], [/にんじん|人参/, "にんじん"],
    [/玉ねぎ|たまねぎ|玉葱|オニオン/, "玉ねぎ"], [/長ねぎ|長ネギ|白ねぎ/, "長ねぎ"], [/ごぼう|牛蒡/, "ごぼう"], [/れんこん|蓮根/, "れんこん"],
    [/かぼちゃ|南瓜/, "かぼちゃ"], [/ブロッコリー/, "ブロッコリー"], [/ほうれん草|ほうれんそう/, "ほうれん草"], [/小松菜/, "小松菜"],
    [/ニラ|にら/, "ニラ"], [/もやし/, "もやし"], [/豆腐|とうふ/, "豆腐"], [/なす|ナス|茄子/, "なす"], [/ピーマン/, "ピーマン"],
    [/きゅうり|胡瓜/, "きゅうり"], [/トマト(?!ケチャップ|ピューレ|ペースト)/, "トマト"], [/じゃがいも|ジャガイモ/, "じゃがいも"],
    [/さつまいも/, "さつまいも"], [/しめじ/, "しめじ"], [/えのき/, "えのき"], [/しいたけ|椎茸/, "しいたけ"], [/まいたけ|舞茸/, "まいたけ"], [/エリンギ/, "エリンギ"],
  ];
  const useUpKeys = memoByRecipe(useUpKeysRaw, namesSig, (v) => new Set(v));
  function useUpKeysRaw(recipe = {}) {
    const found = new Set();
    for (const i of recipe.ingredients || []) {
      const name = String(i?.name || "").normalize("NFKC");
      if (KEEPS.test(name)) continue;
      const hit = USE_UP.find(([re]) => re.test(name));
      if (hit) found.add(hit[1]);
    }
    return found;
  }
  // 同じまとまりの、ほかの日の料理（others: [{ date, labels }]）と重なる食材。最大2つまで、1つにつき 1.5 点（かぶらない点数より小さい）。
  const USE_UP_PER_ITEM = 1.5, USE_UP_MAX_ITEMS = 2, USE_UP_WD = "日月火水木金土";
  function useUpFit(recipe, others = []) {
    const mine = useUpKeys(recipe);
    const hits = [];
    for (const o of others) for (const l of o.labels) if (mine.has(l) && !hits.some((h) => h.label === l)) hits.push({ label: l, date: o.date });
    const used = hits.slice(0, USE_UP_MAX_ITEMS);
    const reason = used.length ? `🥬 ${USE_UP_WD[new Date(used[0].date + "T12:00:00").getDay()]}の${used[0].label}を使い回し` : "";
    return { score: used.length * USE_UP_PER_ITEM, hits: used, reason };
  }
  // 買い物からの日数（その回の何日目か）で、急ぐ食材の料理を前へ・後ろの日には出にくくする。
  // 0日目 +1.5×急ぎ度、1日目 +0.5×、2日目 −0.5×、3日目 −1.5×、そのあと1日ごとに −0.5×（下限 −3×）。
  function freshScore(f, k) { return f.urgency * Math.max(-3, k >= 3 ? -1.5 - (k - 3) * 0.5 : 1.5 - k); }
  function propose({
    recipes,
    profile: p,
    slots = {},
    start,
    length = 3,
    addDays,
    overrides = {},
    repeatScore = () => 0,
    history = [],
    cyclesOf = () => ({}),
    requestOf = () => null,
    offUntil = "",
    rounds = null,
    // 曜日のピン留め：{ "2": recipeId }（毎週火曜はこのフォルダの作り方）。
    pins = {},
    // わが家のごはん方針（profile-talk.js）で本人が確かめた好み → { score, reason } か null。
    // 加点だけ。食べられないもの・時間・器具の条件（fit）はゆるめない。
    preferenceOf = () => null,
    wholeUnit = null,
    // 親（料理名・定番フォルダ）のキー。同じ親は、自動の献立では週1回まで（APP_MAP §48）。
    parentOf = (r) => r?.folder || "",
    // 自動では選ばない料理（「もう出さない」にした親の作り方など）。自分で選んだ日・ピン留めの日だけ入る。
    autoBlocked = () => false,
  }) {
    // 日付の差は何千回も聞かれるので、日付ごとの通し番号を覚えて引き算だけにする（2026-11-07：400品でも速く）。
    const dayNo = new Map();
    const dayOf = (d) => { let n = dayNo.get(d); if (n === undefined) { n = Math.round(Date.parse(d + "T12:00:00Z") / 86400000); dayNo.set(d, n); } return n; };
    const between = (a, b) => dayOf(b) - dayOf(a);
    // What was eaten before the plan starts, plus what the plan has picked so far.
    const timeline = history.filter((m) => m?.date && m.recipe && m.date < start).map((m) => ({ date: m.date, recipe: m.recipe }));
    const used = new Set(
      Object.values(slots)
        .filter(
          (x) =>
            x.date >= start &&
            x.date < addDays(start, length) &&
            x.status !== "removed",
        )
        .map((x) => x.recipe?.id),
    );
    const usage = new Map();
    for (const slot of Object.values(slots)) {
      if (slot.date >= start && slot.date < addDays(start, length) && slot.status !== "removed" && slot.recipe)
        usage.set(slot.recipe.id, (usage.get(slot.recipe.id) || 0) + 1);
    }
    // 定番フォルダは、同じ献立（週）に1回まで。ピン留め・日付を指定した料理のフォルダは、その日のためにとっておく。
    const folderOf = (r) => (r ? parentOf(r) || "" : "");
    const byId = new Map(recipes.map((r) => [r.id, r]));
    const usedFolders = new Set(Object.values(slots).filter((x) => x.date >= start && x.date < addDays(start, length) && x.status !== "removed" && folderOf(x.recipe)).map((x) => folderOf(x.recipe)));
    const reserved = new Map();
    const recentParents = new Map();
    for (const m of timeline) { const f = folderOf(m.recipe); if (f && (!recentParents.has(f) || recentParents.get(f) < m.date)) recentParents.set(f, m.date); }
    for (let i = 0; i < length; i += 1) {
      const date = addDays(start, i);
      if (slots[date] && slots[date].status !== "removed") continue;
      const id = overrides[date] || pins[String(new Date(date + "T12:00:00").getDay())];
      const f = folderOf(byId.get(id));
      if (f && !reserved.has(f)) reserved.set(f, date);
    }
    const WD = "日月火水木金土";
    const ingredients = new Set();
    let newCount = 0;
    const need = (r) => SkillDB()?.rate(r).level || 1;
    let challenges = p.skillLevel ? timeline.filter((m) => between(m.date, start) <= 6 && need(m.recipe) > p.skillLevel).length : 0;
    const dayInRound = (date, i) => { const r = (rounds || []).find((x) => x.includes(date)); return r ? r.indexOf(date) : i; };
    // 使い回し：同じ買い物のまとまりの過去の日（作った・確定した料理）と、決まっている日・これまでに選んだ日の「余りやすい食材」。
    const meals = [];
    for (const d of (rounds || []).flat()) {
      if (d >= start || meals.some((m) => m.date === d)) continue;
      const r = slots[d] && slots[d].status !== "removed" ? slots[d].recipe : timeline.find((m) => m.date === d)?.recipe;
      if (r) meals.push({ date: d, recipe: r, servings: slots[d]?.servings || p.servings, labels: useUpKeys(r) });
    }
    for (let i = 0; i < length; i += 1) {
      const d = addDays(start, i);
      const r = slots[d] && slots[d].status !== "removed" ? slots[d].recipe : (!slots[d] ? byId.get(overrides[d]) : null);
      if (r && !meals.some((m) => m.date === d)) meals.push({ date: d, recipe: r, servings: slots[d]?.servings || p.servings, labels: useUpKeys(r) });
    }
    const sameRound = (a, b) => { const r = (rounds || []).find((x) => x.includes(a)); return r ? r.includes(b) : Math.abs(between(a, b)) <= 3; };
    const days = Array.from({ length }, (_, i) => {
      const date = addDays(start, i);
      const slot = slots[date];
      if (slot && slot.status !== "removed") {
        (slot.recipe?.ingredients || []).forEach((x) =>
          ingredients.add(key(x.name)),
        );
        if (slot.recipe) timeline.push({ date, recipe: slot.recipe });
        return { date, slot, rotation: slot.recipe ? rotation(slot.recipe, date, timeline, between) : null,
          repeat: slot.recipe ? repeatFit(slot.recipe, date, timeline, between, cyclesOf(slot.recipe)) : null,
          season: slot.recipe ? season(slot.recipe, date) : null };
      }
      if (!slot && offUntil && date < offUntil) return { date, off: true, prestart: true };
      if (
        slot?.status !== "removed" &&
        p.days.length &&
        !p.days.includes(String(new Date(date + "T12:00:00").getDay()))
      )
        return { date, off: true };
      const others = meals.filter((meal) => meal.date !== date && sameRound(date, meal.date));
      const candidates = recipes
        .filter((r) => r.mealType === "dinner" && repeatScore(r) !== -Infinity && (!autoBlocked(r) || overrides[date] === r.id || pins[String(new Date(date + "T12:00:00").getDay())] === r.id))
        .map((recipe) => ({ recipe, ...fit(recipe, p, date) }))
        .filter((x) => x.ok)
        .map((x) => ({
          ...x,
          rotation: rotation(x.recipe, date, timeline, between),
          repeat: repeatFit(x.recipe, date, timeline, between, cyclesOf(x.recipe)),
          request: requestOf(x.recipe),
          fresh: freshness(x.recipe),
          season: season(x.recipe, date),
          pref: preferenceOf(x.recipe, date),
          useUp: useUpFit(x.recipe, others),
        }))
        .filter((x) => !x.repeat.exclude)
        .map((x) => ({
          ...x,
          score:
            x.score +
            repeatScore(x.recipe) +
            x.repeat.score +
            (x.request ? SCORE.request : 0) +
            (x.recipe.curated ? 0 : SCORE.saved) -
            x.rotation.penalty +
            freshScore(x.fresh, dayInRound(date, i)) +
            x.season.score +
            x.useUp.score +
            (wholeUnit && x.useUp.hits.some(({ label }) => wholeUnit(label, [...others, { recipe: x.recipe, servings: p.servings }])) ? 0.5 : 0) +
            shapeLeanScore(x.recipe, p) +
            (x.pref?.score || 0) -
            // 直近6日に挑戦の料理があれば、次の挑戦はもう少し後ろへ（外さない）。
            (x.challenge && challenges >= 1 ? SKILL_PENALTY : 0) +
            (p.savings
              ? (x.recipe.ingredients || []).filter((n) =>
                  ingredients.has(key(n.name)),
                ).length * 3
              : 0),
        }))
        // 同じ点数の時は、その日（献立の日付）ごとに決まる順で（いつも同じ料理ばかりが選ばれないように。同じ日なら何度作っても同じ）。
        .sort(
          (a, b) => b.score - a.score || tieRank(date, a.recipe.id) - tieRank(date, b.recipe.id) || a.recipe.id.localeCompare(b.recipe.id),
        );
      // 同じ親は、献立の中で1回まで・献立の前の6日以内に食べた親も自動では選ばない（自分で選んだ日・ピン留めはこの限りでない）。
      const free = (x) => { const f = folderOf(x.recipe); return !f || (!usedFolders.has(f) && !(recentParents.has(f) && between(recentParents.get(f), date) < 7) && (!reserved.has(f) || reserved.get(f) === date)); };
      const unused = candidates.filter(x => !used.has(x.recipe.id) && free(x));
      // Only reuse when every eligible recipe has already appeared in this plan.
      const eligible = unused.length ? unused : candidates.sort((a, b) => (usage.get(a.recipe.id) || 0) - (usage.get(b.recipe.id) || 0));
      // At most one first-time dish per plan while known dishes are due (or requested).
      const favourites = eligible.filter((x) => x.request || (x.repeat.known && x.repeat.due));
      const pool = newCount >= MAX_NEW_PER_PLAN && favourites.length ? favourites : eligible;
      const dow = String(new Date(date + "T12:00:00").getDay());
      // ピン留め（毎週◯曜はこの料理）は、親の「1回まで・6日あける」に関係なく入れる（本人が決めたこと）。
      const pinned = !overrides[date] && pins[dow] ? candidates.find((x) => x.recipe.id === pins[dow]) : null;
      // 自分で決めた一皿（URLから入れた・選んだ料理）は、条件に合わなくてもその日に入れる。
      const forcedRecipe = overrides[date] && !candidates.some((x) => x.recipe.id === overrides[date]) ? recipes.find((r) => r.id === overrides[date]) : null;
      const forced = forcedRecipe
        ? { recipe: forcedRecipe, ok: true, forced: true, warn: ((f) => (f.blocked ? "⚠ 避けたい食材あり" : f.food ? "⚠ 食べられない物がないか確認" : ""))(fit(forcedRecipe, p, date)), score: 0, reasons: [], rotation: rotation(forcedRecipe, date, timeline, between),
            repeat: repeatFit(forcedRecipe, date, timeline, between, cyclesOf(forcedRecipe)), request: requestOf(forcedRecipe), fresh: freshness(forcedRecipe), season: season(forcedRecipe, date),
            useUp: useUpFit(forcedRecipe, meals.filter((m) => m.date !== date && sameRound(date, m.date))) }
        : null;
      const selected =
        pool.find((x) => x.recipe.id === overrides[date]) || candidates.find((x) => x.recipe.id === overrides[date]) || forced || pinned || pool[0];
      if (selected) {
        if (overrides[date] && selected.recipe.id === overrides[date]) selected.chosen = true;
        selected.hint = hintOf(selected.recipe, p);
        [selected.request ? `${selected.request.from}のリクエスト` : "", selected.repeat.reason, selected.rotation.reason, selected.fresh.urgency >= 3 && dayInRound(date, i) <= 1 ? `${selected.fresh.label}は日持ちしないので早めに` : "", selected.useUp?.reason, selected.season.reason, selected.pref?.reason]
          .filter(Boolean).reverse().forEach((r) => selected.reasons.unshift(r));
        if (pinned && selected === pinned) selected.reasons.unshift(`📌 毎週${WD[Number(dow)]}曜`);
        timeline.push({ date, recipe: selected.recipe });
        if (!meals.some((m) => m.date === date)) meals.push({ date, recipe: selected.recipe, servings: p.servings, labels: useUpKeys(selected.recipe) });
        if (used.has(selected.recipe.id)) {
          selected.repeated = true;
          selected.reasons.push("候補が少ないため、もう一度登場");
        }
        used.add(selected.recipe.id);
        if (folderOf(selected.recipe)) usedFolders.add(folderOf(selected.recipe));
        usage.set(selected.recipe.id, (usage.get(selected.recipe.id) || 0) + 1);
        if (!selected.repeat.known) newCount++;
        if (selected.challenge) {
          challenges++;
          selected.reasons.unshift(`ちょっと挑戦 ${"★".repeat(selected.skillNeed)}`);
        }
        (selected.recipe.ingredients || []).forEach((x) =>
          ingredients.add(key(x.name)),
        );
      }
      return { date, candidate: selected || null };
    });
    for (const d of days) {
      if (d.slot?.recipe) d.useUp = useUpFit(d.slot.recipe, meals.filter((m) => m.date !== d.date && sameRound(d.date, m.date)));
    }
    return days;
  }
  function normalizeSlots(raw = {}) {
    return Object.fromEntries(
      Object.entries(raw)
        .filter(
          ([date, s]) =>
            /^\d{4}-\d{2}-\d{2}$/.test(date) &&
            s &&
            ["confirmed", "cooked", "off", "removed"].includes(s.status) &&
            (["off", "removed"].includes(s.status) ||
              (s.recipe?.id &&
                Array.isArray(s.recipe.ingredients) &&
                Array.isArray(s.recipe.steps))),
        )
        .map(([date, s]) => [
          date,
          {
            ...copy(s),
            date,
            mealType: "dinner",
            servings: servingsOf(s.servings),
          },
        ]),
    );
  }
  function mergeMap(a = {}, b = {}) {
    const result = { ...a };
    Object.entries(b).forEach(([k, v]) => {
      if (
        !result[k] ||
        String(v.updatedAt || "") > String(result[k].updatedAt || "") ||
        (v.updatedAt === result[k].updatedAt &&
          JSON.stringify(v) > JSON.stringify(result[k]))
      )
        result[k] = v;
    });
    return result;
  }
  // 買い物の名前をまとめる（2026-11-16。APP_MAP §79）。
  // 「長ネギ・ネギ・白ねぎ」→ 長ねぎ、「卵・ゆでたまご・卵黄」→ 卵 のように、売り場で同じ物を1行に。
  // 左が買い物リストに出す名前、右がその名前にまとめる書き方（「|」で区切る）。足す時はここに1行。
  // ひらがな・カタカナ・全角半角のちがい、切り方（みじん切り・スライス・チューブ…）や（かっこ）は自動で見るので書かなくてよい。
  // めんつゆなどの「◯倍濃縮」は量が変わるので、かっこごと残す。
  const SHOP_NAMES = {
    卵: "たまご|玉子|全卵|溶き卵|卵液|卵黄|卵白|ゆで卵|ゆでたまご|茹で卵|半熟卵|半熟たまご|温泉卵|温泉たまご|卵m|卵l|卵s",
    玉ねぎ: "たまねぎ|玉葱",
    にんじん: "人参",
    じゃがいも: "じゃが芋|馬鈴薯",
    なす: "茄子|なすび",
    きゅうり: "胡瓜",
    にら: "韮",
    ごぼう: "牛蒡",
    れんこん: "蓮根",
    もやし: "",
    しいたけ: "椎茸|生しいたけ|生椎茸",
    まいたけ: "舞茸",
    しめじ: "ぶなしめじ",
    えのき: "えのきたけ|えのき茸|えのきだけ",
    ミニトマト: "プチトマト",
    大葉: "青じそ|しそ|青紫蘇",
    みょうが: "茗荷",
    チンゲン菜: "青梗菜",
    きくらげ: "木耳|乾燥きくらげ",
    たけのこ水煮: "たけのこの水煮|水煮たけのこ|筍の水煮",
    かいわれ大根: "かいわれ|貝割れ大根|貝割れ",
    にんにく: "大蒜|丸にんにく",
    しょうが: "生姜",
    紅しょうが: "紅生姜",
    しょうゆ: "醤油|しょう油|お醤油|濃口醤油|濃口しょうゆ|こいくち醤油|こい口醤油|こいくちしょうゆ",
    薄口しょうゆ: "薄口醤油|うすくち醤油|うすくちしょうゆ|淡口醤油",
    酒: "お酒|料理酒|日本酒|調理酒|清酒",
    みりん: "本みりん",
    砂糖: "さとう|上白糖|きび砂糖|三温糖|てんさい糖",
    塩: "あら塩|粗塩|自然塩|岩塩|食塩",
    こしょう: "胡椒|こしょー|テーブルこしょー|テーブルこしょう",
    黒こしょう: "黒胡椒|ブラックペッパー|粗びき黒こしょう|粗挽き黒こしょう|あらびき黒こしょう|粗びきこしょう|粗挽きこしょう|粗びき黒胡椒|粗挽き黒胡椒",
    白こしょう: "白胡椒|ホワイトペッパー",
    塩こしょう: "塩胡椒|塩・こしょう|塩・胡椒|味付塩こしょう|味付き塩こしょう",
    酢: "お酢|穀物酢|米酢",
    みそ: "味噌|お味噌|合わせ味噌|合わせみそ|米みそ|米味噌",
    ごま油: "胡麻油",
    サラダ油: "油|植物油|オイル|サラダオイル|揚げ油",
    米油: "こめ油",
    オリーブオイル: "オリーブ油|exvオリーブオイル|exオリーブオイル|エクストラバージンオリーブオイル",
    片栗粉: "水溶き片栗粉|片栗粉水",
    小麦粉: "薄力粉",
    ケチャップ: "トマトケチャップ",
    マヨネーズ: "マヨ",
    鶏ガラスープの素: "鶏がらスープ素|鶏がらスープ顆粒|鶏がら顆粒|鶏がらの素|鶏がらのスープの素|がらスープの素|顆粒鶏がらスープの素|鶏がら|鶏がらスープ|鶏がらだし|丸鶏がらスープの素",
    コンソメ: "コンソメ顆粒|顆粒コンソメ|コンソメの素|コンソメスープの素|顆粒コンソメスープ|顆粒コンソメの素|チキンコンソメ|固形コンソメ",
    和風だし: "和風だしの素|和風顆粒だし|顆粒和風だし|顆粒だし|顆粒だしの素|だしの素|出汁の素|ほんだし|本だし|粉末だし|顆粒出汁|かつおだしの素|顆粒かつおだし",
    めんつゆ: "麺つゆ",
    ポン酢: "ポン酢しょうゆ|ポン酢醤油|味ぽん",
    焼肉のたれ: "焼き肉のたれ",
    豆板醤: "トウバンジャン",
    甜麺醤: "甜面醤|テンメンジャン",
    コチュジャン: "コチジャン",
    ごま: "白ごま|いりごま|白いりごま|炒りごま|煎りごま|白炒りごま|白煎りごま|胡麻|白胡麻|白いり胡麻|煎り胡麻|炒り胡麻",
    すりごま: "白すりごま|すり胡麻|白すり胡麻",
    練りごま: "ねりごま|白ねりごま|白練りごま",
    鷹の爪: "赤唐辛子|唐辛子|赤唐がらし|赤とうがらし|とうがらし",
    一味唐辛子: "一味|一味とうがらし",
    七味: "七味唐辛子|七味とうがらし",
    ラー油: "辣油",
    はちみつ: "蜂蜜",
    バター: "有塩バター",
    無塩バター: "バター(無塩)|食塩不使用バター",
    ピザ用チーズ: "とろけるチーズ|ミックスチーズ|シュレッドチーズ",
    スライスチーズ: "とろけるスライスチーズ",
    ごはん: "ご飯|白ごはん|白ご飯|温かいごはん|温かいご飯|熱々のご飯",
    米: "お米|白米",
    のり: "海苔|焼きのり|焼き海苔|焼のり|焼海苔",
    刻みのり: "きざみのり|刻み海苔|きざみ海苔|もみのり|もみ海苔",
    韓国のり: "韓国海苔",
    青のり: "青海苔",
    かつお節: "かつおぶし|鰹節|削り節|花がつお",
    塩昆布: "塩こんぶ",
    絹豆腐: "絹ごし豆腐|きぬ豆腐|絹ごし",
    木綿豆腐: "もめん豆腐",
    油揚げ: "油あげ|薄揚げ|お揚げ",
    焼き豆腐: "焼豆腐",
    わさび: "山葵",
    レモン汁: "レモン果汁",
    春雨: "はるさめ|緑豆春雨",
    切り干し大根: "切干大根",
    ローリエ: "ローレル|月桂樹の葉",
    ケッパー: "ケイパー|ケーパー",
    パスタ: "スパゲッティ|スパゲティ|スパゲッティー",
    焼きそば麺: "焼きそば用の麺|焼きそば用麺|焼そば麺",
    鮭: "さけ|しゃけ|生鮭|秋鮭",
    さば: "鯖",
    ぶり: "鰤",
    たら: "鱈",
    えび: "海老",
    カニカマ: "かにかまぼこ|かに風味かまぼこ",
    ウインナー: "ウィンナー|ソーセージ",
    鶏もも肉: "鶏もも|とりもも肉|鶏腿肉",
    鶏むね肉: "鶏胸肉|鶏むね|鶏胸|とりむね肉",
    鶏ささみ: "ささみ|鶏ささ身|ささ身",
    鶏ひき肉: "鶏ミンチ|鶏挽き肉|鶏挽肉",
    豚ひき肉: "豚ミンチ|豚挽き肉|豚挽肉|豚の挽肉",
    合いびき肉: "あいびき肉|合い挽き肉|合ひき肉|合挽き肉|合挽肉|合挽ミンチ|合いびきミンチ|牛豚ひき肉|牛豚合い挽きミンチ",
    豚こま切れ肉: "豚こま|豚こま肉|豚こま切れ|豚小間切れ|豚小間切れ肉|豚のこま切れ肉|豚細切れ肉",
    豚バラ肉: "豚バラ|豚バラ薄切り肉|薄切り豚バラ肉",
    ツナ缶: "ツナ|シーチキン",
    ハム: "ロースハム",
    キムチ: "白菜キムチ",
    カレールー: "カレールウ",
    粉チーズ: "パルメザンチーズ",
    ほうれん草: "ほうれんそう|法蓮草",
    白菜: "はくさい",
    大根: "だいこん",
    かぼちゃ: "南瓜",
    さつまいも: "さつま芋|薩摩芋",
    たけのこ: "筍|竹の子",
    こんにゃく: "蒟蒻",
    ちくわ: "竹輪",
    あじ: "鯵",
    いわし: "鰯",
    さんま: "秋刀魚",
    まぐろ: "鮪",
    たこ: "蛸",
    ほたて: "帆立",
    明太子: "辛子明太子",
  };
  // ひらがな・カタカナのゆれだけをそろえる名前（インゲン＝いんげん、アサリ＝あさり）
  const SHOP_KANA_ONLY = "いんげん|いか|あさり|かぼす|すだち|キャベツ|トマト|ピーマン|パプリカ|レタス|セロリ|ブロッコリー|オクラ|ゴーヤ|エリンギ|ズッキーニ|アボカド|レモン|パセリ|バジル|パクチー|サーモン|かれい|さわら|たらこ|ベーコン|メンマ|ザーサイ|わかめ|ひじき|なめこ|マッシュルーム|かぶ|ししとう|みつば|とうもろこし|オートミール|うどん|そうめん|そば|ナンプラー|オイスターソース|ウスターソース|マスタード|からし|ラード".split("|");
  // 比べる時だけの形：空白なし・小文字・カタカナはひらがなに（キュウリ＝きゅうり）
  const shopFold = (v) =>
    String(v || "").replace(/\s+/g, "").toLowerCase().replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
  const SHOP_INDEX = new Map();
  Object.entries(SHOP_NAMES).forEach(([canon, variants]) => {
    SHOP_INDEX.set(shopFold(canon), canon);
    variants.split("|").filter(Boolean).forEach((v) => SHOP_INDEX.set(shopFold(v), canon));
  });
  SHOP_KANA_ONLY.forEach((n) => { if (!SHOP_INDEX.has(shopFold(n))) SHOP_INDEX.set(shopFold(n), n); });
  // どちらを買うか本人が決める書き方（「牛乳または豆乳」「お好みの野菜」）は、まとめない
  const SHOP_AS_IS = /または|又は|もしくは|(?:^|[^a-z])or(?:[^a-z]|$)|など|好みの|お好み|残り|余っ|[、,\/&・]/i;
  // かっこの中が「買う物のちがい」の時は、かっこごと残す（濃縮の倍率・かたまり肉・刺身用…）
  const SHOP_PAREN_KEEP = /倍|濃縮|希釈|ストレート|ブロック|塊|かたまり|厚切り|しゃぶしゃぶ|焼肉用|焼き肉用|刺身|加熱用|缶/;
  // かっこの中が切り方・使いみちだけの時は外す
  const SHOP_PAREN_PREP = /切|ぎり|おろし|刻|スライス|ほぐ|下茹で|下ゆで|下処理|小房|ヘタ|さらし|温か|追い|薬味|部分|^(?:焼き|焼く|風味|混ぜる|炒める|炒め|揚げ|茹でる|洗う|アク抜き|トッピング|卵)用$|汁気|油を/;
  // 名前の前後につく切り方・形（売り場では同じ物）
  const SHOP_PREFIX = /^(?:すりおろし|おろし|チューブ|刻み|きざみ|カット|千切り|せん切り|ささがき|輪切り|輪切|みじん切り)/;
  const SHOP_SUFFIX = /の?(?:みじん切り|みじんぎり|微塵切り|みじん|すりおろし|おろし|スライス|うす切り|薄切り|千切り|せん切り|小口切り|ざく切り|くし切り|輪切り|切り身|チューブ|白い部分|青い部分)$/;
  const SHOP_NEGI = /^(?:長|白|白髪|中太|青|小|万能|細|九条)?(?:ねぎ|葱)頭?$|^わけぎ$/;
  // 名前に種類が書いてあればそれで決める（「長ねぎ(小口切り)」は長ねぎ）。ただの「ねぎ」だけ、切り方で見分ける
  const SHOP_NEGI_LONG = /^(?:長|白|白髪|中太)/;
  const SHOP_NEGI_SMALL = /^(?:青|小|万能|細|九条|わけぎ)/;
  const SHOP_NEGI_SMALL_CUT = /小口|刻|きざみ|カット/;
  // 辞書にある名前のかっこで、外してよい中身（大きさ・品種・状態）。それ以外の種類（「薄口」「食塩不使用」）は残す
  const SHOP_PAREN_DROP = /^[mls]$|^(?:大|中|小)$|全卵|メークイン|男爵|mm|ゆで時間|分茹で|皮なし|皮つき|皮付き|乾燥|乾麺|顆粒|粉末|炊飯|市販|無添加|枚切り|チューブ|開い|骨付|骨つき|処理|半身|洗わない|観音開き/i;
  const shopNameCache = new Map();
  function shoppingName(name) {
    const raw = String(name || "").normalize("NFKC").trim().replace(/醬/g, "醤").replace(/麵/g, "麺");
    if (!raw) return "";
    if (shopNameCache.has(raw)) return shopNameCache.get(raw);
    const out = shoppingNameOf(raw);
    if (shopNameCache.size < 5000) shopNameCache.set(raw, out);
    return out;
  }
  function shoppingNameOf(raw) {
    const flat = raw.replace(/\s+/g, "");
    const whole = SHOP_INDEX.get(shopFold(flat));
    if (whole) return whole;
    if (SHOP_AS_IS.test(raw)) return raw;
    const paren = (flat.match(/\(([^)]*)\)/) || [])[1] || "";
    let core = flat.replace(/\([^)]*\)|\[[^\]]*\]|【[^】]*】/g, "");
    for (let i = 0; i < 4; i += 1) {
      const next = core.replace(SHOP_PREFIX, "").replace(SHOP_SUFFIX, "");
      // 「スライスチーズ」「刻みのり」のように、それ自体が売り物の名前はそこで止める
      if (!next || next === core || SHOP_INDEX.get(shopFold(core))) break;
      core = next;
    }
    if (!core) return raw;
    const folded = shopFold(core);
    let hit = SHOP_INDEX.get(folded) || "";
    if (SHOP_NEGI.test(folded)) hit = SHOP_NEGI_LONG.test(folded) ? "長ねぎ" : SHOP_NEGI_SMALL.test(folded) || SHOP_NEGI_SMALL_CUT.test(flat) ? "小ねぎ" : "長ねぎ";
    // にんにく・しょうがは、生とチューブ（すりおろし）で売り場の物がちがう
    if ((hit === "にんにく" || hit === "しょうが") && /チューブ|おろし/.test(flat)) hit = `おろし${hit}`;
    if (hit) {
      if (!paren) return hit;
      // 「しょうゆ(薄口)」＝薄口しょうゆ、「バター(食塩不使用)」＝無塩バター：かっこを前につけた名前が辞書にあればそれ
      const kind = SHOP_INDEX.get(shopFold(paren + core));
      if (kind) return kind;
      if (SHOP_INDEX.get(shopFold(paren)) === hit) return hit; // かっこの中も同じ物（「水溶き片栗粉(片栗粉)」）
      if (!SHOP_PAREN_KEEP.test(paren) && (SHOP_PAREN_PREP.test(paren) || SHOP_PAREN_DROP.test(paren))) return hit;
      return `${hit}(${paren})`;
    }
    // 辞書にない名前：何も外していなければそのまま。かっこの中が種類（「厚揚げ(絹)」）の時もそのまま。
    if (core === flat) return raw;
    if (!paren) return core;
    return !SHOP_PAREN_KEEP.test(paren) && SHOP_PAREN_PREP.test(paren) ? core : raw;
  }
  const notPurchased = /^(?:水|お湯|湯|熱湯|冷水|氷水|ぬるま湯|氷|飲用の冷水|水道水)$/;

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

  function normalizeUnit(unit) {
    unit = String(unit || "").trim();
    if (/^(?:グラム|g|ｇ)$/i.test(unit)) return "g";
    if (/^(?:ミリリットル|ml|ｍｌ)$/i.test(unit)) return "ml";
    if (/^[コつ箇ケヶ]$/.test(unit)) return "個";
    return unit;
  }

  function amountStep(prefix, unit, value) {
    if (/大さじ|小さじ/.test(prefix) || /杯|合/.test(unit)) return 0.5;
    if (/g|ml|ｍｌ|グラム/.test(unit)) {
      if (value >= 100) return 25;
      if (value >= 20) return 10;
      return 5;
    }
    if (/玉|丁|袋|パック|株|缶|束|本|枚|個|切れ|膳/.test(unit)) return 1;
    return 0.5;
  }

  function parseAmountParts(amount) {
    let raw = String(amount || "").normalize("NFKC").trim();
    if (!raw) return null;
    raw = raw.replace(/[（(][^）)]*[）)]/g, "").trim();
    const halfMatch = raw.match(/^半(.+)$/);
    if (halfMatch) {
      const unit = normalizeUnit(halfMatch[1]);
      return { prefix: "", value: 0.5, unit, step: 0.5 };
    }
    const m = raw.match(/^(約|およそ)?\s*(大さじ|小さじ)?\s*(?:(\d+)\s*(?:と|\s+)\s*(\d+)\s*\/\s*(\d+)|(\d+)\s*\/\s*(\d+)|(\d+(?:\.\d+)?))\s*(.*)$/);
    if (!m) return null;
    const prefix = (m[1] || "") + (m[2] || "");
    let value;
    if (m[3] && m[4] && m[5]) value = Number(m[3]) + (Number(m[4]) / Number(m[5]));
    else if (m[6] && m[7]) value = Number(m[6]) / Number(m[7]);
    else if (m[8]) value = Number(m[8]);
    if (!Number.isFinite(value)) return null;
    const unit = normalizeUnit(m[9] || "");
    return { prefix, value, unit, step: amountStep(prefix, unit, value) };
  }

  function formatAmountFromParts(parts, value) {
    if (!parts.prefix && /^(g|ml)$/.test(parts.unit) && value < 10) return `${Number(value.toPrecision(12))}${parts.unit}`;
    return `${parts.prefix}${formatScaledNumber(value)}${parts.unit}`;
  }

  // 標準的な食材の換算レート（グラム換算・目安パック/個数）
  const INGREDIENT_UNITS = [
    {
      pattern: /キャベツ/,
      baseUnit: "g",
      rates: { "玉": 1000, "個": 1000, "枚": 50, "g": 1 },
      packGuide: (g) => {
        if (g <= 300) return "1/4玉";
        if (g <= 650) return "1/2玉";
        if (g <= 1200) return "1玉";
        return `${Math.round((g / 1000) * 10) / 10}玉`;
      }
    },
    {
      pattern: /白菜|はくさい/,
      baseUnit: "g",
      rates: { "株": 2000, "玉": 2000, "個": 2000, "枚": 80, "g": 1 },
      packGuide: (g) => {
        if (g <= 350) return "1/4株";
        if (g <= 800) return "1/2株";
        if (g <= 1600) return "1株";
        return `${Math.round((g / 2000) * 10) / 10}株`;
      }
    },
    {
      pattern: /レタス/,
      baseUnit: "g",
      rates: { "個": 300, "玉": 300, "枚": 30, "g": 1 },
      packGuide: (g) => {
        if (g <= 180) return "1/2個";
        if (g <= 400) return "1個";
        return `${Math.ceil(g / 300)}個`;
      }
    },
    {
      pattern: /玉ねぎ|たまねぎ|玉葱|タマネギ/,
      baseUnit: "g",
      rates: { "個": 200, "玉": 200, "g": 1 },
      packGuide: (g) => `${Math.max(1, Math.ceil(g / 200))}個`
    },
    {
      pattern: /じゃがいも|ジャガイモ/,
      baseUnit: "g",
      rates: { "個": 150, "g": 1 },
      packGuide: (g) => `${Math.max(1, Math.ceil(g / 150))}個`
    },
    {
      pattern: /にんじん|ニンジン|人参/,
      baseUnit: "g",
      rates: { "本": 150, "g": 1 },
      packGuide: (g) => `${Math.max(1, Math.ceil(g / 150))}本`
    },
    {
      pattern: /(?<!切り干し)大根|だいこん/,
      baseUnit: "g",
      rates: { "本": 1000, "cm": 35, "g": 1 },
      packGuide: (g) => {
        if (g <= 350) return "1/3本";
        if (g <= 650) return "1/2本";
        if (g <= 1200) return "1本";
        return `${Math.round((g / 1000) * 10) / 10}本`;
      }
    },
    {
      pattern: /長ねぎ|長ネギ|白ねぎ|白ネギ|ねぎ|ネギ/,
      baseUnit: "g",
      rates: { "本": 100, "束": 200, "g": 1 },
      packGuide: (g) => `${Math.max(1, Math.ceil(g / 100))}本`
    },
    {
      pattern: /トマト(?!缶)/,
      baseUnit: "g",
      rates: { "個": 150, "g": 1 },
      packGuide: (g) => `${Math.max(1, Math.ceil(g / 150))}個`
    },
    {
      pattern: /きゅうり|胡瓜|キュウリ/,
      baseUnit: "g",
      rates: { "本": 100, "g": 1 },
      packGuide: (g) => `${Math.max(1, Math.ceil(g / 100))}本`
    },
    {
      pattern: /なす|ナス|茄子/,
      baseUnit: "g",
      rates: { "本": 80, "個": 80, "g": 1 },
      packGuide: (g) => `${Math.max(1, Math.ceil(g / 80))}本`
    },
    {
      pattern: /ピーマン/,
      baseUnit: "g",
      rates: { "個": 30, "袋": 150, "g": 1 },
      packGuide: (g) => {
        const p = Math.max(1, Math.ceil(g / 30));
        return p <= 5 ? `${p}個（1袋）` : `${p}個（約${Math.ceil(p / 5)}袋）`;
      }
    },
    {
      pattern: /もやし/,
      baseUnit: "袋",
      rates: { "袋": 1, "g": 1 / 200 },
      packGuide: (bags) => `${Math.max(1, Math.ceil(bags))}袋`
    },
    {
      pattern: /えのき|エノキ/,
      baseUnit: "袋",
      rates: { "袋": 1, "パック": 1, "株": 1, "g": 1 / 100 },
      packGuide: (bags) => `${Math.max(1, Math.ceil(bags))}袋`
    },
    {
      pattern: /しめじ|シメジ/,
      baseUnit: "パック",
      rates: { "パック": 1, "袋": 1, "株": 1, "g": 1 / 100 },
      packGuide: (packs) => `${Math.max(1, Math.ceil(packs))}パック`
    },
    {
      pattern: /まいたけ|舞茸/,
      baseUnit: "パック",
      rates: { "パック": 1, "袋": 1, "g": 1 / 100 },
      packGuide: (packs) => `${Math.max(1, Math.ceil(packs))}パック`
    },
    {
      pattern: /鶏もも|鶏胸|鶏むね|とりもも|とりむね/,
      baseUnit: "g",
      rates: { "枚": 250, "g": 1 },
      packGuide: (g) => {
        const pieces = Math.round((g / 250) * 10) / 10;
        return pieces <= 1 ? "1枚" : `${Math.ceil(pieces)}枚`;
      }
    },
    {
      pattern: /ささみ|ササミ/,
      baseUnit: "本",
      rates: { "本": 1, "枚": 1, "g": 1 / 50 },
      packGuide: (b) => `${Math.max(1, Math.ceil(b))}本`
    },
    {
      pattern: /豚.*(?:薄切り|スライス|バラ|ロース|しゃぶ)/,
      baseUnit: "g",
      rates: { "枚": 20, "g": 1 },
      packGuide: (g) => {
        const packs = Math.ceil(g / 200);
        return packs <= 1 ? "1パック" : `${packs}パック`;
      }
    },
    {
      pattern: /ひき肉|挽肉|挽き肉|ミンチ/,
      baseUnit: "g",
      rates: { "パック": 200, "g": 1 },
      packGuide: (g) => {
        const packs = Math.ceil(g / 200);
        return packs <= 1 ? "1パック" : `${packs}パック`;
      }
    },
    {
      pattern: /豆腐|木綿|絹/,
      baseUnit: "丁",
      rates: { "丁": 1, "パック": 1, "g": 1 / 300 },
      packGuide: (chou) => `${Math.max(1, Math.ceil(chou))}丁`
    },
    {
      pattern: /^(?:卵|たまご|玉子)$/,
      baseUnit: "個",
      rates: { "個": 1, "個分": 1, "パック": 10, "g": 1 / 50 },
      packGuide: (pieces) => {
        const p = Math.ceil(pieces);
        return p <= 6 ? `${p}個` : `${Math.ceil(p / 10)}パック（${Math.ceil(p / 10) * 10}個）`;
      }
    }
  ];

  function fractionGuide(name, unit, value) {
    if (!value || value <= 0) return null;
    const isFraction = Math.abs(value - Math.round(value)) > 0.01;
    if (unit === "丁" && /豆腐|木綿|絹/.test(name) && isFraction) {
      return `${Math.ceil(value)}丁`;
    }
    if (unit === "個" && /^(?:卵|たまご|玉子)$/.test(name)) {
      if (isFraction) return `${Math.ceil(value)}個`;
      if (value > 6) return `${Math.ceil(value / 10)}パック（${Math.ceil(value / 10) * 10}個）`;
    }
    if ((unit === "袋" || unit === "パック") && isFraction) {
      return `${Math.ceil(value)}${unit}`;
    }
    if (unit === "g" && /ひき肉|挽肉|挽き肉|ミンチ/.test(name) && value >= 100) {
      const packs = Math.ceil(value / 200);
      return packs <= 1 ? "1パック" : `${packs}パック`;
    }
    return null;
  }

  function combineAmounts(amounts, ingredientName = "") {
    const list = (amounts || []).filter(Boolean);
    if (!list.length) return "";
    const name = String(ingredientName || "").trim();
    const parsedList = list.map((a) => parseAmountParts(a));
    const first = parsedList[0];

    // 同一単位かつ同一接頭辞
    if (first && parsedList.every((p) => p && p.unit === first.unit && p.prefix === first.prefix)) {
      const total = parsedList.reduce((sum, p) => sum + p.value, 0);
      const formatted = formatAmountFromParts(first, total);
      const fg = fractionGuide(name, first.unit, total);
      return fg ? `${formatted}（目安: ${fg}）` : formatted;
    }

    // 異なる単位の合算（換算辞書によるグラムまたは基本単位への集約）
    if (name && parsedList.every((p) => p)) {
      const conv = INGREDIENT_UNITS.find((c) => c.pattern.test(name));
      if (conv && parsedList.every((p) => typeof conv.rates[p.unit] === "number")) {
        const totalBase = parsedList.reduce((sum, p) => sum + (p.value * conv.rates[p.unit]), 0);
        let formattedBase = "";
        if (conv.baseUnit === "g") {
          const roundedG = Math.round(totalBase);
          formattedBase = `約${roundedG}g`;
        } else {
          formattedBase = `約${formatScaledNumber(totalBase)}${conv.baseUnit}`;
        }
        const guide = conv.packGuide ? conv.packGuide(totalBase) : "";
        return guide ? `${formattedBase}（目安: ${guide}）` : formattedBase;
      }
    }

    return [...new Set(list)].join(" + ");
  }

  // 1タップで添えられる超簡単な汁物・副菜（主菜1品モデルを邪魔しない日常サポート）
  const QUICK_SIDES = [
    {
      id: "tofu",
      name: "冷奴",
      icon: "🥢",
      desc: "豆腐にかつお節・しょうゆをかけるだけ",
      sourceServings: 1,
      ingredients: [{ name: "絹豆腐", amount: "1/2丁", category: "日配" }],
    },
    {
      id: "wakame_soup",
      name: "わかめスープ",
      icon: "🥣",
      desc: "わかめ・鶏ガラスープの素・ごま油にお湯を注ぐだけ",
      sourceServings: 1,
      ingredients: [{ name: "乾燥わかめ", amount: "1袋", category: "乾物" }],
    },
    {
      id: "cabbage",
      name: "ちぎりキャベツ",
      icon: "🥬",
      desc: "キャベツを手でちぎって塩・ごま油を和えるだけ",
      sourceServings: 1,
      ingredients: [{ name: "キャベツ", amount: "100g", category: "野菜" }],
    },
    {
      id: "tomato",
      name: "トマトスライス",
      icon: "🍅",
      desc: "切るだけで彩りとビタミンがプラス",
      sourceServings: 1,
      ingredients: [{ name: "トマト", amount: "1個", category: "野菜" }],
    },
    {
      id: "cucumber",
      name: "たたききゅうり",
      icon: "🥒",
      desc: "きゅうりを叩いて塩昆布・ごま油と和えるだけ",
      sourceServings: 1,
      ingredients: [{ name: "きゅうり", amount: "1本", category: "野菜" }],
    },
    {
      id: "namul",
      name: "もやしナムル",
      icon: "🥢",
      desc: "レンジで1分半加熱してごま油・塩と和えるだけ",
      sourceServings: 1,
      ingredients: [{ name: "もやし", amount: "1袋", category: "野菜" }],
    },
  ];

  function sideOf(name) {
    return QUICK_SIDES.find((s) => s.name === name || s.id === name);
  }

  // 常備品の名前（「料理酒」）と買い物の名前（「酒」）を同じ物として照らす
  const pantryKey = (n) => key(shoppingName(n));
  function shopping({
    slots,
    start,
    end,
    scale,
    combine = combineAmounts,
    pantry = {},
    marks = {},
    manual = {},
    includeCooked = false,
    prefs = {},
    // 🛒 もう一品（日を決めない・この買い物のついでに作る。APP_MAP §84）：[{ id, recipe, servings }]
    extras = [],
  }) {
    const groups = new Map();
    Object.values(slots)
      .filter(
        (s) =>
          s &&
          s.recipe &&
          s.date >= start &&
          s.date <= end &&
          (s.status === "confirmed" || (includeCooked && s.status === "cooked")),
      )
      .sort((a, b) => a.date.localeCompare(b.date))
      .forEach((s) => {
        s.recipe.ingredients.forEach((item) => {
          const name = shoppingName(item.name);
          if (notPurchased.test(name)) return;
          const k = key(name);
          if (!groups.has(k))
            groups.set(k, { id: k, name, category: item.category || "その他", amounts: [], parts: [], uses: [] });
          const g = groups.get(k);
          // 4・5番目：料理と材料名（元の人数が分からない時の目安・卵の丸めにアプリが使う。2026-11-20）。
          const amount = scale(
            item.amount,
            s.servings,
            s.recipe.sourceServings,
            s.recipe,
            item.name,
          );
          g.amounts.push(amount);
          g.parts.push(`${s.date}:${s.recipe.id}:${amount}`);
          if (!g.uses.includes(s.recipe.title)) g.uses.push(s.recipe.title);
        });
        if (s.side) {
          const side = sideOf(s.side);
          if (side) {
            side.ingredients.forEach((item) => {
              const name = shoppingName(item.name);
              if (notPurchased.test(name)) return;
              const k = key(name);
              if (!groups.has(k))
                groups.set(k, { id: k, name, category: item.category || "その他", amounts: [], parts: [], uses: [] });
              const g = groups.get(k);
              const amount = scale(item.amount, s.servings, side.sourceServings);
              g.amounts.push(amount);
              g.parts.push(`${s.date}:side:${s.side}:${amount}`);
              const sideUse = `${s.recipe.title}（添え物：${s.side}）`;
              if (!g.uses.includes(sideUse)) g.uses.push(sideUse);
            });
          }
        }
      });
    (extras || []).forEach((x) => {
      if (!x?.recipe?.ingredients) return;
      x.recipe.ingredients.forEach((item) => {
        const name = shoppingName(item.name);
        if (notPurchased.test(name)) return;
        const k = key(name);
        if (!groups.has(k))
          groups.set(k, { id: k, name, category: item.category || "その他", amounts: [], parts: [], uses: [] });
        const g = groups.get(k);
        const amount = scale(item.amount, x.servings, x.recipe.sourceServings, x.recipe, item.name);
        g.amounts.push(amount);
        // 日付の代わりに「extra:<id>」（日が変わっても買った印が外れないように）。
        g.parts.push(`extra:${x.id}:${amount}`);
        const use = `${x.recipe.title}（もう一品）`;
        if (!g.uses.includes(use)) g.uses.push(use);
      });
    });
    Object.entries(manual)
      .filter(([, m]) => !m.deleted)
      .forEach(([id, m]) =>
        groups.set(id, {
          id,
          name: m.name,
          amounts: [m.amount || ""],
          parts: [m.updatedAt],
        }),
      );
    return [...groups.values()].map((g) => {
      const signature = g.parts.join("|");
      const mark = marks[g.id];
      const owned = Object.entries(pantry).some(
        ([n, v]) => (pantryKey(n) === g.id || (key(n) === "米" && g.id === "ごはん")) && v === "have",
      );
      const covered =
        !!mark?.signature &&
        g.parts.every((part) => mark.signature.split("|").includes(part));
      // いつも代用・いつもパス（APP_MAP §79）：この回の買い物で本人が印をつけ直していなければ、自動でその扱いに。
      const pref = prefs[g.id];
      const auto = !!pref && pref.always === true && ["sub", "skip"].includes(pref.action) && !(mark && covered);
      const status = auto
        ? pref.action
        : mark && (mark.status === "buy" || covered)
          ? mark.status
          : owned
            ? "have"
            : "buy";
      return {
        ...g,
        signature,
        amount: combine ? combine(g.amounts, g.name) : combineAmounts(g.amounts, g.name),
        status,
        subText: auto ? pref.subText || "" : mark?.subText || "",
        auto,
        recheck: !auto && !!mark && mark.status !== "buy" && !covered && !owned,
      };
    });
  }
  function recipe(
    id,
    title,
    minutes,
    equipment,
    ingredients,
    steps,
    tastes = [],
    tasks = [],
  ) {
    return {
      id: `starter-${id}`,
      title,
      source: "リピごちの一品",
      sourceServings: 1,
      mealType: "dinner",
      curated: { version: 1 },
      videoUrl: "",
      caption: "",
      note: "",
      ingredients: ingredients.map(([name, amount, category = "その他", allergens, label_check]) => ({
        name,
        amount,
        category,
        ...(allergens ? { allergens, label_check: label_check || [] } : {}),
      })),
      steps,
      tags: tastes,
      planning: {
        minutes,
        equipment,
        easy: true,
        tasks,
        tastes,
        ingredientsVerified: true,
        contains: ingredients.flatMap(([n, , , allergens, label_check]) => {
          if (allergens) return [...allergens, ...(label_check || [])];
          const map = {
            しょうゆ: ["小麦", "大豆"],
            みそ: ["大豆", "魚"],
            豆腐: ["大豆"],
            ツナ缶: ["魚", "大豆"],
            さば水煮缶: ["魚"],
            鮭: ["魚"],
            パスタ: ["小麦"],
            うどん: ["小麦"],
            チーズ: ["乳"],
            牛乳: ["乳"],
            バター: ["乳"],
            卵: ["卵"],
            豚こま: ["肉"],
            鶏ひき肉: ["肉"],
            豚ひき肉: ["肉"],
            サラダ油: ["大豆"],
          };
          return map[n] || [];
        }),
      },
    };
  }
  // Original one-dish recipes. Product labels still need checking for compound seasonings.
  const rice = ["ごはん", "150g", "主食"],
    soy = ["しょうゆ", "小さじ1", "調味料"],
    oil = ["サラダ油", "小さじ1", "調味料"];
  const pan = ["コンロ", "フライパン", "計量スプーン"];
  const microwave = ["電子レンジ", "耐熱ボウル", "計量スプーン"];
  const curated = [
    recipe(
      "01",
      "豆腐と卵のやさしい丼",
      15,
      pan,
      [rice, ["豆腐", "150g"], ["卵", "1個"], soy],
      [
        "豆腐を崩し、水大さじ2・しょうゆとフライパンで温める。",
        "溶き卵を加え、卵が固まるまで加熱する。",
        "温かいごはんにのせる。",
      ],
      ["和風"],
    ),
    recipe(
      "02",
      "ツナとトマトのパスタ",
      20,
      ["コンロ", "鍋", "ざる", "計量スプーン"],
      [
        ["パスタ", "100g", "主食"],
        ["ツナ缶", "1缶"],
        ["トマト缶", "100g"],
        ["塩", "少々", "調味料"],
      ],
      [
        "パスタを袋の表示どおりにゆで、湯を切る。",
        "鍋にツナとトマト、塩を入れて5分ほど煮る。",
        "パスタを戻して絡める。",
      ],
      ["洋風"],
    ),
    recipe(
      "03",
      "豚こまキャベツ丼",
      20,
      [...pan, "キッチンばさみ"],
      [rice, ["豚こま", "100g", "肉"], ["キャベツ", "100g", "野菜"], soy, oil],
      [
        "キャベツをちぎり、豚肉をはさみで食べやすく切る。",
        "油を熱し、豚肉とキャベツを炒める。肉の中心まで十分に火を通す。",
        "しょうゆで味を整え、温かいごはんにのせる。",
      ],
      ["和風"],
      ["肉を切る"],
    ),
    recipe(
      "04",
      "さばと豆腐のみそ丼",
      10,
      microwave,
      [
        rice,
        ["さば水煮缶", "1缶"],
        ["豆腐", "150g"],
        ["みそ", "小さじ1", "調味料"],
      ],
      [
        "耐熱ボウルにさば、崩した豆腐、みそ、水大さじ1を入れる。",
        "ふんわりラップをし600Wで3分加熱。一度混ぜ、冷たければ30秒ずつ追加する。",
        "温かいごはんにのせる。",
      ],
      ["和風"],
    ),
    recipe(
      "05",
      "きのこのバターしょうゆうどん",
      15,
      [...pan, "キッチンばさみ"],
      [
        ["うどん", "1玉", "主食"],
        ["しめじ", "100g", "野菜"],
        ["バター", "10g", "調味料"],
        soy,
      ],
      [
        "しめじの根元をはさみで除き、ほぐす。",
        "フライパンにしめじ、バター、水大さじ3を入れて火を通す。",
        "加熱済みのうどんとしょうゆを加え、袋の表示を参考に温まるまで炒める。",
      ],
      ["和風"],
    ),
    recipe(
      "06",
      "トマトと豆腐のチーズごはん",
      10,
      microwave,
      [
        rice,
        ["豆腐", "150g"],
        ["トマト缶", "100g"],
        ["チーズ", "30g"],
        ["塩", "少々", "調味料"],
      ],
      [
        "耐熱ボウルにごはん、崩した豆腐、トマト、塩を入れて混ぜる。",
        "チーズをのせ、ふんわりラップをし600Wで3分加熱する。",
        "全体を混ぜ、冷たければ30秒ずつ追加加熱する。",
      ],
      ["洋風"],
    ),
    recipe(
      "07",
      "鶏そぼろごはん",
      15,
      pan,
      [
        rice,
        ["鶏ひき肉", "100g", "肉"],
        soy,
        ["砂糖", "小さじ1", "調味料"],
        ["しょうが", "少々", "調味料"],
      ],
      [
        "フライパンにひき肉、しょうゆ、砂糖、しょうが、水大さじ2を入れる。",
        "中火でほぐしながら炒め、肉全体に十分火を通す。",
        "温かいごはんにのせる。",
      ],
      ["和風"],
    ),
    recipe(
      "08",
      "豆腐とキャベツのみそ焼きうどん",
      20,
      pan,
      [
        ["うどん", "1玉", "主食"],
        ["豆腐", "150g"],
        ["キャベツ", "100g", "野菜"],
        ["みそ", "小さじ2", "調味料"],
        oil,
      ],
      [
        "キャベツをちぎり、豆腐の水を切る。みそを水大さじ2で溶く。",
        "油でキャベツと豆腐を炒める。",
        "加熱済みのうどんとみそを加え、袋の表示を参考に全体が温まるまで炒める。",
      ],
      ["和風"],
    ),
    recipe(
      "09",
      "ツナコーンごはん",
      10,
      microwave,
      [
        rice,
        ["ツナ缶", "1缶"],
        ["コーン缶", "50g"],
        ["バター", "10g", "調味料"],
        ["塩", "少々", "調味料"],
      ],
      [
        "耐熱ボウルにごはん、汁気を切ったツナとコーン、バター、塩を入れる。",
        "ふんわりラップをし600Wで2分加熱する。",
        "混ぜて、冷たければ30秒ずつ追加する。",
      ],
      ["洋風"],
    ),
    recipe(
      "10",
      "豚ひき肉と豆腐のそぼろ丼",
      15,
      pan,
      [
        rice,
        ["豚ひき肉", "100g", "肉"],
        ["豆腐", "150g"],
        soy,
        ["ごま油", "小さじ1", "調味料"],
      ],
      [
        "ごま油を熱し、ひき肉をほぐしながら炒める。",
        "崩した豆腐としょうゆを加え、肉全体に十分火が通るまで炒める。",
        "温かいごはんにのせる。",
      ],
      ["中華風"],
    ),
    recipe(
      "11",
      "鮭としめじの蒸しごはん",
      25,
      [...pan, "キッチンばさみ", "ふた"],
      [
        rice,
        ["鮭", "1切れ", "魚"],
        ["しめじ", "100g", "野菜"],
        soy,
        ["バター", "10g", "調味料"],
      ],
      [
        "しめじの根元をはさみで除く。",
        "フライパンに鮭、しめじ、バター、水大さじ3を入れ、ふたをして弱めの中火で蒸す。途中で水がなくなれば足す。",
        "鮭の中心まで十分に火を通す。骨を除き、しょうゆで味を整えて温かいごはんにのせる。",
      ],
      ["和風"],
    ),
    recipe(
      "12",
      "トマト卵うどん",
      15,
      ["コンロ", "鍋", "計量スプーン"],
      [
        ["うどん", "1玉", "主食"],
        ["トマト缶", "100g"],
        ["卵", "1個"],
        ["塩", "少々", "調味料"],
        ["ごま油", "小さじ1", "調味料"],
      ],
      [
        "鍋にトマト、水200ml、塩を入れて沸かす。",
        "うどんを入れ、袋の表示を参考に温める。",
        "溶き卵を加え、卵が固まるまで煮て、ごま油を加える。",
      ],
      ["中華風"],
    ),
  ];
  curated.push(...Starter.recipes.map(r => ({
    ...recipe(r.id.replace("starter-", ""), r.title, r.minutes, r.equipment,
      r.ingredients, r.steps, r.tastes, r.tasks),
    curated: { version: 2, role: r.role },
    // 親の料理名（集めた動画の作り方と同じ名前。folders.js parentKeyOf で同じ料理としてまとまる）。
    ...(r.dish ? { dish: r.dish } : {}),
    // 図鑑のカード（No.・章・表のひとこと・裏の5つの見出し。2026-11-15。docs/STARTER_RECIPES.md）
    ...(Starter.cards?.[r.id] ? { card: Starter.cards[r.id] } : {}),
    note: "調理時間は目安です。炊飯・解凍は別途。市販品の原材料表示を確認してください。",
  })));
  // 2026-11-14 のユーザーの判断：最初の48品を作り直した（starter-51〜98。docs/STARTER_RECIPES.md）。
  // 以前の48品（starter-01〜48）は「引退」：新しくは出さないが、消さない（評価・献立・記録に残っている料理は開ける・また作れる）。
  const STARTER_RETIRED_MAX = 48;
  for (const r of curated) if (Number(r.id.replace("starter-", "")) <= STARTER_RETIRED_MAX) r.retired = true;
  // いま出す最初の料理（引退していない料理）。
  const starters = curated.filter((r) => !r.retired);
  // ----- わかってきたこと：評価から見えた好み（ふりかえりに3行まで） -----
  // evaluations: [{recipeId, cookedAt, familyRepeatCycles, preferencePending}]、recipeOf(id) → レシピ。
  const LIKE_LABEL = {
    noodle: ["🍜", "麺"], rice: ["🍚", "ごはんもの"], bread: ["🍞", "パン"],
    meat: ["🍖", "肉"], fish: ["🐟", "魚"], eggtofu: ["🥚", "卵・豆腐"],
    spicy: ["🌶", "ピリ辛"], light: ["🍋", "さっぱり"], rich: ["🧈", "こってり"],
    chinese: ["🥟", "中華"], western: ["🍝", "洋風"],
  };
  const INSIGHT_MIN = 3; // 評価がこれだけたまるまでは、あと何回かを出す
  // 料理×人ごとに、いちばん新しい「答えのある」評価。
  // 記録は料理ごとに1件ずつ増えるので、「料理ごとに最新の1件」だけを見ると、
  // 片方だけが答えた新しい記録で、もう片方の以前の評価が消えてしまう（未回答と低評価は別物）。
  // idOf：記録の料理ID → まとめる料理のキー（自分用のコピーと元の定番を同じ料理として数える時に使う）。
  const evalStamp = (e) => String(e?.cookedAt || "") + "\u0000" + String(e?.updatedAt || "");
  function latestRatings(evaluations = [], idOf = (id) => id) {
    const out = new Map(); // key → { cycles: {名前: 周期}, at: {名前: 日付} }
    const sorted = evaluations.filter((e) => e && e.recipeId && e.familyRepeatCycles && typeof e.familyRepeatCycles === "object")
      .sort((a, b) => evalStamp(b).localeCompare(evalStamp(a)));
    for (const e of sorted) {
      const k = idOf(e.recipeId);
      if (!k) continue;
      const row = out.get(k) || { cycles: {}, at: {} };
      for (const [name, cycle] of Object.entries(e.familyRepeatCycles)) {
        if (!cycle || name in row.cycles) continue;
        row.cycles[name] = cycle;
        row.at[name] = e.cookedAt || "";
      }
      out.set(k, row);
    }
    for (const [k, row] of out) if (!Object.keys(row.cycles).length) out.delete(k);
    return out;
  }
  function insights({ evaluations = [], recipeOf = () => null, family = [] } = {}) {
    const times = new Map();
    for (const e of evaluations) times.set(e.recipeId, (times.get(e.recipeId) || 0) + 1);
    // 料理ごとに、人ごとの最新の評価をまとめた1行（以前の形 { recipeId, familyRepeatCycles } のまま使う）。
    const latest = new Map([...latestRatings(evaluations)].map(([recipeId, row]) => [recipeId, { recipeId, familyRepeatCycles: row.cycles }]));
    if (latest.size < INSIGHT_MIN) return { left: INSIGHT_MIN - latest.size, items: [] };
    const items = [];
    const solo = family.length <= 1;
    // 1) 人ごとの好きな系統（好きと言った料理の半分以上・2品以上）
    for (const name of family) {
      const loved = [...latest.values()].filter((e) => LOVED.includes(e.familyRepeatCycles?.[name])).map((e) => recipeOf(e.recipeId)).filter(Boolean);
      if (loved.length < 2) continue;
      const count = new Map();
      for (const r of loved) {
        const t = traits(r);
        const keys = new Set([t.staple, t.protein, t.cuisine, ...tags(r).filter((x) => ["spicy", "light", "rich"].includes(x))]);
        keys.forEach((k) => LIKE_LABEL[k] && count.set(k, (count.get(k) || 0) + 1));
      }
      const [k, n] = [...count.entries()].sort((a, b) => b[1] - a[1])[0] || [];
      if (k && n >= 2 && n / loved.length >= 0.5) items.push({ kind: "like", text: `${LIKE_LABEL[k][0]} ${solo ? "" : `${name}は`}${LIKE_LABEL[k][1]}が好き` });
    }
    // 2) みんなが好き＆2回以上つくった定番
    if (!solo) {
      const staples = [...latest.values()]
        .filter((e) => family.every((n) => LOVED.includes(e.familyRepeatCycles?.[n])) && (times.get(e.recipeId) || 0) >= 2)
        .sort((a, b) => times.get(b.recipeId) - times.get(a.recipeId));
      const r = staples[0] && recipeOf(staples[0].recipeId);
      if (r) items.push({ kind: "staple", recipeId: r.id, text: `🏆 ${family.length === 2 ? "ふたり" : "みんな"}の定番：${r.title}` });
    }
    // 3) もう作らない
    const never = [...latest.values()].filter((e) => Object.values(e.familyRepeatCycles || {}).includes("never")).length;
    if (never) items.push({ kind: "never", text: `🙅 ${never}品は献立に出しません` });
    return { left: 0, items: items.slice(0, 3) };
  }
  // 使ってもすぐにはなくならない物（調味料・油・粉・だし・乾物・缶詰）。「家にある」を押したら常備品として覚える。
  // 肉・魚・野菜・卵・豆腐など使うとなくなる物は、その献立の時だけ。
  const KEEP_RE = /しょうゆ|醤油|みそ|味噌|塩|砂糖|酢|みりん|料理酒|酒|油|こしょう|胡椒|スパイス|カレー粉|ケチャップ|ソース|マヨ|ドレッシング|つゆ|ポン酢|だし|出汁|コンソメ|鶏ガラ|ガラスープ|顆粒|粉|はちみつ|蜂蜜|ごま|胡麻|乾燥|干し|海苔|のり|缶|ルウ|ルー|チューブ|豆板醤|甜麺醤|コチュジャン|オイスター|ナンプラー|ラー油|わさび|からし|マスタード|バター|ジャム/;
  const PERISH_RE = /肉|ひき肉|鮭|さけ|さば|魚|えび|いか|たら|豆腐|油揚げ|厚揚げ|卵|たまご|牛乳|生クリーム|ヨーグルト|ねぎ|キャベツ|もやし|玉ねぎ|にんじん|トマト|きのこ|しめじ|なす|ピーマン|レタス/;
  function keeps(item = {}) {
    const name = String(item.name || "");
    const k = key(name);
    if (Object.values(pantry).flat().some((p) => key(p) === k)) return true;
    if (PERISH_RE.test(name) && !/缶|乾燥|干し|粉|顆粒/.test(name)) return false;
    return item.category === "調味料" || KEEP_RE.test(name);
  }
  // 週間・数日プランの「ざっくり主菜・野菜・気分バランス」1行サマリー（栄養価の計算ではなく、主菜の偏り・野菜の種類数・味付けの目安）。
  const BALANCE_VEG = [
    [/キャベツ|きゃべつ/, "キャベツ"], [/白菜/, "白菜"], [/大根/, "大根"], [/にんじん|人参/, "にんじん"],
    [/玉ねぎ|たまねぎ|玉葱|オニオン/, "玉ねぎ"], [/長ねぎ|長ネギ|白ねぎ|青ねぎ|万能ねぎ|ねぎ/, "ねぎ"],
    [/ごぼう|牛蒡/, "ごぼう"], [/れんこん|蓮根/, "れんこん"], [/かぼちゃ|南瓜/, "かぼちゃ"],
    [/ブロッコリー/, "ブロッコリー"], [/ほうれん草|ほうれんそう/, "ほうれん草"], [/小松菜/, "小松菜"],
    [/ニラ|にら/, "ニラ"], [/もやし/, "もやし"], [/豆苗/, "豆苗"], [/なす|ナス|茄子/, "なす"], [/ピーマン/, "ピーマン"], [/パプリカ/, "パプリカ"],
    [/きゅうり|胡瓜/, "きゅうり"], [/トマト(?!ケチャップ|ピューレ|ペースト)/, "トマト"],
    [/じゃがいも|ジャガイモ/, "じゃがいも"], [/さつまいも/, "さつまいも"],
    [/しめじ/, "しめじ"], [/えのき/, "えのき"], [/しいたけ|椎茸/, "しいたけ"],
    [/まいたけ|舞茸/, "まいたけ"], [/エリンギ/, "エリンギ"], [/マッシュルーム/, "マッシュルーム"], [/きのこ/, "きのこ"],
    [/レタス/, "レタス"], [/水菜/, "水菜"], [/春菊/, "春菊"], [/大葉|青じそ/, "大葉"],
    [/アスパラ/, "アスパラガス"], [/オクラ/, "オクラ"], [/ゴーヤ/, "ゴーヤ"],
    [/ズッキーニ/, "ズッキーニ"], [/とうもろこし|コーン/, "とうもろこし"],
  ];
  function planBalance(days = []) {
    const active = (days || []).filter((d) => d && !d.off && !d.prestart && d.slot?.status !== "off" && (d.slot?.recipe || d.candidate?.recipe));
    if (active.length < 2) return null;
    const proteins = { meat: 0, fish: 0, eggtofu: 0, veg: 0 };
    const cuisines = { japanese: 0, western: 0, chinese: 0 };
    const moods = { light: 0, rich: 0, spicy: 0 };
    const vegSet = new Set();
    let vegDays = 0;
    for (const d of active) {
      const r = d.slot?.recipe || d.candidate?.recipe;
      const t = traits(r);
      proteins[t.protein] = (proteins[t.protein] || 0) + 1;
      cuisines[t.cuisine] = (cuisines[t.cuisine] || 0) + 1;
      const tg = tags(r);
      if (tg.includes("light")) moods.light += 1;
      if (tg.includes("rich")) moods.rich += 1;
      if (tg.includes("spicy")) moods.spicy += 1;
      const side = d.slot?.side ? sideOf(d.slot.side) : null;
      const allIngs = [...(r.ingredients || []), ...(side?.ingredients || [])];
      let hasVegToday = false;
      for (const ing of allIngs) {
        const name = String(ing?.name || "").normalize("NFKC");
        for (const [re, label] of BALANCE_VEG) {
          if (re.test(name)) {
            vegSet.add(label);
            hasVegToday = true;
            break;
          }
        }
      }
      if (hasVegToday || t.protein === "veg") vegDays += 1;
    }
    const proteinParts = [
      ["meat", "🍖肉"],
      ["fish", "🐟魚"],
      ["eggtofu", "🥚卵・豆腐"],
      ["veg", "🥗野菜主菜"],
    ].filter(([k]) => proteins[k] > 0).map(([k, label]) => `${label}${proteins[k]}`);
    const vegCount = vegSet.size;
    const vegLabel = vegCount >= 5 ? `🥬 野菜たっぷり${vegCount}種` : vegCount >= 3 ? `🥬 野菜${vegCount}種` : `🥬 野菜少なめ${vegCount ? `（${vegCount}種）` : ""}（＋添え物がおすすめ）`;
    const cuisineNames = [["japanese", "和"], ["western", "洋"], ["chinese", "中"]].filter(([k]) => cuisines[k] > 0).map(([, l]) => l);
    let moodNote = "";
    if (proteins.meat === active.length && active.length >= 3) {
      moodNote = "お肉中心（魚や豆腐の日を入れると軽やか）";
    } else if (proteins.meat > 0 && proteins.fish > 0) {
      moodNote = `肉・魚バランス◎（${cuisineNames.join("・")}）`;
    } else if (moods.light > 0 && moods.rich > 0) {
      moodNote = `こってり＆さっぱり（${cuisineNames.join("・")}）`;
    } else if (cuisineNames.length >= 2) {
      moodNote = `${cuisineNames.join("・")}の気分バランス`;
    } else {
      moodNote = `${cuisineNames[0] || "和"}中心`;
    }
    return {
      total: active.length,
      proteins,
      cuisines,
      moods,
      vegCount,
      vegDays,
      vegKinds: [...vegSet],
      proteinText: proteinParts.join("・"),
      vegLabel,
      moodNote,
    };
  }
  const api = {
    profile,
    suggestPlanning,
    reviewable,
    equipment,
    equipmentGroups,
    equipmentDefaults,
    pantry,
    keeps,
    pantryCommon,
    pantryDefaults,
    pantryCategoryOf,
    PANTRY_SHELVES,
    DEFAULT_PANTRY_CYCLES,
    defaultPantryCycle,
    SUBSTITUTE_HINTS,
    substituteHint,
    restrictionOptions,
    widenHints,
    key,
    fit,
    cautions,
    freshness,
    useUpKeys,
    useUpFit,
    propose,
    normalizeSlots,
    mergeMap,
    shopping,
    shoppingName,
    shoppingKey: (name) => key(shoppingName(name)),
    isBought: (name) => !notPurchased.test(shoppingName(name)),
    combineAmounts,
    parseAmountParts,
    formatAmountFromParts,
    INGREDIENT_UNITS,
    fractionGuide,
    QUICK_SIDES,
    sideOf,
    planBalance,
    curated,
    hintOf,
    shapeLeanScore,
    starters,
    traits,
    tags,
    axes,
    estimateServings,
    FACETS,
    rotation,
    repeatFit,
    sameDish,
    CYCLE_DAYS,
    season,
    insights,
    latestRatings,
    copy,
  };
  root.Lifestyle = api;
  if (typeof module !== "undefined") module.exports = api;
})(globalThis);
