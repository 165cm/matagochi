# しくみ（ファイル構成・データ・API）

## 全体

```
スマホ・PCのブラウザ（PWA）
  index.html + *.js（ビルドなしの vanilla JS、グローバル関数）
  データは端末の localStorage / IndexedDB（キー：matagochi-mvp-v1）
        │  ログインした複数端末・家族共有で同期
        ▼
API（Cloud Run: matagochi-api / Node + Express）  api/src/
  YouTube 取り込み・AI（Gemini）・同期・通知・1日の上限・集計
  保存は Google Cloud Storage（RECIPE_BUCKET / SYNC_BUCKET）
```

- 公開URL：アプリ https://165cm.github.io/matagochi/ ・LP `/lp/` ・規約 `/legal/`
- API：https://matagochi-api-292190013809.us-central1.run.app（`index.html` で上書きしている）

## アプリのファイル（読み込み順）

`index.html` の順に読み込む。後のファイルは前のファイルの関数を使える。

| ファイル | 役割 |
|---|---|
| `dinner-persona.js` `taste.js` `taste-ui.js` | 夜ごはんタイプ診断・好み |
| `starter-recipes.js` | 最初から入っている定番レシピ |
| `skills.js` | 料理のスキル（難しさ） |
| `aisles.js` | 買い物の売り場の分類 |
| `lifestyle.js` | **献立の決め方の中心**（`Lifestyle.propose`・理由・周期・旬・買い物リスト・常備品 `keeps`・わかってきたこと `insights`）。純粋な関数でテストしやすい |
| `low-salt.js` | 🧂 減塩版の決まった表・AI の案の確かめ・分量の丸め（`LowSalt`。純粋な関数。APP_MAP §83） |
| `profile-talk.js` `talk-ui.js` | わが家のごはん方針（質問・解釈・確認・版・献立の加点 `ProfileTalk`／その画面。APP_MAP §37） |
| `daily-ui.js` | **画面の大部分**（今日・献立・買い物・作る・ふりかえり・レシピの詳細・まとめて評価・3日トレイとレシピカード・よはく `yohaku()`） |
| `image-import.js` `playlist-import.js` | 画像・再生リストからの取り込み |
| `household.js` | 家族で使う（招待・リクエスト・今週のカレンダー） |
| `skill-quiz.js` `cook-level.js` | スキル診断・XP・バッジ |
| `weekly.js` | 1週間コンプのスタンプ（献立表の生成は止めている） |
| `table-review.js` | 📮 わたしの食卓レビュー（期間・表紙の一皿・ひとこと・縦長の画像と共有。APP_MAP §82） |
| `cook-type.js` `plan-moves.js` | 料理タイプ・献立の入れ替え |
| `plus.js` | 無料／プラスの出し分け（`GATING_LIVE=false`）・β版のお礼と意見・使われ方の集計 |
| `folders.js` `install.js` `push.js` | 定番フォルダ・ホーム画面に追加・通知 |
| `tickets.js` | 1日の上限（半分・残り1回の知らせ） |
| `cook-mode.js` | 作る画面の手助け（⏰タイマー・画面つけっぱなし・手順ごとの材料・🍳料理モード・✋手の形で操作） |
| `account.js` `discover.js` | ログイン・おすすめ／動画プレーヤー／▶の時刻 |
| `app.js` | 起動・状態の保存と同期・登録画面・設定・`APP_VERSION` |
| `styles.css` | すべての見た目（後ろに書いたものが優先） |
| `sw.js` | サービスワーカー（キャッシュ。入口の画面はブラウザの保存を通さずに取る。版の上げ方は `DEVELOPMENT.md`） |
| `version.json` | いま公開している版。アプリが開いた時・戻った時に比べて、違えば読み込み直す（app.js `checkAppUpdate`） |
| `assets/` | 料理の写真・キャラクター `assets/yohaku/*.webp` など |
| `lp/` `legal/` | LP・規約とポリシー |

## データ（端末の中）

