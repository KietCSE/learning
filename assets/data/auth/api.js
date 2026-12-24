import http from "node:http";
import { createRemoteJWKSet, jwtVerify } from "jose";

const ISSUER = "http://localhost:8180/realms/sao-mai";
const boKhoa = createRemoteJWKSet(
  new URL(`${ISSUER}/protocol/openid-connect/certs`));
const DON = [
  { id: 1, cua: "lan", phong: "Kỹ thuật", trangThai: "chờ duyệt" },
  { id: 2, cua: "chi", phong: "Kinh doanh", trangThai: "chờ duyệt" },
  { id: 3, cua: "binh", phong: "Kỹ thuật", trangThai: "chờ duyệt" },
];

// Ai được xem đơn nào: chủ đơn, hoặc quản lý cùng phòng
function duocXem(t, don) {
  if (don.cua === t.preferred_username) return true;
  const laQuanLy = (t.realm_access?.roles ?? []).includes("quan-ly");
  return laQuanLy && don.phong === t.phong_ban;
}

// Ai được duyệt: quản lý, cùng phòng với đơn, và không phải chủ đơn
function duocDuyet(t, don) {
  const laQuanLy = (t.realm_access?.roles ?? []).includes("quan-ly");
  return laQuanLy && don.phong === t.phong_ban
    && don.cua !== t.preferred_username;
}

http.createServer(async (req, res) => {
  const tra = (ma, o) => res.writeHead(ma).end(JSON.stringify(o) + "\n");
  const token = (req.headers.authorization ?? "").replace("Bearer ", "");
  let t;
  try {
    ({ payload: t } = await jwtVerify(token, boKhoa,
      { issuer: ISSUER, audience: "api-nghi-phep" }));
  } catch (e) {
    console.log("✗ từ chối:", e.message);
    return tra(401, { loi: e.message });
  }
  console.log("✓ token của", t.preferred_username, "do", t.azp, "gửi");
  const coScope = (s) => t.scope.split(" ").includes(s);
  if (req.url === "/bao-cao") {
    if (!coScope("bao-cao:doc"))
      return tra(403, { loi: "token thiếu scope bao-cao:doc" });
    const cho = DON.filter((d) => d.trangThai === "chờ duyệt").length;
    return tra(200, { choDuyet: cho });
  }
  const [, , id, viec] = req.url.split("/");   // "/don/2/duyet"
  if (viec === "duyet" && req.method === "POST") {
    if (!coScope("nghi-phep:ghi"))
      return tra(403, { loi: "token thiếu scope nghi-phep:ghi" });
    const don = DON.find((d) => d.id === Number(id));
    const ten = t.preferred_username;
    if (!don || !duocDuyet(t, don))
      return tra(403, { loi: `${ten} không được duyệt đơn ${id}` });
    don.trangThai = `${ten} đã duyệt`;
    return tra(200, don);
  }
  if (!coScope("nghi-phep:doc"))
    return tra(403, { loi: "token thiếu scope nghi-phep:doc" });
  tra(200, DON.filter((d) => duocXem(t, d)));
}).listen(4400, () => console.log("API nghỉ phép chạy ở cổng 4400"));
