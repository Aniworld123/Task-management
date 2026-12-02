"""FastAPI app v2: xác thực, công việc, kế hoạch, nhân sự, báo cáo ngày/tháng/năm, lưu trữ."""
from __future__ import annotations

import os
import re
from contextlib import asynccontextmanager
from datetime import date, datetime
from pathlib import Path
from typing import Optional

from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.responses import FileResponse, JSONResponse, Response
from fastapi.staticfiles import StaticFiles

from . import auth, reports
from . import seed as seed_module
from . import storage
from .auth_api import router as auth_router
from .database import db, init_db
from .models import MemberIn, MemberPatch, TaskIn, TaskPatch
from .plans_api import router as plans_router
from .storage_api import router as storage_router

STATIC_DIR = Path(__file__).resolve().parent / "static"
DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
MONTH_RE = re.compile(r"^\d{4}-\d{2}$")
YEAR_RE = re.compile(r"^\d{4}$")
XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    storage.ensure_dirs()
    if os.environ.get("QLCV_SEED", "1") != "0":
        seed_module.seed_if_empty()
        seed_module.seed_plans_if_empty()
    yield


app = FastAPI(title="Quản lý công việc", version="2.1.0", lifespan=lifespan)
app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")
app.include_router(auth_router)
app.include_router(plans_router)
app.include_router(storage_router)


@app.middleware("http")
async def auth_guard(request: Request, call_next):
    """Mọi /api/* (trừ /api/auth/*) đều yêu cầu đăng nhập."""
    path = request.url.path
    if path.startswith("/api/") and not path.startswith("/api/auth/"):
        user = auth.user_from_token(request.cookies.get(auth.SESSION_COOKIE))
        if not user:
            return JSONResponse({"detail": "Chưa đăng nhập. Vui lòng đăng nhập để tiếp tục."}, status_code=401)
        request.state.user = user
    return await call_next(request)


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


def check_year(value: str) -> str:
    if not YEAR_RE.match(value) or not 1900 <= int(value) <= 2200:
        raise HTTPException(400, "Năm phải có dạng YYYY hợp lệ")
    return value


def now_iso() -> str:
    return datetime.now().isoformat(timespec="seconds")


# ---------------------------------------------------------------------------
# Giao diện & meta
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
    year: Optional[str] = None,
    from_: Optional[str] = Query(None, alias="from"),
    to: Optional[str] = None,
    member_id: Optional[int] = None,
    plan_id: Optional[int] = None,
    status: Optional[str] = None,
    q: Optional[str] = None,
):
    where, params = [], []
    if date_:
        where.append("t.work_date = ?"); params.append(check_date(date_))
    if month:
        where.append("substr(t.work_date, 1, 7) = ?"); params.append(check_month(month))
    if year:
        where.append("substr(t.work_date, 1, 4) = ?"); params.append(check_year(year))
    if from_:
        where.append("t.work_date >= ?"); params.append(check_date(from_))
    if to:
        where.append("t.work_date <= ?"); params.append(check_date(to))
    if member_id is not None:
        where.append("t.member_id = ?"); params.append(member_id)
    if plan_id is not None:
        where.append("t.plan_id = ?"); params.append(plan_id)
    if status:
        if status not in reports.STATUS_LABELS:
            raise HTTPException(400, "Trạng thái không hợp lệ")
        where.append("t.status = ?"); params.append(status)
    if q:
        where.append("(t.title LIKE ? OR t.description LIKE ?)"); params += [f"%{q}%", f"%{q}%"]

    sql = reports.BASE_SELECT
    if where:
        sql += " WHERE " + " AND ".join(where)
    sql += reports.ORDER_BY
    with db() as conn:
        rows = conn.execute(sql, params).fetchall()
    return [reports.row_to_task(r) for r in rows]


def _ensure_member_exists(conn, member_id: Optional[int]) -> None:
    if member_id is not None and not conn.execute("SELECT 1 FROM members WHERE id = ?", (member_id,)).fetchone():
        raise HTTPException(400, "Nhân sự không tồn tại")


