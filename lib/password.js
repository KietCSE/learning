// Băm và kiểm mật khẩu bằng scrypt (có sẵn trong Node, không cần thư viện ngoài).
// Định dạng lưu: scrypt$N$r$p$salt$hash (salt, hash ở dạng base64).
import { scrypt, randomBytes, timingSafeEqual } from "node:crypto";

const N = 16384, R = 8, P = 1, KEYLEN = 64;

function derive(password, salt, n, r, p) {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, KEYLEN, { N: n, r, p, maxmem: 64 * 1024 * 1024 }, (err, key) => (err ? reject(err) : resolve(key)));
  });
}

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const key = await derive(password, salt, N, R, P);
  return ["scrypt", N, R, P, salt.toString("base64"), key.toString("base64")].join("$");
}

export async function verifyPassword(password, stored) {
  const parts = String(stored || "").split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") return false;
  const [, n, r, p, saltB64, hashB64] = parts;
  const expected = Buffer.from(hashB64, "base64");
  const key = await derive(password, Buffer.from(saltB64, "base64"), +n, +r, +p);
  // So sánh thời gian cố định: không lộ "đúng được bao nhiêu byte" qua thời gian phản hồi.
  return key.length === expected.length && timingSafeEqual(key, expected);
}

// Băm giả để dùng khi không tìm thấy tài khoản: thời gian phản hồi giống nhau,
// người ngoài không đoán được tên đăng nhập nào đang tồn tại.
let dummy = null;
export async function dummyVerify(password) {
  if (!dummy) dummy = await hashPassword("dummy-password-for-timing");
  await verifyPassword(password, dummy);
  return false;
}
