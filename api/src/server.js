import { timecodeIssues, qualitySummary } from "./timecodeQuality.js";
import express from "express";
import { createTimecodeBackfill } from "./timecodeBackfill.js";
import { completeStepTimes } from "./timecodeCompletion.js";
import { timingSafeEqual } from "node:crypto";
import { createRecipeCatalog, createRecipeStore } from "./recipeCatalog.js";
import { createTicketBook, DAILY_USES } from "./tickets.js";
import { createAuth } from "./auth.js";
import { createPlusTrials } from "./plusTrial.js";
import { createTrendBook, SEED_QUERIES, TREND_YEN_PER_AI, waveStatus } from "./trends.js";
import { createPopularBook } from "./popular.js";
import { createDishBook, cleanDishName } from "./dishes.js";
import { createCreatorDesk } from "./creators.js";
import { createCreatorAuth } from "./creatorAuth.js";
import { createTimecodeBook } from "./timecodes.js";
import { createImageImporter } from "./imageImport.js";
import { analyzeRecipeDescription, analyzeRecipeImages, analyzeRecipeVideo, analyzeStepTimes, matchStepsToChapters, matchStepsToTranscript, buildHybridRecipeSteps, writeCatchCopies, nameDishes, judgeDishPhoto, drawIllust, drawMenuBoard, checkMenuBoard, describeMenu, rewriteRecipeSteps, proposeLowSalt } from "./analyzer.js";
import { fetchYouTubeTranscript, parseTranscriptText } from "./transcript.js";
import { createSkillJudge } from "./skillPhoto.js";
import { createVariantSearch } from "./variants.js";
import { createSearchQuota } from "./searchQuota.js";
import { createChannelStats } from "./channelStats.js";
import { checkStepTimes, refineStepTimes, ISSUE_LABEL } from "./timecodeCheck.js";
import { usage, usageYen } from "./aiUsage.js";
import { rewriteGuide, guideLimit, listedGuide, stepsKey, GUIDE_ISSUE_LABEL } from "./rewrite.js";
import { operationAlerts } from "./operations.js";
import { createPushDesk } from "./push.js";
import { createWeeklyMenu } from "./weeklyMenu.js";
import { createFeedbackDesk } from "./feedback.js";
import { createUsageBook } from "./usage.js";
import { isOriginAllowed, parseAllowedOrigins } from "./cors.js";
import { ApiError, toErrorResponse } from "./errors.js";
import { buildCaption, importYouTubeRecipe, normalizeImportResult, requireAnalyzer } from "./importRecipe.js";
import { getSyncPhoto, getSyncRoom, putSyncPhoto, putSyncRoom } from "./sync.js";
import { gzipSync } from "node:zlib";
import { mapLimit } from "./mapLimit.js";
import { createPhotoStore, createSyncStore } from "./syncStore.js";
import { fetchTikTokOEmbed } from "./tiktok.js";
import { canonicalYouTubeUrl, extractYouTubePlaylistId, extractYouTubeVideoId, fetchYouTubePlaylist, fetchYouTubeSnippet, searchYouTubeRecipes, searchYouTubeChannels, fetchChannelUploads, fetchChannelIcons, fetchChannelStats, resolveYouTubeChannel, fetchYouTubeStatuses } from "./youtube.js";
import { createHousekeeping } from "./housekeeping.js";
import { createIllustDesk, ILLUST_YEN_PER_MONTH, ILLUST_YEN_PER_IMAGE } from "./illust.js";
import { createMonthPages } from "./monthPage.js";
import { createLowSaltDesk } from "./lowSalt.js";

// 管理画面の一覧で、保存場所から同時に読む数（1件ずつだと数百件で数十秒かかるため。2026-11-03）。
const ADMIN_READ_CONCURRENCY = 20;

