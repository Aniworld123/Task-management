"""Tổng hợp báo cáo ngày/tháng/năm (song ngữ vi/en) và xuất Excel/CSV."""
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

from . import i18n

STATUS_LABELS = i18n.STATUS["vi"]
PRIORITY_LABELS = i18n.PRIORITY["vi"]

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


def row_to_task(row, lang: str = "vi") -> dict:
    t = dict(row)
    t["overdue"] = t["status"] != "hoan_thanh" and t["work_date"] < date.today().isoformat()
    t["member_name"] = t.get("member_name") or i18n.strings(lang)["unassigned"]
    t["member_color"] = t.get("member_color") or "#94a3b8"
    return t


def fetch_task(conn, task_id: int, lang: str = "vi") -> Optional[dict]:
    row = conn.execute(BASE_SELECT + " WHERE t.id = ?", (task_id,)).fetchone()
    return row_to_task(row, lang) if row else None


def fetch_tasks_range(conn, start: str, end: str, lang: str = "vi") -> list[dict]:
    rows = conn.execute(
        BASE_SELECT + " WHERE t.work_date BETWEEN ? AND ?" + ORDER_BY, (start, end)
    ).fetchall()
    return [row_to_task(r, lang) for r in rows]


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


def _priority_rows(tasks: list[dict], lang: str) -> list[dict]:
    labels = i18n.PRIORITY[i18n.norm_lang(lang)]
    out = []
    for p in ("cao", "trung_binh", "thap"):
        pt = [t for t in tasks if t["priority"] == p]
        out.append({
            "priority": p, "label": labels[p], "total": len(pt),
            "hoan_thanh": sum(1 for t in pt if t["status"] == "hoan_thanh"),
        })
    return out


def build_daily_report(conn, date_str: str, lang: str = "vi") -> dict:
    lang = i18n.norm_lang(lang)
    tasks = fetch_tasks_range(conn, date_str, date_str, lang)
    return {
        "loai": "ngay",
        "lang": lang,
        "date": date_str,
        "date_label": i18n.date_label(date_str, lang),
        "generated_at": datetime.now().strftime("%d/%m/%Y %H:%M"),
        "summary": summarize(tasks),
        "by_member": group_by_member(tasks),
        "tasks": tasks,
    }


def build_monthly_report(conn, month_str: str, lang: str = "vi") -> dict:
    lang = i18n.norm_lang(lang)
    year, month = map(int, month_str.split("-"))
    days = calendar.monthrange(year, month)[1]
    start, end = f"{month_str}-01", f"{month_str}-{days:02d}"
    tasks = fetch_tasks_range(conn, start, end, lang)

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

    return {
        "loai": "thang",
        "lang": lang,
        "month": month_str,
        "month_label": i18n.month_label(month_str, lang),
        "days_in_month": days,
        "generated_at": datetime.now().strftime("%d/%m/%Y %H:%M"),
        "summary": summarize(tasks),
        "by_member": group_by_member(tasks),
        "by_day": by_day,
        "by_priority": _priority_rows(tasks, lang),
        "tasks": tasks,
    }


