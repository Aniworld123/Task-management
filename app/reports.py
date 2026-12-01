"""Tổng hợp báo cáo ngày/tháng từ dữ liệu công việc và xuất Excel/CSV."""
from __future__ import annotations

import calendar
import csv
import io
from datetime import date, datetime
from typing import Any, Optional

from openpyxl import Workbook
from openpyxl.chart import BarChart, Reference
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

STATUS_LABELS = {"chua_lam": "Chưa làm", "dang_lam": "Đang làm", "hoan_thanh": "Hoàn thành"}
PRIORITY_LABELS = {"thap": "Thấp", "trung_binh": "Trung bình", "cao": "Cao"}

BASE_SELECT = (
    "SELECT t.*, m.name AS member_name, m.color AS member_color, "
    "p.name AS plan_name, p.color AS plan_color "
    "FROM tasks t LEFT JOIN members m ON m.id = t.member_id "
    "LEFT JOIN plans p ON p.id = t.plan_id"
)
ORDER_BY = (
    " ORDER BY t.work_date, CASE t.priority "
    "WHEN 'cao' THEN 0 WHEN 'trung_binh' THEN 1 ELSE 2 END, t.id"
)

# ---------------------------------------------------------------------------
# Truy vấn & tổng hợp
# ---------------------------------------------------------------------------


def row_to_task(row) -> dict:
    t = dict(row)
    t["overdue"] = t["status"] != "hoan_thanh" and t["work_date"] < date.today().isoformat()
    t["member_name"] = t.get("member_name") or "Chưa phân công"
    t["member_color"] = t.get("member_color") or "#94a3b8"
    return t


def fetch_task(conn, task_id: int) -> Optional[dict]:
    row = conn.execute(BASE_SELECT + " WHERE t.id = ?", (task_id,)).fetchone()
    return row_to_task(row) if row else None


def fetch_tasks_range(conn, start: str, end: str) -> list[dict]:
    rows = conn.execute(
        BASE_SELECT + " WHERE t.work_date BETWEEN ? AND ?" + ORDER_BY, (start, end)
    ).fetchall()
    return [row_to_task(r) for r in rows]


def summarize(tasks: list[dict]) -> dict:
    total = len(tasks)
    done = sum(1 for t in tasks if t["status"] == "hoan_thanh")
    doing = sum(1 for t in tasks if t["status"] == "dang_lam")
    todo = sum(1 for t in tasks if t["status"] == "chua_lam")
    overdue = sum(1 for t in tasks if t["overdue"])
    return {
        "total": total,
        "hoan_thanh": done,
        "dang_lam": doing,
        "chua_lam": todo,
        "qua_han": overdue,
        "ty_le": round(done / total * 100, 1) if total else 0.0,
    }


def group_by_member(tasks: list[dict]) -> list[dict]:
    groups: dict[Any, dict] = {}
    for t in tasks:
        key = t["member_id"] or 0
        g = groups.setdefault(
            key,
            {"member_id": t["member_id"], "name": t["member_name"], "color": t["member_color"], "tasks": []},
        )
        g["tasks"].append(t)
    out = []
    for g in groups.values():
        out.append(
            {"member_id": g["member_id"], "name": g["name"], "color": g["color"], **summarize(g["tasks"])}
        )
    out.sort(key=lambda g: (-g["total"], g["name"]))
    return out


def build_daily_report(conn, date_str: str) -> dict:
    tasks = fetch_tasks_range(conn, date_str, date_str)
    d = date.fromisoformat(date_str)
    return {
        "loai": "ngay",
        "date": date_str,
        "date_label": d.strftime("%d/%m/%Y"),
        "generated_at": datetime.now().strftime("%d/%m/%Y %H:%M"),
        "summary": summarize(tasks),
        "by_member": group_by_member(tasks),
        "tasks": tasks,
    }


