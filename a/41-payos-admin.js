    /* ===== CHUYỂN THƯỞNG TỰ ĐỘNG (Admin > Trả thưởng) — payOS kênh Chi =====
       Máy chủ VPS làm hết (vps/server.js, từ bản qd-vps-38): giữ khóa payOS, tính lại số tiền, gửi lệnh, tra kết quả, ghi "Đã chuyển".
       Trang này chỉ gửi danh sách mã giải + xác nhận. Khóa nhập ở đây được gửi thẳng lên máy chủ và không bao giờ đọc ngược lại được. */
    window.PayAuto = (function () {
        'use strict';
        var $ = function (id) { return document.getElementById(id); };
        var none = { busy: function () { return false; } };
        if (!$('view-payout') || window.QD_BACKEND !== 'vps') return none;
        var esc = function (v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
        var vnd = function (n) { return Number(n || 0).toLocaleString('vi-VN') + 'đ'; };
        var toast = function (m, t) { try { Utils.toast(m, t || 'success'); } catch (e) {} };
        var call = function (fn, a) { return window.QDdb.admin(fn, a); };
        var p2 = function (x) { return String(x).padStart(2, '0'); };
        var tm = function (t) { var d = new Date(t); return p2(d.getHours()) + ':' + p2(d.getMinutes()) + ' ' + p2(d.getDate()) + '/' + p2(d.getMonth() + 1); };
        var S = null, BUSY = {}, old = false, denied = false, plan = null, sending = false, loading = false, sig = '';
        var ST = { queued: ['Đang chờ gửi', 'w'], sending: ['Đang gửi', 'w'], processing: ['Đang xử lý', 'w'], unknown: ['Cần kiểm tra', 'b'], paid: ['Đã chuyển', 'g'], failed: ['Không chuyển được', 'b'], cancelled: ['Đã hủy', 'm'], test_ok: ['Chạy thử xong', 'i'] };
        var SRC = [['spin_history', 'Vòng Quay'], ['tranhthuong_history', 'Rút Lì Xì'], ['lucky_rewards', 'Quay Số'], ['tournament_prize', 'Giải Đấu'], ['point_cashout', 'Đổi điểm ra tiền']];
        var MODE = { off: 'ĐANG TẮT', test: 'CHẠY THỬ', live: 'CHUYỂN THẬT' };

        var css = document.createElement('style');
        css.textContent = '#pa-card [hidden],#pa-card[hidden],#pa-go[hidden]{display:none!important}#pa-body p{margin:8px 0 14px}.pa-top{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap}.pa-seg{display:inline-flex;border:1px solid var(--border-strong);border-radius:12px;overflow:hidden}'
            + '.pa-seg button{border:0;background:transparent;color:var(--text-muted);padding:10px 14px;min-height:44px;font-weight:700;font-size:13px;cursor:pointer}.pa-seg button.on{background:var(--color-primary);color:#fff}.pa-seg button.on[data-m=off]{background:#64748b}.pa-seg button.on[data-m=live]{background:#b91c1c}.pa-seg button:disabled{opacity:.5;cursor:not-allowed}'
            + '.pa-info{display:flex;gap:8px 20px;flex-wrap:wrap;margin-top:14px;font-size:13.5px;color:var(--text-muted)}.pa-info b{color:var(--text-main)}.pa-auto{margin-top:16px;padding:16px;border:1px solid var(--border-normal);border-radius:12px}.pa-auto h4{margin:0;font-size:15px}.pa-src{display:flex;flex-wrap:wrap;gap:4px 16px;grid-column:1/-1}.pa-src label{display:flex!important;align-items:center;gap:8px;min-height:40px;font-weight:600!important;color:var(--text-main)!important}.pa-src label{white-space:nowrap}.pa-set .pa-src input{width:20px;height:20px;flex:0 0 20px;margin:0}.pa-btns{display:flex;gap:10px;flex-wrap:wrap;margin-top:14px}.pa-btns .btn{min-height:44px}.pa-stop{background:#b91c1c!important;color:#fff!important;border-color:#b91c1c!important}'
            + '.pa-set{margin-top:16px;padding-top:16px;border-top:1px solid var(--border-normal);display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px}.pa-set label{display:block;font-size:12.5px;font-weight:700;color:var(--text-muted)}.pa-set input{margin-top:4px;width:100%}.pa-wide{grid-column:1/-1}'
            + '.pa-list{margin-top:16px;border-top:1px solid var(--border-normal)}.pa-o{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 12px;padding:12px 0;border-bottom:1px solid var(--border-normal);font-size:13.5px}.pa-o small{color:var(--text-muted);display:block;overflow-wrap:anywhere}.pa-o .r{text-align:right}.pa-o .x{grid-column:1/-1;display:flex;gap:8px;flex-wrap:wrap}'
            + '.pa-s{display:inline-block;font-size:12px;font-weight:700;border-radius:999px;padding:2px 10px;white-space:nowrap;background:var(--bg-hover,rgba(127,127,127,.15));color:var(--text-main)}.pa-s.g{background:var(--color-success-bg);color:var(--color-success)}.pa-s.b{background:var(--color-danger-bg);color:var(--color-danger)}.pa-s.w{background:rgba(245,158,11,.16);color:#d97706}'
            + '.pa-warn{margin-top:12px;padding:10px 14px;border-radius:10px;background:var(--color-danger-bg);color:var(--color-danger);font-size:13.5px;font-weight:600}.pa-tbl{max-height:46vh;overflow:auto;margin:12px 0;border:1px solid var(--border-normal);border-radius:10px;padding:0 12px}.pa-sum{font-size:14px;line-height:1.7}.pa-foot{display:flex;gap:10px;margin-top:14px}.pa-foot .btn{flex:1;min-height:46px}';
        document.head.appendChild(css);

        var card = document.createElement('div'); card.className = 'card mb-6'; card.id = 'pa-card'; card.hidden = true;
        card.innerHTML = '<div class="pa-top"><div class="po-cfg-l"><span class="po-cfg-ico"><i class="fa-solid fa-bolt"></i></span><div><h3 class="text-lg m-0">Chuyển thưởng tự động</h3><p class="text-muted text-sm m-0">Chọn giải ở danh sách bên dưới, bấm <b>Chuyển tự động</b>. Tiền đi từ ví Bảo Kim qua payOS.</p></div></div>'
            + '<div class="pa-seg" id="pa-seg" role="group" aria-label="Chế độ chuyển tự động"><button type="button" data-m="off">Tắt</button><button type="button" data-m="test">Chạy thử</button><button type="button" data-m="live">Chuyển thật</button></div></div>'
            + '<div id="pa-warn"></div><div class="pa-info" id="pa-info"></div>'
            + '<div class="pa-btns"><button type="button" class="btn pa-stop" id="pa-stop"><i class="fa-solid fa-hand mr-2"></i>Dừng ngay</button><button type="button" class="btn btn-outline" id="pa-bal">Kiểm tra kết nối</button><button type="button" class="btn btn-outline" id="pa-cfgb" aria-expanded="false" aria-controls="pa-set">Cài đặt</button></div>'
            + '<form class="pa-set" id="pa-set" hidden autocomplete="off"><label>Tối đa mỗi lệnh (đ)<input class="form-control" id="pa-po" type="number" inputmode="numeric" min="1000" step="1000"></label><label>Tối đa mỗi ngày (đ)<input class="form-control" id="pa-pd" type="number" inputmode="numeric" min="1000" step="1000"></label>'
            + '<p class="pa-wide text-sm text-muted m-0" id="pa-kst"></p><label>Client ID<input class="form-control" id="pa-k1" type="password" autocomplete="new-password" spellcheck="false"></label><label>API Key<input class="form-control" id="pa-k2" type="password" autocomplete="new-password" spellcheck="false"></label><label>Checksum Key<input class="form-control" id="pa-k3" type="password" autocomplete="new-password" spellcheck="false"></label>'
            + '<div class="pa-wide pa-btns" style="margin-top:0"><button type="submit" class="btn btn-primary"><i class="fa-solid fa-save mr-2"></i>Lưu cài đặt</button></div></form><div class="pa-auto" id="pa-auto"><div class="pa-top"><div style="flex:1 1 220px;min-width:0"><h4>Tự chuyển khi trúng thưởng</h4><p class="text-muted text-sm m-0" id="pa-ast"></p></div><button type="button" class="btn" id="pa-ab" style="min-height:44px"></button></div>'
            + '<form class="pa-set" id="pa-af" hidden autocomplete="off"><label>Chờ sau khi trúng (phút)<input class="form-control" id="pa-ad" type="number" inputmode="numeric" min="1" max="1440"></label><label>Tối đa mỗi người mỗi ngày (đ)<input class="form-control" id="pa-au" type="number" inputmode="numeric" min="1000" step="1000"></label><div class="pa-src" id="pa-as"></div><div class="pa-wide pa-btns" style="margin-top:0"><button type="submit" class="btn btn-primary">Tiếp tục</button><button type="button" class="btn btn-outline" id="pa-ac">Quay lại</button></div></form><div id="pa-aw"></div></div><div class="pa-list" id="pa-list"></div>';
        var anchor = $('po-stats'); anchor.parentNode.insertBefore(card, anchor.nextSibling);   // ngay dưới số liệu, trên danh sách chờ trả
        var bar = document.querySelector('#po-bar .po-bar-btns'), go = document.createElement('button');
        go.type = 'button'; go.className = 'btn btn-primary'; go.id = 'pa-go'; go.hidden = true; go.innerHTML = '<i class="fa-solid fa-bolt mr-2"></i><span></span>'; if (bar) bar.insertBefore(go, bar.firstChild);
        var md = document.createElement('div'); md.className = 'modal-overlay'; md.id = 'modal-pay-auto';
        md.innerHTML = '<div class="modal-content" style="max-width:520px"><button type="button" class="modal-close-btn" aria-label="Đóng" id="pa-x"><i class="fa-solid fa-xmark"></i></button><div id="pa-body"></div></div>'; document.body.appendChild(md);
        $('pa-x').onclick = function () { UI.closeModal('modal-pay-auto'); };

        /* Chỉ ghi vào trang khi nội dung đổi: làm mới 2 giây / lần không nháy, không mất nút đang bấm */
        function put(id, h) { var el = $(id); if (el.__h !== h) { el.__h = h; el.innerHTML = h; } }
        var more = false;
        function modal(html) { $('pa-body').innerHTML = html; UI.openModal('modal-pay-auto'); }
        function fail(e) { toast(esc((e && e.message) || 'Không làm được, thử lại.'), 'error'); }
        /* Hỏi lại mật khẩu trước khi đổi cài đặt / bật chuyển thật / chốt lệnh tay */
        function askPw(title, text, btn, run) {
            modal('<h3 class="m-0">' + title + '</h3><p class="text-muted text-sm">' + text + '</p><form id="pa-pwf"><label class="form-label" for="pa-pw">Mật khẩu của bạn</label><input class="form-control" id="pa-pw" type="password" autocomplete="current-password"><div id="pa-pwe" class="text-sm" style="color:var(--color-danger);min-height:20px;margin-top:6px"></div><div class="pa-foot"><button type="button" class="btn btn-outline" id="pa-pwc">Quay lại</button><button type="submit" class="btn btn-primary">' + btn + '</button></div></form>');
            $('pa-pwc').onclick = function () { UI.closeModal('modal-pay-auto'); };
            $('pa-pwf').onsubmit = function (ev) {
                ev.preventDefault(); var b = this.querySelector('[type=submit]'), pw = $('pa-pw').value; if (!pw) { $('pa-pwe').textContent = 'Nhập mật khẩu để tiếp tục.'; return; }
                b.disabled = true; run(pw).then(function () { UI.closeModal('modal-pay-auto'); $('pa-body').innerHTML = ''; }).catch(function (e) { b.disabled = false; $('pa-pwe').textContent = (e && e.message) || 'Không làm được, thử lại.'; });
            };
            setTimeout(function () { var i = $('pa-pw'); if (i) i.focus(); }, 200);
        }
        function take(s) {
            var was = sig; S = s; BUSY = {}; (s.busy || []).forEach(function (id) { BUSY[id] = 1; }); sig = Object.keys(BUSY).sort().join();
            paint(); if (was !== sig && window.PayoutAdmin && PayoutAdmin.render) PayoutAdmin.render(); return s;
        }
        function load() {
            if (loading || denied || !window.QDdb) return; loading = true;
            call('payState').then(function (s) { old = false; take(s); }).catch(function (e) { if (e && e.code === 'permission-denied') { if (/quản trị máy chủ/.test(e.message || '')) old = true; else denied = true; } else if (e && /Lệnh quản trị lạ/.test(e.message || '')) old = true; paint(); }).then(function () { loading = false; });
        }
        function paint() {
            card.hidden = denied || (!S && !old); go.hidden = !S || S.mode === 'off'; if (denied) return;
            if (old) { card.hidden = false; $('pa-warn').innerHTML = '<div class="pa-warn">Máy chủ đang chạy bản cũ. Vào Máy chủ VPS → Cập nhật máy chủ (cần bản qd-vps-38 trở lên).</div>'; ['pa-seg', 'pa-info', 'pa-list', 'pa-auto'].forEach(function (i) { $(i).style.display = 'none'; }); card.querySelector('.pa-btns').style.display = 'none'; go.hidden = true; return; }
            ['pa-seg', 'pa-info', 'pa-list', 'pa-auto'].forEach(function (i) { $(i).style.display = ''; }); card.querySelector('.pa-btns').style.display = '';
            if (!S) return;
            $('pa-seg').querySelectorAll('button').forEach(function (b) { var m = b.dataset.m; b.classList.toggle('on', m === S.mode); b.setAttribute('aria-pressed', m === S.mode); b.disabled = !S.canCfg || (m === 'live' && (!S.canLive || !S.hasKeys) && S.mode !== 'live'); b.title = m === 'live' && !S.hasKeys ? 'Cần nhập khóa payOS trước' : m === 'live' && !S.canLive ? 'Chỉ Chủ hệ thống bật được' : ''; });
            go.lastChild.textContent = S.mode === 'live' ? 'Chuyển tự động' : 'Chạy thử chuyển tự động';
            $('pa-warn').innerHTML = S.broken ? '<div class="pa-warn">' + esc(S.broken) + '. Đã tắt chuyển tự động để an toàn.</div>' : '';
            put('pa-info', '<span>Hôm nay: <b>' + vnd(S.used) + '</b> / ' + vnd(S.perDay) + '</span><span>Mỗi lệnh tối đa: <b>' + vnd(S.perOrder) + '</b></span>' + (S.hasKeys ? '' : '<span>Khóa payOS: <b>chưa nhập</b></span>') + (S.balance ? '<span>Số dư ví: <b>' + vnd(S.balance.amount) + '</b> (' + tm(S.balance.at) + ')</span>' : ''));
            $('pa-cfgb').hidden = !S.canCfg; $('pa-bal').hidden = !S.canCfg || !S.hasKeys; $('pa-stop').hidden = S.mode === 'off';
            $('pa-kst').textContent = S.hasKeys ? 'Khóa payOS đã lưu trên máy chủ. Để trống 3 ô dưới nếu không đổi khóa.' : 'Dán 3 khóa lấy ở payOS → Kênh chuyển tiền. Khóa chỉ lưu trên máy chủ, không ai xem lại được từ trang này.';
            paintAuto();
            var L = S.orders || [];
            put('pa-list', L.length ? (more ? L.slice(0, 40) : L.filter(function (o, i) { return i === 0 || /queued|sending|processing|unknown/.test(o.status); })).map(function (o) {
                var s = ST[o.status] || [o.status, 'm'], nm = o.toName && o.accName && o.toName.toUpperCase().replace(/\s+/g, ' ').trim() !== o.accName;
                return '<div class="pa-o" data-id="' + esc(o.id) + '"><div><b>' + esc(o.user) + '</b> · ' + o.n + ' giải' + (o.mode === 'test' ? ' · thử' : '') + (o.auto ? ' · tự chuyển' : '') + '<small>' + esc(o.bank) + ' ' + esc(o.stk) + ' · ' + esc(o.accName) + '</small><small>' + tm(o.at) + ' · ' + esc(o.by) + ' · ' + esc(o.ref) + '</small><small>Mã giải: ' + esc((o.codes || []).join(', ')) + ' · ' + (o.status === 'paid' ? 'mã tham chiếu: ' : 'mã lệnh: ') + esc(o.txn || o.id) + '</small></div><div class="r"><b>' + vnd(o.amount) + '</b><br><span class="pa-s ' + s[1] + '">' + esc(s[0]) + '</span></div>'
                    + (o.note || nm ? '<div class="x"><small>' + esc(o.note || '') + (nm ? ' Tên tài khoản ngân hàng trả về: ' + esc(o.toName) + ' (khác tên khai).' : '') + '</small></div>' : '')
                    + (o.status === 'unknown' && S.canCfg ? '<div class="x"><button type="button" class="btn btn-outline" data-as="paid">Tiền đã đi</button><button type="button" class="btn btn-outline" data-as="failed">Tiền chưa đi</button></div>' : '') + '</div>';
            }).join('') + (L.length > 1 ? '<button type="button" class="pa-more" data-more aria-expanded="' + more + '">' + (more ? 'Thu gọn' : 'Xem tất cả ' + L.length + ' lệnh') + '</button>' : '') : '<p class="text-muted text-sm" style="margin:14px 0 0">' + (S.mode === 'live' ? 'Chưa có lệnh nào.' : 'Chưa có lệnh nào. Bật <b>Chạy thử</b> rồi chọn vài giải để xem trước, chưa chuyển tiền thật.') + '</p>');
        }

        function paintAuto() {
            var A = S.auto; if (!A) { $('pa-auto').style.display = 'none'; return; }
            var b = $('pa-ab'), names = SRC.filter(function (x) { return A.srcs.indexOf(x[0]) >= 0; }).map(function (x) { return x[1]; }).join(', ');
            put('pa-ast', A.on ? '<b style="color:var(--color-success)">Đang bật' + (S.mode === 'test' ? ' (chạy thử)' : '') + '</b> từ ' + tm(A.since) + '. Trúng ' + esc(names) + ' sau ' + A.delay + ' phút hệ thống tự chuyển, tối đa ' + vnd(A.perUser) + ' mỗi người mỗi ngày.' : 'Đang tắt. Bật lên thì giải trúng từ lúc đó được hệ thống tự chuyển, không cần Admin bấm.' + (S.mode === 'off' ? ' Chọn <b>Chạy thử</b> hoặc <b>Chuyển thật</b> trước.' : ''));
            b.textContent = A.on ? 'Tắt tự chuyển' : 'Bật tự chuyển'; b.className = 'btn ' + (A.on ? 'btn-outline' : 'btn-primary'); b.hidden = A.on ? !S.canCfg : !S.canLive; b.disabled = !A.on && S.mode === 'off';
            if (A.on || S.mode === 'off') $('pa-af').hidden = true;
            var W = S.waiting || []; put('pa-aw', A.on && W.length ? '<p class="text-sm" style="margin:12px 0 0"><b>' + S.waitN + ' giải đang chờ</b></p>' + W.slice(0, 10).map(function (w) { return '<div class="pa-o"><div><b>' + esc(w.user) + '</b>' + (w.code ? ' · ' + esc(w.code) : '') + '<small>' + esc(w.why) + '</small></div><div class="r"><b>' + vnd(w.amount) + '</b></div></div>'; }).join('') + (S.waitN > 10 ? '<p class="text-muted text-sm m-0">Còn ' + (S.waitN - 10) + ' giải nữa.</p>' : '') : '');
        }
        $('pa-ab').onclick = function () {
            var A = S.auto, b = this; if (A.on) { b.disabled = true; call('payAuto', { on: false }).then(function (s) { take(s); toast('Đã tắt tự chuyển. Admin vẫn bấm chuyển được.', 'info'); }).catch(fail).then(function () { b.disabled = false; }); return; }
            $('pa-ad').value = A.delay; $('pa-au').value = A.perUser; $('pa-as').innerHTML = SRC.map(function (x) { return '<label><input type="checkbox" value="' + x[0] + '"' + (A.srcs.indexOf(x[0]) >= 0 ? ' checked' : '') + '>' + x[1] + '</label>'; }).join(''); $('pa-af').hidden = !$('pa-af').hidden;
        };
        $('pa-ac').onclick = function () { $('pa-af').hidden = true; };
        $('pa-af').onsubmit = function (e) {
            e.preventDefault(); var v = { on: true, delay: +$('pa-ad').value, perUser: +$('pa-au').value, srcs: [].slice.call(document.querySelectorAll('#pa-as input:checked')).map(function (x) { return x.value; }) };
            if (!v.srcs.length) { toast('Chọn ít nhất 1 nguồn giải.', 'warning'); return; }
            askPw('Bật tự chuyển khi trúng thưởng?', (S.mode === 'live' ? 'Tiền trong ví sẽ đi thật mà không cần ai bấm. ' : 'Đang ở Chạy thử nên chưa có tiền đi. ') + 'Sau ' + v.delay + ' phút, tối đa ' + vnd(v.perUser) + ' mỗi người và ' + vnd(S.perDay) + ' cả hệ thống mỗi ngày. Chỉ tính giải trúng từ lúc bật.', 'Bật tự chuyển', function (pw) { v.pw = pw; return call('payAuto', v).then(function (s) { $('pa-af').hidden = true; take(s); toast('Đã bật tự chuyển khi trúng thưởng.'); }); });
        };
        $('pa-seg').addEventListener('click', function (e) {
            var b = e.target.closest('button'); if (!b || b.disabled || !S || b.dataset.m === S.mode) return; var m = b.dataset.m;
            askPw(m === 'live' ? 'Bật chuyển tiền thật?' : m === 'test' ? 'Bật chạy thử?' : 'Tắt chuyển tự động?', m === 'live' ? 'Từ lúc này, bấm Chuyển tự động là tiền trong ví đi thật. Hạn mức: ' + vnd(S.perOrder) + ' mỗi lệnh, ' + vnd(S.perDay) + ' mỗi ngày.' : m === 'test' ? 'Làm đủ các bước như thật nhưng không gửi lệnh chuyển tiền.' : 'Các lệnh đang chờ gửi sẽ bị hủy.', m === 'live' ? 'Bật chuyển thật' : m === 'test' ? 'Bật chạy thử' : 'Tắt',
                function (pw) { return call('payMode', { mode: m, pw: pw }).then(function (s) { take(s); toast('Chế độ: <b>' + MODE[m] + '</b>', m === 'live' ? 'warning' : 'success'); }); });
        });
        $('pa-stop').onclick = function () { var b = this; b.disabled = true; call('payStop').then(function (s) { take(s); toast('Đã dừng. Lệnh đã gửi sang ngân hàng thì không thu hồi được.', 'warning'); }).catch(fail).then(function () { b.disabled = false; }); };
        $('pa-bal').onclick = function () { var b = this; b.disabled = true; call('payBalance').then(function (s) { take(s); toast('Kết nối payOS tốt. Số dư ví: <b>' + vnd(s.balance.amount) + '</b>'); }).catch(fail).then(function () { b.disabled = false; }); };
        $('pa-cfgb').onclick = function () { var f = $('pa-set'); f.hidden = !f.hidden; this.setAttribute('aria-expanded', !f.hidden); if (!f.hidden && S) { $('pa-po').value = S.perOrder; $('pa-pd').value = S.perDay; } };
        $('pa-set').onsubmit = function (e) {
            e.preventDefault(); var v = { perOrder: +$('pa-po').value, perDay: +$('pa-pd').value, clientId: $('pa-k1').value.trim(), apiKey: $('pa-k2').value.trim(), checksumKey: $('pa-k3').value.trim() };
            var k = [v.clientId, v.apiKey, v.checksumKey].filter(Boolean).length; if (k && k < 3) { toast('Nhập đủ cả 3 khóa payOS.', 'warning'); return; }
            askPw('Lưu cài đặt?', 'Mỗi lệnh tối đa ' + vnd(v.perOrder) + ', mỗi ngày tối đa ' + vnd(v.perDay) + (k ? '. Thay khóa payOS; nếu đang Chuyển thật sẽ về Tắt.' : '.'), 'Lưu cài đặt', function (pw) { v.pw = pw; return call('paySave', v).then(function (s) { ['pa-k1', 'pa-k2', 'pa-k3'].forEach(function (i) { $(i).value = ''; }); $('pa-set').hidden = true; $('pa-cfgb').setAttribute('aria-expanded', 'false'); take(s); toast('Đã lưu cài đặt chuyển tự động.'); }); });
        };
        $('pa-list').addEventListener('click', function (e) {
            if (e.target.closest('[data-more]')) { more = !more; paint(); return; }
            var b = e.target.closest('[data-as]'); if (!b) return; var id = b.closest('.pa-o').dataset.id, as = b.dataset.as, o = S.orders.filter(function (x) { return x.id === id; })[0]; if (!o) return;
            askPw(as === 'paid' ? 'Xác nhận tiền đã đi?' : 'Xác nhận tiền chưa đi?', 'Xem lịch sử giao dịch trong ví Bảo Kim hoặc payOS trước. Lệnh ' + esc(id) + ': ' + vnd(o.amount) + ' cho ' + esc(o.user) + '. ' + (as === 'paid' ? 'Giải sẽ được ghi là đã chuyển.' : 'Giải sẽ quay lại danh sách chờ trả. Chọn nhầm có thể trả 2 lần.'), as === 'paid' ? 'Tiền đã đi' : 'Tiền chưa đi', function (pw) { return call('payResolve', { id: id, as: as, pw: pw }).then(take); });
        });

        /* ---------- Xem trước -> chuyển ---------- */
        go.onclick = function () {
            var P = window.PayoutAdmin, us = P && P.picked ? P.picked() : []; if (!us.length) { toast('Chưa chọn giải nào. Tích ô ở đầu mỗi dòng.', 'warning'); return; }
            if (us.length > 200) { toast('Mỗi đợt tối đa 200 lệnh.', 'warning'); return; }
            go.disabled = true; call('payPreview', { units: us }).then(preview).catch(fail).then(function () { go.disabled = false; });
        };
        function preview(r) {
            var ok = r.units.filter(function (u) { return !u.err; }), no = r.units.filter(function (u) { return u.err; }), live = r.mode === 'live', low = !!r.low, can = r.n && !r.over && !low;
            plan = { units: ok.map(function (u) { return u.ids; }), n: r.n, total: r.total, mode: r.mode, nonce: 'n' + Date.now().toString(36) + Math.random().toString(36).slice(2, 12) };
            modal('<h3 class="m-0">' + (live ? 'Chuyển ' : 'Chạy thử ') + vnd(r.total) + ' cho ' + r.n + ' lệnh</h3><p class="text-muted text-sm" style="margin:6px 0 0">' + (live ? 'Tiền đi thật và không thu hồi được. Xem kỹ từng dòng.' : 'Không có tiền nào được chuyển.') + '</p><div class="pa-tbl">'
                + ok.map(function (u) { return '<div class="pa-o"><div><b>' + esc(u.user) + '</b> · ' + u.n + ' giải<small>' + esc(u.bank) + ' · ' + esc(u.accNo) + '<br>' + esc(u.accName) + '</small><small>' + esc(u.ref) + '</small></div><div class="r"><b>' + vnd(u.amount) + '</b></div></div>'; }).join('')
                + no.map(function (u) { return '<div class="pa-o"><div><b>' + esc(u.user) + '</b><small>Bỏ qua: ' + esc(u.err) + '</small></div><div class="r"><span class="pa-s b">Bỏ qua</span></div></div>'; }).join('') + '</div>'
                + '<div class="pa-sum">Hôm nay sau đợt này: <b>' + vnd(r.used + r.total) + '</b> / ' + vnd(r.perDay) + (r.balance != null ? '<br>Số dư ví: <b>' + vnd(r.balance) + '</b>' : '') + (r.fee != null ? '<br>Phí payOS ước tính cho lệnh đầu: <b>' + vnd(r.fee) + '</b>' : '') + '</div>'
                + (r.over ? '<div class="pa-warn">Vượt hạn mức hôm nay. Bỏ bớt lệnh hoặc nâng hạn mức.</div>' : low ? '<div class="pa-warn">' + (r.balance == null ? esc(r.warn || 'Chưa đọc được số dư ví') + '. Chưa chuyển được.' : 'Ví Bảo Kim không đủ tiền: còn ' + vnd(r.balance) + ', cần ' + vnd(r.total) + '. Nạp thêm ' + vnd(r.total - r.balance) + ' hoặc bỏ bớt giải.') + '</div>' : r.warn ? '<div class="pa-warn">' + esc(r.warn) + '</div>' : '')
                + '<div class="pa-foot"><button type="button" class="btn btn-outline" id="pa-no">Quay lại</button>' + (can ? '<button type="button" class="btn btn-primary" id="pa-yes">' + (live ? 'Chuyển ' + vnd(r.total) : 'Chạy thử') + '</button>' : '') + '</div>');
            $('pa-no').onclick = function () { UI.closeModal('modal-pay-auto'); };
            if (can) $('pa-yes').onclick = function () {
                if (sending) return; sending = true; var b = this; b.disabled = true; b.textContent = 'Đang gửi lệnh';
                call('paySend', plan).then(function (x) { UI.closeModal('modal-pay-auto'); if (window.PayoutAdmin) { PayoutAdmin.sel = {}; PayoutAdmin.render(); } toast((x.mode === 'live' ? 'Đã nhận ' : 'Đang chạy thử ') + x.n + ' lệnh · ' + vnd(x.total) + '. Xem kết quả ở thẻ Chuyển thưởng tự động.', 'info'); load(); })
                    .catch(function (e) { b.textContent = 'Chưa gửi được'; fail(e); }).then(function () { sending = false; });
            };
        }
        /* Làm mới: đang có lệnh chạy 2 giây / lần, bình thường 20 giây / lần, chỉ khi đang mở mục Trả thưởng */
        var last = 0; setInterval(function () {
            var v = $('view-payout'); if (document.hidden || !v || !v.offsetParent) return;
            var act = S && (S.orders || []).some(function (o) { return /queued|sending|processing|unknown/.test(o.status); }), n = Date.now(); if (n - last < (act ? 2000 : S ? 20000 : 3000)) return; last = n; load();
        }, 1000);
        return { busy: function (id) { return !!BUSY[id]; }, load: load, state: function () { return S; } };
    })();
