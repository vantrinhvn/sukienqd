    /* ===== BOT QUẢN LÝ (hỏi – đáp nhanh cho Ban Quản Trị) =====
       - Quản trị viên / Quản lý gõ "@bot <câu hỏi>" ở BẤT KỲ khung chat nào (Kênh Chung, chat riêng) hoặc mở mục "🤖 Bot Quản Lý" trong danh bạ.
       - Tin "@bot ..." KHÔNG gửi vào phòng đang mở: máy chủ VPS (act 'bot.ask') tra số liệu rồi ghi câu hỏi + câu trả lời vào phòng riêng
         {tên}_qd_bot -> chỉ người hỏi thấy, thành viên không thấy. Không cần mở trang Admin.
       - Ví dụ: @bot báo cáo · @bot chưa điểm danh · @bot online · @bot việc cần duyệt · @bot tra @tên · @bot điểm danh hôm qua
       - Quản lý chỉ xem được mục đã được cấp quyền (máy chủ kiểm tra). Thành viên gõ "@bot" vẫn gửi như tin thường.
       - Quản trị viên còn thao tác được: khóa / mở khóa, duyệt đơn, bật tắt Bot Báo Cáo, đăng thông báo ("@bot lệnh admin"). Xóa / từ chối: bot hỏi lại, trả lời "ok".
       - Quản lý (không có nút vào trang Admin): duyệt / từ chối đăng ký tài khoản, duyệt / trả đơn ID game, mở khóa tài khoản ("@bot lệnh thao tác"). */
    window.QDAdminBot = (function () {
        'use strict';
        var BOT = 'qd_bot', NAME = 'Bot Quản Lý', CMD = /^\s*[@\/]bot(?![\w.@-])/i;
        var CHIPS = [['📊 Báo cáo', 'báo cáo'], ['⚠️ Chưa điểm danh', 'chưa điểm danh'], ['✅ Đã điểm danh', 'điểm danh'], ['🟢 Online', 'online'],
            ['📥 Cần duyệt', 'việc cần duyệt'], ['🔎 Tra thành viên', ''], ['🔒 Bị khóa', 'bị khóa'], ['📅 7 ngày', '7 ngày'], ['❓ Trợ giúp', 'trợ giúp']];
        function S() { return window.State || {}; }
        function me() { return S().currentUser || ''; }
        function staff() { var u = me(), i = (S().accInfo || {})[u], r = i && i.role; return !!u && (r === 'admin' || r === 'manager'); }
        function $(id) { return document.getElementById(id); }
        function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
        function toast(m, t) { try { Utils.toast(m, t || 'info'); } catch (e) {} }
        function inBot() { return S().chatTarget === BOT; }
        function room() { return [me(), BOT].sort().join('_'); }

        /* ---------- Giao diện ---------- */
        var css = document.createElement('style'); css.id = 'qd-abot-css';
        css.textContent = [
            '.qd-abot-card .avatar-circle.qd-abot-av{background:linear-gradient(135deg,#f59e0b,#b45309);color:#fff;font-size:20px}',
            '.qd-abot-tag{display:inline-flex;align-items:center;height:16px;padding:0 5px;margin-left:6px;border-radius:4px;font-size:9.5px;font-weight:900;letter-spacing:.5px;color:#6a0008;background:#ffd54a;vertical-align:middle}',
            '#chat-active-ui.qd-in-abot #qc-btn-a,#chat-active-ui.qd-in-abot #qc-btn-v,#chat-active-ui.qd-in-abot #chat-vid-btn,#chat-active-ui.qd-in-abot #qd-at-btn,',
            '#chat-active-ui.qd-in-abot [onclick="window.Chat.openNicknameEditor()"],#chat-active-ui.qd-in-abot .chat-input-wrapper button[onclick*="chat-img-upload"]{display:none!important}',
            '#qd-abot-chips{display:none;gap:8px;padding:8px 12px 2px;overflow-x:auto;scrollbar-width:none;flex-shrink:0;-webkit-overflow-scrolling:touch}',
            '#qd-abot-chips::-webkit-scrollbar{display:none}',
            '#chat-active-ui.qd-in-abot #qd-abot-chips{display:flex}',
            '#qd-abot-chips button{flex-shrink:0;border:1px solid var(--border-strong);background:var(--bg-elevated,#fff);color:var(--text-main);border-radius:999px;padding:7px 12px;font-size:13px;font-weight:600;cursor:pointer;white-space:nowrap;font-family:inherit}',
            '#qd-abot-chips button:hover{border-color:var(--brand-primary);color:var(--brand-primary)}',
            '#qd-abot-chips button:disabled{opacity:.5;cursor:wait}',
            '.qd-abot-typing{margin:6px 0 10px 8px;font-size:13px;font-weight:600;color:var(--text-muted);display:flex;align-items:center;gap:8px}',
            '.qd-abot-typing i{animation:qdAbotBlink 1s infinite}',
            '@keyframes qdAbotBlink{50%{opacity:.25}}'
        ].join('\n');
        document.head.appendChild(css);

        // Thẻ "Bot Quản Lý" ghim ngay dưới Kênh Chung (chỉ Ban Quản Trị thấy)
        function pin() {
            var ls = $('contact-list-ui'); if (!ls) return;
            var card = $('contact-' + BOT);
            if (!staff()) { if (card) card.remove(); return; }
            if (!card) {
                card = document.createElement('div'); card.id = 'contact-' + BOT; card.className = 'contact-card qd-abot-card';
                card.setAttribute('data-key', 'bot quản lý bot quan ly @bot');
                card.onclick = function () { open(); };
                card.innerHTML = '<div class="avatar-circle qd-abot-av"><i class="fa-solid fa-robot"></i></div><div class="flex-col flex-1 overflow-hidden">'
                    + '<div class="qd-ct-top font-bold text-main text-lg"><span class="qd-ct-nm">' + NAME + '</span><span class="qd-abot-tag">BOT</span><span class="qd-ct-badge"></span></div>'
                    + '<div class="qd-ct-sub text-sm font-semibold text-muted">Hỏi nhanh: điểm danh, online, đơn chờ duyệt…</div><div class="qd-ct-prev text-main"></div></div>';
            }
            var g = $('contact-general'), want = g ? g.nextElementSibling : ls.firstElementChild;
            if (want !== card) ls.insertBefore(card, want || null);
            card.classList.toggle('active', inBot());
            var info = (S().unreadBy || {})[BOT], n = info && !inBot() ? info.n : 0;
            card.classList.toggle('has-unread', n > 0);
            var b = card.querySelector('.qd-ct-badge'); if (b) b.innerHTML = n > 0 ? '<span class="unread-badge">' + (n > 99 ? '99+' : n) + '</span>' : '';
            var p = card.querySelector('.qd-ct-prev'); if (p) p.textContent = n > 0 ? info.text : '';
        }
        function chipsEl() {
            var c = $('qd-abot-chips'); if (c) return c;
            var foot = document.querySelector('#chat-active-ui .chat-input-wrapper'); if (!foot) return null;
            c = document.createElement('div'); c.id = 'qd-abot-chips'; c.setAttribute('role', 'toolbar'); c.setAttribute('aria-label', 'Lệnh nhanh cho Bot Quản Lý');
            var role = ((S().accInfo || {})[me()] || {}).role;   // nút xem lệnh thao tác: Quản trị viên (đủ lệnh) / Quản lý (duyệt đơn, mở khóa)
            c.innerHTML = CHIPS.map(function (x, i) { return '<button type="button" data-i="' + i + '">' + esc(x[0]) + '</button>'; }).join('')
                + (role === 'admin' ? '<button type="button" data-cmd="lệnh admin">⚙️ Lệnh admin</button>' : role === 'manager' ? '<button type="button" data-cmd="lệnh thao tác">⚙️ Lệnh thao tác</button>' : '');
            c.addEventListener('pointerdown', function (e) { if (e.target.closest('button')) e.preventDefault(); });   // không làm mất con trỏ ô soạn tin
            c.addEventListener('click', function (e) {
                var b = e.target.closest('button'); if (!b) return;
                if (b.getAttribute('data-cmd')) return ask(b.getAttribute('data-cmd'));
                var x = CHIPS[+b.getAttribute('data-i')]; if (!x) return;
                if (!x[1]) { var el = $('inp-chat-msg'); if (el) { el.value = 'tra @'; el.focus(); try { el.setSelectionRange(5, 5); } catch (er) {} } return; }
                ask(x[1]);
            });
            foot.parentNode.insertBefore(c, foot);
            return c;
        }
        // Áp giao diện theo phòng đang mở
        function apply() {
            var ui = $('chat-active-ui'), on = inBot() && staff(); if (!ui) return;
            ui.classList.toggle('qd-in-abot', on);
            if (on) chipsEl();
            var el = $('inp-chat-msg');
            if (el && on) el.placeholder = window.innerWidth < 480 ? 'Hỏi bot… vd: chưa điểm danh' : 'Hỏi Bot Quản Lý… vd: chưa điểm danh, online, tra @tên';
            pin();
        }
        function header() {
            if (!inBot()) return;
            var n = $('active-name'); if (n) { n.textContent = NAME; n.classList.remove('is-staff', 'qd-kc'); }
            var avt = $('active-avt'); if (avt) { avt.innerHTML = '<i class="fa-solid fa-robot"></i>'; avt.style.background = 'linear-gradient(135deg,#f59e0b,#b45309)'; avt.style.color = '#fff'; }
            var st = $('active-status');
            if (st) { ['data-qd-t', 'data-qd-o', 'data-qd-fmt', 'data-qd-on', 'data-qd-off'].forEach(function (a) { st.removeAttribute(a); }); st.textContent = 'Trợ lý tra cứu · 🔐 chỉ mình bạn thấy'; st.className = 'text-xs font-bold text-info'; }
        }

        /* ---------- Hỏi bot ---------- */
        var waiting = 0;
        function typing(on) {
            var box = $('chat-history-ui'), t = $('qd-abot-typing');
            if (!on) { if (t) t.remove(); return; }
            if (!box || !inBot()) return;
            if (!t) { t = document.createElement('div'); t.id = 'qd-abot-typing'; t.className = 'qd-abot-typing'; t.innerHTML = '<i class="fa-solid fa-robot"></i> Bot đang tra cứu…'; }
            box.appendChild(t); try { box.scrollTop = box.scrollHeight; } catch (e) {}
        }
        function errText(e) {
            var m = String((e && e.message) || ''), c = e && e.code;
            if (/bot\.ask/.test(m) || (c === 'invalid-argument' && /Lệnh lạ/.test(m))) return 'Máy chủ VPS chưa có Bot Quản Lý. Quản trị viên vào Admin > Máy chủ VPS bấm "Cập nhật" rồi thử lại.';
            if (m === 'STAFF' || c === 'permission-denied') return 'Chỉ Quản trị viên / Quản lý dùng được Bot Quản Lý.';
            if (m === 'RATE' || c === 'resource-exhausted') return 'Bạn hỏi nhanh quá, đợi khoảng 1 phút rồi hỏi tiếp nhé.';
            if (c === 'unauthenticated') return 'Phiên đăng nhập đã hết, hãy đăng nhập lại.';
            return 'Bot chưa trả lời được: ' + (m || 'mất kết nối máy chủ') + '. Thử lại sau.';
        }
        function ask(text) {
            text = String(text || '').trim(); if (!text) return Promise.resolve(false);
            if (!staff()) { toast('Chỉ Quản trị viên / Quản lý dùng được Bot Quản Lý.', 'warning'); return Promise.resolve(false); }
            if (!window.QDdb || !window.QDdb.act) { toast('Chưa kết nối được máy chủ.', 'error'); return Promise.resolve(false); }
            if (!inBot()) open();
            waiting++; setChips(true); setTimeout(function () { if (waiting) typing(true); }, 150);
            return window.QDdb.act('bot.ask', { q: text.slice(0, 500) }).then(function () { return true; }, function (e) {
                toast(errText(e), 'error');
                var el = $('inp-chat-msg'); if (el && !el.value) el.value = text;   // hỏi lỗi: trả lại câu hỏi vào ô soạn tin
                return false;
            }).then(function (ok) { waiting = Math.max(0, waiting - 1); if (!waiting) { typing(false); setChips(false); } return ok; });
        }
        function setChips(dis) { var c = $('qd-abot-chips'); if (c) c.querySelectorAll('button').forEach(function (b) { b.disabled = dis; }); }
        function open() {
            if (!staff()) return;
            if (window.Chat && Chat.selectTarget) Chat.selectTarget(BOT);
        }

        /* ---------- Gắn vào module Chat ---------- */
        function hook() {
            var C = window.Chat; if (!C || !C.sendMsg || !C.selectTarget) return false;
            if (C.__qdAbot) return true; C.__qdAbot = true;
            var send = C.sendMsg;
            C.sendMsg = function () {
                var el = $('inp-chat-msg'), t = el ? el.value.trim() : '';
                if (t && staff() && (inBot() || CMD.test(t))) {
                    el.value = ''; el.style.height = 'auto'; try { el.focus(); } catch (e) {}
                    if (window.QDMention && QDMention.close) QDMention.close();
                    ask(t); return;
                }
                return send.apply(this, arguments);
            };
            var sel = C.selectTarget;
            C.selectTarget = function (u) { if (u === BOT && !staff()) return; var r = sel.apply(this, arguments); apply(); return r; };
            var uh = C.updateHeader;
            C.updateHeader = function () { var r = uh.apply(this, arguments); header(); return r; };
            var tog = C.toggleMobile;
            if (tog) C.toggleMobile = function () { var r = tog.apply(this, arguments); apply(); return r; };
            var sort = C.sortContacts;
            if (sort) C.sortContacts = function () { var r = sort.apply(this, arguments); pin(); return r; };
            var sn = C.showNotification;
            if (sn) C.showNotification = function (title, body, roomId, from) { if (from === BOT) title = '🤖 ' + NAME; return sn.call(this, title, body, roomId, from); };
            var ofn = C.openFromNotif;
            if (ofn) C.openFromNotif = function (roomId) { if (roomId && roomId === room()) { try { window.focus(); window.UI.navigate('chat'); } catch (e) {} return open(); } return ofn.apply(this, arguments); };
            pin();
            return true;
        }
        if (!hook()) { var n = 0, w = setInterval(function () { if (hook() || ++n > 80) clearInterval(w); }, 250); }

        return { BOT: BOT, NAME: NAME, ask: ask, open: open, isCmd: function (t) { return CMD.test(String(t || '')); }, pin: pin };
    })();
