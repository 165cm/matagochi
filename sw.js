const CACHE_NAME = "ripigochi-v268";
const APP_VERSION = "20261222-servings-sync";
const CORE_ASSETS = [
  "./assets/dish-picks/shogayaki.webp",
  "./assets/dish-picks/karaage.webp",
  "./assets/dish-picks/hamburg.webp",
  "./assets/dish-picks/nikujaga.webp",
  "./assets/dish-picks/reishabu.webp",
  "./assets/dish-picks/hoikoro.webp",
  "./assets/dish-picks/mabo.webp",
  "./assets/dish-picks/omurice.webp",
  "./assets/dish-picks/salmonfoil.webp",
  "./assets/dish-picks/sabamiso.webp",
  "./assets/dish-picks/meuniere.webp",
  "./assets/dish-picks/happosai.webp",

  "./assets/dishes/photo-unavailable-pot.webp",
  "./",
  "./index.html",
  `./styles.css?v=${APP_VERSION}`,
  `./dinner-persona.js?v=${APP_VERSION}`,
  ...["LLL","LLR","LRL","LRR","RLL","RLR","RRL","RRR"].map(code => `./assets/persona/${code}.webp`),
  ...["RKQ","RKS","RAQ","RAS","CKQ","CKS","CAQ","CAS"].map(code => `./assets/types/${code}.webp`),
  `./taste.js?v=${APP_VERSION}`,
  `./taste-ui.js?v=${APP_VERSION}`,
  ...Array.from({length:8}, (_,i) => `./assets/taste/${i+1}.webp`),
  ...["teriyaki","tomato-pasta","porkkimchi","kinoko-udon","tofu-egg","tomato-cheese"].map(n => `./assets/dishes/${n}.webp`),
  ...["03", "04", "07", "08", "09", "10", "11", "12", "14", "15", "16", "17", "18", "19", "20", "21", "22", "23", "24", "25", "26", "27", "29", "30", "31", "32", "33", "34", "35", "36", "37", "38", "39", "40", "41", "42", "43", "44", "45", "46", "47", "48", "51", "52", "53", "54", "55", "59", "60", "61", "62", "65", "66", "67", "69", "70", "71", "75", "76", "77", "78", "83", "84", "85", "86", "87", "90", "91", "92", "93", "94", "95", "96", "56", "57", "58", "63", "64", "68", "72", "73", "74", "79", "80", "81", "82", "88", "89", "97", "98"].map(n => `./assets/dishes/starter-${n}.webp`),
  ...["rice","noodle","bread","okazu"].map(n => `./assets/dishes/fallback-${n}.webp`),
  ...["normal","wave","popup","open","wait","bowl","happy", "think", "rewrite", "rest", "note"].map(n => `./assets/yohaku/${n}.webp?v=${APP_VERSION}`),
  `./starter-recipes.js?v=${APP_VERSION}`,
  `./skills.js?v=${APP_VERSION}`,
  `./aisles.js?v=${APP_VERSION}`,
  `./lifestyle.js?v=${APP_VERSION}`,
  `./low-salt.js?v=${APP_VERSION}`,
  `./profile-talk.js?v=${APP_VERSION}`,
  `./talk-ui.js?v=${APP_VERSION}`,
  `./daily-ui.js?v=${APP_VERSION}`,
  `./playlist-import.js?v=${APP_VERSION}`,
  `./household.js?v=${APP_VERSION}`,
  `./skill-quiz.js?v=${APP_VERSION}`,
  `./cook-level.js?v=${APP_VERSION}`,
  `./weekly.js?v=${APP_VERSION}`,
  `./table-review.js?v=${APP_VERSION}`,
  `./cook-type.js?v=${APP_VERSION}`,
  `./plan-moves.js?v=${APP_VERSION}`,
  `./plus.js?v=${APP_VERSION}`,
  `./folders.js?v=${APP_VERSION}`,
  `./install.js?v=${APP_VERSION}`,
  `./push.js?v=${APP_VERSION}`,
  `./tickets.js?v=${APP_VERSION}`,
  `./cook-mode.js?v=${APP_VERSION}`,
  `./account.js?v=${APP_VERSION}`,
  `./discover.js?v=${APP_VERSION}`,
  `./app.js?v=${APP_VERSION}`,
  `./image-import.js?v=${APP_VERSION}`,
  "./manifest.webmanifest?v=20261025-voice",
  "./icons/favicon-32.png?v=20261025-voice",
  "./icons/icon-192.png?v=20261025-voice",
  "./icons/icon-512.png?v=20261025-voice",
  "./icons/icon-maskable-512.png?v=20261025-voice",
  "./icons/apple-touch-icon.png?v=20261025-voice"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.includes("/api/")) return;
  // 版の確かめ（app.js checkAppUpdate）は、いつもサーバーへ（覚えない）。
  if (url.pathname.endsWith("/version.json")) return;
  // 動画は部分取得（Range）で読むので、ブラウザにまかせてキャッシュしない。
  if (request.destination === "video" || request.headers.has("range")) return;

  // アプリ以外のページ（LP・規約など）は、ブラウザにまかせる（アプリのシェルとして覚えない）。
  const base = new URL("./", self.location).pathname;
  if (request.mode === "navigate" && url.pathname !== base && url.pathname !== `${base}index.html`) return;
  // 共有シート経由(?url=...)を含むページ遷移はネットワーク優先、オフライン時はキャッシュのシェルを返す
  if (request.mode === "navigate") {
    // ブラウザの保存（GitHub Pages は最大10分）を通さずに取る。古い入口の画面のまま、新しい版が届かないのを防ぐ（2026-10-04）。
    event.respondWith(
      fetch(request.url, { cache: "no-store", credentials: "same-origin" })
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put("./", copy));
          return response;
        })
        .catch(() => caches.match("./").then((cached) => cached || caches.match("./index.html")))
    );
    return;
  }

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(() => caches.match(request))
  );
});

// 通知：届いたら表示し、押したらアプリの該当の画面を開く。
self.addEventListener("push", (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch { data = { title: "リピごち", body: event.data?.text() || "" }; }
  event.waitUntil(self.registration.showNotification(data.title || "リピごち", {
    body: data.body || "",
    icon: "./icons/icon-192.png",
    badge: "./icons/favicon-32.png",
    tag: data.tag || "ripigochi",
    data: { url: data.url || "" }
  }));
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(`./${event.notification.data?.url || ""}`, self.registration.scope).href;
  event.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
    // 運営の知らせ（管理画面）は、開いているアプリの画面を置き換えず、別に開く（Claude review #217）。
    const open = /^admin\//.test(event.notification.data?.url || "") ? null : list.find((c) => c.url.startsWith(self.registration.scope));
    if (open) return open.navigate(target).then((c) => (c || open).focus()).catch(() => open.focus());
    return self.clients.openWindow(target);
  }));
});
