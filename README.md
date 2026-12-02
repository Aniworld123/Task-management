# 📋 Quản lý công việc — Kế hoạch · Gantt · Báo cáo

Ứng dụng web **quản lý công việc hằng ngày**, **phân công theo tháng**, **kế hoạch công việc + biểu đồ Gantt**, **báo cáo ngày / tháng / năm** (Excel nhiều sheet, CSV), **kho báo cáo theo thư mục con**, **lưu trữ dữ liệu** (backup/khôi phục, JSON) và **tài khoản đăng nhập** (admin / thành viên).

Giao diện **tone cam – trắng – xanh dương**, hiệu ứng 3D (thẻ nghiêng, biểu đồ cột 3D kéo-để-xoay, nền hạt parallax), tiếng Việt, chạy nhẹ với **FastAPI + SQLite** — không cần cài database, không build frontend, không dependency JS ngoài.

> **v2.1** — thêm **song ngữ Việt / Anh** (nút 🇻🇳 VI / 🇬🇧 EN, ghi nhớ lựa chọn; dịch cả giao diện lẫn file Excel/CSV xuất ra).
> **v2.0** — theme cam·trắng·xanh dương, module Kế hoạch + Gantt, báo cáo **năm**, kho báo cáo **thư mục con ngày/tháng/năm**, hệ thống **tài khoản**.

## ✨ Tính năng

| Nhóm | Chi tiết |
|---|---|
| **🌐 Song ngữ VI / EN** | Nút chuyển 🇻🇳 VI / 🇬🇧 EN ở góc trên (và màn đăng nhập), ghi nhớ trong trình duyệt. Dịch **toàn bộ giao diện** (menu, nút, bảng, modal, thông báo lỗi) **và file báo cáo Excel/CSV** (tên sheet, tiêu đề cột, nhãn trạng thái/ưu tiên, định dạng ngày). Dữ liệu người dùng nhập giữ nguyên |
| **🔐 Tài khoản** | Đăng ký / đăng nhập để truy cập (cookie phiên 7 ngày, mật khẩu băm PBKDF2 200k vòng). **Tài khoản đầu tiên = quản trị viên**. Admin tạo/xóa tài khoản, đổi quyền; mọi người tự đổi mật khẩu |
| **Công việc hằng ngày** | Xem theo ngày, thêm–sửa–xóa, đổi trạng thái ngay trong bảng, lọc nhân sự & trạng thái, thống kê + tỷ lệ hoàn thành, cảnh báo **quá hạn**, gắn việc vào **kế hoạch** |
| **Phân công tháng** | Lịch tháng, **kéo thả dời lịch**, bấm ô ngày giao việc nhanh, thanh khối lượng theo nhân sự |
| **📋 Kế hoạch** | Tạo kế hoạch (tên, mô tả, khoảng ngày, người phụ trách, màu), **tiến độ % tự tính** từ công việc thuộc kế hoạch; xóa kế hoạch → việc về "không thuộc kế hoạch" |
| **📊 Gantt** | Biểu đồ Gantt theo khoảng ngày tùy chọn: thanh kế hoạch (phần sáng = % hoàn thành) + ô công việc theo trạng thái, **đường cam đánh dấu hôm nay**, cuộn ngang, bấm thanh/ô để sửa |
| **Báo cáo ngày / tháng / năm** | Tổng quan, theo nhân sự, theo ưu tiên; tháng có biểu đồ 3D theo ngày, **năm có biểu đồ 3D theo 12 tháng** → xuất **Excel / CSV**, tự lưu vào kho |
| **🗃️ Kho báo cáo** | Thư mục con `data/reports/ngay/`, `thang/`, `nam/` — điều hướng folder như cây thư mục, mỗi file một **link tải trực tiếp**, copy link, lọc định dạng, lưu báo cáo 1 chạm |
| **💾 Lưu trữ dữ liệu** | Backup 1 chạm (sqlite backup API), tải/khôi phục/xóa backup (tự tạo bản an toàn trước khi khôi phục); **xuất/nhập toàn bộ JSON** (nhân sự + kế hoạch + công việc) |
| **Nhân sự** | Thêm/sửa/xóa (tên, vai trò, màu), thống kê tháng |
| **🎨 Giao diện** | Cam – trắng – xanh dương, thẻ nghiêng 3D theo chuột, biểu đồ cột 3D kéo-để-xoay, nền hạt parallax; responsive mobile (bảng cuộn ngang, Gantt cuộn) |
| **Dữ liệu mẫu** | Lần chạy đầu tự sinh ~180 việc cho 5 nhân sự, **4 kế hoạch mẫu** (gán việc theo chủ đề) và báo cáo ngày/tháng/năm vào kho |

