"""Lưu trữ dữ liệu: backup/khôi phục SQLite, kho báo cáo (folder con), xuất/nhập JSON.

Thư mục dữ liệu (cạnh file tasks.db):
  data/backups/        — các bản sao lưu .db
  data/reports/ngay/   — báo cáo ngày
  data/reports/thang/  — báo cáo tháng
  data/reports/nam/    — báo cáo năm
"""
from __future__ import annotations

import re
import sqlite3
from datetime import date, datetime
from pathlib import Path

from .database import DB_PATH, get_conn

DATA_DIR = DB_PATH.parent
BACKUP_DIR = DATA_DIR / "backups"
REPORTS_DIR = DATA_DIR / "reports"
REPORT_KINDS = ("ngay", "thang", "nam")

BACKUP_RE = re.compile(r"^qlcv-\d{8}-\d{6}-\d{6}\.db$")
NGAY_RE = re.compile(r"^bao-cao-ngay-(\d{4}-\d{2}-\d{2})\.(xlsx|csv)$")
THANG_RE = re.compile(r"^bao-cao-thang-(\d{4}-\d{2})\.(xlsx|csv)$")
NAM_RE = re.compile(r"^bao-cao-nam-(\d{4})\.(xlsx|csv)$")

VALID_STATUS = ("chua_lam", "dang_lam", "hoan_thanh")
VALID_PRIORITY = ("thap", "trung_binh", "cao")


def ensure_dirs() -> None:
    BACKUP_DIR.mkdir(parents=True, exist_ok=True)
    REPORTS_DIR.mkdir(parents=True, exist_ok=True)
    for kind in REPORT_KINDS:
        (REPORTS_DIR / kind).mkdir(parents=True, exist_ok=True)
    _migrate_legacy_reports()


def _migrate_legacy_reports() -> None:
    """Chuyển file báo cáo cũ (nằm thẳng trong reports/) vào folder con."""
    for p in list(REPORTS_DIR.iterdir()):
        if p.is_file():
            info = _report_info(p)
            if info:
                target = REPORTS_DIR / info["kind"] / p.name
                if not target.exists():
                    p.rename(target)


def _now() -> str:
    return datetime.now().isoformat(timespec="seconds")


def _file_meta(path: Path) -> dict:
    st = path.stat()
    return {
        "name": path.name,
        "size": st.st_size,
        "created_at": datetime.fromtimestamp(st.st_mtime).isoformat(timespec="seconds"),
    }


# ---------------------------------------------------------------------------
# Backup / khôi phục SQLite
# ---------------------------------------------------------------------------


def create_backup() -> dict:
    ensure_dirs()
    # %f = microsecond: chống trùng tên khi tạo nhiều backup trong cùng 1 giây
    name = f"qlcv-{datetime.now():%Y%m%d-%H%M%S-%f}.db"
    dest_path = BACKUP_DIR / name
    src = get_conn()
    try:
        dest = sqlite3.connect(dest_path)
        try:
            src.backup(dest)
        finally:
            dest.close()
    finally:
        src.close()
    return _file_meta(dest_path)


def list_backups() -> list[dict]:
    ensure_dirs()
    files = [p for p in BACKUP_DIR.glob("qlcv-*.db") if BACKUP_RE.match(p.name)]
    return [_file_meta(p) for p in sorted(files, key=lambda p: p.name, reverse=True)]


def backup_path(name: str) -> Path:
    if not BACKUP_RE.match(name):
        raise ValueError("Tên bản sao lưu không hợp lệ")
    p = BACKUP_DIR / name
    if not p.is_file():
        raise FileNotFoundError("Không tìm thấy bản sao lưu")
    return p


def restore_backup(name: str) -> dict:
    path = backup_path(name)
    safety = create_backup()
    src = sqlite3.connect(path)
    dest = sqlite3.connect(DB_PATH)
    try:
        src.backup(dest)
    finally:
        dest.close()
        src.close()
    return {"ok": True, "restored_from": name, "safety_backup": safety["name"]}


def delete_backup(name: str) -> None:
    backup_path(name).unlink()


# ---------------------------------------------------------------------------
# Kho báo cáo — folder con theo loại + link tải
# ---------------------------------------------------------------------------


def _kind_of(name: str) -> str | None:
    if NGAY_RE.match(name):
        return "ngay"
    if THANG_RE.match(name):
        return "thang"
    if NAM_RE.match(name):
        return "nam"
    return None


def _report_info(path: Path) -> dict | None:
    kind = _kind_of(path.name)
    if not kind:
        return None
    if kind == "ngay":
        period, fmt = NGAY_RE.match(path.name).groups()
    elif kind == "thang":
        period, fmt = THANG_RE.match(path.name).groups()
    else:
        period, fmt = NAM_RE.match(path.name).groups()
    meta = _file_meta(path)
    meta.update(kind=kind, period=period, format=fmt,
                folder=kind, url=f"/api/reports/archive/{path.name}")
    return meta


def save_report(filename: str, content: bytes) -> dict:
    kind = _kind_of(filename)
    if not kind:
        raise ValueError("Tên file báo cáo không hợp lệ")
    ensure_dirs()
    path = REPORTS_DIR / kind / filename
    path.write_bytes(content)
    return _report_info(path)


def list_reports() -> list[dict]:
    ensure_dirs()
    out = []
    for kind in REPORT_KINDS:
        folder = REPORTS_DIR / kind
        if folder.is_dir():
            for p in folder.iterdir():
                if p.is_file():
                    info = _report_info(p)
                    if info:
                        out.append(info)
    out.sort(key=lambda r: r["created_at"], reverse=True)
    return out


