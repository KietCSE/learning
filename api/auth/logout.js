// POST /api/auth/logout  — xóa phiên trong DB và xóa cookie.
import { handle, json, checkOrigin } from "../../lib/http.js";
import { destroySession, clearCookie } from "../../lib/session.js";

export const POST = handle(async (request) => {
  checkOrigin(request);
  await destroySession(request);
  return json({ ok: true }, { cookies: [clearCookie(request)] });
});