## 🖼️ Giao diện

| Đăng nhập | Kế hoạch công việc |
|---|---|
| ![Đăng nhập](docs/screenshot-dang-nhap.png) | ![Kế hoạch](docs/screenshot-ke-hoach.png) |

| Biểu đồ Gantt | Báo cáo năm — biểu đồ 3D |
|---|---|
| ![Gantt](docs/screenshot-gantt.png) | ![Báo cáo năm](docs/screenshot-bao-cao-nam.png) |

| Kho báo cáo (thư mục con) | Lịch phân công tháng |
|---|---|
| ![Kho báo cáo](docs/screenshot-kho-bao-cao.png) | ![Lịch tháng](docs/screenshot-lich-thang.png) |

| Lưu trữ dữ liệu | Quản trị tài khoản |
|---|---|
| ![Lưu trữ](docs/screenshot-luu-tru.png) | ![Tài khoản](docs/screenshot-tai-khoan.png) |

**Giao diện tiếng Anh** (bấm 🇬🇧 EN):

| English login | English yearly report | English Gantt |
|---|---|---|
| ![EN login](docs/screenshot-en-login.png) | ![EN report](docs/screenshot-en-report.png) | ![EN Gantt](docs/screenshot-en-gantt.png) |

## 🚀 Chạy nhanh

Yêu cầu: **Python 3.10+**

```bash
python -m venv .venv && source .venv/bin/activate   # (Windows: .venv\Scripts\activate)
pip install -r requirements.txt
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
# mở http://localhost:8000  ·  API docs: http://localhost:8000/docs
```

**Lần đầu mở app:** bấm *Tạo tài khoản* — tài khoản đầu tiên tự động là **quản trị viên**, các tài khoản sau là thành viên (admin có thể nâng quyền trong mục *Tài khoản*).

### Tùy chọn dữ liệu

```bash
python -m app.seed --reset        # Xóa dữ liệu cũ, tạo lại dữ liệu mẫu + kế hoạch + báo cáo kho
QLCV_SEED=0 uvicorn app.main:app  # Không tự seed
QLCV_DB_PATH=/duong/dan/khac.db uvicorn app.main:app   # Đổi vị trí SQLite
```

Nâng cấp từ v1.x: **chỉ cần chạy bản mới** — DB cũ tự migrate (thêm bảng plans/users/sessions, cột `tasks.plan_id`), file kho cũ tự chuyển vào thư mục con, không mất dữ liệu.

## 🌐 Song ngữ Việt / Anh

- Nút **🇻🇳 VI / 🇬🇧 EN** ở thanh trên cùng và màn hình đăng nhập; lựa chọn được ghi nhớ trong `localStorage` (mỗi trình duyệt một lựa chọn).
- Mặc định **tiếng Việt**. Đổi sang EN: toàn bộ menu, tiêu đề, nút, bảng, biểu đồ, modal, thông báo (kể cả lỗi từ API) hiển thị tiếng Anh; ngày tháng theo định dạng Anh (*December 1, 2026*, lịch *Mon…Sun*, Gantt *Dec 2026*).
- **File xuất ra cũng theo ngôn ngữ đang chọn**: Excel tiếng Anh có sheet *Overview / By member / By day / By month / Task details*, cột *Task, Member, Priority, Status…*; CSV tương tự. API nhận tham số `lang=vi|en` (mặc định `vi`).
- Dữ liệu do người dùng nhập (tên công việc, nhân sự, kế hoạch) **không bị dịch** — chỉ nhãn giao diện và báo cáo được dịch.

