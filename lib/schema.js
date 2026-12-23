// Cấu trúc database. Chạy tự động ở request đầu tiên của mỗi lần function khởi động (lib/db.js).
// Mọi câu lệnh đều "IF NOT EXISTS" nên chạy lại bao nhiêu lần cũng không sao.
// Đổi cấu trúc về sau: thêm câu ALTER TABLE ... ADD COLUMN IF NOT EXISTS ở cuối, đừng sửa câu CREATE cũ.

export const SCHEMA = `
-- Khóa advisory: hai function khởi động cùng lúc không tạo bảng chồng lên nhau.
SELECT pg_advisory_xact_lock(724001);

-- Tài khoản. username lưu chữ thường, duy nhất. Mật khẩu chỉ lưu bản băm scrypt.
CREATE TABLE IF NOT EXISTS users (
  id             BIGSERIAL PRIMARY KEY,
  username       TEXT        NOT NULL UNIQUE,
  display_name   TEXT        NOT NULL,
  password_hash  TEXT        NOT NULL,
  failed_logins  INT         NOT NULL DEFAULT 0,
  locked_until   TIMESTAMPTZ,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Phiên đăng nhập. Cookie giữ token gốc, DB chỉ giữ SHA-256 của token.
CREATE TABLE IF NOT EXISTS sessions (
  token_hash  TEXT        PRIMARY KEY,
  user_id     BIGINT      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at  TIMESTAMPTZ NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions (user_id);

-- Bài đã học: mỗi bài một dòng, lần đổi trạng thái mới nhất (changed_at) thắng.
CREATE TABLE IF NOT EXISTS lesson_progress (
  user_id     BIGINT      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  topic_id    TEXT        NOT NULL,
  lesson_id   TEXT        NOT NULL,
  done        BOOLEAN     NOT NULL,
  changed_at  TIMESTAMPTZ NOT NULL,
  PRIMARY KEY (user_id, topic_id, lesson_id)
);

-- Điểm quiz: best = cao nhất từng đạt, last = lần làm gần nhất.
CREATE TABLE IF NOT EXISTS quiz_scores (
  user_id     BIGINT      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  topic_id    TEXT        NOT NULL,
  quiz_id     TEXT        NOT NULL,
  best        INT         NOT NULL,
  last        INT         NOT NULL,
  total       INT         NOT NULL,
  updated_at  TIMESTAMPTZ NOT NULL,
  PRIMARY KEY (user_id, topic_id, quiz_id)
);

-- Giờ học: mỗi máy (device_id) một ngăn riêng; tổng một ngày = cộng các máy.
CREATE TABLE IF NOT EXISTS study_time (
  user_id     BIGINT      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  day         DATE        NOT NULL,
  device_id   TEXT        NOT NULL,
  seconds     INT         NOT NULL CHECK (seconds BETWEEN 0 AND 86400),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, day, device_id)
);
`;
