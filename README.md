# milog-lp

milog（数秒の動画を、みんなで探せる思い出にする動画ログアプリ）の紹介サイト。GitHub Pages で配信する。

- 紹介: https://takapy0210.github.io/milog-lp/
- 使い方: https://takapy0210.github.io/milog-lp/guide.html
- サポート: https://takapy0210.github.io/milog-lp/support.html
- 招待リンク: https://takapy0210.github.io/milog-lp/join.html#招待コード（アプリの「招待を送る」・「招待リンクをコピー」・QRコードの行き先。`join.js` が `#` のあとのコードを読み、アプリを開くリンク `milog://new?code=…` に入れる。形を変えるときは、アプリの `lib/invite.ts` と `+native-intent.ts` も直す。検索には出さない）
- プライバシーポリシー: https://takapy0210.github.io/milog-lp/privacy.html
- 利用規約: https://takapy0210.github.io/milog-lp/terms.html（アプリの設定画面とはじめる画面からリンクしている。URL はアプリの `apps/mobile/src/lib/siteLinks.ts`）

ビルドは無い。`main` に push するとそのまま公開される。

## 手元で見る

    python3 -m http.server 8766 --bind 127.0.0.1
    # http://localhost:8766/ を開く

## 検査

    node --test tests/site.test.mjs

参照切れ、ルート相対パス、外部リソースの読み込み、絵文字、色の直値、未実装機能の告知が無いことを確かめる。push の前に通す。

## よくある更新

