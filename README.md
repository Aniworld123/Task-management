# 🛸 Quản lý công việc — Hi-Tech 3D Console

Ứng dụng web **quản lý công việc hằng ngày**, **phân công công việc trong tháng**, **xuất báo cáo ngày / tháng** (Excel nhiều sheet, CSV) và **lưu trữ dữ liệu** (backup/khôi phục, xuất/nhập JSON, kho báo cáo có link tải).

Giao diện **hi-tech dark neon + hiệu ứng 3D**, tiếng Việt, chạy nhẹ với **FastAPI + SQLite** — không cần cài database, không cần build frontend, không dependency JS ngoài.

> **v1.1** — thêm Lưu trữ dữ liệu, Kho báo cáo (folder + link), giao diện hi-tech, hiệu ứng 3D.

## ✨ Tính năng

| Nhóm | Chi tiết |
|---|---|
| **Công việc hằng ngày** | Xem theo ngày, thêm–sửa–xóa, đổi trạng thái trong bảng (Chưa làm / Đang làm / Hoàn thành), lọc nhân sự & trạng thái, thống kê + tỷ lệ hoàn thành, cảnh báo **quá hạn** |
| **Phân công tháng** | Lịch tháng, **kéo thả dời lịch**, bấm ô ngày giao việc nhanh, đổi người phụ trách, thanh khối lượng theo nhân sự |
| **Báo cáo ngày / tháng** | Tổng quan, theo nhân sự, theo ngày (**biểu đồ cột 3D xoay được**), theo ưu tiên → xuất **Excel / CSV**; file xuất **tự động lưu vào Kho báo cáo** |
| **🗃️ Kho báo cáo** | Folder `data/reports/` — liệt kê mọi file báo cáo kèm **link tải trực tiếp** (`/api/reports/archive/<tên-file>`), copy link, lọc theo loại, tạo & lưu báo cáo 1 chạm, xóa file |
| **💾 Lưu trữ dữ liệu** | Dữ liệu bền vững trong SQLite; **backup 1 chạm** (sqlite backup API, an toàn khi đang chạy), tải bản backup, **khôi phục** (tự tạo bản an toàn trước), xóa backup; **xuất/nhập toàn bộ JSON** để cất giữ hoặc chuyển máy |
| **Nhân sự** | Thêm/sửa/xóa (tên, vai trò, màu), thống kê tháng; xóa người → việc về "Chưa phân công" |
| **🎛️ Giao diện hi-tech** | Dark neon cyan/tím, kính mờ (glassmorphism), viền phát sáng, HUD mono, nền **hạt 3D warp** parallax theo chuột |
| **🧊 Hiệu ứng 3D** | Thẻ **nghiêng 3D theo chuột** (tilt + glare), ô lịch **nổi 3D** khi hover, **biểu đồ cột 3D** kéo-để-xoay, nền sao 3D; tự tắt animation khi máy bật *reduced motion* |
| **Dữ liệu mẫu** | Lần chạy đầu tự sinh ~180 việc (tháng trước + tháng này) cho 5 nhân sự **và 5 file báo cáo vào kho** → mở app là có đủ link |

## 🖼️ Giao diện

| Lịch phân công tháng | Báo cáo tháng — biểu đồ 3D |
|---|---|
| ![Lịch tháng](docs/screenshot-lich-thang.png) | ![Biểu đồ 3D](docs/screenshot-bao-cao-3d.png) |

| Kho báo cáo (folder + link tải) | Lưu trữ dữ liệu (backup / JSON) |
|---|---|
| ![Kho báo cáo](docs/screenshot-kho-bao-cao.png) | ![Lưu trữ](docs/screenshot-luu-tru.png) |

## 🚀 Chạy nhanh

Yêu cầu: **Python 3.10+**

```bash
python -m venv .venv && source .venv/bin/activate   # (Windows: .venv\Scripts\activate)
pip install -r requirements.txt
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
# mở http://localhost:8000  ·  API docs: http://localhost:8000/docs
```

### Tùy chọn dữ liệu

```bash
python -m app.seed --reset        # Xóa dữ liệu cũ, tạo lại dữ liệu mẫu + báo cáo kho
QLCV_SEED=0 uvicorn app.main:app  # Không tự seed
QLCV_DB_PATH=/duong/dan/khac.db uvicorn app.main:app   # Đổi vị trí SQLite (backup + kho đi theo)
```

### Xuất báo cáo mẫu ra file

```bash
python scripts/xuat_bao_cao_mau.py
# → examples/ (bản demo commit trong repo)  +  data/reports/ (kho có link tải)
```

## 💾 Lưu trữ dữ liệu hoạt động thế nào

```
data/
├── tasks.db        # Dữ liệu chính (SQLite, bền vững, tự tạo)
├── backups/        # qlcv-YYYYMMDD-HHMMSS-ffffff.db — bản sao lưu 1 chạm
└── reports/        # Kho báo cáo: bao-cao-ngay-*.xlsx/.csv, bao-cao-thang-*.xlsx/.csv
```

