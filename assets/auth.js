/* Learning hub — nút tài khoản ở header + hộp thoại Đăng nhập / Đăng ký.
 * Chỉ hiện khi site chạy cùng backend (Vercel hoặc npm run dev). Preview tĩnh / file:// thì ẩn. */
(function () {
  var LH = window.LH, esc = LH.esc;
  var USER_ICON = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>';

  var btn = null, dlg = null, mode = "login";

  // Gắn nút vào mọi header: [nút tài khoản][nút sáng/tối].
  function mountButton() {
    if (btn) return;
    var theme = document.querySelector(".site-header [data-theme-toggle]");
    if (!theme) return;
    var wrap = document.createElement("div");
    wrap.className = "hdr-actions";
    theme.parentNode.insertBefore(wrap, theme);
    btn = document.createElement("button");
    btn.type = "button";
    btn.className = "acct-btn";
    btn.hidden = true;
    btn.addEventListener("click", openDialog);
    wrap.appendChild(btn);
    wrap.appendChild(theme);
  }

  function initial(name) { return esc((name || "?").trim().charAt(0).toUpperCase()); }

  function renderButton(s) {
    mountButton();
    if (!btn) return;
    btn.hidden = !s.online;
    if (s.user) {
      btn.innerHTML = '<span class="avatar">' + initial(s.user.displayName) + '</span><span class="acct-name">' + esc(s.user.displayName) + "</span>";
      btn.setAttribute("aria-label", "Tài khoản: " + s.user.displayName);
    } else {
      btn.innerHTML = USER_ICON + '<span class="acct-name">Đăng nhập</span>';
      btn.setAttribute("aria-label", "Đăng nhập");
    }
  }

  /* ---------- hộp thoại ---------- */
  function ensureDialog() {
    if (dlg) return dlg;
    dlg = document.createElement("dialog");
    dlg.className = "auth-dlg";
    dlg.addEventListener("click", function (e) {
      if (e.target === dlg) dlg.close(); // bấm ra ngoài để đóng
      var t = e.target.closest("[data-tab]");
      if (t) { mode = t.getAttribute("data-tab"); renderDialog(); }
      if (e.target.closest("[data-close]")) dlg.close();
      if (e.target.closest("[data-logout]")) logout();
    });
    dlg.addEventListener("submit", function (e) { e.preventDefault(); submit(e.target); });
    document.body.appendChild(dlg);
    return dlg;
  }

  function field(name, label, type, extra) {
    return '<label class="af"><span>' + label + "</span><input name=\"" + name + '" type="' + type + '"' + (extra || "") + "></label>";
  }

  function renderDialog() {
    var s = LH.sync.state;
    var close = '<button type="button" class="dlg-x" data-close aria-label="Đóng">×</button>';
    if (s.user) {
      var when = s.lastSync ? new Date(s.lastSync).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" }) : "chưa";
      dlg.innerHTML =
        '<div class="dlg-head"><div class="acct-card"><span class="avatar lg">' + initial(s.user.displayName) + "</span><div><b>" + esc(s.user.displayName) + "</b><span>@" + esc(s.user.username) + "</span></div></div>" + close + "</div>" +
        '<p class="dlg-note">Tiến độ học, điểm quiz và giờ học được lưu theo tài khoản, đồng bộ trên mọi thiết bị. Lần đồng bộ gần nhất: ' + when + ".</p>" +
        '<div class="dlg-actions"><button type="button" class="btn-ghost" data-logout>Đăng xuất</button></div>';
      return;
    }
    var reg = mode === "register";
    dlg.innerHTML =
      '<div class="dlg-head"><div class="dlg-tabs" role="tablist">' +
        '<button type="button" role="tab" data-tab="login" aria-selected="' + !reg + '">Đăng nhập</button>' +
        '<button type="button" role="tab" data-tab="register" aria-selected="' + reg + '">Đăng ký</button>' +
      "</div>" + close + "</div>" +
      '<form class="auth-form" novalidate>' +
        field("username", "Tên đăng nhập", "text", ' autocomplete="username" autocapitalize="none" spellcheck="false" required minlength="3" maxlength="32"') +
        (reg ? field("displayName", "Tên hiển thị", "text", ' autocomplete="nickname" maxlength="50" placeholder="Không bắt buộc"') : "") +
        field("password", "Mật khẩu", "password", ' autocomplete="' + (reg ? "new-password" : "current-password") + '" required minlength="8"') +
        (reg && s.inviteRequired ? field("inviteCode", "Mã mời", "text", ' autocomplete="off" required') : "") +
        (reg ? '<p class="af-hint">Tên đăng nhập 3–32 ký tự: chữ thường, số, _ hoặc dấu chấm. Mật khẩu ít nhất 8 ký tự. Chưa có chức năng quên mật khẩu, hãy ghi nhớ kỹ.</p>' : "") +
        '<p class="af-err" role="alert" hidden></p>' +
        '<button type="submit" class="btn-primary">' + (reg ? "Tạo tài khoản" : "Đăng nhập") + "</button>" +
      "</form>" +
      '<p class="dlg-note">Đăng nhập để lưu tiến độ học trên mọi thiết bị. Tiến độ đang có trên trình duyệt này sẽ được gộp vào tài khoản. Phiên đăng nhập giữ 30 ngày.</p>';
    var first = dlg.querySelector("input");
    if (first) setTimeout(function () { first.focus(); }, 0);
  }

  function openDialog() {
    ensureDialog();
    renderDialog();
    if (!dlg.open) dlg.showModal();
  }

  function showError(form, msg, fieldName) {
    var box = form.querySelector(".af-err");
    box.textContent = msg;
    box.hidden = false;
    var input = fieldName && form.querySelector('[name="' + fieldName + '"]');
    if (input) input.focus();
  }

  function submit(form) {
    var data = {};
    Array.prototype.forEach.call(form.querySelectorAll("input"), function (i) { data[i.name] = i.value; });
    var button = form.querySelector("[type=submit]");
    button.disabled = true;
    var url = mode === "register" ? "/api/auth/register" : "/api/auth/login";
    fetch(url, { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify(data) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, body: j }; }); })
      .then(function (res) {
        if (!res.ok) { button.disabled = false; showError(form, res.body.message || "Không thực hiện được, thử lại sau.", res.body.field); return; }
        LH.sync.setUser(res.body.user);
        // Đẩy tiến độ đang có trên máy lên tài khoản, nhận bản gộp, rồi vẽ lại trang.
        return LH.sync.syncNow().then(function () { location.reload(); });
      })
      .catch(function () { button.disabled = false; showError(form, "Không kết nối được máy chủ."); });
  }

  function logout() {
    // Đẩy nốt thay đổi chưa gửi, rồi mới đăng xuất. Đồng bộ hoặc đăng xuất lỗi (mất mạng, server lỗi)
    // thì GIỮ dữ liệu trên máy và báo lỗi, để không mất tiến độ chưa kịp lưu lên server.
    var button = dlg.querySelector("[data-logout]");
    button.disabled = true;
    var before = LH.sync.state.lastSync;
    LH.sync.syncNow().then(function () {
      if (LH.sync.state.lastSync === before) throw new Error("sync");
      return fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
    }).then(function (r) {
      if (!r.ok) throw new Error("logout");
      LH.sync.clearLocal();
      location.reload();
    }).catch(function () {
      button.disabled = false;
      var p = dlg.querySelector(".dlg-note");
      p.textContent = "Chưa lưu được tiến độ lên máy chủ (mất mạng hoặc máy chủ lỗi), nên chưa đăng xuất để tránh mất dữ liệu. Thử lại sau.";
      p.classList.add("is-err");
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    setTimeout(function () {
      LH.sync.onChange(function (s) {
        renderButton(s);
        if (dlg && dlg.open) renderDialog();
      });
    }, 0);
  });
})();
