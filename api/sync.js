// POST /api/sync  { device, lessons: [...], quiz: [...], study: [...] }
// Ghi lô thay đổi của user đang đăng nhập, rồi trả lại toàn bộ tiến độ đã gộp (cùng dạng /api/state).
import { handle, json, readJson, checkOrigin } from "../lib/http.js";
import { requireUser } from "../lib/auth.js";
import { validateSync } from "../lib/validate.js";
import { applySync, getState } from "../lib/repo.js";

export const POST = handle(async (request) => {
  checkOrigin(request);
  const { user, cookies } = await requireUser(request);
  const batch = validateSync(await readJson(request));
  await applySync(user.id, batch);
  return json({ user: { username: user.username, displayName: user.displayName }, ...(await getState(user.id, batch.device)) }, { cookies });
});