- `state` 1つにまとめて `localStorage`（`matagochi-mvp-v1`）へ。写真は IndexedDB
- 端末だけ（state の外）：`ripigochi-illust`（わたしの食卓レビューで作った色鉛筆の絵。新しい6枚まで）
- 主な項目：`recipes`（保存したレシピ）・`mealSlots`（日付ごとの確定した献立）・`planOverrides`（入れ替え・自分で決めた一皿）・`evaluations`（作った記録と「また食べたい」周期 `familyRepeatCycles`）・`shoppingMarks`（買い物のチェック）・`foodProfile` / `householdProfile`（好み・器具・常備品 `pantry`）・`tasteProfile`（わが家のごはん方針。端末ごと・同期しない）・`family`・`requests`・`plus`・`trialFrom`・`lowSalt`（🧂 減塩版。レシピごとの分量の差分）・`shopExtras`（🛒 もう一品。日を決めずに買い物に足した料理。APP_MAP §84）
- 買い物の名前：買い物リストでは材料名を `Lifestyle.shoppingName` で「買う物の名前」にそろえる（長ネギ・ネギ → 長ねぎ。辞書は lifestyle.js `SHOP_NAMES`）。`itemPrefs[品] = { action: "sub"|"skip"|"clear", subText, always?, updatedAt }`（`always` はいつも代用・いつもパス。APP_MAP §79）
- レシピの材料：`{ name, amount, category, group? }`（`group` はタレ・合わせ調味料の印 "A" "☆" "タレ" など）
- 献立は日付ごとの3方向比較（前回そろった内容・端末・共有先）で統合し、同日競合は本人が選ぶ。`planDrafts`に候補の本体、端末の`sync.planBase`に比較元、`sync.conflicts`に未解決の両案。その他の共有項目は従来の`mergeMap`（`updatedAt`の新しい方）等で統合。取消は削除フラグ・比較元との差分で伝える（APP_MAP §59）
- **献立を決める**：献立タブの「✓ この◯日分で決定」（`life-confirm`）で、表示している日の候補を `mealSlots` に確定する。料理を変えるのは「⇄ 変更」（今夜の4皿）で `planOverrides` に入れる。以前の3日トレイの下書き（`trayDraft`）は 2026-11-16 になくした（APP_MAP §76）

## API（api/src/server.js）

| まとまり | 主なルート |
|---|---|
| 取り込み | `POST /api/import/youtube`（説明欄→AI、`mode:"video"` で動画をAIが読む・1日の上限の1回）・`/api/import/youtube/playlist`・`/api/import/images`・`/api/oembed/tiktok`・`/api/import/youtube/timecodes`（手順の時刻。AI の1日の予算の中で動き、動画の接続先を切り替える時も切り替えの直前ごとに予算を確かめる） |
| 同期 | `GET/PUT /api/sync/rooms/:roomId`（写真は `/photos/:hash`） |
| ログイン | `/api/auth/google`・`/api/auth/email/start`・`/api/auth/email/verify`・`/api/auth/me`・`POST /api/auth/sync`（保存先確定／明示切替） |
| プラスの無料お試し | ログインが要る。`GET /api/plus/status`・`POST /api/plus/trial/start`（`from`：端末で始めた日。30日まで引き継ぐ）・`POST /api/plus/trial/extend`（1回だけ・最大2週間）。保存先は `plus/trials/<アカウント>`（`api/src/plusTrial.js`。APP_MAP §75） |
| 通知 | `/api/push/*` |
| 1日の上限 | `GET /api/tickets`（その日の回数・家庭の登録）・`POST /api/tickets/claim`（古い版のため。何も配らない） |
| 投稿者 | `POST /api/creators/request`（掲載停止の申し込み）・`/api/creators/verify`（YouTubeでログイン）・`/api/creators/me`（持ち主の操作・動画を一覧に戻す）・`POST /api/creators/corrections`（修正依頼）・管理 `/api/admin/creators*`（承認画面 `admin/creators.html`） |
| おすすめ | `/api/trends`・`/api/popular`（読み出すだけ）・`POST /api/trends/refresh`（定期実行：新着を集める＋1日1回の後片付け `housekeeping.js`。APP_MAP §39・§41） |
| 意見・集計 | `POST /api/feedback`・`POST /api/usage`（管理：`/api/admin/*` は `RECIPE_ADMIN_TOKEN`） |
| 月の食卓のページ | `POST /api/month-page`・`GET /api/month-page/:id`・`POST /api/month-page/stop`（`api/src/monthPage.js`・見るページは `m/`。APP_MAP §82） |
| 減塩版 | `POST /api/low-salt`（材料の分量の差分と補い方を AI に。同じ動画の答えは使い回す・AI を呼ぶ時だけ1日の上限の1回。`api/src/lowSalt.js`・APP_MAP §83） |
| わたしの食卓レビュー | `GET/POST /api/illust`（写真 → 色鉛筆のイラスト。お試し合計3枚・月の円の上限。`api/src/illust.js`・APP_MAP §82） |
| その他 | `/api/skill/photo`・`/api/search/variants`・`/api/weekly/menu`（`WEEKLY_MENU=on` の時だけ）・`/api/recipes/*`・`/health` |

