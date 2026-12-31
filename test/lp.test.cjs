const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const lpDir = path.join(__dirname, "..", "lp");
const html = fs.readFileSync(path.join(lpDir, "index.html"), "utf8");
const css = fs.readFileSync(path.join(lpDir, "styles.css"), "utf8");
const waitlistJs = fs.readFileSync(path.join(lpDir, "waitlist.js"), "utf8");

test("LP primary CTAs lead directly to the live beta app (../?start=quick)", () => {
  for (const cta of ["header", "hero", "steps", "final", "sticky"]) assert.match(html, new RegExp(`href="\\.\\./\\?start=quick&amp;lp=${cta}"[^>]*data-cta="${cta}"`));
});

test("LP のボタンの名前は、アプリとサーバーの一覧と同じ（ずれると数えられない）", () => {
  const read = (file) => fs.readFileSync(path.join(__dirname, "..", file), "utf8");
  const list = (file) => JSON.parse(read(file).match(/const LP_BUTTONS = (\[[^\]]*\])/)[1]);
  const used = [...html.matchAll(/&amp;lp=([\w-]+)"/g)].map((m) => m[1]);
  assert.deepEqual([...used].sort(), [...list("plus.js")].sort());
  assert.deepEqual(list("plus.js"), list("api/src/usage.js"));
  assert.doesNotMatch(html, /href="\.\.\/\?(?:start|skill)=(?![^"]*&amp;lp=)/, "every link into the app says which button it is");
});

test("LP showcases the latest beta differentiators and 3-month free feedback perk", () => {
  // Deep personalization (わが家のごはん方針)
  assert.match(html, /わが家のごはん方針/);
  assert.match(html, /聞き返し/);
  // Cooking mode (hands-free gesture + voice + looping + local privacy)
  assert.match(html, /料理モード/);
  assert.match(html, /くり返し再生|自動ループ/);
  assert.match(html, /手の形＆声でハンズフリー/);
  assert.match(html, /リピごちのサーバーに音声が送信・保存されることはありません/);
  // Smart shopping (cross-unit merge, pack conversion, use-up, 3-min side dishes)
  assert.match(html, /パック換算/);
  assert.match(html, /3分添え物/);
  // Beta user perk (3 months free invite code for feedback)
  assert.match(html, /3か月無料/);
  // Does not claim discontinued/out-of-scope features
  assert.doesNotMatch(html, /料理写真のイラスト化/);
});

