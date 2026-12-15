// サイトの外へのリンク(問い合わせフォームと TestFlight)の置き場と、その形の検査。
// リンクは各ページの HTML に直接書いている(スクリプトが動かなくても押せるように)。
// URL を変えたら、ここと各ページの href を一緒に直す(tests/site.test.mjs が食い違いを落とす)。
(function (root) {
  "use strict";

  var SITE = {
    contactFormUrl: "https://forms.gle/oJxUXkCxZ9iKXx5k9",
    testflightUrl: "https://testflight.apple.com/join/fN7dG1wP",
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

  // TestFlight の公開リンク(https://testflight.apple.com/join/xxxx)だけを通す
  function testflightHref(url) {
    if (typeof url !== "string") return null;
    var trimmed = url.trim();
    return /^https:\/\/testflight\.apple\.com\/join\/[A-Za-z0-9]+$/.test(trimmed) ? trimmed : null;
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { SITE: SITE, contactHref: contactHref, testflightHref: testflightHref };
  } else {
    root.MILOG_SITE = SITE;
  }
})(typeof window !== "undefined" ? window : globalThis);
