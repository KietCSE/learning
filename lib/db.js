// Kết nối Postgres (Neon trên Vercel, hoặc Postgres local khi chạy npm run dev).
// Dùng thư viện `pg`: cùng một code chạy được với cả hai.
import pg from "pg";
import { HttpError } from "./http.js";
import { SCHEMA } from "./schema.js";

let pool = null;
let ready = null;

function getPool() {
  // Vercel + Neon tự thêm DATABASE_URL khi bấm Connect. POSTGRES_URL để dự phòng.
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!url) throw new HttpError(503, "db_not_configured", "Máy chủ chưa cấu hình database.");
  if (!pool) {
    // SSL lấy theo chuỗi kết nối: Neon có sẵn sslmode=require, Postgres local thì không.
    pool = new pg.Pool({ connectionString: url, max: 3, idleTimeoutMillis: 10_000 });
    pool.on("error", (e) => console.error("pg pool error", e));
  }
  return pool;
}

// Lần đầu: tạo bảng nếu chưa có. Các lần sau dùng lại kết quả.
async function ensureSchema() {
  if (!ready) {
    ready = getPool().query(SCHEMA).catch((e) => { ready = null; throw e; });
  }
  return ready;
}

// Chạy một câu SQL có tham số ($1, $2…). Không bao giờ ghép chuỗi người dùng vào SQL.
export async function query(text, params = []) {
  await ensureSchema();
  return getPool().query(text, params);
}

// Chạy nhiều câu trong một transaction: hoặc tất cả thành công, hoặc không câu nào.
export async function transaction(fn) {
  await ensureSchema();
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (e) {
    await client.query("ROLLBACK").catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}