- **Backup** dùng `sqlite3.Connection.backup()` → chụp nhất quán ngay cả khi app đang chạy; tên có microsecond nên không bao giờ trùng.
- **Khôi phục** tự tạo *bản sao lưu an toàn* của dữ liệu hiện tại trước khi ghi đè → luôn có đường lùi.
- **Xuất JSON** gom toàn bộ members + tasks (kèm id) → **Nhập JSON** thay thế nguyên vẹn, giữ đúng quan hệ nhân sự–công việc; validate trước khi ghi, lỗi thì dữ liệu cũ còn nguyên.
- **Kho báo cáo**: mỗi lần bấm xuất Excel/CSV, file được tải về **đồng thời lưu vào `data/reports/`**; mục *Kho báo cáo* liệt kê file + link tải/copy link. Tên file theo kỳ báo cáo nên xuất lại cùng kỳ sẽ ghi đè bản mới nhất.
- Toàn bộ thư mục `data/` đã gitignore — sao lưu ra ngoài chỉ cần copy folder này.

## 📁 Cấu trúc repo

```
quan-ly-cong-viec/
├── app/
│   ├── main.py            # FastAPI: công việc, nhân sự, báo cáo (+ tự lưu kho khi xuất)
│   ├── storage.py         # Backup/khôi phục, kho báo cáo, xuất/nhập JSON
│   ├── storage_api.py     # Router API lưu trữ & kho báo cáo
│   ├── database.py        # SQLite: schema, kết nối
│   ├── models.py          # Pydantic schemas
│   ├── reports.py         # Tổng hợp báo cáo + xuất Excel/CSV
│   ├── seed.py            # Dữ liệu mẫu + báo cáo kho ban đầu
│   └── static/            # Giao diện hi-tech 3D (HTML/CSS/JS thuần)
├── scripts/xuat_bao_cao_mau.py
├── tests/test_api.py      # 22 test: CRUD, báo cáo, file xuất, backup/restore, kho, JSON
├── examples/              # Báo cáo mẫu commit sẵn
├── data/                  # tasks.db + backups/ + reports/ (gitignore)
├── requirements.txt · requirements-dev.txt · LICENSE (MIT)
└── README.md
```

## 🔌 API chính

| Method | Endpoint | Mô tả |
|---|---|---|
| GET | `/api/meta` | Ngày hiện tại, danh mục trạng thái/ưu tiên |
| GET/POST | `/api/members` · PUT/DELETE `/api/members/{id}` | Nhân sự |
| GET | `/api/tasks?date=&month=&member_id=&status=&q=` | Lọc công việc |
| GET/POST/PUT/DELETE | `/api/tasks` · `/api/tasks/{id}` | CRUD công việc |
| GET | `/api/reports/daily?date=` · `/api/reports/monthly?month=` | Báo cáo JSON |
| GET | `/api/reports/{daily,monthly}.{xlsx,csv}` | Xuất file (**tự lưu vào kho**) |
| GET | `/api/storage` | Thống kê lưu trữ (dung lượng, số bản ghi, backup, kho) |
| GET/POST | `/api/backups` | Liệt kê / tạo backup |
| GET/DELETE | `/api/backups/{name}` | Tải / xóa backup |
| POST | `/api/backups/{name}/restore` | Khôi phục (kèm bản an toàn) |
| GET | `/api/data/export` | Xuất toàn bộ JSON |
| POST | `/api/data/import` | Nhập JSON (thay thế, có validate) |
| GET/POST | `/api/reports/archive` | Kho báo cáo: liệt kê (kèm `folder`, `url`) / tạo & lưu |
| GET/DELETE | `/api/reports/archive/{name}` | **Link tải trực tiếp** / xóa file |

Quy ước: trạng thái `chua_lam`/`dang_lam`/`hoan_thanh` (hoàn thành tự ghi `completed_at`); ưu tiên `cao`/`trung_binh`/`thap`; **quá hạn** = ngày trước hôm nay & chưa hoàn thành (tính tự động).

## 📊 Định dạng báo cáo

- **Excel ngày**: *Tổng quan* (chỉ số + theo nhân sự) · *Chi tiết* (tô màu trạng thái, quá hạn đỏ, auto-filter).
- **Excel tháng**: *Tổng quan* (+ theo ưu tiên) · *Theo nhân sự* · *Theo ngày* (**biểu đồ cột**) · *Chi tiết công việc* (filter + freeze header).
- **CSV**: UTF-8 BOM — Excel tiếng Việt không lỗi font.
- Trên web: báo cáo tháng có **biểu đồ 3D** (tổng việc vs hoàn thành) — kéo chuột để xoay.

## 🧪 Kiểm thử

```bash
pip install -r requirements-dev.txt
python -m pytest -q     # 22 test: CRUD, validate, báo cáo, Excel/CSV, backup/restore, kho, JSON round-trip
```

## 🛣️ Hướng mở rộng

- Đăng nhập / phân quyền (hiện chạy nội bộ một nhóm; link kho báo cáo là công khai trong mạng nội bộ)
- Backup tự động theo lịch (cron gọi `POST /api/backups`)
- Lặp việc định kỳ, deadline theo giờ, gửi báo cáo qua email/Zalo/Slack
- PostgreSQL khi quy mô lớn (thay lớp `database.py`)

## 📄 Giấy phép

[MIT](LICENSE)
