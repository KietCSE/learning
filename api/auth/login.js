// POST /api/auth/login  { username, password }
import { handle, json, readJson, checkOrigin, HttpError } from "../../lib/http.js";
import { validateCredentials } from "../../lib/validate.js";
import { verifyPassword, dummyVerify } from "../../lib/password.js";
import { findUserByUsername, recordFailedLogin, resetFailedLogins } from "../../lib/repo.js";
import { createSession } from "../../lib/session.js";

const WRONG = () => new HttpError(401, "bad_credentials", "Sai tên đăng nhập hoặc mật khẩu.");

export const POST = handle(async (request) => {
  checkOrigin(request);
  const { username, password } = validateCredentials(await readJson(request, 10_000));

  const user = await findUserByUsername(username);
  if (!user) {
    await dummyVerify(password); // giữ thời gian phản hồi giống trường hợp có tài khoản
    throw WRONG();
  }
  if (user.locked_minutes > 0) {
    throw new HttpError(429, "locked", `Sai mật khẩu quá nhiều lần. Thử lại sau ${user.locked_minutes} phút.`);
  }
  if (!(await verifyPassword(password, user.password_hash))) {
    await recordFailedLogin(user.id);
    throw WRONG();
  }

  await resetFailedLogins(user.id);
  const cookie = await createSession(request, user.id);
  return json({ user: { username: user.username, displayName: user.display_name } }, { cookies: [cookie] });
});
