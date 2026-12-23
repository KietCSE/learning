// Toàn bộ câu SQL nằm ở đây (repository). Endpoint không viết SQL trực tiếp.
// Mọi hàm tiến độ đều nhận userId lấy từ session, không lấy từ dữ liệu client.
import { query, transaction } from "./db.js";
import { HttpError } from "./http.js";

/* ---------------- tài khoản ---------------- */

export async function findUserByUsername(username) {
  const { rows } = await query(
    `SELECT id, username, display_name, password_hash, failed_logins,
            GREATEST(0, CEIL(EXTRACT(EPOCH FROM (locked_until - now())) / 60))::int AS locked_minutes
       FROM users WHERE username = $1`,
    [username],
  );
  return rows[0] || null;
}

export async function createUser({ username, displayName, passwordHash }) {
  try {
    const { rows } = await query(
      "INSERT INTO users (username, display_name, password_hash) VALUES ($1, $2, $3) RETURNING id, username, display_name",
      [username, displayName, passwordHash],
    );
    return rows[0];
  } catch (e) {
    if (e.code === "23505") throw new HttpError(409, "username_taken", "Tên đăng nhập này đã có người dùng.", { field: "username" });
    throw e;
  }
}

// Sai mật khẩu: tăng bộ đếm; đủ 5 lần thì khóa 15 phút và đếm lại từ đầu.
export async function recordFailedLogin(userId) {
  await query(
    `UPDATE users SET
        failed_logins = CASE WHEN failed_logins + 1 >= 5 THEN 0 ELSE failed_logins + 1 END,
        locked_until  = CASE WHEN failed_logins + 1 >= 5 THEN now() + interval '15 minutes' ELSE locked_until END
      WHERE id = $1`,
    [userId],
  );
}

export async function resetFailedLogins(userId) {
  await query("UPDATE users SET failed_logins = 0, locked_until = NULL WHERE id = $1", [userId]);
}

/* ---------------- tiến độ ---------------- */

// Ghi một lô thay đổi. Quy tắc gộp nằm ngay trong SQL nên gửi lại bao nhiêu lần cũng ra cùng kết quả.
export async function applySync(userId, { device, lessons, quiz, study }) {
  await transaction(async (db) => {
    if (lessons.length) {
      // Bài học: chỉ ghi đè khi lần đổi gửi lên MỚI HƠN lần đổi đang lưu.
      await db.query(
        `INSERT INTO lesson_progress (user_id, topic_id, lesson_id, done, changed_at)
         SELECT $1, t, l, d, c FROM unnest($2::text[], $3::text[], $4::bool[], $5::timestamptz[]) AS x(t, l, d, c)
         ON CONFLICT (user_id, topic_id, lesson_id) DO UPDATE
            SET done = EXCLUDED.done, changed_at = EXCLUDED.changed_at
          WHERE lesson_progress.changed_at < EXCLUDED.changed_at`,
        [userId, lessons.map((x) => x.topic), lessons.map((x) => x.lesson), lessons.map((x) => x.done), lessons.map((x) => x.changedAt)],
      );
    }
    if (quiz.length) {
      // Quiz: best = lớn hơn; last/total lấy theo lần làm mới hơn.
      await db.query(
        `INSERT INTO quiz_scores (user_id, topic_id, quiz_id, best, last, total, updated_at)
         SELECT $1, t, q, b, l, n, a FROM unnest($2::text[], $3::text[], $4::int[], $5::int[], $6::int[], $7::timestamptz[]) AS x(t, q, b, l, n, a)
         ON CONFLICT (user_id, topic_id, quiz_id) DO UPDATE SET
            best       = GREATEST(quiz_scores.best, EXCLUDED.best),
            last       = CASE WHEN EXCLUDED.updated_at > quiz_scores.updated_at THEN EXCLUDED.last  ELSE quiz_scores.last  END,
            total      = CASE WHEN EXCLUDED.updated_at > quiz_scores.updated_at THEN EXCLUDED.total ELSE quiz_scores.total END,
            updated_at = GREATEST(quiz_scores.updated_at, EXCLUDED.updated_at)`,
        [userId, quiz.map((x) => x.topic), quiz.map((x) => x.quiz), quiz.map((x) => x.best), quiz.map((x) => x.last), quiz.map((x) => x.total), quiz.map((x) => x.at)],
      );
    }
    if (study.length) {
      // Giờ học: máy nào ghi ngăn của máy đó (số trên máy là chuẩn cho ngăn của nó).
      await db.query(
        `INSERT INTO study_time (user_id, day, device_id, seconds)
         SELECT $1, d, $2, s FROM unnest($3::date[], $4::int[]) AS x(d, s)
         ON CONFLICT (user_id, day, device_id) DO UPDATE SET seconds = EXCLUDED.seconds, updated_at = now()`,
        [userId, device, study.map((x) => x.day), study.map((x) => x.seconds)],
      );
    }
  });
}

// Đọc toàn bộ tiến độ của một user, gom thành object cho frontend dễ dùng.
export async function getState(userId, device = "") {
  const [lessons, quiz, study] = await Promise.all([
    query(
      "SELECT topic_id, lesson_id, done, (EXTRACT(EPOCH FROM changed_at) * 1000)::bigint AS changed_ms FROM lesson_progress WHERE user_id = $1",
      [userId],
    ),
    query(
      "SELECT topic_id, quiz_id, best, last, total, (EXTRACT(EPOCH FROM updated_at) * 1000)::bigint AS updated_ms FROM quiz_scores WHERE user_id = $1",
      [userId],
    ),
    query(
      `SELECT to_char(day, 'YYYY-MM-DD') AS day,
              SUM(seconds)::int AS total,
              COALESCE(SUM(seconds) FILTER (WHERE device_id = $2), 0)::int AS mine
         FROM study_time WHERE user_id = $1 GROUP BY day ORDER BY day`,
      [userId, device],
    ),
  ]);

  const out = { lessons: {}, quiz: {}, study: {} };
  for (const r of lessons.rows) {
    (out.lessons[r.topic_id] ||= {})[r.lesson_id] = { done: r.done, changedAt: Number(r.changed_ms) };
  }
  for (const r of quiz.rows) {
    (out.quiz[r.topic_id] ||= {})[r.quiz_id] = { best: r.best, last: r.last, total: r.total, at: Number(r.updated_ms) };
  }
  for (const r of study.rows) out.study[r.day] = { total: r.total, mine: r.mine };
  return out;
}
