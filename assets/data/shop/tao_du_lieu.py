"""Tạo dữ liệu MÔ PHỎNG cho Shop Mộc. Chạy lại bao nhiêu lần cũng ra cùng kết quả."""
import numpy as np
import pandas as pd

# ---------- 1. Doanh thu theo ngày ----------
rng = np.random.default_rng(7)
n = 540
ngay = pd.date_range("2025-01-01", periods=n)
quang_cao = rng.uniform(1, 12, n).round(1)              # triệu đồng
giam_gia = rng.choice([0, 5, 10, 15, 20], n)            # %
cuoi_tuan = (ngay.dayofweek >= 5).astype(int)
ngay_luong = (ngay.day <= 5).astype(int)
luot_xem = (600 + 180 * quang_cao + rng.normal(0, 60, n)).round()
luot_click = (0.05 * luot_xem + rng.normal(0, 4, n)).round()
doanh_thu = (20 + 3 * quang_cao + 0.4 * giam_gia + 6 * cuoi_tuan
             + 4 * ngay_luong + rng.normal(0, 5, n)).round(1)   # triệu đồng
df = pd.DataFrame(dict(ngay=ngay, quang_cao=quang_cao, giam_gia=giam_gia,
                       cuoi_tuan=cuoi_tuan, ngay_luong=ngay_luong,
                       luot_xem=luot_xem, luot_click=luot_click))
# 18 cột không liên quan gì tới doanh thu
for ten in ["nhiet_do", "do_am", "gio", "mua", "gia_xang", "gia_vang", "ty_gia",
            "so_bai_dang", "so_email", "so_tin_nhan", "luot_thich", "luot_chia_se",
            "nhan_vien_truc", "don_ton_kho", "toc_do_web", "so_lan_loi_web",
            "doi_thu_giam_gia", "luot_tim_kiem"]:
    df[ten] = rng.normal(50, 10, n).round(1)
df["doanh_thu"] = doanh_thu
df.to_csv("shop-ngay.csv", index=False)

# ---------- 2. Khách hàng và việc rời bỏ ----------
rng = np.random.default_rng(11)
n = 4000
tuoi = rng.normal(34, 10, n).clip(18, 70).round()
so_don = rng.poisson(rng.gamma(2, 3, n)) + 1
tong_chi = (so_don * rng.lognormal(5.6, 0.5, n)).round()           # nghìn đồng
lan_cuoi = rng.exponential(45, n).clip(0, 300).round()             # số ngày từ đơn gần nhất
ty_le_hoan = rng.beta(1.5, 9, n).round(2)
lien_he = rng.poisson(1.0, n)                                      # số lần liên hệ CSKH
dung_app = rng.binomial(1, 0.45, n)
giam_gia_tb = rng.uniform(0, 30, n).round(1)
diem = (-2.6
        + 2.4 * ((lan_cuoi > 45) & (dung_app == 0))                # lâu không mua VÀ không dùng app
        + 2.4 * ((ty_le_hoan > 0.15) & (lien_he >= 2))             # hay hoàn VÀ hay phàn nàn
        + 1.0 * (so_don <= 2)
        + 0.006 * lan_cuoi)
roi_bo = rng.binomial(1, 1 / (1 + np.exp(-diem)))
kh = pd.DataFrame(dict(tuoi=tuoi, so_don=so_don, tong_chi=tong_chi, lan_cuoi=lan_cuoi,
                       ty_le_hoan=ty_le_hoan, lien_he=lien_he, dung_app=dung_app,
                       giam_gia_tb=giam_gia_tb))
kh.loc[rng.random(n) < 0.12, "tuoi"] = np.nan                      # 12% khách không khai tuổi
kh["roi_bo"] = roi_bo
kh.to_csv("shop-khach.csv", index=False)

# ---------- 3. Đánh giá sản phẩm: thật hay spam ----------
rng = np.random.default_rng(5)
mon = ["áo", "giày", "túi", "nồi", "đèn", "bàn phím", "tai nghe", "ghế", "balo", "bình nước"]
that_a = ["{m} đẹp", "{m} dùng tốt", "{m} đúng mô tả", "{m} hơi nhỏ", "{m} chất lượng ổn", "{m} màu khác ảnh",
          "{m} bị lỗi", "{m} chắc chắn", "mua {m} lần hai", "{m} không như mong đợi", "{m} rất ưng"]
that_b = ["giao hàng nhanh", "giao hơi chậm", "đóng gói cẩn thận", "shop tư vấn nhiệt tình", "giá hợp lý",
          "sẽ ủng hộ tiếp", "nhắn zalo shop trả lời nhanh", "có link hướng dẫn dễ hiểu", "hộp bị móp",
          "đã đổi trả miễn phí", "mẹ mình rất thích", "không mua lại nữa"]