def build_yearly_report(conn, year_str: str, lang: str = "vi") -> dict:
    lang = i18n.norm_lang(lang)
    start, end = f"{year_str}-01-01", f"{year_str}-12-31"
    tasks = fetch_tasks_range(conn, start, end, lang)

    shorts = i18n.MONTH_SHORT[lang]
    by_month = []
    for mo in range(1, 13):
        prefix = f"{year_str}-{mo:02d}"
        mt = [t for t in tasks if t["work_date"].startswith(prefix)]
        by_month.append({
            "month": mo, "label": shorts[mo - 1], "total": len(mt),
            "hoan_thanh": sum(1 for t in mt if t["status"] == "hoan_thanh"),
        })

    return {
        "loai": "nam",
        "lang": lang,
        "year": year_str,
        "year_label": i18n.strings(lang)["year_label"].format(y=year_str),
        "generated_at": datetime.now().strftime("%d/%m/%Y %H:%M"),
        "summary": summarize(tasks),
        "by_member": group_by_member(tasks),
        "by_month": by_month,
        "by_priority": _priority_rows(tasks, lang),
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


def _summary_rows(s: dict, L: dict) -> list[list]:
    return [
        [L["total_tasks"], s["total"]],
        [L["done"], s["hoan_thanh"]],
        [L["doing"], s["dang_lam"]],
        [L["todo"], s["chua_lam"]],
        [L["overdue_full"], s["qua_han"]],
        [L["rate_pct"], s["ty_le"]],
    ]


def _member_rows(by_member: list[dict]) -> list[list]:
    return [
        [g["name"], g["total"], g["hoan_thanh"], g["dang_lam"], g["chua_lam"], g["qua_han"], g["ty_le"]]
        for g in by_member
    ]


def _member_headers(L: dict) -> list[str]:
    return [L["h_member"], L["h_total"], L["h_done"], L["h_doing"], L["h_todo"], L["h_overdue"], L["h_rate"]]


MEMBER_WIDTHS = [28, 12, 13, 12, 12, 11, 11]


def _fmt_completed(value: Optional[str]) -> str:
    if not value:
        return ""
    try:
        return datetime.fromisoformat(value).strftime("%d/%m/%Y %H:%M")
    except ValueError:
        return value


def _detail_sheet(wb: Workbook, tasks: list[dict], include_date: bool, title: str, lang: str) -> None:
    lang = i18n.norm_lang(lang)
    L = i18n.strings(lang)
    prio, status = i18n.PRIORITY[lang], i18n.STATUS[lang]
    ws = wb.create_sheet(L["sheet_detail_tasks"] if include_date else L["sheet_detail"])
    headers = [L["h_id"], L["h_task"], L["h_desc"], L["h_member"]]
    if include_date:
        headers.append(L["h_date"])
    headers += [L["h_priority"], L["h_status"], L["h_overdue"], L["h_note"], L["h_completed_at"]]
    ncols = len(headers)

    _title(ws, title, ncols)
    _meta(ws, 2, L["detail_count_note"].format(n=len(tasks)), ncols)

    rows = []
    for t in tasks:
        r = [t["id"], t["title"], t["description"], t["member_name"]]
        if include_date:
            r.append(i18n.date_label(t["work_date"], lang))
        r += [
            prio[t["priority"]],
            status[t["status"]],
            L["yes"] if t["overdue"] else "",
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

    widths = [6, 38, 36, 22] + ([14] if include_date else []) + [12, 14, 10, 30, 18]
    for j, w in enumerate(widths, 1):
        ws.column_dimensions[get_column_letter(j)].width = w
    ws.freeze_panes = f"A{header_row + 1}"
    if tasks:
        ws.auto_filter.ref = f"A{header_row}:{get_column_letter(ncols)}{header_row + len(tasks)}"


def _lang_of(rep: dict) -> str:
    return i18n.norm_lang(rep.get("lang", "vi"))


def daily_to_xlsx(rep: dict) -> io.BytesIO:
    lang = _lang_of(rep)
    L = i18n.strings(lang)
    wb = Workbook()
    ws = wb.active
    ws.title = L["sheet_overview"]
    s = rep["summary"]

    _title(ws, L["daily_title"].format(date=rep["date_label"]), 7)
    _meta(ws, 2, L["exported_at"].format(ts=rep["generated_at"]), 7)

    next_row = _table(ws, 4, [L["h_metric"], L["h_value"]], _summary_rows(s, L), [30, 14, 13, 12, 12, 11, 11])
    _fmt_rate(ws, 9, 9, 2)

    _section(ws, next_row, L["sec_by_member"], 7)
    start = next_row + 1
    _table(ws, start, _member_headers(L), _member_rows(rep["by_member"]))
    _fmt_rate(ws, start + 1, start + len(rep["by_member"]), 7)

    _detail_sheet(wb, rep["tasks"], include_date=False,
                  title=L["detail_day_title"].format(date=rep["date_label"]), lang=lang)

    bio = io.BytesIO()
    wb.save(bio)
    bio.seek(0)
    return bio


def _overview_priority(ws, rep: dict, L: dict, period_label: str) -> None:
    s = rep["summary"]
    _title(ws, L["period_title"].format(period=period_label.upper()), 7)
    _meta(ws, 2, L["exported_at"].format(ts=rep["generated_at"]), 7)
    next_row = _table(ws, 4, [L["h_metric"], L["h_value"]], _summary_rows(s, L), [30, 14, 13, 12, 12, 11, 11])
    _fmt_rate(ws, 9, 9, 2)
    _section(ws, next_row, L["sec_by_priority"], 7)
    prio_rows = [
        [p["label"], p["total"], p["hoan_thanh"], round(p["hoan_thanh"] / p["total"] * 100, 1) if p["total"] else 0.0]
        for p in rep["by_priority"]
    ]
    start = next_row + 1
    _table(ws, start, [L["h_priority"], L["h_total"], L["h_done"], L["h_rate"]], prio_rows)
    _fmt_rate(ws, start + 1, start + len(prio_rows), 4)


def _member_sheet(wb: Workbook, rep: dict, L: dict, period_label: str):
    ws2 = wb.create_sheet(L["sheet_by_member"])
    _title(ws2, L["by_member_title"].format(period=period_label.upper()), 7)
    _meta(ws2, 2, L["exported_at_short"].format(ts=rep["generated_at"]), 7)
    _table(ws2, 4, _member_headers(L), _member_rows(rep["by_member"]), MEMBER_WIDTHS)
    _fmt_rate(ws2, 5, 4 + len(rep["by_member"]), 7)
    return ws2


def _bar_chart(ws, header_row: int, n_rows: int, title: str, y_title: str, x_title: str,
               colors: tuple[str, str], width: int = 26):
    chart = BarChart()
    chart.type = "col"
    chart.title = title
    chart.y_axis.title = y_title
    chart.x_axis.title = x_title
    chart.height = 9
    chart.width = width
    data = Reference(ws, min_col=2, max_col=3, min_row=header_row, max_row=header_row + n_rows)
    cats = Reference(ws, min_col=1, min_row=header_row + 1, max_row=header_row + n_rows)
    chart.add_data(data, titles_from_data=True)
    chart.set_categories(cats)
    if len(chart.series) >= 2:
        chart.series[0].graphicalProperties.solidFill = colors[0]
        chart.series[1].graphicalProperties.solidFill = colors[1]
    ws.add_chart(chart, "E4")


def monthly_to_xlsx(rep: dict) -> io.BytesIO:
    lang = _lang_of(rep)
    L = i18n.strings(lang)
    wb = Workbook()
    ws = wb.active
    ws.title = L["sheet_overview"]
    label = rep["month_label"]

    _overview_priority(ws, rep, L, label)
    _member_sheet(wb, rep, L, label)

    ws3 = wb.create_sheet(L["sheet_by_day"])
    _title(ws3, L["by_day_title"].format(period=label.upper()), 3)
    _meta(ws3, 2, L["exported_at_short"].format(ts=rep["generated_at"]), 3)
    day_rows = [[d["day"], d["total"], d["hoan_thanh"]] for d in rep["by_day"]]
    header_row = 4
    _table(ws3, header_row, [L["h_day"], L["h_total"], L["h_done"]], day_rows, [10, 12, 13])
    _bar_chart(ws3, header_row, len(day_rows), L["chart_day"], L["y_tasks"], L["x_day"],
               ("A5B4FC", "22C55E"))

    _detail_sheet(wb, rep["tasks"], include_date=True,
                  title=L["detail_period_title"].format(period=label.upper()), lang=lang)

    bio = io.BytesIO()
    wb.save(bio)
    bio.seek(0)
    return bio


def yearly_to_xlsx(rep: dict) -> io.BytesIO:
    lang = _lang_of(rep)
    L = i18n.strings(lang)
    wb = Workbook()
    ws = wb.active
    ws.title = L["sheet_overview"]
    label = rep["year_label"]

    _overview_priority(ws, rep, L, label)
    _member_sheet(wb, rep, L, label)

    ws3 = wb.create_sheet(L["sheet_by_month"])
    _title(ws3, L["by_month_title"].format(period=label.upper()), 3)
    _meta(ws3, 2, L["exported_at_short"].format(ts=rep["generated_at"]), 3)
    month_rows = [[m["label"], m["total"], m["hoan_thanh"]] for m in rep["by_month"]]
    header_row = 4
    _table(ws3, header_row, [L["h_month"], L["h_total"], L["h_done"]], month_rows, [10, 12, 13])
    _bar_chart(ws3, header_row, len(month_rows), L["chart_month"], L["y_tasks"], L["x_month"],
               ("93C5FD", "FB923C"), width=24)

    _detail_sheet(wb, rep["tasks"], include_date=True,
                  title=L["detail_period_title"].format(period=label.upper()), lang=lang)

    bio = io.BytesIO()
    wb.save(bio)
    bio.seek(0)
    return bio


# ---------------------------------------------------------------------------
# Xuất CSV (UTF-8 BOM để Excel hiển thị tiếng Việt đúng)
# ---------------------------------------------------------------------------


def tasks_to_csv(tasks: list[dict], include_date: bool, lang: str = "vi") -> str:
    lang = i18n.norm_lang(lang)
    L = i18n.strings(lang)
    prio, status = i18n.PRIORITY[lang], i18n.STATUS[lang]
    buf = io.StringIO()
    w = csv.writer(buf)
    headers = [L["h_id"], L["h_task"], L["h_desc"], L["h_member"]]
    if include_date:
        headers.append(L["h_date"])
    headers += [L["h_priority"], L["h_status"], L["h_overdue"], L["h_note"], L["h_completed_at"]]
    w.writerow(headers)
    for t in tasks:
        row = [t["id"], t["title"], t["description"], t["member_name"]]
        if include_date:
            row.append(t["work_date"])
        row += [
            prio[t["priority"]],
            status[t["status"]],
            L["yes"] if t["overdue"] else "",
            t["note"],
            t["completed_at"] or "",
        ]
        w.writerow(row)
    return buf.getvalue()
