/* 📅 月の食卓の専用ページ（APP_MAP §82。2026-12-10 のユーザーの判断）
   ?id=<16文字> のページを API から読み、日曜始まりのカレンダー（作っていない週の行は出さない）と、レシピの一覧（動画のリンク）を出す。
   文字は textContent で入れる。絵は同じ場所の assets/ か data:image だけ。リンクは http(s) だけ。 */
(function () {
  const API = String(window.MATAGOCHI_API_BASE_URL || "").replace(/\/$/, "");
  const main = document.getElementById("page");
  const el = (tag, attrs = {}, kids = []) => { const n = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k === "text") n.textContent = v; else if (k === "class") n.className = v; else n.setAttribute(k, v); } for (const c of kids) if (c) n.append(c); return n; };
  const pad = (n) => String(n).padStart(2, "0");
  const imgSrc = (v) => { const s = String(v || ""); if (/^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(s)) return s; if (/^assets\/[\w./-]+\.(webp|png|jpe?g)$/.test(s) && !s.includes("..")) return `../${s}`; return "../assets/dishes/fallback-okazu.webp"; };
  const safeUrl = (v) => (/^https?:\/\/[^\s"'<>]+$/i.test(String(v || "")) ? String(v) : "");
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
      const it = items[0];
      cal.append(el("a", { class: "mp-cell has", role: "listitem", href: `#${anchorOf(it)}`, "aria-label": `${md(c.date)} ${items.map((x) => x.title).join("・")}` }, [
        el("span", { class: "mp-day", text: String(c.day) }),
        el("img", { src: imgSrc(it.img), alt: "", loading: "lazy" }),
        el("span", { class: "mp-name", text: it.title }),
        items.length > 1 ? el("span", { class: "mp-more", text: `ほか${items.length - 1}品` }) : null,
      ]));
    }
    const list = el("ul", { class: "mp-list" }, [el("h2", { text: `作ったレシピ ${recipes.size}品` })]);
    for (const r of recipes.values()) {
      const url = safeUrl(r.url);
      list.append(el("li", { class: "mp-item", id: r.anchor }, [
        el("img", { src: imgSrc(r.img), alt: "", loading: "lazy" }),
        el("div", {}, [el("b", { text: r.title }), el("small", { text: `${r.days.map(md).join("・")}${r.author ? `／${r.author}` : ""}` })]),
        url ? el("a", { class: "mp-video", href: url, target: "_blank", rel: "noopener noreferrer", text: "▶ 動画" }) : el("span", { class: "mp-novideo", text: "わが家のレシピ" }),
      ]));
    }
    main.replaceChildren(el("h1", { text: p.title }), el("p", { class: "mp-sub", text: `${plates}皿・${recipes.size}種類` }), cal, list);
  }
  const id = new URLSearchParams(location.search).get("id") || "";
  if (!/^[A-Za-z0-9]{16}$/.test(id) || !API) { gone("ページが見つかりません。"); return; }
  fetch(`${API}/api/month-page/${id}`).then((r) => (r.ok ? r.json() : Promise.reject(r.status))).then(render).catch((s) => gone(s === 404 ? "ページが見つかりません（公開をやめたのかもしれません）。" : "読み込めませんでした。時間をおいて開き直してください。"));
})();