def build_monthly_report(conn, month_str: str) -> dict:
    year, month = map(int, month_str.split("-"))
    days = calendar.monthrange(year, month)[1]
    start, end = f"{month_str}-01", f"{month_str}-{days:02d}"
    tasks = fetch_tasks_range(conn, start, end)

    by_day = []
    for d in range(1, days + 1):
        ds = f"{month_str}-{d:02d}"
        day_tasks = [t for t in tasks if t["work_date"] == ds]
        by_day.append(
            {
                "date": ds,
                "day": d,
                "total": len(day_tasks),
                "hoan_thanh": sum(1 for t in day_tasks if t["status"] == "hoan_thanh"),
            }
        )

    by_priority = []
    for p in ("cao", "trung_binh", "thap"):
        p_tasks = [t for t in tasks if t["priority"] == p]
        by_priority.append(
            {
                "priority": p,
                "label": PRIORITY_LABELS[p],
                "total": len(p_tasks),
                "hoan_thanh": sum(1 for t in p_tasks if t["status"] == "hoan_thanh"),
            }
        )

    return {
        "loai": "thang",
        "month": month_str,
        "month_label": f"Tháng {month}/{year}",
        "days_in_month": days,
        "generated_at": datetime.now().strftime("%d/%m/%Y %H:%M"),
        "summary": summarize(tasks),
        "by_member": group_by_member(tasks),
        "by_day": by_day,
        "by_priority": by_priority,
        "tasks": tasks,
    }


def build_yearly_report(conn, year_str: str) -> dict:
    year = int(year_str)
    start, end = f"{year_str}-01-01", f"{year_str}-12-31"
    tasks = fetch_tasks_range(conn, start, end)

    by_month = []
    for mo in range(1, 13):
        prefix = f"{year_str}-{mo:02d}"
        mt = [t for t in tasks if t["work_date"].startswith(prefix)]
        by_month.append({
            "month": mo, "label": f"T{mo}", "total": len(mt),
            "hoan_thanh": sum(1 for t in mt if t["status"] == "hoan_thanh"),
        })

    by_priority = []
    for p in ("cao", "trung_binh", "thap"):
        pt = [t for t in tasks if t["priority"] == p]
        by_priority.append({
            "priority": p, "label": PRIORITY_LABELS[p], "total": len(pt),
            "hoan_thanh": sum(1 for t in pt if t["status"] == "hoan_thanh"),
        })

    return {
        "loai": "nam",
        "year": year_str,
        "year_label": f"Năm {year}",
        "generated_at": datetime.now().strftime("%d/%m/%Y %H:%M"),
        "summary": summarize(tasks),
        "by_member": group_by_member(tasks),
        "by_month": by_month,
        "by_priority": by_priority,
        "tasks": tasks,
    }


# ---------------------------------------------------------------------------
# Xuất Excel
# ---------------------------------------------------------------------------

INDIGO = "4F46E5"
LIGHT = "EEF2FF"
GREEN_BG = "DCFCE7"
AMBER_BG = "FEF3C7"
GRAY_BG = "F1F5F9"
RED = "DC2626"
MUTED = "64748B"
_THIN = Side(style="thin", color="E2E8F0")
BORDER = Border(left=_THIN, right=_THIN, top=_THIN, bottom=_THIN)
STATUS_FILL = {"hoan_thanh": GREEN_BG, "dang_lam": AMBER_BG, "chua_lam": GRAY_BG}


def _title(ws, text: str, ncols: int) -> None:
    ws.merge_cells(start_row=1, start_column=1, end_row=1, end_column=ncols)
    c = ws.cell(1, 1, text)
    c.font = Font(bold=True, size=15, color="FFFFFF")
    c.fill = PatternFill("solid", fgColor=INDIGO)
    c.alignment = Alignment(vertical="center", horizontal="left", indent=1)
    ws.row_dimensions[1].height = 32


def _meta(ws, row: int, text: str, ncols: int) -> None:
    ws.merge_cells(start_row=row, start_column=1, end_row=row, end_column=ncols)
    c = ws.cell(row, 1, text)
    c.font = Font(italic=True, size=10, color=MUTED)


def _section(ws, row: int, text: str, ncols: int) -> None:
    ws.merge_cells(start_row=row, start_column=1, end_row=row, end_column=ncols)
    c = ws.cell(row, 1, text)
    c.font = Font(bold=True, size=12, color=INDIGO)
    c.fill = PatternFill("solid", fgColor=LIGHT)
    ws.row_dimensions[row].height = 22


