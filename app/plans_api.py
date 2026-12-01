"""API Kế hoạch công việc (nhóm công việc theo khoảng ngày, dùng cho Gantt)."""
from __future__ import annotations

from datetime import date, datetime

from fastapi import APIRouter, HTTPException

from .database import db
from .models import PlanIn, PlanPatch

router = APIRouter(prefix="/api", tags=["Kế hoạch"])

PLAN_SELECT = """
SELECT p.*, m.name AS owner_name, m.color AS owner_color,
       (SELECT COUNT(*) FROM tasks t WHERE t.plan_id = p.id) AS total_tasks,
       (SELECT COUNT(*) FROM tasks t WHERE t.plan_id = p.id AND t.status = 'hoan_thanh') AS done_tasks
FROM plans p LEFT JOIN members m ON m.id = p.owner_id
"""


def _plan_dict(row) -> dict:
    d = dict(row)
    total, done = d["total_tasks"], d["done_tasks"]
    d["progress"] = round(done / total * 100, 1) if total else 0.0
    d["owner_name"] = d.get("owner_name") or "Chưa giao"
    d["owner_color"] = d.get("owner_color") or "#94a3b8"
    return d


def _get(conn, plan_id: int):
    row = conn.execute(PLAN_SELECT + " WHERE p.id = ?", (plan_id,)).fetchone()
    return _plan_dict(row) if row else None


def _valid_date(v: str) -> None:
    try:
        date.fromisoformat(v)
    except ValueError:
        raise HTTPException(400, "Ngày phải có dạng YYYY-MM-DD hợp lệ")


def _ensure_owner(conn, owner_id) -> None:
    if owner_id is not None and not conn.execute("SELECT 1 FROM members WHERE id = ?", (owner_id,)).fetchone():
        raise HTTPException(400, "Nhân sự phụ trách không tồn tại")


@router.get("/plans")
def list_plans():
    with db() as conn:
        rows = conn.execute(PLAN_SELECT + " ORDER BY p.start_date, p.id").fetchall()
    return [_plan_dict(r) for r in rows]


@router.get("/plans/{plan_id}")
def get_plan(plan_id: int):
    with db() as conn:
        p = _get(conn, plan_id)
    if not p:
        raise HTTPException(404, "Không tìm thấy kế hoạch")
    return p


@router.post("/plans", status_code=201)
def create_plan(payload: PlanIn):
    if payload.end_date < payload.start_date:
        raise HTTPException(400, "Ngày kết thúc phải sau hoặc bằng ngày bắt đầu")
    now = datetime.now().isoformat(timespec="seconds")
    with db() as conn:
        _ensure_owner(conn, payload.owner_id)
        cur = conn.execute(
            """INSERT INTO plans(name, description, owner_id, start_date, end_date, color, created_at, updated_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
            (payload.name.strip(), payload.description, payload.owner_id,
             payload.start_date, payload.end_date, payload.color, now, now),
        )
        return _get(conn, cur.lastrowid)


@router.put("/plans/{plan_id}")
def update_plan(plan_id: int, payload: PlanPatch):
    data = payload.model_dump(exclude_unset=True)
    if not data:
        raise HTTPException(400, "Không có trường nào để cập nhật")
    with db() as conn:
        row = conn.execute("SELECT * FROM plans WHERE id = ?", (plan_id,)).fetchone()
        if not row:
            raise HTTPException(404, "Không tìm thấy kế hoạch")
        merged = {**dict(row), **data}
        if merged["end_date"] < merged["start_date"]:
            raise HTTPException(400, "Ngày kết thúc phải sau hoặc bằng ngày bắt đầu")
        if "owner_id" in data:
            _ensure_owner(conn, data["owner_id"])
        data["updated_at"] = datetime.now().isoformat(timespec="seconds")
        sets = ", ".join(f"{k} = ?" for k in data)
        conn.execute(f"UPDATE plans SET {sets} WHERE id = ?", [*data.values(), plan_id])
        return _get(conn, plan_id)


@router.delete("/plans/{plan_id}")
def delete_plan(plan_id: int):
    with db() as conn:
        if not conn.execute("SELECT 1 FROM plans WHERE id = ?", (plan_id,)).fetchone():
            raise HTTPException(404, "Không tìm thấy kế hoạch")
        conn.execute("DELETE FROM plans WHERE id = ?", (plan_id,))
    return {"ok": True}
