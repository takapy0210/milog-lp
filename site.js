// サイト共通の値と、問い合わせ先の差し込み。
// 問い合わせフォーム(Google フォーム)の URL が決まったら contactFormUrl に入れる。空のあいだは各ページに「準備中」と出る。
(function (root) {
  "use strict";

  var SITE = { contactFormUrl: "" };

  // Google フォームの https URL だけを通す(それ以外はリンクにしない)
  function contactHref(url) {
    if (typeof url !== "string") return null;
    var trimmed = url.trim();
    return /^https:\/\/(?:docs\.google\.com\/forms\/|forms\.gle\/)[A-Za-z0-9_\-\/?=&.%]+$/.test(trimmed) ? trimmed : null;
  }

  function applyContact(doc, url) {
    var href = contactHref(url);
    if (!href) return 0;
    var nodes = doc.querySelectorAll("[data-contact-link]");
    for (var i = 0; i < nodes.length; i++) {
      var link = doc.createElement("a");
      link.href = href;
      link.target = "_blank";
      link.rel = "noopener";
      link.className = "button";
      link.textContent = "問い合わせフォームを開く";
      nodes[i].replaceChildren(link);
    }
    return nodes.length;
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { SITE: SITE, contactHref: contactHref, applyContact: applyContact };
  } else if (root.document) {
    applyContact(root.document, SITE.contactFormUrl);
  }
})(typeof window !== "undefined" ? window : globalThis);
