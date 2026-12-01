# 🗂️ Quản lý công việc — Hằng ngày & Phân công theo tháng

Ứng dụng web **quản lý công việc hằng ngày**, **phân công công việc trong tháng** cho nhóm/nhân sự, và **xuất báo cáo ngày / báo cáo tháng** (Excel nhiều sheet, CSV) tổng hợp trực tiếp từ dữ liệu công việc.

Giao diện tiếng Việt, chạy nhẹ với **FastAPI + SQLite** — không cần cài đặt database, không cần build frontend.

## ✨ Tính năng

| Nhóm | Chi tiết |
|---|---|
| **Công việc hằng ngày** | Xem việc theo ngày (‹ › / chọn ngày / về hôm nay), thêm–sửa–xóa, đổi trạng thái ngay trong bảng (Chưa làm / Đang làm / Hoàn thành), lọc theo nhân sự & trạng thái, thẻ thống kê + tỷ lệ hoàn thành, cảnh báo **quá hạn** |
| **Phân công tháng** | Lịch tháng trực quan, **kéo thả công việc sang ngày khác** để dời lịch, bấm ô ngày để giao việc nhanh, đổi người phụ trách, lọc theo nhân sự, thanh **khối lượng việc theo nhân sự** giúp cân đối phân công |
| **Báo cáo ngày** | Tổng quan (tổng việc, hoàn thành, đang làm, chưa làm, quá hạn, tỷ lệ), kết quả theo nhân sự, chi tiết công việc → xuất **Excel / CSV** |
| **Báo cáo tháng** | Tổng quan tháng, biểu đồ tổng việc vs hoàn thành theo ngày, kết quả theo nhân sự, theo độ ưu tiên, chi tiết toàn bộ công việc → xuất **Excel 4 sheet (có biểu đồ) / CSV** |
| **Nhân sự** | Thêm/sửa/xóa thành viên (tên, vai trò, màu hiển thị), thống kê việc trong tháng; xóa nhân sự thì việc chuyển về "Chưa phân công" |
| **Dữ liệu mẫu** | Tự sinh ~150 công việc của tháng trước + tháng hiện tại cho 5 nhân sự khi chạy lần đầu → mở app là có báo cáo ngay |

## 🚀 Chạy nhanh

Yêu cầu: **Python 3.10+**

```bash
# 1. Cài thư viện
python -m venv .venv && source .venv/bin/activate   # (Windows: .venv\Scripts\activate)
pip install -r requirements.txt

# 2. Chạy server
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload

# 3. Mở trình duyệt
# http://localhost:8000
```

Lần chạy đầu tiên, ứng dụng tự tạo `data/tasks.db` và nạp **dữ liệu mẫu** (tháng trước + tháng hiện tại).

### Tùy chọn dữ liệu

```bash
python -m app.seed --reset        # Xóa dữ liệu cũ, tạo lại dữ liệu mẫu
QLCV_SEED=0 uvicorn app.main:app  # Không tự seed (bắt đầu với dữ liệu trống)
QLCV_DB_PATH=/duong/dan/khac.db uvicorn app.main:app   # Đổi vị trí file SQLite
```

### Xuất báo cáo mẫu ra file (không cần mở trình duyệt)

```bash
python scripts/xuat_bao_cao_mau.py
# → examples/bao-cao-ngay-YYYY-MM-DD.xlsx / .csv
# → examples/bao-cao-thang-YYYY-MM.xlsx / .csv
```

## 📁 Cấu trúc repo

```
quan-ly-cong-viec/
├── app/
│   ├── main.py            # FastAPI: API công việc, nhân sự, báo cáo
│   ├── database.py        # SQLite: schema, kết nối
│   ├── models.py          # Pydantic schemas (validate dữ liệu vào)
│   ├── reports.py         # Tổng hợp báo cáo + xuất Excel/CSV
│   ├── seed.py            # Dữ liệu mẫu (python -m app.seed --reset)
│   └── static/            # Giao diện web (HTML/CSS/JS thuần)
│       ├── index.html
│       ├── style.css
│       └── app.js
├── scripts/
│   └── xuat_bao_cao_mau.py
├── tests/
│   └── test_api.py        # Kiểm thử API + báo cáo + file xuất
├── examples/              # Báo cáo mẫu sinh từ dữ liệu demo
├── data/                  # tasks.db (tự tạo, đã gitignore)
├── requirements.txt
├── requirements-dev.txt
├── LICENSE (MIT)
└── README.md
```