spam_a = ["kiếm tiền online tại nhà", "nhận quà miễn phí", "việc nhẹ lương cao", "vay tiền nhanh",
          "tuyển cộng tác viên", "trúng thưởng điện thoại", "giảm giá sốc hôm nay", "tăng follow giá rẻ"]
spam_b = ["liên hệ zalo", "bấm link ngay", "nhắn tin để nhận", "không cần vốn", "inbox mình nhé",
          "số lượng có hạn", "truy cập link bên dưới", "thu nhập mỗi ngày"]
nhap_nhang = ["liên hệ zalo", "bấm link ngay", "giảm giá sốc hôm nay", "nhận quà miễn phí",
              "số lượng có hạn", "inbox mình nhé", "truy cập link bên dưới", "không cần vốn"]
dong = []
for _ in range(2000):
    m = rng.choice(mon)
    if rng.random() < 0.3:
        cau = list(rng.choice(spam_a, rng.integers(1, 3), replace=False)) + list(rng.choice(spam_b, rng.integers(1, 3), replace=False))
        if rng.random() < 0.35:                                    # spam giả làm khách thật
            cau = [rng.choice(that_a).format(m=m), rng.choice(that_b), rng.choice(nhap_nhang)]
        nhan = 1
    else:
        cau = [rng.choice(that_a).format(m=m)] + list(rng.choice(that_b, rng.integers(1, 3), replace=False))
        if rng.random() < 0.12:                                    # khách thật dùng cụm từ giống spam
            cau.append(rng.choice(nhap_nhang))
        nhan = 0
    if rng.random() < 0.01:                                        # 1% bị gắn nhãn nhầm
        nhan = 1 - nhan
    dong.append((", ".join(cau), nhan))
pd.DataFrame(dong, columns=["noi_dung", "spam"]).to_csv("shop-danh-gia.csv", index=False)

# ---------- 4. Điểm giao hàng trên bản đồ (km, shop ở gốc 0,0) ----------
rng = np.random.default_rng(3)
t = rng.uniform(0, 1, 260)                                         # khu dân cư dọc bờ sông uốn cong
song = np.c_[-7 + 13 * t, 2.8 * np.sin(3.1 * t * 2) + 3] + rng.normal(0, 0.28, (260, 2))
chung_cu = rng.normal([1.5, -4], 0.45, (150, 2))
cho = rng.normal([-5, -3.5], 0.8, (120, 2))
le = rng.uniform([-9, -8], [9, 8], (45, 2))                        # đơn lẻ rải rác
gh = pd.DataFrame(np.vstack([song, chung_cu, cho, le]).round(2), columns=["x_km", "y_km"])
gh.sample(frac=1, random_state=0).to_csv("shop-giao-hang.csv", index=False)

# ---------- 5. Đơn hàng, có vài đơn gian lận ----------
rng = np.random.default_rng(21)
n = 3000
so_mon = rng.poisson(1.6, n) + 1
dem = rng.random(n) < 0.05                                         # 5% đơn đặt khuya
don = pd.DataFrame(dict(gia_tri=(so_mon * rng.lognormal(5.4, 0.55, n)).round(), so_mon=so_mon,
                        gio=np.where(dem, rng.uniform(0, 6, n), rng.uniform(7, 24, n)).round(1),
                        don_24h=1 + rng.poisson(0.35, n),
                        tuoi_tai_khoan=rng.exponential(250, n).round(), gian_lan=0))
# đơn gian lận: từng cột đều bình thường, cả bốn cột cùng lúc thì không
xau = pd.DataFrame(dict(gia_tri=rng.lognormal(7.5, 0.35, 45).round(), so_mon=rng.integers(1, 4, 45),
                        gio=rng.uniform(0, 5, 45).round(1), don_24h=2 + rng.binomial(2, 0.5, 45),
                        tuoi_tai_khoan=rng.exponential(12, 45).round(), gian_lan=1))
pd.concat([don, xau]).sample(frac=1, random_state=1).to_csv("shop-don-hang.csv", index=False)

# ---------- 6. Ai đã mua món gì ----------
rng = np.random.default_rng(9)
nhom = {"bếp": ["nồi", "chảo", "dao", "thớt"], "học": ["bàn phím", "chuột", "đèn bàn", "tai nghe"],
        "đi chơi": ["balo", "bình nước", "lều", "giày"]}
tat_ca = [m for ds in nhom.values() for m in ds]
pho_bien = np.array([5, 3, 2, 2, 4, 4, 2, 6, 5, 6, 1, 4.0])
dong = []
for k in range(600):
    thich = rng.choice(list(nhom))
    p = pho_bien * np.array([6.0 if m in nhom[thich] else 1.0 for m in tat_ca])
    for m in rng.choice(tat_ca, rng.integers(2, 6), replace=False, p=p / p.sum()):
        dong.append((f"K{k:03d}", m))
pd.DataFrame(dong, columns=["khach", "mon"]).to_csv("shop-mua.csv", index=False)
print("Đã tạo 6 file shop-*.csv")
