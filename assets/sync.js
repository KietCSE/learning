/* Learning hub — đồng bộ tiến độ với server (/api/sync) khi đã đăng nhập.
 *
 * localStorage vẫn là bản tại chỗ (chạy được offline, file://, preview tĩnh).
 * Khi đăng nhập: gửi toàn bộ tiến độ trên máy lên, nhận bản đã gộp về rồi gộp tiếp vào máy.
 *
 * Key localStorage:
 *   lh-done:<topic>      danh sách id bài đã học (topic.js, portal đọc)
 *   lh-done-log:<topic>  { idBài: [1|0, mili-giây lúc đổi] }  → lần đổi mới nhất thắng
 *   lh-quiz:<topic>      { idQuiz: { best, last, total, t } }
 *   lh-progress:<topic>  số bài đã học (portal đọc)
 *   lh-study-sec         { ngày: giây } học trên MÁY NÀY
 *   lh-study-remote      { ngày: giây } học trên các máy khác (server trả về)
 *   lh-user              { username, displayName } người đăng nhập gần nhất trên trình duyệt này
 *   lh-device            mã máy ngẫu nhiên
 */
(function () {
  var LH = window.LH;
  var ENABLED = /^https?:$/.test(location.protocol);
  var PROGRESS_PREFIXES = ["lh-done:", "lh-done-log:", "lh-progress:", "lh-quiz:"];
  // lh-device cũng xóa: sau khi đăng xuất, máy nhận mã mới nên giờ học của khách được CỘNG thêm
  // vào ngăn mới, không ghi đè ngăn giờ học cũ của tài khoản trên server.
  var PROGRESS_KEYS = ["lh-study-sec", "lh-study-remote", "lh-user", "lh-device"];

  function read(k, d) { try { var v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }
  function write(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function keysWith(prefix) {
    var out = [];
    try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k && k.indexOf(prefix) === 0) out.push(k); } } catch (e) {}
    return out;
  }
  function topicsWith(prefix) { return keysWith(prefix).map(function (k) { return k.slice(prefix.length); }); }

  function device() {
    var d = null;
    try { d = localStorage.getItem("lh-device"); } catch (e) {}
    if (!d || !/^[A-Za-z0-9_-]{6,64}$/.test(d)) {
      d = "d" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
      try { localStorage.setItem("lh-device", d); } catch (e) {}
    }
    return d;
  }

  /* ---------- trạng thái bài học ---------- */
  // Bài đã học từ trước khi có log (dữ liệu cũ) được coi là "đổi ở thời điểm 0": máy khác đổi sau thì máy khác thắng.
  function doneLog(topic) {
    var log = read("lh-done-log:" + topic, {}) || {};
    var arr = read("lh-done:" + topic, []) || [];
    var added = false;
    arr.forEach(function (id) { if (!log[id]) { log[id] = [1, 0]; added = true; } });
    if (added) write("lh-done-log:" + topic, log);
    return log;
  }
  function saveDoneLog(topic, log) {
    write("lh-done-log:" + topic, log);
    var arr = Object.keys(log).filter(function (id) { return log[id][0] === 1; });
    write("lh-done:" + topic, arr);
    try { localStorage.setItem("lh-progress:" + topic, String(arr.length)); } catch (e) {}
  }
  // topic.js gọi mỗi khi bấm "Đánh dấu đã học" / "Bỏ đánh dấu".
  function lessonChanged(topic, lessonId, done) {
    var log = doneLog(topic);
    log[lessonId] = [done ? 1 : 0, Date.now()];
    write("lh-done-log:" + topic, log);
    touch();
  }

  /* ---------- gom dữ liệu gửi lên ---------- */
  function collect() {
    var lessons = [], quiz = [], study = [];
    var topics = {};
    topicsWith("lh-done:").concat(topicsWith("lh-done-log:")).forEach(function (t) { topics[t] = 1; });
    Object.keys(topics).forEach(function (t) {
      var log = doneLog(t);
      Object.keys(log).forEach(function (id) { lessons.push({ topic: t, lesson: id, done: log[id][0] === 1, changedAt: log[id][1] || 0 }); });
    });
    topicsWith("lh-quiz:").forEach(function (t) {
      var q = read("lh-quiz:" + t, {}) || {};
      Object.keys(q).forEach(function (id) {
        var r = q[id] || {};
        if (r.total >= 1) quiz.push({ topic: t, quiz: id, best: Math.min(r.best || 0, r.total), last: Math.min(r.last || 0, r.total), total: r.total, at: r.t || 0 });
      });
    });
    var own = read("lh-study-sec", {}) || {};
    Object.keys(own).forEach(function (day) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(day)) study.push({ day: day, seconds: Math.max(0, Math.min(86400, Math.round(own[day] || 0))) });
    });
    return { device: device(), lessons: lessons, quiz: quiz, study: study };
  }

  /* ---------- gộp bản server trả về vào máy ---------- */
  function apply(s) {
    Object.keys(s.lessons || {}).forEach(function (t) {
      var log = doneLog(t), srv = s.lessons[t];
      Object.keys(srv).forEach(function (id) {
        var mine = log[id], r = srv[id];
        if (!mine || mine[1] < r.changedAt) log[id] = [r.done ? 1 : 0, r.changedAt];
      });
      saveDoneLog(t, log);
    });
    Object.keys(s.quiz || {}).forEach(function (t) {
      var q = read("lh-quiz:" + t, {}) || {}, srv = s.quiz[t];
      Object.keys(srv).forEach(function (id) {
        var mine = q[id], r = srv[id];
        if (!mine) { q[id] = { best: r.best, last: r.last, total: r.total, t: r.at }; return; }
        mine.best = Math.max(mine.best || 0, r.best);
        if ((mine.t || 0) < r.at) { mine.last = r.last; mine.total = r.total; mine.t = r.at; }
      });
      write("lh-quiz:" + t, q);
    });
    // Giờ học: ngăn của máy này lấy số lớn hơn (khôi phục khi localStorage bị xóa),
    // phần của các máy khác = tổng − ngăn máy này.
    var own = read("lh-study-sec", {}) || {}, remote = {};
    Object.keys(s.study || {}).forEach(function (day) {
      var r = s.study[day];
      if ((r.mine || 0) > (own[day] || 0)) own[day] = r.mine;
      var others = (r.total || 0) - (r.mine || 0);
      if (others > 0) remote[day] = others;
    });
    write("lh-study-sec", own);
    write("lh-study-remote", remote);
  }

  // Ảnh chụp những gì đang hiển thị, để biết sau khi gộp có gì khác không.
  function digest() {
    var o = { d: {}, q: {}, s: LH.study.all() };
    topicsWith("lh-done:").forEach(function (t) { o.d[t] = (read("lh-done:" + t, []) || []).slice().sort(); });
    topicsWith("lh-quiz:").forEach(function (t) {
      var q = read("lh-quiz:" + t, {}) || {};
      o.q[t] = Object.keys(q).sort().map(function (id) { return id + ":" + q[id].best + "/" + q[id].total; });
    });
    Object.keys(o.s).forEach(function (k) { o.s[k] = Math.floor(o.s[k] / 60); });
    return JSON.stringify(o);
  }

  /* ---------- gọi API ---------- */
  var state = { user: read("lh-user", null), online: false, lastSync: 0, inflight: null };
  var listeners = [];
  function emit() { listeners.forEach(function (fn) { try { fn(state); } catch (e) {} }); }

  function syncNow(opts) {
    opts = opts || {};
    if (!ENABLED || !state.online) return Promise.resolve(false);
    if (state.inflight) return state.inflight.then(function () { return syncNow(opts); });
    var before = digest();
    state.inflight = fetch("/api/sync", {
      method: "POST",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(collect()),
      keepalive: !!opts.keepalive,
    }).then(function (r) {
      if (r.status === 401) { state.online = true; state.user = null; emit(); return false; }
      if (!r.ok) return false;
      return r.json().then(function (s) {
        apply(s);
        state.lastSync = Date.now();
        emit();
        var changed = digest() !== before;
        if (changed && opts.reloadIfChanged) reloadOnce();
        return changed;
      });
    }).catch(function () { return false; }).then(function (x) { state.inflight = null; return x; });
    return state.inflight;
  }

  // Dữ liệu từ máy khác về làm trang khác đi → tải lại một lần (chốt 15 giây chống lặp).
  function reloadOnce() {
    var last = 0;
    try { last = +sessionStorage.getItem("lh-sync-reload") || 0; } catch (e) {}
    if (Date.now() - last < 15000) return;
    try { sessionStorage.setItem("lh-sync-reload", String(Date.now())); } catch (e) {}
    location.reload();
  }

  // Hẹn giờ đẩy dữ liệu: thao tác quan trọng sau 1,5 giây; giờ học thì gom 2 phút một lần.
  var timer = null, due = 0;
  function touch(delay) {
    if (!state.user) return;
    delay = delay == null ? 1500 : delay;
    var at = Date.now() + delay;
    if (timer && due <= at) return;
    clearTimeout(timer);
    due = at;
    timer = setTimeout(function () { timer = null; syncNow(); }, delay);
  }
  function flush() {
    if (!timer) return;
    clearTimeout(timer); timer = null;
    syncNow({ keepalive: true });
  }
  window.addEventListener("pagehide", flush);
  document.addEventListener("visibilitychange", function () { if (document.visibilityState === "hidden") flush(); });

  // Đăng xuất / đổi người dùng: xóa tiến độ trên máy để người sau không thấy (và không gộp nhầm) dữ liệu người trước.
  function clearLocal() {
    var ks = PROGRESS_KEYS.slice();
    PROGRESS_PREFIXES.forEach(function (p) { ks = ks.concat(keysWith(p)); });
    ks.forEach(function (k) { try { localStorage.removeItem(k); } catch (e) {} });
  }

  function setUser(user) {
    var prev = read("lh-user", null);
    if (user && prev && prev.username !== user.username) clearLocal();
    state.user = user;
    if (user) write("lh-user", user);
    emit();
  }

  /* ---------- khởi động: hỏi server đang đăng nhập là ai ---------- */
  function start() {
    if (!ENABLED) { emit(); return; }
    fetch("/api/me", { credentials: "same-origin" })
      .then(function (r) {
        var json = (r.headers.get("content-type") || "").indexOf("application/json") !== -1;
        return r.ok && json ? r.json() : null;
      })
      .catch(function () { return null; })
      .then(function (me) {
        if (!me || me.available === false) { state.online = false; emit(); return; } // không có backend / chưa có DB → chạy như site tĩnh
        state.online = true;
        state.inviteRequired = !!me.inviteRequired;
        if (me.user) { setUser(me.user); syncNow({ reloadIfChanged: true }); }
        else { state.user = null; emit(); }
      });
  }
  document.addEventListener("DOMContentLoaded", function () { setTimeout(start, 0); });

  LH.sync = {
    state: state,
    cachedUser: function () { return read("lh-user", null); },
    onChange: function (fn) { listeners.push(fn); fn(state); },
    lessonChanged: lessonChanged,
    touch: touch,
    syncNow: syncNow,
    setUser: setUser,
    clearLocal: clearLocal,
  };
})();