def _table(ws, row: int, headers: list[str], rows: list[list], widths: Optional[list] = None) -> int:
    """Ghi bảng có header tô màu, trả về số dòng tiếp theo (sau bảng + 1 dòng trống)."""
    for j, h in enumerate(headers, 1):
        c = ws.cell(row, j, h)
        c.font = Font(bold=True, color="FFFFFF", size=10)
        c.fill = PatternFill("solid", fgColor=INDIGO)
        c.border = BORDER
        c.alignment = Alignment(vertical="center", wrap_text=True)
    ws.row_dimensions[row].height = 22
    for i, r in enumerate(rows, 1):
        for j, v in enumerate(r, 1):
            c = ws.cell(row + i, j, v)
            c.border = BORDER
            c.alignment = Alignment(vertical="center", wrap_text=True)
    if widths:
        for j, w in enumerate(widths, 1):
            ws.column_dimensions[get_column_letter(j)].width = w
    return row + len(rows) + 2


def _fmt_rate(ws, first_row: int, last_row: int, col: int) -> None:
    for r in range(first_row, last_row + 1):
        ws.cell(r, col).number_format = '0.0"%"'


def _summary_rows(s: dict) -> list[list]:
    return [
        ["Tổng công việc", s["total"]],
        ["Hoàn thành", s["hoan_thanh"]],
        ["Đang làm", s["dang_lam"]],
        ["Chưa làm", s["chua_lam"]],
        ["Quá hạn (chưa hoàn thành)", s["qua_han"]],
        ["Tỷ lệ hoàn thành (%)", s["ty_le"]],
    ]


def _member_rows(by_member: list[dict]) -> list[list]:
    return [
        [g["name"], g["total"], g["hoan_thanh"], g["dang_lam"], g["chua_lam"], g["qua_han"], g["ty_le"]]
        for g in by_member
    ]


MEMBER_HEADERS = ["Nhân sự", "Tổng việc", "Hoàn thành", "Đang làm", "Chưa làm", "Quá hạn", "Tỷ lệ %"]
MEMBER_WIDTHS = [28, 12, 13, 12, 12, 11, 11]


def _fmt_completed(value: Optional[str]) -> str:
    if not value:
        return ""
    try:
        return datetime.fromisoformat(value).strftime("%d/%m/%Y %H:%M")
    except ValueError:
        return value


def _detail_sheet(wb: Workbook, tasks: list[dict], include_date: bool, title: str) -> None:
    ws = wb.create_sheet("Chi tiết công việc" if include_date else "Chi tiết")
    headers = ["ID", "Công việc", "Mô tả", "Nhân sự"]
    if include_date:
        headers.append("Ngày")
    headers += ["Ưu tiên", "Trạng thái", "Quá hạn", "Ghi chú", "Hoàn thành lúc"]
    ncols = len(headers)

    _title(ws, title, ncols)
    _meta(ws, 2, f"{len(tasks)} công việc • sắp xếp theo ngày và độ ưu tiên", ncols)

    rows = []
    for t in tasks:
        r = [t["id"], t["title"], t["description"], t["member_name"]]
        if include_date:
            r.append(date.fromisoformat(t["work_date"]).strftime("%d/%m/%Y"))
        r += [
            PRIORITY_LABELS[t["priority"]],
            STATUS_LABELS[t["status"]],
            "Có" if t["overdue"] else "",
            t["note"],
            _fmt_completed(t["completed_at"]),
        ]
        rows.append(r)

    header_row = 3
    _table(ws, header_row, headers, rows)

    status_col = 6 if include_date else 5
    overdue_col = status_col + 1
    for i, t in enumerate(tasks, 1):
        c = ws.cell(header_row + i, status_col)
        c.fill = PatternFill("solid", fgColor=STATUS_FILL[t["status"]])
        if t["overdue"]:
            oc = ws.cell(header_row + i, overdue_col)
            oc.font = Font(bold=True, color=RED)

    widths = [6, 38, 36, 22] + ([12] if include_date else []) + [12, 14, 10, 30, 18]
    for j, w in enumerate(widths, 1):
        ws.column_dimensions[get_column_letter(j)].width = w
    ws.freeze_panes = f"A{header_row + 1}"
    if tasks:
        ws.auto_filter.ref = f"A{header_row}:{get_column_letter(ncols)}{header_row + len(tasks)}"


