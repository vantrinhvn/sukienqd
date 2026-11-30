    /* Đăng ký ID Game (trang user)
       - Mở từ: thẻ "Đăng Ký ID Game" trang chủ, menu bên, nút trong tab Giải Đấu
       - Trạng thái theo settings/registration_config do Admin chỉnh (Danh sách Đăng ký > Cấu hình Đóng/Mở): đang mở / hạn chót / đã đóng / hết hạn
       - Đã gửi đơn (collection "users", submitter = tài khoản) -> hiện đơn đã gửi thay cho biểu mẫu; Admin "Cho phép nộp lại" -> tự hiện lại biểu mẫu
       - Xác thực: gửi đơn -> hệ thống quét ID 1 lần duy nhất rồi báo kết quả:
           đúng quân đoàn + đúng tên -> approved · không ở quân đoàn -> not_in_guild = ĐƠN BỊ TRẢ LẠI (nút "Gửi lại đơn": xóa đơn cũ, gửi đơn mới, quét lại 1 lần)
           đúng quân đoàn nhưng sai tên / không tra được -> pending, chuyển Admin + Quản lý duyệt */
    (function () {
        'use strict';
        if (window.RegID) return;
        var R = window.RegID = { cfg: undefined, mine: undefined, user: '', unsub: null };
        var $ = function (id) { return document.getElementById(id); };
        function DB() { try { return typeof db !== 'undefined' ? db : firebase.firestore(); } catch (e) { return null; } }
        function me() { return (window.State && window.State.currentUser) || ''; }
        function lockInfo() {
            var c = R.cfg;
            if (c === undefined) return { s: 'load' };
            if (!c) return { s: 'open' };
            if (c.isEnabled === false) return { s: 'closed' };
            if (c.endDate && c.endTime) {
                var dl = new Date(c.endDate + 'T' + c.endTime).getTime();
                if (!isNaN(dl)) return { s: Date.now() >= dl ? 'expired' : 'open', dl: dl };
            }
            return { s: 'open' };
        }
        function left(ms) {
            var m = Math.max(1, Math.floor(ms / 60000)), d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), mi = m % 60;
            return d ? d + ' ngày ' + h + ' giờ' : h ? h + ' giờ ' + mi + ' phút' : mi + ' phút';
        }
        function fmtDL(dl) { var x = new Date(dl); return x.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) + ' ngày ' + x.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' }); }
        function inTour() { var l = (window.State && window.State.tournamentData) || []; for (var i = 0; i < l.length; i++) if (l[i].username === R.user) return true; return false; }

        function stOf(m) { return !m ? '' : m.status === 'approved' ? 'ok' : m.status === 'not_in_guild' ? 'no' : 'wait'; }
        var ST = { ok: ['fa-circle-check', 'ID đã được xác thực'], wait: ['fa-hourglass-half', 'Đang chờ Ban Quản Trị duyệt'], scan: ['fa-spinner fa-spin', 'Hệ thống đang quét ID…'], no: ['fa-user-xmark', 'Đơn bị trả lại: chưa ở Quân Đoàn'] };
        function scanning(m) { return m && !m.status && !m.autoCheck && Date.now() - (+m.timestamp || 0) < 90e3; }
        R.paint = function () {
            var L = lockInfo(), m = R.mine, done = !!m, locked = L.s === 'closed' || L.s === 'expired', sk = stOf(m);
            // thẻ trang chủ
            var tab = $('reg-tab');
            if (tab) {
                tab.setAttribute('data-state', done ? (sk === 'ok' ? 'done' : 'wait') : locked ? 'locked' : 'open');
                $('reg-tab-sub').textContent = done ? (sk === 'ok' ? 'Đã xác thực ✓' : sk === 'no' ? 'Đơn bị trả lại' : scanning(m) ? 'Đang quét ID…' : 'Chờ BQT duyệt') : L.s === 'load' ? 'Đang tải...' : L.s === 'closed' ? 'Đã đóng' : L.s === 'expired' ? 'Hết hạn' : L.dl ? 'Còn ' + left(L.dl - Date.now()) : 'Đang mở';
                $('reg-tab-go').textContent = done ? (sk === 'no' ? 'Vào quân đoàn rồi gửi lại ›' : 'Xem đơn đã gửi ›') : locked ? 'Đăng ký đang tạm đóng' : 'Chạm để khai báo ID ›';
                $('reg-tab-id').textContent = done ? 'ID ' + (m.gameId || '') : 'ID ••••••';
            }
            var bt = $('btn-reg-open-txt'); if (bt) bt.textContent = done ? 'ID Game Của Tôi' : 'Đăng Ký ID Game';
            // hộp đăng ký
            var st = $('reg-status'); if (!st) return;
            var edit = done && sk === 'no' && R.editing;   // đơn bị trả lại -> bấm "Gửi lại đơn": hiện lại biểu mẫu
            if (!(done && sk === 'no')) R.editing = false;
            $('reg-done').hidden = !done || edit; $('reg-form').hidden = done && !edit;
            $('reg-title').textContent = edit ? 'Gửi Lại Đơn ID Game' : done ? 'ID Game Của Bạn' : 'Đăng Ký ID Game';
            $('reg-sub').textContent = edit ? 'Vào Quân Đoàn xong thì gửi lại — hệ thống quét ID 1 lần và báo kết quả ngay.' : !done ? 'Gửi đơn xong, hệ thống quét ID 1 lần và báo kết quả ngay.' : stOf(m) === 'ok' ? 'Đã xác nhận bạn trong Quân Đoàn.'
                : stOf(m) === 'no' ? 'Hệ thống chưa thấy bạn trong Quân Đoàn Free Fire.' : scanning(m) ? 'Đã nhận đơn, hệ thống đang quét ID…' : 'Đơn đã chuyển Ban Quản Trị duyệt.';
            var rs = $('reg-resend'); if (rs) rs.hidden = !(done && sk === 'no') || locked;
            if (edit) { st.hidden = false; st.setAttribute('data-s', L.s); st.innerHTML = '<i class="fa-solid fa-rotate-right"></i> Đơn trước bị trả lại · <a href="#" onclick="window.RegID.editing=false;window.RegID.paint();return false">Xem lại đơn cũ</a>'; ['reg-name', 'reg-id'].forEach(function (id) { var e = $(id); if (e) e.disabled = locked; }); return; }
            if (done) {
                st.hidden = true;
                var k = stOf(m), kv = k === 'wait' && scanning(m) ? 'scan' : k, bd = $('reg-done-badge'), vf = $('reg-done-verify'), nt = $('reg-done-note');
                if (bd) { bd.setAttribute('data-s', k); bd.innerHTML = '<i class="fa-solid ' + ST[kv][0] + '"></i> ' + ST[kv][1]; }
                if (vf) { vf.className = k === 'ok' ? 'ok' : k === 'no' ? 'no' : 'wait'; vf.textContent = k === 'ok' ? 'Đã xác thực' + (m.approvedAt ? ' · ' + new Date(m.approvedAt).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '') : k === 'no' ? 'Bị trả lại' : kv === 'scan' ? 'Đang quét…' : 'Chờ BQT duyệt'; }
                var ac = m.autoCheck && m.autoCheck.ok ? m.autoCheck : null, esc = function (t) { return String(t || '').replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
                var seen = ac && !ac.inGuild ? (ac.guildId ? 'Hệ thống thấy nhân vật <b>' + esc(ac.nick || m.name) + '</b> đang ở quân đoàn <b>' + esc(ac.guildName || ac.guildId) + '</b>. ' : 'Hệ thống thấy nhân vật <b>' + esc(ac.nick || m.name) + '</b> chưa vào quân đoàn nào. ') : '';
                if (nt) nt.innerHTML = k === 'no' ? seen + 'Hãy <b>xin vào Quân Đoàn</b> trong Free Fire bằng đúng nhân vật này, rồi bấm <b>"Gửi lại đơn"</b> bên dưới. Hệ thống không tự quét lại.'
                    : kv === 'scan' ? 'Hệ thống đang tra ID của bạn trong Quân Đoàn Free Fire, kết quả sẽ báo ngay ở đây và trong mục <b>Thông báo 🔔</b>.'
                    : k === 'wait' && ac && ac.inGuild && ac.nameOk === false ? 'ID này đang ở đúng Quân Đoàn nhưng tên trong game là <b>' + esc(ac.nick) + '</b>, khác tên bạn khai. Đơn đã chuyển <b>Ban Quản Trị</b> kiểm tra rồi duyệt. Khai nhầm? Nhờ BQT <b>"Cho phép nộp lại"</b>.'
                    : k === 'wait' ? 'Đơn đã chuyển <b>Ban Quản Trị</b> kiểm tra bạn đã ở trong Quân Đoàn chưa rồi duyệt. Cần sửa thông tin? Nhờ BQT <b>"Cho phép nộp lại"</b>.'
                    : 'Cần sửa thông tin? Liên hệ Ban Quản Trị để được <b>"Cho phép nộp lại"</b>.';
                $('reg-done-name').textContent = m.name || '---';
                $('reg-done-id').textContent = m.gameId || '---';
                $('reg-done-time').textContent = m.timestamp ? new Date(m.timestamp).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' }) : '---';
                var t = inTour(), tt = $('reg-done-tour');
                tt.textContent = t ? 'Đã vào danh sách thi đấu' : 'Chờ BQT xếp vào giải'; tt.className = t ? 'ok' : '';
                return;
            }
            st.hidden = false; st.setAttribute('data-s', L.s);
            st.innerHTML = L.s === 'load' ? '<i class="fa-solid fa-spinner fa-spin"></i> Đang kiểm tra trạng thái...'
                : L.s === 'open' ? '<i class="fa-solid fa-door-open"></i> <b>Đang mở đăng ký</b>' + (L.dl ? ' · hạn chót ' + fmtDL(L.dl) + ' (còn ' + left(L.dl - Date.now()) + ')' : '')
                : L.s === 'closed' ? '<i class="fa-solid fa-lock"></i> Ban Quản Trị đã <b>đóng</b> đăng ký. Vui lòng quay lại sau.'
                : '<i class="fa-solid fa-hourglass-end"></i> Đã <b>hết hạn</b> đăng ký (' + fmtDL(L.dl) + ').';
            ['reg-name', 'reg-id'].forEach(function (id) { var e = $(id); if (e) e.disabled = locked; });
        };
        function watch() {
            var d = DB(), u = me(); if (!d) return;
            if (u === R.user && (R.unsub || !u)) return;
            if (R.unsub) { try { R.unsub(); } catch (e) {} R.unsub = null; }
            R.user = u; R.mine = undefined;
            if (!u) return R.paint();
            R.unsub = d.collection('users').where('submitter', '==', u).onSnapshot(function (s) {
                var was = R.mine; R.mine = s.empty ? null : s.docs[0].data(); R.mineId = s.empty ? '' : s.docs[0].id; R.paint();
                if (was && R.mine && was.status !== R.mine.status && window.Utils && Utils.toast) {   // vừa có kết quả quét / BQT vừa duyệt khi đang mở trang
                    if (R.mine.status === 'approved') Utils.toast('✅ ID game của bạn đã được xác thực!', 'success');
                    else if (R.mine.status === 'not_in_guild') Utils.toast('🚫 Đơn bị trả lại: chưa thấy bạn trong Quân Đoàn. Vào quân đoàn rồi bấm "Gửi lại đơn".', 'warning');
                    else if (R.mine.status === 'pending') Utils.toast('⏳ Đơn đã chuyển Ban Quản Trị duyệt.', 'info');
                }
                if (scanning(R.mine)) setTimeout(R.paint, 91e3);   // quá 90 giây chưa có kết quả -> thôi hiện "đang quét" 
            }, function () { R.mine = null; R.paint(); });
        }
        R.resend = function () {   // đơn bị trả lại: mở lại biểu mẫu (điền sẵn tên + ID cũ)
            if (!R.mine || R.mine.status !== 'not_in_guild') return;
            R.editing = true; R.paint();
            var n = $('reg-name'), i = $('reg-id'); if (n && !n.value) n.value = R.mine.name || ''; if (i && !i.value) i.value = R.mine.gameId || '';
            setTimeout(function () { if (n && !n.disabled) n.focus(); }, 200);
        };
        R.open = function () {
            watch(); R.paint();
            if (window.UI && window.UI.openModal) window.UI.openModal('modal-registration');
            if (!R.mine && lockInfo().s === 'open' && window.innerWidth > 640) setTimeout(function () { var e = $('reg-name'); if (e && !e.disabled) e.focus(); }, 350);
        };
        function start() {
            var d = DB(); if (!d) return R.paint();
            d.collection('settings').doc('registration_config').onSnapshot(function (doc) { R.cfg = doc.exists ? doc.data() : null; R.paint(); }, function () { R.cfg = null; R.paint(); });
            var t = setInterval(function () { if (me()) { watch(); clearInterval(t); } }, 1000);   // chờ đăng nhập xong
            setInterval(function () { watch(); if (!document.hidden) R.paint(); }, 30000);           // đổi tài khoản / đếm ngược hạn chót
            R.paint();
        }
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
    })();
    
