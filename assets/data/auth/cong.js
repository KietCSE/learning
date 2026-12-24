import http from "node:http";
import crypto from "node:crypto";
import { createRemoteJWKSet, jwtVerify } from "jose";

const { ISSUER, CLIENT_ID, CLIENT_SECRET } = process.env;
const DAY = "http://localhost:3300";
const kc = await fetch(`${ISSUER}/.well-known/openid-configuration`)
  .then((r) => r.json());
const boKhoa = createRemoteJWKSet(new URL(kc.jwks_uri));

const PHIEN = new Map();   // id trong cookie → dữ liệu của phiên
const ngauNhien = () => crypto.randomBytes(32).toString("base64url");
const cookie = (id) => `phien=${id}; HttpOnly; SameSite=Lax; Path=/`;
const phienCua = (req) => {
  const id = /phien=([\w-]+)/.exec(req.headers.cookie ?? "")?.[1];
  return { id, p: PHIEN.get(id) };
};

// Access token còn hạn thì dùng tiếp, sắp hết thì đổi cái mới
const hanCua = (jwt) =>
  JSON.parse(Buffer.from(jwt.split(".")[1], "base64url")).exp * 1000;
async function tokenChoApi(p) {
  if (hanCua(p.accessToken) - Date.now() > 10_000) return p.accessToken;
  const t = await fetch(kc.token_endpoint, { method: "POST",
    body: new URLSearchParams({
      grant_type: "refresh_token", refresh_token: p.refreshToken,
      client_id: CLIENT_ID, client_secret: CLIENT_SECRET,
    }) }).then((r) => r.json());
  if (t.error) throw new Error(t.error_description);
  p.accessToken = t.access_token;
  p.refreshToken = t.refresh_token;
  console.log("↻ access token sắp hết hạn, đã đổi cái mới");
  return p.accessToken;
}

http.createServer(async (req, res) => {
  const url = new URL(req.url, DAY);
  const tra = (ma, html) => res.writeHead(ma, {
    "Content-Type": "text/html; charset=utf-8" }).end(html + "\n");
  const { id, p } = phienCua(req);
  try {
    if (url.pathname === "/") {
      if (!p?.nguoi) return tra(200, `<a href="/login">Đăng nhập</a>`);
      return tra(200, `Xin chào ${p.nguoi.name} (${p.nguoi.email})
        · <a href="/don">Đơn nghỉ phép</a>
        · <a href="/logout">Đăng xuất</a>`);
    }
    if (url.pathname === "/login") {
      const moi = ngauNhien(), state = ngauNhien(), nonce = ngauNhien();
      const verifier = ngauNhien();
      const challenge = crypto.createHash("sha256").update(verifier)
        .digest("base64url");
      PHIEN.set(moi, { state, nonce, verifier });   // nhớ để lát so lại
      const dich = new URL(kc.authorization_endpoint);
      dich.search = new URLSearchParams({
        client_id: CLIENT_ID, response_type: "code",
        scope: "openid profile email nghi-phep:doc nghi-phep:ghi",
        redirect_uri: `${DAY}/callback`, state, nonce,
        code_challenge: challenge, code_challenge_method: "S256",
      });
      console.log("→ đẩy sang Keycloak, state =", state.slice(0, 8));
      return res.writeHead(302, { Location: dich.href,
        "Set-Cookie": cookie(moi) }).end();
    }
    if (url.pathname === "/callback") {
      if (!p || url.searchParams.get("state") !== p.state)
        return tra(400, "state không khớp");
      const t = await fetch(kc.token_endpoint, { method: "POST",
        body: new URLSearchParams({
          grant_type: "authorization_code",
          code: url.searchParams.get("code"),
          redirect_uri: `${DAY}/callback`,
          client_id: CLIENT_ID, client_secret: CLIENT_SECRET,
          code_verifier: p.verifier,
        }) }).then((r) => r.json());
      if (t.error) throw new Error(t.error_description);
      const { payload } = await jwtVerify(t.id_token, boKhoa,
        { issuer: ISSUER, audience: CLIENT_ID });
      if (payload.nonce !== p.nonce) throw new Error("nonce không khớp");

      PHIEN.delete(id);            // bỏ phiên tạm, cấp id phiên mới
      const moi = ngauNhien();
      PHIEN.set(moi, { nguoi: payload, idToken: t.id_token,
        accessToken: t.access_token, refreshToken: t.refresh_token });
      console.log("← ID token hợp lệ:", payload.preferred_username);
      return res.writeHead(302, { Location: "/",
        "Set-Cookie": cookie(moi) }).end();
    }
    if (url.pathname === "/logout") {
      PHIEN.delete(id);                              // phiên của app
      const dich = new URL(kc.end_session_endpoint); // phiên ở Keycloak
      dich.search = new URLSearchParams({
        id_token_hint: p?.idToken ?? "",
        post_logout_redirect_uri: `${DAY}/`,
      });
      return res.writeHead(302, { Location: dich.href }).end();
    }
    if (url.pathname === "/backchannel-logout" && req.method === "POST") {
      let than = "";
      for await (const manh of req) than += manh;
      const { payload } = await jwtVerify(
        new URLSearchParams(than).get("logout_token"), boKhoa,
        { issuer: ISSUER, audience: CLIENT_ID });
      for (const [k, v] of PHIEN)
        if (v.nguoi?.sid === payload.sid) PHIEN.delete(k);
      console.log("✂ Keycloak báo hết phiên", payload.sid.slice(0, 8));
      return tra(200, "ok");
    }
    if (url.pathname === "/don") {
      if (!p?.nguoi) return tra(401, "Bạn chưa đăng nhập");
      const r = await fetch("http://localhost:4400/don", {
        headers: { Authorization: `Bearer ${await tokenChoApi(p)}` } });
      const kq = await r.json();
      if (!r.ok) return tra(502, `API từ chối (${r.status}): ${kq.loi}`);
      const nut = (d) => d.trangThai !== "chờ duyệt" ? "" :
        ` <form method="post" action="/duyet?id=${d.id}"
          style="display:inline"><button>Duyệt</button></form>`;
      return tra(200, kq.map((d) => `Đơn ${d.id} · ${d.cua} · ${d.phong}`
        + ` · ${d.trangThai}${nut(d)}`).join("<br>")
        || "Không có đơn nào");
    }
    if (url.pathname === "/duyet" && req.method === "POST") {
      if (!p?.nguoi) return tra(401, "Bạn chưa đăng nhập");
      const id = Number(url.searchParams.get("id"));
      const r = await fetch(`http://localhost:4400/don/${id}/duyet`, {
        method: "POST",
        headers: { Authorization: `Bearer ${await tokenChoApi(p)}` } });
      const kq = await r.json();
      return tra(r.status, r.ok ? `Đã duyệt đơn ${id}` : kq.loi);
    }
    tra(404, "không có trang này");
  } catch (e) {
    console.log("LỖI:", e.message);
    tra(400, "Đăng nhập thất bại");
  }
}).listen(3300, () => console.log("Cổng nội bộ chạy ở", DAY));
