// GET /api/state?device=<mã máy>  — toàn bộ tiến độ của user đang đăng nhập.
import { handle, json } from "../lib/http.js";
import { requireUser } from "../lib/auth.js";
import { validateDevice } from "../lib/validate.js";
import { getState } from "../lib/repo.js";

export const GET = handle(async (request) => {
  const { user, cookies } = await requireUser(request);
  const device = validateDevice(new URL(request.url).searchParams.get("device"));
  return json({ user: { username: user.username, displayName: user.displayName }, ...(await getState(user.id, device)) }, { cookies });
});