## 🔐 Tài khoản & phân quyền

- Đăng ký mở cho người đầu tiên (thành admin); mật khẩu ≥ 6 ký tự, băm **PBKDF2-HMAC-SHA256 200.000 vòng** + salt riêng.
- Phiên đăng nhập: cookie `qlcv_session` (HttpOnly, SameSite=Lax) hạn **7 ngày**; mọi API (trừ đăng nhập/đăng ký) trả **401** khi chưa đăng nhập.
- **Admin**: tạo/xóa tài khoản, đổi quyền admin ↔ thành viên (không tự xóa/hạ quyền chính mình). **Thành viên**: dùng đầy đủ công việc/kế hoạch/báo cáo, không thấy mục Tài khoản.
- Link tải kho báo cáo cũng yêu cầu đăng nhập (mở trong trình duyệt đã đăng nhập là tải được).

## 💾 Lưu trữ dữ liệu

```
data/
├── tasks.db        # Dữ liệu chính (SQLite): members, plans, tasks, users, sessions
├── backups/        # qlcv-YYYYMMDD-HHMMSS-ffffff.db — bản sao lưu 1 chạm
└── reports/        # Kho báo cáo theo thư mục con:
    ├── ngay/       #   bao-cao-ngay-YYYY-MM-DD.xlsx/.csv
    ├── thang/      #   bao-cao-thang-YYYY-MM.xlsx/.csv
    └── nam/        #   bao-cao-nam-YYYY.xlsx/.csv
```

- **Backup** dùng `sqlite3.Connection.backup()` → nhất quán cả khi app đang chạy; khôi phục tự tạo bản an toàn trước.
- **Xuất JSON** (version 2) gom members + plans + tasks; **Nhập JSON** validate rồi thay thế cả 3 bảng, giữ đúng quan hệ.
- **Kho báo cáo**: mỗi lần xuất Excel/CSV, file vừa tải về vừa lưu vào đúng thư mục con; tên theo kỳ nên xuất lại cùng kỳ sẽ ghi đè bản mới nhất.
- Thư mục `data/` đã gitignore — chuyển máy chỉ cần copy folder này.

## 📁 Cấu trúc repo

```
quan-ly-cong-viec/
├── app/
│   ├── main.py            # FastAPI + middleware đăng nhập, router tasks/reports
│   ├── auth.py            # PBKDF2 + phiên đăng nhập (cookie)
│   ├── auth_api.py        # /api/auth/* + /api/users (admin)
│   ├── plans_api.py       # /api/plans — CRUD + tiến độ từ công việc
│   ├── database.py        # SQLite schema v2 + tự migrate DB v1
│   ├── models.py          # Pydantic schemas
│   ├── reports.py         # Báo cáo ngày/tháng/năm + Excel/CSV (song ngữ)
│   ├── i18n.py            # Nhãn Việt/Anh cho báo cáo & xuất file
│   ├── storage.py         # Backup/restore, kho thư mục con, JSON v2
│   ├── storage_api.py     # Router lưu trữ & kho
│   ├── seed.py            # Dữ liệu mẫu + 4 kế hoạch + báo cáo kho
│   └── static/            # Giao diện cam–trắng–xanh dương (HTML/CSS/JS thuần)
│       ├── i18n.js        # Từ điển VI/EN + chuyển ngôn ngữ (localStorage)
│       └── app.js · index.html · style.css
├── scripts/xuat_bao_cao_mau.py
├── tests/test_api.py      # 35 test: auth, plans, Gantt, báo cáo năm, kho, backup, JSON, migration, song ngữ
├── examples/              # Báo cáo mẫu commit sẵn
├── data/                  # tasks.db + backups/ + reports/{ngay,thang,nam}/ (gitignore)
├── requirements.txt · requirements-dev.txt · LICENSE (MIT)
└── README.md
```