- 手順の書き直し（覚えやすい手順）の上限と0円の確かめは `api/src/rewrite.js`（APP_MAP §49）
- AIへの指示は `api/src/analyzer.js`。取り込みの組み立ては `importRecipe.js`（AIが人数を取りこぼした時は `servings.js` のルールで読む）。手順の時刻（タイムコード）抽出は字幕（`api/src/transcript.js`）→ チャプター → 動画解析の順に照合（`api/src/timecodes.js`・APP_MAP §52）
- 環境変数：`GEMINI_API_KEY` `GEMINI_MODEL` `GEMINI_VIDEO_MODEL` `YOUTUBE_API_KEY` `RECIPE_BUCKET` `SYNC_BUCKET` `ALLOWED_ORIGINS` `RECIPE_ADMIN_TOKEN` `DEV_UNLOCK_CODE` `GOOGLE_CLIENT_ID` `RESEND_API_KEY` `MAIL_FROM` `PUSH_SUBJECT` `START_TICKETS` `AI_DAILY_LIMIT` `AI_MONTHLY_LIMIT` `GEMINI_ILLUST_MODEL` `ILLUST_YEN_PER_MONTH` `ILLUST_YEN_PER_IMAGE` `ILLUST_PRICE_IN` `ILLUST_PRICE_IMAGE_OUT` `ILLUST_PRICE_TEXT_OUT`（わたしの食卓レビューの絵。月1,500円・1枚の目安6円・単価〔USD／100万トークン〕。APP_MAP §82） `VIDEO_ANALYSIS_ENABLED` `VIDEO_MAX_SECONDS` `TIMECODE_FPS` `TIMECODE_MAX_SECONDS`（手順の時刻を動画から探す時のコマ数〔既定0.2＝5秒に1コマ〕と見る長さ〔既定1800秒〕。APP_MAP §46-2）`WEEKLY_MENU` `TREND_PER_DAY` `TREND_WEEK_MAX`（新着の採用数：1日2・1週14が既定）`TREND_AI_PER_DAY` `TREND_AI_PER_WEEK`（新着集めが AI を呼ぶ回数：1日6・1週30が既定。APP_MAP §39）`TREND_YEN_PER_MONTH` `TREND_YEN_PER_AI` `GEMINI_PRICE_IN_USD_PER_M` `GEMINI_PRICE_OUT_USD_PER_M` `GEMINI_PRICE_AUDIO_IN_USD_PER_M` `USD_JPY`（実測のトークン数から費用を出す単価。音声の入力は別の単価〔既定 $1.00〕。APP_MAP §46・§52-6）`CANDIDATE_VIDEO_PER_DAY`（管理の候補づくりで動画を読む1日の回数〔既定10〕。APP_MAP §52-6）（新着集めの月の費用の上限〔既定1,000円〕と、AI 1回の目安〔既定5円〕。APP_MAP §39・§45）ほか

## 外部サービス

Google Cloud（Cloud Run・Storage・Gemini）／YouTube Data API／TikTok oEmbed／Resend（メール）／GitHub Pages／jsDelivr と Google（✋手の形の認識の部品 MediaPipe を初回に読み込む。映像は外に送らない）

- `api/src/syncDevices.js`：同一アカウント・共有先ごとのメイン端末と献立の確認待ち。認証付き `/api/auth/devices`、CAS更新。端末IDは1日の上限の家庭IDと独立。仕様はAPP_MAP §60。

- 時刻補完：`timecodeCompletion.js`（空欄のみの照合）、`timecodeBackfill.js`（排他・予算・試行記録）、管理API `/api/admin/timecodes/backfill`。既定停止、試験累計500円。設定・起動条件は APP_MAP §63。
