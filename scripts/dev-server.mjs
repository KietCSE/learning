// Server chạy thử ở máy: phục vụ file tĩnh + chạy các endpoint trong api/ giống Vercel.
// Dùng: npm install && npm run dev  → http://localhost:3210
// Biến môi trường đọc từ .env.local (DATABASE_URL, INVITE_CODE…). File đó không được commit.
import http from "node:http";
import { readFile, stat } from "node:fs/promises";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PORT = Number(process.env.PORT) || 3210;

// Nạp .env.local (định dạng KEY=VALUE, bỏ dòng trống và dòng #).
const envFile = path.join(ROOT, ".env.local");
if (existsSync(envFile)) {
  for (const line of readFileSync(envFile, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !line.trim().startsWith("#")) process.env[m[1]] ??= m[2].replace(/^["']|["']$/g, "");
  }
}

const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg", ".csv": "text/csv; charset=utf-8", ".ico": "image/x-icon" };

async function serveApi(req, res, pathname) {
  const file = path.join(ROOT, pathname + ".js");
  if (!file.startsWith(path.join(ROOT, "api")) || !existsSync(file)) { res.writeHead(404).end("Not found"); return; }
  const mod = await import(pathToFileURL(file).href + "?t=" + (await stat(file)).mtimeMs); // sửa file là có hiệu lực
  const fn = mod[req.method];
  if (!fn) { res.writeHead(405, { allow: Object.keys(mod).join(", ") }).end("Method not allowed"); return; }

  const chunks = [];
  for await (const c of req) chunks.push(c);
  const request = new Request(`http://${req.headers.host}${req.url}`, {
    method: req.method,
    headers: req.headers,
    body: ["GET", "HEAD"].includes(req.method) ? undefined : Buffer.concat(chunks),
  });
  const response = await fn(request);
  const headers = {};
  response.headers.forEach((v, k) => { if (k !== "set-cookie") headers[k] = v; });
  const cookies = response.headers.getSetCookie();
  if (cookies.length) headers["set-cookie"] = cookies;
  res.writeHead(response.status, headers);
  res.end(Buffer.from(await response.arrayBuffer()));
}

async function serveStatic(res, pathname) {
  let file = path.join(ROOT, decodeURIComponent(pathname));
  if (!file.startsWith(ROOT)) { res.writeHead(403).end(); return; }
  try {
    if ((await stat(file)).isDirectory()) file = path.join(file, "index.html");
    const body = await readFile(file);
    res.writeHead(200, { "content-type": TYPES[path.extname(file)] || "application/octet-stream", "cache-control": "no-cache" });
    res.end(body);
  } catch {
    res.writeHead(404).end("Not found");
  }
}

http.createServer(async (req, res) => {
  const { pathname } = new URL(req.url, "http://x");
  try {
    if (pathname.startsWith("/api/")) await serveApi(req, res, pathname);
    else await serveStatic(res, pathname);
  } catch (e) {
    console.error(e);
    if (!res.headersSent) res.writeHead(500);
    res.end("Server error");
  }
  console.log(req.method, pathname, res.statusCode);
}).listen(PORT, "127.0.0.1", () => {
  console.log(`Learning hub: http://localhost:${PORT}  (DB: ${process.env.DATABASE_URL ? "có" : "CHƯA cấu hình"})`);
});
