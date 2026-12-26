// 招待リンク(join.html#ABCD2345)のページ。# のあとの招待コードを読み、アプリを開くリンクとコードの表示に入れる。
// コードを ? ではなく # に置くのは、# のあとはサーバーに送られず、配信の記録に残らないため。
// アプリの側: 開くリンクは apps/mobile の +native-intent、招待リンクは lib/invite の inviteUrl(形を変えるときは両方を直す)。
(function (root) {
  "use strict";

  // 英数字だけを通す(ページとリンクに、ほかの文字を入れさせない)。長さは API の上限(20)まで
  function inviteCode(hash) {
    var m = /^#([A-Za-z0-9]{4,20})$/.exec(hash || "");
    return m ? m[1].toUpperCase() : null;
  }

  function appLink(code) {
    return "milog://new?code=" + code;
  }

  function show(doc, hash) {
    var code = inviteCode(hash);
    doc.getElementById("invite").hidden = !code;
    doc.getElementById("no-code").hidden = !!code;
    if (!code) return;
    doc.getElementById("open-app").setAttribute("href", appLink(code));
    doc.getElementById("invite-code").textContent = code;
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { inviteCode: inviteCode, appLink: appLink, show: show };
  } else {
    var update = function () { show(root.document, root.location.hash); };
    root.addEventListener("hashchange", update);
    update();
  }
})(typeof window !== "undefined" ? window : globalThis);
