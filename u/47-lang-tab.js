    /* ===== THẺ "LÀNG TẾT ONLINE" TRANG CHỦ: số người đang ở trong làng (lang_players), bấm VÀO TRÒ CHƠI mở lang.html ===== */
    (function () {
        'use strict';
        var $ = function (id) { return document.getElementById(id); };
        var T = window.LangTab = { n: null, unsub: null, on: false };
        T.render = function () {
            var s = $('lang-tab-sub'); if (!s) return;
            s.textContent = T.n == null ? 'Gặp gỡ · chúc Tết' : T.n > 0 ? '👥 ' + T.n + ' người đang chơi' : 'Làng đang chờ bạn';
        };
        function tick() {   // chỉ nghe khi đã đăng nhập (State.currentDocId)
            var on = !!(window.State && window.State.currentDocId);
            if (on === T.on) return; T.on = on;
            if (T.unsub) { try { T.unsub(); } catch (e) {} T.unsub = null; }
            T.n = null; T.render();
            if (!on || typeof db === 'undefined') return;
            try {
                T.unsub = db.collection('lang_players').onSnapshot(function (snap) {
                    var n = 0, old = Date.now() - 90000; snap.forEach(function (d) { var x = d.data(); if (x && +x.at > old) n++; }); T.n = n; T.render();
                }, function () { T.n = null; T.render(); });
            } catch (e) { console.warn('LangTab', e); }
        }
        setInterval(tick, 1500);
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', tick); else tick();
    })();
