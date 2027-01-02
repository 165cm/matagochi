2027-01-02：`gemini/ga4-analytics`（`20270102-ga4`・PR作成中）。LP（`lp/index.html`）とアプリ本体（`index.html`）に Google アナリティクス 4（`G-LCY9GWMRV3`・クロスドメイン設定つき）およびLPのCTA／PV再生／声の試聴室クリック計測を追加し、`legal/privacy.html` を更新。

2026-12-31：`gemini/admin-video-board`（未公開）。管理画面の「🎬 動画」タブを今回制作した完成PV 4本（メイン45秒 16:9・スマホ45秒 9:16・LP自動再生デモ8秒 4:3・短縮版20秒 9:16）へ刷新。01〜03は `lp/assets/` を直接参照し、04は `admin/videos/pv-short-20s.mp4`（1.74MB＋ポスター）を追加（APP_MAP 運営画面の動画ダッシュボード）。

2026-12-31：`gemini/lp-pv-videos`（`20261231-lp-pv`・#306 で公開済み）。LPのファーストビューに8秒の無音ループ自動再生デモ（`lp/assets/pv-demo.mp4`・328KB＋静止画フォールバック）と、タップで開く45秒PVモーダル（PC 16:9／スマホ縦 9:16 出し分け・遅延読み込み・`&lp=pv` ボタン）を追加。45秒PVの再生・15秒・30秒・最後まで到達を端末内のみに一時記録し、初回設定完了時に匿名集計（`lp_pv_*`）へ送る計測と管理画面表示を追加（APP_MAP §61）。プライバシーポリシーを更新。

2026-12-25：`claude/lp-measure`（`20261225-lp-measure`・未公開）。紹介ページのどのボタンから始めたかを匿名で数え、管理画面に出す（APP_MAP §61）。プライバシーポリシーに一文。公開して1〜2週間数字をためてから、LP の言葉・料理モード・絵を直す。

2026-12-25：`claude/lp-free-beta`（`20261225-free-beta`・#300 で公開済み）。無料の案内から期日を外し「ベータ版のあいだは、ぜんぶ無料」に（LP・アプリの案内・共有した時の絵）。LP の食べられない物・プラスの説明を今のアプリと料金の決めごとに合わせた（APP_MAP §61）。LP レビューの残り：最初の画面の言葉・料理モードを外に出す・よはくの絵の統一・ボタンの計測。

2026-12-24：`claude/place-any-recipe`（`20261224-place-any`・#299 で公開済み）。自分で選んだレシピは、時間・器具・食べられないものなどの条件に合わない日にも入れられるようにした（条件はおすすめ用。合わないところは知らせるだけ。APP_MAP §37）。

2026-12-23：`claude/recipe-share`（`20261224-recipe-share`・#298 で公開済み）。レシピの画面の右上に「送る」。届いた人は、その料理を持ったまま始められる（送った回数・始めた台数を匿名で集計）。⋯ の中を左そろえの一覧に作り直し、レシピの一覧の ⋯ が開いても見えなかった不具合も直した。掲載停止の動画は共有の URL でも開けないように（APP_MAP §87）。

2026-12-23：`claude/step-amounts`（`20261223-step-amounts`・#297 で公開済み）。作り方の文の中の分量（大さじ2・200ml・2個など）も、人数・食べる量に合わせて変える（APP_MAP §80-3）。アプリ589件成功。

2026-12-22：`claude/servings-after-confirm`（`20261222-servings-sync`・#296 で公開済み）。献立を決めた後に設定の人数を変えても、確定した献立・買い物が古い人数のままだった不具合を修正（今日からの未調理の確定日に自動で反映。6人以上が1人分になる不具合も修正。APP_MAP §14）。アプリ586件成功。

# いまの状態（CURRENT_TASK）

2026-12-15：STEP 7のローカルレビュー完了（`20261215-yohaku-today`、未公開）。週をまたぐ移動の予告を補い、30日分の予定が埋まった場合の上書きを防止。アプリ578件成功。Chromiumで320×568・390×844・844×390・1440×900の4ポーズと予定変更を再確認。次はPR作成・公開前確認。

2026-12-15：STEP 6（`20261215-yohaku-today`・未公開）。今日の提案・10分以内・好み保存・外食と予定移動にD案の4ポーズを実装。外食は種類を選んだ後、移動内容を確認して確定（APP_MAP §86）。アプリ577件成功。ローカルのChromiumで320×568、390×844、844×390、1440×900の表示と操作を確認。次は公開前レビュー。

2026-12-15：PR #287 は公開済み。よはくは [D・②・②](yohaku/CONCEPT.md)を採用。[設定画](yohaku/sheet.png)に続きSTEP 5の[画面配置の試作](yohaku/placement.html)を作成。9場面・5幅、予定変更の分岐と取り消しを確認。公開アプリは変更なし。

2026-12-14：`codex/easier-dinner`（`20261214-easier-dinner`）公開前。予定変更・少量換算・食材の使い回し・ふりかえり・匿名集計を改善（APP_MAP §85）。アプリ575件、API474件成功。ローカルのブラウザで390×844、844×390、1440×900を確認。次はレビューと公開承認。公開後は新しい版の実績を最低4週間確認し、3条件がそろうまで決済は保留。実利用の結果はまだない。

最終更新：2026-12-13（🛒 もう一品：献立のほかに作りたい品を買い物にまとめて足す。Claude・claude/shop-extras）。以前：2026-12-10（👥 元のレシピの人数を見せる・直す入口。Claude・claude/servings-source）。以前：2026-12-10（🧂 減塩版の塩分を1人分で。Claude・claude/low-salt-per-person）。以前：2026-12-10（🧂 減塩版 #283 を公開。Claude・claude/low-salt）。以前：2026-12-10（月の食卓の専用ページ。Claude・claude/month-page）。以前：2026-12-09（月ごとの振り返りをカレンダーの形で共有。Claude・claude/review-calendar）。以前：2026-11-26（1本の読み取り中で集めを止めない・終わらなかった日も補充。Claude・claude/nice-shannon-6g1g5m）。以前：2026-11-25（理想の12品の30分以上を2品までに。Claude・claude/nice-shannon-6g1g5m）。以前：2026-11-24（足した40の料理名の1週間後の見直し：6つ入れ替え・題名の言葉で仲間を見分ける。Claude・claude/laughing-pascal-f8mfkx）。以前：2026-11-24（理想の12品の探し方の点検。Claude・claude/nice-shannon-6g1g5m）。以前：2026-11-23（AI の月の回数の上限を1,600回に。Claude・claude/nice-shannon-6g1g5m）。以前：2026-11-21（健康診断にアプリの目安の人数のカバー率。Claude・claude/nice-shannon-6g1g5m）。以前：2026-11-20（作れなかった申告。Claude・claude/nice-shannon-6g1g5m）。以前：2026-11-20（レシピの画面は材料まで早く。Claude・claude/nice-shannon-6g1g5m）。以前：2026-11-20（食べる量の調整。Claude・claude/nice-shannon-6g1g5m）。以前：2026-11-20（人数の目安・量りやすい数に丸める。Claude・claude/nice-shannon-6g1g5m）。以前：2026-11-17（LP の「3日分」を選べる日数の言葉に。Claude・claude/fervent-lovelace-d6tsd6）。以前：2026-11-17（LP の配置を読みやすく。Claude・claude/fervent-lovelace-d6tsd6）。以前：2026-11-16（決済〔Stripe〕は課金の合格ラインまで保留・合格ラインを決めた。Claude・claude/laughing-pascal-f8mfkx）。以前：2026-11-16（LP にイラスト4枚。Claude・claude/fervent-lovelace-d6tsd6）。以前：2026-11-16（買い物の名前をまとめる・いつも代用。Claude・claude/friendly-ptolemy-ydb81w）。以前：2026-11-16（LP を短い構成に。Claude・claude/fervent-lovelace-d6tsd6）。以前：2026-11-16（LP の更新・年内は開発期間として無料。Claude・claude/fervent-lovelace-d6tsd6）。以前：2026-11-16（アプリ全体の見直し ④片づけ。Claude・claude/fervent-lovelace-d6tsd6）。以前：2026-11-15（レシピタブに図鑑。Claude・claude/fervent-lovelace-d6tsd6）。以前：2026-11-15（決定直後のまとめ。Claude・claude/fervent-lovelace-d6tsd6）。以前：2026-11-15（献立タブをしずかに。Claude・claude/fervent-lovelace-d6tsd6）。以前：2026-11-15（アプリ全体の見直し案 `docs/UX_REDESIGN.md`。Claude・claude/fervent-lovelace-d6tsd6）。以前：2026-11-15（無料お試しをサーバーで管理。Claude・claude/laughing-pascal-f8mfkx）。以前：2026-11-15（無料とプラスの出し分けの作り直し・お休み週。Claude・claude/laughing-pascal-f8mfkx）。以前：2026-11-15（今週のレシート。Claude・claude/laughing-pascal-f8mfkx）。以前：2026-11-15（常備品は会話風に。Claude・claude/laughing-pascal-f8mfkx）。以前：2026-11-15（最初の献立の精度：夜ごはんの形・好みに寄せるボタン・全部の日に理由。Claude・claude/laughing-pascal-f8mfkx）。以前：2026-11-15（48品の絵・カードの文章・カード図鑑。Claude・claude/laughing-pascal-f8mfkx）。以前：2026-11-14（最初から入っている48品を作り直し。Claude・claude/laughing-pascal-f8mfkx）。以前：2026-11-14（無料と有料の境界を `docs/FREE_PAID_BOUNDARY.md` に統一。Claude・claude/laughing-pascal-f8mfkx）。以前：2026-11-14（決めた後の献立タブは候補カードを閉じた1行に。Claude・claude/laughing-pascal-f8mfkx）。以前：2026-11-14（献立が始まる前の日にも今夜のおすすめ。Claude・claude/laughing-pascal-f8mfkx）。以前：2026-11-14（候補の料理の種類を80 → 120に・見える量600品・1日の補充 AI 40回。Claude・claude/laughing-pascal-f8mfkx）。以前：2026-11-11（献立トレイを献立タブにまとめる：上の大きな献立カードがトレイ・その下に決定と空にする・候補カード・よはくは画面の下に貼りつけ・図鑑は振り返りタブへ。Claude・claude/relaxed-allen-5utqli）。以前：2026-11-11（献立トレイの使い心地の見直し #239 を公開）。**作業を始める時・終えた時に更新する。**

## いまの目標

ベータ版を実際に使ってもらいながら、「決める → 買う → 作る → また食べたい」のループの使い心地を磨く。
次の大きな山は **深いパーソナライズ → YouTube の取り込みと基本カタログ → 3日／3日＋3日／5日の献立 → 記録と好みの変化**（`docs/PERSONALIZE_PLAN.md`。PR 1〜7 で段階的に）。TikTok・Instagram の新規の自動解析は対象外になった。

## 作業中（担当を1行ずつ。同じファイルを触らない）
Codex：codex/voice-room-links（lp/index.html・版・docs/CURRENT_TASK.md）。45秒PVのナレーション紹介から声の試聴室へ案内。レビュー待ち。

Codex：codex/yohaku-concepts（docs/yohaku/・docs/CURRENT_TASK.md・docs/APP_MAP.md・docs/UI_RULES.md・daily-ui.js・plan-moves.js・styles.css・assets/yohaku/・版・test/lifestyle.test.cjs）。STEP 7確認済み、PR作成前。

Codex：codex/easier-dinner の統合・検証済み、レビュー待ち。Claude（人数換算）、Gemini（匿名集計）の分担作業は完了。

Codex：codex/timecode-evidence で段階3の候補生成を実装済み・レビュー待ち（api/src/analyzer.js・importRecipe.js・recipeCatalog.js・候補根拠検査・api/test・admin/catalog.html・版・docs）。#232公開済み。実動画の評価と費用差額を記録し、本番候補生成は累計500円の残額確認後。根拠の出どころ6種類＋警告タグ・赤枠・要確認件数・根拠文の折りたたみをPR #233へ追加済み。API442件・アプリ475件PASS。375×667・844×390・1440×900の候補表示フィクスチャで確認。実動画の新候補評価は未実施。

Codex：codex/timecode-quality でサバ味噌煮の補完品質調査、矛盾する時刻の成功判定防止、管理画面からレシピを開く導線（api/src/timecode*.js・admin/catalog.html・app.js・daily-ui.js・版・test・docs）。

Codex：codex/admin-mobile-review でiPhone SEの手順点検画面の重なりを修正済み・レビュー待ち（admin/catalog.html・docs）。

Codex：codex/backfill-progress で補完済みフィルターと健康診断の補完進捗を追加済み・レビュー待ち（admin/catalog.html・scripts・workflows・test・docs）。

Codex：codex/admin-hidden-entry で設定の版番号から管理画面への隠し入口を追加済み・レビュー待ち（app.js・styles.css・版関連・docs）。アプリ469件PASS。

状態：作業中／レビュー待ち／実装済み（マージ済み・公開待ち）／公開済み