| やりたいこと | 直す場所 |
|---|---|
| 問い合わせフォーム・App Store の URL を変える | `site.js` の `contactFormUrl`・`appStoreUrl` と、各ページのリンクの `href` を一緒に直す（リンクはスクリプトなしで押せるよう HTML に直接書いている。食い違いはテストが落とす）。問い合わせのボタンはサポート・プライバシーポリシー・利用規約、App Store のボタン（「App Storeからダウンロード」）はトップのヒーロー・入れ方・締めの 3 か所と、使い方のページの「はじめ方」。サポートの「milogを入れるには。」にもリンクがある。QR コード（`assets/app-store-qr.svg`）も同じ URL で作っている。変えたら `swift dev/make-qr.swift <新しい URL> > assets/app-store-qr.svg` で作り直す |
| App Store の QR コード | PC（幅 720px 以上でマウスのとき）だけ、ヒーローの「QRコードで開く」（`<details>`。押すと QR の板が開く）と、入れ方の節のボタンの横に QR を出す（スマホではボタンを押せば開けるので出さない。2026-12-17）。スマホでは逆に、ページのいちばん下の締めの節（「App Storeからダウンロード」の下）にだけ QR を出す（`.qr-share`。スマホの画面を人に見せて「ここから入れてみて」と言えるように。PC では出さない。2026-12-21）。QR は外部のサービスやライブラリを使わず、macOS の CoreImage で作った SVG（`dev/make-qr.swift`）。作り直したら、画像にして iPhone のカメラで読めることを確かめる |
| 文言を直す | 各 HTML を直接 |
| 使い方のページ（`guide.html`）を直す | 中身は、使い方のスライド（claude.ai の「milogの使い方」。流れ → ログを作って招待 → 撮って送る → 見返す・さがす → フィルム → はじめ方）と同じ。片方を直したら、もう片方も直す（2026-12-20 に追加）。書いてある手順と数字（ホームの「＋」、ログの右上の「…」、12人、最大10秒、フィルムで選ぶのは期間とタグとBGM、リアクションは5つの絵文字）はテストが見るので、アプリが変わったらテストと一緒に直す。スマホの絵は HTML で描いたもの（トップのヒーローは 2026-12-22 から画像なので、この部品は使い方のページだけが使う）。フィルムの絵は、`index.html` の子育ての案だけを写したもの（切り替えは無い）で、トップのフィルムの絵を直したら、こちらも写し直す（欄は名前・期間・タグ・BGMの順。2026-12-25 に BGM を足した）。写真（`assets/scenes/family.webp`）はトップと同じもので、`.scenes` の中に置かないと当たらない |
| 色や余白を直す | `styles.css` の先頭の変数（アプリの `tokens.ts` と合わせる） |
| ロゴ（アプリアイコン）を差し替える | ヘッダーの「milog」は、アプリのホームの左上と同じワードマークを 5 ページに直接書いている（座標はアプリの `apps/mobile/src/components/brand/paths.ts` の `WORDMARK`、色は `styles.css` の `.wordmark`）。図案を変えたらここも直す。`assets/icon.svg` を置き換え、`assets/mark.svg`（ヘッダーとファビコン用。`icon.svg` の図形から ilog の字だけを外し、m とシークバーを大きく切り出したもの）も同じ図形で作り直す。PNG は画面のスクリーンショットで作る: `dev/mark.html` を 32px で `favicon-32.png`、`icon-180.png`（ホーム画面に追加したときのアイコン）はアプリのアイコンと同じ形にするため、アプリの `apps/mobile/assets/images/icon.png` を `sips -z 180 180` で縮めて作る（2026-12-15 から。アプリのアイコンは m とシークバーだけ）。ワードマークを変えたら `dev/og.html` にも写し、`og.png` を作り直す（下の行） |
| キャッチコピーを変える | `index.html` の `<title>`・description・og・見出しと、`dev/og.html`（`og.png` も作り直す） |
| OGP 画像（`assets/og.png`）を作り直す | 左にワードマークと見出しと説明、右に 4 つのテーマの主役を並べ、サイトのライトモードで 1200×630 に収めたもの（2026-12-22 に作り直した。それまではヒーローのスマホの絵）。元は `dev/og.html` で、色は `styles.css` をそのまま読み、ワードマークと見出しは `index.html` と同じマークアップを写している（ヘッダーや見出しを直したら、こちらも写し直す）。主役の切り抜きは `dev/og/`。ここで決めているのは大きさと置き場所だけ（見出しはリンクのプレビューで小さく出ても読めるようサイトより大きくする）。撮り方: `"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --hide-scrollbars --force-device-scale-factor=1 --window-size=1200,630 --blink-settings=preferredColorScheme=1 --virtual-time-budget=5000 --screenshot="$PWD/assets/og.png" "file://$PWD/dev/og.html"`（`preferredColorScheme=1` がライト、`0` がダーク。Mac の設定に関係なくこちらが効く）。撮ったら画像を開いて、崩れ・切れ・書体の抜けが無いことを見る。差し替えたら、SNS や Slack が古い画像を覚えているので、5 ページの `og:image` の `?v=3` の数字を 1 つ上げる |
| 絵と写真を差し替える | `assets/hero/`（ヒーロー。スマホから主役が飛び出す絵。背景は透過で、後ろの丸だけ CSS が描く）、`assets/photos/`（ログの例のカード。1200×800）、`assets/scenes/`（フィルムの節と使い方のページ。3×3 の 1 枚）、`dev/og/`（OGP の主役）。どれも `family`・`pet`・`wedding`・`festival` の 4 枚で、テーマごとに同じ人物・犬を使う。大きさを変えたら `index.html` の `width`・`height` も直す（ヒーローはテストが見る）。スマホの中の画面はアプリの実際の画面なので、アプリの見た目が大きく変わったら作り直す（2026-12-25 に、アプリ 1.0.1 の画面で作り直した）。ログの節のリアクションの絵は `assets/reaction.webp`（810×1452）で、人物が左と下で切れているため、`.react` の左下にぴったり付けて置く |
| 紹介の映像を差し替える | ヒーローのすぐ下の節（`#movie`）の `assets/movie/milog.mp4`（720×1280・37.5 秒・音楽つき・約 7MB）と、止まっているときの絵 `assets/movie/poster.webp`。SNS 用と同じ映像から、最後の「iPhoneで無料で試す」のボタンだけを外したもの（ページに本物のボタンがあるため）。押すまで読み込まず（`preload="none"`）、勝手に流さない・くり返さない。リポジトリに積もるので、差し替えは映像を作り直したときだけにする |
| App Store の公式バッジを使いたくなったら | いまはふつうのボタンで開いている（2026-12-25 に公開し、TestFlight の案内から替えた）。バッジを使うときは Apple が配布する公式の画像を使う（自作しない） |

ヘッダーとフッターは 5 ページに同じ HTML を書いている。直すときは 5 つとも直す。

## 有料の機能（milog Plus）を出すとき

