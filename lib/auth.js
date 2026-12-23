// Middleware: lấy user đang đăng nhập từ cookie. Chưa đăng nhập → 401.
// user.id ở đây là nguồn DUY NHẤT để biết dữ liệu thuộc về ai: không bao giờ tin user id trong body.
import { readSession } from "./session.js";
import { HttpError } from "./http.js";

export async function requireUser(request) {
  const s = await readSession(request);
  if (!s) throw new HttpError(401, "unauthorized", "Bạn chưa đăng nhập hoặc phiên đã hết hạn.");
  return s; // { user, cookies }
}
