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

  // 押した瞬間に写し終える方法で書き込む(すぐ App Store に移るので、待つ書き方だと間に合わないことがある)
  function copyCode(doc, code) {
    var box = doc.createElement("textarea");
    box.value = code;
    box.setAttribute("readonly", "");
    box.className = "copy-box";
    doc.body.appendChild(box);
    box.select();
    box.setSelectionRange(0, code.length);
    var done = false;
    try { done = doc.execCommand("copy"); } catch { done = false; }
    box.remove();
    return done;
  }

  // コピーできなかったら App Store へ移らずに、手でコピーしてもらう案内を出す。もう一度押せば移る
  function onStore(doc, hash, event) {
    var note = doc.getElementById("copy-failed");
    var code = inviteCode(hash);
    if (!code || !note.hidden || copyCode(doc, code)) return;
    note.hidden = false;
    event.preventDefault();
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
    module.exports = { inviteCode: inviteCode, appLink: appLink, show: show, onStore: onStore };
  } else {
    var update = function () { show(root.document, root.location.hash); };
    root.addEventListener("hashchange", update);
    root.document.getElementById("copy-store").addEventListener("click", function (event) {
      onStore(root.document, root.location.hash, event);
    });
    update();
  }
})(typeof window !== "undefined" ? window : globalThis);
