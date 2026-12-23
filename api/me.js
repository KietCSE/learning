// GET /api/me  — đang đăng nhập là ai. Chưa đăng nhập vẫn trả 200 với user = null.
import { handle, json } from "../lib/http.js";
import { readSession } from "../lib/session.js";

export const GET = handle(async (request) => {
  if (!process.env.DATABASE_URL && !process.env.POSTGRES_URL) return json({ user: null, available: false });
  const s = await readSession(request);
  return json(
    {
      user: s ? { username: s.user.username, displayName: s.user.displayName } : null,
      inviteRequired: Boolean(process.env.INVITE_CODE),
    },
    { cookies: s ? s.cookies : [] },
  );
});
