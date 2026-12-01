"""FastAPI app: API công việc, nhân sự, báo cáo + giao diện web tĩnh."""
from __future__ import annotations

import os
import re
from contextlib import asynccontextmanager
from datetime import date, datetime
from pathlib import Path
from typing import Optional

from fastapi import FastAPI, HTTPException, Query
from fastapi.responses import FileResponse, Response
from fastapi.staticfiles import StaticFiles

from . import reports
from . import seed as seed_module
from . import storage
from .database import db, init_db
from .models import MemberIn, MemberPatch, TaskIn, TaskPatch
from .storage_api import router as storage_router

STATIC_DIR = Path(__file__).resolve().parent / "static"
DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
MONTH_RE = re.compile(r"^\d{4}-\d{2}$")
XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    storage.ensure_dirs()
    if os.environ.get("QLCV_SEED", "1") != "0":
        seed_module.seed_if_empty()
    yield


app = FastAPI(title="Quản lý công việc hằng ngày", version="1.1.0", lifespan=lifespan)
app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")
app.include_router(storage_router)


def check_date(value: str) -> str:
    if not DATE_RE.match(value):
        raise HTTPException(400, "Ngày phải có dạng YYYY-MM-DD")
    try:
        date.fromisoformat(value)
    except ValueError:
        raise HTTPException(400, "Ngày không hợp lệ")
    return value


def check_month(value: str) -> str:
    if not MONTH_RE.match(value) or not 1 <= int(value[5:7]) <= 12:
        raise HTTPException(400, "Tháng phải có dạng YYYY-MM hợp lệ")
    return value


def now_iso() -> str:
    return datetime.now().isoformat(timespec="seconds")


# ---------------------------------------------------------------------------
# Giao diện
# ---------------------------------------------------------------------------


@app.get("/", include_in_schema=False)
def index():
    return FileResponse(STATIC_DIR / "index.html")


@app.get("/api/meta")
def meta():
    return {
        "today": date.today().isoformat(),
        "statuses": reports.STATUS_LABELS,
        "priorities": reports.PRIORITY_LABELS,
    }


# ---------------------------------------------------------------------------
# Nhân sự
# ---------------------------------------------------------------------------


@app.get("/api/members")
def list_members():
    with db() as conn:
        rows = conn.execute("SELECT * FROM members ORDER BY name").fetchall()
    return [dict(r) for r in rows]


@app.post("/api/members", status_code=201)
def create_member(payload: MemberIn):
    with db() as conn:
        cur = conn.execute(
            "INSERT INTO members(name, role, color) VALUES (?, ?, ?)",
            (payload.name.strip(), payload.role.strip(), payload.color),
        )
        row = conn.execute("SELECT * FROM members WHERE id = ?", (cur.lastrowid,)).fetchone()
    return dict(row)


@app.put("/api/members/{member_id}")
def update_member(member_id: int, payload: MemberPatch):
    data = payload.model_dump(exclude_unset=True)
    if not data:
        raise HTTPException(400, "Không có trường nào để cập nhật")
    with db() as conn:
        if not conn.execute("SELECT 1 FROM members WHERE id = ?", (member_id,)).fetchone():
            raise HTTPException(404, "Không tìm thấy nhân sự")
        sets = ", ".join(f"{k} = ?" for k in data)
        conn.execute(f"UPDATE members SET {sets} WHERE id = ?", [*data.values(), member_id])
        row = conn.execute("SELECT * FROM members WHERE id = ?", (member_id,)).fetchone()
    return dict(row)


@app.delete("/api/members/{member_id}")
def delete_member(member_id: int):
    with db() as conn:
        if not conn.execute("SELECT 1 FROM members WHERE id = ?", (member_id,)).fetchone():
            raise HTTPException(404, "Không tìm thấy nhân sự")
        conn.execute("DELETE FROM members WHERE id = ?", (member_id,))
    return {"ok": True}


# ---------------------------------------------------------------------------
# Công việc
# ---------------------------------------------------------------------------


@app.get("/api/tasks")
def list_tasks(
    date_: Optional[str] = Query(None, alias="date"),
    month: Optional[str] = None,
    member_id: Optional[int] = None,
    status: Optional[str] = None,
    q: Optional[str] = None,
):
    where, params = [], []
    if date_:
        where.append("t.work_date = ?")
        params.append(check_date(date_))
    if month:
        where.append("substr(t.work_date, 1, 7) = ?")
        params.append(check_month(month))
    if member_id is not None:
        where.append("t.member_id = ?")
        params.append(member_id)
    if status:
        if status not in reports.STATUS_LABELS:
            raise HTTPException(400, "Trạng thái không hợp lệ")
        where.append("t.status = ?")
        params.append(status)
    if q:
        where.append("(t.title LIKE ? OR t.description LIKE ?)")
        params += [f"%{q}%", f"%{q}%"]

    sql = reports.BASE_SELECT
    if where:
        sql += " WHERE " + " AND ".join(where)
    sql += reports.ORDER_BY
    with db() as conn:
        rows = conn.execute(sql, params).fetchall()
    return [reports.row_to_task(r) for r in rows]