export function createApp(env = process.env, deps = {}) {
  const app = express();
  const syncStore = "syncStore" in deps ? deps.syncStore : createSyncStore(env);
  const photoStore = "photoStore" in deps ? deps.photoStore : createPhotoStore(env);
  const recipeStore = deps.recipeStore ?? createRecipeStore(env);
  const auth = createAuth(recipeStore, env, { sendMail: deps.sendMail, fetch: deps.fetch || globalThis.fetch, now: deps.now || Date.now });
  const plusTrials = createPlusTrials(recipeStore, { now: deps.now || Date.now });
  const tickets = recipeStore ? createTicketBook(recipeStore, { now: deps.now || Date.now, limit: Number(env.DAILY_USES || DAILY_USES) }) : null;
  const catalog = createRecipeCatalog(recipeStore,
    deps.importRecipe || ((url, options = {}) => importYouTubeRecipe(url, {
      analyzeRecipeVideo: env.VIDEO_ANALYSIS_ENABLED === "false" ? undefined : (videoUrl, snippet, videoOptions) => analyzeRecipeVideo(videoUrl, snippet, env, videoOptions),
      analyzeRecipeDescription: requireAnalyzer((snippet) => analyzeRecipeDescription(snippet, env)),
      matchStepsToChapters: env.GOOGLE_CLOUD_PROJECT ? (steps, chapters) => matchStepsToChapters(steps, chapters, env) : undefined,
      fetchYouTubeTranscript: deps.fetchYouTubeTranscript || ((id) => fetchYouTubeTranscript(id)),
      buildHybridRecipeSteps: env.GOOGLE_CLOUD_PROJECT || env.GEMINI_API_KEY ? (args) => buildHybridRecipeSteps(args, env) : undefined
    // 管理の候補づくりは、動画を最後まで見る（videoMaxSeconds を渡す）。ふだんの読み取りは VIDEO_MAX_SECONDS まで。
    }, { ...options, videoMaxSeconds: Number(options.videoMaxSeconds) > 0 ? Number(options.videoMaxSeconds) : Number(env.VIDEO_MAX_SECONDS || 600) })), { model: env.GEMINI_MODEL || "gemini-2.5-flash",
      dailyLimit: Number(env.AI_DAILY_LIMIT || 100), monthlyLimit: Number(env.AI_MONTHLY_LIMIT || 1000),
      enabled: env.AI_IMPORT_ENABLED !== "false",
      tickets,
      candidateMaxSeconds: Number(env.TIMECODE_MAX_SECONDS || 1800), candidateVideoPerDay: Number(env.CANDIDATE_VIDEO_PER_DAY || 10),
      refreshSnippet: async (videoId) => { const snippet = await (deps.fetchYouTubeSnippet || fetchYouTubeSnippet)(videoId, env); return { caption: buildCaption(snippet), channelTitle: snippet.channelTitle }; },
      // 定期の後片付け：保存済みの動画が、いまも公開されているかをまとめて確かめる（50本で1回）。
      checkVideos: async (ids) => Object.fromEntries(Object.entries(await (deps.fetchYouTubeStatuses || fetchYouTubeStatuses)(ids, env)).map(([id, v]) => [id, v.status === "public" ? { status: "public", caption: buildCaption(v.snippet), channelTitle: v.snippet.channelTitle } : { status: v.status }])) });
  const timecodeBook = createTimecodeBook(recipeStore, { analyze: deps.analyzeStepTimes || ((url, steps, o) => analyzeStepTimes(url, steps, env, o)), reserveBudget: () => catalog.reserveAnalysisBudget(),
    matchChapters: deps.matchStepsToChapters || ((steps, chapters) => matchStepsToChapters(steps, chapters, env)),
    matchTranscript: deps.matchStepsToTranscript || ((steps, text) => matchStepsToTranscript(steps, text, env)),
    fetchTranscript: deps.fetchYouTubeTranscript || ((id) => fetchYouTubeTranscript(id)),
    // 手順の時刻は動画の最後まで見る（30分まで。5秒に1コマなので費用は抑えられる。2026-10-04）。レシピの読み取り（VIDEO_MAX_SECONDS）とは別。
    snippet: async (id) => (deps.fetchYouTubeSnippet || fetchYouTubeSnippet)(id, env), maxSeconds: Number(env.TIMECODE_MAX_SECONDS || 1800), now: deps.now || Date.now,
    currentRecipe: async (id) => { const r = await catalog.peek(canonicalYouTubeUrl(id)); return r ? { revision: r.catalog?.revision || "", steps: r.steps || [], stepTimes: r.stepTimes || [] } : null; } });
  const creatorAuth = createCreatorAuth(recipeStore, { clientId: env.GOOGLE_CLIENT_ID || "", fetch: deps.fetch || globalThis.fetch, now: deps.now || Date.now });
  // 掲載停止・再開が変わったら、新着・みんなの定番の表示キャッシュをすぐ捨てる（停止した料理を10分残さない）。
  const creatorDesk = createCreatorDesk(recipeStore, { resolveChannel: deps.resolveChannel || ((x) => resolveYouTubeChannel(x, env)), now: deps.now || Date.now, onChange: () => { trendBook?.clearCache?.(); popularBook?.clearCache?.(); } });
  const dishBook = createDishBook(recipeStore, { now: deps.now || Date.now });
  // YouTube の検索（search.list）は、プロジェクト全体で1日の回数を数えてから呼ぶ（太平洋時間で切り替わる。review fix #131）。
  const searchQuota = createSearchQuota(recipeStore, { now: deps.now || Date.now });
  // 管理の画面の投稿者の一覧に出す YouTube のチャンネル情報（30日まで・7日で取り直す）。
  const channelStats = createChannelStats(recipeStore, { fetchStats: deps.channelStats || (env.YOUTUBE_API_KEY ? (ids) => fetchChannelStats(ids, env) : async () => ({})), now: deps.now || Date.now });
  const rawSearch = deps.searchRecipes || ((q, o) => searchYouTubeRecipes(q, o, env));
  const guardedSearch = searchQuota.wrap(rawSearch, "trend");
  const trendBook = createTrendBook(recipeStore, { dishBook, nameDishes: deps.nameDishes || ((items) => nameDishes(items, env)), catalog, optedOut: () => creatorDesk.optedOut(), search: guardedSearch,
    searchChannels: searchQuota.wrap(deps.searchChannels || ((q) => searchYouTubeChannels(q, env)), "channel"), channelUploads: deps.channelUploads || ((id, o) => fetchChannelUploads(id, o, env)), channelIcons: deps.channelIcons || ((ids) => fetchChannelIcons(ids, env)), writeCatches: deps.writeCatches || (env.GOOGLE_CLOUD_PROJECT ? (items) => writeCatchCopies(items, env) : undefined), videoDetails: deps.videoDetails || (env.YOUTUBE_API_KEY ? (ids) => fetchYouTubeStatuses(ids, env) : null), reserveBudget: () => catalog.reserveAnalysisBudget(), now: deps.now || Date.now, dailyLimit: Number(env.AI_DAILY_LIMIT || 100), monthlyLimit: Number(env.AI_MONTHLY_LIMIT || 1000),
    ...(Number(env.TREND_PER_DAY) > 0 ? { perDay: Number(env.TREND_PER_DAY) } : {}), ...(Number(env.TREND_WEEK_MAX) > 0 ? { weekMax: Number(env.TREND_WEEK_MAX) } : {}),
    ...(Number(env.TREND_AI_PER_DAY) > 0 ? { aiPerDay: Number(env.TREND_AI_PER_DAY) } : {}), ...(Number(env.TREND_AI_PER_WEEK) > 0 ? { aiPerWeek: Number(env.TREND_AI_PER_WEEK) } : {}),
    // 月の費用の上限（円）と、AI を1回呼ぶ費用の目安（円）。β版の間は月1,000円（docs/PERSONALIZE_PLAN.md §2）。
    ...(Number(env.TREND_YEN_PER_MONTH) >= 0 && env.TREND_YEN_PER_MONTH !== undefined && env.TREND_YEN_PER_MONTH !== "" ? { yenPerMonth: Number(env.TREND_YEN_PER_MONTH) } : {}), ...(Number(env.TREND_YEN_PER_AI) > 0 ? { yenPerAi: Number(env.TREND_YEN_PER_AI) } : {}) });
  const housekeeping = createHousekeeping(recipeStore, { catalog, now: deps.now || Date.now });
  const popularBook = createPopularBook(recipeStore, { catalog, now: deps.now || Date.now, optedOut: () => creatorDesk.optedOut(), isTrend: (videoId) => trendBook.has(videoId), dishBook });
  // わたしの食卓レビューの色鉛筆イラスト（APP_MAP §82）。月の円の上限は取り込みの AI とは別（ILLUST_YEN_PER_MONTH・既定1,500円）。
  const monthPages = createMonthPages(recipeStore, { now: deps.now || Date.now });
  const lowSaltDesk = createLowSaltDesk(recipeStore, { propose: deps.proposeLowSalt || (env.GOOGLE_CLOUD_PROJECT ? (r) => proposeLowSalt(r, env) : null), tickets, reserveBudget: () => catalog.reserveAnalysisBudget() });
  const illustDesk = createIllustDesk(recipeStore, { draw: deps.drawIllust || ((image, prompt) => drawIllust(image, prompt, env)), now: deps.now || Date.now,
    yenPerMonth: Number(env.ILLUST_YEN_PER_MONTH) >= 0 && env.ILLUST_YEN_PER_MONTH !== undefined && env.ILLUST_YEN_PER_MONTH !== "" ? Number(env.ILLUST_YEN_PER_MONTH) : ILLUST_YEN_PER_MONTH,
    yenPerImage: Number(env.ILLUST_YEN_PER_IMAGE) > 0 ? Number(env.ILLUST_YEN_PER_IMAGE) : ILLUST_YEN_PER_IMAGE });
  const skillJudge = createSkillJudge(recipeStore, { judge: deps.judgeDishPhoto || ((image) => judgeDishPhoto(image, env)), reserveBudget: () => catalog.reserveAnalysisBudget(), now: deps.now || Date.now });
  const variantSearch = createVariantSearch(recipeStore, { search: searchQuota.wrap(rawSearch, "variant"), optedOut: () => creatorDesk.optedOut(), now: deps.now || Date.now });
  const readOperations = async (cost) => operationAlerts(cost || await trendBook.cost(),
    (await recipeStore.get("trends/refill"))?.envelope, (deps.now || Date.now)());
  const pushDesk = createPushDesk(recipeStore, { readOperations, send: deps.sendPush, subject: env.PUSH_SUBJECT || "https://165cm.github.io/matagochi/", now: deps.now || Date.now });
  const feedbackDesk = createFeedbackDesk(recipeStore, { now: deps.now || Date.now });
  const usageBook = createUsageBook(recipeStore, { now: deps.now || Date.now });
  const weeklyMenu = createWeeklyMenu(recipeStore, { drawBoard: deps.drawMenuBoard || ((images, spec) => drawMenuBoard(images, spec, env)), check: deps.checkMenuBoard !== undefined ? deps.checkMenuBoard : ((image) => checkMenuBoard(image, env)), describe: deps.describeMenu || ((dishes) => describeMenu(dishes, env)), tickets, reserveBudget: () => catalog.reserveAnalysisBudget(), now: deps.now || Date.now });
  const importImages = createImageImporter({ store: recipeStore, analyze: deps.analyzeImages || ((images) => analyzeRecipeImages(images, env)), reserveBudget: () => catalog.reserveAnalysisBudget() });
  // Bounded per-instance abuse guard; the catalog additionally enforces shared AI budgets.
  app.use(createCorsMiddleware(env));
  const requestWindows = new Map();
  const playlistRequests = new Map();
  app.use((req, res, next) => {
    if (!req.path.startsWith("/api/")) return next();
    const now = Date.now();
    for (const [ip, entry] of requestWindows) if (entry.resetAt <= now) requestWindows.delete(ip);
    const ip = req.ip;
    const entry = requestWindows.get(ip) || { count: 0, resetAt: now + 60_000 };
    if (req.path === "/api/import/youtube/playlist") entry.playlists = (entry.playlists || 0) + 1;
    if ((req.path === "/api/import/youtube/playlist" && (entry.playlists || 0) > 6) || (!requestWindows.has(ip) && requestWindows.size >= 10_000) || ++entry.count > 60) {
      res.setHeader("Retry-After", "60");
      return res.status(429).json({ error: { code: "rate_limit", message: "アクセスが集中しています。1分後にお試しください。" } });
    }
    requestWindows.set(ip, entry);
    next();
  });
  const defaultJson = express.json({ limit: "64kb" });
  // 同期データは料理写真(data URL)を含むため、同期ルートだけ上限を広げる
  const syncJson = express.json({ limit: "24mb" });
  const imageJson = express.json({ limit: "7mb" });
  const menuJson = express.json({ limit: "10mb" });
  const candidateJson = express.json({ limit: "512kb" });
  app.use((req, res, next) => {
    // 管理の候補づくりは、貼り付けた字幕（30分の動画で数十KB）を受け取るので広げる。
    const parser = /^\/api\/admin\/recipes\/[\w-]{11}\/candidate$/.test(req.path) ? candidateJson : req.path === "/api/weekly/menu" ? menuJson : ["/api/import/images", "/api/skill/photo", "/api/illust", "/api/month-page"].includes(req.path) ? imageJson : req.path.startsWith("/api/sync/") ? syncJson : defaultJson;
    parser(req, res, next);
  });

  app.get("/health", (req, res) => {
    res.json({ ok: true, capabilities: { playlistImport: true, videoAnalysis: env.VIDEO_ANALYSIS_ENABLED !== "false" },
      models: { text: env.GEMINI_MODEL || "gemini-2.5-flash", video: env.GEMINI_VIDEO_MODEL || env.GEMINI_MODEL || "gemini-2.5-flash", menu: env.GEMINI_MENU_MODEL || "gemini-3.1-flash-image" } });
  });

  // 家庭の識別子（同期ルームIDか端末ID）と、開発用コード。動画読み取りなどの1日の上限に使う。
  const devCode = String(env.DEV_UNLOCK_CODE || "886");
  const idOf = (value) => { const h = String(value || ""); return /^[\w-]{8,80}$/.test(h) ? h : ""; };
  const householdOf = (req) => idOf(req.get("x-household"));
  const unlimitedOf = (req) => !!devCode && String(req.get("x-dev-code") || "") === devCode;
  // 新しい財布（10枚）を作れるのは、1つの接続元から1日10個まで。
  const walletCreations = new Map();
  const walletFor = async (req) => {
    const household = householdOf(req), unlimited = unlimitedOf(req);
    if (!tickets || !household) return null;
    const day = new Date().toISOString().slice(0, 10);
    const made = walletCreations.get(req.ip);
    const count = made?.day === day ? made.count : 0;
    const view = await tickets.get(household, { prev: idOf(req.get("x-household-prev")), unlimited, create: count < 10 });
    if (view.created) { if (walletCreations.size > 10_000) walletCreations.clear(); walletCreations.set(req.ip, { day, count: count + 1 }); }
    return view;
  };
  const ticketsView = async (req) => walletFor(req).catch(() => null);
  // ログイン
  const send = (res, work) => work.then((body) => res.json(body)).catch((error) => { const { status, body } = toErrorResponse(error); res.status(status).json(body); });
  const signedIn = async (req) => {
    const uid = await auth.verifySession(String(req.get("authorization") || "").replace(/^Bearer /, ""));
    if (!uid) throw new ApiError(401, "signed_out", "ログインし直してください。");
    return uid;
  };
  app.get("/api/auth/config", (req, res) => res.json(auth.config()));
  app.post("/api/auth/google", (req, res) => { res.setHeader("Cache-Control", "no-store"); send(res, auth.google(req.body?.credential)); });
  app.post("/api/auth/email/start", (req, res) => send(res, auth.emailStart(req.body?.email)));
  app.post("/api/auth/email/verify", (req, res) => { res.setHeader("Cache-Control", "no-store"); send(res, auth.emailVerify(req.body?.email, req.body?.code)); });
  app.get("/api/auth/me", (req, res) => { res.setHeader("Cache-Control", "no-store"); send(res, signedIn(req).then((uid) => auth.me(uid))); });
  app.put("/api/auth/me", (req, res) => send(res, signedIn(req).then((uid) => auth.link(uid, req.body))));
  app.post("/api/auth/devices", (req, res) => { res.setHeader("Cache-Control", "no-store"); send(res, signedIn(req).then(uid => auth.devices(uid, req.body))); });
  app.post("/api/auth/sync", (req, res) => { res.setHeader("Cache-Control", "no-store"); send(res, signedIn(req).then(uid => auth.ensureSync(uid, req.body))); });
  app.post("/api/auth/transfer", (req, res) => { res.setHeader("Cache-Control", "no-store"); send(res, signedIn(req).then((uid) => auth.transferStart(uid))); });
  app.post("/api/auth/transfer/redeem", (req, res) => { res.setHeader("Cache-Control", "no-store"); send(res, auth.transferRedeem(req.body?.code)); });
  // リピごちプラスの無料お試し（本人ごとに1回・サーバーで管理。APP_MAP §75）
  app.get("/api/plus/status", (req, res) => { res.setHeader("Cache-Control", "no-store"); send(res, signedIn(req).then((uid) => plusTrials.status(uid))); });
  app.post("/api/plus/trial/start", (req, res) => { res.setHeader("Cache-Control", "no-store"); send(res, signedIn(req).then((uid) => plusTrials.start(uid, req.body || {}))); });
  app.post("/api/plus/trial/extend", (req, res) => { res.setHeader("Cache-Control", "no-store"); send(res, signedIn(req).then((uid) => plusTrials.extend(uid))); });
  // 新着レシピ：集める（GitHubの定期実行が毎日ノックする。1日・1週の上限を超えては動かない）と、見せる（読み出すだけ）。みんなの定番も読み出すだけ。
  // ブラウザが持つのは1分まで（掲載停止をすぐ反映するため。サーバーの側は10分持つが、停止・再開で捨てる）。
  app.get("/api/trends", (req, res) => { res.setHeader("Cache-Control", "public, max-age=60"); send(res, trendBook.list()); });
  // 新着集めのあとに、1日1回の後片付け（YouTube API の情報を決めた期間を超えて持たない。§41）。
  app.post("/api/trends/refresh", (req, res) => { res.setHeader("Cache-Control", "no-store"); send(res, trendBook.step().then(async (result) => ({ ...result, housekeeping: await housekeeping.run().catch((error) => ({ error: error?.code || "failed" })) }))); });
  // 親料理ごとの自動の補充（2026-10-03）：毎日の新着集め（refresh）とは別の要求にする（1回の要求の時間を短く保つ。review fix #135）。
  // 定期実行（.github/workflows/trends.yml）が refresh の後に done になるまで呼ぶ。1日の枠（料理15品・AI 25回）・月の上限の中。
  app.post("/api/trends/refill", (req, res) => { res.setHeader("Cache-Control", "no-store"); send(res, trendBook.refill()); });
  // 写真 → 色鉛筆のイラスト。お試しは登録した家庭（1日の上限の家庭）だけ・合計3枚（家庭の作り直しで増やせないように）。
  app.get("/api/illust", (req, res) => { res.setHeader("Cache-Control", "no-store"); send(res, illustDesk.status(householdOf(req), { unlimited: unlimitedOf(req) })); });
  app.post("/api/illust", (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    const household = householdOf(req), unlimited = unlimitedOf(req);
    send(res, (async () => {
      if (!unlimited) {
        if (!tickets) throw new ApiError(503, "catalog_not_configured", "保存先が未設定です。");
        if (!household) throw new ApiError(400, "household_required", "家庭の識別子がありません。");
        await tickets.get(household, { create: false });
      }
      return illustDesk.draw(req.body || {}, household, { unlimited });
    })());
  });
  // 📅 月の食卓の専用ページ（APP_MAP §82）。作る・消すのは登録した家庭だけ。見るのはだれでも（URL を知っている人）
  app.post("/api/month-page", (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    const household = householdOf(req);
    send(res, (async () => {
      if (!tickets) throw new ApiError(503, "catalog_not_configured", "保存先が未設定です。");
      if (!household) throw new ApiError(400, "household_required", "家庭の識別子がありません。");
      await tickets.get(household, { create: false });
      return monthPages.publish(req.body || {}, household);
    })());
  });
  app.get("/api/month-page/:id", (req, res) => { res.setHeader("Cache-Control", "public, max-age=60"); res.setHeader("X-Robots-Tag", "noindex"); send(res, monthPages.read(req.params.id)); });
  app.post("/api/month-page/stop", (req, res) => { res.setHeader("Cache-Control", "no-store"); send(res, monthPages.remove(req.body?.month, householdOf(req))); });
  // 🧂 減塩版の案（APP_MAP §83）。同じ動画の答えは使い回す（回数を数えない）。AI を呼ぶ時だけ家庭の1日の上限の1回。
  app.post("/api/low-salt", async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    const unlimited = unlimitedOf(req);
    try {
      const out = await lowSaltDesk.convert(req.body || {}, householdOf(req), { unlimited });
      res.json({ ...out, tickets: out.cached ? null : await ticketsView(req) });
    } catch (error) {
      const { status, body } = toErrorResponse(error);
      res.status(status).json(error.code === "daily_limit" ? { ...body, tickets: await ticketsView(req) } : body);
    }
  });
  app.post("/api/skill/photo", (req, res) => { res.setHeader("Cache-Control", "no-store"); send(res, skillJudge.judge(req.body || {}, householdOf(req))); });
  // 通知：鍵・登録（この先のお知らせも一緒に）・解除・テスト・定期実行（GitHub Actions が15分ごとに呼ぶ）
  app.get("/api/push/key", (req, res) => { res.setHeader("Cache-Control", "public, max-age=3600"); send(res, pushDesk.publicKey()); });
  app.post("/api/push/subscribe", (req, res) => { res.setHeader("Cache-Control", "no-store"); send(res, pushDesk.subscribe(req.body || {}, householdOf(req))); });
  app.post("/api/push/unsubscribe", (req, res) => send(res, pushDesk.unsubscribe(req.body || {})));
  app.post("/api/push/test", (req, res) => send(res, pushDesk.test(req.body || {})));
  app.post("/api/push/tick", (req, res) => { res.setHeader("Cache-Control", "no-store"); send(res, pushDesk.tick()); });
  app.post("/api/search/variants", (req, res) => { res.setHeader("Cache-Control", "no-store"); send(res, variantSearch.find(req.body || {}, householdOf(req))); });
  app.post("/api/weekly/menu", async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    // 献立表の生成は止めている（WEEKLY_MENU=on のときだけ動く）。
    if (env.WEEKLY_MENU !== "on") return res.status(404).json({ error: { code: "feature_off", message: "この機能はお休み中です。" } });
    const unlimited = unlimitedOf(req);
    try {
      const { wallet, ...menu } = await weeklyMenu.make(req.body || {}, householdOf(req), { unlimited });
      res.json({ ...menu, tickets: wallet ? tickets.view(wallet, unlimited) : await ticketsView(req) });
    } catch (error) {
      const { status, body } = toErrorResponse(error);
      res.status(status).json({ ...body, ...(error.wallet ? { tickets: tickets.view(error.wallet, unlimited) } : {}) });
    }
  });
  app.post("/api/import/youtube/timecodes", (req, res) => send(res, timecodeBook.find(req.body || {}, householdOf(req))));
  app.put("/api/import/youtube/timecodes", (req, res) => send(res, timecodeBook.fix(req.body || {}, householdOf(req))));
  app.post("/api/creators/request", (req, res) => { res.setHeader("Cache-Control", "no-store"); send(res, creatorDesk.request(req.body || {})); });
  // 修正依頼（だれでも）。持ち主としてログインしていれば「ご本人」の印がつき、自分の動画はその場で一覧から外せる。
  app.post("/api/creators/corrections", (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    const owned = req.get("authorization") ? creatorAuth.channelsOf(req.get("authorization")) : Promise.resolve([]);
    send(res, owned.then((ch) => creatorDesk.correction(req.body || {}, ch)));
  });
  // 投稿者ご本人（YouTubeでログイン）：本人確認 → 自分のチャンネルだけ、停止・再開・参加申請・参加をやめる。APP_MAP §40。
  const ownedBy = (req) => creatorAuth.channelsOf(req.get("authorization"));
  app.post("/api/creators/verify", (req, res) => { res.setHeader("Cache-Control", "no-store"); send(res, creatorAuth.verify(req.body?.accessToken)); });
  app.get("/api/creators/me", (req, res) => { res.setHeader("Cache-Control", "no-store"); send(res, ownedBy(req).then((owned) => creatorDesk.mine(owned))); });
  const ownerAction = { stop: (id, owned, body) => creatorDesk.ownerStop(id, owned, body), resume: (id, owned) => creatorDesk.ownerResume(id, owned), apply: (id, owned, body) => creatorDesk.apply(id, owned, body), withdraw: (id, owned) => creatorDesk.withdraw(id, owned), show: (id, owned, body) => creatorDesk.ownerShow(id, owned, body) };
  app.post("/api/creators/me/:channelId/:action", (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    const act = Object.prototype.hasOwnProperty.call(ownerAction, req.params.action) ? ownerAction[req.params.action] : null;
    if (!act) return res.status(404).json({ error: { code: "not_found", message: "見つかりません。" } });
    send(res, ownedBy(req).then((owned) => act(req.params.channelId, owned, req.body || {})));
  });
  app.get("/api/popular", (req, res) => { res.setHeader("Cache-Control", "public, max-age=60"); send(res, popularBook.top(String(req.query?.segment || "any-0"))); });
  app.post("/api/popular/event", (req, res) => send(res, popularBook.record(req.body || {}, req.ip)));
  app.get("/api/tickets", async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    try {
      const view = await walletFor(req);
      if (!view) throw new ApiError(400, "household_required", "家庭の識別子がありません。");
      res.json({ tickets: view });
    } catch (error) { const { status, body } = toErrorResponse(error); res.status(status).json(body); }
  });
  app.post("/api/tickets/claim", async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    try {
      const household = householdOf(req);
      if (!tickets || !household) throw new ApiError(400, "household_required", "家庭の識別子がありません。");
      const { granted, wallet } = await tickets.claim(household, req.body?.claims);
      res.json({ granted, tickets: tickets.view(wallet, unlimitedOf(req)) });
    } catch (error) { const { status, body } = toErrorResponse(error); res.status(status).json(body); }
  });
  app.get("/api/import/youtube/status", async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    try { res.json({ videoRead: await catalog.videoRead(req.query?.url) }); }
    catch (error) { const { status, body } = toErrorResponse(error); res.status(status).json(body); }
  });
  app.post("/api/import/youtube", async (req, res) => {
    const household = householdOf(req), unlimited = unlimitedOf(req);
    const quota = () => ticketsView(req);
    try {
      const result = await catalog.import(req.body?.url, { forceVideo: req.body?.mode === "video", household, unlimited });
      res.json({ ...result, tickets: await quota() });
    } catch (error) {
      // AI分析が失敗・上限・停止中でも、動画のタイトルと説明文は返す。材料はアプリ側で説明文から読み取る。
      // 1日の上限に達した時は、そのことを知らせる（保存済みの結果には触れていない）。
      if (!["invalid_url", "unsupported_url", "daily_limit"].includes(error.code)) {
        console.error(JSON.stringify({ event: "youtube_import_failed", code: error.code || "unknown", message: String(error.message || "").slice(0, 200) }));
        try {
          const videoId = extractYouTubeVideoId(req.body?.url);
          const snippet = await (deps.fetchYouTubeSnippet || fetchYouTubeSnippet)(videoId, env);
          return res.json({ ...normalizeImportResult({ title: snippet.title, caption: buildCaption(snippet), source: /youtube\.com\/shorts\//i.test(req.body?.url || "") ? "YouTube Shorts" : "YouTube", videoId, videoUrl: canonicalYouTubeUrl(videoId, req.body?.url || ""), channelTitle: snippet.channelTitle, channelId: snippet.channelId, embeddable: snippet.embeddable }), analysis: { ok: false, code: error.code || "unknown" }, videoSkipped: req.body?.mode !== "video", tickets: await quota() });
        } catch (fallbackError) {
          console.error(JSON.stringify({ event: "youtube_snippet_failed", code: fallbackError.code || "unknown", message: String(fallbackError.message || "").slice(0, 200) }));
        }
      }
      const { status, body } = toErrorResponse(error);
      res.status(status).json(error.code === "daily_limit" ? { ...body, tickets: await quota() } : body);
    }
  });

  // AI解析は行わず、再生リスト内の動画情報だけを返す（解析は1品ずつ既存の取り込みで行う）
  app.post("/api/import/youtube/playlist", async (req, res) => {
    try {
      const playlistId = extractYouTubePlaylistId(req.body?.url);
      res.setHeader("Cache-Control", "no-store");
      const now = Date.now();
      for (const [id, entry] of playlistRequests) if (entry.expires <= now) playlistRequests.delete(id);
      let entry = playlistRequests.get(playlistId);
      if (!entry) {
        if (playlistRequests.size >= 100) throw new ApiError(429,"playlist_busy","再生リストの読み込みが混み合っています。少し待ってお試しください。");
        entry = {expires:now+300_000};
        entry.promise = Promise.resolve().then(()=> (deps.fetchPlaylist || ((id)=>fetchYouTubePlaylist(id,env)))(playlistId));
        playlistRequests.set(playlistId,entry);
        entry.promise.catch(()=>{ if (playlistRequests.get(playlistId) === entry) playlistRequests.delete(playlistId); });
      }
      res.json(await entry.promise);
    } catch (error) {
      const { status, body } = toErrorResponse(error);
      res.status(status).json(body);
    }
  });

  app.post("/api/import/images", async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    try { res.json(await importImages(req.body)); }
    catch (error) { const { status, body } = toErrorResponse(error); res.status(status).json(body); }
  });

  // 端末に保存したレシピ（新着・みんなの定番の写し・取り込み）の最新の版をまとめて返す（読み出すだけ。AI は使わない。2026-10-31）。
  // アプリは版（revision）が変わっていれば、手順・時刻・材料を入れ替える（使う人が直していない時）。
  app.post("/api/recipes/latest", (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    const ids = [...new Set((Array.isArray(req.body?.videoIds) ? req.body.videoIds : []).map(String).filter((x) => /^[\w-]{11}$/.test(x)))].slice(0, 50);
    send(res, (async () => {
      const items = {};
      // 10件ずつまとめて読む（50件を1件ずつ読むと遅く、アプリの待ち時間を超えることがある。Claude review #212）。
      const read = [];
      for (let i = 0; i < ids.length; i += 10) read.push(...await Promise.all(ids.slice(i, i + 10).map((videoId) => catalog.peek(canonicalYouTubeUrl(videoId)).catch(() => null).then((r) => [videoId, r]))));
      for (const [videoId, r] of read) {
        if (!r?.catalog?.revision || !(r.steps || []).length) continue;
        // changedAt：運営が最後に作り方を変えた日時（候補の採用・手順の手直し・時刻の保存・読み直し）。目印のない端末のレシピに、ボタンを出すかの判断に使う。
        const changedAt = [r.adoptedFrom?.at, r.stepsEditedAt, r.ingredientsEditedAt, r.timesEditedAt, r.timesCompletedAt, r.rereadAt, r.catalog?.analyzedAt].map((x) => Date.parse(x || "") || 0).reduce((a, b) => Math.max(a, b), 0);
        items[videoId] = { revision: r.catalog.revision, ...(changedAt ? { changedAt: new Date(changedAt).toISOString() } : {}), title: r.title || "", sourceServings: r.sourceServings ?? null, ingredients: r.ingredients || [], steps: r.steps, stepTimes: r.stepTimes || [], planning: r.planning || null,
          ...(r.stepTimesFrom ? { stepTimesFrom: r.stepTimesFrom } : {}), ...(listedGuide(r) ? { guide: listedGuide(r), guideOf: r.guide.of } : {}) };
      }
      return { items };
    })());
  });
  app.get("/api/recipes/:id", async (req, res) => {
    // 共有の URL（?recipe=動画ID）で誰でも開けるので、掲載停止・動画単位で外したものは出さない（APP_MAP §87）。
    try {
      const [recipe, excluded] = await Promise.all([catalog.get(req.params.id), creatorDesk.optedOut()]);
      if (excluded.has(req.params.id.slice("youtube-".length)) || (recipe.channelId && excluded.has(recipe.channelId))) throw new ApiError(404, "recipe_not_found", "分析済みレシピがありません。");
      res.json(recipe);
    }
    catch (error) { const { status, body } = toErrorResponse(error); res.status(status).json(body); }
  });

  app.post("/api/recipes/corrections", async (req, res) => {
    try {
      res.status(201).json(await catalog.propose(req.body));
    } catch (error) {
      const { status, body } = toErrorResponse(error);
      res.status(status).json(body);
    }
  });

  // 運営がレシピ（手順・時刻・料理名・書き直し）を変えた時：このサーバーの一覧の作り置きを捨て、共通の保存先に「変えた時刻」を残す
  // （ほかのサーバーも、次の一覧の読み出しで作り直す。新着・みんなの定番に、すぐ届くように。2026-10-31）。
  function catalogChanged() {
    trendBook.clearCache(); popularBook.clearCache();
    catalog.markChanged?.().catch?.(() => {});
  }
  const isAdmin = (req) => {
    const expected = Buffer.from(env.RECIPE_ADMIN_TOKEN || "");
    const supplied = Buffer.from(String(req.headers.authorization || "").replace(/^Bearer /, ""));
    return expected.length > 0 && expected.length === supplied.length && timingSafeEqual(expected, supplied);
  };
  // ご意見・お問い合わせ（β版の「お気持ち」から。招待コードは正式版で）
  // 「⚡️ 異議あり」の受付。受け付けたら運営の端末に知らせる（最大4秒待つ。知らせに失敗しても受付は成功。APP_MAP §52-12）。
  // 待つのは、Cloud Run が答えを返した後の処理を止めることがあるため（送れなかった分は定期実行で送り直す）。
  app.post("/api/recipes/objections", (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    send(res, feedbackDesk.objection(req.body || {}, householdOf(req)).then(async (saved) => {
      const b = req.body || {};
      const what = { servings: "人数", ingredients: "材料・分量", steps: "作り方", times: "時刻", other: "その他" }[b.category] || "";
      const title = String(b.title || "").slice(0, 40);
      const note = pushDesk.notifyAdmins({ title: `⚡️ 異議あり：${what}`, body: [title, String(b.comment || "").slice(0, 60)].filter(Boolean).join("／") }).catch(() => null);
      await Promise.race([note, new Promise((r) => { const t = setTimeout(r, 4000); t.unref?.(); })]);
      return saved;
    }));
  });
  // 運営の端末を「異議あり」の知らせ先にする（管理の合言葉がいる）・外す・数・試しに送る。
  app.post("/api/admin/push/subscribe", (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    if (!isAdmin(req)) return res.status(403).json({ error: { code: "forbidden", message: "管理者認証が必要です。" } });
    send(res, pushDesk.adminSubscribe(req.body || {}));
  });
  app.post("/api/admin/push/unsubscribe", (req, res) => { res.setHeader("Cache-Control", "no-store"); send(res, pushDesk.adminUnsubscribe(req.body || {})); });
  app.get("/api/admin/push", (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    if (!isAdmin(req)) return res.status(403).json({ error: { code: "forbidden", message: "管理者認証が必要です。" } });
    send(res, pushDesk.adminDevices());
  });
  app.post("/api/admin/push/test", (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    if (!isAdmin(req)) return res.status(403).json({ error: { code: "forbidden", message: "管理者認証が必要です。" } });
    send(res, pushDesk.adminTest(req.body || {}));
  });
  app.post("/api/feedback", (req, res) => { res.setHeader("Cache-Control", "no-store"); send(res, feedbackDesk.send(req.body || {}, householdOf(req))); });
  app.post("/api/usage", (req, res) => { res.setHeader("Cache-Control", "no-store"); send(res, usageBook.record(req.body || {})); });
  app.get("/api/admin/usage", (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    if (!isAdmin(req)) return res.status(403).json({ error: { code: "forbidden", message: "管理者認証が必要です。" } });
    send(res, usageBook.report(String(req.query?.from || ""), String(req.query?.to || "")));
  });
  // 品ぞろえの管理（PR 4b）：動画ごとの採用率・残しているか・投稿者の同意、月ごとの新着集めの AI の回数と目安の費用、
  // 同意をお願いしたい投稿者（献立によく入るのに「みんなが見る一覧」の同意がない）。読み出すだけ（AI・YouTube API を呼ばない）。
  // 管理：親の料理名（APP_MAP §48）。いまの新着の題名から、親ごとの子の数・もう少しで格上げの候補。外す・戻す・別名にまとめる・手で親にする。
  app.get("/api/admin/dishes", (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    if (!isAdmin(req)) return res.status(403).json({ error: { code: "forbidden", message: "管理者認証が必要です。" } });
    send(res, trendBook.list({ promote: false, share: true }).then((d) => dishBook.overview(d.items || [])));
  });
  app.post("/api/admin/dishes", (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    if (!isAdmin(req)) return res.status(403).json({ error: { code: "forbidden", message: "管理者認証が必要です。" } });
    const b = req.body || {};
    send(res, dishBook.edit({ op: String(b.op || ""), key: String(b.key || ""), name: String(b.name || ""), from: String(b.from || ""), to: String(b.to || "") }).then((doc) => {
      if (!doc) throw new ApiError(503, "dishes_not_saved", "保存できませんでした。少し待ってから、もう一度どうぞ。");
      trendBook.clearCache?.();
      return { ok: true };
    }));
  });
  app.get("/api/admin/catalog", (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    if (!isAdmin(req)) return res.status(403).json({ error: { code: "forbidden", message: "管理者認証が必要です。" } });
    send(res, (async () => {
      // 速さ（2026-11-03）：読み出しは20件ずつ同時に・投稿者の同意は申請のファイルを1回だけ読む（中身・順番は前と同じ）。
      const top = (await popularBook.stats()).slice(0, 300);
      const peeked = await mapLimit(top, ADMIN_READ_CONCURRENCY, (s) => catalog.peek(`https://www.youtube.com/watch?v=${s.videoId}`).catch(() => null));
      const consents = await creatorDesk.consentsForMany(peeked.filter((r) => r?.channelId).map((r) => r.channelId));
      const items = top.map((s, i) => {
        const r = peeked[i];
        const consent = r?.channelId ? !!consents[r.channelId]?.publicCatalog : false;
        return { ...s, title: r?.title || "", channelId: r?.channelId || "", channelTitle: r?.channelTitle || "", available: !!r, publicConsent: consent };
      });
      const ask = {};
      for (const i of items) if (i.available && !i.publicConsent && i.channelId && (i.kept || i.planned >= 3)) {
        const a = (ask[i.channelId] ||= { channelId: i.channelId, channelTitle: i.channelTitle, videos: 0, planned: 0 });
        a.videos += 1; a.planned += i.planned;
      }
      const cost = await trendBook.cost();
      return { cost, alerts: await readOperations(cost).catch(() => null), items, askConsent: Object.values(ask).sort((a, b) => b.planned - a.planned) };
    })());
  });
  // 新着の手動の一括収集（初期投資）：1段階＝ yen 円まで（月の上限の中）。押すたびに、終わっていない段階の続きから。
  app.post("/api/admin/trends/seed", (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    if (!isAdmin(req)) return res.status(403).json({ error: { code: "forbidden", message: "管理者認証が必要です。" } });
    // axis：検索語を使い切った後に広げる方向（both＝話題と定番を交互／trend＝話題／classic＝定番）。
    send(res, trendBook.seed({ yen: Number(req.body?.yen) || 100, axis: String(req.body?.axis || "both") }).then(async (r) => (r?.busy ? r : { ...r, youtubeSearch: await searchQuota.status() })));
  });
  app.get("/api/admin/trends/seed", (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    if (!isAdmin(req)) return res.status(403).json({ error: { code: "forbidden", message: "管理者認証が必要です。" } });
    // 互いに関係ない読み出しは、順に待たずに同時に始める（速さ。2026-11-03。返す中身は前と同じ）。
    send(res, (async () => {
      const [d, youtubeSearch, portfolio, parentStock, channelBoard, digReady, unit] = await Promise.all([
        trendBook.seedStatus(),
        searchQuota.status(),
        trendBook.portfolio().catch(() => null),
        trendBook.parentStock({ share: true }).catch(() => null),
        trendBook.channelBoard().then(async (b) => { const info = await channelStats.get(b.rows.map((r) => r.id)).catch(() => ({})); return { ...b, rows: b.rows.map((r) => ({ ...r, ...(info[r.id] ? { youtube: info[r.id] } : {}) })) }; }).catch(() => null),
        trendBook.digReady().catch(() => 0),
        trendBook.unitYen().then((u) => ({ yenPerAi: u.yenPerAi, calibrated: u.calibrated }), () => ({ yenPerAi: Number(env.TREND_YEN_PER_AI) > 0 ? Number(env.TREND_YEN_PER_AI) : TREND_YEN_PER_AI })),
      ]);
      return { stages: d.stages || [], queriesLeft: Math.max(0, SEED_QUERIES.length - (d.q || 0)), candidatesLeft: (d.candidates || []).length, laterLeft: (d.later || []).length, youtubeSearch, portfolio, parentStock, channelBoard,
        // 検索語の一覧と進み具合（済み／いまの候補を読んでいる／これから）。段階の上限の回数を出すための目安の単価。
        queries: SEED_QUERIES.map(([q, label], i) => ({ q, label, status: i < (d.q || 0) - ((d.candidates || []).some((c) => !c.wave) ? 1 : 0) ? "done" : i < (d.q || 0) ? "current" : "todo" })),
        waves: { ...waveStatus(d, (deps.now || Date.now)()), digReady },
        ...unit };
    })());
  });
  // 管理：レシピの一覧（新着＋献立の候補に出た・残した料理）を、親の料理名・採用率つきで（APP_MAP §48-2）。読み出すだけ（AI・YouTube API は呼ばない）。
  app.get("/api/admin/recipes", (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    if (!isAdmin(req)) return res.status(403).json({ error: { code: "forbidden", message: "管理者認証が必要です。" } });
    send(res, (async () => {
      // 新着の一覧・掲載停止・採用の集計は、互いに待たずに同時に読む（速さ。2026-11-03）。
      const [listed, excluded, stats] = await Promise.all([trendBook.list({ promote: false, share: true }), creatorDesk.optedOut().catch(() => new Set()), popularBook.stats()]);
      const byId = new Map();
      // src：手順の時刻を数えるための元（手順・時刻・出どころ・版）。返す前に tc（数えた結果）に置きかえる。
      const srcOf = (r) => ({ steps: r.steps || [], stepTimes: r.stepTimes || [], stepTimesFrom: r.stepTimesFrom || "", analyzedFrom: r.analyzedFrom || "", catalog: { revision: r.revision || r.catalog?.revision || "" } });
      for (const t of listed.items || []) byId.set(t.videoId, { videoId: t.videoId, title: t.title || "", dishName: t.dishName || "", channelTitle: t.channelTitle || "", channelId: t.channelId || "", minutes: t.planning?.minutes || null, trend: true, newUntil: t.expiresAt || "", src: srcOf(t) });
      // 集計は全件を新着に結びつける。新着でない料理を読み出す（peek）のは、多い順に500件まで。
      // 掲載停止（動画・投稿者）は、新着と同じく一覧に出さない。
      // 速さ（2026-11-03）：読み出す料理（多い順に500件まで）を先に決めて、20件ずつ同時に読む（中身・順番は前と同じ）。
      const toPeek = stats.filter((s) => !byId.has(s.videoId) && !excluded.has(s.videoId)).slice(0, 500).map((s) => s.videoId);
      const peeked = new Map((await mapLimit(toPeek, ADMIN_READ_CONCURRENCY, (id) => catalog.peek(`https://www.youtube.com/watch?v=${id}`).catch(() => null))).map((r, i) => [toPeek[i], r]));
      for (const s of stats) {
        let x = byId.get(s.videoId);
        if (!x) {
          if (!peeked.has(s.videoId)) continue;
          const r = peeked.get(s.videoId);
          if (!r || (r.channelId && excluded.has(r.channelId))) continue;
          x = { videoId: s.videoId, title: r.title || "", dishName: r.dishName || "", channelTitle: r.channelTitle || "", channelId: r.channelId || "", minutes: r.planning?.minutes || null, trend: false, newUntil: "", src: srcOf(r) };
          byId.set(s.videoId, x);
        }
        Object.assign(x, { shown: s.shown, planned: s.planned, cooked: s.cooked, rate: s.rate, kept: s.kept });
      }
      // 最後に、結びつけたすべての料理を掲載停止で確かめる（新着の一覧が停止前のキャッシュでも、停止した料理を出さない）。
      const recipes = [...byId.values()].filter((x) => !excluded.has(x.videoId) && !(x.channelId && excluded.has(x.channelId)));
      // 手順の時刻（2026-11-03）：作る画面と同じ選び方（timesOf）で、手順の数・時刻のある手順の数・出どころ。0円（保存済みを読むだけ）。
      // 親の料理名の振り分け（classify）とは関係ないので、同時に進める。
      // 時刻は手順の位置ごと（空の手順も位置を持つ）。保存済みの時刻（timecodes/*）は手順30個までなので、それより多い時はレシピの時刻の長さまで数える。
      const [dishes] = await Promise.all([dishBook.classify(recipes).catch(() => ({})), mapLimit(recipes, ADMIN_READ_CONCURRENCY, async (x) => {
        const src = x.src; delete x.src;
        const full = await catalog.peek(canonicalYouTubeUrl(x.videoId));
        x.timecodeReview = reviewStatus(full, (await timesOf(canonicalYouTubeUrl(x.videoId), full || src)).times);
        x.tc = await tcOf(canonicalYouTubeUrl(x.videoId), src);
      })]);
      for (const x of recipes) x.dish = dishes[x.videoId] || null;
      return { recipes };
    })());
  });
  // 管理：集めた料理に、あとから AI の料理名を付ける（APP_MAP §48-3）。GET は数えるだけ・POST は20品ずつ最大3回（月の上限に数える）。
  app.get("/api/admin/backfill/dish-names", (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    if (!isAdmin(req)) return res.status(403).json({ error: { code: "forbidden", message: "管理者認証が必要です。" } });
    send(res, trendBook.backfillDishNames({ dryRun: true }));
  });
  app.post("/api/admin/backfill/dish-names", (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    if (!isAdmin(req)) return res.status(403).json({ error: { code: "forbidden", message: "管理者認証が必要です。" } });
    send(res, trendBook.backfillDishNames());
  });
  // 管理：料理名を手で直す（空にすると題名で決める）。あとから AI で付ける時も上書きしない。
  app.put("/api/admin/recipes/:videoId/dish-name", (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    if (!isAdmin(req)) return res.status(403).json({ error: { code: "forbidden", message: "管理者認証が必要です。" } });
    const videoId = String(req.params.videoId || "");
    if (!/^[\w-]{11}$/.test(videoId)) return res.status(400).json({ error: { code: "invalid_video", message: "動画IDが正しくありません。" } });
    const raw = req.body?.dishName;
    // 文字列だけを受けつける（空にするのは明示的な "" の時だけ。{}・null・数値・欠落は断る）。
    if (typeof raw !== "string" || (raw !== "" && !cleanDishName(raw))) return res.status(400).json({ error: { code: "invalid_dish_name", message: "料理名は改行なしの20字までの文字で送ってください（空にする時は \"\"）。" } });
    send(res, catalog.setDishName(canonicalYouTubeUrl(videoId), raw, { from: "admin" }).then((r) => { catalogChanged(); return r; }));
  });
  // 管理：読み取り済みのレシピを見る（材料・手順・手順の時刻）と、手順の時刻を直す。読み出すだけで AI は呼ばない。
  app.get("/api/admin/recipes/:videoId", (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    if (!isAdmin(req)) return res.status(403).json({ error: { code: "forbidden", message: "管理者認証が必要です。" } });
    const videoId = String(req.params.videoId || "");
    if (!/^[\w-]{11}$/.test(videoId)) return res.status(400).json({ error: { code: "invalid_video", message: "動画IDが正しくありません。" } });
    send(res, catalog.peek(canonicalYouTubeUrl(videoId)).then(async (r) => {
      if (!r) throw new ApiError(404, "recipe_not_found", "読み取り済みのレシピが見つかりません。");
      // 親の料理名（APP_MAP §48）も添える。
      const dish = (await dishBook.classify([{ videoId, title: r.title || "", dishName: r.dishName || "" }]).catch(() => ({})))[videoId] || null;
      // 手順の時刻：作る画面と同じ時刻（レシピの時刻 → なければ保存済みの時刻）と、0円の点検の結果。
      const url = canonicalYouTubeUrl(videoId);
      const { times, source, seenSeconds } = await timesOf(url, r);
      const durationSeconds = (await durationsOf([videoId]))[videoId] ?? null;
      const check = checkStepTimes(r.steps || [], times, { durationSeconds, source, seenSeconds });
      return { videoId, timecodeReview: reviewStatus(r, times), revision: r.catalog?.revision || "", stepTimesPending: r.stepTimesPending || [], title: r.title || "", dish, dishName: r.dishName || "", dishNameFrom: r.dishNameFrom || "", channelTitle: r.channelTitle || "", videoUrl: r.videoUrl || url, embeddable: r.embeddable !== false, sourceServings: r.sourceServings ?? null, ingredientsFrom: r.ingredientsFrom || "", ingredients: r.ingredients || [], steps: r.steps || [], stepTimes: times, stepTimesFrom: r.stepTimesFrom || "", stepTimesSource: source, durationSeconds, check: { ...check, labels: ISSUE_LABEL }, planning: r.planning || null,
        // 書き直した手順（APP_MAP §49）と、その時間の上限。
        guide: listedGuide(r), guideLimit: guideLimit(r.planning?.minutes), guideLabels: GUIDE_ISSUE_LABEL };
    }));
  });
  // 管理：手順の時刻の0円の点検（新着の全部。AI・検索は使わない。動画の長さは videos.list・50本で1単位）。
  // 時刻は、レシピに付いた時刻（読み取り・運営が直した）→ なければ作る画面と同じ保存済みの時刻（timecodes/*）。
  const videoLength = deps.videoDetails || (env.YOUTUBE_API_KEY ? (ids) => fetchYouTubeStatuses(ids, env) : null);
  async function durationsOf(ids) {
    const out = {};
    if (!videoLength) return out;
    for (let i = 0; i < ids.length; i += 50) {
      const got = await videoLength(ids.slice(i, i + 50)).catch(() => ({}));
      for (const [id, v] of Object.entries(got || {})) if (Number.isFinite(v?.durationSeconds)) out[id] = v.durationSeconds;
    }
    return out;
  }
  // レシピに付いた時刻の出どころ：運営が直した → fix／字幕から読んだ → transcript／説明欄の章 → chapters／動画から読んだ（最初の10分だけも）→ video／それ以外 → recipe（review fix #136）。
  // 説明欄から読んだレシピの時刻は、説明欄の章からしか付かない（importRecipe.js）。出どころを残す前（#136 より前）に読んだものも章とみなす。
  const ownSource = (r) => (r.stepTimesFrom === "completion" ? "completion" : r.stepTimesFrom === "admin" ? "fix" : r.stepTimesFrom === "transcript" ? "transcript" : r.stepTimesFrom === "chapters" ? "chapters" : ["video", "video-clip"].includes(r.analyzedFrom) ? "video" : r.analyzedFrom === "description" ? "chapters" : "recipe");
  // 作る画面と同じ順で選ぶ（review fix #136 r2）：① 保存済みの直した時刻・消した時刻・YouTube字幕・説明欄の章（timecodes/* の fix・cleared・transcript・chapters）
  // → ② レシピに付いた時刻 → ③ 保存済みの AI（動画）の時刻。利用者が直した時刻を、レシピの古い時刻より先にする。
  // 管理の保存が書いた時刻（recipeRevision つき）は、そのレシピの版のものだけ使う（古い版の時刻を出さない）。
  const stillCurrent = (url, revision) => async () => String((await catalog.peek(url).catch(() => null))?.catalog?.revision || "") === String(revision);
  async function timesOf(url, r) {
    let st = await timecodeBook.stored({ url, steps: r.steps || [] }).catch(() => null);
    if (st?.recipeRevision && st.recipeRevision !== (r.catalog?.revision || "")) st = null;
    if (r.stepTimesFrom === "completion" && !st?.cleared && !st?.pendingCheck && st?.source !== "fix") return { times: r.stepTimes || [], source: "completion" };
    if (st && (st.cleared || ["fix", "transcript", "chapters", "completion"].includes(st.source))) return { times: st.stepTimes || [], source: st.source };
    if ((r.stepTimes || []).some((t) => Number.isFinite(t))) return { times: r.stepTimes, source: ownSource(r) };
    return { times: st?.stepTimes || [], source: st?.source || "", ...(st?.seenSeconds ? { seenSeconds: st.seenSeconds } : {}) };
  }
  const timecodeBackfill = createTimecodeBackfill(recipeStore, {
    list: async () => (await trendBook.list({ promote: false })).items || [],
    load: async (row) => {
      const url = canonicalYouTubeUrl(row.videoId), r = await catalog.peek(url);
      if (!r || r.unavailable) return null;
      const shared = await timecodeBook.stored({ url, steps: r.steps });
      const selected = await timesOf(url,r);
      return { url, videoId: row.videoId, steps: r.steps || [], stepTimes: (r.steps || []).map((_,i) => Number.isFinite(selected.times?.[i]) ? selected.times[i] : null), source: selected.source,
        stepTimeSources: r.stepTimeSources, revision: r.catalog?.revision || "", sharedGeneration: shared?.generation || 0,
        protected: r.stepTimesFrom === "admin" || (r.stepTimesPending || []).some(Number.isFinite) || shared?.source === "fix" || shared?.cleared || shared?.pendingCheck };
    },
    reserveGlobal: () => catalog.reserveAnalysisBudget(),
    measure: async (fn) => {
      const collector = {};
      const result = await usage.run(collector,fn);
      return { result, yen: !collector.calls || collector.unmetered ? null : usageYen(collector,env) };
    },
    complete: async (r,paid) => {
      const info = await (deps.fetchYouTubeSnippet || fetchYouTubeSnippet)(r.videoId,env);
      return completeStepTimes({ ...r, durationSeconds: info.durationSeconds, description: info.description }, {
        paid, fetchTranscript: deps.fetchYouTubeTranscript || fetchYouTubeTranscript,
        matchTranscript: deps.matchStepsToTranscript || ((steps,text) => matchStepsToTranscript(steps,text,env)),
        matchChapters: deps.matchStepsToChapters || ((steps,chapters) => matchStepsToChapters(steps,chapters,env)),
        analyze: deps.analyzeStepTimes || ((url,steps,o) => analyzeStepTimes(url,steps,env,{ ...o, fps: 0.2, completion: true }))
      });
    },
    save: async (r,result) => {
      const shared = await timecodeBook.stored({ url: r.url, steps: r.steps });
      if ((shared?.generation || 0) !== r.sharedGeneration) throw new ApiError(409,"timecode_conflict","時刻が変更されました。");
      const saved = await catalog.setStepTimes(r.url,result.stepTimes,{ from: "completion", baseRevision: r.revision, sources: result.sources, durationSeconds: result.durationSeconds });
      const sharing = await timecodeBook.saveCompletion({ url: r.url, steps: r.steps, stepTimes: saved.stepTimes, sources: result.sources, recipeRevision: saved.revision, generation: r.sharedGeneration, guard: stillCurrent(r.url,saved.revision) });
      catalogChanged(); tcCoverage = null;
      if (sharing.superseded) throw new ApiError(409,"timecode_conflict","補完中に時刻が変更されました。");
    }
  }, { enabled: env.TIMECODE_BACKFILL_ENABLED === "true" && (env.GEMINI_MODEL || "gemini-2.5-flash") === "gemini-2.5-flash" && (env.GEMINI_VIDEO_MODEL || env.GEMINI_MODEL || "gemini-2.5-flash") === "gemini-2.5-flash", pilot: env.TIMECODE_BACKFILL_PILOT !== "false", monthlyYen: Number(env.TIMECODE_BACKFILL_MONTHLY_YEN ?? 500), totalYen: Number(env.TIMECODE_BACKFILL_TOTAL_YEN ?? 500), dailyRecipes: Number(env.TIMECODE_BACKFILL_DAILY_RECIPES ?? 10), now: deps.now || Date.now });
  app.get("/api/admin/timecodes/backfill", (req,res) => {
    res.setHeader("Cache-Control","no-store");
    if (!isAdmin(req)) return res.status(403).json({ error: { code: "forbidden" } });
    send(res,(async () => {
      const report = await timecodeBackfill.report();
      try {
        const listed = (await trendBook.list({ promote:false })).items || [];
        const ids = [...new Set([...listed.filter(r=>r.stepTimesFrom === "completion").map(r=>r.videoId), ...(report.attempts || []).filter(Boolean).map(r=>r.videoId)])];
        const rows = await mapLimit(ids, ADMIN_READ_CONCURRENCY, async videoId => {
          const url = canonicalYouTubeUrl(videoId), r = await catalog.peek(url);
          if (!r) return {videoId,issues:[{code:"missing_recipe"}],reviewed:false,durationKnown:false};
          const {times,source} = await timesOf(url,r);
          return {videoId,title:r.title,source,issues:timecodeIssues(r.steps,times,r.durationSeconds), reviewed:reviewStatus(r,times).status === "reviewed",durationKnown:r.durationSeconds > 0};
        });
        report.quality = { ...qualitySummary(rows), at:new Date().toISOString(), scope:"新着の補完済み動画と取得できた試行記録の動画", partial:!!report.next };
      } catch { report.quality = { error:"unavailable" }; }
      return report;
    })());
  });
  app.post("/api/admin/timecodes/backfill", (req,res) => {
    res.setHeader("Cache-Control","no-store");
    if (!isAdmin(req)) return res.status(403).json({ error: { code: "forbidden" } });
    send(res,timecodeBackfill.run());
  });
  // 1品の手順の時刻の数（n＝手順の数・k＝時刻のある手順の数・source＝出どころ）。管理のレシピ一覧と、毎朝の健康診断（下の /api/trends/timecodes）で同じ数え方。
  // 時刻は手順の位置ごと（空の手順も位置を持つ）。保存済みの時刻（timecodes/*）は手順30個までなので、それより多い時はレシピの時刻の長さまで数える。
  function reviewStatus(r, times) {
    const review = r?.timecodeReview;
    if (!review) return { status: "unreviewed" };
    const valid = JSON.stringify(review.steps) === JSON.stringify(r.steps) && JSON.stringify(review.stepTimes) === JSON.stringify(times) && review.source === (r.stepTimesFrom || "") && !(r.stepTimesPending || []).some(Number.isFinite);
    return { status: valid ? "reviewed" : "changed", at: review.at };
  }
  async function tcOf(url, src) {
    let times = [], source = "";
    try { ({ times, source } = await timesOf(url, src)); } catch {}
    const steps = (src.steps || []).slice(0, Math.max(30, (times || []).length));
    const real = steps.map((t) => !!String(t || "").trim());
    return { n: real.filter(Boolean).length, k: real.filter((ok, i) => ok && Number.isFinite((times || [])[i])).length, source: source || "" };
  }
  // 手順の時刻のカバー率（新着・毎朝の健康診断が読む。2026-11-04 のユーザーの判断）。数だけを返す（レシピの中身・動画IDは返さない）。
  // 理想の12品の探し方の点検（0円・数と自分たちの検索語だけ。題名・動画IDは返さない。毎朝の健康診断が読む。2026-11-24）。
  app.get("/api/trends/ideal-log", (req, res) => {
    res.setHeader("Cache-Control", "public, max-age=300");
    send(res, trendBook.idealLog());
  });
  // 0円（保存済みを読むだけ）。読み出しが多いので、数え直すのは1時間に1回まで。
  let tcCoverage = null;
  app.get("/api/trends/timecodes", (req, res) => {
    res.setHeader("Cache-Control", "public, max-age=300");
    send(res, (async () => {
      if (tcCoverage && Date.now() - tcCoverage.at < 3_600_000) return tcCoverage.body;
      const items = (await trendBook.list({ promote: false })).items || [];
      const count = { full: 0, part: 0, none: 0, nosteps: 0 }, sources = {};
      let steps = 0, timed = 0;
      await mapLimit(items, ADMIN_READ_CONCURRENCY, async (x) => {
        const url = canonicalYouTubeUrl(x.videoId);
        // 一覧の料理には出どころ（stepTimesFrom など）がないので、保存済みの読み取り結果を読む（AI は呼ばない）。
        const full = (await catalog.peek(url).catch(() => null)) || x;
        const tc = await tcOf(url, full);
        count[!tc.n ? "nosteps" : tc.k >= tc.n ? "full" : tc.k ? "part" : "none"] += 1;
        steps += tc.n; timed += tc.k;
        if (tc.k) sources[tc.source || "ほか"] = (sources[tc.source || "ほか"] || 0) + 1;
      });
      const body = { at: new Date().toISOString(), recipes: items.length, ...count, steps, timed, sources };
      tcCoverage = { at: Date.now(), body };
      return body;
    })());
  });
  app.get("/api/admin/timecodes/check", (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    if (!isAdmin(req)) return res.status(403).json({ error: { code: "forbidden", message: "管理者認証が必要です。" } });
    send(res, (async () => {
      const items = ((await trendBook.list({ promote: false })).items || []).filter((x) => (x.steps || []).length);
      const lengths = await durationsOf(items.map((x) => x.videoId));
      const rows = [], count = { ok: 0, warn: 0, none: 0 };
      for (const x of items) {
        const url = canonicalYouTubeUrl(x.videoId);
        // 一覧の料理には出どころ（analyzedFrom・stepTimesFrom）がないので、保存済みの読み取り結果を読む（AI は呼ばない）。
        const full = (await catalog.peek(url).catch(() => null)) || x;
        const { times, source, seenSeconds } = await timesOf(url, { ...x, stepTimes: full.stepTimes ?? x.stepTimes, stepTimesFrom: full.stepTimesFrom, analyzedFrom: full.analyzedFrom });
        const c = checkStepTimes(x.steps, times, { durationSeconds: lengths[x.videoId] ?? null, source, seenSeconds });
        count[c.status] += 1;
        if (c.coarse) count.coarse = (count.coarse || 0) + 1;
        if (c.status === "warn") rows.push({ videoId: x.videoId, title: x.title || "", channelTitle: x.channelTitle || "", steps: c.steps, found: c.found, source, issues: c.issues });
      }
      rows.sort((a, b) => b.issues.length - a.issues.length);
      return { checked: items.length, coarse: 0, ...count, labels: ISSUE_LABEL, rows };
    })());
  });
  // 管理：すでに保存済みの過去動画のタイムコードを0円で一括補正（順番の逆転・同じ章時刻の分割・動画長超過・密集・空白を按分補間。人が直した fix は触らない）。
  const repairTimecodesOne = async (videoId, durationSeconds = null) => {
    let partial = false;
    try {
      const url = canonicalYouTubeUrl(videoId);
      const full = await catalog.peek(url);
      if (!full || (full.steps || []).filter(Boolean).length < 2) return { videoId, changed: false, skipped: true };
      const { times, source, seenSeconds } = await timesOf(url, full);
      if (source === "fix" || !(times || []).some((t) => Number.isFinite(t))) return { videoId, changed: false, skipped: true, source };
      const beforeCheck = checkStepTimes(full.steps, times, { durationSeconds, source, seenSeconds });
      const normBefore = full.steps.map((_, i) => (Number.isFinite(Number(times[i])) && times[i] !== null ? Math.floor(Number(times[i])) : null));
      const refined = refineStepTimes(full.steps, normBefore, { durationSeconds, fillGaps: true });
      if (JSON.stringify(refined) === JSON.stringify(normBefore) && JSON.stringify(refined) === JSON.stringify(full.stepTimes)) return { videoId, changed: false, stepTimes: refined, source };
      // 共有時刻を先に保存。カタログ保存に失敗しても元のレシピ時刻から再試行できる。
      const repaired = await timecodeBook.repair({ url, steps: full.steps, stepTimes: refined, source, durationSeconds, fillGaps: true, allowEmpty: true });
      if (repaired?.skipped) return { videoId, changed: false, skipped: true, source: "fix" };
      if (!repaired) throw new Error("timecodes not saved");
      partial = true;
      await catalog.setStepTimes(url, refined, { from: full.stepTimesFrom || (source === "chapters" ? "chapters" : "") });
      return {
        videoId,
        title: full.title || "",
        changed: true,
        source,
        before: normBefore,
        after: refined,
        issuesBefore: beforeCheck.issues.map((i) => i.code),
        coarseBefore: beforeCheck.coarse || 0,
      };
    } catch {
      return { videoId, changed: false, failed: true, partial,
        message: partial ? "共有時刻だけ保存できました。もう一度補正して保存を完了してください。" : "保存できませんでした。少し待ってからもう一度補正してください。" };
    }
  };
  app.post("/api/admin/timecodes/repair", (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    if (!isAdmin(req)) return res.status(403).json({ error: { code: "forbidden", message: "管理者認証が必要です。" } });
    send(res, (async () => {
      const seenIds = new Set();
      for (const x of (await trendBook.list({ promote: false })).items || []) if ((x.steps || []).length >= 2) seenIds.add(x.videoId);
      let extra = 0;
      for (const s of await popularBook.stats().catch(() => [])) {
        if (!seenIds.has(s.videoId) && extra < 500) { seenIds.add(s.videoId); extra += 1; }
      }
      const ids = [...seenIds];
      const lengths = await durationsOf(ids);
      const rows = [], failures = [];
      let coarseFixed = 0;
      for (const id of ids) {
        const resOne = await repairTimecodesOne(id, lengths[id] ?? null);
        if (resOne.failed) failures.push(resOne);
        if (resOne.changed) {
          rows.push(resOne);
          if (resOne.coarseBefore) coarseFixed += 1;
        }
      }
      if (rows.length || failures.some((r) => r.partial)) {
        catalogChanged();
      }
      return { checked: ids.length, repaired: rows.length, failed: failures.length, failures, coarseFixed, rows };
    })());
  });
  app.post("/api/admin/recipes/:videoId/timecodes/repair", (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    if (!isAdmin(req)) return res.status(403).json({ error: { code: "forbidden", message: "管理者認証が必要です。" } });
    const videoId = String(req.params.videoId || "");
    if (!/^[\w-]{11}$/.test(videoId)) return res.status(400).json({ error: { code: "invalid_video", message: "動画IDが正しくありません。" } });
    send(res, (async () => {
      const durationSeconds = (await durationsOf([videoId]))[videoId] ?? null;
      const out = await repairTimecodesOne(videoId, durationSeconds);
      if (out.changed || out.partial) { catalogChanged(); }
      return out;
    })());
  });
  // 管理：説明欄から読み直す（1品約1円・考えるモードなし）。以前の上限で手順が10個で切れたレシピを直す（2026-10-04）。
  const rereadOne = async (videoId) => {
    const url = canonicalYouTubeUrl(videoId);
    const before = await catalog.peek(url).catch(() => null);
    const after = await usage.run({ lite: true }, () => catalog.import(url, { reread: true }));
    catalogChanged();
    return { videoId, before: (before?.steps || []).length, after: (after?.steps || []).length, analyzedFrom: after?.analyzedFrom, stepTimesFrom: after?.stepTimesFrom };
  };
  app.post("/api/admin/recipes/:videoId/reread", (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    if (!isAdmin(req)) return res.status(403).json({ error: { code: "forbidden", message: "管理者認証が必要です。" } });
    const videoId = String(req.params.videoId || "");
    if (!/^[\w-]{11}$/.test(videoId)) return res.status(400).json({ error: { code: "invalid_video", message: "動画IDが正しくありません。" } });
    send(res, rereadOne(videoId));
  });
  // 管理：読み直しの処理段階（画面が数秒おきに見る。保存先の実状態を返し、経過時間から進み具合を推測しない）。
  app.get("/api/admin/recipes/:videoId/reread/progress", (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    if (!isAdmin(req)) return res.status(403).json({ error: { code: "forbidden", message: "管理者認証が必要です。" } });
    const videoId = String(req.params.videoId || "");
    if (!/^[\w-]{11}$/.test(videoId)) return res.status(400).json({ error: { code: "invalid_video", message: "動画IDが正しくありません。" } });
    send(res, catalog.rereadProgress(canonicalYouTubeUrl(videoId)).then((progress) => ({ progress })));
  });
  // 管理：レシピの候補（作る → 見比べる → 採用。APP_MAP §52-6）。作るだけでは保存済みのレシピは変わらない。
  const adminVideo = (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    if (!isAdmin(req)) { res.status(403).json({ error: { code: "forbidden", message: "管理者認証が必要です。" } }); return null; }
    const videoId = String(req.params.videoId || "");
    if (!/^[\w-]{11}$/.test(videoId)) { res.status(400).json({ error: { code: "invalid_video", message: "動画IDが正しくありません。" } }); return null; }
    return videoId;
  };
  app.get("/api/admin/recipes/:videoId/candidate", (req, res) => {
    const videoId = adminVideo(req, res); if (!videoId) return;
    send(res, Promise.all([catalog.candidate(canonicalYouTubeUrl(videoId)), catalog.candidateVideoLeft()]).then(([candidate, videoLeft]) => ({ candidate, videoLeft })));
  });
  app.post("/api/admin/recipes/:videoId/candidate", (req, res) => {
    const videoId = adminVideo(req, res); if (!videoId) return;
    const mode = ["basic", "video", "transcript"].includes(req.body?.mode) ? req.body.mode : "auto";
    // 貼り付けた字幕（パソコンの YouTube の「文字起こし」をコピーしたもの）を読む。
    const transcriptItems = mode === "transcript" ? parseTranscriptText(String(req.body?.transcript || "")) : null;
    const collector = {};
    // 費用は、AI の返事の使用量から（音声は音声の単価）。使用量のない返事があれば「不明」（0円にしない）。
    const cost = () => (collector.unmetered ? null : usageYen(collector, env));
    send(res, usage.run(collector, () => catalog.makeCandidate(canonicalYouTubeUrl(videoId), { mode, cost, transcriptItems }))
      .then(async (candidate) => ({ candidate, videoLeft: await catalog.candidateVideoLeft().catch(() => null) })));
  });
  app.post("/api/admin/recipes/:videoId/candidate/discard", (req, res) => {
    const videoId = adminVideo(req, res); if (!videoId) return;
    send(res, catalog.discardCandidate(canonicalYouTubeUrl(videoId), { candidateId: String(req.body?.candidateId || "") }));
  });
  app.post("/api/admin/recipes/:videoId/candidate/adopt", (req, res) => {
    const videoId = adminVideo(req, res); if (!videoId) return;
    const url = canonicalYouTubeUrl(videoId);
    send(res, (async () => {
      const r = await catalog.adoptCandidate(url, { candidateId: String(req.body?.candidateId || "") });
      // 同じ手順の古い保存の時刻（以前の字幕など）が、採用した時刻を上書きしないように入れ替える。
      let sharedTimes = "ok";
      try {
        await timecodeBook.adopt({ url, steps: r.steps, stepTimes: r.stepTimes, source: r.stepTimesFrom || "video", seenSeconds: String(r.analyzedFrom).startsWith("video") ? r.durationSeconds : null, pending: r.stepTimesPending.some((t) => Number.isFinite(t)),
          recipeRevision: r.revision, guard: stillCurrent(url, r.revision) });
      } catch (error) {
        console.error(JSON.stringify({ event: "candidate_shared_times_failed", videoId, message: String(error?.message || "").slice(0, 200) }));
        sharedTimes = "failed";
      }
      catalogChanged();
      return { before: r.before, after: r.after, analyzedFrom: r.analyzedFrom, guideRemoved: r.guideRemoved, times: r.times, pending: r.stepTimesPending.filter((t) => Number.isFinite(t)).length, sharedTimes };
    })());
  });
  // 運営の時刻を、作る画面と同じ保存（timecodes/*）にも入れる。失敗は握りつぶさず "failed" で返す（管理画面で知らせる）。
  // revision：いま保存したレシピの版。後から別の保存が入って版が変わっていたら、古い時刻を書かない（"superseded"）。
  async function shareFixed(url, steps, stepTimes, revision = "") {
    if ((steps || []).filter(Boolean).length < 2) return "skipped";
    try { const x = await timecodeBook.fix({ url, steps, stepTimes }, "", { admin: true, recipeRevision: revision, guard: revision ? stillCurrent(url, revision) : null }); return x.superseded ? "superseded" : "ok"; }
    catch (error) { console.error(JSON.stringify({ event: "admin_shared_times_failed", url, message: String(error?.message || "").slice(0, 200) })); return "failed"; }
  }
  // 管理：手順がちょうど10個（説明欄から読んだ・まだ読み直していない）新着を、1回に max 品まで読み直す。left：残り。
  app.post("/api/admin/reread/steps10", (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    if (!isAdmin(req)) return res.status(403).json({ error: { code: "forbidden", message: "管理者認証が必要です。" } });
    const max = Math.max(1, Math.min(10, Number(req.body?.max) || 5));
    send(res, (async () => {
      const targets = [];
      for (const x of ((await trendBook.list({ promote: false })).items || []).filter((x) => (x.steps || []).length === 10)) {
        const r = await catalog.peek(canonicalYouTubeUrl(x.videoId)).catch(() => null);
        if (r && r.analyzedFrom === "description" && !r.rereadAt) targets.push(x.videoId);
      }
      const done = [];
      for (const videoId of targets.slice(0, max)) {
        try { done.push(await rereadOne(videoId)); }
        catch (error) { done.push({ videoId, error: error?.code || "failed", message: error?.message || "" }); }
      }
      return { done, left: Math.max(0, targets.length - max) };
    })());
  });
  // 管理：動画から手順の時刻を探し直す（保存はしない＝見比べて「時刻を保存」。5秒に1コマ・30分まで）。
  app.post("/api/admin/recipes/:videoId/timecodes/reanalyze", (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    if (!isAdmin(req)) return res.status(403).json({ error: { code: "forbidden", message: "管理者認証が必要です。" } });
    const videoId = String(req.params.videoId || "");
    if (!/^[\w-]{11}$/.test(videoId)) return res.status(400).json({ error: { code: "invalid_video", message: "動画IDが正しくありません。" } });
    send(res, (async () => {
      const url = canonicalYouTubeUrl(videoId);
      const r = await catalog.peek(url);
      if (!r) throw new ApiError(404, "recipe_not_found", "読み取り済みのレシピが見つかりません。");
      return usage.run({}, () => timecodeBook.reanalyze({ url, steps: r.steps || [] }));
    })());
  });
  // 管理：手順の書き直し（覚えやすい手順。APP_MAP §49）。AI 1回（確かめで落ちたらもう1回まで）・1品約1円。
  // まず10品で試す（2026-10-04 のユーザーの判断）。書き直しは表に出し、元の手順は「動画では」として残す。
  const writeGuide = deps.rewriteRecipeSteps || ((x) => rewriteRecipeSteps(x, env));
  // 同じ料理の書き直しは同時に1つだけ（別のタブ・再送・お試しの重なり・複数の台でも。予算を通す前に世代つきの書き込みで鍵を取る。review fix #139）。
  // 鍵の長さ：AI 2回分（各90秒）より十分長く。これより古い鍵は止まった書き直しのもの。
  const GUIDE_LOCK_MS = 5 * 60_000;
  const guideOne = async (videoId) => {
    const url = canonicalYouTubeUrl(videoId);
    const lockKey = `guide-lock/${videoId}`;
    const held = await recipeStore.get(lockKey);
    const nowMs = (deps.now || Date.now)();
    if (held && nowMs - Date.parse(held.envelope.at || 0) <= GUIDE_LOCK_MS) throw new ApiError(409, "guide_pending", "この料理は書き直している途中です。");
    const lock = await recipeStore.put(lockKey, { at: new Date(nowMs).toISOString() }, { ifGeneration: held?.generation ?? 0 });
    if (!lock) throw new ApiError(409, "guide_pending", "この料理は書き直している途中です。");
    try {
      const r = await catalog.peek(url);
      if (!r) throw new ApiError(404, "recipe_not_found", "読み取り済みのレシピが見つかりません。");
      if ((r.steps || []).filter(Boolean).length < 2) throw new ApiError(400, "steps_required", "手順が2つ以上いります。");
      await catalog.reserveAnalysisBudget();
      const collector = {};
      const guide = await usage.run(collector, () => rewriteGuide(r, { write: writeGuide, beforeRetry: () => catalog.reserveAnalysisBudget() }));
      // 書き直しを頼んだ時の元の手順の指紋を添える（保存の時に変わっていたら断る）。
      const saved = await catalog.setGuide(url, { ...guide, of: stepsKey(r.steps), model: collector.model || "" });
      catalogChanged();
      return { videoId, before: (r.steps || []).length, after: guide.steps.length, limit: guide.limit, tries: guide.tries, yen: Math.round(usageYen(collector, env) * 100) / 100, guide: saved.guide };
    } finally {
      await recipeStore.remove(lockKey, { ifGeneration: lock.generation }).catch(() => {});
    }
  };
  // 書き直しが確かめで落ちた料理の印（二度と試さない）。AI への指示を直したら鍵の版を上げて、落ちた料理をもう一度試せるようにする
  // （v2：2026-10-04 のお試しで「元にない数字」が多かった → 材料の分量を渡さない・2回目に具体的な直し方を伝える）。
  const GUIDE_TRIED_KEY = "guide/tried-v2";
  // ほかの書き込みと重なったら読み直して3回まで。
  const markGuideTried = async (videoId) => {
    for (let attempt = 0; attempt < 3; attempt++) {
      const entry = await recipeStore.get(GUIDE_TRIED_KEY);
      const ids = [...new Set([...(entry?.envelope?.ids || []), videoId])].slice(-500);
      if (await recipeStore.put(GUIDE_TRIED_KEY, { ids }, { ifGeneration: entry?.generation ?? 0 }).catch(() => null)) return true;
    }
    return false;
  };
  app.post("/api/admin/recipes/:videoId/guide", (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    if (!isAdmin(req)) return res.status(403).json({ error: { code: "forbidden", message: "管理者認証が必要です。" } });
    const videoId = String(req.params.videoId || "");
    if (!/^[\w-]{11}$/.test(videoId)) return res.status(400).json({ error: { code: "invalid_video", message: "動画IDが正しくありません。" } });
    send(res, guideOne(videoId));
  });
  // 書き直しを外す（ブラウザから送れる方法に合わせて POST）。
  app.post("/api/admin/recipes/:videoId/guide/remove", (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    if (!isAdmin(req)) return res.status(403).json({ error: { code: "forbidden", message: "管理者認証が必要です。" } });
    const videoId = String(req.params.videoId || "");
    if (!/^[\w-]{11}$/.test(videoId)) return res.status(400).json({ error: { code: "invalid_video", message: "動画IDが正しくありません。" } });
    send(res, catalog.setGuide(canonicalYouTubeUrl(videoId), null).then((x) => { catalogChanged(); return x; }));
  });
  // 管理：お試し（新着から、まだ書き直していない料理を max 品。手順が上限より多い料理から）。left：候補の残り。
  app.post("/api/admin/guide/pilot", (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    if (!isAdmin(req)) return res.status(403).json({ error: { code: "forbidden", message: "管理者認証が必要です。" } });
    const max = Math.max(1, Math.min(5, Number(req.body?.max) || 5));
    send(res, (async () => {
      const items = ((await trendBook.list({ promote: false })).items || []).filter((x) => (x.steps || []).filter(Boolean).length >= 2 && !x.guide);
      // 試した印（失敗も）がある料理は飛ばす（同じ料理に何度も費用を使わない）。
      const tried = new Set(((await recipeStore.get(GUIDE_TRIED_KEY))?.envelope?.ids) || []);
      const over = (x) => (x.steps || []).length - guideLimit(x.planning?.minutes);
      const targets = items.filter((x) => !tried.has(x.videoId)).sort((a, b) => over(b) - over(a) || String(a.videoId).localeCompare(String(b.videoId)));
      const done = [];
      for (const x of targets.slice(0, max)) {
        try { done.push(await guideOne(x.videoId)); }
        catch (error) {
          done.push({ videoId: x.videoId, error: error?.code || "failed", message: error?.message || "" });
          // 予算・通信の失敗は印を付けない（あとでもう一度）。書き直しが確かめで落ちた時だけ印。
          // 印を保存できない時は、ここで止める（印がないまま次へ進むと、次のお試しで同じ料理にまた費用を使う。review fix #139 r2）。
          if (error?.code === "guide_invalid" && !(await markGuideTried(x.videoId))) throw new ApiError(503, "guide_tried_not_saved", `${x.videoId} の「書き直せなかった」印を保存できなかったので止めました。少し待ってからもう一度押してください。`);
        }
      }
      return { done, left: Math.max(0, targets.length - max) };
    })());
  });
  // 管理：材料・分量と元の人数を直す（APP_MAP §52-12）。版が変わるので、端末の写しにも届く。
  app.put("/api/admin/recipes/:videoId/ingredients", (req, res) => {
    const videoId = adminVideo(req, res); if (!videoId) return;
    send(res, (async () => {
      const saved = await catalog.setIngredients(canonicalYouTubeUrl(videoId), { ingredients: req.body?.ingredients, sourceServings: req.body?.sourceServings, baseRevision: req.body?.baseRevision });
      catalogChanged();
      return saved;
    })());
  });
  // 管理：手順の文を直す（APP_MAP §52-7）。確かめ済みの時刻だけを、作る画面と同じ「運営が直した時刻」にも使う（要確認の時刻は使わない）。
  app.put("/api/admin/recipes/:videoId/steps", (req, res) => {
    const videoId = adminVideo(req, res); if (!videoId) return;
    send(res, (async () => {
      const url = canonicalYouTubeUrl(videoId);
      const durationSeconds = (await durationsOf([videoId]))[videoId] ?? null;
      const saved = await catalog.setSteps(url, { rows: req.body?.rows, baseRevision: req.body?.baseRevision, durationSeconds });
      // 時刻が全部「要確認」・なしでも保存する（null の手順は探し直さず、古い時刻も戻らない）。
      const sharedTimes = await shareFixed(url, saved.steps, saved.stepTimes, saved.revision);
      catalogChanged();
      return { ...saved, sharedTimes };
    })());
  });
  app.post("/api/admin/recipes/:videoId/timecodes/review", (req,res) => {
    const videoId = adminVideo(req,res); if (!videoId) return;
    send(res,(async () => {
      const saved = await catalog.reviewTimes(canonicalYouTubeUrl(videoId), req.body || {});
      catalogChanged(); return saved;
    })());
  });
  app.put("/api/admin/recipes/:videoId/step-times", (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    if (!isAdmin(req)) return res.status(403).json({ error: { code: "forbidden", message: "管理者認証が必要です。" } });
    const videoId = String(req.params.videoId || "");
    if (!/^[\w-]{11}$/.test(videoId)) return res.status(400).json({ error: { code: "invalid_video", message: "動画IDが正しくありません。" } });
    send(res, (async () => {
      const url = canonicalYouTubeUrl(videoId);
      // 開いた時の版（baseRevision）がいる（古い画面から、別のタブの手直しを上書きしない）。
      if (typeof req.body?.baseRevision !== "string") throw new ApiError(400, "revision_required", "画面を開き直してから保存してください。");
      const saved = await catalog.setStepTimes(url, req.body?.stepTimes, { baseRevision: req.body.baseRevision });
      catalogChanged();
      // 作る画面の「▶ 2:15」（同じ動画・同じ手順を見る全員）にも、運営が直した時刻として使う。
      const r = await catalog.peek(url);
      // すべて消した時も同じように反映する（管理の画面と作る画面を一致させる）。
      return { ...saved, sharedTimes: await shareFixed(url, r?.steps, saved.stepTimes, saved.revision) };
    })());
  });
  app.get("/api/admin/feedback", (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    if (!isAdmin(req)) return res.status(403).json({ error: { code: "forbidden", message: "管理者認証が必要です。" } });
    send(res, feedbackDesk.list(String(req.query?.day || "")));
  });
  app.get("/api/admin/objections", (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    if (!isAdmin(req)) return res.status(403).json({ error: { code: "forbidden", message: "管理者認証が必要です。" } });
    send(res, feedbackDesk.objections(String(req.query?.day || "")));
  });
  app.post("/api/admin/objections/:day/:id", (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    if (!isAdmin(req)) return res.status(403).json({ error: { code: "forbidden", message: "管理者認証が必要です。" } });
    send(res, feedbackDesk.closeObjection(String(req.params.day), String(req.params.id), req.body?.status === "open" ? "open" : "done"));
  });
  // 掲載停止の申し込み：確認待ち（一時的に外している）・確定・戻したチャンネルの一覧と、確かめた結果の登録。
  app.get("/api/admin/creators", (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    if (!isAdmin(req)) return res.status(403).json({ error: { code: "forbidden", message: "管理者認証が必要です。" } });
    send(res, creatorDesk.list());
  });
  app.get("/api/admin/creators/applications", (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    if (!isAdmin(req)) return res.status(403).json({ error: { code: "forbidden", message: "管理者認証が必要です。" } });
    send(res, creatorDesk.applications());
  });
  app.post("/api/admin/creators/applications/:channelId/decide", (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    if (!isAdmin(req)) return res.status(403).json({ error: { code: "forbidden", message: "管理者認証が必要です。" } });
    send(res, creatorDesk.decideApplication(req.params.channelId, req.body || {}));
  });
  app.get("/api/admin/creators/corrections", (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    if (!isAdmin(req)) return res.status(403).json({ error: { code: "forbidden", message: "管理者認証が必要です。" } });
    send(res, creatorDesk.corrections());
  });
  app.post("/api/admin/creators/corrections/:id/decide", (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    if (!isAdmin(req)) return res.status(403).json({ error: { code: "forbidden", message: "管理者認証が必要です。" } });
    send(res, creatorDesk.decideCorrection(req.params.id, req.body || {}));
  });
  app.post("/api/admin/creators/:channelId/decide", (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    if (!isAdmin(req)) return res.status(403).json({ error: { code: "forbidden", message: "管理者認証が必要です。" } });
    send(res, creatorDesk.decide(req.params.channelId, req.body || {}));
  });
  app.post("/api/admin/corrections/:id/review", async (req, res) => {
    if (!isAdmin(req)) {
      return res.status(403).json({ error: { code: "forbidden", message: "管理者認証が必要です。" } });
    }
    try {
      res.json(await catalog.review(req.params.id, req.body?.decision));
    } catch (error) {
      const { status, body } = toErrorResponse(error);
      res.status(status).json(body);
    }
  });

  app.get("/api/oembed/tiktok", async (req, res) => {
    try {
      const result = await fetchTikTokOEmbed(req.query?.url);
      res.json(result);
    } catch (error) {
      const { status, body } = toErrorResponse(error);
      res.status(status).json(body);
    }
  });

  app.get("/api/sync/rooms/:roomId/photos/:hash", async (req, res) => {
    try {
      const result = await getSyncPhoto(photoStore, req.params.roomId, req.params.hash);
      // 中身は名前（ハッシュ）で決まるので、端末側で長く持ってよい。
      res.setHeader("Cache-Control", "private, max-age=31536000, immutable");
      res.json(result);
    } catch (error) { const { status, body } = toErrorResponse(error); res.status(status).json(body); }
  });
  app.put("/api/sync/rooms/:roomId/photos/:hash", async (req, res) => {
    try { res.json(await putSyncPhoto(photoStore, req.params.roomId, req.params.hash, req.body)); }
    catch (error) { const { status, body } = toErrorResponse(error); res.status(status).json(body); }
  });
  app.get("/api/sync/rooms/:roomId", async (req, res) => {
    try {
      const result = await getSyncRoom(syncStore, req.params.roomId, { since: String(req.query?.since || "") });
      res.setHeader("Cache-Control", "no-store");
      // 同期データは文字が多いので、圧縮して送る（通信量が数分の1になる）。
      const json = JSON.stringify(result);
      if (json.length > 1024 && /\bgzip\b/.test(String(req.get("accept-encoding") || ""))) {
        res.setHeader("Content-Encoding", "gzip");
        res.setHeader("Vary", "Accept-Encoding");
        res.setHeader("Content-Type", "application/json; charset=utf-8");
        return res.end(gzipSync(json));
      }
      res.json(result);
    } catch (error) {
      const { status, body } = toErrorResponse(error);
      res.status(status).json(body);
    }
  });

  app.put("/api/sync/rooms/:roomId", async (req, res) => {
    try {
      const result = await putSyncRoom(syncStore, req.params.roomId, req.body);
      res.json(result);
    } catch (error) {
      const { status, body } = toErrorResponse(error);
      res.status(status).json(body);
    }
  });

  app.use((error, req, res, next) => {
    if (error.type === "entity.too.large") return res.status(413).json({ error: { code: "request_too_large", message: "送信データが大きすぎます。" } });
    if (error instanceof SyntaxError) return res.status(400).json({ error: { code: "invalid_json", message: "JSONの形式が正しくありません。" } });
    const { status, body } = toErrorResponse(error);
    res.status(status).json(body);
  });
  return app;
}

function createCorsMiddleware(env) {
  const allowedOrigins = parseAllowedOrigins(env.ALLOWED_ORIGINS);

  return (req, res, next) => {
    const origin = req.headers.origin;
    if (!isOriginAllowed(origin, allowedOrigins)) {
      res.status(403).json({ error: { code: "origin_not_allowed", message: "許可されていないOriginです。" } });
      return;
    }

    if (origin && (!allowedOrigins.size || allowedOrigins.has(origin))) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Vary", "Origin");
    }
    res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Content-Encoding, Authorization, X-Household, X-Household-Prev, X-Dev-Code");

    if (req.method === "OPTIONS") {
      res.status(204).end();
      return;
    }
    next();
  };
}

const port = Number(process.env.PORT || 8080);
if (process.env.NODE_ENV !== "test") {
  createApp().listen(port, () => {
    console.log(`matagochi-api listening on ${port}`);
  });
}