## 🔌 API chính

| Method | Endpoint | Mô tả |
|---|---|---|
| POST | `/api/auth/register` · `/api/auth/login` | Tạo tài khoản (đầu tiên = admin) / đăng nhập |
| POST | `/api/auth/logout` · `/api/auth/password` | Đăng xuất / đổi mật khẩu |
| GET | `/api/auth/me` | Thông tin phiên hiện tại |
| GET/POST | `/api/users` · DELETE `/api/users/{id}` · PUT `/api/users/{id}/role` | Quản trị tài khoản (admin) |
| GET/POST | `/api/plans` · GET/PUT/DELETE `/api/plans/{id}` | Kế hoạch + tiến độ % |
| GET | `/api/tasks?date=&month=&year=&from=&to=&plan_id=&member_id=&status=&q=` | Lọc công việc (from/to dùng cho Gantt) |
| GET/POST/PUT/DELETE | `/api/tasks` · `/api/tasks/{id}` | CRUD công việc (có `plan_id`) |
| GET | `/api/reports/{daily,monthly,yearly}?date=&month=&year=&lang=` | Báo cáo JSON (`lang=vi\|en`, mặc định vi) |
| GET | `/api/reports/{daily,monthly,yearly}.{xlsx,csv}?…&lang=` | Xuất file theo ngôn ngữ (**tự lưu kho theo thư mục**) |
| GET/POST | `/api/reports/archive` | Kho: liệt kê (kèm `kind`, `folder`, `url`) / lưu báo cáo (`kind`: ngay/thang/nam) |
| GET/DELETE | `/api/reports/archive/{name}` | Link tải trực tiếp / xóa file |
| GET/POST | `/api/backups` · POST `/api/backups/{name}/restore` | Backup / khôi phục |
| GET/POST | `/api/data/export` · `/api/data/import` | JSON toàn bộ (v2: + plans) |

Quy ước: trạng thái `chua_lam`/`dang_lam`/`hoan_thanh`; ưu tiên `cao`/`trung_binh`/`thap`; **quá hạn** = trước hôm nay & chưa hoàn thành; tiến độ kế hoạch = % việc hoàn thành.

## 📊 Định dạng báo cáo

- **Excel ngày**: *Tổng quan* + *Chi tiết* (tô màu trạng thái, quá hạn đỏ, auto-filter).
- **Excel tháng**: *Tổng quan* · *Theo nhân sự* · *Theo ngày* (biểu đồ cột) · *Chi tiết công việc*.
- **Excel năm**: *Tổng quan* · *Theo nhân sự* · *Theo tháng* (**biểu đồ cột 12 tháng**) · *Chi tiết công việc*.
- **CSV**: UTF-8 BOM — Excel tiếng Việt không lỗi font.
- Trên web: báo cáo tháng/năm có **biểu đồ 3D** kéo-để-xoay; mục Kế hoạch có **Gantt** theo khoảng ngày.

## 🧪 Kiểm thử

```bash
pip install -r requirements-dev.txt
python -m pytest -q     # 35 test: auth & phân quyền, plans, báo cáo năm, kho thư mục con, backup/restore, JSON, migration, song ngữ VI/EN
```

## 🛣️ Hướng mở rộng

- Phân quyền chi tiết theo kế hoạch/phòng ban; giới hạn đăng ký (invite-only)
- Backup tự động theo lịch (cron gọi `POST /api/backups`)
- Lặp việc định kỳ, việc nhiều ngày trên Gantt, dependency giữa các việc
- PostgreSQL khi quy mô lớn (thay lớp `database.py`)

## 📄 Giấy phép

[MIT](LICENSE)