def _ensure_member_exists(conn, member_id: Optional[int]) -> None:
    if member_id is not None and not conn.execute(
        "SELECT 1 FROM members WHERE id = ?", (member_id,)
    ).fetchone():
        raise HTTPException(400, "Nhân sự không tồn tại")


@app.get("/api/tasks/{task_id}")
def get_task(task_id: int):
    with db() as conn:
        task = reports.fetch_task(conn, task_id)
    if not task:
        raise HTTPException(404, "Không tìm thấy công việc")
    return task


@app.post("/api/tasks", status_code=201)
def create_task(payload: TaskIn):
    now = now_iso()
    completed_at = now if payload.status == "hoan_thanh" else None
    with db() as conn:
        _ensure_member_exists(conn, payload.member_id)
        cur = conn.execute(
            """INSERT INTO tasks
               (title, description, member_id, work_date, priority, status,
                note, created_at, updated_at, completed_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (
                payload.title.strip(), payload.description, payload.member_id,
                payload.work_date, payload.priority, payload.status, payload.note,
                now, now, completed_at,
            ),
        )
        return reports.fetch_task(conn, cur.lastrowid)


@app.put("/api/tasks/{task_id}")
def update_task(task_id: int, payload: TaskPatch):
    data = payload.model_dump(exclude_unset=True)
    if not data:
        raise HTTPException(400, "Không có trường nào để cập nhật")
    with db() as conn:
        row = conn.execute("SELECT * FROM tasks WHERE id = ?", (task_id,)).fetchone()
        if not row:
            raise HTTPException(404, "Không tìm thấy công việc")
        if "member_id" in data:
            _ensure_member_exists(conn, data["member_id"])
        if "status" in data:
            if data["status"] == "hoan_thanh":
                data["completed_at"] = row["completed_at"] or now_iso()
            else:
                data["completed_at"] = None
        data["updated_at"] = now_iso()
        sets = ", ".join(f"{k} = ?" for k in data)
        conn.execute(f"UPDATE tasks SET {sets} WHERE id = ?", [*data.values(), task_id])
        return reports.fetch_task(conn, task_id)


@app.delete("/api/tasks/{task_id}")
def delete_task(task_id: int):
    with db() as conn:
        if not conn.execute("SELECT 1 FROM tasks WHERE id = ?", (task_id,)).fetchone():
            raise HTTPException(404, "Không tìm thấy công việc")
        conn.execute("DELETE FROM tasks WHERE id = ?", (task_id,))
    return {"ok": True}


# ---------------------------------------------------------------------------
# Báo cáo
# ---------------------------------------------------------------------------


@app.get("/api/reports/daily")
def daily_report(date_: str = Query(..., alias="date")):
    check_date(date_)
    with db() as conn:
        return reports.build_daily_report(conn, date_)


@app.get("/api/reports/monthly")
def monthly_report(month: str = Query(...)):
    check_month(month)
    with db() as conn:
        return reports.build_monthly_report(conn, month)


def _export_response(content: bytes, filename: str, mime: str) -> Response:
    """Trả file tải về, đồng thời tự lưu một bản vào kho báo cáo (data/reports)."""
    try:
        storage.save_report(filename, content)
    except OSError:
        pass  # kho lỗi ghi đĩa thì vẫn cho tải báo cáo bình thường
    return Response(
        content,
        media_type=mime,
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@app.get("/api/reports/daily.xlsx")
def daily_xlsx(date_: str = Query(..., alias="date")):
    check_date(date_)
    with db() as conn:
        rep = reports.build_daily_report(conn, date_)
    return _export_response(
        reports.daily_to_xlsx(rep).getvalue(), f"bao-cao-ngay-{date_}.xlsx", XLSX_MIME
    )


@app.get("/api/reports/monthly.xlsx")
def monthly_xlsx(month: str = Query(...)):
    check_month(month)
    with db() as conn:
        rep = reports.build_monthly_report(conn, month)
    return _export_response(
        reports.monthly_to_xlsx(rep).getvalue(), f"bao-cao-thang-{month}.xlsx", XLSX_MIME
    )


@app.get("/api/reports/daily.csv")
def daily_csv(date_: str = Query(..., alias="date")):
    check_date(date_)
    with db() as conn:
        rep = reports.build_daily_report(conn, date_)
    return _export_response(
        reports.tasks_to_csv(rep["tasks"], include_date=False).encode("utf-8-sig"),
        f"bao-cao-ngay-{date_}.csv", "text/csv; charset=utf-8",
    )


@app.get("/api/reports/monthly.csv")
def monthly_csv(month: str = Query(...)):
    check_month(month)
    with db() as conn:
        rep = reports.build_monthly_report(conn, month)
    return _export_response(
        reports.tasks_to_csv(rep["tasks"], include_date=True).encode("utf-8-sig"),
        f"bao-cao-thang-{month}.csv", "text/csv; charset=utf-8",
    )
