/* 📅 月の食卓の専用ページ（APP_MAP §82。2026-12-10 のユーザーの判断）
   ?id=<16文字> のページを API から読み、日曜始まりのカレンダー（作っていない週の行は出さない）と、レシピの一覧（動画のリンク）を出す。
   文字は textContent で入れる。絵は同じ場所の assets/ か data:image だけ。リンクは http(s) だけ。 */
(function () {
  const API = String(window.MATAGOCHI_API_BASE_URL || "").replace(/\/$/, "");
  const main = document.getElementById("page");
  const el = (tag, attrs = {}, kids = []) => { const n = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k === "text") n.textContent = v; else if (k === "class") n.className = v; else n.setAttribute(k, v); } for (const c of kids) if (c) n.append(c); return n; };
  const pad = (n) => String(n).padStart(2, "0");
  const imgSrc = (v) => { const s = String(v || ""); if (/^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(s)) return s; if (/^assets\/[\w./-]+\.(webp|png|jpe?g)$/.test(s) && !s.includes("..")) return `../${s}`; return "../assets/dishes/fallback-okazu.webp"; };
  // 動画のサムネイル（16:9・黒い帯なし）を先に。読めない時（動画が消えた等）は、アプリの絵に替える
  const art = (it) => {
    const fallback = imgSrc(it.img);
    if (!/^[\w-]{11}$/.test(String(it.thumb || ""))) return el("img", { src: fallback, alt: "", loading: "lazy" });
    const im = el("img", { src: `https://i.ytimg.com/vi/${it.thumb}/mqdefault.jpg`, alt: "", loading: "lazy", referrerpolicy: "no-referrer" });
    im.addEventListener("error", () => { if (im.src !== new URL(fallback, location.href).href) im.src = fallback; }, { once: true });
    im.addEventListener("load", () => { if (im.naturalWidth <= 120) im.src = fallback; }, { once: true }); // 消えた動画は 120px の灰色の画像が返る
    return im;
  };
  const safeUrl = (v) => (/^https?:\/\/[^\s"'<>]+$/i.test(String(v || "")) ? String(v) : "");
  const CYCLE = { tomorrow: "😍 明日でも", weekly: "😋 毎週", twice_month: "🙂 月2回", monthly: "🙂 月1回", pause: "😌 しばらくいい", never: "🙅 もう作らない" };
  // 家族の評価：同じ種類は「×2」にまとめる（名前は出さない）
  const ratingChips = (list) => { const n = new Map(); for (const c of list || []) if (CYCLE[c]) n.set(c, (n.get(c) || 0) + 1); return Object.keys(CYCLE).filter((c) => n.has(c)).map((c) => [c, n.get(c)]).map(([c, k]) => el("span", { class: `mp-rate mp-${c}`, text: `${CYCLE[c]}${k > 1 ? ` ×${k}` : ""}` })); };
  const md = (d) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;
  function gone(text) { main.replaceChildren(el("p", { class: "mp-gone", text })); }
  // 日曜始まりのマス。作っていない週の行は消す
  function weeks(month, byDay) {
    const [y, m] = month.split("-").map(Number);
    const lead = new Date(y, m - 1, 1).getDay(), days = new Date(y, m, 0).getDate();
    const cells = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => ({ date: `${month}-${pad(i + 1)}`, day: i + 1 }))];
    const out = [];
    for (let i = 0; i < cells.length; i += 7) { const w = cells.slice(i, i + 7); while (w.length < 7) w.push(null); if (w.some((c) => c && byDay.has(c.date))) out.push(w); }
    return out;
  }
  function render(p) {
    document.title = `${p.title} | リピごち`;
    const byDay = new Map(p.days.map((d) => [d.date, d.items]));
    const plates = p.days.reduce((n, d) => n + d.items.length, 0);
    // 一覧：レシピごと（はじめて作った日の順）。同じレシピの日付は並べる
    const recipes = new Map();
    for (const d of p.days) for (const it of d.items) { const k = `${it.title}|${it.url}`; const r = recipes.get(k) || { ...it, days: [], anchor: `r${recipes.size + 1}` }; r.days.push(d.date); recipes.set(k, r); }
    const anchorOf = (it) => recipes.get(`${it.title}|${it.url}`)?.anchor || "";
    const cal = el("div", { class: "mp-cal", role: "list", "aria-label": "カレンダー" });
    ["日", "月", "火", "水", "木", "金", "土"].forEach((w) => cal.append(el("div", { class: "mp-dow", "aria-hidden": "true", text: w })));
    for (const w of weeks(p.month, byDay)) for (const c of w) {
      if (!c) { cal.append(el("div", { class: "mp-cell is-blank", "aria-hidden": "true" })); continue; }
      const items = byDay.get(c.date) || [];
      if (!items.length) { cal.append(el("div", { class: "mp-cell", role: "listitem" }, [el("span", { class: "mp-day", text: String(c.day) })])); continue; }
      const it = items[0], video = safeUrl(it.url);
      // 押したら元の動画へ（動画のないレシピは、下の一覧へ）
      const link = video ? { href: video, target: "_blank", rel: "noopener noreferrer" } : { href: `#${anchorOf(it)}` };
      cal.append(el("a", { class: "mp-cell has", role: "listitem", ...link, "aria-label": `${md(c.date)} ${items.map((x) => x.title).join("・")}${video ? "（動画を開く）" : ""}` }, [
        el("span", { class: "mp-day", text: String(c.day) }),
        art(it),
        el("span", { class: "mp-name", text: it.title }),
        items.length > 1 ? el("span", { class: "mp-more", text: `ほか${items.length - 1}品` }) : null,
      ]));
    }
    const list = el("ul", { class: "mp-list" }, [el("h2", { text: `作ったレシピ ${recipes.size}品` })]);
    for (const r of recipes.values()) {
      const url = safeUrl(r.url);
      const rates = ratingChips(r.ratings);
      const kids = [
        art(r),
        el("div", {}, [el("b", { text: r.title }), el("small", { text: `${r.days.map(md).join("・")}${r.author ? `／${r.author}` : ""}` }), rates.length ? el("div", { class: "mp-rates", "aria-label": "家族の評価" }, rates) : null]),
        url ? el("span", { class: "mp-video", "aria-hidden": "true", text: "▶ 動画" }) : null,
      ];
      // 行のどこを押しても元の動画へ
      list.append(el("li", { class: "mp-item-wrap", id: r.anchor }, [url ? el("a", { class: "mp-item is-link", href: url, target: "_blank", rel: "noopener noreferrer", "aria-label": `${r.title}の動画を開く` }, kids) : el("div", { class: "mp-item" }, kids)]));
    }
    main.replaceChildren(toolbar(p.title) || "", el("h1", { text: p.title }), el("p", { class: "mp-sub", text: `${plates}皿・${recipes.size}種類` }), cal, list);
  }
  // 上の帯：このページを送る・URL をコピー。ホーム画面のアプリの中で開いた時は「‹ アプリに戻る」（戻るボタンがなく詰むため。2026-12-10）
  // アプリの中に重ねて見ている時（in=app・iframe）は、アプリの側に帯があるので出さない
  function toolbar(title) {
    const params = new URLSearchParams(location.search);
    if (params.get("in") === "app" || window.top !== window) return null;
    const url = `${location.origin}${location.pathname}?id=${params.get("id")}`;
    const standalone = window.matchMedia?.("(display-mode: standalone)").matches || navigator.standalone === true;
    const note = el("span", { class: "mp-note", role: "status" });
    const say = (t) => { note.textContent = t; setTimeout(() => { note.textContent = ""; }, 4000); };
    const box = el("input", { class: "mp-url", type: "text", readonly: "", value: url, "aria-label": "このページの URL" });
    box.addEventListener("focus", () => box.select());
    const copy = async () => {
      try { await navigator.clipboard.writeText(url); say("📋 コピーしました"); return; } catch {}
      try { box.focus(); box.select(); box.setSelectionRange(0, url.length); if (document.execCommand("copy")) { say("📋 コピーしました"); return; } } catch {}
      box.hidden = false; box.focus(); box.select(); say("URL の欄を長押しして「コピー」を選んでください");
    };
    const share = el("button", { type: "button", class: "mp-btn mp-primary", text: "📤 このページを送る" });
    share.addEventListener("click", async () => { try { if (navigator.share) { await navigator.share({ title, url }); return; } } catch (e) { if (e?.name === "AbortError") return; } copy(); });
    const copyBtn = el("button", { type: "button", class: "mp-btn", text: "📋 URL をコピー" });
    copyBtn.addEventListener("click", copy);
    box.hidden = true;
    return el("nav", { class: "mp-bar", "aria-label": "このページ" }, [standalone ? el("a", { class: "mp-btn", href: "../", text: "‹ アプリに戻る" }) : null, share, copyBtn, box, note]);
  }
  const id = new URLSearchParams(location.search).get("id") || "";
  if (!/^[A-Za-z0-9]{16}$/.test(id) || !API) { gone("ページが見つかりません。"); return; }
  fetch(`${API}/api/month-page/${id}`).then((r) => (r.ok ? r.json() : Promise.reject(r.status))).then(render).catch((s) => gone(s === 404 ? "ページが見つかりません（公開をやめたのかもしれません）。" : "読み込めませんでした。時間をおいて開き直してください。"));
})();
