// Phiên đăng nhập: token ngẫu nhiên trong cookie, sống 30 ngày, tự gia hạn khi còn dưới 15 ngày.
import { randomBytes, createHash } from "node:crypto";
import { query } from "./db.js";
import { isHttps } from "./http.js";

export const COOKIE = "lh_session";
const DAY = 24 * 60 * 60;
const MAX_AGE = 30 * DAY;      // giây
const RENEW_BELOW = 15 * DAY;  // còn ít hơn chừng này thì gia hạn lại 30 ngày

const sha256 = (s) => createHash("sha256").update(s).digest("hex");

function cookieString(request, token, maxAge) {
  // HttpOnly: JavaScript trên trang không đọc được cookie (chống đánh cắp qua XSS).
  // SameSite=Lax: trang khác không gửi request kèm cookie này được (chống CSRF).
  // Secure: chỉ gửi qua HTTPS (bỏ khi chạy http://localhost).
  let c = `${COOKIE}=${token}; Path=/; Max-Age=${maxAge}; HttpOnly; SameSite=Lax`;
  if (isHttps(request)) c += "; Secure";
  return c;
}

export function clearCookie(request) {
  return cookieString(request, "", 0);
}

function readToken(request) {
  const header = request.headers.get("cookie") || "";
  for (const part of header.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === COOKIE) return v.join("=") || null;
  }
  return null;
}

// Tạo phiên mới cho user, trả chuỗi Set-Cookie.
export async function createSession(request, userId) {
  const token = randomBytes(32).toString("base64url");
  await query(
    "INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, now() + make_interval(secs => $3))",
    [sha256(token), userId, MAX_AGE],
  );
  // Dọn phiên đã hết hạn của chính user này (giữ bảng gọn).
  await query("DELETE FROM sessions WHERE user_id = $1 AND expires_at < now()", [userId]);
  return cookieString(request, token, MAX_AGE);
}

// Đọc phiên từ cookie. Trả { user, cookies } hoặc null nếu chưa đăng nhập / hết hạn.
export async function readSession(request) {
  const token = readToken(request);
  if (!token) return null;
  const hash = sha256(token);
  const { rows } = await query(
    `SELECT u.id, u.username, u.display_name, EXTRACT(EPOCH FROM (s.expires_at - now()))::int AS left_secs
       FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = $1 AND s.expires_at > now()`,
    [hash],
  );
  if (!rows.length) return null;
  const row = rows[0];
  const cookies = [];
  if (row.left_secs < RENEW_BELOW) {
    await query("UPDATE sessions SET expires_at = now() + make_interval(secs => $2) WHERE token_hash = $1", [hash, MAX_AGE]);
    cookies.push(cookieString(request, token, MAX_AGE));
  }
  return { user: { id: row.id, username: row.username, displayName: row.display_name }, cookies };
}

export async function destroySession(request) {
  const token = readToken(request);
  if (token) await query("DELETE FROM sessions WHERE token_hash = $1", [sha256(token)]);
}