## 🔌 API chính

| Method | Endpoint | Mô tả |
|---|---|---|
| GET | `/api/meta` | Ngày hiện tại, danh mục trạng thái/ưu tiên |
| GET/POST | `/api/members` | Danh sách / thêm nhân sự |
| PUT/DELETE | `/api/members/{id}` | Sửa / xóa nhân sự |
| GET | `/api/tasks?date=&month=&member_id=&status=&q=` | Lọc công việc (ngày `YYYY-MM-DD`, tháng `YYYY-MM`) |
| GET/POST | `/api/tasks/{id}` · `/api/tasks` | Chi tiết / thêm công việc |
| PUT/DELETE | `/api/tasks/{id}` | Cập nhật từng phần / xóa |
| GET | `/api/reports/daily?date=YYYY-MM-DD` | Báo cáo ngày (JSON) |
| GET | `/api/reports/monthly?month=YYYY-MM` | Báo cáo tháng (JSON) |
| GET | `/api/reports/daily.xlsx` · `daily.csv` | Xuất báo cáo ngày |
| GET | `/api/reports/monthly.xlsx` · `monthly.csv` | Xuất báo cáo tháng |

Tài liệu API tương tác (Swagger UI): **http://localhost:8000/docs**

### Quy ước dữ liệu

- **Trạng thái**: `chua_lam` (Chưa làm) · `dang_lam` (Đang làm) · `hoan_thanh` (Hoàn thành). Chuyển sang hoàn thành tự ghi `completed_at`.
- **Ưu tiên**: `cao` / `trung_binh` / `thap`.
- **Quá hạn**: công việc có `work_date` trước hôm nay và chưa hoàn thành (tính tự động, không lưu cứng).

## 📊 Định dạng báo cáo

**Excel ngày** (`bao-cao-ngay-YYYY-MM-DD.xlsx`):
- Sheet **Tổng quan**: chỉ số tổng hợp + bảng theo nhân sự
- Sheet **Chi tiết**: toàn bộ công việc trong ngày (trạng thái tô màu, quá hạn tô đỏ, có bộ lọc)

**Excel tháng** (`bao-cao-thang-YYYY-MM.xlsx`):
- **Tổng quan**: chỉ số tháng + theo độ ưu tiên
- **Theo nhân sự**: tổng việc / hoàn thành / đang làm / chưa làm / quá hạn / tỷ lệ
- **Theo ngày**: bảng 28–31 ngày + **biểu đồ cột** tổng việc vs hoàn thành
- **Chi tiết công việc**: toàn bộ việc trong tháng, có bộ lọc & cố định tiêu đề

**CSV**: UTF-8 có BOM (mở Excel tiếng Việt không lỗi font), đủ cột ID, công việc, mô tả, nhân sự, ngày, ưu tiên, trạng thái, quá hạn, ghi chú, thời điểm hoàn thành.

## 🧪 Kiểm thử

```bash
pip install -r requirements-dev.txt
python -m pytest -q
```

Bộ test dùng database tạm (không đụng dữ liệu thật), phủ: CRUD công việc/nhân sự, validate ngày, luồng trạng thái & `completed_at`, cờ quá hạn, tổng hợp báo cáo ngày/tháng, cấu trúc file Excel/CSV xuất ra.

## 🛣️ Hướng mở rộng

- Thêm đăng nhập / phân quyền (hiện tại chạy nội bộ, một nhóm)
- Lặp lại công việc định kỳ, deadline theo giờ
- Gửi báo cáo tự động qua email/Zalo/Slack theo lịch
- Chuyển sang PostgreSQL khi quy mô lớn (chỉ cần thay lớp `database.py`)

## 📄 Giấy phép

[MIT](LICENSE) — dùng tự do cho cá nhân & thương mại.
