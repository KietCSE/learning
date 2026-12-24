const KC = "http://localhost:8180/realms/sao-mai/protocol/openid-connect";
let kho = { token: null, hetHan: 0 };

// Xin token bằng danh nghĩa của chính job, nhớ lại tới khi gần hết hạn
async function layToken() {
  if (Date.now() < kho.hetHan - 10_000) return kho.token;
  const t = await fetch(`${KC}/token`, { method: "POST",
    body: new URLSearchParams({
      grant_type: "client_credentials",
      client_id: "job-bao-cao", client_secret: process.env.JOB_SECRET,
    }) }).then((r) => r.json());
  if (t.error) throw new Error(t.error_description);
  console.log("xin token mới, sống", t.expires_in, "giây");
  kho = { token: t.access_token,
    hetHan: Date.now() + t.expires_in * 1000 };
  return kho.token;
}

async function baoCao() {
  const r = await fetch("http://localhost:4400/bao-cao", {
    headers: { Authorization: `Bearer ${await layToken()}` } });
  console.log(r.status, (await r.text()).trim());
}

await baoCao().then(baoCao).catch((e) => console.log("LỖI:", e.message));
