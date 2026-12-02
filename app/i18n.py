"""Song ngữ Việt / Anh cho báo cáo & nhãn (mặc định tiếng Việt)."""
from __future__ import annotations


def norm_lang(value) -> str:
    """Chuẩn hóa tham số ngôn ngữ: 'en*' → 'en', còn lại → 'vi'."""
    return "en" if str(value or "").lower().startswith("en") else "vi"


STATUS = {
    "vi": {"chua_lam": "Chưa làm", "dang_lam": "Đang làm", "hoan_thanh": "Hoàn thành"},
    "en": {"chua_lam": "To do", "dang_lam": "In progress", "hoan_thanh": "Done"},
}
PRIORITY = {
    "vi": {"thap": "Thấp", "trung_binh": "Trung bình", "cao": "Cao"},
    "en": {"thap": "Low", "trung_binh": "Medium", "cao": "High"},
}
MONTH_SHORT = {
    "vi": [f"T{i}" for i in range(1, 13)],
    "en": ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
}
MONTH_FULL = {
    "vi": [f"Tháng {i}" for i in range(1, 13)],
    "en": ["January", "February", "March", "April", "May", "June", "July",
           "August", "September", "October", "November", "December"],
}

R = {
    "vi": {
        "unassigned": "Chưa phân công",
        "sheet_overview": "Tổng quan", "sheet_by_member": "Theo nhân sự",
        "sheet_by_day": "Theo ngày", "sheet_by_month": "Theo tháng",
        "sheet_detail": "Chi tiết", "sheet_detail_tasks": "Chi tiết công việc",
        "h_metric": "Chỉ số", "h_value": "Giá trị",
        "total_tasks": "Tổng công việc", "done": "Hoàn thành", "doing": "Đang làm",
        "todo": "Chưa làm", "overdue_full": "Quá hạn (chưa hoàn thành)",
        "rate_pct": "Tỷ lệ hoàn thành (%)",
        "sec_by_member": "THEO NHÂN SỰ", "sec_by_priority": "THEO ĐỘ ƯU TIÊN",
        "h_member": "Nhân sự", "h_total": "Tổng việc", "h_done": "Hoàn thành",
        "h_doing": "Đang làm", "h_todo": "Chưa làm", "h_overdue": "Quá hạn",
        "h_rate": "Tỷ lệ %", "h_priority": "Độ ưu tiên", "h_id": "ID",
        "h_task": "Công việc", "h_desc": "Mô tả", "h_date": "Ngày",
        "h_status": "Trạng thái", "h_note": "Ghi chú", "h_completed_at": "Hoàn thành lúc",
        "h_day": "Ngày", "h_month": "Tháng", "yes": "Có",
        "daily_title": "BÁO CÁO CÔNG VIỆC NGÀY {date}",
        "period_title": "BÁO CÁO CÔNG VIỆC {period}",
        "exported_at": "Xuất lúc {ts} • Tổng hợp từ dữ liệu công việc thực tế",
        "exported_at_short": "Xuất lúc {ts}",
        "detail_day_title": "CHI TIẾT NGÀY {date}",
        "detail_period_title": "CHI TIẾT CÔNG VIỆC {period}",
        "detail_count_note": "{n} công việc • sắp xếp theo ngày và độ ưu tiên",
        "by_member_title": "KẾT QUẢ THEO NHÂN SỰ — {period}",
        "by_day_title": "CÔNG VIỆC THEO NGÀY — {period}",
        "by_month_title": "CÔNG VIỆC THEO THÁNG — {period}",
        "chart_day": "Tổng việc vs Hoàn thành theo ngày",
        "chart_month": "Tổng việc vs Hoàn thành theo tháng",
        "y_tasks": "Số công việc", "x_day": "Ngày trong tháng", "x_month": "Tháng trong năm",
        "year_label": "Năm {y}",
    },
    "en": {
        "unassigned": "Unassigned",
        "sheet_overview": "Overview", "sheet_by_member": "By member",
        "sheet_by_day": "By day", "sheet_by_month": "By month",
        "sheet_detail": "Details", "sheet_detail_tasks": "Task details",
        "h_metric": "Metric", "h_value": "Value",
        "total_tasks": "Total tasks", "done": "Done", "doing": "In progress",
        "todo": "To do", "overdue_full": "Overdue (not done)",
        "rate_pct": "Completion rate (%)",
        "sec_by_member": "BY MEMBER", "sec_by_priority": "BY PRIORITY",
        "h_member": "Member", "h_total": "Total", "h_done": "Done",
        "h_doing": "In progress", "h_todo": "To do", "h_overdue": "Overdue",
        "h_rate": "Rate %", "h_priority": "Priority", "h_id": "ID",
        "h_task": "Task", "h_desc": "Description", "h_date": "Date",
        "h_status": "Status", "h_note": "Note", "h_completed_at": "Completed at",
        "h_day": "Day", "h_month": "Month", "yes": "Yes",
        "daily_title": "DAILY TASK REPORT — {date}",
        "period_title": "TASK REPORT — {period}",
        "exported_at": "Exported {ts} • Compiled from actual task data",
        "exported_at_short": "Exported {ts}",
        "detail_day_title": "DETAILS — {date}",
        "detail_period_title": "TASK DETAILS — {period}",
        "detail_count_note": "{n} tasks • sorted by date and priority",
        "by_member_title": "RESULTS BY MEMBER — {period}",
        "by_day_title": "TASKS BY DAY — {period}",
        "by_month_title": "TASKS BY MONTH — {period}",
        "chart_day": "Total vs Done by day",
        "chart_month": "Total vs Done by month",
        "y_tasks": "Number of tasks", "x_day": "Day of month", "x_month": "Month of year",
        "year_label": "Year {y}",
    },
}


def strings(lang: str) -> dict:
    return R[norm_lang(lang)]


def date_label(iso: str, lang: str) -> str:
    y, m, d = iso.split("-")
    if norm_lang(lang) == "en":
        return f"{MONTH_FULL['en'][int(m) - 1]} {int(d)}, {y}"
    return f"{d}/{m}/{y}"


def month_label(ym: str, lang: str) -> str:
    y, m = ym.split("-")
    if norm_lang(lang) == "en":
        return f"{MONTH_FULL['en'][int(m) - 1]} {y}"
    return f"Tháng {int(m)}/{y}"