test("all local images referenced in lp/index.html exist on disk and are non-empty", () => {
  const imgSrcs = [...html.matchAll(/<img[^>]+src="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(imgSrcs.length >= 15, `expected at least 15 images in LP, got ${imgSrcs.length}`);
  for (const raw of imgSrcs) {
    const clean = raw.split("?")[0];
    const resolved = path.resolve(lpDir, clean);
    assert.ok(fs.existsSync(resolved), `missing LP image: ${clean} (${resolved})`);
    const stat = fs.statSync(resolved);
    assert.ok(stat.size > 1000, `LP image too small or empty: ${clean} (${stat.size} bytes)`);
  }

  // Also check OGP image exists in lp/assets/
  const ogMatch = html.match(/property="og:image"\s+content="https:\/\/165cm\.github\.io\/matagochi\/lp\/([^"]+)"/);
  assert.ok(ogMatch, "og:image meta tag should be present");
  const ogPath = path.resolve(lpDir, ogMatch[1]);
  assert.ok(fs.existsSync(ogPath), `missing OGP image: ${ogMatch[1]}`);
  assert.ok(fs.statSync(ogPath).size > 10000, "OGP image should be non-empty");
});

test("LP styles and waitlist script define required selectors and interactive controls", () => {
  for (const cls of [".pill-beta", ".beta-perk-box", ".feature-spotlight", ".cookmode-section", ".sticky-cta", ".tap-card", ".step-tabs", ".tile-grid"]) {
    assert.ok(css.includes(cls), `styles.css should define ${cls}`);
  }
  assert.match(waitlistJs, /\[data-cta="hero"\]/);
  assert.match(waitlistJs, /activateStep/);
});

test("LP surface visible text is less than half of full LP text via progressive disclosure", () => {
  const stripTags = (s) => s.replace(/<[^>]+>/g, "").replace(/\s+/g, "");
  const mainMatch = html.match(/<main[\s\S]*?<\/main>/);
  assert.ok(mainMatch, "main element should exist");
  const mainHtml = mainMatch[0];

  const totalChars = stripTags(mainHtml).length;

  // Extract surface visible HTML: only active step panel (<article ... hidden> is removed)
  // and closed <details> only expose their direct <summary>
  function extractSurface(raw) {
    let out = "";
    let i = 0;
    const clean = raw.replace(/<article\b[^>]*\bhidden\b[^>]*>[\s\S]*?<\/article>/g, "")
                     .replace(/<figure\s+aria-hidden="true">[\s\S]*?<\/figure>/g, "");
    while (i < clean.length) {
      const detailsIdx = clean.indexOf("<details", i);
      if (detailsIdx === -1) {
        out += clean.slice(i);
        break;
      }
      out += clean.slice(i, detailsIdx);
      const tagEnd = clean.indexOf(">", detailsIdx);
      const tag = clean.slice(detailsIdx, tagEnd + 1);
      const isOpen = /\bopen\b/.test(tag);
      if (isOpen) {
        out += tag;
        i = tagEnd + 1;
      } else {
        const summaryStart = clean.indexOf("<summary", tagEnd);
        let summaryText = "";
        if (summaryStart !== -1 && summaryStart < clean.indexOf("</details>", tagEnd)) {
          const summaryTagEnd = clean.indexOf(">", summaryStart);
          const summaryEnd = clean.indexOf("</summary>", summaryTagEnd);
          summaryText = clean.slice(summaryTagEnd + 1, summaryEnd);
        }
        out += " " + summaryText + " ";
        let depth = 1;
        let pos = tagEnd + 1;
        while (depth > 0 && pos < clean.length) {
          const nextOpen = clean.indexOf("<details", pos);
          const nextClose = clean.indexOf("</details>", pos);
          if (nextClose === -1) break;
          if (nextOpen !== -1 && nextOpen < nextClose) {
            depth++;
            pos = clean.indexOf(">", nextOpen) + 1;
          } else {
            depth--;
            pos = nextClose + "</details>".length;
          }
        }
        i = pos;
      }
    }
    return out;
  }

  const surfaceChars = stripTags(extractSurface(mainHtml)).length;
  // Previously ~3,450 visible surface chars; now compressed to ~1,600 chars (over 50% reduction and < 25% of totalChars!)
  assert.ok(
    surfaceChars < 1650,
    `expected surface visible chars (${surfaceChars}) to be < 1650 (train-stop glance)`,
  );
  assert.ok(
    surfaceChars < totalChars * 0.35,
    `expected surface visible chars (${surfaceChars}) to be < 35% of total (${totalChars})`,
  );
});

test("LP order (2026-12-20): how to use → changes → taste → month → details folded → pricing → FAQ → origin story → final CTA", () => {
  const at = (needle) => { const i = html.indexOf(needle); assert.ok(i > 0, `missing ${needle}`); return i; };
  const order = ['class="hero"', 'id="how"', 'id="change"', 'id="grow"', 'id="month"', 'id="more"', 'id="pricing"', 'id="faq"', 'class="story"', 'class="final-cta"'].map(at);
  assert.deepEqual([...order].sort((a, b) => a - b), order, "sections are in the agreed order");
  assert.match(html, /最大3品/);
  assert.match(html, /今日は疲れた/);
  assert.match(html, /月の食卓/);
  assert.equal((html.match(/data-example="/g) || []).length, 3);
  // 無料の案内に期日を書かない（2026-12-25 のユーザーの判断。期日が過ぎると終わったサービスに見える）。
  const root = path.join(__dirname, "..");
  for (const f of ["lp/index.html", "index.html", "m/index.html", "plus.js"]) assert.doesNotMatch(fs.readFileSync(path.join(root, f), "utf8"), /2026年(12月31日|内|末)|ogp-202611/, f);
  assert.match(html, /ベータ版のあいだは、[\s\S]{0,40}ぜんぶ無料。[\s\S]{0,80}必ずお知らせします。/);
  assert.doesNotMatch(html, /元がとれ|厳格に除外|絶対に広げ/);
  // 使い方：絵 → タブ → 文字（タブは絵と文字の間）
  assert.ok(at('class="steps-figs"') < at('class="step-tabs"') && at('class="step-tabs"') < at('id="step-panel-1"'));
  // くわしい機能は、閉じたアコーディオンの中（開いたままにしない）
  const acc = html.match(/<details class="acc"[^>]*>/g) || [];
  assert.equal(acc.length, 6);
  assert.ok(acc.every((t) => !/\bopen\b/.test(t)), "feature details start closed");
  for (const id of ["cook-mode", "personalize", "features", "keep", "together", "quiz"]) assert.ok(at(`id="${id}"`) > at('id="more"') && at(`id="${id}"`) < at('id="pricing"'), `${id} lives inside the folded details`);
  for (const cls of [".moments", ".taste-demo", ".acc", ".week", ".steps-side"]) assert.ok(css.includes(cls), `styles.css should define ${cls}`);
});

test("LP hero includes 8s autoplay demo, responsive 45s PV modal, and verified local video/poster assets", () => {
  assert.match(html, /class="hero-demo-video"[^>]*data-src="assets\/pv-demo\.mp4"/);
  assert.match(html, /poster="assets\/pv-demo-poster\.webp"/);
  assert.match(html, /data-pv-open/);
  assert.match(html, /id="pv-modal"[^>]*hidden/);
  assert.match(html, /href="\.\.\/\?start=quick&amp;lp=pv"[^>]*data-cta="pv"/);
  assert.match(waitlistJs, /prefers-reduced-motion/);
  assert.match(waitlistJs, /saveData/);
  assert.match(waitlistJs, /ripigochi-lp-pv/);

  for (const rel of [
    "assets/pv-demo.mp4",
    "assets/pv-demo-poster.webp",
    "assets/pv-main-45s.mp4",
    "assets/pv-main-45s-poster.webp",
    "assets/pv-mobile-45s.mp4",
    "assets/pv-mobile-45s-poster.webp",
  ]) {
    const full = path.resolve(lpDir, rel);
    assert.ok(fs.existsSync(full), `missing LP PV asset: ${rel}`);
    assert.ok(fs.statSync(full).size > 10_000, `LP PV asset too small: ${rel}`);
  }
  // 8秒自動再生デモはファーストビュー軽量化のため 1MB 未満に収める
  assert.ok(fs.statSync(path.resolve(lpDir, "assets/pv-demo.mp4")).size < 1_000_000);
});

test("review fix (#306): demo play button remains clickable when autoplay is rejected without reduced-motion/saveData", async () => {
  const vm = require("node:vm");
  let playCalls = 0;
  let clickHandler = null;
  const attrs = {};
  const demoVideo = {
    dataset: { src: "assets/pv-demo.mp4" },
    autoplay: false,
    getAttribute: (k) => attrs[k] || null,
    setAttribute: (k, v) => { attrs[k] = String(v); },
    play: () => {
      playCalls += 1;
      if (playCalls === 1) return Promise.reject(new Error("NotAllowedError"));
      return Promise.resolve();
    },
    pause: () => {},
  };
  const demoPlayBtn = {
    hidden: true,
    addEventListener: (ev, fn) => { if (ev === "click") clickHandler = fn; },
  };
  const ctx = vm.createContext({
    console,
    navigator: { connection: { saveData: false } },
    localStorage: { getItem: () => null, setItem: () => {} },
    window: {
      location: { hash: "" },
      matchMedia: () => ({ matches: false }),
      addEventListener: () => {},
      dispatchEvent: () => {},
    },
    document: {
      body: { classList: { add: () => {}, remove: () => {} } },
      querySelector: (sel) => (sel === ".hero-demo-video" ? demoVideo : sel === "[data-demo-play]" ? demoPlayBtn : null),
      querySelectorAll: () => [],
      getElementById: () => null,
      addEventListener: () => {},
    },
  });
  vm.runInContext(waitlistJs, ctx);
  await new Promise((r) => setImmediate(r));
  assert.equal(playCalls, 1);
  assert.equal(demoPlayBtn.hidden, false, "fallback play button appears after autoplay rejection");
  assert.equal(typeof clickHandler, "function", "click listener must be registered even when autoplay was attempted");
  clickHandler();
  await new Promise((r) => setImmediate(r));
  assert.equal(playCalls, 2, "clicking fallback play button retries playback");
  assert.equal(demoPlayBtn.hidden, true);
});

test("review fix (#306): 45s PV modal traps Tab/Shift+Tab focus inside modal and sets background inert", () => {
  const vm = require("node:vm");
  let keydownHandler = null;
  let openClick = null;
  let focused = null;
  const makeFocusEl = (name) => ({ name, disabled: false, hidden: false, focus() { focused = this; }, addEventListener() {} });
  const closeBtn = makeFocusEl("close");
  const modalVideo = Object.assign(makeFocusEl("video"), {
    dataset: { srcDesktop: "assets/pv-main-45s.mp4", posterDesktop: "assets/pv-main-45s-poster.webp", srcMobile: "assets/pv-mobile-45s.mp4", posterMobile: "assets/pv-mobile-45s-poster.webp" },
    attrs: {},
    getAttribute(k) { return this.attrs[k] || null; },
    setAttribute(k, v) { this.attrs[k] = String(v); },
    load() {},
    play: () => Promise.resolve(),
    pause() {},
  });
  const ctaLink = makeFocusEl("cta");
  const triggerBtn = { focus() { focused = this; }, addEventListener(ev, fn) { if (ev === "click") openClick = fn; } };
  const bgMain = { tagName: "MAIN", inert: false };
  const bgFooter = { tagName: "FOOTER", inert: false };
  const modal = {
    hidden: true,
    classList: { toggle() {} },
    querySelector: (sel) => (sel === ".pv-modal-close" ? closeBtn : null),
    querySelectorAll: (sel) => (sel === "[data-pv-close]" ? [closeBtn] : [closeBtn, modalVideo, ctaLink]),
    contains: (el) => [closeBtn, modalVideo, ctaLink].includes(el),
  };
  const doc = {
    activeElement: triggerBtn,
    body: { children: [bgMain, modal, bgFooter], classList: { add() {}, remove() {} } },
    querySelector: () => null,
    querySelectorAll: (sel) => (sel === "[data-pv-open]" ? [triggerBtn] : []),
    getElementById: (id) => (id === "pv-modal" ? modal : id === "pv-modal-video" ? modalVideo : null),
    addEventListener: (ev, fn) => { if (ev === "keydown") keydownHandler = fn; },
  };
  const ctx = vm.createContext({
    console,
    navigator: {},
    localStorage: { getItem: () => null, setItem: () => {} },
    window: { location: { hash: "" }, matchMedia: () => ({ matches: false }), addEventListener() {}, dispatchEvent() {} },
    document: doc,
  });
  vm.runInContext(waitlistJs, ctx);
  openClick();
  assert.equal(modal.hidden, false);
  assert.equal(focused, closeBtn);
  assert.equal(bgMain.inert, true, "background main should be inert while modal is open");
  assert.equal(bgFooter.inert, true, "background footer should be inert while modal is open");

  // Shift+Tab from first focusable wraps to last (ctaLink)
  doc.activeElement = closeBtn;
  let prevented = false;
  keydownHandler({ key: "Tab", shiftKey: true, preventDefault() { prevented = true; } });
  assert.equal(prevented, true);
  assert.equal(focused, ctaLink, "Shift+Tab on first control should wrap to last");

  // Tab from last focusable wraps to first (closeBtn)
  doc.activeElement = ctaLink;
  prevented = false;
  keydownHandler({ key: "Tab", shiftKey: false, preventDefault() { prevented = true; } });
  assert.equal(prevented, true);
  assert.equal(focused, closeBtn, "Tab on last control should wrap to first");

  // Escape closes modal and restores inert & focus
  keydownHandler({ key: "Escape", preventDefault() {} });
  assert.equal(modal.hidden, true);
  assert.equal(bgMain.inert, false);
  assert.equal(bgFooter.inert, false);
  assert.equal(focused, triggerBtn);
});
