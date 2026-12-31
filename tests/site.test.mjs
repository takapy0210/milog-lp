import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const pages = ["index.html", "guide.html", "support.html", "privacy.html", "terms.html", "join.html"];
// スクリプトを使うのは、招待コードをリンクから読むページだけ
const scriptPages = { "join.html": ["./join.js"] };
// 文節で折り返すページ(<main class="phrases">)
const phrasePages = ["index.html", "guide.html"];
const read = (name) => readFileSync(join(root, name), "utf8");
const BASE = "https://takapy0210.github.io/milog-lp/";

for (const page of pages) {
  test(`${page}: 基本のメタ情報がある`, () => {
    const html = read(page);
    assert.match(html, /^<!DOCTYPE html>\s*<html lang="ja">/);
    assert.match(html, /<meta charset="UTF-8">/);
    assert.match(html, /<meta name="viewport" content="width=device-width, initial-scale=1">/);
    assert.match(html, /<title>[^<]*milog[^<]*<\/title>/);
    assert.match(html, /<meta name="description" content="[^"]{20,}">/);
    assert.match(html, /<link rel="stylesheet" href="\.\/styles\.css">/);
    const scripts = [...html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)].map((m) => [m[1].match(/src="([^"]+)"/)?.[1], m[2]]);
    assert.deepEqual(scripts, (scriptPages[page] ?? []).map((src) => [src, ""]), "スクリプトを使わない(リンクは HTML に直接書く)");
    assert.match(html, /<main[\s>]/);
  });

  test(`${page}: アプリ名は小文字の milog で書く(ホーム画面の表示名とロゴに合わせる)`, () => {
    assert.doesNotMatch(read(page), /Milog/);
  });

  test(`${page}: ヘッダーとフッターから各ページへ行ける`, () => {
    const html = read(page);
    const header = html.match(/<header class="site-header">[\s\S]*?<\/header>/)?.[0] ?? "";
    const footer = html.match(/<footer class="site-footer">[\s\S]*?<\/footer>/)?.[0] ?? "";
    assert.match(header, /href="\.\/"/);
    assert.match(header, /<nav aria-label="サイト"><a href="\.\/guide\.html">使い方<\/a><a href="\.\/support\.html">サポート<\/a><\/nav>/);
    assert.match(footer, /href="\.\/guide\.html"/);
    assert.match(footer, /href="\.\/support\.html"/);
    assert.match(footer, /href="\.\/privacy\.html"/);
    assert.match(footer, /href="\.\/terms\.html"/);
  });

  test(`${page}: 手元の参照先がすべて在り、ルート相対を使わない`, () => {
    const refs = [...read(page).matchAll(/\s(?:href|src)="([^"]+)"/g)].map((m) => m[1]);
    for (const ref of refs) {
      assert.ok(!ref.startsWith("/"), `ルート相対は Pages のサブパスで壊れる: ${ref}`);
      if (/^(https?:|mailto:|#)/.test(ref)) continue;
      const path = ref.split("#")[0].split("?")[0];
      const target = path === "./" ? "index.html" : path;
      assert.ok(existsSync(join(root, target)), `${ref} が無い`);
    }
  });

  test(`${page}: 外部のリソースを読み込まない・絶対 URL は自サイトだけ`, () => {
    const html = read(page);
    assert.doesNotMatch(html, /<(?:script|img|iframe|video|source)[^>]+src="https?:/);
    assert.doesNotMatch(html, /<link[^>]+rel="(?:stylesheet|preconnect|preload)"[^>]+href="https?:/);
    for (const m of html.matchAll(/<(?:meta|link)[^>]+(?:content|href)="(https?:[^"]+)"/g)) {
      assert.ok(m[1].startsWith(BASE), `${m[1]} は ${BASE} で始める`);
    }
  });

  test(`${page}: 絵文字と色の直値を使わない`, () => {
    const html = read(page);
    assert.doesNotMatch(html, /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
    const withoutMeta = html.replace(/<meta name="theme-color"[^>]*>/g, "");
    assert.doesNotMatch(withoutMeta, /#[0-9A-Fa-f]{6}\b|#[0-9A-Fa-f]{3}\b(?![0-9A-Za-z_-])/);
    assert.doesNotMatch(html, /\sstyle="[^"]*(?:rgb|hsl)\(/);
  });
}

test(`${pages.join("・")}: 日本語と半角の英数字のあいだに空白を入れず、「言葉」ではなく「テキスト」と書く`, () => {
  const JP = "\\u3000-\\u303F\\u3040-\\u309F\\u30A0-\\u30FF\\u4E00-\\u9FFF\\uFF00-\\uFFEF";
  const gap = new RegExp(`[${JP}](?:\\s|&nbsp;)+[A-Za-z0-9]|[A-Za-z0-9](?:\\s|&nbsp;)+[${JP}]`);
  for (const page of pages) {
    const html = read(page);
    // 画面に出る文字(タグの外)と、読み上げ・検索に出る属性の値を見る
    const texts = [...html.matchAll(/>([^<]+)</g)].map((m) => m[1]);
    const attrs = [...html.matchAll(/\s(?:content|alt|aria-label|title)="([^"]*)"/g)].map((m) => m[1]);
    for (const s of [...texts, ...attrs]) {
      assert.doesNotMatch(s, gap, `${page}: ${s.trim().slice(0, 60)}`);
      assert.ok(!s.includes("言葉"), `${page}: ${s.trim().slice(0, 60)}`);
    }
  }
});

test("index.html・guide.html: 未実装の機能を告知しない", () => {
  for (const page of phrasePages) {
    const html = read(page).replaceAll("&nbsp;", " ");
    for (const word of ["事前登録", "先行登録", "料金", "プラン", "Plus", "まとめ動画", "ハイライト", "Vlog", "vlog", "¥", "近日追加", "リール", "今週"]) {
      assert.ok(!html.includes(word), `${page}: 「${word}」は載せない`);
    }
  }
});

test("事実より軽い言い回し・守れない約束を書かない", () => {
  const text = read("privacy.html") + read("support.html");
  for (const phrase of [
    "しばらく残る", // 削除しても自動では消えない(依頼があるまで残る)
    "アプリ内でもお知らせ", // アプリ内に知らせる手段が無い
    "新しいアカウントになります", // 入れ直したときの挙動は端末しだいで断定できない
    "だけが期限つきの URL で見られる", // URL を持っていれば期限内は誰でも見られる
  ]) {
    assert.ok(!text.includes(phrase), `「${phrase}」は事実と合わない`);
  }
});

test("privacy.html: 削除しても残ること・保存している項目・共有の範囲を書いている", () => {
  const html = read("privacy.html");
  for (const phrase of ["サーバーに残ります", "開始日", "判定", "ほかのログの名前", "自分の端末に保存", "メンバーを外すこと", "招待コードを作り直す", "抜けた人・外された人", "アプリを使った日", "ログの出来事", "既読の位置", "30日"]) {
    assert.ok(html.includes(phrase), `「${phrase}」の説明が無い`);
  }
});

test("support.html: 通知欄は下のタブのベル(お知らせ)から開き、通知を切っていても載り、開くと数字が消える", () => {
  const html = read("support.html");
  for (const phrase of ["画面の下のタブにあるベル（お知らせ）を押すと、通知欄が開きます", "通知をオフにしていても", "数字は消えます"]) {
    assert.ok(html.includes(phrase), `「${phrase}」の説明が無い`);
  }
});

test("support.html: 1つのログの人数の上限はアプリと同じ12人", () => {
  assert.match(read("support.html"), /作った人を含めて12人まで/);
});

const require = createRequire(import.meta.url);
const { SITE, contactHref, appStoreHref } = require("../site.js");
const FORM_LINK = (url) => `<a class="button" href="${url}" target="_blank" rel="noopener">問い合わせフォームを開く</a>`;

test("問い合わせ欄(サポート・プライバシーポリシー・利用規約)は、Google フォームを開くボタン", () => {
  for (const page of ["support.html", "privacy.html", "terms.html"]) {
    const html = read(page);
    assert.ok(html.includes(FORM_LINK(SITE.contactFormUrl)), `${page} に問い合わせフォームのボタン`);
    assert.ok(!html.includes("準備中"), `${page}: フォームはもうある`);
  }
});

test("外へのリンクは site.js の URL と同じ・新しいタブで開き opener を渡さない", () => {
  for (const page of pages) {
    for (const m of read(page).matchAll(/<a [^>]*href="(https:[^"]+)"[^>]*>/g)) {
      assert.ok([SITE.contactFormUrl, SITE.appStoreUrl].includes(m[1]), `${page}: ${m[1]}`);
      assert.match(m[0], /target="_blank" rel="noopener"/, m[0]);
    }
  }
});

const STORE_BUTTON = `<a class="button" href="${SITE.appStoreUrl}" target="_blank" rel="noopener">App Storeからダウンロード</a>`;
const STORE_QR = '<img src="assets/app-store-qr.svg" width="148" height="148" alt="App Storeのmilogのページを開くQRコード">';

// 2026-12-25 に App Store で公開した。それまでの TestFlight・β版の案内を残さない
test("どのページにも、TestFlight とベータ版の案内が残っていない", () => {
  for (const page of pages) {
    assert.doesNotMatch(read(page).replaceAll("<wbr>", ""), /testflight|ベータ|β版|先行公開/i, page);
  }
});

test("index.html: App Store から入れられることを、ヒーロー・入れ方・締めの3か所で示す", () => {
  const html = read("index.html").replaceAll("<wbr>", "").replaceAll("&nbsp;", " ");
  assert.equal(html.split(STORE_BUTTON).length - 1, 3);
  const hero = html.match(/<section class="section hero">[\s\S]*?<\/section>/)?.[0] ?? "";
  assert.ok(hero.includes(STORE_BUTTON), "ヒーローにボタン");
  const install = html.match(/<section class="section" id="install">[\s\S]*?<\/section>/)?.[0] ?? "";
  assert.match(install, /<h2>App Storeで配信中<\/h2>/);
  for (const phrase of ["無料", "iOS 16.4以降", "「入手」", "ユーザー名だけで始められます", "問い合わせフォーム"]) {
    assert.ok(install.includes(phrase), `入れ方の節に「${phrase}」`);
  }
});

test("index.html: ヒーローの下線は「私たちの思い出」", () => {
  const html = read("index.html");
  assert.match(html, /<h1>[\s\S]*<span class="marker">私たちの思い出<\/span>[\s\S]*<\/h1>/);
});

test("styles.css: 色の直値は変数の定義行だけ・外部を読み込まない", () => {
  const css = read("styles.css");
  assert.doesNotMatch(css, /@import|url\(\s*["']?https?:/);
  for (const [i, lineText] of css.split("\n").entries()) {
    if (/#[0-9A-Fa-f]{3,8}\b|rgba?\(|hsla?\(/.test(lineText)) {
      assert.match(lineText, /^\s*--[\w-]+:/, `styles.css:${i + 1} は変数にする: ${lineText.trim()}`);
    }
  }
  assert.match(css, /@media \(prefers-color-scheme: dark\)/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
});


test("contactHref: Google フォームの https URL だけを通す", () => {
  assert.equal(contactHref("https://docs.google.com/forms/d/e/abc123/viewform"), "https://docs.google.com/forms/d/e/abc123/viewform");
  assert.equal(contactHref("  https://forms.gle/AbCd1234  "), "https://forms.gle/AbCd1234");
  assert.equal(contactHref("https://docs.google.com/forms/d/abc_-123/viewform?usp=sf_link"), "https://docs.google.com/forms/d/abc_-123/viewform?usp=sf_link");
  // 編集用の URL の貼り間違いと、/forms/ の外へ出る形は通さない
  for (const bad of ["https://docs.google.com/forms/d/abc123/edit", "https://docs.google.com/forms/../document/d/xyz/edit",
    "https://docs.google.com/forms/../url?q=%68ttps%3A%2F%2Fevil.example", "https://docs.google.com/forms/u/0/",
    "https://docs.google.com/forms//evil.example", "https://forms.gle/x?next=//evil.example",
    "https://docs.google.com/forms/d/e/abc123/viewform?usp=sf_link&next=//evil.example"]) {
    assert.equal(contactHref(bad), null, bad);
  }
  for (const bad of ["", "   ", undefined, null, 42, "http://forms.gle/x", "javascript:alert(1)",
    "https://example.com/forms.gle/x", "https://docs.google.com.evil.example/forms/x",
    "https://forms.gle/", "https://forms.gle/a b", 'https://forms.gle/a"onclick="x']) {
    assert.equal(contactHref(bad), null, String(bad));
  }
});

test("site.js の URL は、Google フォームの回答用と App Store の milog のページ", () => {
  assert.equal(contactHref(SITE.contactFormUrl), SITE.contactFormUrl);
  assert.equal(appStoreHref(SITE.appStoreUrl), SITE.appStoreUrl);
  for (const bad of ["", "http://apps.apple.com/jp/app/id6843539352", "https://apps.apple.com/jp/app/id1", "https://apps.apple.com.evil.example/jp/app/id6843539352",
    "https://apps.apple.com/jp/app/milog/id6843539352", "https://apps.apple.com/jp/app/id6843539352?x=1", "https://apps.apple.com/jp/developer/id6843539352"]) {
    assert.equal(appStoreHref(bad), null, bad);
  }
});

test("ロゴは決定したアプリアイコン(生きものの m と ilog、シークバーの赤い点)", () => {
  const svg = readFileSync(join(root, "assets", "icon.svg"), "utf8");
  assert.match(svg, /<circle cx="[\d.]+" cy="[\d.]+" r="27" fill="#C93A3A"\/>/, "シークバーの再生位置(i の点)");
  assert.match(svg, /stroke-opacity="0\.28"/, "シークバーの薄い側");
  assert.doesNotMatch(svg, /<text|<image|href=|<style|font-family/, "文字・画像・外部参照を含まない");
  // PNG の IHDR から幅と高さを読む
  const size = (name) => {
    const data = readFileSync(join(root, "assets", name));
    return [data.readUInt32BE(16), data.readUInt32BE(20)];
  };
  assert.deepEqual(size("favicon-32.png"), [32, 32]);
  assert.deepEqual(size("icon-180.png"), [180, 180]);
  assert.deepEqual(size("og.png"), [1200, 630]);
});

test("OGP 画像の URL は全ページで同じ(差し替えたら ?v= の数字を上げて、SNS に古い画像を使わせない)", () => {
  const urls = pages.map((page) => read(page).match(/<meta property="og:image" content="([^"]+)">/)?.[1]);
  assert.match(urls[0], /^https:\/\/takapy0210\.github\.io\/milog-lp\/assets\/og\.png\?v=\d+$/);
  for (const [i, url] of urls.entries()) assert.equal(url, urls[0], pages[i]);
});

test("小さい表示(ヘッダーとファビコン)は、m とシークバーだけを大きく切り出したマークを使う", () => {
  const shapes = (svg) => svg.match(/<(?:path|circle)[^>]*\/>/g) ?? [];
  const icon = shapes(readFileSync(join(root, "assets", "icon.svg"), "utf8"));
  const markSvg = readFileSync(join(root, "assets", "mark.svg"), "utf8");
  const mark = shapes(markSvg);
  // アイコンの図形をそのまま使う(座標を写し間違えない)。外すのは ilog の字だけ
  assert.equal(mark.length, icon.length - 1);
  for (const shape of mark) assert.ok(icon.includes(shape), shape);
  assert.ok(mark.some((shape) => shape.includes('r="27" fill="#C93A3A"')), "シークバーの赤い点");
  assert.doesNotMatch(markSvg, /<text|<image|href=|<style|font-family/);
  const [x, y, width, height] = markSvg.match(/viewBox="([^"]+)"/)[1].split(" ").map(Number);
  assert.equal(width, height, "正方形");
  assert.ok(width < 700, "アイコン(1024)より大きく切り出す");
  assert.ok(x <= 259 - 45 && x + width >= 774 + 45 && y <= 205 - 45, "図がはみ出さない");
  for (const page of pages) {
    const html = read(page);
    assert.match(html, /<a class="brand" href="\.\/" aria-label="milog"><img src="\.\/assets\/mark\.svg" alt="" width="32" height="32"><svg class="wordmark" /, page);
    assert.match(html, /<link rel="icon" href="\.\/assets\/mark\.svg" type="image\/svg\+xml">/, page);
    assert.match(html, /<link rel="apple-touch-icon" href="\.\/assets\/icon-180\.png">/, `${page}: ホーム画面用はアプリアイコンのまま`);
  }
});

test("ヘッダーの「milog」は、アプリのホームの左上と同じワードマークで描く", () => {
  // アプリの apps/mobile/src/components/brand/paths.ts の WORDMARK と同じ座標(m・しっぽ・目はアイコンの図形、ilog は拡大して右に並べる)
  const icon = readFileSync(join(root, "assets", "icon.svg"), "utf8");
  const d = (needle) => icon.match(new RegExp(`<path d="(${needle}[^"]*)"`))[1];
  const [, cx, cy, r] = icon.match(/<circle cx="([\d.]+)" cy="([\d.]+)" r="(24)"/);
  for (const page of pages) {
    const html = read(page);
    const svg = html.match(/<svg class="wordmark"[\s\S]*?<\/svg>/)?.[0];
    assert.ok(svg, page);
    assert.match(svg, /^<svg class="wordmark" viewBox="250 140 1345 480" aria-hidden="true">/, `${page}: 読み上げはリンクの名前(milog)にまかせる`);
    assert.ok(svg.includes(`<path class="wordmark-m" d="${d("M304.7")}"/>`), `${page}: m`);
    assert.ok(svg.includes(`<path class="wordmark-tail" d="${d("M729.3")}"/>`), `${page}: しっぽ`);
    assert.ok(svg.includes(`<circle class="wordmark-eye" cx="${cx}" cy="${cy}" r="${r}"/>`), `${page}: 目`);
    assert.ok(svg.includes('<g transform="translate(263 -902) scale(1.85)"><path class="wordmark-ilog" d="M326.4 649V745'), `${page}: ilog`);
    assert.ok(svg.includes('<circle class="wordmark-dot" cx="867" cy="200" r="46"/>'), `${page}: i の赤い点`);
    assert.doesNotMatch(svg, /\s(?:fill|stroke|style)="/, "色と線は CSS で決める");
  }
});

test("index.html: 生きもの(マスコット)はアイコンと同じ図形で、読み上げからは隠す", () => {
  const html = read("index.html");
  const icon = readFileSync(join(root, "assets", "icon.svg"), "utf8");
  const mascots = html.match(/<svg class="mascot"[\s\S]*?<\/svg>/g) ?? [];
  assert.equal(mascots.length, 2, "ヒーローと締めの 2 か所");
  const d = (needle) => icon.match(new RegExp(`<path d="(${needle}[^"]*)"`))[1];
  const [, cx, cy, r] = icon.match(/<circle cx="([\d.]+)" cy="([\d.]+)" r="(24)"/);
  for (const svg of mascots) {
    assert.match(svg, /^<svg class="mascot" viewBox="[\d. ]+" aria-hidden="true">/);
    assert.ok(svg.includes(`<path class="mascot-m" d="${d("M304.7")}"/>`), "m");
    assert.ok(svg.includes(`<path class="mascot-tail" d="${d("M729.3")}"/>`), "しっぽ");
    assert.ok(svg.includes(`<circle class="mascot-eye" cx="${cx}" cy="${cy}" r="${r}"/>`), "目");
    assert.ok(svg.includes('<circle class="seek-dot" cx="271.7" cy="570" r="27"/>'), "シークバーの点");
    assert.doesNotMatch(svg, /\s(?:fill|stroke|style)="/, "色と線は CSS で決める");
  }
});

test("styles.css: 動きは「視差効果を減らす」で止まり、スクロールで中身を出す演出・傾き・止まらない動きを使わない", () => {
  const css = read("styles.css");
  const reduce = css.slice(css.indexOf("@media (prefers-reduced-motion: reduce)"));
  assert.match(reduce, /animation: none !important/);
  // カードやカードの列をスクロールでふわっと出さない(どの節も同じ出方になり、対応しないブラウザとの差も生む)
  assert.doesNotMatch(css, /animation-timeline/);
  // ホバーで傾けない
  assert.doesNotMatch(css, /:hover[^{]*\{[^}]*rotate/);
  // 5 秒を超えて動き続けるもの(止めるボタンが無いもの)を置かない: 繰り返しの動きは回数を決める
  for (const m of css.matchAll(/animation: ([^;]+);/g)) {
    assert.doesNotMatch(m[1], /infinite/, `止まらない動き: ${m[1]}`);
  }
  // 止まったときの生きものは、アイコンと同じ位置(シークバーの 11.4%)
  assert.match(css, /\.seek-dot \{[^}]*transform: translateX\(54\.7px\)/);
  assert.match(css, /\.seek-done \{[^}]*stroke-dashoffset: 88\.6/);
});

test("index.html・guide.html: 見出しの上に小さなラベル(eyebrow)を置かず、絵の下に注記を付けない", () => {
  assert.doesNotMatch(read("styles.css"), /\.eyebrow/, "使わなくなったスタイルを残さない");
  for (const page of phrasePages) {
    const html = read(page);
    assert.doesNotMatch(html, /class="eyebrow"/, page);
    const main = html.match(/<main class="phrases">[\s\S]*<\/main>/)?.[0] ?? "";
    assert.doesNotMatch(main, /<figcaption/, page);
    // 画面がイメージであることは、フッターに一度だけ書く
    const footer = html.match(/<footer class="site-footer">[\s\S]*?<\/footer>/)?.[0] ?? "";
    assert.ok(footer.replaceAll("<wbr>", "").includes("画面はイメージです。実際の画面と異なる場合があります。"), page);
  }
});

test("index.html: ヒーローの絵は、テーマごとの主役がスマホから飛び出す画像(説明を付け、選んでいないものは後から読む)", () => {
  const html = read("index.html");
  const arts = [...html.matchAll(/<figure class="hero-art (\w+) scene-only tint-\w+"><img src="\.\/assets\/hero\/(\w+)\.webp" width="(\d+)" height="(\d+)" alt="([^"]+)"( loading="lazy")?><\/figure>/g)];
  assert.deepEqual(arts.map((m) => m[1]), ["family", "pet", "wedding", "festival"]);
  for (const [i, [, id, file, width, height, alt, lazy]] of arts.entries()) {
    assert.equal(file, id);
    assert.ok(alt.length > 10, `${id} の説明`);
    // 読み込んだときに高さが変わらないよう、画像と同じ大きさを書く(WebP の VP8X ヘッダーから読む)
    const data = readFileSync(join(root, "assets", "hero", `${id}.webp`));
    assert.equal(data.toString("latin1", 12, 16), "VP8X", "背景が透ける");
    assert.deepEqual([Number(width), Number(height)], [data.readUIntLE(24, 3) + 1, data.readUIntLE(27, 3) + 1], id);
    assert.equal(Boolean(lazy), i > 0, "はじめに見える 1 枚だけをすぐ読む");
  }
  const css = read("styles.css");
  assert.match(css, /\.hero-art::before \{[^}]*background: var\(--tint\);/, "後ろの丸はテーマの色");
  assert.match(css, /\.phone-grid \{[^}]*grid-template-columns: repeat\(3, 1fr\);/);
  // スマホのブラウザでも絵の全体を見せる(下をぼかして切らない)
  assert.doesNotMatch(css, /\.(?:phone-screen|hero-art) [^}]*mask-image/);
});

test("index.html: ヒーローの絵とフィルムの節は、子育て・ペット・結婚式・文化祭をスクリプトなしで一緒に切り替えられる", () => {
  const html = read("index.html");
  const css = read("styles.css");
  const main = html.match(/<main class="phrases">[\s\S]*<\/main>/)?.[0] ?? "";
  const names = { family: "子育て", pet: "ペット", wedding: "結婚式", festival: "文化祭" };
  // 選んでいる案は <main> の先頭のラジオボタン 1 組だけで持ち、後ろの節すべてが兄弟セレクタで見る
  assert.match(main, /^<main class="phrases">\s*<input class="scene-input" type="radio" name="scene" id="scene-family" checked>\s*<input class="scene-input" type="radio" name="scene" id="scene-pet">\s*<input class="scene-input" type="radio" name="scene" id="scene-wedding">\s*<input class="scene-input" type="radio" name="scene" id="scene-festival">/);
  // ラベルを押してもページが飛ばないように、ラジオボタンは画面に固定しておく
  assert.match(css, /\.scene-input \{[^}]*position: fixed;/);
  const hero = html.match(/<section class="section hero">[\s\S]*?<\/section>/)?.[0] ?? "";
  const film = html.match(/<section class="section" id="film">[\s\S]*?<\/section>/)?.[0] ?? "";
  for (const [id, label] of Object.entries(names)) {
    for (const [where, part] of [["ヒーロー", hero], ["フィルムの節", film]]) {
      assert.match(part, new RegExp(`<label for="scene-${id}">${label}</label>`), `${where}: ${label}`);
    }
    assert.match(hero, new RegExp(`<figure class="hero-art ${id} scene-only`), id);
    assert.match(film, new RegExp(`<span class="film-name scene-only ${id}">[^<]+</span>`), `${id} の名前`);
    assert.match(film, new RegExp(`<span class="film-date scene-only ${id}">`), `${id} の期間`);
    assert.match(film, new RegExp(`<span class="film-tags scene-only ${id}">`), `${id} のタグ`);
    assert.match(film, new RegExp(`<span class="film-out scene-only ${id}">`), `${id} のフィルム`);
    assert.match(css, new RegExp(`#scene-${id}:checked ~ \\* \\.scene-only:not\\(\\.${id}\\)`), `${id} 以外を隠す`);
    // 写真は手元の画像だけ(外部を読み込まない)
    assert.ok(statSync(new URL(`../assets/scenes/${id}.webp`, import.meta.url)).size > 0, `${id}.webp`);
    assert.ok(css.includes(`url("./assets/scenes/${id}.webp")`), id);
  }
  // フィルムの節の動画も写真にする(撮った人は 3 人)
  const clips = film.match(/<span class="thumb shot\d">/g) ?? [];
  assert.equal(clips.length, 9);
});

test("index.html: ヒーローのボタンの下に、無料であることと対応する iOS を小さく書く", () => {
  const hero = read("index.html").match(/<section class="section hero">[\s\S]*?<\/section>/)?.[0] ?? "";
  assert.match(hero.replaceAll("<wbr>", "").replaceAll("&nbsp;", " "), /<p class="small muted">無料。iOS 16.4以降のiPhoneで使えます。<\/p>/);
  assert.doesNotMatch(hero, /hero-note/, "β版の注記は外した");
  const css = read("styles.css");
  assert.doesNotMatch(css, /hero-note/);
  assert.doesNotMatch(read("index.html") + css, /theme-row|swatch/, "使わなくなったスタイルを残さない");
});

test("styles.css: 録画の赤は変数で持ち、ライトとダークで変える", () => {
  const css = read("styles.css");
  const dark = css.slice(css.indexOf("@media (prefers-color-scheme: dark)"), css.indexOf("*, *::before"));
  assert.match(css.slice(0, css.indexOf("@media (prefers-color-scheme: dark)")), /--rec: #C93A3A;/);
  assert.match(dark, /--rec: #FF6B6B;/);
});

test("styles.css: 締めのパネルは、ライトが白・ダークが黒(カードと同じ面の色)で、枠と影で縁を出す", () => {
  const css = read("styles.css");
  assert.match(css, /\.closing > \.wrap \{[^}]*background: var\(--surface\);[^}]*border: 1px solid var\(--border\);[^}]*box-shadow: var\(--shadow-card\);/);
  assert.match(css, /\.closing \.mascot \{[^}]*--eye: var\(--surface\);/, "目はパネルの色で抜く");
  assert.doesNotMatch(css, /--closing-bg|--rec-on-pastel/, "使わなくなった変数を残さない");
});

test("スマホ幅では縦を詰める: 入れ方の手順は横並びの行、ログの例は横に送る列", () => {
  const html = read("index.html");
  assert.match(html, /<ol class="grid cols-3 steps rows">/);
  assert.match(html, /<ul class="grid pair scroller">/);
  const css = read("styles.css");
  const at = css.indexOf("@media (max-width: 719px)");
  assert.ok(at > 0);
  const mobile = css.slice(at, css.indexOf("@media (min-width: 720px)"));
  assert.match(mobile, /\.rows > \.card \{[^}]*grid-template-columns: auto 1fr;/);
  assert.match(mobile, /\.scroller \{[^}]*overflow-x: auto;[^}]*scroll-snap-type: x mandatory;/);
  assert.match(mobile, /\.scroller > \* \{[^}]*scroll-snap-align: start;/);
});

test("index.html: 使い方は 10 秒のシークバーに沿った 4 つの点、できることは枠の無い一覧", () => {
  const html = read("index.html");
  const how = html.match(/<section class="section" id="how">[\s\S]*?<\/section>/)?.[0] ?? "";
  assert.match(how, /<ol class="timeline">/);
  assert.equal((how.match(/<li class="timeline-step">/g) ?? []).length, 4);
  const howText = how.replaceAll("<wbr>", "").replaceAll("&nbsp;", " ");
  assert.match(howText, /<h2>動画を撮るだけでAIが整理<\/h2>/);
  assert.ok(howText.includes("<h3>動画を撮影する</h3><p>アプリを起動し、動画を撮影。</p>"));
  assert.ok(howText.includes("<p>撮影した動画にAIがタグとキャプションを付けます。</p>"));
  assert.ok(howText.includes("<h3>テキストで探す</h3>"));
  assert.ok(howText.includes('<span class="step-no tone-purple">4</span><h3>みんなの動画を1本のフィルムに</h3>'), "4 つ目はフィルム");
  const howCss = read("styles.css");
  assert.match(howCss, /\.timeline \{ grid-template-columns: repeat\(4, 1fr\); gap: 32px; \}/, "PC では 4 つを横に並べる");
  assert.match(howCss, /right: calc\(\(100% - 96px\) \/ 4 - 22px\)/, "線は 4 つ目の点で終わる");
  const features = html.match(/<section class="section" id="features">[\s\S]*?<\/section>/)?.[0] ?? "";
  assert.match(features, /<ul class="feature-list">/);
  assert.match(features.replaceAll("<wbr>", ""), /<h2>撮りためた動画を、あとから見つけやすく<\/h2>/);
  assert.doesNotMatch(features, /class="card/, "同じ大きさの箱を並べない");
  // 項目は 3 つに絞り、この順に並べる(スワイプ・音声を外す・ユーザー名だけで始める・送った人のアイコン はサポートやアプリに任せ、フィルムは節を分ける)
  const titles = [...features.replaceAll("<wbr>", "").matchAll(/<h3>([^<]+)<\/h3>/g)].map((m) => m[1]);
  assert.deepEqual(titles, ["ログごとに整理", "ログをまたいでさがす", "端末に保存"]);
  assert.match(read("styles.css"), /\.feature-list \{ grid-template-columns: repeat\(3, 1fr\); \}/, "PC では 3 つを横に並べる");
  assert.ok(!features.includes("フィルム"), "フィルムは専用の節で書く(同じことを 2 度書かない)");
  const plain = features.replaceAll("<wbr>", "");
  for (const word of ["スワイプで次の動画へ", "音声を外して送る", "ユーザー名だけで始める"]) assert.ok(!plain.includes(word), word);
});

test("ヒーロー: スマホ幅では生きものを小さくして見出しの左に置き、スマホの絵をファーストビューに入れる", () => {
  const html = read("index.html");
  const head = html.match(/<div class="hero-head">[\s\S]*?<\/h1>\s*<\/div>/)?.[0] ?? "";
  assert.match(head, /^<div class="hero-head">\s*<svg class="mascot"[\s\S]*<\/svg>\s*<h1>/, "生きものが左、見出しが右");
  assert.doesNotMatch(head, /class="eyebrow"/, "ヒーローには小見出しを置かない");
  const css = read("styles.css");
  const mobile = css.slice(css.indexOf("@media (max-width: 719px)"), css.indexOf("@media (min-width: 720px)"));
  assert.match(mobile, /\.hero-head \{[^}]*display: flex;/);
  assert.match(mobile, /\.hero-head \.mascot \{[^}]*width: 76px;/);
});

test("index.html: 訴求(私が知らない私たちの思い出・それぞれが撮った動画が1本のフィルムに・AI の整理でテキストで探せる)を伝える", () => {
  const html = read("index.html").replaceAll("<wbr>", "").replaceAll("&nbsp;", " ");
  const text = (s) => s.replace(/<[^>]+>/g, "");
  assert.match(html, /<title>milog \| 私が知らない、私たちの思い出。<\/title>/);
  const h1 = text(html.match(/<h1>([\s\S]*?)<\/h1>/)?.[1] ?? "");
  assert.equal(h1, "私が知らない、私たちの思い出。");
  const lead = text(html.match(/<p class="lead">([\s\S]*?)<\/p>/)?.[1] ?? "");
  assert.equal(lead, "同じ時間を過ごしていても見ている景色は少しずつ違う。家族や友だち、それぞれ撮った動画が、1本のフィルムに。AIが自動で整理するから見返したい瞬間もテキストで探せます。");
  // 見出しだけでは動画のアプリと分からないので、すぐ下にサブコピーを置く。説明文で同じことを 2 度言わない(2026-12-31)
  const hero = html.match(/<section class="section hero">[\s\S]*?<\/section>/)?.[0] ?? "";
  assert.match(hero, /<\/h1>\s*<\/div>\s*<p class="hero-sub">[\s\S]*?<\/p>\s*<p class="lead">/, "見出し → サブ → 説明文の順");
  assert.equal(text(hero.match(/<p class="hero-sub">([\s\S]*?)<\/p>/)?.[1] ?? ""), "ひとりひとりの動画をつなげて、みんなの思い出に。");
  assert.equal(text(hero).split("みんなの思い出に").length, 2, "ヒーローで 1 度だけ");
  // 説明文(meta description・og:description)もヒーローの文に合わせる
  assert.ok(html.includes('<meta property="og:description" content="家族や友だち、それぞれ撮った動画が、1本のフィルムに。AIが自動で整理するから見返したい瞬間もテキストで探せます。">'));
  assert.ok(html.includes('<meta name="description" content="同じ時間を過ごしていても見ている景色は少しずつ違う。家族や友だち、それぞれ撮った動画が1本のフィルムになり、'));
});

test("index.html・guide.html: 日本語は文節で折り返す(Safari でも効く <wbr> と keep-all。auto-phrase は Chrome だけ)", () => {
  for (const page of phrasePages) {
    const html = read(page);
    const main = html.match(/<main class="phrases">[\s\S]*<\/main>/)?.[0];
    assert.ok(main, `${page}: main に phrases を付ける`);
    // 折り返しうる長さ(10 文字以上)の見出し・文は、文節の切れ目を持つ。
    // 行を <br> で決めて各行を nowrap にしたもの(トップの見出し)は折り返さないので、そのままでよい
    for (const m of main.matchAll(/<(h1|h2|h3|p|figcaption)\b[^>]*>([\s\S]*?)<\/\1>/g)) {
      const text = m[2].replace(/<[^>]+>/g, "").replaceAll("&nbsp;", " ");
      const fixedLines = /^<span class="nw">[\s\S]*<\/span>$/.test(m[2]) && m[2].split("<br>").every((l) => l.startsWith('<span class="nw">'));
      if (text.length >= 10 && !fixedLines) assert.match(m[2], /<wbr>/, `${page}: <${m[1]}> ${text}`);
    }
    // Safari は keep-all でも「の直後で折り返すので、かっこで始まる句は nowrap でまとめる
    for (const m of main.matchAll(/(.{0,17})「/g)) {
      if (m[1].endsWith("」")) continue; // 「…」「…」と続くときは、前のかっこと同じまとまり
      assert.ok(m[1].endsWith('<span class="nw">'), `${page}: ${main.slice(m.index, m.index + 40)}`);
    }
  }
  const css = read("styles.css");
  assert.match(css, /\.phrases :is\(h1, h2, h3, p, figcaption\) \{ word-break: keep-all; \}/);
  assert.doesNotMatch(css, /word-break: auto-phrase/, "Safari で効かない");
  assert.match(css, /\.nw \{ white-space: nowrap; \}/);
});

test("index.html: 節の並びは、ヒーロー → 紹介の映像 → ログの例と共有 → 使い方 → フィルム → できること → 入れ方 → 締め", () => {
  const html = read("index.html");
  const order = [...html.matchAll(/<section class="section(?: (hero|closing))?"(?: id="(\w+)")?>/g)].map((m) => m[1] ?? m[2]);
  assert.deepEqual(order, ["hero", "movie", "logs", "how", "film", "features", "install", "closing"]);
});

test("support.html: メンバーを外す・招待コードの作り直し・ログから抜ける の手順を書いている(milog #53)", () => {
  const html = read("support.html");
  for (const phrase of ["「…」から「メンバーと招待」を開いて", "招待コードを作り直す", "ログから抜けたい。", "「…」から「ログから抜ける」"]) {
    assert.ok(html.includes(phrase), `「${phrase}」の説明が無い`);
  }
  assert.ok(!html.includes("外す機能はありません"), "実装済みの機能を「無い」と書かない");
  assert.ok(!html.includes("ログの名前を押し"), "ログ名はただの見出し(milog #115)。メニューは右上の「…」");
});

test("support.html: 入れ方(App Store)・感想の送り先・フィルムの保存の選択肢", () => {
  const html = read("support.html");
  for (const phrase of ["milogを入れるには。", `<a href="${SITE.appStoreUrl}" target="_blank" rel="noopener">`, "感想や要望を伝えたい。", "向き（縦・横）", "画質（720p・1080p）"]) {
    assert.ok(html.includes(phrase), `「${phrase}」が無い`);
  }
});

test("index.html: ログの節に、リアクションで反応が届くことを絵つきで書く(アプリ 1.0.1)", () => {
  const html = read("index.html").replaceAll("<wbr>", "").replaceAll("&nbsp;", " ");
  const logs = html.match(/<section class="section" id="logs">[\s\S]*?<\/section>/)?.[0] ?? "";
  const react = logs.match(/<div class="react tint-orange">[\s\S]*?<\/div>\s*<\/div>/)?.[0] ?? "";
  assert.match(react, /<h3><span class="nw">「かわいい」が、<\/span>すぐ届く<\/h3>/);
  for (const phrase of ["5つの絵文字", "リアクション"]) assert.ok(react.includes(phrase), phrase);
  const [, width, height] = react.match(/<img src="\.\/assets\/reaction\.webp" width="(\d+)" height="(\d+)" alt="[^"]{10,}" loading="lazy">/) ?? [];
  const data = readFileSync(join(root, "assets", "reaction.webp"));
  assert.equal(data.toString("latin1", 12, 16), "VP8X", "背景が透ける");
  assert.deepEqual([Number(width), Number(height)], [data.readUIntLE(24, 3) + 1, data.readUIntLE(27, 3) + 1]);
});

test("index.html: 紹介の映像はヒーローのすぐ下に 1 本。押すまで読み込まず、勝手に流さない", () => {
  const html = read("index.html");
  const videos = html.match(/<video[^>]*>/g) ?? [];
  assert.equal(videos.length, 1);
  const movie = html.match(/<section class="section" id="movie">[\s\S]*?<\/section>/)?.[0] ?? "";
  assert.ok(movie.includes(videos[0]));
  assert.match(movie.replaceAll("<wbr>", ""), /<h2>動画でわかるmilog<\/h2>/);
  assert.ok(!html.includes("30秒"), "長さは見出しに書かない(作り直すたびに変わる)");
  for (const attr of ["controls", "playsinline", 'preload="none"', 'width="720"', 'height="1280"', 'poster="./assets/movie/poster.webp"', "aria-label="]) {
    assert.ok(videos[0].includes(attr), attr);
  }
  assert.doesNotMatch(videos[0], /autoplay|loop/, "止まらない動きを置かない");
  assert.ok(statSync(join(root, "assets/movie/poster.webp")).size < 200_000);
  assert.ok(statSync(join(root, "assets/movie/milog.mp4")).size < 8_000_000, "重くしない");
});

test("index.html: 最後の呼びかけは「1本の動画から、はじめよう」", () => {
  const html = read("index.html").replaceAll("<wbr>", "");
  assert.match(html, /<h2>1本の動画から、はじめよう<\/h2>/);
  assert.ok(!html.includes("今日の10秒"));
});

test("index.html: フィルムの節に、期間やタグを選んで・みんなの動画が撮影順に1本になることを書く", () => {
  const html = read("index.html").replaceAll("<wbr>", "").replaceAll("&nbsp;", " ");
  const film = html.match(/<section class="section" id="film">[\s\S]*?<\/section>/)?.[0] ?? "";
  assert.match(film, /<h2>みんなの動画が、1本のフィルムに<\/h2>/);
  for (const phrase of ["<h3>期間やタグを選んで、1本のフィルムに</h3>", "タグで場面を絞り込む", "みんなが撮った動画が撮影順につながり", "1本のフィルムになります"]) {
    assert.ok(film.includes(phrase), `フィルムの節に「${phrase}」`);
  }
  // 絵: 3 人が撮った動画 → 期間とタグと曲を選ぶ → 1本のフィルム
  assert.match(film, /<div class="film-flow"/);
  assert.equal((film.match(/<div class="film-panel">/g) ?? []).length, 3);
  // フィルムを作るときに選ぶのは期間とタグだけ(向きを選ぶのは保存のとき。アプリに合わせる)
  assert.ok(!film.includes("向き") && !film.includes("film-seg"), "絵に「向き」を出さない");
  // 欄の並びはアプリの「フィルムを作る」と同じ(名前 → 期間 → タグ → BGM)
  assert.deepEqual([...film.matchAll(/<span class="film-key">([^<]+)<\/span>/g)].map((m) => m[1]), ["名前", "期間", "タグ", "BGM"]);
  assert.ok(!html.includes("送った順"), "並びは撮った順(milog #76)");
  assert.ok(!html.includes("一本"), "「一本」ではなく「1本」と書く");
  // 説明は 1 つにまとめる(縦横の保存・直近1週間は書かない)
  assert.equal((film.match(/<ul class="film-points">[\s\S]*?<\/ul>/)?.[0].match(/<li>/g) ?? []).length, 1);
  assert.ok(!film.includes("縦か横で保存") && !film.includes("直近1週間のフィルム"));
  assert.ok(film.includes("BGMも6曲から選べます。"), "BGM(アプリ 1.0.1)");
  for (const word of ["トランジション", "自動で編集"]) assert.ok(!film.includes(word), `無い機能「${word}」を書かない`);
});

test("index.html: ログの節は「私たちごとに、動画のログをつくる」で、共有のしかたも同じ節に書く", () => {
  const html = read("index.html").replaceAll("<wbr>", "");
  const logs = html.match(/<section class="section" id="logs">[\s\S]*?<\/section>/)?.[0] ?? "";
  assert.match(logs, /<h2>私たちごとに、動画のログをつくる<\/h2>/);
  assert.match(logs, /<ul class="grid pair scroller">/, "ログの例");
  const cards = [...logs.matchAll(/<li class="card photo-card tint-\w+"><img src="\.\/assets\/photos\/(\w+)\.webp" width="1200" height="800" alt="([^"]+)" loading="lazy"><h3>([^<]+)<\/h3><p>([^<]+)<\/p>/g)];
  assert.deepEqual(cards.map((m) => [m[1], m[3]]), [["family", "こども"], ["pet", "ペット"], ["wedding", "結婚式"], ["festival", "文化祭"]]);
  for (const [, id, alt] of cards) {
    assert.ok(statSync(new URL(`../assets/photos/${id}.webp`, import.meta.url)).size > 0, `${id}.webp`);
    assert.match(alt, /スマホで撮/, "同じ瞬間をみんなで撮っている写真");
  }
  assert.equal(cards.at(3)[4], "準備から打ち上げまでを1本の動画に。");
  // 共有のしかたはカードにせず、説明の文にする
  assert.doesNotMatch(logs, /class="grid cols-2/);
  assert.ok(logs.replace("OK。<br>", "OK。").includes("<p class=\"lead\">招待リンクを送るだけで、同じログに参加できます。動画を撮っても、見るだけでもOK。離れて暮らす家族にも、子どもの何気ない日常を届けられます。</p>"));
  assert.doesNotMatch(read("styles.css"), /cols-2|#logs \.rows/, "使わなくなったスタイルを残さない");
  assert.ok(!html.includes('id="share"') && !html.includes("ログはみんなで共有も。"), "共有の節は分けない");
  // 灰色の地と白い地を交互にする: ログ(白) → 使い方(灰) → フィルム(白)
  const css = read("styles.css");
  assert.match(css, /#logs \{ background: var\(--surface\); border-block: 1px solid var\(--border\); \}/);
  assert.match(css, /#film \{ background: var\(--surface\); border-block: 1px solid var\(--border\); \}/);
  assert.doesNotMatch(css, /#how \{ background/);
});

test("terms.html: 年齢・料金・権利・共有・禁止事項・免責・変更・準拠法の条がある", () => {
  const html = read("terms.html").replaceAll("&nbsp;", " ");
  for (const phrase of [
    "13歳以上", "保護者の同意", // 使える人(milog #61 で決定)
    "無料", // 料金(Plus を出すときに差し替える)
    "権利は、撮影した人", "ログのメンバー", "写っている人",
    "禁止事項", "故意または重大な過失", "通常生じる損害",
    "効力が生じる日", "日本の法律", "./privacy.html", "./support.html",
  ]) {
    assert.ok(html.includes(phrase), `「${phrase}」が無い`);
  }
  assert.match(html, /<h1>利用規約<\/h1>/);
});

test("privacy.html: 年齢・AI の学習・撮った時刻・フィルム・利用規約へのリンク", () => {
  const html = read("privacy.html").replaceAll("&nbsp;", " ");
  for (const phrase of [
    "13歳以上", "保護者の同意", "学習に使いません", "24時間", "90日",
    "撮影を始めた日時", "フィルム（名前・期間・絞り込むタグ・BGMの種類・表示する日付の形式・入れないと選んだ動画・作った人）", "端末の中で1本につなぎます", "./terms.html",
  ]) {
    assert.ok(html.includes(phrase), `「${phrase}」が無い`);
  }
  assert.ok(!html.includes("お子さまご本人が登録して使うことは想定していません。"), "13 歳以上は本人が使える(milog #61)");
});

test("support.html: 期間を選んだフィルム・フィルムの保存・使える年齢のよくある質問", () => {
  const html = read("support.html");
  for (const phrase of ["運動会や修学旅行の動画を、まとめて見返したい。", "フィルムを1本の動画として保存したい。", "何歳から使えますか。", "13歳以上"]) {
    assert.ok(html.includes(phrase), `「${phrase}」が無い`);
  }
});

test("terms.html: privacy・support と食い違わない(メールアドレス・保存先・使い道・効かない約束)", () => {
  const html = read("terms.html");
  // メールアドレスは任意で引き継ぎに使う(privacy 1・support)。端末にあるのはログインのための情報だけ(privacy 3)
  assert.ok(!html.includes("メールアドレスとパスワードは使いません"));
  assert.ok(!html.includes("アカウントの情報は、使っている端末に保存されます"));
  assert.ok(html.includes("ログインのための情報は、使っている端末に保存されます"));
  // 9 条(違反の確認)と privacy 2(問い合わせ・不具合の調査)の使い道を含める
  for (const phrase of ["不具合の調査", "問い合わせへの対応", "違反の確認"]) assert.ok(html.includes(phrase), phrase);
  // 規約でみなしても保護者の同意にはならない(民法 5 条)
  assert.ok(!html.includes("保護者の同意を得ているものとして扱います"));
});

test("privacy.html: フィルムは削除するとサーバーからも消える(物理削除)", () => {
  const html = read("privacy.html");
  assert.ok(html.includes("フィルムは、削除するとサーバーからも消えます。"));
});

test("privacy.html・support.html: アプリからアカウントを削除できること・消えるもの・残るものを書いている", () => {
  const privacy = read("privacy.html");
  for (const phrase of ["「アカウントを削除」", "削除は元に戻せません", "ほかのメンバーのログに送った動画も、そのログから消えます", "名前やメールアドレスと結びつかない記録", "最大7日間"]) {
    assert.ok(privacy.includes(phrase), `privacy.html に「${phrase}」が無い`);
  }
  assert.ok(!privacy.includes("アカウントと全データの消去を希望する場合"), "アカウントの削除はアプリからできる");
  const support = read("support.html");
  assert.ok(support.includes("いちばん下の「アカウントを削除」から削除できます"));
});

test("privacy.html・support.html: 登録の接続元はハッシュで24時間だけ・1日50本の上限", () => {
  assert.ok(read("privacy.html").includes("鍵付きのハッシュ）に変えて24時間だけ保存"));
  assert.ok(read("support.html").includes("1人1日50本まで"));
});

// PC で見ている人が、スマホのカメラで App Store を開けるように QR コードを出す(2026-12-17。2026-12-25 に TestFlight から替えた)
test("assets/app-store-qr.svg: App Store の milog のページの QR(リンクを変えたら dev/make-qr.swift で作り直す)", () => {
  const svg = read("assets/app-store-qr.svg");
  assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
  assert.equal(svg.match(/data-url="([^"]+)"/)?.[1], SITE.appStoreUrl, "site.js の appStoreUrl と同じリンクの QR");
  assert.ok(!existsSync(join(root, "assets/testflight-qr.svg")), "使わなくなった QR を残さない");
  assert.match(svg, /fill="#fff"/, "ダークモードでも読めるよう白い地に黒い点");
  assert.ok(existsSync(join(root, "dev/make-qr.swift")), "作り方を残す");
});

test("index.html: PC ではヒーローに「QRコードで開く」、入れ方の節に QR を出し、スマホでは出さない", () => {
  const html = read("index.html");
  const hero = html.match(/<div class="hero-actions">[\s\S]*?<\/div>\s*<\/div>/)?.[0] ?? "";
  assert.match(hero, /<details class="qr-pop">\s*<summary class="button button-ghost">QRコードで開く<\/summary>/);
  assert.ok(hero.includes(STORE_QR), "ヒーローの QR");
  const install = html.match(/<section class="section" id="install">[\s\S]*?<\/section>/)?.[0] ?? "";
  assert.match(install, /<div class="qr-card">/);
  assert.ok(install.includes(STORE_QR), "入れ方の節の QR");
  assert.match(install.replaceAll("<wbr>", "").replaceAll("&nbsp;", " "), /<p>iPhoneのカメラで読み取ると、<br>App Storeが開きます。<\/p><\/div>/);
  const css = read("styles.css");
  assert.match(css, /\.qr-pop, \.qr-card \{ display: none; \}/, "既定(スマホ)では出さない");
  assert.match(css, /@media \(min-width: 720px\) and \(hover: hover\) and \(pointer: fine\) \{[\s\S]*?\.qr-pop \{ display: block;/, "PC(マウスで見る幅の広い画面)だけ出す");
});

// スマホの画面を人に見せて「ここから入れてみて」と言えるよう、スマホでもページのいちばん下に QR を出す(2026-12-21)
test("index.html: 締めの節のボタンの下に、スマホだけ QR を出す(PC は上の入れ方の節に出ているので出さない)", () => {
  const html = read("index.html");
  const closing = html.match(/<section class="section closing">[\s\S]*?<\/section>/)?.[0] ?? "";
  const qr = closing.match(/<div class="qr-share">([\s\S]*?)<\/div>/)?.[1] ?? "";
  assert.ok(qr.includes(STORE_QR), "締めの節の QR");
  assert.match(qr.replaceAll("<wbr>", "").replaceAll("&nbsp;", " "), /この画面を見せて、iPhoneのカメラで読み取ってもらうと、App Storeが開きます。/);
  assert.ok(closing.indexOf("App Storeからダウンロード") < closing.indexOf('class="qr-share"'), "ボタンの下");
  const css = read("styles.css");
  assert.match(css, /@media \(min-width: 720px\) and \(hover: hover\) and \(pointer: fine\) \{[\s\S]*?\.qr-share \{ display: none; \}/, "PC では出さない");
  assert.doesNotMatch(css, /\.qr-pop, \.qr-card, \.qr-share \{ display: none; \}/, "スマホでは出す");
});

// 指標のもとになる記録を、1日1回 BigQuery に写す(アプリの docs/superpowers/specs/2026-12-23-milog-bigquery-export-design.md)
test("privacy.html: 集計のための写しに入れるもの・入れないもの・消えるまでの日数を書く", () => {
  const html = read("privacy.html").replaceAll("<wbr>", "");
  for (const phrase of [
    "集計のための写し",
    "BigQuery",
    "ユーザー名、メールアドレス、ログの名前、動画、キャプション、タグは入れません",
    "最長9日間",
  ]) {
    assert.ok(html.includes(phrase), `privacy に「${phrase}」`);
  }
});

// アプリの操作の記録(アプリの docs/superpowers/specs/2026-12-23-milog-usage-events-design.md)。同意は「はじめる」の規約とポリシーで取る
test("privacy.html・terms.html: アプリの操作の記録と検索したテキスト、止め方、残す期間を書く", () => {
  const privacy = read("privacy.html").replaceAll("<wbr>", "");
  for (const phrase of [
    "アプリの操作の記録",
    "検索したテキストと、検索した画面",
    "記録を止めたい場合は",
    "本アプリの提供を終えてから1年",
    "アプリを使った日とアプリの操作の記録",
  ]) {
    assert.ok(privacy.includes(phrase), `privacy に「${phrase}」`);
  }
  assert.doesNotMatch(privacy, /利用状況を送る/, "アプリに止めるスイッチは無い(2026-12-25)");
  assert.doesNotMatch(privacy, /時刻は残しません/, "操作の時刻を残すので、使った日の説明と食い違わせない");
  assert.ok(read("terms.html").replaceAll("<wbr>", "").includes("集める情報（アプリの操作の記録と、検索したテキストを含みます）"));
});

// アプリのサムネイルの長押しメニュー(タグを編集・端末に保存・動画を削除。アプリ #139、2026-12-17)をサポートにも書く
test("support.html: タグの編集と削除は、「…」とサムネイルの長押しのメニューの両方から", () => {
  const html = read("support.html").replaceAll("<wbr>", "");
  const dd = (q) => html.match(new RegExp(`<dt>${q}</dt>\\s*<dd>([\\s\\S]*?)</dd>`))?.[1] ?? "";
  const tags = dd("AIが付けたタグが違います。");
  assert.ok(tags.includes("動画を開いて「…」から") && tags.includes("サムネイルを長押しして出るメニュー"), tags);
  const del = html.match(/<dd>動画を開いて「…」から[^<]*削除できます[\s\S]*?<\/dd>/)?.[0] ?? "";
  assert.ok(del.includes("サムネイルを長押しして出るメニュー"), "動画の削除");
});

test("support.html: 機種変更の引き継ぎは id=transfer の節に手順で書く(アプリの「引き継ぎの方法を見る」が開く)", () => {
  const html = read("support.html");
  // アプリ(apps/mobile の lib/siteLinks.ts)が support.html#transfer を開く。id を変えるときはアプリも直す
  assert.match(html, /<h2 id="transfer">機種変更のときの引き継ぎ<\/h2>/);
  const section = html.match(/<h2 id="transfer">[\s\S]*?<h2/)?.[0] ?? "";
  assert.match(section, /<ol>[\s\S]*<\/ol>/);
  for (const phrase of [
    "メールアドレスを登録", "問い合わせフォーム", "数字12桁", "24時間", "1回だけ",
    "機種変更前のアカウントを引き継ぐ", "「はじめる」を押して新しく始めると、別のアカウントになります", "ほかの人に教えないで",
  ]) assert.ok(section.includes(phrase), phrase);
  // 10年有効のトークンを貼り付ける手順はやめた(milog #158)
  assert.ok(!html.includes("トークン"));
  // よくある質問からは、この節へ送る
  assert.match(html, /<dt>機種変更をします。アカウントは引き継げますか。<\/dt>\s*<dd>[^<]*<a href="#transfer">/);
  // 固定のヘッダーに見出しが隠れない・手順に番号が出る
  const css = read("styles.css");
  assert.match(css, /\.prose h2\[id\] \{ scroll-margin-top: \d+px; \}/);
  assert.match(css, /\.prose ol \{ list-style: decimal;/);
});

// 動画を AI に送るかは、送る人が選ぶ(アプリ #195・#196、2026-12-20)。設定の名前はアプリの表示と同じにする
test("AIに動画を送るかを選べることを、ポリシーとサポートに書いている", () => {
  const privacy = read("privacy.html").replaceAll("<wbr>", "");
  assert.match(privacy, /「使わない」を選んだ場合や、プロフィールの「AIでタグを付ける」をオフにしている場合は、動画を送信しません/);
  assert.match(privacy, /<strong>AIでタグを付けるかの選択<\/strong>/);
  assert.match(privacy, /<li>ユーザー名、メールアドレス、テーマカラー、AIでタグを付けるかの選択<\/li>/);
  const support = read("support.html").replaceAll("<wbr>", "");
  assert.match(support, /<dt>AIに動画を送りたくない。<\/dt>\s*<dd>[^<]*「AIでタグを付ける」をオフ/);
});

test("support.html: 問い合わせの節に id=contact がある(アプリの通報・停止の画面が開く)", () => {
  assert.match(read("support.html"), /<h2 id="contact">問い合わせ<\/h2>/);
});

// 通報とブロック(アプリ 2026-12)。自動で見つけて除外する仕組みは無いので、あるとは書かない
test("通報・ブロック・停止を、規約・ポリシー・サポートに同じ内容で書いている", () => {
  const plain = (page) => read(page).replaceAll("<wbr>", "");
  const terms = plain("terms.html");
  for (const phrase of ["AIによる解析（アプリで選べます）", "運営に通報でき", "ブロックできます", "アカウントを使えないようにする", "support.html#contact"]) {
    assert.ok(terms.includes(phrase), `terms.html に「${phrase}」が無い`);
  }
  const privacy = plain("privacy.html");
  for (const phrase of ["<strong>通報の記録</strong>", "<strong>ブロックの記録</strong>", "通報された動画を確認"]) {
    assert.ok(privacy.includes(phrase), `privacy.html に「${phrase}」が無い`);
  }
  // ほかのログの名前は、そのログのメンバーにだけ出る(アプリ 2026-12-18)
  assert.ok(!privacy.includes("その動画が入っているほかのログの名前も表示されます"));
  const support = plain("support.html");
  for (const phrase of ["<dt>困った動画や人を運営に知らせたい。</dt>", "<dt>特定の人の動画を見たくない。</dt>", "<dt>「このアカウントは停止されています」と出ました。</dt>"]) {
    assert.ok(support.includes(phrase), `support.html に「${phrase}」が無い`);
  }
  for (const page of [terms, privacy, support]) assert.doesNotMatch(page, /自動で(除外|検出|非表示)/);
});

test("terms.html: 改定は、変える内容と効力が生じる日を前もって知らせる(12条)", () => {
  const html = read("terms.html").replaceAll("<wbr>", "");
  for (const page of ["terms.html", "privacy.html"]) assert.ok(!read(page).includes("◯"), `${page}: 公開する前に、改定日と適用日の「◯」を日付に直す`);
  assert.match(html, /<h2 id="notice">改定のお知らせ<\/h2>/);
  assert.match(html, /\d{4}年\d{1,2}月\d{1,2}日に効力が生じます/);
  // これから使いはじめる人は「はじめる」で改定後の規約に同意するので、待たずに適用する(App Store での公開を、既存の人への予告の日まで待たないため)
  assert.match(html, /\d{4}年\d{1,2}月\d{1,2}日以降に使いはじめる方には、使いはじめたときから、改定した規約が適用されます。/);
  assert.match(html, /制定日: 2026年12月12日 \/ 改定日: \d{4}年\d{1,2}月\d{1,2}日（\d{4}年\d{1,2}月\d{1,2}日から適用）/);
});

test("support.html: メンバーを外す手順が、アプリの行の「…」のメニューに合っている", () => {
  assert.ok(read("support.html").replaceAll("<wbr>", "").includes("その人の「…」から「ログから外す」"));
});

test("guide.html: 使い方の節は、流れ → ログを作って招待 → 撮って送る → 見返す・さがす → フィルム → はじめ方", () => {
  const html = read("guide.html");
  const order = [...html.matchAll(/<section class="section[^"]*"(?: id="(\w+)")?>/g)].map((m) => m[1] ?? "flow");
  assert.deepEqual(order, ["flow", "share", "capture", "find", "film", "start"]);
  const plain = html.replaceAll("<wbr>", "").replaceAll("&nbsp;", " ").replace(/<span class="nw">|<\/span>/g, "");
  assert.match(plain, /<h1>milogの使い方<\/h1>/);
  // 流れは、10 秒のシークバーに沿った 4 つの点。それぞれの節へ飛べる
  const flow = html.match(/<section class="section">[\s\S]*?<\/section>/)?.[0] ?? "";
  assert.match(flow, /<ol class="timeline">/);
  assert.deepEqual([...flow.matchAll(/<li class="timeline-step">[\s\S]*?<h3><a href="(#\w+)">/g)].map((m) => m[1]), ["#share", "#share", "#capture", "#film"]);
  for (const [id, title] of [["share", "ログを作って招待する"], ["capture", "撮って送る"], ["find", "見返す・さがす"], ["film", "フィルムを作る"], ["start", "はじめ方"]]) {
    const section = plain.match(new RegExp(`<section class="section[^"]*" id="${id}">[\\s\\S]*?</section>`))?.[0] ?? "";
    assert.ok(section.includes(`<h2>${title}</h2>`), `${id} の見出しは「${title}」`);
  }
});

test("guide.html: 書いてある手順と数字は、アプリと同じ", () => {
  const plain = read("guide.html").replaceAll("<wbr>", "").replaceAll("&nbsp;", " ").replace(/<span class="nw">|<\/span>/g, "");
  const section = (id) => plain.match(new RegExp(`<section class="section[^"]*" id="${id}">[\\s\\S]*?</section>`))?.[0] ?? "";
  // ログを作る・招待リンクを送る・リンクから参加する(1.0.1 の次の版。docs/app-spec.md「招待リンク」)
  const share = section("share");
  for (const phrase of ["ホームの「＋」から、名前とアイコンを決めます。", "ログを作ると出る「招待を送る」から、招待リンクを送ります。", "リンクを開いて、「アプリで開く」「参加する」の順に押します。", "はじめての人は、コードをコピーしてアプリを入れ、最初の画面で「ペースト」を押します。", "ログの右上の「…」の「メンバーと招待」", "1つのログに12人まで"]) {
    assert.ok(share.includes(phrase), `share に「${phrase}」`);
  }
  // 撮るのは最大10秒(設定で短くできるので「10秒の動画」と言い切らない)。送信は待たずに次へ
  const capture = section("capture");
  assert.equal((capture.match(/<li class="card">/g) ?? []).length, 4, "手順は 4 つ");
  for (const phrase of ["最大10秒", "送信先のログ", "複数", "音声のあり・なし", "待たずに次の動画を撮れます"]) {
    assert.ok(capture.includes(phrase), `capture に「${phrase}」`);
  }
  assert.ok(!plain.replaceAll("最大10秒", "").includes("10秒"), "「最大10秒」と書く");
  // ログの中と、全部のログから探せる。AI に送るかは自分で選べる
  const find = section("find");
  for (const phrase of ["ログの中でさがす", "全部のログからさがす", "虫めがね", "自分で選べ", "設定で変えられます"]) {
    assert.ok(find.includes(phrase), `find に「${phrase}」`);
  }
  // フィルムを作るときに選ぶのは期間とタグ。向き・音・画質は保存のとき
  const film = section("film");
  for (const phrase of ["期間とタグを選ぶと", "入れたくない動画は、チェックを外します。", "直近1週間", "縦か横か", "端末に保存"]) {
    assert.ok(film.includes(phrase), `film に「${phrase}」`);
  }
  const flowFig = read("guide.html").match(/<div class="film-flow"[\s\S]*?<ul class="film-points/)?.[0] ?? "";
  assert.ok(flowFig && !flowFig.includes("向き"), "絵に「向き」を出さない");
  assert.deepEqual([...flowFig.matchAll(/<span class="film-key">([^<]+)<\/span>/g)].map((m) => m[1]), ["名前", "期間", "タグ", "BGM"], "欄の並びはアプリと同じ");
  assert.match(flowFig, /<span class="film-name">[^<]+<\/span>/);
  // 入れ方は App Store。ユーザー名だけで始められる
  const start = section("start");
  assert.ok(start.includes(STORE_BUTTON), "App Store のボタン");
  for (const phrase of ["App Storeを開く", "「入手」", "ユーザー名だけで始められます", "無料", "iOS 16.4以降"]) {
    assert.ok(start.includes(phrase), `start に「${phrase}」`);
  }
  assert.match(start, /<div class="qr-card"><img src="assets\/app-store-qr\.svg"/, "PC では QR も出す");
});

test("guide.html: スマホの絵とフィルムの絵は、トップと同じ部品をスクリプトなし・切り替えなしで置く", () => {
  const html = read("guide.html");
  assert.doesNotMatch(html, /scene-input|scene-tabs|scene-only/, "案の切り替えはトップだけ");
  const phones = html.match(/<figure class="phone family"[\s\S]*?<\/figure>/g) ?? [];
  assert.equal(phones.length, 1, "スマホの絵は 1 つ(子育て)");
  assert.match(html, /<div class="scenes">\s*<figure class="phone family"/, "写真は .scenes の中で当たる");
  assert.equal((phones[0].match(/<span class="thumb shot\d tone-\w+">/g) ?? []).length, 9);
  assert.equal((html.match(/<div class="film-panel">/g) ?? []).length, 3);
  assert.equal((html.match(/<span class="film-out">/g) ?? []).length, 1);
  // トップから写すときに、閉じタグを余らせない・足りなくしない
  for (const tag of ["span", "div", "li", "section"]) {
    assert.equal((html.match(new RegExp(`<${tag}[\\s>]`, "g")) ?? []).length, (html.match(new RegExp(`</${tag}>`, "g")) ?? []).length, `<${tag}> の開きと閉じの数`);
  }
  // 丸い飾りが横にはみ出しても、横スクロールを出さない
  assert.match(read("styles.css"), /#find \{ overflow-x: clip; \}/);
});

test("トップとサポートから、使い方のページへ行ける", () => {
  const how = read("index.html").match(/<section class="section" id="how">[\s\S]*?<\/section>/)?.[0] ?? "";
  assert.match(how.replaceAll("<wbr>", ""), /<a href="\.\/guide\.html">くわしい使い方を見る<\/a>/);
  const support = read("support.html");
  const top = support.slice(0, support.indexOf("<h2>よくある質問</h2>"));
  assert.match(top, /<a href="\.\/guide\.html">使い方ガイド<\/a>/);
  assert.match(read("styles.css"), /\.site-header nav \{ display: flex; gap: 16px; \}/, "ヘッダーのリンクは 2 つ並ぶ");
});

// リアクション(アプリ 1.0.1。docs/superpowers/specs/2026-12-25-milog-reactions-design.md)。絵文字は置かず、アプリの読み上げと同じ名前で書く
test("privacy.html: 動画やフィルムに付けたリアクションの、集める項目・使い道・見える人・消えるときを書く", () => {
  const html = read("privacy.html").replaceAll("<wbr>", "");
  const section = (n) => html.match(new RegExp(`<h2>${n}\\. [\\s\\S]*?(?=<h2>)`))?.[0] ?? "";
  for (const [n, phrases] of [
    [1, ["<strong>動画やフィルムに付けたリアクション</strong>: 誰が、どの動画やフィルムに、どの種類の絵文字を付けたかと、その日時", "どの動画やフィルムにどのリアクションを付けたか"]],
    [2, ["動画やフィルムに付いたリアクションを、ログのメンバーに表示し"]],
    [4, ["その動画やフィルムが入っているログに、いまあなたと一緒にいるメンバーに表示されます", "動画を送った人やフィルムを作った人の通知欄", "リアクションの通知を受け取る設定にしているときは、同じ内容が通知でも届きます", "フィルム（名前・期間・絞り込むタグ・BGMの種類・表示する日付の形式）と、作った人のユーザー名は"]],
    [6, ["取り消すと、サーバーからも、動画を送った人やフィルムを作った人の通知欄からも消えます", "キャプション・タグ・解析の結果、付いたリアクションを、サーバーからも自動で消します", "<li>あなたが動画やフィルムに付けたリアクションと、あなたの動画に付いたリアクション</li>"]],
  ]) {
    for (const phrase of phrases) assert.ok(section(n).includes(phrase), `${n} 章に「${phrase}」が無い`);
  }
});

test("support.html: リアクションの付け方・見える人・取り消し方と、お知らせと通知(アプリ 1.0.3 の見た目に合わせる)", () => {
  const html = read("support.html").replaceAll("<wbr>", "");
  const dd = (q) => html.match(new RegExp(`<dt>${q}</dt>\\s*<dd>([\\s\\S]*?)</dd>`))?.[1] ?? "";
  for (const [q, phrases] of [
    ["動画やフィルムにリアクションを付けたい。", ["付けると点線の笑顔が消える", "1つのフィルムに1人1つ", "メンバーが2人以上のログ", "「笑った」「ハート」「泣いた」「きらきら」「うるうる」", "1つの動画に1人1つ", "サムネイルの右下にある点線の笑顔", "再生しているときは、画面の右下"]],
    ["リアクションは誰に見えますか。取り消せますか。", ["いま一緒にいるメンバー", "多い順に3種類まで", "2人以上が付けると人数も", "再生の画面では左下に、全画面のフィルムでは右下に", "右下のリアクションを押し", "大きく出ている絵文字", "フィルムを作った人", "お知らせからも消えます"]],
    ["見逃したお知らせをあとから見たい。", ["あなたの動画やフィルムにリアクションが付いたこと"]],
    ["通知を止めたい。", ["あなたの動画やフィルムにリアクションが付いたときに届きます", "「自分へのリアクション」を種類ごとにオフにできます"]],
  ]) {
    for (const phrase of phrases) assert.ok(dd(q).includes(phrase), `「${q}」に「${phrase}」が無い`);
  }
});

test("privacy.html: フィルムのリアクションと作った人の、保存・表示・消え方を書いている(アプリ 1.0.3)", () => {
  const html = read("privacy.html");
  for (const phrase of ["どの動画やフィルムに、どの種類の絵文字を", "作った人のユーザー名は、そのログのメンバー全員に", "フィルムに付いたリアクションも一緒に消えます", "動画を送った人やフィルムを作った人の通知欄からも消えます"]) {
    assert.ok(html.includes(phrase), `「${phrase}」が無い`);
  }
});

// フィルムの BGM と、フィルムの段(アプリ 1.0.1。docs/superpowers/specs/2026-12-25-milog-film-row-bgm-design.md)
test("support.html: フィルムの作り方の入口は下のボタンか「作る」の丸で、BGM は「なし」と6曲から選ぶ", () => {
  const html = read("support.html").replaceAll("<wbr>", "");
  const dd = (q) => html.match(new RegExp(`<dt>${q}</dt>\\s*<dd>([\\s\\S]*?)</dd>`))?.[1] ?? "";
  const make = dd("運動会や修学旅行の動画を、まとめて見返したい。");
  assert.ok(make.includes("ログの画面の下の「フィルムを作る」") && make.includes("「作る」の丸"), make);
  assert.ok(!html.includes("ログの画面の「フィルム」で"), "「フィルム」の見出しは画面に無い");
  const bgm = dd("フィルムにBGMを付けたい。");
  for (const phrase of ["「ほのぼの」「わくわく」「にぎやか」「じんわり」「エモい」「映画みたい」の6曲", "「なし」", "端末に保存した動画にも入ります", "「音なし」", "作ったあとにBGMを変えることはできません"]) {
    assert.ok(bgm.includes(phrase), `「${phrase}」が無い`);
  }
});

// 1.0.1 の次の版で入る機能
test("support.html: 招待リンク・ログの編集・フィルムから外すことを書き、出ない人には最新の版を案内する", () => {
  const html = read("support.html").replaceAll("<wbr>", "");
  const dd = (q) => html.match(new RegExp(`<dt>${q}</dt>\\s*<dd>([\\s\\S]*?)</dd>`))?.[1] ?? "";
  for (const [q, phrases] of [
    ["家族や友だちと同じログに撮りためたい。", ["「メンバーと招待」", "「招待を送る」", "「アプリで開く」", "「参加する」", "「コードで参加」", "12人まで", "最新の版"]],
    ["招待コードを変えたい。メンバーを外したい。", ["前のコードと招待リンクでは参加できなくなります"]],
    ["ログの名前やアイコンを変えたい。", ["「ログを編集」", "45種類", "メンバー全員", "最新の版"]],
    ["運動会や修学旅行の動画を、まとめて見返したい。", ["右下の丸いチェックを外して", "動画はログに残ります"]],
  ]) {
    for (const phrase of phrases) assert.ok(dd(q).includes(phrase), `「${q}」に「${phrase}」が無い`);
  }
});

test("support.html・guide.html: 月別と「↑ TOP」、撮影時間の選び方を書く(アプリ 1.0.2)", () => {
  const html = read("support.html").replaceAll("<wbr>", "");
  const dd = (q) => html.match(new RegExp(`<dt>${q}</dt>\\s*<dd>([\\s\\S]*?)</dd>`))?.[1] ?? "";
  for (const [q, phrases] of [
    ["昔の動画をすぐに見たい。", ["左下の丸いボタン", "月ごと", "「↑ TOP」", "同じ月", "最新の版"]],
    ["撮影時間を変えたい。", ["撮影画面の、秒数のボタン", "「撮影時間」", "2秒・5秒・7秒・10秒", "自動で止まります", "最新の版"]],
    ["動画の左上に出る日付を変えたい。消したい。", ["はじめの設定は「撮影日」"]],
  ]) {
    for (const phrase of phrases) assert.ok(dd(q).includes(phrase), `「${q}」に「${phrase}」が無い`);
  }
  const guide = read("guide.html").replaceAll("<wbr>", "").replace(/<span class="nw">|<\/span>/g, "");
  const find = guide.match(/<section class="section" id="find">[\s\S]*?<\/section>/)?.[0] ?? "";
  assert.ok(find.includes("<h3>月別で昔の動画へ移る</h3><p>ログの左下のボタンで月ごとの一覧に替え、見たい動画を押します。</p>"));
});

test("ウィジェット・はじめての人の参加・AI の確認の時期・月別のボタンの出る条件を書く(アプリ 1.0.4)", () => {
  const support = read("support.html");
  for (const [question, phrases] of [
    ["ホーム画面にウィジェットを置きたい。", ["「この1週間のフィルム」", "「すぐ撮る」", "「ログを選んで撮る」", "「ウィジェットを編集」", "アプリを開いたときに新しくなります", "iOS 16", "最新の版"]],
    ["家族や友だちと同じログに撮りためたい。", ["「コードをコピーして、App Storeへ」", "「ペースト」", "名前を決めて「参加する」"]],
    ["昔の動画をすぐに見たい。", ["動画が少なく、すべて同じ月のログでは"]],
    ["AIに動画を送りたくない。", ["最初に動画を送るときの確認で「使わない」"]],
  ]) {
    const at = support.indexOf(`<dt>${question}</dt>`);
    assert.ok(at >= 0, `「${question}」の質問がある`);
    const answer = support.slice(at, support.indexOf("</dd>", at));
    for (const phrase of phrases) assert.ok(answer.includes(phrase), `「${question}」に「${phrase}」`);
  }
  const guide = read("guide.html").replaceAll("<wbr>", "").replace(/<span class="nw">|<\/span>/g, "");
  assert.ok(guide.includes("<h3>ホーム画面からすぐ開く</h3>"));
  assert.ok(guide.includes("最初に動画を送るときに選び、あとから設定で変えられます。"));
  const privacy = read("privacy.html");
  assert.ok(privacy.includes("この解析を使うかどうかは、最初に動画を送るときの確認で選べ、"));
  assert.ok(!privacy.includes("アプリの最初の確認"));
  assert.ok(privacy.includes("ホーム画面のウィジェットに出すため、"));
});

test("index.html: 招待リンク・ログのアイコン・フィルムから外せることを書く", () => {
  const plain = read("index.html").replaceAll("<wbr>", "").replaceAll("&nbsp;", " ").replace(/<span class="nw">|<\/span>/g, "");
  for (const phrase of ["招待リンクを送るだけで、同じログに参加できます。", "45種類のアイコン", "入れたくない動画は、チェックを外すだけ。"]) assert.ok(plain.includes(phrase), phrase);
});

test("support.html・guide.html: スクエアの撮り方と、撮影中のバーを書く(アプリ 1.0.3)", () => {
  const support = read("support.html");
  for (const [question, phrases] of [
    ["正方形の動画を撮りたい。", ["撮影ボタンの近くにある2つの四角", "枠の中に見えている範囲が、そのまま動画になります", "次に撮るときも", "最新の版"]],
    ["撮影時間を変えたい。", ["上のふちにバーが伸び", "端まで届くと"]],
  ]) {
    const at = support.indexOf(`<dt>${question}</dt>`);
    assert.ok(at >= 0, `「${question}」の質問がある`);
    const answer = support.slice(at, support.indexOf("</dd>", at));
    for (const phrase of phrases) assert.ok(answer.includes(phrase), `「${question}」に「${phrase}」`);
  }
  const capture = read("guide.html").replaceAll("<wbr>", "").match(/<section class="section[^"]*" id="capture">[\s\S]*?<\/section>/)?.[0] ?? "";
  assert.ok(capture.includes("最大10秒の動画を撮ります。正方形でも撮れます。"));
  // 撮影画面の秒数のボタンはアプリ 1.0.4 から
  assert.ok(capture.includes("撮る長さも、撮影画面で選べます。"));
});

test("ホームの新着と、ログを開くと既読になることを、使い方・サポート・ポリシーに書く(アプリ 1.0.3)", () => {
  const support = read("support.html");
  for (const [question, phrases] of [
    ["どのログに新しい動画が届いたか知りたい。", ["ホーム", "赤い文字", "そのログを開くと", "リアクションは", "最新の版"]],
    ["見逃したお知らせをあとから見たい。", ["ログを開いたときも、そのログの動画とフィルムのお知らせは既読になります", "リアクションのお知らせは、通知欄を開くまで"]],
  ]) {
    const at = support.indexOf(`<dt>${question}</dt>`);
    assert.ok(at >= 0, `「${question}」の質問がある`);
    const answer = support.slice(at, support.indexOf("</dd>", at));
    for (const phrase of phrases) assert.ok(answer.includes(phrase), `「${question}」に「${phrase}」`);
  }
  const find = read("guide.html").replaceAll("<wbr>", "").match(/<section class="section" id="find">[\s\S]*?<\/section>/)?.[0] ?? "";
  assert.ok(find.includes("<h3>新着はホームで分かる</h3>"));
  const privacy = read("privacy.html");
  assert.ok(privacy.includes("<strong>ログを最後に開いた日時</strong>"));
  assert.ok(privacy.includes("（ログの出来事、既読の位置、ログを最後に開いた日時）は、アカウントを削除しても残ります"));
});

test("terms.html: アイコンの写真にも、権利・共有・配慮・禁止事項・違反の対応が当てはまる(アプリ 1.0.3)", () => {
  const html = read("terms.html");
  const article = (n) => html.match(new RegExp(`<h2>${n}\\. [\\s\\S]*?(?=<h2>)`))?.[0] ?? "";
  for (const [n, phrase] of [
    [5, "アイコンに付けた写真の権利は、撮影した人"], [6, "アイコンの写真は、同じログのメンバーに表示されます"],
    [7, "写真をアイコンに付けるとき"], [8, "写っている人が望まない写真を、アイコンに付けること"],
    [9, "動画やアイコンの写真を削除すること"],
  ]) assert.ok(article(n).includes(phrase), `${n}条に「${phrase}」`);
  // お知らせに並べた条は、本文の見出しと同じ番号・名前にする
  const notice = html.match(/<h2 id="notice">[\s\S]*?(?=<h2>)/)?.[0] ?? "";
  const listed = [...notice.matchAll(/<li>(\d+\. [^:<]+):/g)].map((m) => m[1]);
  // 今回の6つと、適用日(2027-01-03)の前に次の改定を載せたので残している前回の4つ。前回の分は、適用日を過ぎたあとの改定で外してよい
  assert.deepEqual(listed.map((t) => t.split(".")[0]), ["4", "5", "6", "7", "8", "9", "1", "5", "6", "9"]);
  assert.match(notice, /前回（2026年12月25日）の改定は、その日より前から使っている方には、2027年1月3日に効力が生じます。/);
  for (const title of listed) assert.ok(html.includes(`<h2>${title}</h2>`), title);
});

// 広告はまだ無い。入れるときに再同意を求めずに済むよう、「広告には使わない」と言い切らない。動画と写真は広告に使わない約束は残す
test("広告: いまは無いこと・今後表示することがあること・動画と写真を使わないことを、規約とポリシーに書く", () => {
  const terms = read("terms.html");
  const privacy = read("privacy.html");
  for (const [page, html] of [["terms", terms], ["privacy", privacy]]) {
    for (const phrase of ["いまは、本アプリに広告を表示していません。", "今後、広告を表示することがあります。"]) assert.ok(html.includes(phrase), `${page}: ${phrase}`);
  }
  for (const phrase of [
    "動画、アイコンの写真、タグ、キャプションは、広告に使わず、広告の会社にも渡しません。",
    "端末の確認画面で許可をいただいた場合を除いて行いません。",
    "送る情報、送り先の会社の名前、使い道を、始める前にこのページでお知らせします。",
    "変える内容と適用する日を、前もってお知らせします。",
  ]) assert.ok(privacy.includes(phrase), phrase);
  // 前の約束は、変えたことを知らせる文の中でだけ引く
  assert.equal(privacy.split("広告を目的とした追跡には使いません").length - 1, 1);
});

test("アイコンの写真を、サポートとポリシーに書く(アプリ 1.0.3)", () => {
  const support = read("support.html");
  const at = support.indexOf("<dt>自分のアイコンに写真を付けたい。</dt>");
  assert.ok(at >= 0);
  const answer = support.slice(at, support.indexOf("</dd>", at));
  for (const phrase of ["「写真を撮る」", "「ライブラリから選ぶ」", "「写真を削除」", "同じログのメンバーにだけ", "最新の版"]) assert.ok(answer.includes(phrase), phrase);
  const privacy = read("privacy.html");
  assert.ok(privacy.includes("<strong>アイコンの写真（任意）</strong>"));
  assert.ok(!privacy.includes("端末の写真ライブラリの中身は取得しません"), "選んだ1枚は受け取るので、前の言い切りは残さない");
  assert.ok(privacy.includes("選んだ1枚だけを受け取り、切り抜いたものだけを保存します"));
  assert.ok(privacy.includes("<li>アイコンの写真</li>"), "アカウントの削除で消すもの");
});

test("guide.html: リアクションは見返す・さがすの節に、BGM はフィルムの節に短く書く", () => {
  const plain = read("guide.html").replaceAll("<wbr>", "").replace(/<span class="nw">|<\/span>/g, "");
  const section = (id) => plain.match(new RegExp(`<section class="section" id="${id}">[\\s\\S]*?</section>`))?.[0] ?? "";
  assert.ok(section("find").includes("<h3>リアクションを付ける</h3><p>メンバーが2人以上のログでは、サムネイルや再生画面の右下で、5つの絵文字から1つを付けられます。フィルムにも付けられます。</p>"));
  assert.ok(section("film").includes("BGMも6曲から選べます。"));
});

// サムネイルの四隅: 左上に撮影日、右上に撮った人、右下にリアクションのひとつの札(まだなら点線の笑顔)
test("guide.html: スマホの絵のサムネイルは、右上に撮った人、右下にリアクションの印", () => {
  const grid = read("guide.html").match(/<div class="phone-grid">[\s\S]*?<\/div>/)?.[0] ?? "";
  assert.equal((grid.match(/class="thumb-who /g) ?? []).length, 9);
  assert.equal((grid.match(/class="thumb-(?:react|others)"/g) ?? []).length, 9, "札は 1 つの動画に 1 つ");
  assert.ok(grid.includes('class="thumb-others"') && grid.includes('class="thumb-react"'));
  assert.equal((grid.match(/<svg class="smile"/g) ?? []).length, 1, "ほかの人だけが付けた動画には、自分がまだの印も出る(アプリ 1.0.3)");
  assert.equal((grid.match(/<span class="thumb-day"><small>2026<\/small>12\.\d\d<\/span>/g) ?? []).length, 9, "日付の初めの設定は撮影日");
  const css = read("styles.css");
  // フィルムの節の「みんなが撮った動画」も同じ部品なので、右上にそろう
  assert.match(css, /^\.thumb-who \{[^}]*right: 4px; top: 4px;/m);
  assert.match(css, /\.thumb-react \{[^}]*right: 4px;[^}]*bottom: 4px;/);
  assert.match(css, /\.thumb-others \{[^}]*right: 4px;[^}]*bottom: 4px;/);
});

const join_ = require("../join.js");

test("join.js: 招待リンクの # のあとから、英数字の招待コードだけを読む", () => {
  assert.equal(join_.inviteCode("#ABCD2345"), "ABCD2345");
  assert.equal(join_.inviteCode("#abcd2345"), "ABCD2345");
  for (const bad of ["", "#", undefined, "ABCD2345", "#ABC", "#ABCD 2345", "#ABCD2345&x=1", "#\"><img>", "#javascript:alert(1)", "#" + "A".repeat(21)]) {
    assert.equal(join_.inviteCode(bad), null, String(bad));
  }
  assert.equal(join_.appLink("ABCD2345"), "milog://new?code=ABCD2345");
});

test("join.html: コードがあれば、アプリを開くリンクとコードを出す。無ければ確かめる案内だけを出す", () => {
  const html = read("join.html");
  const els = Object.fromEntries(["invite", "no-code", "open-app", "invite-code"].map((id) => {
    assert.ok(html.includes(`id="${id}"`), id);
    return [id, { hidden: id === "invite", attrs: {}, textContent: "", setAttribute(k, v) { this.attrs[k] = v; } }];
  }));
  const doc = { getElementById: (id) => els[id] };
  join_.show(doc, "#ABCD2345");
  assert.equal(els.invite.hidden, false);
  assert.equal(els["no-code"].hidden, true);
  assert.equal(els["open-app"].attrs.href, "milog://new?code=ABCD2345");
  assert.equal(els["invite-code"].textContent, "ABCD2345");
  join_.show(doc, "");
  assert.equal(els.invite.hidden, true);
  assert.equal(els["no-code"].hidden, false);
  assert.match(html, /<meta name="robots" content="noindex">/);
  assert.ok(html.includes(SITE.appStoreUrl));
});

test("join.html: アプリの無い人が先に押すとエラーになるので、「アプリで開く」より App Store を先に置く", () => {
  const html = read("join.html");
  const store = html.indexOf('<a class="button" id="copy-store" href="https://apps.apple.com/jp/app/id6843539352"');
  const open = html.indexOf('id="open-app"');
  assert.ok(html.indexOf("<h2>はじめての方</h2>") > 0);
  assert.ok(store > 0 && open > store);
});

test("join.js: App Store へ移る前に招待コードをコピーする。できなければ移らずに、手でコピーする案内を出す", () => {
  const run = (copies) => {
    const box = { setAttribute() {}, select() {}, setSelectionRange() {}, remove() { this.removed = true; } };
    const note = { hidden: true };
    const doc = { createElement: () => box, body: { appendChild() {} }, execCommand: () => copies, getElementById: () => note };
    const event = { stopped: false, preventDefault() { this.stopped = true; } };
    join_.onStore(doc, "#abcd2345", event);
    return { box, note, event, doc };
  };
  const ok = run(true);
  assert.equal(ok.box.value, "ABCD2345");
  assert.ok(ok.box.removed);
  assert.deepEqual([ok.note.hidden, ok.event.stopped], [true, false]);
  const ng = run(false);
  assert.deepEqual([ng.note.hidden, ng.event.stopped], [false, true]);
  // 案内を出したあとは、もう一度押せば移れる
  const again = { preventDefault() { assert.fail("止めない"); } };
  join_.onStore(ng.doc, "#abcd2345", again);
});

test("join.html: 「はじめての方」と「アプリを入れてある方」をカードに分け、どちらのボタンも塗りにする(枠線だけだと気づかれない)", () => {
  const cards = [...read("join.html").matchAll(/<section class="card join-card">([\s\S]*?)<\/section>/g)].map((m) => m[1]);
  assert.equal(cards.length, 2);
  for (const [i, title] of ["はじめての方", "アプリを入れてある方"].entries()) {
    assert.ok(cards[i].includes(`<h2>${title}</h2>`), title);
    assert.equal(cards[i].match(/<a class="button"/g)?.length, 1, `${title}のボタンは1つ`);
    assert.ok(!cards[i].includes("button-ghost"), title);
  }
  assert.ok(cards[1].includes('id="open-app"'));
});
