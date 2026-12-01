"""Tạo dữ liệu mẫu: nhân sự + công việc trải đều tháng trước và tháng hiện tại.

Chạy lại từ đầu:  python -m app.seed --reset
Tắt seed tự động: đặt biến môi trường QLCV_SEED=0
"""
from __future__ import annotations

import argparse
import random
from calendar import monthrange
from datetime import date, timedelta

from .database import db, init_db

MEMBERS = [
    ("Nguyễn Văn An", "Trưởng nhóm", "#6366f1"),
    ("Trần Thị Bình", "Chuyên viên kinh doanh", "#0ea5e9"),
    ("Lê Minh Châu", "Marketing", "#10b981"),
    ("Phạm Quốc Dũng", "Kỹ thuật", "#f59e0b"),
    ("Hoàng Thu Hà", "Thực tập sinh", "#ec4899"),
]

TASK_POOL = [
    ("Họp giao ban đầu ngày", "Tổng hợp nhanh tiến độ và kế hoạch trong ngày"),
    ("Kiểm tra email & phản hồi khách hàng", "Ưu tiên email gấp, phản hồi trong buổi sáng"),
    ("Cập nhật tiến độ dự án", "Cập nhật trạng thái công việc lên bảng theo dõi"),
    ("Viết báo cáo tuần", "Tổng hợp kết quả, khó khăn và đề xuất"),
    ("Chuẩn bị tài liệu họp", "Soạn agenda và tài liệu đính kèm"),
    ("Kiểm thử tính năng đăng nhập", "Chạy test case trên môi trường staging"),
    ("Sửa lỗi giao diện trang chủ", "Lỗi hiển thị trên thiết bị di động"),
    ("Thiết kế banner khuyến mãi", "Banner cho chiến dịch cuối tháng"),
    ("Đăng bài fanpage", "Nội dung theo lịch content đã duyệt"),
    ("Phân tích dữ liệu bán hàng", "Đối chiếu doanh thu theo kênh"),
    ("Gọi điện chăm sóc khách hàng", "Danh sách khách hàng đến hạn tái tục"),
    ("Đánh giá hiệu suất chiến dịch", "So sánh CPC, CTR giữa các nhóm quảng cáo"),
    ("Sao lưu dữ liệu hệ thống", "Kiểm tra bản backup và dung lượng lưu trữ"),
    ("Cập nhật tài liệu hướng dẫn", "Bổ sung quy trình mới cho nhân sự"),
    ("Họp review sprint", "Demo tính năng và rút kinh nghiệm"),
    ("Chuẩn bị báo giá cho khách", "Theo yêu cầu đã nhận qua email"),
    ("Theo dõi công nợ", "Nhắc khách thanh toán đến hạn"),
    ("Đào tạo nhân sự mới", "Hướng dẫn quy trình và công cụ làm việc"),
    ("Rà soát kho & tồn kho", "Đối chiếu số liệu thực tế với phần mềm"),
    ("Lên kế hoạch nội dung tháng", "Phân bổ chủ đề theo tuần"),
    ("Kiểm tra bảo mật hệ thống", "Rà soát log đăng nhập bất thường"),
    ("Tối ưu truy vấn báo cáo", "Giảm thời gian tải trang báo cáo"),
    ("Họp với đối tác", "Trao đổi tiến độ hợp tác quý"),
    ("Tổng hợp chấm công", "Đối chiếu ngày công và tăng ca"),
    ("Sắp xếp & lưu trữ hồ sơ", "Lưu trữ hồ sơ bản cứng theo danh mục"),
    ("Kiểm tra chất lượng sản phẩm", "Lấy mẫu ngẫu nhiên theo lô"),
    ("Cập nhật website", "Đăng tin tức và hình ảnh mới"),
    ("Lập ngân sách tháng tới", "Dự toán chi phí theo hạng mục"),
]

NOTES = [
    "",
    "",
    "",
    "Đã trao đổi với khách, chờ phản hồi",
    "Cần phối hợp với bộ phận liên quan",
    "Ưu tiên xử lý trước 15h",
    "Vướng dữ liệu đầu vào, đang gỡ",
]