初期リリースでは有料の機能を出さないので、特定商取引法にもとづく表記は置いていない（表示の義務は、通信販売で有料のものを売るときにかかる）。出すときは次を同じ PR で直す。

- `tokushoho.html` を足す（販売事業者、価格、支払いの時期と方法、提供の時期、解約、返金）。個人の住所と電話は「請求があれば遅滞なく開示します」と書けば省ける。全ページのフッターと `tests/site.test.mjs` の `pages` にも足す。
- `terms.html` の「4. 料金」を、自動更新のサブスクの条件（更新・解約・返金は Apple の手続き）に差し替え、改定日を書く。
- アプリは `siteLinks.ts` に `tokushoho` を足し、設定画面とペイウォールに並べる。

## App Store に申請する前に

- ~~問い合わせフォームの URL を入れる~~（2026-12-15 に入れた。`site.js` の `contactFormUrl`）。
- 入れる URL は回答用のもの（`https://forms.gle/…` か `https://docs.google.com/forms/d/…/viewform`）。編集用（`…/edit`）は通らない。
- アプリの機能や、扱うデータ（集める情報・保存先・共有の範囲・削除）を変えたら、`privacy.html` と `support.html` も直す。手順や上限（ログの作り方・招待・撮影の長さ・人数・フィルム）を変えたら `guide.html` も直す。利用の条件（使える年齢・料金・禁止事項など）を変えたら `terms.html` も直す。
- 使える年齢は 13 歳以上（18 歳未満は保護者の同意。milog #61 で決定）。App Store Connect の年齢区分の質問票には事実どおり答え、出た区分が 13+ より低ければ 13+ に上げる。

## 決まり

- 載せるのはアプリに実装済みの機能だけ。
- パスは相対（`./styles.css`）。`/` で始めない（`/milog-lp/` 配下で配信されるため）。
- 外部の CSS・スクリプト・フォント・画像を読み込まない。絵文字を使わない（リアクションの絵文字は、アプリの読み上げと同じ「笑った」「ハート」「泣いた」「きらきら」「うるうる」で書く。BGM の曲名の前の絵文字も書かない）。
- 個人のメールアドレスや氏名を書かない。
- 生きもの（`index.html` の `<svg class="mascot">`）の図形は `assets/icon.svg` と同じにする。ロゴを差し替えたら、こちらの `d` と目の座標も写し直す（ずれるとテストが落ちる）。
- 動きは CSS だけで付け、「視差効果を減らす」設定では止める。入場の動きはヒーローだけで、読み込んだときに一度。スクロールで中身を出す演出・ホバーでの傾き・止まらない繰り返しは使わない（繰り返す動きは回数を決めて、アイコンと同じ姿で止める）。
- ヒーローの絵・ログの例の写真・フィルムの節の写真は、子育て・ペット・結婚式・文化祭の 4 つ（2026-12-22 に作り直した。人物と犬は AI で作った架空のもの）。案の切り替えは `<main>` の先頭のラジオボタン 1 組で持ち、ヒーローとフィルムの節を一緒に切り替える。スクリプトは使わない（ラベルは各節に置き、`#scene-…:checked ~ *` で見る）。
- 見出しの上に小さなラベルを置かない。絵の下に注記を付けない（画面がイメージである旨はフッターに一度だけ）。
- 5 ページの画面に出る文字（`<title>`・description・og・alt・aria-label を含む）は、日本語と半角の英数字のあいだに空白を入れない（「10秒」「AIが」「iPhoneで」「2026年12月7日」）。英単語どうし（「Expo Push Service」）は空白のまま。「App Store」の中の空白もそのままで、前後には空白を入れない。検索のことは「言葉」ではなく「テキスト」と書く。どちらもテストが見る。
- `index.html` と `guide.html` の見出しと文は、文節の切れ目に `<wbr>` を入れる（`<main class="phrases">` の中は `<wbr>` でしか折り返さない。`word-break: auto-phrase` は Safari で効かない）。句の中の半角スペースは `&nbsp;`、「」で始まる句は `<span class="nw">` でまとめる（Safari は「の直後でも折り返すため）。確かめるときは Chrome ではなく iPhone の Safari（Simulator でよい）で見る。
- 色は `styles.css` の変数の定義行だけに書く。丸い書体は端末に入っているもの（`--font-round`）を使い、フォントのファイルは置かない。