def report_path(name: str) -> Path:
    kind = _kind_of(name)
    if not kind:
        raise ValueError("Tên file báo cáo không hợp lệ")
    p = REPORTS_DIR / kind / name
    if p.is_file():
        return p
    legacy = REPORTS_DIR / name  # tương thích file cũ chưa migrate
    if legacy.is_file():
        return legacy
    raise FileNotFoundError("Không tìm thấy file báo cáo")


def delete_report(name: str) -> None:
    report_path(name).unlink()


# ---------------------------------------------------------------------------
# Thống kê lưu trữ + xuất/nhập toàn bộ dữ liệu (JSON)
# ---------------------------------------------------------------------------


def storage_stats(conn) -> dict:
    ensure_dirs()
    backups = list_backups()
    reports_ = list_reports()
    db_size = DB_PATH.stat().st_size if DB_PATH.exists() else 0
    return {
        "data_dir": str(DATA_DIR),
        "db_path": str(DB_PATH),
        "db_size": db_size,
        "members": conn.execute("SELECT COUNT(*) AS c FROM members").fetchone()["c"],
        "tasks": conn.execute("SELECT COUNT(*) AS c FROM tasks").fetchone()["c"],
        "plans": conn.execute("SELECT COUNT(*) AS c FROM plans").fetchone()["c"],
        "users": conn.execute("SELECT COUNT(*) AS c FROM users").fetchone()["c"],
        "backup_count": len(backups),
        "backup_size": sum(b["size"] for b in backups),
        "report_count": len(reports_),
        "report_size": sum(r["size"] for r in reports_),
        "last_backup": backups[0]["created_at"] if backups else None,
    }


def export_data(conn) -> dict:
    return {
        "app": "quan-ly-cong-viec",
        "version": 2,
        "exported_at": _now(),
        "members": [dict(r) for r in conn.execute("SELECT * FROM members ORDER BY id")],
        "plans": [dict(r) for r in conn.execute("SELECT * FROM plans ORDER BY id")],
        "tasks": [dict(r) for r in conn.execute("SELECT * FROM tasks ORDER BY id")],
    }


def import_data(conn, payload: dict) -> dict:
    """Nhập dữ liệu JSON — THAY THẾ toàn bộ dữ liệu hiện tại (validate trước khi ghi)."""
    if not isinstance(payload, dict) or "members" not in payload or "tasks" not in payload:
        raise ValueError("File JSON phải có khóa 'members' và 'tasks' (định dạng xuất từ ứng dụng)")
    members, tasks = payload["members"], payload["tasks"]
    plans = payload.get("plans", [])
    if not isinstance(members, list) or not isinstance(tasks, list) or not isinstance(plans, list):
        raise ValueError("'members', 'plans' và 'tasks' phải là danh sách")

    for m in members:
        if not isinstance(m, dict) or not m.get("name"):
            raise ValueError("Mỗi nhân sự phải có trường 'name'")
    for p in plans:
        if not isinstance(p, dict) or not p.get("name") or not p.get("start_date") or not p.get("end_date"):
            raise ValueError("Mỗi kế hoạch phải có 'name', 'start_date', 'end_date'")
    for t in tasks:
        if not isinstance(t, dict) or not t.get("title") or not t.get("work_date"):
            raise ValueError("Mỗi công việc phải có 'title' và 'work_date'")
        try:
            date.fromisoformat(t["work_date"])
        except (ValueError, TypeError):
            raise ValueError(f"Ngày không hợp lệ: {t.get('work_date')!r}")
        if t.get("status", "chua_lam") not in VALID_STATUS:
            raise ValueError(f"Trạng thái không hợp lệ: {t.get('status')!r}")
        if t.get("priority", "trung_binh") not in VALID_PRIORITY:
            raise ValueError(f"Độ ưu tiên không hợp lệ: {t.get('priority')!r}")

    conn.execute("DELETE FROM tasks")
    conn.execute("DELETE FROM plans")
    conn.execute("DELETE FROM members")
    conn.execute("DELETE FROM sqlite_sequence WHERE name IN ('tasks', 'members', 'plans')")
    try:
        for m in members:
            conn.execute(
                "INSERT INTO members(id, name, role, color, created_at) VALUES (?, ?, ?, ?, ?)",
                (m.get("id"), m["name"], m.get("role", ""), m.get("color", "#2563eb"),
                 m.get("created_at") or _now()),
            )
        for p in plans:
            conn.execute(
                """INSERT INTO plans(id, name, description, owner_id, start_date, end_date, color, created_at, updated_at)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                (p.get("id"), p["name"], p.get("description", ""), p.get("owner_id"),
                 p["start_date"], p["end_date"], p.get("color", "#2563eb"),
                 p.get("created_at") or _now(), p.get("updated_at") or _now()),
            )
        for t in tasks:
            conn.execute(
                """INSERT INTO tasks
                   (id, title, description, member_id, plan_id, work_date, priority, status,
                    note, created_at, updated_at, completed_at)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                (t.get("id"), t["title"], t.get("description", ""), t.get("member_id"),
                 t.get("plan_id"), t["work_date"], t.get("priority", "trung_binh"),
                 t.get("status", "chua_lam"), t.get("note", ""), t.get("created_at") or _now(),
                 t.get("updated_at") or _now(), t.get("completed_at")),
            )
    except sqlite3.IntegrityError as exc:
        raise ValueError(f"Dữ liệu tham chiếu không hợp lệ (member_id/plan_id?): {exc}") from exc
    return {"ok": True, "members": len(members), "plans": len(plans), "tasks": len(tasks)}