def daily_to_xlsx(rep: dict) -> io.BytesIO:
    wb = Workbook()
    ws = wb.active
    ws.title = "Tổng quan"
    s = rep["summary"]

    _title(ws, f"BÁO CÁO CÔNG VIỆC NGÀY {rep['date_label']}", 7)
    _meta(ws, 2, f"Xuất lúc {rep['generated_at']} • Tổng hợp từ dữ liệu công việc thực tế", 7)

    next_row = _table(ws, 4, ["Chỉ số", "Giá trị"], _summary_rows(s), [30, 14, 13, 12, 12, 11, 11])
    _fmt_rate(ws, 9, 9, 2)

    _section(ws, next_row, "THEO NHÂN SỰ", 7)
    start = next_row + 1
    _table(ws, start, MEMBER_HEADERS, _member_rows(rep["by_member"]))
    _fmt_rate(ws, start + 1, start + len(rep["by_member"]), 7)

    _detail_sheet(wb, rep["tasks"], include_date=False, title=f"CHI TIẾT NGÀY {rep['date_label']}")

    bio = io.BytesIO()
    wb.save(bio)
    bio.seek(0)
    return bio


def monthly_to_xlsx(rep: dict) -> io.BytesIO:
    wb = Workbook()
    ws = wb.active
    ws.title = "Tổng quan"
    s = rep["summary"]

    _title(ws, f"BÁO CÁO CÔNG VIỆC {rep['month_label'].upper()}", 7)
    _meta(ws, 2, f"Xuất lúc {rep['generated_at']} • Tổng hợp từ dữ liệu công việc thực tế", 7)

    next_row = _table(ws, 4, ["Chỉ số", "Giá trị"], _summary_rows(s), [30, 14, 13, 12, 12, 11, 11])
    _fmt_rate(ws, 9, 9, 2)

    _section(ws, next_row, "THEO ĐỘ ƯU TIÊN", 7)
    prio_rows = [
        [p["label"], p["total"], p["hoan_thanh"], round(p["hoan_thanh"] / p["total"] * 100, 1) if p["total"] else 0.0]
        for p in rep["by_priority"]
    ]
    start = next_row + 1
    _table(ws, start, ["Độ ưu tiên", "Tổng việc", "Hoàn thành", "Tỷ lệ %"], prio_rows)
    _fmt_rate(ws, start + 1, start + len(prio_rows), 4)

    # Sheet theo nhân sự
    ws2 = wb.create_sheet("Theo nhân sự")
    _title(ws2, f"KẾT QUẢ THEO NHÂN SỰ — {rep['month_label'].upper()}", 7)
    _meta(ws2, 2, f"Xuất lúc {rep['generated_at']}", 7)
    _table(ws2, 4, MEMBER_HEADERS, _member_rows(rep["by_member"]), MEMBER_WIDTHS)
    _fmt_rate(ws2, 5, 4 + len(rep["by_member"]), 7)

    # Sheet theo ngày + biểu đồ
    ws3 = wb.create_sheet("Theo ngày")
    _title(ws3, f"CÔNG VIỆC THEO NGÀY — {rep['month_label'].upper()}", 3)
    _meta(ws3, 2, f"Xuất lúc {rep['generated_at']}", 3)
    day_rows = [[d["day"], d["total"], d["hoan_thanh"]] for d in rep["by_day"]]
    header_row = 4
    _table(ws3, header_row, ["Ngày", "Tổng việc", "Hoàn thành"], day_rows, [10, 12, 13])

    chart = BarChart()
    chart.type = "col"
    chart.title = "Tổng việc vs Hoàn thành theo ngày"
    chart.y_axis.title = "Số công việc"
    chart.x_axis.title = "Ngày trong tháng"
    chart.height = 9
    chart.width = 26
    data = Reference(ws3, min_col=2, max_col=3, min_row=header_row, max_row=header_row + len(day_rows))
    cats = Reference(ws3, min_col=1, min_row=header_row + 1, max_row=header_row + len(day_rows))
    chart.add_data(data, titles_from_data=True)
    chart.set_categories(cats)
    if len(chart.series) >= 2:
        chart.series[0].graphicalProperties.solidFill = "A5B4FC"
        chart.series[1].graphicalProperties.solidFill = "22C55E"
    ws3.add_chart(chart, "E4")

    _detail_sheet(wb, rep["tasks"], include_date=True, title=f"CHI TIẾT CÔNG VIỆC {rep['month_label'].upper()}")

    bio = io.BytesIO()
    wb.save(bio)
    bio.seek(0)
    return bio