def seed(reset: bool = False) -> bool:
    """Nạp dữ liệu mẫu. Trả về True nếu có ghi dữ liệu mới."""
    init_db()
    rng = random.Random(42)
    today = date.today()

    with db() as conn:
        if reset:
            conn.execute("DELETE FROM tasks")
            conn.execute("DELETE FROM members")
            conn.execute("DELETE FROM sqlite_sequence WHERE name IN ('tasks', 'members')")
        elif conn.execute("SELECT COUNT(*) AS c FROM members").fetchone()["c"] > 0:
            return False

        member_ids = []
        for name, role, color in MEMBERS:
            cur = conn.execute(
                "INSERT INTO members(name, role, color) VALUES (?, ?, ?)",
                (name, role, color),
            )
            member_ids.append(cur.lastrowid)

        first_prev = (today.replace(day=1) - timedelta(days=1)).replace(day=1)
        last_cur = today.replace(day=monthrange(today.year, today.month)[1])

        d = first_prev
        while d <= last_cur:
            # Chủ nhật nghỉ; các ngày khác 2–5 việc, hôm nay tối thiểu 4 việc
            n = 0 if d.weekday() == 6 else rng.randint(2, 5)
            if d == today:
                n = max(n, 4)

            for title, desc in rng.sample(TASK_POOL, n):
                member_id = rng.choice(member_ids)
                priority = rng.choices(["thap", "trung_binh", "cao"], weights=[25, 55, 20])[0]

                if d < today:
                    status = rng.choices(
                        ["hoan_thanh", "dang_lam", "chua_lam"], weights=[80, 10, 10]
                    )[0]
                elif d == today:
                    status = rng.choices(
                        ["hoan_thanh", "dang_lam", "chua_lam"], weights=[35, 40, 25]
                    )[0]
                else:
                    status = rng.choices(["chua_lam", "dang_lam"], weights=[85, 15])[0]

                completed_at = (
                    f"{d.isoformat()} {rng.randint(8, 17):02d}:{rng.randint(0, 59):02d}:00"
                    if status == "hoan_thanh"
                    else None
                )
                conn.execute(
                    """INSERT INTO tasks
                       (title, description, member_id, work_date, priority, status,
                        note, created_at, updated_at, completed_at)
                       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                    (
                        title, desc, member_id, d.isoformat(), priority, status,
                        rng.choice(NOTES), f"{d.isoformat()} 08:00:00",
                        f"{d.isoformat()} 08:00:00", completed_at,
                    ),
                )
            d += timedelta(days=1)

    _export_demo_reports()
    return True


def _export_demo_reports() -> None:
    """Sinh sẵn báo cáo mẫu vào kho (data/reports) để Kho báo cáo có link tải ngay."""
    from . import reports, storage

    today = date.today()
    month = today.strftime("%Y-%m")
    prev = (today.replace(day=1) - timedelta(days=1)).strftime("%Y-%m")
    with db() as conn:
        daily = reports.build_daily_report(conn, today.isoformat())
        monthly = reports.build_monthly_report(conn, month)
        prev_monthly = reports.build_monthly_report(conn, prev)
        yearly = reports.build_yearly_report(conn, str(today.year))
    storage.save_report(f"bao-cao-ngay-{today.isoformat()}.xlsx", reports.daily_to_xlsx(daily).getvalue())
    storage.save_report(f"bao-cao-ngay-{today.isoformat()}.csv",
                        reports.tasks_to_csv(daily["tasks"], include_date=False).encode("utf-8-sig"))
    storage.save_report(f"bao-cao-thang-{month}.xlsx", reports.monthly_to_xlsx(monthly).getvalue())
    storage.save_report(f"bao-cao-thang-{month}.csv",
                        reports.tasks_to_csv(monthly["tasks"], include_date=True).encode("utf-8-sig"))
    storage.save_report(f"bao-cao-thang-{prev}.xlsx", reports.monthly_to_xlsx(prev_monthly).getvalue())
    storage.save_report(f"bao-cao-nam-{today.year}.xlsx", reports.yearly_to_xlsx(yearly).getvalue())
    storage.save_report(f"bao-cao-nam-{today.year}.csv",
                        reports.tasks_to_csv(yearly["tasks"], include_date=True).encode("utf-8-sig"))


def seed_if_empty() -> bool:
    return seed(reset=False)


# ---------------------------------------------------------------------------
# Kế hoạch mẫu + gán công việc vào kế hoạch (cho Gantt)
# ---------------------------------------------------------------------------

PLAN_THEMES = [
    ("Chiến dịch marketing cuối năm", "Truyền thông, nội dung, khuyến mãi dịp cuối năm", "#f97316",
     ["fanpage", "banner", "chiến dịch", "nội dung", "website", "khuyến mãi"], "Marketing"),
    ("Nâng cấp & bảo trì hệ thống", "Bảo mật, sao lưu, sửa lỗi, tối ưu hiệu năng", "#2563eb",
     ["bảo mật", "sao lưu", "hệ thống", "kiểm thử", "sửa lỗi", "truy vấn", "đăng nhập"], "Kỹ thuật"),
    ("Đào tạo & chuẩn hóa quy trình", "Đào tạo nhân sự, tài liệu, lưu trữ hồ sơ", "#16a34a",
     ["đào tạo", "tài liệu", "quy trình", "hồ sơ"], "Trưởng nhóm"),
    ("Kế hoạch kinh doanh Q4", "Báo giá, công nợ, chăm sóc khách hàng, đối tác", "#7c3aed",
     ["báo giá", "công nợ", "khách hàng", "bán hàng", "đối tác", "kho"], "kinh doanh"),
]


def seed_plans_if_empty() -> bool:
    init_db()
    with db() as conn:
        if conn.execute("SELECT COUNT(*) AS c FROM plans").fetchone()["c"] > 0:
            return False
        members = [dict(r) for r in conn.execute("SELECT * FROM members")]
        if not members:
            return False
        today = date.today()
        first_cur = today.replace(day=1)
        ranges = [
            (first_cur - timedelta(days=16), first_cur + timedelta(days=19)),
            (first_cur, first_cur + timedelta(days=30)),
            (first_cur - timedelta(days=30), first_cur - timedelta(days=1)),
            (first_cur - timedelta(days=60), first_cur + timedelta(days=30)),
        ]
        for (name, desc, color, kws, orole), (start, end) in zip(PLAN_THEMES, ranges):
            owner = next((m for m in members if orole.lower() in (m["role"] or "").lower()), members[0])
            cur = conn.execute(
                "INSERT INTO plans(name, description, owner_id, start_date, end_date, color) VALUES (?, ?, ?, ?, ?, ?)",
                (name, desc, owner["id"], start.isoformat(), end.isoformat(), color),
            )
            pid = cur.lastrowid
            for t in conn.execute("SELECT id, title FROM tasks WHERE plan_id IS NULL").fetchall():
                if any(kw in t["title"].lower() for kw in kws):
                    conn.execute("UPDATE tasks SET plan_id = ? WHERE id = ?", (pid, t["id"]))
    return True


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Nạp dữ liệu mẫu cho ứng dụng")
    parser.add_argument("--reset", action="store_true", help="Xóa toàn bộ dữ liệu cũ trước khi seed")
    args = parser.parse_args()
    changed = seed(reset=args.reset)
    if changed:
        with db() as conn:
            m = conn.execute("SELECT COUNT(*) AS c FROM members").fetchone()["c"]
            t = conn.execute("SELECT COUNT(*) AS c FROM tasks").fetchone()["c"]
        print(f"Đã tạo dữ liệu mẫu: {m} nhân sự, {t} công việc.")
    else:
        print("Dữ liệu đã tồn tại — bỏ qua (dùng --reset để tạo lại từ đầu).")
