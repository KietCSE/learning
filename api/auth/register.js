// POST /api/auth/register  { username, password, displayName?, inviteCode? }
// Tạo tài khoản rồi đăng nhập luôn (đặt cookie phiên 30 ngày).
import { handle, json, readJson, checkOrigin, HttpError } from "../../lib/http.js";
import { validateCredentials } from "../../lib/validate.js";
import { hashPassword } from "../../lib/password.js";
import { createUser } from "../../lib/repo.js";
import { createSession } from "../../lib/session.js";
import { timingSafeEqual } from "node:crypto";

// Nếu đặt biến môi trường INVITE_CODE thì phải nhập đúng mã mới đăng ký được.
function inviteOk(given) {
  const need = process.env.INVITE_CODE || "";
  if (!need) return true;
  const a = Buffer.from(given), b = Buffer.from(need);
  return a.length === b.length && timingSafeEqual(a, b);
}

export const POST = handle(async (request) => {
  checkOrigin(request);
  const input = validateCredentials(await readJson(request, 10_000), { register: true });
  if (!inviteOk(input.inviteCode)) throw new HttpError(403, "bad_invite", "Mã mời không đúng.", { field: "inviteCode" });

  const user = await createUser({
    username: input.username,
    displayName: input.displayName,
    passwordHash: await hashPassword(input.password),
  });
  const cookie = await createSession(request, user.id);
  return json(
    { user: { username: user.username, displayName: user.display_name } },
    { status: 201, cookies: [cookie] },
  );
});
