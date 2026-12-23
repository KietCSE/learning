// Kiểm dữ liệu gửi lên. Không hợp lệ → HttpError 400 kèm thông báo tiếng Việt.
import { HttpError } from "./http.js";

const bad = (message, field) => new HttpError(400, "invalid", message, field ? { field } : {});

const USERNAME_RE = /^[a-z0-9_.]{3,32}$/;
const ID_RE = /^[A-Za-z0-9_-]{1,100}$/;     // id topic / bài / quiz
const DEVICE_RE = /^[A-Za-z0-9_-]{6,64}$/;
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

export function validateCredentials(body, { register = false } = {}) {
  if (!body || typeof body !== "object") throw bad("Thiếu dữ liệu.");
  const username = String(body.username ?? "").trim().toLowerCase();
  const password = String(body.password ?? "");
  if (!USERNAME_RE.test(username)) throw bad("Tên đăng nhập 3–32 ký tự: chữ thường, số, dấu _ hoặc dấu chấm.", "username");
  if (password.length < 8) throw bad("Mật khẩu cần ít nhất 8 ký tự.", "password");
  if (password.length > 200) throw bad("Mật khẩu quá dài.", "password");
  if (!register) return { username, password };

  const displayName = String(body.displayName ?? "").trim().replace(/\s+/g, " ") || username;
  if (displayName.length > 50) throw bad("Tên hiển thị tối đa 50 ký tự.", "displayName");
  const inviteCode = String(body.inviteCode ?? "").trim();
  return { username, password, displayName, inviteCode };
}

// Thời điểm từ client (mili-giây). Thời điểm ở tương lai bị kéo về hiện tại,
// để một máy lệch đồng hồ không "thắng" mãi các lần đổi về sau.
function toIso(ms) {
  const n = Number(ms);
  if (!Number.isFinite(n) || n < 0) throw bad("Thời điểm không hợp lệ.");
  return new Date(Math.min(n, Date.now())).toISOString();
}

function intIn(v, min, max, msg) {
  if (!Number.isInteger(v) || v < min || v > max) throw bad(msg);
  return v;
}

function isRealDay(s) {
  if (!DAY_RE.test(s)) return false;
  const d = new Date(s + "T00:00:00Z");
  return !isNaN(d) && d.toISOString().slice(0, 10) === s;
}

// Lô đồng bộ: { device, lessons: [...], quiz: [...], study: [...] }
export function validateSync(body) {
  if (!body || typeof body !== "object") throw bad("Thiếu dữ liệu.");
  const device = String(body.device ?? "");
  if (!DEVICE_RE.test(device)) throw bad("Mã thiết bị không hợp lệ.");
  const lessons = Array.isArray(body.lessons) ? body.lessons : [];
  const quiz = Array.isArray(body.quiz) ? body.quiz : [];
  const study = Array.isArray(body.study) ? body.study : [];
  if (lessons.length > 5000 || quiz.length > 1000 || study.length > 1000) throw bad("Lô đồng bộ quá lớn.");

  // Một khóa xuất hiện nhiều lần trong cùng lô thì giữ bản mới nhất
  // (Postgres không cho một câu INSERT ... ON CONFLICT cập nhật cùng một dòng hai lần).
  const L = new Map();
  for (const x of lessons) {
    if (!x || !ID_RE.test(x.topic) || !ID_RE.test(x.lesson) || typeof x.done !== "boolean") throw bad("Dữ liệu bài học không hợp lệ.");
    const item = { topic: x.topic, lesson: x.lesson, done: x.done, changedAt: toIso(x.changedAt) };
    const k = x.topic + "/" + x.lesson, old = L.get(k);
    if (!old || old.changedAt < item.changedAt) L.set(k, item);
  }

  const Q = new Map();
  for (const x of quiz) {
    if (!x || !ID_RE.test(x.topic) || !ID_RE.test(x.quiz)) throw bad("Dữ liệu quiz không hợp lệ.");
    const total = intIn(x.total, 1, 1000, "Số câu quiz không hợp lệ.");
    const best = intIn(x.best, 0, total, "Điểm quiz không hợp lệ.");
    const last = intIn(x.last, 0, total, "Điểm quiz không hợp lệ.");
    const item = { topic: x.topic, quiz: x.quiz, best, last, total, at: toIso(x.at) };
    const k = x.topic + "/" + x.quiz, old = Q.get(k);
    if (!old) Q.set(k, item);
    else Q.set(k, old.at < item.at ? { ...item, best: Math.max(old.best, best) } : { ...old, best: Math.max(old.best, best) });
  }

  const S = new Map();
  for (const x of study) {
    if (!x || !isRealDay(String(x.day))) throw bad("Ngày học không hợp lệ.");
    S.set(x.day, intIn(x.seconds, 0, 86400, "Số giây học không hợp lệ."));
  }

  return {
    device,
    lessons: [...L.values()],
    quiz: [...Q.values()],
    study: [...S.entries()].map(([day, seconds]) => ({ day, seconds })),
  };
}

export function validateDevice(value) {
  const device = String(value ?? "");
  return DEVICE_RE.test(device) ? device : "";
}