| 担当 | 状態 | ブランチ | 内容 | 触るファイル |
|---|---|---|---|---|
| Claude：🛒 もう一品（2026-12-13 のユーザーの依頼：決めた献立のほかに作りたい品を、買い物にまとめて足す。最大3品・日は決めない） | レビュー待ち | claude/shop-extras | 買い物タブ「＋ もう一品」・レシピの画面の「いつ？」に「🛒 日は決めない」。材料は今回の買い物リストへ（合算・「＋」の札）・買い物完了で「買ってある」→［✓ 作った］（`state.shopExtras`・同期・サーバーの KEEP_WHEN_MISSING）。アプリ564件・API467件PASS。390×844／1440×900 で確認（APP_MAP §84）。Codex review #286 の1件を修正 | lifestyle.js, daily-ui.js, household.js, app.js, styles.css, api/src/sync.js, 版, test, docs |
| Claude：👥 元のレシピの人数を見せる・直す入口（2026-12-10 のユーザーの依頼：みんなのレシピの登録済みの人数を確かめて直せるように） | レビュー待ち | claude/servings-source | 材料の上に「👥 元のレシピは8人分 … 違う？」→ この家庭だけ直す（1〜8）・⚡️ 運営に知らせる（人数を選んだ状態）・🛠 みんなのレシピを直す（運営の端末だけ。管理画面がそのレシピの材料・人数を開く）。アプリ557件PASS。390×844／1440×900 で確認（APP_MAP §52-14） | daily-ui.js, styles.css, admin/catalog.html, 版, test, docs |
| Claude：🧂 減塩版（2026-12-10 のユーザーの依頼：ボタンひとつで減塩レシピに。ブレストの3案から「進め方の1」＝AI の置き換え案＋決まった表） | 公開済み（#283・塩分を1人分で #284） | claude/low-salt-per-person | 材料の上に「🧂 減塩版にする（✨プラス）」→ スイッチ・−◯%・補い方。分量は「🧂大さじ2/3（動画は大さじ1）」と並べる（料理モードも）。元のレシピは書きかえず差分を `state.lowSalt` に（同期）。AI の案は端末で確かめ、数字はアプリの計算。だめなら決まった表（0円）。`POST /api/low-salt`・同じ動画は使い回し。次の段階は③わが家の減塩モード。アプリ553件・API466件PASS。390×844／844×390／1440×900 で確認（APP_MAP §83） | low-salt.js, daily-ui.js, app.js, plus.js, styles.css, api/src/lowSalt.js, api/src/analyzer.js, api/src/server.js, 版, test, docs |
| Claude：月のページで詰まない（2026-12-10 のユーザーの指摘：ページを見たあと戻れない・URL をコピーできない） | レビュー待ち | claude/month-page-nav | URL は読むだけの欄・📋 コピー（だめなら長押しの案内）・👀 ページを見る＝アプリの中に重ねて開く（‹ 戻る・📤 送る）・ページの上に送る／コピー／ホーム画面のアプリでは「‹ アプリに戻る」。アプリ547件PASS（APP_MAP §82） | table-review.js, styles.css, m/month.js, m/month.css, m/index.html, test/table-review.test.cjs, 版の4か所, docs/* |
| Claude：月のページの絵は YouTube のサムネイルを先に（2026-12-10 のユーザーの判断：「写真ものせる」を選んだ時は自分の写真、選ばない時はサムネイルを自動で） | 公開済み（#281） | claude/month-page-thumb | 端末は動画の ID だけを送り、ページが mqdefault を出す。消えた動画は色鉛筆／アプリの絵へ。SNS 用の画像には使わないまま。アプリ547件・API462件PASS（APP_MAP §82） | table-review.js, m/month.js, m/index.html, api/src/monthPage.js, api/test/monthPage.test.js, test/table-review.test.cjs, 版の4か所, docs/* |
| Claude：月の食卓の専用ページ・作っていない週を消して大きく（2026-12-10 のユーザーの判断：長い文を送りつけない・URL は推測できない文字・写真は選んだ時だけ） | 公開済み（#280。本番で作る・見る・消すを確認） | claude/month-page | 🌐 ページを作る → `m/?id=<16文字>`（カレンダー＋動画のリンクの一覧）・URL を送る／最新にする／公開をやめる・API 3本・プライバシーポリシーに一文。画像は作っていない週の行を消してまん中に大きく。📤 シェアの文は短く。アプリ547件・API462件PASS。390×844／1440×900 で確認（API はモック）（APP_MAP §82） | table-review.js, styles.css, m/*, api/src/monthPage.js, api/src/server.js, api/test/monthPage.test.js, legal/privacy.html, test/table-review.test.cjs, 版の4か所, docs/* |
| Claude：月ごとの振り返りをカレンダーの形で共有（2026-12-09 のユーザーの依頼：レシピを元の動画の URL つきで・絵と料理名が一覧できる形で） | 公開済み（#279） | claude/review-calendar | 📮 レビューの「月」に 📅 カレンダー（日曜始まりの1枚の画像）＋動画のリンクつきのレシピ一覧（投稿の文・コピー）・‹ › で前の月へ。アプリ545件PASS。390×844／1440×900 で確認（APP_MAP §82） | table-review.js, styles.css, test/table-review.test.cjs, 版の4か所, docs/APP_MAP.md, docs/CURRENT_TASK.md |
| Claude：わたしの食卓レビュー（1週・4週・3か月・半年・1年）のブレスト準備（2026-11-23 のユーザーの依頼：バリエーション・栄養・チャレンジを見せて続ける気持ちを上げ、SNS 投稿で新しい人を呼ぶ） | 公開済み（#275。アプリの画面は GitHub Pages の公開の失敗を直すまで未反映） | claude/cool-pasteur-isg2rf | 第3版：自分で選ぶ表紙の一皿＋カフェ風のAIイラスト＋「ひとこと」、数字は1行。YouTube のサムネイルは使わない・試作（500円まで）から始める（ユーザー決定）。暦の月・お試しは合計3枚もユーザー決定。試作24枚を作成（Nano Banana 2.1・1枚 約5.6円・合計 約134円・1枚10〜15秒。料理の再現と料理以外の消去はよい）。絵柄は ③ 色鉛筆 一本に決定（2026-11-24）。段階1を承認（2026-11-24：共通の絵は48品・API を足す・ポリシーに一文・AI の絵は月1,500円まで）→ 実装済み・レビュー待ち（APP_MAP §82）：📮 レビュー（2026年・◯月・今週）・表紙の一皿・ひとこと・1080×1920 の画像と共有・`/api/illust`（お試し合計3枚・月1,500円）・48品の共通の色鉛筆の絵・LP の歓迎の帯・ポリシー。390×844／844×390／1440×900 で確認（API はモック）。本番の API で写真→色鉛筆の絵を1枚確認（18秒・成功）。スマホ実機の共有は未確認 | docs/review/TABLE_REVIEW_BRAINSTORM_AGENDA.md, docs/review/TABLE_REVIEW_BRAINSTORM_COMPARE.md, docs/review/TABLE_REVIEW_BRAINSTORM_CODEX.md, docs/review/TABLE_REVIEW_BRAINSTORM_GEMINI.md, docs/CURRENT_TASK.md, table-review.js, api/src/illust.js, api/src/analyzer.js, api/src/server.js, api/test/illust.test.js, .github/workflows/deploy-api.yml, daily-ui.js, styles.css, assets/illust/*, lp/index.html, lp/styles.css, legal/privacy.html, 版の4か所, test/table-review.test.cjs, test/*（読み込み一覧）, docs/* |
| Claude：GitHub Pages の公開が失敗する（#274・#275。2026-11-24〜） | レビュー待ち | claude/cool-pasteur-isg2rf | 成果物は上がるのに deploy-pages@v4 が見つけられない（Found 0 artifact(s)）。やり直しても同じ。configure-pages v6・upload-pages-artifact v5・deploy-pages v5 に上げる | .github/workflows/pages.yml, docs/CURRENT_TASK.md |
| Claude：足した40の料理名の1週間後の見直し（2026-11-24 のユーザーの判断） | レビュー待ち | claude/laughing-pascal-f8mfkx | 0品・動画の少ない6つを入れ替え（鯛の酒蒸し・さば缶の炒め物・さば缶のトマト煮・豆腐のふわふわ焼き・野菜の肉巻き・小松菜の炒め物）・題名に料理名がそのまま入っていない仲間を言葉の組で見分ける（0円）。40の料理名の作り方 84品 → 約116品（手元の数え直し）。API450件・アプリ533件PASS（APP_MAP §46-11） | api/src/dishes.js, api/src/ideal.js, api/test/refill.test.js, api/test/dishes.test.js, docs/* |
| Claude：LP の「3日分」を選べる日数の言葉に（2026-11-17 のユーザーの判断） | レビュー待ち | claude/fervent-lovelace-d6tsd6 | 「3日分」と言い切らず「次の買い物までの献立」「3日・5日・1週間、わが家のペースで」に（アプリで選べる4つのリズムに合わせる）。APP_MAP §61 | lp/index.html, docs/* |
| Claude：LP の配置を読みやすく（2026-11-17 のユーザーの判断：スマホで見て） | 公開済み（#263。図解2枚も） | claude/fervent-lovelace-d6tsd6 | これまで → リピごちで を2つの箱と矢印に・使い方は 絵 → タブ → 文字・つづけるほどに根拠の1行・動画が集まる／選ぶだけで買い物リストの言葉。図解3枚はユーザーが Nano Banana で作る予定（APP_MAP §61） | lp/index.html, lp/styles.css, test/lp.test.cjs, docs/* |
| Claude：LP にイラスト4枚（2026-11-16・ユーザーが用意した絵） | 公開済み（#261） | claude/fervent-lovelace-d6tsd6 | 「使うと、こう変わる」に これまで／これから の絵・「つくった理由」を父と娘の食卓の絵に・共有した時の絵（OGP）を差し替え（LP とアプリ）。390×844／1280×900／320×700 で横にはみ出さず画像切れなし（APP_MAP §61） | lp/index.html, lp/styles.css, lp/assets/*, index.html, docs/* |
| Claude：買い物の名前をまとめる・いつも代用（2026-11-16 のユーザーの依頼：長ネギとネギ・卵とゆでたまごを手間なくまとめる／みりんは酒と砂糖でいつも代用） | レビュー待ち（#260） | claude/friendly-ptolemy-ydb81w | 買い物リストで同じ物を1行に（辞書 `SHOP_NAMES` 約120行＋かな・切り方・かっこの自動の見分け。実データ1,201種類 → 738種類）・代用／パスの行に「いつもこうする」（次から自動）。アプリ521件PASS、390×844／844×390／1440×900 確認済み（APP_MAP §79）。決めていないこと：めんつゆの濃縮の倍率は別のまま・代用の中身を自分で書く機能はなし | lifestyle.js, daily-ui.js, app.js, cook-mode.js, styles.css, sw.js, index.html, version.json, test/shop-names.test.cjs, test/*（名前の変更に合わせた4件）, docs/* |
| 1本の「読み取り中」で集めを止めない・終わらなかった日も補充（2026-11-26 のユーザーの判断：①と②） | レビュー待ち | claude/nice-shannon-6g1g5m | 11/26 は読み取り中の動画1本で新着集めが止まり、補充も動かず0品。読み取り中の動画は後ろへ回して次へ・一時的なエラーの日も補充は動かす | api/src/trends.js, api/test/trends.test.js, api/test/refill.test.js, .github/workflows/trends.yml, docs/* |
| 理想の12品の30分以上を「取っておく席」→「2品まで」に（2026-11-25 のユーザーの判断：①だけ） | 公開済み（#277） | claude/nice-shannon-6g1g5m | 冷しゃぶが30分以上の席を待って止まっていたため。8品を20分以内で埋めてよい。言葉の追加・待ちの短縮は見送り | api/src/trends.js, api/test/refill.test.js, scripts/ideal-log.cjs, test/ideal-log.test.cjs, docs/* |
| 理想の12品の探し方の点検（2026-11-24 のユーザーの依頼：集まらない4品の原因を見る） | 公開済み（#273） | claude/nice-shannon-6g1g5m | 健康診断に「🔎 理想の12品の探し方」：そろっていない料理の内訳（20分以内／30分以上）・次の言葉・待っている日・最近の検索の見つかった本数と外した理由。0円。原因が分かったら直し方を相談 | api/src/trends.js, api/src/server.js, api/test/refill.test.js, scripts/ideal-log.cjs, test/ideal-log.test.cjs, .github/workflows/trends.yml, docs/* |
| AI の月の回数の上限を1,000 → 1,600回に（2026-11-23 のユーザーの判断：B） | 公開済み（#272） | claude/nice-shannon-6g1g5m | 新着集めが「利用者の分を残す」で止まった（700回に到達）ため。デプロイの設定で `AI_MONTHLY_LIMIT=1600`。円の上限1,000円・利用者の分3割は変えない | .github/workflows/deploy-api.yml, docs/* |
| 健康診断にアプリの目安の人数のカバー率（2026-11-21 のユーザーの依頼） | 公開済み（#271） | claude/nice-shannon-6g1g5m | 「🧪 レシピの品質」に「うち、アプリで目安の人数を出せる」と「アプリで分量を人数に合わせられる（分かっている＋目安）」。0円 | scripts/trends-health.cjs, test/trends-health.test.cjs, docs/* |
| 作れなかった申告と、買ってあった材料（2026-11-20 のユーザーの依頼） | 公開済み（#270） | claude/nice-shannon-6g1g5m | 「◯日の◯◯、作った？」に［作れなかった］。別の日に作る（今日から先へずらす）／材料は残っている（残っている食材へ）／もう使った。アプリ533件PASS、390×844 確認（APP_MAP §81） | plan-moves.js, daily-ui.js, styles.css, sw.js, app.js, index.html, version.json, test/missed-meal.test.cjs, docs/* |
| レシピの画面は材料まで早く（2026-11-20 のユーザーの判断：材料までの表示が邪魔） | 公開済み（#269） | claude/nice-shannon-6g1g5m | 写真を低く・情報を1行・ボタンを1行・材料の見出しに量の −／＋。タグ・むずかしさ・評価・読み直しは閉じた「ℹ️ このレシピについて」へ。アプリ529件PASS、390×844／320×640 で横にはみ出さず（APP_MAP §80-3） | daily-ui.js, styles.css, sw.js, app.js, index.html, version.json, docs/* |
| 食べる量の調整（2026-11-20 のユーザーの判断：一括＋レシピごと・0.25 きざみ） | 公開済み（#268） | claude/nice-shannon-6g1g5m | 設定の食生活に「食べる量 ×0.5〜2.0」、料理・作る画面に料理ごとの −／＋ と「いつもの量に戻す」。買い物リスト・料理モードにも。同期あり。アプリ529件PASS、390×844 確認（APP_MAP §80-2） | app.js, daily-ui.js, styles.css, sw.js, index.html, version.json, test/portion.test.cjs, docs/* |
| 人数の目安・量りやすい数に丸める（2026-11-20 のユーザーの判断「A：目安の人数を出して」＋丸め） | 公開済み（#267） | claude/nice-shannon-6g1g5m | 人数の分からないレシピは主役の材料の量から目安（肉・魚100gで1人分など）。赤い知らせを小さな「目安」の一言に。かけ算した分量は g 10きざみ・大さじ1/2きざみ・卵は1個きざみ。アプリ525件PASS（APP_MAP §80）。次：PR B 食べる量の調整（×0.5〜2.0、まとめて＋レシピごと） | lifestyle.js, app.js, daily-ui.js, styles.css, sw.js, index.html, version.json, test/servings-estimate.test.cjs, test/servings-objection.test.cjs, docs/* |
| 目標に届いている日も理想の12品を休んでいる料理から戻す（2026-11-16 のユーザーの判断） | 公開済み（#258） | claude/nice-shannon-6g1g5m | 理想の12品が8品に足りない時だけ、その数まで0円で戻す | api/src/trends.js, api/test/revive.test.js, docs/* |
| 集まりにくい理想の12品（4品）の探し方の言葉を足す（2026-11-16 のユーザーの判断） | 公開済み（#259） | claude/nice-shannon-6g1g5m | 鮭のムニエル・鮭のホイル焼き・冷しゃぶ・八宝菜に6つずつ。ふだんの言葉を使い切ったら28日待っていた | api/src/ideal.js, api/src/trends.js, api/test/refill.test.js, docs/* |
| レシピの品質を数えて健康診断に出す（2026-11-18 のユーザーの判断：品質に舵を切る。優先順：①材料と分量 ②調理時間 ③食べられないものの判定 ④手順の時刻 ⑤栄養の目安 ⑥手順の読みやすさ） | 公開済み（#265） | claude/nice-shannon-6g1g5m | 「🧪 レシピの品質（新着）」の表（人数不明・分量なし・時間なし・短すぎるかも・手順が少ない など。0円）→ 次：よく献立に入るレシピから直す | scripts/trends-health.cjs, test/trends-health.test.cjs, docs/* |
| 人数の分からないレシピに0円で人数を入れる（2026-11-19 のユーザーの判断） | 公開済み（#266） | claude/nice-shannon-6g1g5m | 取り直した説明文から決まったルールで読む（catalog.fillServings）。残りは品質の表で見て次の手（AI の読み直し・目安の表示など）を相談 | api/src/recipeCatalog.js, api/src/trends.js, api/test/recipeCatalog.test.js, docs/* |
| Claude：LP を短い構成に（2026-11-16 のユーザーの判断：説明が多くて長い・使うとどう変わるかを見せる・使い方を前に・つくった理由は最後に・くわしい話は閉じておく） | 公開済み（#257） | claude/fervent-lovelace-d6tsd6 | 並び：最初の画面 → 使うと、こう変わる（これまで → これから）→ つかいかた → つづけるほど（4行）→ もっと知りたい方へ（閉じた6つ）→ 料金 → 質問 → つくった理由 → 最後のボタン。スマホ縦で 約9,900px → 約5,700px。390×844／1280×900／320×700 で横にはみ出さず画像切れなし（APP_MAP §61） | lp/index.html, lp/styles.css, test/lp.test.cjs, docs/* |
| Claude：LP の更新・年内は無料（2026-11-16 のユーザーの依頼：いまの状態を反映・長く使ってもらう方向・2026年内は開発期間として無料） | 公開済み（#256） | claude/fervent-lovelace-d6tsd6 | LP：「毎晩の『今日なに作ろう？』を、週1回に。」・「2026年12月31日まで、ぜんぶ無料。」・長く使う理由の章（1日目 → 3か月）・つかいかたを今の画面に（決定直後のまとめ・図鑑）・料金の章の言い方・画面の絵を今のアプリから撮り直し。アプリの案内も「開発期間（2026年12月31日まで）」。390×844／1280×900／320×700 で横にはみ出さず画像切れなし（APP_MAP §61・FREE_PAID_BOUNDARY） | lp/index.html, lp/styles.css, lp/assets/*, plus.js, app.js, sw.js, index.html, version.json, docs/* |
| Claude：アプリ全体の見直し ④片づけ（2026-11-15 のユーザーの判断：1番から順に） | 公開済み（#255） | claude/fervent-lovelace-d6tsd6 | 止めてあった下書きトレイのしくみ（`trayDraft`・候補カードの棚・`life-tray-*`）と、そのテスト11件・使わなくなった見た目の指定を取り除いた。画面は変えていない。日付で落ちるテスト1件（お休み週・日曜の夜）を日付固定に。アプリ514件PASS、390×844／844×390／1440×900 で主な画面を確認（APP_MAP §76）。見直しはこれで一区切り | daily-ui.js, app.js, household.js, styles.css, sw.js, index.html, version.json, test/recipe-card-tray.test.cjs, test/plus.test.cjs, docs/* |
| Claude：アプリ全体の見直し ③レシピタブに図鑑（2026-11-15 のユーザーの判断） | 公開済み（#254） | claude/fervent-lovelace-d6tsd6 | レシピタブを「おすすめ／🃏 図鑑 ◯/48／わたしのレシピ」に（図鑑をふりかえりタブから引っ越し）・まだのカードも絵は色つき・いつも3列・カードの裏に「🗓 献立に入れる」・ふりかえりは「🃏 図鑑 ›」の入口だけ。アプリ525件PASS、390×844／844×390／1440×900 確認済み（APP_MAP §78）。最初に開くタブは「おすすめ」のまま（2026-11-16 のユーザーの判断） | app.js, daily-ui.js, styles.css, sw.js, index.html, version.json, test/recipe-card-tray.test.cjs, test/recipe-list.test.cjs, docs/* |
| Claude：アプリ全体の見直し ②決定直後のまとめ（2026-11-15 のユーザーの判断） | 公開済み（#253） | claude/fervent-lovelace-d6tsd6 | 決定を押すと、買い物タブへ飛ばずに献立タブの上へ「◯曜まで、もう考えなくて大丈夫」（決めた料理の写真・使い回し・家にある物・［🛒 買う物◯品を見る］［あとで見る］）。最初の献立の時は招待もここ。アプリ524件PASS、390×844／844×390／1440×900 確認済み（APP_MAP §77）。次：③レシピタブを図鑑に ④片づけ | daily-ui.js, styles.css, app.js, sw.js, index.html, version.json, test/recipe-card-tray.test.cjs, test/shopping-ux.test.cjs, test/first-run.test.cjs, docs/* |
| Claude：アプリ全体の見直し ①献立タブをしずかに（2026-11-15 のユーザーの判断：見直し案の3点とも OK） | 公開済み（#252） | claude/fervent-lovelace-d6tsd6 | 献立タブは献立カードと決定ボタン1つ（下に「🛒 買う物◯品　🧺 使い回し」）・変えるのは「⇄ 変更」（今夜の4皿）だけ・4皿から「📖 レシピの棚から選ぶ」・好みに寄せるは折りたたみ・はじめての画面はまず献立。候補カードの棚は止めた（`TRAY_INLINE=false`）。アプリ524件PASS、390×844／844×390／1440×900 確認済み（APP_MAP §76・`docs/UX_REDESIGN.md`）。次：②決定直後のまとめ ③レシピタブを図鑑に ④片づけ | daily-ui.js, styles.css, app.js, sw.js, index.html, version.json, test/recipe-card-tray.test.cjs, test/first-run.test.cjs, docs/* |
| Claude：無料お試しをサーバーで管理（2026-11-15） | 公開済み（#250） | claude/laughing-pascal-f8mfkx | `/api/plus/status`・`trial/start`・`trial/extend`（ログイン必須・本人ごとに1回・端末で始めた日を30日まで引き継ぐ・延長1回最大2週間）。アプリはログイン時に受け取り、設定に「🎁 無料お試し」と延長ボタン（プレビューの時だけ見える）。API446件・アプリ524件PASS（APP_MAP §75） | api/src/plusTrial.js, api/src/server.js, api/test/plusTrial.test.js, plus.js, account.js, app.js, sw.js, index.html, version.json, test/plus.test.cjs, docs/* |
| Claude：無料とプラスの出し分けの作り直し・お休み週（2026-11-15 のユーザーの判断） | 公開済み（#249） | claude/laughing-pascal-f8mfkx | 止めたまま作り直し（?paywall=1 で確認）：無料＝今夜の1品・明日から先と買い物はチラ見せ・案内は「今日なに作ろう？を週1回に」＋「捨てる食材が週1つ減れば元がとれる」（1食あたりの値段は出さない）・お休み週（4週＝課金を止めて自動で再開／年額＝更新で割引10週分まで・連続3週・1年14週）。アプリ523件PASS、390×844／844×390／1440×900 確認済み（APP_MAP §74・FREE_PAID_BOUNDARY）。残り：お試しのサーバー管理・決済 | plus.js, daily-ui.js, app.js, styles.css, sw.js, index.html, version.json, test/plus.test.cjs, docs/* |
| Claude：今週のレシート（2026-11-15 のユーザーの依頼：使い心地の見直しの⑤） | 公開済み（#248） | claude/laughing-pascal-f8mfkx | ふりかえりタブの上に「🧾 今週のリピごち」（決めた・作った・使い回した食材・また食べたい・図鑑に入った・来週は）。端末の記録を数えるだけで0円。金〜日は今週・月〜木は先週。アプリ523件PASS、390×844／844×390／1440×900 確認済み（APP_MAP §73） | daily-ui.js, styles.css, app.js, sw.js, index.html, version.json, test/first-run.test.cjs, docs/* |
| Claude：常備品は会話風に（2026-11-15 のユーザーの依頼：使い心地の見直しの④） | 公開済み（#247） | claude/laughing-pascal-f8mfkx | 買い物リストの上で、よはくが「家にない物だけ押してね」と調味料・乾物を聞く。押さなかった物は家にある＝常備品として覚えて次から聞かない（元に戻す・あとで）。はじめての5日分で買うもの30品 → 16品。アプリ521件PASS、390×844／844×390／1440×900 確認済み（APP_MAP §72） | daily-ui.js, household.js, styles.css, app.js, sw.js, index.html, version.json, test/first-run.test.cjs, docs/* |
| Claude：最初の献立の精度（2026-11-15 のユーザーの依頼：使い心地の見直しの②） | 公開済み（#246） | claude/laughing-pascal-f8mfkx | 初回設定に「いつもの夜ごはんの形」（8画面に・途中の人の移し替え funnelV 4）・最初の献立のカードと設定に「好みに寄せる」ボタン6つ（押すと決めていない日をその場で組み直す）・全部の日に理由（写真の札も空にしない）。アプリ520件PASS、390×844／844×390／1440×900 確認済み（APP_MAP §19・§71） | lifestyle.js, daily-ui.js, app.js, styles.css, sw.js, index.html, version.json, test/first-run.test.cjs, test/lifestyle.test.cjs, docs/* |
| Claude：最初から入っている48品を作り直す（2026-11-14 のユーザーの判断：動画ありを推し気味・今どき風・リアルに食べているもの） | 公開済み（#245） | claude/laughing-pascal-f8mfkx | starter-51〜98 を追加（動画と同じ料理名・おかず28・小麦なし14品）。以前の48品は引退（関わりのある家庭だけ出す）。一覧で同じ料理名を1枚にまとめて動画を表に・詳しい画面に「🎬 動画の作り方を見る」。2026-11-15：絵48枚（Midjourney の画風B）・カードの文章（No.・6章・表のひとこと・裏の5つの見出し）・図鑑を48品に固定（◯/48・章・ランク・対象外・番外）。アプリ517件PASS、390×844／844×390／1440×900 確認済み（APP_MAP §69・§70） | starter-recipes.js, lifestyle.js, daily-ui.js, app.js, discover.js, household.js, styles.css, sw.js, index.html, version.json, scripts/catalog-coverage.cjs, test/*, docs/* |
| Claude：無料と有料の境界の資料を統一（2026-11-14 のユーザーの判断） | 公開済み（#244） | claude/laughing-pascal-f8mfkx | 正本を `docs/FREE_PAID_BOUNDARY.md` に。無料＝毎日の今夜1品／プラス＝まとめ献立・まとめ買い物・使い回し／通知・定番フォルダ・家族で共有は無料／4週600円・年6,000円／お試しは半端な日＋2週間・延長1回／お休み週あり。LP の「正式版のプラン内容」も合わせた。プログラム（`plus.js`）は変えていない | docs/FREE_PAID_BOUNDARY.md, docs/PRODUCT.md, docs/PERSONALIZE_PLAN.md, docs/APP_MAP.md, docs/DAILY_UX.md, docs/CURRENT_TASK.md, lp/index.html |
| Claude：決めた後の献立タブを短く（2026-11-14 のユーザーの依頼：使い心地の見直しの⑦） | 公開済み（#243） | claude/laughing-pascal-f8mfkx | 全部の日が決定済みなら、候補カードを「🃏 ほかの候補を見る」の1行に（選び直す・似た皿・押した時に開く／閉じる・決定・タブ切り替えで閉じる）。アプリ514件PASS、390×844／844×390／1440×900 確認済み（APP_MAP §67-1-4） | daily-ui.js, styles.css, app.js, sw.js, index.html, version.json, test/recipe-card-tray.test.cjs, docs/* |
| Claude：献立が始まる前の日の「今夜のおすすめ」（2026-11-14 のユーザーの依頼：使い心地の見直しの③） | 公開済み（#242） | claude/laughing-pascal-f8mfkx | 作る日でない日・夜遅くに始めた人にも、今日タブに今夜の一品（買い足しの少ない料理から・［これにする］［⇄ ほかの一皿］・リズムは動かさない・決めた後は買い足す物を表示）。アプリ513件PASS、390×844／844×390／1440×900 確認済み（APP_MAP §68） | daily-ui.js, styles.css, app.js, sw.js, index.html, version.json, test/first-run.test.cjs, docs/* |
| Claude：候補の料理の種類を増やす（2026-11-14 のユーザーの判断） | 公開済み（#241） | claude/laughing-pascal-f8mfkx | 料理名を40足して親料理80 → 120（魚・卵豆腐・野菜が主役・さっぱり）・見える量400 → 600品・1日の補充 AI 25 → 40回（料理15 → 24品）。月の予算1,000円は変えない。API443件・アプリ510件PASS（APP_MAP §46-10） | api/src/dishes.js, api/src/ideal.js, api/src/trends.js, api/test/refill.test.js, api/test/dishes.test.js, scripts/trends-health.cjs, test/trends-health.test.cjs, admin/catalog.html, admin/help.html, .github/workflows/trends.yml, docs/* |
| Claude：献立トレイを献立タブにまとめる（2026-11-11 のユーザーの判断） | レビュー待ち | claude/relaxed-allen-5utqli | 上の大きな献立カードがトレイ（🔄 選び直す）・その下に決定と空にする・候補カード・よはくは画面の下に貼りつけて考える演出・図鑑は振り返りタブの「🃏 図鑑」（APP_MAP §67-1-3） | daily-ui.js, styles.css, app.js, sw.js, index.html, version.json, test/recipe-card-tray.test.cjs, docs/* |
| Claude：献立トレイの使い心地の見直し（2026-11-11 のユーザーの依頼） | 公開済み（#239） | claude/relaxed-allen-5utqli | 理由の札を写真に重ねず同じ理由はよはくが1回だけ言う・よはくの吹き出しを1文字ずつ・開いた直後に1.5秒「考える」演出・カードに味の札と3つの数字（作った・技・材料）と作り手・「裏面」ボタンをなくす（APP_MAP §67-1-2） | daily-ui.js, styles.css, app.js, sw.js, index.html, version.json, test/recipe-card-tray.test.cjs, docs/* |
| 献立トレイ（3枠）＋レシピカードの段階公開改修（Claude・Codex レビュー対応） | 公開済み（#238） | feat/recipe-card-tray | `docs/review/RECIPE_CARD_TRAY_REVIEW2.md`, `REVIEW3.md` および PR #238 指摘対応：①bindSwapSheet で最前面の .rc-flip-overlay / .rc-get-overlay を優先してフォーカス・Tab トラップ対象とする②syncTrayAfterConflictResolution で planSnapshot を trayBasePlan に保存し samePlan が true を維持（不要な再衝突ダイアログ防止）③1/2袋（100g）等のかっこ内数値を具体的な重量として優先抽出④油揚げ・厚揚げと油類の厳格照合⑤未計算材料（砂糖・マヨ・牛乳等）の一貫した不明・判明分小計化⑥最後の競合解決後の下書き保護⑦確定済み・同一料理の日のリスト戻り防止⑧空スロット時の決定ボタン非表示⑨希釈スープと顆粒素の峻別・純粋油kcal・異常値キャップ⑩閲覧者の全「作った」ボタン非表示化⑪全材料キー・全評価シグネチャによるキャッシュ更新・破棄の完全化⑫競合解決時の c.local 優先＆他の日の下書き保持⑬対象日リスト固定と確定前バリデーション⑭Escapeキーのトレイ内フォーカス復帰⑮カードGET演出の3回目上限⑯CSSフォントサイズ11px未満の根絶⑰かっこ内のkg単位（0.5kg→500g）・空白入り範囲（100 〜 150g）抽出と不正分量（0g, -100g, 1/0g, -100〜200g）のinvalid判定。アプリ505件PASS、API442件PASS、375×667／390×844／844×390／1440×900 確認済み。APP_MAP §7, §67 | daily-ui.js, app.js, household.js, styles.css, index.html, sw.js, version.json, test/recipe-card-tray.test.cjs, docs/* |
| Codex：手順の時刻90%に向けた補完 | レビュー待ち | codex/timecode-coverage | 50本の読み取り調査済み（0円）。欠損のみ補完・固定50本の試験／継続モード・累計500円の予算つき定期処理を実装。API430件・アプリ469件PASS。PR #227の自動レビュー1件（補完の版更新による再試行制限の抜け）を回帰テストつきで修正。有料実測は公開・設定後。docs/review/TIMECODE_COMPLETION_REVIEW.md | api/src/timecode*.js, api/src/server.js, api/src/analyzer.js, api/src/recipeCatalog.js, api/test/*, discover.js, admin/catalog.html, app.js, sw.js, index.html, version.json, scripts/timecode-audit.mjs, .github/workflows/timecode-backfill.yml, docs/* |
| 毎朝の健康診断に手順の時刻のカバー率（2026-11-04 のユーザーの依頼） | レビュー待ち | claude/nice-shannon-6g1g5m | `GET /api/trends/timecodes`（数だけ・0円）と健康診断の「⏱ 手順の時刻（新着）」の表。毎日17時ごろ（16:49）に健康診断を読んで報告する予定の作業 | api/src/server.js, scripts/trends-health.cjs, .github/workflows/trends.yml, api/test/adminSpeed.test.js, test/trends-health.test.cjs, docs/* |
| Claude：「📚 レシピ・親」（レシピ一覧と親の料理名をまとめる）と手順の時刻の全体像（2026-11-03 のユーザーの依頼） | レビュー待ち | claude/confident-volta-1giltr | 親1つが1行の縦をそろえた表（見出しで並べ替え・押すと子のレシピ）・各レシピの⏱ 時刻（n/手順・出どころ）・進み具合に手順の時刻の全体像（APP_MAP §48-5） | admin/catalog.html, admin/help.html, api/src/server.js, api/src/trends.js, api/test/adminSpeed.test.js, test/admin-home.test.cjs, docs/APP_MAP.md, docs/CURRENT_TASK.md |
| Claude：管理画面の並びの整理と「🎯 進み具合」（2026-11-03 のユーザーの依頼：確認の優先順で並べ直し、優先度の高いレシピを積み上げられているか判断できるように） | 公開済み（#224） | claude/confident-volta-1giltr | タブを毎日見る順に・🎯 進み具合（目標の数字・いま確認すること・理想の12品・分野の割合・次に補充される親）・レシピ一覧の並べ方としぼりこみ・そろい／残り日数の表示（APP_MAP §48-4） | admin/catalog.html, admin/help.html, api/src/trends.js, api/test/refill.test.js, test/admin-home.test.cjs, docs/APP_MAP.md, docs/CURRENT_TASK.md |
| Claude：管理画面の読み込みを速くする（2026-11-03 のユーザーの依頼：レシピ一覧が出るまで遅い） | 公開済み（#223） | claude/confident-volta-1giltr | ①保存場所の読み出しを20件ずつ同時に（レシピ一覧・品ぞろえ）②レシピ一覧などを最初から読み始める③品ぞろえの同意は1回だけ読む。Claude のコードレビュー7件も対応（新着の一覧も同時に読む・3か所で1回に・集めるのデータも同時に・読み込み中の表示・テスト）。中身・順番は同じ。キャッシュは様子を見てから（APP_MAP §48-2） | api/src/server.js, api/src/trends.js, api/src/mapLimit.js, api/src/creators.js, admin/catalog.html, api/test/adminSpeed.test.js, docs/APP_MAP.md, docs/CURRENT_TASK.md |
| Claude：レビュー（2026-11-03・#185以降の26件）で見つかった6件の修正 | レビュー待ち | claude/focused-ramanujan-gnx6jq | ①LPの「2秒で同期」を実態（開いていれば15秒ほど）に ②管理画面のレシピ：未保存をタブごとに持ち、片方を保存してももう片方の入力を残す ③料理の画面の代用・パスはその日・その料理の買い物の印だけ ④代用・パスの取り消しで次回用の記憶も戻す（`clear`） ⑤古い版が送らない項目（`itemPrefs`・`pantryMeta`・`shopUndone`）をサーバーが残す ⑥「買い物前に戻す」を `shopUndone` で同期 | lp/index.html, admin/catalog.html, cook-mode.js, daily-ui.js, household.js, app.js, sw.js, index.html, version.json, api/src/sync.js, api/test/sync.test.js, test/review-2026-11-03.test.cjs, test/admin-recipe-ui.test.cjs, docs/* |
| 買い物・常備品UXの再デザインと不具合改修（献立と同一タブUI・買い物完了後のリスト保持・新規献立反映修正・Gmail風横スワイプ・常備品1行圧縮＆デフォルト賞味期限周期・スーパー売場分類） | 公開済み（#221） | feat/shopping-ux-polish | 実機確認フィードバック対応：①献立の `.plan-dots` とタブ・ブロック定義を完全統一 ②買い物完了後も購入済み/買い物前が明確なリスト表示 ③新規献立が買い物リストに反映されない不具合修正 ④指追従のGmail風物理横スワイプ＆右ボタン押下修正 ⑤常備品1行スリム化・`ⓘ`格納・デフォルト賞味期限周期 ⑥スーパー売場ベースの調味料・食材分類再整理 | aisles.js, lifestyle.js, daily-ui.js, household.js, app.js, styles.css, sw.js, index.html, version.json, test/shopping-ux.test.cjs, docs/* |
| 新着集めの健康診断の誤った赤・休んでいる料理の戻す順（2026-11-03 のユーザーの判断） | レビュー待ち | claude/nice-shannon-6g1g5m | 補充が1日の AI 25回に届いた時の理由を `ai_today` に（「月の予算」と出て赤になっていた）・休んでいる料理は理想の12品→足りない分野→ほかの順に戻す | api/src/trends.js, scripts/trends-health.cjs, api/test/refill.test.js, api/test/revive.test.js, test/trends-health.test.cjs, docs/* |
| 買い物タブUX最適化（前回/今回/次回タブ・次回合算・スワイプ代用/パス＆リピート記憶・曜日バッジ・常備品カテゴリと周期アラート） | 公開済み（#219） | feat/shopping-ux-redesign | ユーザーの依頼：3日分デフォルト＆前回/今回/次回タブ、次回分まとめ買い結合、左右スワイプ操作（代用/パス）とリピート記憶、料理写真を曜日バッジ化、主食確認を常備品に統合、上部常備品ボタン（今回使う品数表示）、常備品自動カテゴリ分け・周期アラート・1タップ買い足し。APP_MAP §62 | lifestyle.js, daily-ui.js, household.js, app.js, cook-mode.js, styles.css, sw.js, index.html, version.json, test/shopping-ux.test.cjs, docs/* |
| 管理画面のレシピ修正・確認ダイアログのUI再構築（動画常時表示・左右2カラム・手順と時刻の統合編集） | 公開済み（#218） | feat/admin-recipe-dialog-redesign | ユーザーの依頼：動画と手順を常時同時に見比べながら修正・確認できるよう、2カラム（スマホは上部固定）＋3タブ（手順と時刻／材料・人数／AI作り直し・その他）へ再構築。手順の文と時刻の統合編集・リアルタイム再生連動・動画位置維持。APP_MAP §52-13 | admin/catalog.html, test/admin-recipe-ui.test.cjs, docs/APP_MAP.md, docs/CURRENT_TASK.md |
| Claude：「⚡️ 異議あり」の運営への知らせ（アプリの通知）・運営が材料・人数を直す画面 | 公開済み（#217） | claude/youtube-captions-recipe-generation-s6h6r5 | 2026-11-02 のユーザーの判断：知らせはアプリの通知（設定の「🛠 運営の方へ」で端末を登録・15分に1回にまとめる）。管理画面のレシピで材料・分量・元の人数を直す（版が変わり端末にも届く・読み直しでも引き継ぐ）。APP_MAP §52-12 | push.js, app.js, discover.js, styles.css, api/src/push.js, api/src/server.js, api/src/recipeCatalog.js, api/src/importRecipe.js, admin/catalog.html, sw.js, index.html, version.json, test/servings-objection.test.cjs, api/test/*, docs/* |
| Claude：元の人数を手で決めても未確認が出続ける・「手動で設定」と「⚡️ 異議あり」（レシピ全体・画面の上の段）＋ Gemini review #215 の4点 | 公開済み（#216） | claude/youtube-captions-recipe-generation-s6h6r5 | 2026-11-02：作る画面（献立の写し）に人数が届かない・新しい版で「不明」に戻るのを直す。バナーでその場で人数を選ぶ・手動の印・construction2nd をまねた「⚡️ 異議あり」（運営の管理画面で見る）。APP_MAP §52-11 | daily-ui.js, plus.js, discover.js, app.js, styles.css, api/src/feedback.js, api/src/server.js, admin/catalog.html, sw.js, index.html, version.json, test/servings-objection.test.cjs, api/test/feedback.test.js, docs/* |
| Claude：作り方の更新の判断を単純に・「最新の作り方を読み込む」・版と状態の確かめ | 公開済み（#215） | claude/youtube-captions-recipe-generation-s6h6r5 | 2026-11-01：#214 の公開後も 10/31 の作る画面が10工程のまま。相談書を Gemini に見てもらい、その答えで直す（Codex は利用上限）。日付で外さない・日時の比べをやめる・このままにする・押せば最新・URL取り込みの目印・設定で版の確かめと状態のコピー。APP_MAP §52-10 | discover.js, daily-ui.js, app.js, styles.css, sw.js, index.html, version.json, test/recipe-latest.test.cjs, docs/* |
| レシピ再生成の採用判定強化と時刻検証の厳格化（Codex追加レビュー6点対応） | 公開済み（#207） | fix/recipe-quality-and-verification | ①読み直しで既存の有効時刻が全損する候補の拒否（`reread_lost_timecodes`）②工程削減時の時間・数値乖離の機械的検出③AIに見せていない範囲（clipSeconds）の時刻の無効化④キャッシュされた異常時刻（尺外）の読み出し時クランプ⑤管理再解析での字幕部分成功（過半数未満）時の動画解析フォールバック⑥料理モード（cook-mode.js）での密集架空按分の停止⑦進捗保存のタイムアウト保護 | api/src/importRecipe.js, recipeCatalog.js, timecodes.js, cook-mode.js, api/test/*, test/*, docs/CURRENT_TASK.md |
| 管理画面の文法エラー修正と構文テスト追加 | 公開済み（#206） | fix/admin-syntax-error | PR #205 の履歴 join に含まれていた実改行による構文エラーを修正。管理 HTML 内の全インラインスクリプトを検査するテストを追加し、遅延ポーリングによる完了表示の上書きも防止 | admin/catalog.html, test/admin-syntax.test.cjs, docs/CURRENT_TASK.md |
| 管理画面の読み直しの処理段階表示（5段階：素材取得／調理ブロック整理／字幕・章と照合／品質確認／保存） | 作業中 | feat/admin-reread-progress | サーバーが保存先（`reread-progress/<id>`）に実際の段階を残し、管理画面が2秒おきに見て「3/5 字幕・章と照合中｜…｜経過42秒」と表示。AI内部の進み具合は分からないので「AI応答待ち」と出す。終了時は 完了／前の結果を残した／競合／失敗 を区別 | api/src/importRecipe.js, recipeCatalog.js, server.js, admin/catalog.html, api/test/*, docs/CURRENT_TASK.md |
| 動画のタイミングとレシピがずれる問題の修正（架空補間の停止・管理画面の読み直し経路の統一） | 公開済み（#201。Codex は2回目のレビュー途中で上限停止＝最終 commit は未レビュー） | fix/no-fake-times-admin-reread | ①動画の長さを超える／順番が逆の時刻は「不明（null）」にし、文字数からの補間はしない（`refineStepTimes` は `interpolate:true` の時だけ補間）②管理画面「手順と時刻を自動生成」が動画由来レシピでも動く（409 をやめる）③字幕ハイブリッドで工程が減っても採用（説明欄の半分未満の時だけ拒否）④管理の「動画から探し直す」はまず字幕と照合⑤字幕結果が、動画の長さを超えた古い誤時刻のせいで拒否されない。**未対応（次のPR）**：管理画面の処理段階表示（5段階）・料理モードの独立した開始/終了位置・作業ブロックの安定ID | api/src/timecodeCheck.js, timecodes.js, recipeCatalog.js, importRecipe.js, admin/catalog.html, api/test/*, docs/CURRENT_TASK.md |
| 料理モードのタイムコード調整UIのチップ式切り替え（開始・終了両対応） | 作業中 | feat/cook-mode-timecode-chips | 料理モード内のタイムコード表示（`🔁 0:50 〜 1:55`）をチップ式ボタン化し、タップで開始／終了位置を選択して「⏪ -5秒」「📍 ここ」「+5秒 ⏩」で微調整可能に改善。逆転防止クランプと音声「ここを終わりに」「ここまで」にも対応 | cook-mode.js, styles.css, test/timecode-accuracy.test.cjs, docs/CURRENT_TASK.md |
| 読み直し（reread）の字幕ハイブリッド対応と管理画面ボタンの一本化 | 公開済み（#198） | fix/hybrid-reread-budget-fallback | 1回のレシピ取り込み・読み直しでgate()とimportRecipeの2重予算予約によりハイブリッド生成がブロックされる問題を解消。管理画面reread時の確実な実行とエラーログ可視化、管理画面のレシピ修正ボタン（4つ）を「手順と時刻を自動生成（説明欄＋字幕）」へ一本化 | api/src/importRecipe.js, api/src/recipeCatalog.js, api/src/server.js, admin/catalog.html, api/test/importRecipe.test.js, api/test/reread.test.js, docs/CURRENT_TASK.md |
| 好きな味の質問を一本化（1：料理名の写真＋3：行動から学ぶ） | 公開済み（#184。次：そろったら需要に合わせて集める） | claude/nice-shannon-6g1g5m | 理想の12品の補充（#182・#183 公開済み）→ **写真12枚の画面**（ごはん方針の③と詳しい設定の「好み」・同じ答え）・選んだ料理＋10／主役・系統・味＋3・以前の答えから先に選んでおく・記録からの提案に中華・洋風・卵豆腐 → 次：そろったら需要に合わせて集める | taste.js, taste-ui.js, lifestyle.js, profile-talk.js, talk-ui.js, daily-ui.js, cook-type.js, scripts/catalog-taste.cjs, styles.css, test/dish-picks.test.cjs, test/profile-talk.test.cjs, test/lifestyle.test.cjs, app.js, sw.js, index.html, version.json, docs/* |
| レシピタブの整理（2026-10-28 のユーザーの判断：初めての人がすぐ使える・案①〜⑤） | 公開済み（#186・#187） | claude/nice-shannon-6g1g5m | 料理の画面に「🗓 献立に入れる」（#186）・一覧の整理（#187） | — |
| 管理者・編集者・閲覧者の見えるものの整理（2026-10-29 のユーザーの判断） | レビュー待ち | claude/nice-shannon-6g1g5m | 🙋 は閲覧者だけ・「リクエストを受け付ける」は閲覧者がいる時だけ・閲覧者のレシピタブの文言と定番づくり・使われていない古い部品を削除・共有中は「わが家のレシピ」 | household.js, app.js, test/roles-ui.test.cjs, sw.js, index.html, version.json, docs/* |
| 音声操作の案内表記を実態に合わせて修正 | レビュー待ち | fix/cook-voice-privacy-notice | 料理モードの音声操作説明を「リピごちサーバーに音声は送信・保存されない」実態表記に改め、processLocally優先指定を追加 | cook-mode.js, docs/APP_MAP.md, test/cook-voice.test.cjs, app.js, sw.js, version.json, index.html, docs/CURRENT_TASK.md |
| 新着集めの費用の見積もりを実測に合わせる（2026-10-29 のユーザーの依頼：管理画面 985円・Google Cloud の請求 634円） | レビュー済み・公開はユーザーの判断で保留（#192） | claude/gallant-cannon-179lc9 | 1回の単価を実測のトークン数から自動で合わせる（APP_MAP §46-9）。Google Cloud の SKU ごとの内訳と照らし合わせ済み（AI は約508円・単価の計算は請求とほぼ同じ）。`AI_MONTHLY_LIMIT`（1,000回）は今のまま（2026-10-29 のユーザーの判断） | api/src/trends.js, api/src/server.js, api/test/costCalibrate.test.js, admin/catalog.html, scripts/trends-health.cjs, docs/APP_MAP.md, docs/CURRENT_TASK.md |

## 次のタスク（上から優先・`docs/PERSONALIZE_PLAN.md` §13）


1. **PR 2**：2a（初回設定の整理）は公開済み（#99）。2b（深掘り・「変えるなら？」・方針の見える化）は公開済み（#100）。2c（共有範囲・家族の方針を献立に・晩ごはんタイプを方針の画面から）は公開済み（#101）。サーバーAIをつなぐなら `ProfileTalk.fromAi` の検査・予算・回数・時間切れ
2. **PR 3：YouTube の取り込み・投稿者管理・公開カタログの基盤**（確認フロー・出典・状態と権限・掲載申請・API情報の更新・一覧GETで有料AIを動かさない）。進み具合：#96（掲載停止の2段階）・#98（本人確認・参加申請・承認画面）・#97（新着の集める／見せる）・#102（手順の時刻の予算）・#103（YouTube の情報の後片付け）・#104（修正依頼・動画単位の停止）・#105（取り込みの理由・埋め込み不可）公開済み。残り：同意を実際のカタログの公開に使うこと（PR 4 とあわせて）
3. **PR 4：基本ストック管理と新着配信**（不足カテゴリの確認・日次ジョブ・排他・予算・取り消し。100品の存在を偽装しない）。4a（品ぞろえの棚卸し）は公開済み（#114）。4b（採用率・残す・費用の上限）は公開済み（#116）。新着の手動の一括収集（初期投資）は公開済み（#117。運営が admin/catalog.html で100円ずつ押す）。次は 4c（残す基準）
4. **PR 5：3日／3日＋3日／5日と買い物**（旧データ互換・人数や予定の変更・購入済みの保持・候補不足で条件をゆるめない）。5a（リズムと曜日を選べる）は公開済み（#106）。5b（後半の組み直し・入れ替えの品名の差分）は公開済み（#107）。5c で保存できる日数・人数の変更と買った分
5. **PR 6：記録と好みの変化**（カレンダー・定番・根拠つきの理解の更新・方針の版 `snapshots` と再調理の導線）。6a（記録の画面の事実・もう一度、献立に入れる・わが家の定番）は公開済み（#109）。6b（方針と最近の評価を比べ、根拠つきで「〜を増やしますか？」）も公開済み（#110）。6c（記録のカレンダー・再調理の計測）も公開済み（#113）。PR 6 は完了
6. **PR 7：試用権限・計測・公開前検証**（14/28日・サーバーで期間を管理・無料に戻っても記録は使える。本番の価格・決済・`GATING_LIVE` は別の判断）
7. **短時間（10分以内）のレシピを増やす**（2026-10-27 のユーザーの判断）：1回目（2026-10-29）で最初からのレシピに10分以内の10品を足し、1人・平日10分以内の候補は8品→18品（肉0→5・野菜が主役0→2・卵豆腐3→6、パンの夜ごはん0→1）。料理の絵も手描き風イラストで用意（2026-10-29）。残り：魚・野菜が主役の11〜30分、卵・乳・小麦なしの2週間ぶん（8品）
8. **新着を28日で十分な量に保つ**（2026-10-28 のユーザーの判断。予算は月1,000円のまま増やさない。APP_MAP §46-7・§46-8）：① 止まったら気づける健康診断（#171 公開済み）→ ②③④（#172 公開済み：予算を月末まで均等に・利用者の分を3割残す／毎日の新着集めにも AI の前の0円のふるい／28日を過ぎた料理を休ませ、0円でもう一度並べる。「28日だけ見せる」自主ルールはユーザーの判断で見直した）。#171 の公開後の手動実行で、見えている新着は466品・7日以内に消えるのが344品と分かった。2026-10-18〜27 は AI の利用枠で0品が続いた（実行記録の `paused: ai_budget`・今月985円/1,000円）。収集と利用者の読み取りが同じ月1,000回の枠を使うので、利用者の YouTube 読み取りも止まっていた可能性がある（未確認）
9. 初回の体験の見直し（2026-10-28 のユーザーの判断）：献立は1日1品のまま／いつから始めるか（今夜・明日）を選んでもらう（17時ごろまでなら今夜も）／オンボーディングは少ない質問で魅力的な献立を出し、あとから段階的に質問して精度を上げる。→ 7画面・今夜から／明日から（#174 公開済み・APP_MAP §19）。料理の腕前の見直し（#175 公開済み・APP_MAP §18）。ごはん方針の見直し A〜D（#176 公開済み・APP_MAP §37）。**次：E**＝好きな味の決め方の一本化（2026-10-28 のユーザーの判断：既存の質問を流用せず、集まったレシピを基準にゼロから。切り口「1 料理名の写真で選ぶ」＋「3 行動から学ぶ」）。今の3か所（ごはん方針の「よく食べたい味は？」・詳しい設定の写真8品・お店からのジャンルの推し量り）はやめる。① 0円で数える（#180）→ 見分け方の修正（#181）→ 理想の12品へ優先して補充（#182・#183 公開済み）→ **写真12枚の画面・加点・移し替え（レビュー待ち・APP_MAP §37）** → そろったら需要に合わせて集める（11月中旬以降）
10. 以前からの小さめ：使われ方の数字の報告（`/api/admin/usage`）／料理モードの声の操作（Android・Safari）／複数の料理の同時調理

## 有料でも続けたくなる使い心地の見直し（2026-11-13〜14 のユーザーとの相談 → 2026-11-15 までにひととおり実装）

**2026-11-16 時点のまとめ**：①〜⑧はひととおり実装・公開した。②最初の献立の精度（#246・APP_MAP §71）／③今夜の1品（#242・§68）／④常備品は会話風に（#247・§72）／⑤今週のレシート（#248・§73）／①⑥⑧無料とプラスの出し分け・お休み週・見せ方（#249・§74）とお試しのサーバー管理（#250・§75）／⑦献立タブ（#243、その後 #252 で作り直し）。**決済（Stripe）は課金の合格ラインまで保留**（`docs/FREE_PAID_BOUNDARY.md`）。⑧の「1食あたり約30円」は2026-11-15 のユーザーの判断で使わない（下の記録は当時のまま）。残り：足した40種類の料理名の見直し（2026-11-24 に実施。APP_MAP §46-11）・カードの裏の「💡 豆知識」12枚をユーザーが確かめる


献立を決める人の目線で、週150円でも続けられるかを見直した。**合意したもの**と**方向だけ話したもの**を分けて残す。

- 合意：③ 入れた当日に「今夜の1品」が決まるようにする（作る日でない日・夜遅くに始めると、最初の献立まで今夜と週末が空く）→ **実装した（APP_MAP §68・上の「作業中」の行）**／⑦ 献立タブの情報を減らす → **決定後は候補を閉じる、を実装した（APP_MAP §67-1-4）**。候補カードの札を絞る案は、2026-11-11 のユーザーの判断（§67-1-2：カードの表に図鑑らしい情報）と食い違うので見送り。「今回／次回が両方見えている」は Claude の読み違い（ページの切り替えで、見えているのは片方）／⑧ 価格は「1食あたり約30円」と実際の請求額を並べる・案内は献立がひと回り終わった直後
- 方向だけ（ユーザーの希望＋Claude の案。決めていない）：① 無料は「今夜の1品」・プラスは「まとめて決める」。お試し期間で買い物2回分を体感してもらう（§26 の「半端な日＋2週間」を活かす）／② 最初の献立の精度を上げる（質問を増やしてもよい。案：「夜ごはんの形」などを2〜3個足し、残りは献立を見せて「主食ものが多い」などで直す）／④ 常備品は会話風に（案：最初の買い物リストの直前に、よはくが聞いて「家にない物」だけ押す）／⑤ 「今週のレシート」（端末の記録を数えるだけ・0円）／⑥ お休み週（年額はクーポンをためる案と、期限を1週間のばす案）
- 資料の食い違い → **2026-11-14 に統一した**（正本は `docs/FREE_PAID_BOUNDARY.md`）。①は決定（無料＝毎日の今夜1品・プラス＝まとめて決める・通知／定番フォルダ／家族で共有は無料）、⑥のお休み週も「設ける」と決定（方式は未定）。残り：`plus.js` の作り直し（以前の週3日ロックのまま。決済を動かす前に）
- 候補の数：本番は足りていた（新着415品＋最初の48品）。足りないのは料理の種類と分野 → 上の「作業中」の行で対応

## 最近終わったこと（新しい順）
- 2026-12-27（gemini/lp-step4-repeat・公開前）：LPつかいかた④を「図鑑」から「また提案」（好きな料理をちょうどいい頃に理由つきでまたおすすめ・実画面 `screen-repeat.webp`）へ変更（APP_MAP §61）。
- 2026-12-26（codex/lp-art・#304 公開済み）：LPの料理写真を明るい木の食卓×自然光の家庭料理写真へ刷新（豚こまの生姜焼き・麻婆豆腐・トマト卵うどん・ツナトマトパスタ・鮭としめじの丼・親子丼の6種＋3日分の献立例＋共有画像 `ogp-dinner.jpg`。APP_MAP §61）。
- 2026-12-26 Codex codex/veo-clips 管理動画 #302 公開確認済み。Geminiで冒頭と見せ場を作り、実画面録画と合成する制作端末用スクリプトを追加。生成APIの実行は未確認。
- 2026-12-26 Codex `codex/video-board`（20261226-video-board・#302公開済み）管理画面の動画タブにLP解説とショート3本の字幕版を登録。順番に再生・個別保存。SNS投稿なし。
- 2026-12-20 Codex（codex/lp-renew、公開前）：LP刷新。献立・買い物から食後の体験と月の食卓へ（APP_MAP §61）。アプリ584件成功。320×568・390×844・844×390・1440×900で確認。LPのみ版を更新。


- 2026-12-20 Codex・codex/ops-alerts（レビュー待ち）：費用と自動補充の警告。端末ごとに任意登録。実機への送信は未実施。

- 2026-12-20 Codex・codex/admin-ux（#293 公開済み）：管理画面の固定メニュー、未対応の報告の優先表示、検索復元と表示順での連続点検。

- 2026-12-20 Codex・codex/weekly-review（#292 公開済み）：週次レポートと確認先の提案。10台・5ポイントを暫定基準に、運用後に見直す。

- 2026-12-20 Codex・codex/dish-review（#291 公開済み）：任意参加の「また食べたい率」と管理画面の点検候補。公開後に集計件数を見て基準を再検討。

- 2026-12-20 Codex・codex/first-week（#290 公開済み）：成長・費用に初週の行動、再利用、献立決定後の調理未記録を追加。

- 2026-12-20 Codex・codex/admin-growth（#289 マージ済み）：管理ホーム、週次の成長と費用、利用者の声、料理の点検候補。

- アプリ全体の見直し（#252〜#255、公開済み。全体の案は `docs/UX_REDESIGN.md`）：①献立タブをしずかに（決定ボタン1つ・変えるのは「⇄ 変更」だけ。APP_MAP §76）②決定直後のまとめ「もう考えなくて大丈夫」（§77）③レシピタブに図鑑（おすすめ／🃏 図鑑／わたしのレシピ。§78）④使わなくなった下書きトレイのしくみの片づけ。確かめていないこと：記録がたまった状態・家族で共有している状態（同じ日の競合を選ぶ画面）・リズムを使わない設定の実画面

- 届いた新着を全部、献立と今夜の4皿の候補に（#237、公開済み）：日ごとのくじで先頭120品だけ使っていたのをやめ、届いた約400品を全部使う。保険の上限600品を超えた時だけ条件に合う料理を先に残す。保存量を超えたら減らして保存し直す。Codex は利用上限のため Claude がレビューして2件を直して公開（APP_MAP §66）
- 今夜の4皿の見直し（#236、公開済み）：時間・理由・目立つ「✕ パス」を写真のすぐ下の1行に／秘書のよはくが吹き出しで気持ちを代弁（「こってりの気分じゃないんだね」）・「少なめ：[こってり ✕]」／写真からレシピへ「この料理にする／◯皿に戻る」／広い画面・縦に長いスマホは6皿。Codex は利用上限のため、Claude がレビューして2件を直して公開（APP_MAP §64-4）。次は新着の約400品を候補に使う
- 献立と今夜の4皿を速く（#235、公開済み）：料理ごとの答え（難しさ・主役・タグ・日持ち・使い回し）を覚え、描き直しで献立の計算は1回に。今夜の4皿を開くのがスマホ相当で1.45秒→0.23秒（120品）・2.48秒→0.37秒（400品）。献立の結果は変えていない（APP_MAP §65）
- 献立決めの「今夜の4皿」（#234、公開済み）：4つのAIと3回ブレストし（docs/review/MENU_DECISION_*.md）、「⇄ 変更」を写真4枚（16:9）＋気分の札5つ＋消去法（「✕ パス」で消した料理と似た料理を後ろへ・「🙅 魚 少なめ 解除」・🔄 別の4皿・↩ 戻す）に作り直し。パスした料理は3日休み、別の日に3回「少なめ」になった特徴は今日の画面で1回だけ聞く（この端末だけ）。献立カードに理由の札を1つ。Codex のレビューで5件（新しく買う物の予告・フォーカス・パスした枠だけ入れ替え・保存済みの自動提案の休み・買い物完了後の予告）を直して公開。アプリ483件・API442件PASS（APP_MAP §64・§64-2・§64-3）。次は「🔍 似た料理」を入れるか（数字を見てから）・400品の軽い目次・本物のサムネイルでの見え方の確認
- 目印のないレシピにも「新しい作り方にする」を出す（#214、公開済み。Claude のコードレビューで5件を直して公開）：サーバーが運営の変更日時（`changedAt`）を返す。公開後も 10/31 の作る画面は10工程のままで、相談書で原因を特定（上の行で対応中）。APP_MAP §52-9

- 献立の枠の写しも最新の作り方にする（#213、公開済み。Claude のコードレビューで5件を直して公開）：枠の写しを動画で見つけて確かめる・作る画面でも確かめてボタンを出す・失敗したら1回だけ確かめ直す。公開後も、取り込み後に目印が外れていた料理は変わらず、上の行で対応中。APP_MAP §52-9

- 運営が直したレシピを、新着の一覧と端末の写しに届ける（#212、公開済み。Codex は利用上限のため Claude のコードレビューで8件を直して公開）：一覧の作り置きを全サーバーで捨てる印／一覧に版／`POST /api/recipes/latest`／写しの自動の入れ替えと「新しい作り方にする」。公開後、作る画面（献立の枠の写し）だけ古いままと分かり、上の行で対応中。APP_MAP §52-9

- 手順と時刻の作り直しを1つのボタンに・字幕の貼り付け（#211、公開済み。Codex は利用上限のため Claude のコードレビューで8件を直して公開）：① 作り直す（見立て・次の作り方を候補の枠に）② 手で直す ③ その他。パソコンの YouTube の文字起こしを貼って約1円で作れる。公開後、oWLCye3SXu4 で7工程の手順と時刻ができた（2026-10-31 のユーザーの確認）。APP_MAP §52-8

- おおまかな章で候補の時刻が重なる問題（#210、公開済み。Codex の自動レビューの指摘1件を直し、再確認は利用上限で受けられず、ユーザーの判断で公開）：動画の時刻をおおまかな章で上書きしない／重なる時刻を要確認に／候補の画面に時刻の出どころ／料理モードの終わりの微調整が別の手順に書き込まない。公開後、oWLCye3SXu4 で「動画から」がほぼ正確な時刻になった（2026-10-31 のユーザーの確認）。APP_MAP §52-6

- 字幕が取れない動画のレシピ復旧（#209、公開済み。Codex 4回・Gemini 2回のレビューで OK）：字幕の失敗理由（`unplayable`／`no_captions`）を分けて期限つきで試し直す／管理画面で「候補を作る（説明欄＋字幕 → だめなら動画を最後まで）→ 見比べる → 採用」／手順の文を「文＋時刻＋要確認」の1組で手直し。公開後、`UsOqhEG-7hY` で手順と時刻が正しく作れた（2026-10-31 のユーザーの確認）。`oWLCye3SXu4` で時刻が重なり、上の行で対応中。手元の字幕の取り込み（PR4）は保留。APP_MAP §52-5〜7

- 説明欄の材料と字幕の段取りを統合したハイブリッド手順・タイムコード生成（#196、公開済み）：説明欄の正確な材料・分量と動画の字幕発話順・調理の段取りを組み合わせ、ざっくり要約された粗い手順（3工程以下等）を動画の実際の作業進行に沿った4〜7工程のわかりやすい手順へ自動再構成。各手順のタイムコードも字幕発話時刻から高精度に紐づけ。未完結手順の上書き防止、材料グループ記号（A・タレ等）の保持、長文手順の完全保持、字幕省略時のAI枠無駄消費防止、おすすめ（新着・人気）配信・取り込み時の字幕出所保護（`stepTimesFrom: "transcript"`）を実装。版 `20261029-hybrid-steps`（キャッシュ `ripigochi-v193`）。APP_MAP §52。

- YouTube字幕タイムコードの採用判定・一時失敗キャッシュ・競合処理を修正（#194、公開済み）：架空時刻の按分補正防止（画面側の密集解除防止・実字幕検証）、既存時刻を欠損結果で上書きしない網羅率判定、一時障害（429・AI例外等）の再試行可能化、保存競合時の手動修正・全消去優先、家庭別20本上限の枠予約（超過防止）、小数第1位の一貫保持、アプリ開き直し後も端末保存された出所（`stepTimesFrom: "transcript"`）により架空補間を防止する修正を反映。版 `20261029-transcript-accuracy`（キャッシュ `ripigochi-v192`）。APP_MAP §52。

- YouTube字幕を活用した高精度・低コストな手順タイムコード抽出（#193、公開済み）：公開動画からミリ秒精度の字幕トラック（自動生成・手動）を軽量取得し、テキスト版AIで調理手順と照合。従来の動画丸ごと解析に比べトークン費用を約50分の1（約0.1円以下）に削減し、発話タイミングに同期した秒単位の高精度タイムコードを抽出。探索順序は「手動修正 → YouTube字幕 → 説明欄タイムスタンプ → 動画解析」で、字幕がない動画でも既存フォールバックを維持。アプリ側の優先順位反映・確認済みフラグ保持・予算切れ時のフォールバック保護を実装。版 `20261029-transcript-timecodes`（キャッシュ `ripigochi-v191`）。APP_MAP §52。

- 10分以内の10品の料理の絵（#191、公開済み）：好きな料理12品と同じ手描き風イラストで、ユーザーが作った3×4のシートから10枚を切り出して `assets/dishes/starter-39〜48.webp` に。オフライン用の一覧（sw.js）にも追加

- 10分以内の夜ごはんを10品追加（#189、公開済み。Codex は利用上限でレビューできず、Claude の見直しで公開）：1人・平日10分以内の候補 8品→18品（`docs/STARTER_RECIPES.md`）。料理の絵は #191

- 好きな料理12品のイラスト（`codex/dish-pick-illustrations`、公開待ち）：1枚生成の3×4シートから12枚を切り出し、計約238KBのWebPで設定。ごはん方針・詳しい設定・結果カードを共通素材へ。皿全体を表示し、12枚を事前キャッシュ。396件PASS、Chromeで2導線の選択操作・12枚読み込み・390×844／844×390／1440×900表示確認。版`20261029-dish-illustrations`・キャッシュv185。

- 主役・味の見分け方の修正（#181、公開済み）：カタカナ・漢字の魚・だしは主役にしない・甘辛と仕上げの七味はピリ辛にしない。新着で魚 53→102品
- 集まったレシピの棚卸し（#180、公開済み）：料理名・主役・系統・味で数える（0円・手動）

- 献立画面の絞り込み・チケットをやめて1日の上限に（#179、公開済み）：献立の下は押すことがある時だけ／家庭ごとに1日10回・半分と残り1回で知らせる／LP・規約・プライバシー・特商法からチケットを外した

- 献立をかたまりごとのページに（#178、公開済み）：買い物のかたまりを1画面・横スライド（前回・今回・次回）・食べた日は評価つきで残す／1行は写真16:9＋文字少なめ・「⇄ 変更」／「保存済み・保存を確かめる」はふだん出さない

- 決めた料理も変えられるように（#177、公開済み）：今夜の一品（決定済み）に「⇄ 変更」。その料理の材料を買っている時だけ1問「買った◯◯は？」→ 使う料理から選ぶ（肉・魚・豆腐3／野菜1／調味料・米0 の重みで並べる）／気にせず選ぶ（APP_MAP §37）

- ごはん方針の見直し A〜D（#176、公開済み）：選んだ答えはそのまま ✓・聞き返すのは読み取った推測だけ／質問を4問＋理由に（版1の答えは移す）／合う料理の範囲をはじめのレシピの約15〜45%に／「⇄ ほかの一皿」で変えたい理由を1タップ・記録からの提案を今日の画面に（APP_MAP §37）

- 料理の腕前と豆知識クイズの見直し（#175、公開済み）：腕前で献立から外さず、難しい料理を後ろに並べる（★1つ上ごとに −15・「挑戦」の印）／設定と今日の「やること」は★を選ぶだけ／10問は豆知識クイズ（45問から）に選び直し、級・経験値などゲームの要素を外した（APP_MAP §18）

- 初回体験の見直し（#174、公開済み）：初回設定を15画面→7画面（人数・一緒に食べる人・食べられないもの・時間・リズム・気になる料理・確認）。確認の画面で「今夜から／明日から」（今日が作る日で21時前。17時前は今夜が既定）。途中の人の移し替え（funnelV 3）と、`startRhythm` を2回呼ぶと最初の回を取りちがえる不具合を直した（APP_MAP §19）。Codex は利用上限のため Claude が自分で読み直して公開

- 休んでいる料理の見守り・ランダム化・管理画面のヘルプとデモ（#173、公開済み）：戻す順を日ごとのランダムに／戻す枠がない日は0円で休んでいる料理を確かめ、使える数を健康診断に／`admin/help.html`・`admin/catalog.html?demo=1`（APP_MAP §46-2・§46-8）。公開後の手動実行で、休んでいる料理 2,096 → 1,796品（古い300品はすべて AI で読む前に外した動画で使えなかった）・確かめ済みで使える0品・見えている新着467品。28日を過ぎる344品が休みに入り、400品を切った翌朝から戻る見込み。10/31・11/4 に見守り

- 新着を28日で十分な量に保つ（#172、公開済み）：28日を過ぎた新着を「休んでいる料理」にして0円でもう一度並べる／自動の新着集め・補充は月末まで均等に・アプリ全体の AI の月の回数の3割は利用者のために残す／毎日の新着集めにも AI の前の0円のふるい（APP_MAP §46-8）。公開後の手動実行で、見えている新着467品・休んでいる料理2,096品（以前に試した動画を含む）・均等化で AI の新しい収集は今月止まった（決まりどおり・赤にしない）ことを確認。7日以内に344品が休みに入り、400品を切った日から並べ直しが始まる見込み

- 新着集めの健康診断（#171、公開済み）：毎朝の新着集めの最後に、今日増えた料理・見えている品数・7日以内に消える品数・今月の費用を日本語の要約に出し、AI の利用枠・予算切れ・返事なし・見えている新着200品未満なら実行を失敗（赤）にしてメールで気づけるように。公開後の手動実行で、本番でも赤になること（AI の利用枠で0品）と、見えている新着466品・7日以内に消える344品を確認（APP_MAP §46-7）

- LPの表面文字量を半減・スマホ向けタップ展開と4ステップタブ化（#170、公開済み）：訴求力・詳細情報を維持したまま、表面文字量を約3,450字から約1,600字（全体の約23%）へと半減。都内の電車一駅分（約1.5分）でアプリの全体像が掴めるようファーストビューをスリム化し、詳細情報を `<details class="tap-card">` / `<details class="tap-tile">` / `<details class="more-fold">` に収納。4ステップの使い方（#how）をスマホ1画面のインタラクティブ・タブ切替（`.step-tabs`）へと再構築（APP_MAP §61）。テスト5件全PASS。

- #165・#166 のあとからのレビュー（#169、公開済み）：Codex の上限が戻ってから、公開済みの2つをまとめてレビュー。不具合はなく、テストの不足4つを `test/first-week.test.cjs` に足した（買い物の時刻ちょうどの境界・まとめた回の通知と買い物済み・方針の途中／保存／✕・保存の表示が消えない5つの場合）。アプリのコードは変えていない

- ベータ版ユーザー獲得LPへの刷新と新規ビジュアル追加（#168、公開済み）：既存の公開LP（`lp/index.html`）の魅力をすべて残した上で、主CTAを「無料でベータ版をはじめる（`../?start=quick`）」へ直結し、深いパーソナライズ「わが家のごはん方針」・ハンズフリー「料理モード」・異単位自動マージ＆パック換算つき買い物リスト・3分添え物＆ごはん確認・残り食材での組み直し＆1タップ条件緩和・定番図鑑の成長バッジを統合。新規ビジュアル4点（`ogp-beta-202610.jpg`・`screen-talk-policy.jpg`・`scene-cook-mode.jpg`・`scene-shopping-smart.jpg`）とLP整合テスト（`test/lp.test.cjs` 4件）を追加（APP_MAP §61）。

- 閲覧者の端末バックアップ（`codex/safe-phone-backup`、公開待ち）：設定に保存・共有保存を表示。端末の全状態に加え表示献立の照合用控えを出力。保存日時の記録で同期を開始しない。実データの初期化・共有切り替えは未実施。クライアント353件PASS、Chromeで6日分の確定献立のダウンロード・元データ不変・閲覧者維持と390×844／844×390／1440×900の表示を確認。iPhone実機・本人バックアップは未確認。版`20261027-phone-backup`・キャッシュv175。

- 小さな片付け（#166、公開済み。Codex は利用上限でレビューできず、Claude の見直しで公開）：ルートの作業用画像（`fix-open.png` `player-*.png` と `undefined/` フォルダ。公開サイトから見えていた）を削除。今日の画面の「献立は◯月◯日（◯）から」が言葉の途中で折り返していたのを、日付・人数を次の行へ回して直す

- 使い始めの週の見え方の直し（#165、公開済み。Codex は利用上限でレビューできず、Claude の見直しで公開）：使い始める前の週・決めずに過ぎた週に「決定 ✓」が出ていたのを直す（`blockStatus` の `past`）。最初の買い物を「今から約1時間後」ではなく、いつもの買い物の時間に（過ぎていたら明日）。最初の買い物が次のまとまりと同じ時刻なら1回にまとめる。今日やることの追加の質問（スキル試験・方針・詳しい設定）は一度に1つ、「好みとキッチン」を「好み・常備品まで」に。共有もログインもしていない1人の時は、画面の上の「この端末に保存」を出さない

- 使い続けてもらうための直し（#164、公開済み）：初回設定のあと、保存のたびに（開くごとに1回だけ）ブラウザへ「このサイトのデータは消さないで」と頼む（`app.js` `requestPersistentStorage`）。最初の画面・レシピ保存の案内・URL欄から TikTok・Instagram の文字を消し、YouTube だけに（リンクの保存は今までどおり使える。LP と規約は実態どおりの説明なので変えない）

- メイン端末指定・管理者引き継ぎ（`codex/main-device-and-roles`、公開待ち）：同一アカウントではスマホを優先してメインに選び、明示指定後は固定。PCの献立競合をメインへ送り、選択結果をPCへ戻す。確認待ち中の追加編集も保持。家族の役割は別設定とし、現管理者から別メンバーへ引き継ぐ（元の管理者は編集者）。閲覧者の自己昇格は追加せず旧経路も防止。閲覧者の献立競合は共有先を採用して同期再開できる。本人名・役割を設定に表示し、招待参加前の名前がアカウントへ保存される競合も修正。クライアント342件・API301件PASS。独立したChrome 2台相当と実APIでスマホ既定・PC競合転送・結果反映・管理者引き継ぎ・閲覧者設定を確認。390×844／844×390／1440×900で設定と競合画面を確認。Google署名はテスト用、iPhone実機未確認。版`20261027-main-device`・キャッシュv171。APP_MAP §60。

- 同一アカウントの献立同期を整備（#162、公開済み）：ログインで保存先を自動統一。別の日の変更は統合し、同じ日の両側変更は料理名を見て選択。統合前の端末バックアップ・共有一時停止付き復元・保存中／保存済み／未送信表示を追加。未確定候補の写しも共有し、個人の食材制限は端末側で維持。旧端末の書戻し防止・旧6文字合言葉対応・削除済み／非表示の自動候補の再出現防止・通信中編集とログアウト後の返事の保護。クライアント335件・API297件PASS、構文・差分チェックPASS。2つの独立したChromeと実API処理で自動接続・競合選択・オフライン再送・再起動・復元を検証。390×844／844×390／1440×900で確認。Google認証部分はテスト用署名、iPhone実機は未確認。版`20261026-account-sync`・キャッシュv170。APP_MAP §59。

- 読み込み失敗時の代替画像にユーザー選択の3案目（鍋）を設定（#160、公開済み）。生成済み画像を約119KBのWebPに変換し、実物の料理写真との混同を防止。「料理写真を読み込めませんでした」「できたてを、楽しみに。」の文字を切らずに表示。事前キャッシュ対応。クライアント319件PASS、Chromeで失敗時切替・キャッシュ保存・3画面サイズを確認。版`20261026-pot-placeholder`・キャッシュv168。

- 料理画像の取得失敗から復帰（#159、公開済み）：同じYouTube動画の別配信先を再試行し、全候補で失敗した時は「イメージ」表示へ切り替える。保存済みデータの変更・再生成は不要。公開レシピの画像URLと先頭料理のHTTP 200応答を確認。クライアント319件PASS。サービスワーカー有効のChromeで配信先の失敗・全候補失敗・動画リンク保持・3画面サイズを検証。iPhone実機の原因特定は未完了。版`20261026-image-recovery`・キャッシュv167。APP_MAP §58。

- iPhoneホーム画面版のGoogle認証停止への回避導線（#158、公開済み）：Safariのログイン専用画面から5分・1回限りのコードで認証を引き継ぐ。Safari側で既存の端末情報・家族共有を上書きしない。認証中の画面描き直し・自動更新を抑止し、Googleボタンの読み込み失敗と結果待ちに再試行案内を追加。クライアント317件・API293件PASS。Chromeで保存領域を分けた引き継ぎ・既存メモ保持・390×844／844×390／1440×900の表示を確認（GoogleとAPI応答はモック）。実際のiPhone／Google認証は未確認。版`20261026-ios-login`・キャッシュv166。APP_MAP §57。

- レビュー指摘2〜9を修正（#157、公開済み）：条件緩和時の手動献立保持、卵のパック数、添え物の人数換算、サービスワーカー経由の通知、時刻補正の保存失敗・一部保存・再試行、定番登録時の新着保存、野菜の品目別集計、家族全員の回答前の定番入り通知。指摘1（音声の説明）は依頼により対象外。クライアント311件・API291件PASS、構文・差分チェックPASS、Chromeで390×844／844×390／1440×900の献立・管理画面を確認。Android実機通知・OSによるバックグラウンド停止時は未確認。

- 週間プランの「ざっくり栄養・気分バランス」1行サマリー表示：献立タブの週間ボード直下に、主菜の内訳（`🍖肉×N`・`🐟魚×N`・`🥚卵・豆腐×N`）、使う野菜の種類数（`🥬 野菜たっぷりN種`／`🥬 野菜少なめ（＋添え物がおすすめ）`、1タップ添え物の野菜も合算）、気分バランスの一言（`肉・魚バランス◎`・`こってり＆さっぱり`等）を1行で表示し、料理変更や添え物追加でリアルタイムに更新（`Lifestyle.planBalance`・`renderPlanBalance`・APP_MAP §56）

- #155 データ保護ステータスと自然なバックアップ導線の組み込み：設定画面上部に「🛡 データの保護状態」カード（`🟢 保護ずみ`／`🟡 一部保護`／`🟠 この端末のみ`、クラウド共有・バックアップ・アカウント・ホーム画面の内訳ピル）を追加し、1タップでバックアップ保存（`export-data`）・スマホ向け共有シート保存（`share-backup`）・クラウド共有設定（`life-share-open`）へ進める導線を整備。未保護データが3件以上たまった際の案内（`renderBackupReminder`）をレシピ一覧だけでなくふりかえり画面・今日画面の「今日やること」（`.is-backup-row`）にも自然に組み込み（APP_MAP §55）

- #154 食後・翌日の「リピ周期フィードバック」のマイクロインタラクション化と定番図鑑の成長実感の可視化：食後の「ごちそうさま！」カード内に1タップ絵文字チップ（`renderTonightQuickRate`）と定番までのカウントダウンを表示し、翌日の「今日やること」でも未評価の昨日の料理を1タップ評価可能に。ふりかえりの「🏆 わが家の定番」に回数に応じた成長バッジ（定番／常連／殿堂）と「🌱 もうすぐ定番（あと1回！）」（`stapleCandidates`）、定番入り時のお祝いトーストを追加（APP_MAP §54）

- #153 ファーストビューの整理と「定番フォルダ・親の料理名」の統合：献立画面のファーストビューで週間ボードと料理カード一覧がすぐ見えるよう補助案内を下部へ移動し、「家に残っている食材」を未選択時は1行に折りたたむ段階的開示に変更。今日画面でも今夜の一品の直下に「今日やること」「明日の献立」を配置。レシピ詳細の「親の料理名」と「定番フォルダ」を1つの枠（`.dish-group-box`）に統合し、「📁 定番」タブに自動でまとまった料理グループ（`autoDishGroups`）と1タップ定番登録（`life-folder-from-dish`）を追加（APP_MAP §53）

- 手順の動画タイムコード精度改善・保存済みレシピの0円一括補正・料理モードの1タップ微調整：AI の動画解析で `MM:SS` 形式＋根拠（`stepCues`）を出力させて秒換算の計算ミスを排除・短尺動画（3分以下 0.5fps／6分以下 0.35fps）のコマ密度を自動で引き上げ・同じ章の時刻が並んだ場合や順番逆転・動画尺超過・密集を文字数と調理時間の重みで0円自動細分化（`refineStepTimes` / `CookMode.refineTimes`）・書き直し手順（`guide`）の時刻引き継ぎ改善・保存済みの過去動画もアプリ側で即座に自動補正＋管理画面に「🔧 保存済みの時刻を0円で一括補正」（`POST /api/admin/timecodes/repair`）・料理モード（`#cook-mode`）に「⏪ -5秒」「📍ここ」「+5秒 ⏩」ボタンと音声操作を追加（APP_MAP §52）

- 料理モードの音声操作・特大ボタン・タイマー強化：Web Speech APIによるハンズフリー音声操作（「次へ」「戻る」「タイマー」「ストップ」「材料」「もう一回」「終了」）、手が汚れていても手首や関節で直接押せる画面下部の特大ナビゲーションボタン（64px）、タイマー完了時に止めるまで2.5秒間隔で鳴り続けるループアラームとバックグラウンド通知（cook-mode.js・APP_MAP §51）

- 主菜1品を補完する白米・汁物・副菜の添え物サポート（ごはん炊いた？リマインド）：主菜（おかず単体）の献立に「🍚 ごはん準備」注意と、火を使わない3分添え物（冷奴、わかめスープ、ちぎりキャベツ、トマトスライス、たたききゅうり、もやしナムル）の1タップ追加機能。添え物の食材は買い物リストへ自動合算。調理画面・料理モードでも「ごはん炊いた？」と添え物の作り方をリマインド（`Lifestyle.QUICK_SIDES`・APP_MAP §50）

- 買い物リストの異単位自動マージと販売パック換算：単位の異なる同一食材（鶏もも肉 1枚＋150g、キャベツ 1/4個＋200g）を食材辞書の標準換算レートで合算（約400g（目安: 2枚）など）。豆腐 0.75丁 → 3/4丁（目安: 1丁）、卵 1.5個 → 1.5個（目安: 2個）、ひき肉 350g → 350g（目安: 2パック）などお店で買える目安を併記（`Lifestyle.combineAmounts`・APP_MAP §14）

- 条件で候補が足りない時の原因可視化と1タップ緩和：料理が重複したり候補がない日に、時間やスキルなどの条件を広げると何品増えるかを数えてボタン表示（`Lifestyle.widenHints`・`life-widen`）。アレルギーや苦手は絶対に広げない。見ているだけの人は出さない・操作不可（APP_MAP §44）
- 余りやすい食材の使い回し：同じ買い物のまとまりの別の日の料理と、キャベツ・大根・豆腐などが重なると小さく加点（1.5／食材・最大2）・カードに「🥬 火のキャベツを使い回し」（APP_MAP §3）。主食・主菜のかぶらない点数には勝たない・条件はゆるめない。量の合算（買う量の端数）は次の課題

- 家族の同期を速く：変更の2秒後に送る（以前は8秒）・家族2人以上でつながっている間は15秒ごとに相手の変更を取りにいく（画面が見えていて入力の途中でない時だけ。APP_MAP §5）。次は 通知（アプリ内のお知らせ → プッシュ）と、家庭の条件・未確定の候補をそろえる件（提案2の続き）

- #145 管理の画面の一覧表を見出しで並べ替え（↕・▲▼・表ごとに覚える・「—」と合計は最後）・列の並びと最初の並べ方の見直し・数を読みやすく（UI_RULES §1-3）。Codex の自動レビューを Claude が自分で読んで直し、@codex review で再レビューする流れを DEVELOPMENT に
- #144 管理の画面「集める」タブの整理：① 目標までの進み具合（見えている新着・子のそろった親料理・今日の自動補充）をいちばん上に → ② 操作と上限 → ③ いまの段階は数字5つ（内訳の棒は畳む）→ ④ くわしい記録を1枚に畳む（見出しに要点の数字・開閉を覚える）・合言葉を消すと全部の欄を消す（APP_MAP §46-2）
- #143 ホーム画面のアプリが古い版のままにならないように：開いた時・戻った時に version.json と比べる・まだ何も触っていない時だけ自動で読み込み直す（同じ版へは1回まで）・それ以外は帯「✨ 新しくなりました／献立や記録はそのまま残ります［最新情報に更新する］」・保存していない入力がある間は帯を出さない・入口の画面はブラウザの保存を通さない。UI_RULES §1-2「はじめての人でも迷わず押せる言葉」を基本方針に
- #142 書き直しを、今日の新着の上位120品から外れた料理（献立に入れた写し）にも出す（受け取った全部の料理の書き直しを discover.guides に覚える）・アプリの版が変わった最初の1回は一覧をすぐ取り直す（APP_MAP §49）
- #141 書き直した手順を、献立に入れた・保存した料理（写し）にも出す（新着・みんなの定番の同じ動画から、元の手順の指紋が合う書き直し）・アプリの新着の取り直しを15分ごとに（中身が変わった時だけ描き直す）（APP_MAP §49）
- #140 手順の書き直しのお試しの改善（1回目は5品中1品）：AI に材料の分量を渡さない・2回目にどの数字・どの手順を直すかを具体的に伝える・失敗の理由に数字・前に落ちた料理ももう一度試せる（guide/tried-v2）・「10品で試す」は試した品（落ちた品も）で10品まで（APP_MAP §49）。次は管理の画面でもう一度「✍ 書き直しを10品で試す」を押して成功率を見る
- #139 覚えやすい手順（AI の書き直し）を10品で試す：上限 20分以内 7・30分 10・45分以上 15・0円の確かめ（数字の消失・追加・入れ替え・帯分数・N分のM・範囲・全角も）・元の手順の指紋で照合・アプリで書き直しを表に出し元の手順は「動画では：手順◯」・管理の画面で見比べ・書き直す・外す・10品で試す（APP_MAP §49）。次は管理の画面の「✍ 書き直しを10品で試す」で実際に10品を書き直し、アプリで見て判断する
- #138 動画から手順の時刻を探す改善（5秒に1コマ・動画の最後まで〔30分まで〕・AI が見た長さを保存して点検に使う・「AI が見た範囲より後の時刻」を要確認に）・手順がちょうど10個のレシピを説明欄から読み直す（管理の画面で5品ずつ・1品ずつ。読み直しの間も前のレシピは消えない・手順が減る時は前の結果を残す）・管理の画面で動画から時刻を探し直す（保存しないで入力欄に入れる・同時に1つだけ）（APP_MAP §46-2）
- #137 時刻の点検：説明欄の章の時刻（説明欄から読んだレシピの時刻も）は「同じ時刻」「固まり」を要確認にせず「大まか」として参考の数（本番の点検で「同じ時刻」76品の多くがこれだった）
- #136 手順は30個まで（以前は10個で切れていた）・手順の時刻の0円の点検（順番・動画の長さ・10分の区切り・固まり・抜け・手順10個。管理の画面に要確認の一覧・レシピの画面に理由。時刻は作る画面と同じ順で選ぶ）（APP_MAP §46-2 の管理の画面）
- #135 親料理ごとの自動の補充：見える量 約400品＝親80 × 子5（20分以内4・30分以上1・親1つ6品まで）・毎日の新着集めの後に別の要求で1日 料理15品・AI 25回まで（枠は先に予約）・子が足りない親から言葉を変えて検索・管理の画面に親料理の在庫（APP_MAP §46-7）
- #134 投稿者の一覧の表示：数字・年月を折り返さない・「説明欄に作り方なし」（一括収集は説明欄だけ／毎日の新着集めは動画からも読む）・3%を超えている投稿者は28日で自然に収まるのを待つ（ユーザーの判断）
- #133 管理の画面の投稿者の一覧：チャンネル名・登録者数・動画数・開設・新着での品数と割合・成績・状態（YouTube の情報は7日で取り直し・30日で消す・失敗は1日待つ・後片付けでも消す）（APP_MAP §46-6・§41）
- #132 当たり投稿者の深掘り（成績のよい投稿者の動画一覧から・検索の枠を使わない・14日あける）・投稿者の比率は新着全体の3%まで（分母は公開の一覧だけ・見送った候補は待たせて戻す・毎日の新着集めも）・定番は料理3品まで・管理の画面に投稿者の比率・料理になった割合は AI で読んだうち（APP_MAP §46-6）
- #131 YouTube の検索をプロジェクト全体で1日95回まで数える（太平洋時間で切り替わり・一括収集はほかの分30回を残す・ほかの作り方も同じ枠）・広げ方の検索は1日60回・上限の時は管理の画面のボタンを止めて切り替わりの時刻を出す（後回しの候補があれば止めない）・30分以上の余地がない時は長い定番を後回し（APP_MAP §46-3・§46-5）
- #130 成績表で一括収集の検索を良くする：検索語の成績（20分以内の料理／検索の事後平均・点の高い語から）・投稿者の成績（作り方を書かない投稿者は AI の前に外す）・題名の見込みで読む順と後回し（後回しの列は保存済みになったら実際の時間で・1本ずつ戻す）・定番の3本は説明欄の確認の後・時短にしやすい語と定番を追加（APP_MAP §46-5）
- #129 一括収集の話題・定番に時短を組み込む（段階で時短（20分以内）8割・30分以上2割：割合で検索に「時短」を足す・2割を超える30分以上は入れない）・定番は1回の検索で3本まで・話題の検索語の待ちは7日・管理の画面に調理時間の内訳（APP_MAP §46-4）
- #128 集めた料理に、あとから AI の料理名を付ける（20品ずつ・月の上限に数える・試した印・保存できなければ済みにしない）・料理名を手で直す（運営が直した値は AI でも読み直しでも上書きしない）（APP_MAP §48-3）
- #127 AI がレシピを読む時に一般的な料理名（dishName）も書く・親の料理名はまずそれで決める（題名と食い違う時は題名・壊れた料理名は捨てる・動画から読んだ料理名も使う）・格上げもその料理名で数える（APP_MAP §48）
- #126 小さな改善：1ドル＝160円（過去の段階もトークン数から出し直す）・分量だけの番号行を手順と数えない（説明欄の事前チェック）・題名を句に分けて親を決める（補足・丼・比べる言い方「〜より」「〜を超えた」などに引っぱられない）
- #125 掲載停止・再開の時に、新着とみんなの定番の表示キャッシュをすぐ捨てる（外す集まりが実際に変わった時だけ）・ブラウザのキャッシュは1分まで（APP_MAP §38）
- #124 管理の画面「📚 レシピ一覧」：新着と献立に出た・残した料理を親ごとにまとめて見る・探す・出どころで絞る・採用率つき・親の料理名タブと連動・掲載停止は出さない・管理の読み出しでは格上げしない（APP_MAP §48-2）
- #123 PR 122b 親の料理名：レシピの詳細に「🍲 ◯◯の作り方」・この料理で食べ比べ（空いている日に別の作り方。決めた日・選んだ日・ピン留めは上書きしない）・子の評価を親に連動（作り方の「もう作らない」はその作り方だけ）・親を「もう出さない」（自分で選んだ日・ピン留めの日だけ入る）（APP_MAP §48）
- #122 PR 122a 親の料理名（親子）：題名の料理名で親にまとめる（アレンジも同じ親・表記ゆれをそろえる）・辞書は3本・投稿者2人で自動の格上げ・管理の画面「🍲 親の料理名」・自動の献立は同じ親を週1回まで（自分で選ぶ・ピン留めは自由）・一覧は親ごとに1品「ほか◯つの作り方」（APP_MAP §48）
- #121 新着を献立の候補に120品まで受け取る（以前は40品）・同じ点数の候補は献立の日付ごとの順に（いつも同じ料理が選ばれないように）・おすすめの順のルールを APP_MAP §47 に
- #120 ダッシュボードの見直し：見る順（操作と進み具合 → いまの段階 → どこから増えたか・段階の比較 → 畳んだ記録）・説明は ⓘ に・候補のゆくえ（2段の積み上げ棒）・話題と定番の効率（1検索で・当たり＝AI で読んで料理になった割合）・段階の比較に合計・合言葉を消した後に届いた答えは出さない（APP_MAP §46-2）
- #119 品ぞろえのダッシュボード（タブ「集める／採用率／投稿者」・ボタンの下の状態と進み具合・自動で続ける・段階の結果の図・検索語の一覧・レシピのダイアログで手順の時刻を直す。APP_MAP §46-2）・AI の答えの前後の文を外して読み直す・検索語を使い切った後の広げ方（最新で話題＝公開60日以内／定番で長く愛される＝公開1年より前・料理名ごと、重ならない・1日30回まで。APP_MAP §46-3）・運営が時刻をすべて消した時は作る画面からも消す（版 20261001-tclear）
- #118 一括収集の改善（第1段階の結果から）：AI の前に説明欄にレシピがあるかを確かめる（videos.list・`looksLikeRecipe`）・説明欄の読み取りで AI に考えさせない（新着集め・一括収集だけ）・3本ずつ読む・目安の単価1円・待ち時間の候補は戻して一休み（APP_MAP §46）
- #117 新着の手動の一括収集（初期投資）：足りない分野の検索語・重複とむだを省く（もう読んだ動画は0円・説明欄だけ）・100円（目安）ずつの段階・AI を呼ぶ前に月と段階の回数を予約・実測のトークン数から費用・管理の画面 `admin/catalog.html`（APP_MAP §46）
- #116 PR 4b：採用率（献立の候補に出した・入れた回数）・新着から献立に入れられた動画をみんなの定番に残す・新着を28日分ランダムな順で・新着集めの月の費用の上限（1,000円。AI を呼ぶ前に回数を予約）・管理の一覧 `GET /api/admin/catalog`。PR 4・7 の判断を docs に（APP_MAP §39・§45）
- #114 PR 4a：品ぞろえの棚卸し（`scripts/catalog-coverage.cjs` → `docs/CATALOG_COVERAGE.md`。主材料×時間・味・道具・負担、よくある条件で残る品数）・献立で合う料理が足りず同じ料理が出る時の知らせ（APP_MAP §44）
- #115 食べられないものの判定：原材料の印がない料理でも、材料名からの推測で外す（豚こま → 肉・鮭 → 魚・しょうゆ → 小麦。カタカナ・半角・漢字の表記違いも。牛蒡・牛乳は肉ではない。苦手は広げない。APP_MAP §19）
- #113 PR 6c：ふりかえりの「わたしの食卓」に月のカレンダー（📅／🖼 で切り替え・同じ日はいちばん新しい記録）・「もう一度、献立に入れる」の計測（`meal_replanned`・管理の集計に `replanned`）。これで PR 6 は完了（APP_MAP §42）
- #110 PR 6b：記録からの提案「方針に入れる？」。その人の最近の評価（料理×人の最新）と方針を比べ、根拠（品数・料理名）つきで「〜を増やしますか？」「見直しますか？」。本人が採用すると方針の版に「記録から」と根拠、見送りは2品増えるまで聞かない（APP_MAP §43）
- #109 PR 6a：記録の画面に作った回数・日付・その日の人数・元の動画・「もう一度、献立に入れる」（決めた日・本人が選んだ日は置き換えない・同じおすすめのコピー同士も同じ料理）・ふりかえりに「🏆 わが家の定番」（人ごとの最新の評価）・買い物の品の「あとで」の操作名を分けた（APP_MAP §29・§42）
- #112 特定商取引法に基づく表記と開発メモからも本名を外した（販売事業者は「リピごち 運営者（個人）」、氏名は請求があれば遅滞なく開示）
- #111 プライバシーポリシー：投稿者ご本人の確認（YouTubeでログイン）・投稿者からのお申し込み・YouTube API サービスの利用（利用規約・Google プライバシーポリシー・許可の取り消し方）を追記。ポリシーと利用規約の運営者の表記から個人名を外した（氏名・住所は請求があれば遅滞なく開示。特定商取引法の表記は別の判断）
- #108 PR 5c：傷みやすい食材を後半の日に使う時は「その前に買うと安心」・本人が押す「あとで買う」（何日もつとは書かない）・人数を変えた時は買った印を残して要確認（APP_MAP §14）
- #107 PR 5b：献立を変えた時の買い物の差分を品名で（買い物完了の後の入れ替えも・買ってあるのに使わなくなった品も）・家に残っている食材を本人が選んで、決めていない日だけを組み直す（APP_MAP §14）
- #106 PR 5a：献立のリズムを 5日／3日＋3日／3日／1週間まとめて に。週の始まり・作る曜日（飛び飛びも可）・買い物の日（前日／初日）を選べる。今までのリズムはそのまま（APP_MAP §10）。あわせて「家族に見せる」の同期で、同じミリ秒の「見せる」→「見せない」でも止めた方が勝つように
- #105 動画の取り込みで止まった理由を分けて伝える（削除・非公開・AI の上限など）・AI の上限でも料理名と URL で保存できる・埋め込み再生ができない動画は YouTube で開く（どの取り込みの経路でも印を引き継ぎ、同期にも届く）
- #104 投稿者の修正依頼の窓口（ご本人の印・自分の動画をその場で一覧から外す／戻す）・承認画面の修正依頼・動画単位で一覧から外す（新着を集める時も読む前に飛ばす。APP_MAP §38）
- #103 YouTube の情報を決めた期間を超えて持たない：1日1回の後片付け（25日ごとに確かめ直し・削除や非公開はすぐ一覧から外して30日で消す・古い検索結果とアイコンを消す。APP_MAP §41）。Cloud Run のサービスアカウントに Cloud Storage の一覧・削除の権限が必要
- #102 手順の時刻探し（「▶ 2:15」）も、AI の接続先を切り替える直前ごとに予算を確かめる（#97 の宿題）
- #101 PR 2c：方針の共有範囲（家族に見せる・AIには送らない、を別々に）・家族が見せた方針を献立に・晩ごはんタイプを方針の画面から任意で（APP_MAP §37）。同期に `sharedPolicies`、サーバーは古い版の書き込みでもこの項目を保つ。プライバシーポリシーに1文
- #100 PR 2b：方針の深掘り（休日の夜・一緒に食べる人）・最初の提案への「変えるなら？」・「わが家のごはん方針」の見える化（言ったこと／使っていること／記録から／履歴。APP_MAP §37）
- #99 PR 2a：初回設定の整理（21 → 15画面＋方針の会話。重複の質問・晩ごはんタイプの5画面・宣言・時間だけで進む「作成中」をやめた。最後は実際の中身と最初の提案。APP_MAP §19）
- #97 新着の「集める」と「見せる」を分ける：一覧の GET（新着・みんなの定番）は読み出すだけ／採用は1日2品・1週14品／新着集めの AI の回数は1日6回・1週30回（AI を呼ぶ直前ごと・接続先の切り替えも数える）／失敗は済みにせず再試行（APP_MAP §39）
- #98 投稿者の本人確認（YouTubeでログイン）・参加申請・承認画面（APP_MAP §40）。本物の Google での確認には OAuth 同意画面の設定（`youtube.readonly`）が必要
- #96 掲載停止の申し込みは「確認待ち」に（運営が確かめて確定／戻す）・投稿者向けの断定表現を直す（APP_MAP §38）
- #95 PR 1：評価は料理×人ごとの最新で数える（`Lifestyle.latestRatings`）／💬 わが家のごはん方針の最小一巡（`profile-talk.js`・`talk-ui.js`、APP_MAP §37）
- #93 「家にある」を押した調味料は常備品として覚える／「買う」に戻すと切れた（`Lifestyle.keeps`）
- #92 スマホ確認の直し：買い物の「↩ 元に戻す」・買い物リストの中の🧂常備品・小さなタイマーの札・料理モードの「✕ 終わる」・✋のふちを一周する光
- #91 キャラクター「よはく」を余白に（7ポーズ）
- #87〜#90 作る画面の作り直し：手順ごとの材料・タレのまとまり・🍳料理モード（場面をくり返す）・✋手の形で操作・パソコン対応
- #86 何人分の読み取り（`api/src/servings.js`）
- #84 評価は献立のひと回りが終わったらまとめて
- #83 献立に動画のURLをそのまま入れる
- 詳しくは `docs/APP_MAP.md` の §29〜§36

## 大事な決めごと

- PR 4・PR 7 の判断（2026-10-01）：基本のレシピは YouTube から／同意のない動画は新着として28日・ランダムに見せ、献立に入れたものはその人の保存として残す／品数は採用率の基準で残す料理を決め、まず4週間かぶらない量／費用は収益の1％以内ならまず集める／お試しは本人（アカウント）単位・2週間・キャンセル時に最大2週間延長／採用された新着はみんなの定番にも残す（YouTube の30日・停止のルールは守る）／β版の集める費用は月1,000円まで／延長はお試しの終わりに1回だけ提案／プラスは同期している家族の端末でも使える（詳しくは `docs/PERSONALIZE_PLAN.md` §2）
- 親の料理名（親子・2026-10-01）：集めた料理は料理名（親）と作り方（子）に分ける／アレンジも同じ親／自動の献立は同じ親を週1回まで、自分で選ぶ（食べ比べ）は制限しない／子の評価は親に連動（子の「もう作らない」はその作り方だけ、親の「もう作らない」は親の画面で選んだ時だけ）／親の辞書は、辞書にない料理名が3本以上・投稿者2人以上でそろったら自動で格上げ（管理の画面で外す・まとめる）（APP_MAP §48）
- 運営者の本名は公開のページ・開発メモに出さない（「リピごちの運営者」。氏名・住所・電話番号は請求があれば遅滞なく開示。2026-09-30 決定）
- 投稿者の本人確認は YouTube へのログインで行う。参加申請は承認画面で運営（ユーザー）が手で確認する（2026-09-30 決定。APP_MAP §40）
- 献立決め（2026-11-07）：「⇄ 変更」は写真4枚（16:9）＋気分の札5つ＋消去法（「✕ パス」で消した料理と似た料理を後ろへ。重なるほど強く・理由が分からない時は強くしない・「🙅 魚 少なめ 解除」で見せる）。「🔄 別の4皿」は学ばない。パスした料理は3日休み、別の日に3回「少なめ」になった特徴は1回だけ聞く（この端末だけ）。「🔍 似た料理」はまだ入れない（APP_MAP §64）
- 文字は最小限・説明は ⓘ・絵文字＋短い言葉（`docs/UI_RULES.md`）
- よはくは1画面に1匹・UIとの間24px以上・高さを取らない
- 評価は毎日聞かない（ひと回りでまとめて）
- 料理中：動画はその手順の場面をいつもくり返す。チェックボックス・1手順ずつの大きな文字の画面は使わない（以前ためして、不評でやめた）
- 本番公開の前に必ずユーザーに確認する
- ベータ版は無料（`GATING_LIVE=false`）。Stripe は正式版で
- 動画の自動取り込みは YouTube だけ。本番マージ・デプロイ・`GATING_LIVE` の本番有効化・実決済・価格の確定・投稿者への連絡・権利不明の動画の大量AI解析は、承認されていない（`docs/PERSONALIZE_PLAN.md` §2）
- わが家のごはん方針（`tasteProfile`）は端末ごと。家族の同期にもAIにも送らない（共有は本人が選ぶ形で後から）

## 変えてはいけないもの

- localStorage のキー `matagochi-mvp-v1` と公開URLのパス `/matagochi/`（既存ユーザーのデータが消える）
- `state` の主な項目名と、レシピ・記録の形（`recipes` `mealSlots` `evaluations` `familyRepeatCycles` `shoppingMarks` など。足すのはよいが、名前を変えたり消したりしない）
- APIのルートとレスポンスの形（古い版のアプリも同じAPIを使う）
- 同期の部屋の決め方（合言葉から `deriveSyncRoomId`）
- プライバシーの約束：腕前判定の写真はサーバーに保存しない／✋のカメラ映像は端末の外に送らない／集計に名前・料理名を送らない（`legal/privacy.html`）
- 開発用の解除コード（`DEV_UNLOCK_CODE`）の値は、どこにも書かない

## 片付け候補（ユーザーに確認してから）

- `.github/AGENTS.md` は案内だけにした（本体はルートの `AGENTS.md`）

- Codex：PR #229 に管理者の時刻確認を追加。日時と確認内容を保存、確認済み／再確認フィルター。API431件・アプリ471件PASS。公開待ち。

- Codex：サバ味噌煮 KiQXMVnlXVo の保存済み時刻 [14,103,20,45,45,126,138,181,220,239] を確認。既存値保持の補完では元の誤りが残る。順序矛盾の成功防止とレシピ直リンクを実装、公開待ち。動画場面の目視確認・既存データの修正は未実施。

- Codex：PR #231は公開済み（画面・APIデプロイ成功）。次段階をcodex/timecode-quality-auditで実装済み・公開待ち：保存直前の検査・最大3回分の補完前後の記録・既存補完動画の読み取り点検・健康診断の品質件数。対象ファイル api/src/timecode*.js・recipeCatalog.js・server.js・scripts/timecode-progress.cjs・api/test・docs。

- 2026-11-05の公開新着でcompletionの8品を無料点検し、5品に逆転・重複を検出（豚コギ、サーモンのムニエル、サバ味噌煮、茄子、リゾット）。公開一覧からは管理者確認状態・動画尺は判断しない。API434件、アプリ472件と追加の健康診断テストPASS。
