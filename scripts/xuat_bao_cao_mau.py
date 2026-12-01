"""Xuất báo cáo mẫu (ngày hôm nay + tháng hiện tại) vào thư mục examples/.

Chạy: python scripts/xuat_bao_cao_mau.py
"""
import sys
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from app import reports, storage  # noqa: E402
from app.database import db, init_db  # noqa: E402
from app.seed import seed_if_empty  # noqa: E402


def main() -> None:
    init_db()
    seed_if_empty()

    today = date.today()
    today_str = today.isoformat()
    month_str = today.strftime("%Y-%m")
    out = ROOT / "examples"
    out.mkdir(exist_ok=True)

    with db() as conn:
        daily = reports.build_daily_report(conn, today_str)
        monthly = reports.build_monthly_report(conn, month_str)

    files = {
        f"bao-cao-ngay-{today_str}.xlsx": reports.daily_to_xlsx(daily).getvalue(),
        f"bao-cao-thang-{month_str}.xlsx": reports.monthly_to_xlsx(monthly).getvalue(),
        f"bao-cao-ngay-{today_str}.csv": reports.tasks_to_csv(daily["tasks"], include_date=False).encode("utf-8-sig"),
        f"bao-cao-thang-{month_str}.csv": reports.tasks_to_csv(monthly["tasks"], include_date=True).encode("utf-8-sig"),
    }
    for name, content in files.items():
        (out / name).write_bytes(content)
        storage.save_report(name, content)  # đồng thời lưu vào kho báo cáo (data/reports)
        print(f"✓ examples/{name}  +  data/reports/{name}")

    print(
        f"\nNgày {daily['date_label']}: {daily['summary']['total']} việc, "
        f"hoàn thành {daily['summary']['hoan_thanh']} ({daily['summary']['ty_le']}%)."
    )
    print(
        f"{monthly['month_label']}: {monthly['summary']['total']} việc, "
        f"hoàn thành {monthly['summary']['hoan_thanh']} ({monthly['summary']['ty_le']}%)."
    )


if __name__ == "__main__":
    main()
