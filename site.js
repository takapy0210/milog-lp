// サイトの外へのリンク(問い合わせフォームと App Store)の置き場と、その形の検査。
// リンクは各ページの HTML に直接書いている(スクリプトが動かなくても押せるように)。
// URL を変えたら、ここと各ページの href を一緒に直す(tests/site.test.mjs が食い違いを落とす)。
(function (root) {
  "use strict";

  var SITE = {
    contactFormUrl: "https://forms.gle/oJxUXkCxZ9iKXx5k9",
    appStoreUrl: "https://apps.apple.com/jp/app/id6843539352",
  };

  // Google フォームの「回答用」の URL だけを通す(それ以外はリンクにしない)。
  // 短縮(https://forms.gle/xxxx)か、回答ページ(https://docs.google.com/forms/d/…/viewform)。編集用(/edit)は通さない
  function contactHref(url) {
    if (typeof url !== "string") return null;
    var trimmed = url.trim();
    var ok =
      /^https:\/\/forms\.gle\/[A-Za-z0-9]+$/.test(trimmed) ||
      /^https:\/\/docs\.google\.com\/forms\/d\/(?:e\/)?[A-Za-z0-9_-]+\/viewform(?:\?usp=[a-z_]+)?$/.test(trimmed);
    return ok ? trimmed : null;
  }

  // App Store の milog のページ(https://apps.apple.com/jp/app/id6843539352)だけを通す。アプリ名の入った長い URL は使わない(名前を変えると食い違い、QR の目も細かくなる)
  function appStoreHref(url) {
    if (typeof url !== "string") return null;
    var trimmed = url.trim();
    return /^https:\/\/apps\.apple\.com\/jp\/app\/id6843539352$/.test(trimmed) ? trimmed : null;
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { SITE: SITE, contactHref: contactHref, appStoreHref: appStoreHref };
  } else {
    root.MILOG_SITE = SITE;
  }
})(typeof window !== "undefined" ? window : globalThis);
