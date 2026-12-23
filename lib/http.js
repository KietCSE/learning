// Helper HTTP dùng chung cho mọi endpoint trong api/.
// Endpoint viết theo chuẩn Web (Request → Response), Vercel Functions chạy trực tiếp.

export class HttpError extends Error {
  constructor(status, code, message, extra = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}

// Trả JSON. `cookies` là danh sách chuỗi Set-Cookie (có thể nhiều cái).
export function json(data, { status = 200, cookies = [] } = {}) {
  const headers = new Headers({
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
  });
  for (const c of cookies) headers.append("set-cookie", c);
  return new Response(JSON.stringify(data), { status, headers });
}

// Đọc body JSON, giới hạn kích thước để tránh bị gửi dữ liệu khổng lồ.
export async function readJson(request, maxBytes = 200_000) {
  const type = request.headers.get("content-type") || "";
  if (!type.includes("application/json")) throw new HttpError(415, "bad_content_type", "Cần gửi JSON.");
  const text = await request.text();
  if (text.length > maxBytes) throw new HttpError(413, "too_large", "Dữ liệu gửi lên quá lớn.");
  try {
    return JSON.parse(text);
  } catch {
    throw new HttpError(400, "bad_json", "JSON không hợp lệ.");
  }
}

// Chặn request ghi dữ liệu đến từ trang web khác (bổ sung cho cookie SameSite=Lax).
export function checkOrigin(request) {
  const origin = request.headers.get("origin");
  if (!origin) return; // fetch cùng trang, curl… không gửi Origin
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host");
  let originHost;
  try { originHost = new URL(origin).host; } catch { originHost = ""; }
  if (originHost !== host) throw new HttpError(403, "bad_origin", "Request đến từ trang khác.");
}

export function isHttps(request) {
  const proto = request.headers.get("x-forwarded-proto");
  if (proto) return proto.split(",")[0].trim() === "https";
  return new URL(request.url).protocol === "https:";
}

// Bọc handler: bắt lỗi, trả JSON lỗi thống nhất { error, message }.
export function handle(fn) {
  return async (request) => {
    try {
      return await fn(request);
    } catch (e) {
      if (e instanceof HttpError) {
        return json({ error: e.code, message: e.message, ...e.extra }, { status: e.status });
      }
      console.error(e);
      return json({ error: "server_error", message: "Lỗi máy chủ, thử lại sau." }, { status: 500 });
    }
  };
}