def yearly_to_xlsx(rep: dict) -> io.BytesIO:
    wb = Workbook()
    ws = wb.active
    ws.title = "Tổng quan"
    s = rep["summary"]

    _title(ws, f"BÁO CÁO CÔNG VIỆC {rep['year_label'].upper()}", 7)
    _meta(ws, 2, f"Xuất lúc {rep['generated_at']} • Tổng hợp từ dữ liệu công việc thực tế", 7)

    next_row = _table(ws, 4, ["Chỉ số", "Giá trị"], _summary_rows(s), [30, 14, 13, 12, 12, 11, 11])
    _fmt_rate(ws, 9, 9, 2)

    _section(ws, next_row, "THEO ĐỘ ƯU TIÊN", 7)
    prio_rows = [
        [p["label"], p["total"], p["hoan_thanh"], round(p["hoan_thanh"] / p["total"] * 100, 1) if p["total"] else 0.0]
        for p in rep["by_priority"]
    ]
    start = next_row + 1
    _table(ws, start, ["Độ ưu tiên", "Tổng việc", "Hoàn thành", "Tỷ lệ %"], prio_rows)
    _fmt_rate(ws, start + 1, start + len(prio_rows), 4)

    ws2 = wb.create_sheet("Theo nhân sự")
    _title(ws2, f"KẾT QUẢ THEO NHÂN SỰ — {rep['year_label'].upper()}", 7)
    _meta(ws2, 2, f"Xuất lúc {rep['generated_at']}", 7)
    _table(ws2, 4, MEMBER_HEADERS, _member_rows(rep["by_member"]), MEMBER_WIDTHS)
    _fmt_rate(ws2, 5, 4 + len(rep["by_member"]), 7)

    ws3 = wb.create_sheet("Theo tháng")
    _title(ws3, f"CÔNG VIỆC THEO THÁNG — {rep['year_label'].upper()}", 3)
    _meta(ws3, 2, f"Xuất lúc {rep['generated_at']}", 3)
    month_rows = [[m["label"], m["total"], m["hoan_thanh"]] for m in rep["by_month"]]
    header_row = 4
    _table(ws3, header_row, ["Tháng", "Tổng việc", "Hoàn thành"], month_rows, [10, 12, 13])

    chart = BarChart()
    chart.type = "col"
    chart.title = "Tổng việc vs Hoàn thành theo tháng"
    chart.y_axis.title = "Số công việc"
    chart.x_axis.title = "Tháng trong năm"
    chart.height = 9
    chart.width = 24
    data = Reference(ws3, min_col=2, max_col=3, min_row=header_row, max_row=header_row + len(month_rows))
    cats = Reference(ws3, min_col=1, min_row=header_row + 1, max_row=header_row + len(month_rows))
    chart.add_data(data, titles_from_data=True)
    chart.set_categories(cats)
    if len(chart.series) >= 2:
        chart.series[0].graphicalProperties.solidFill = "93C5FD"
        chart.series[1].graphicalProperties.solidFill = "FB923C"
    ws3.add_chart(chart, "E4")

    _detail_sheet(wb, rep["tasks"], include_date=True, title=f"CHI TIẾT CÔNG VIỆC {rep['year_label'].upper()}")

    bio = io.BytesIO()
    wb.save(bio)
    bio.seek(0)
    return bio


# ---------------------------------------------------------------------------
# Xuất CSV (UTF-8 BOM để Excel hiển thị tiếng Việt đúng)
# ---------------------------------------------------------------------------


def tasks_to_csv(tasks: list[dict], include_date: bool) -> str:
    buf = io.StringIO()
    w = csv.writer(buf)
    headers = ["ID", "Công việc", "Mô tả", "Nhân sự"]
    if include_date:
        headers.append("Ngày")
    headers += ["Độ ưu tiên", "Trạng thái", "Quá hạn", "Ghi chú", "Hoàn thành lúc"]
    w.writerow(headers)
    for t in tasks:
        row = [t["id"], t["title"], t["description"], t["member_name"]]
        if include_date:
            row.append(t["work_date"])
        row += [
            PRIORITY_LABELS[t["priority"]],
            STATUS_LABELS[t["status"]],
            "Có" if t["overdue"] else "",
            t["note"],
            t["completed_at"] or "",
        ]
        w.writerow(row)
    return buf.getvalue()