def _ensure_plan_exists(conn, plan_id: Optional[int]) -> None:
    if plan_id is not None and not conn.execute("SELECT 1 FROM plans WHERE id = ?", (plan_id,)).fetchone():
        raise HTTPException(400, "Kế hoạch không tồn tại")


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
        _ensure_plan_exists(conn, payload.plan_id)
        cur = conn.execute(
            """INSERT INTO tasks
               (title, description, member_id, plan_id, work_date, priority, status,
                note, created_at, updated_at, completed_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (payload.title.strip(), payload.description, payload.member_id, payload.plan_id,
             payload.work_date, payload.priority, payload.status, payload.note,
             now, now, completed_at),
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
        if "plan_id" in data:
            _ensure_plan_exists(conn, data["plan_id"])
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
# Báo cáo ngày / tháng / năm
# ---------------------------------------------------------------------------


@app.get("/api/reports/daily")
def daily_report(date_: str = Query(..., alias="date"), lang: str = "vi"):
    check_date(date_)
    with db() as conn:
        return reports.build_daily_report(conn, date_, lang)


@app.get("/api/reports/monthly")
def monthly_report(month: str = Query(...), lang: str = "vi"):
    check_month(month)
    with db() as conn:
        return reports.build_monthly_report(conn, month, lang)


@app.get("/api/reports/yearly")
def yearly_report(year: str = Query(...), lang: str = "vi"):
    check_year(year)
    with db() as conn:
        return reports.build_yearly_report(conn, year, lang)


def _export_response(content: bytes, filename: str, mime: str) -> Response:
    """Trả file tải về, đồng thời tự lưu vào kho báo cáo (folder con theo loại)."""
    try:
        storage.save_report(filename, content)
    except OSError:
        pass
    return Response(content, media_type=mime,
                    headers={"Content-Disposition": f'attachment; filename="{filename}"'})


@app.get("/api/reports/daily.xlsx")
def daily_xlsx(date_: str = Query(..., alias="date"), lang: str = "vi"):
    check_date(date_)
    with db() as conn:
        rep = reports.build_daily_report(conn, date_, lang)
    return _export_response(reports.daily_to_xlsx(rep).getvalue(), f"bao-cao-ngay-{date_}.xlsx", XLSX_MIME)


@app.get("/api/reports/monthly.xlsx")
def monthly_xlsx(month: str = Query(...), lang: str = "vi"):
    check_month(month)
    with db() as conn:
        rep = reports.build_monthly_report(conn, month, lang)
    return _export_response(reports.monthly_to_xlsx(rep).getvalue(), f"bao-cao-thang-{month}.xlsx", XLSX_MIME)


@app.get("/api/reports/yearly.xlsx")
def yearly_xlsx(year: str = Query(...), lang: str = "vi"):
    check_year(year)
    with db() as conn:
        rep = reports.build_yearly_report(conn, year, lang)
    return _export_response(reports.yearly_to_xlsx(rep).getvalue(), f"bao-cao-nam-{year}.xlsx", XLSX_MIME)


@app.get("/api/reports/daily.csv")
def daily_csv(date_: str = Query(..., alias="date"), lang: str = "vi"):
    check_date(date_)
    with db() as conn:
        rep = reports.build_daily_report(conn, date_, lang)
    return _export_response(reports.tasks_to_csv(rep["tasks"], include_date=False, lang=lang).encode("utf-8-sig"),
                            f"bao-cao-ngay-{date_}.csv", "text/csv; charset=utf-8")


@app.get("/api/reports/monthly.csv")
def monthly_csv(month: str = Query(...), lang: str = "vi"):
    check_month(month)
    with db() as conn:
        rep = reports.build_monthly_report(conn, month, lang)
    return _export_response(reports.tasks_to_csv(rep["tasks"], include_date=True, lang=lang).encode("utf-8-sig"),
                            f"bao-cao-thang-{month}.csv", "text/csv; charset=utf-8")


@app.get("/api/reports/yearly.csv")
def yearly_csv(year: str = Query(...), lang: str = "vi"):
    check_year(year)
    with db() as conn:
        rep = reports.build_yearly_report(conn, year, lang)
    return _export_response(reports.tasks_to_csv(rep["tasks"], include_date=True, lang=lang).encode("utf-8-sig"),
                            f"bao-cao-nam-{year}.csv", "text/csv; charset=utf-8")
