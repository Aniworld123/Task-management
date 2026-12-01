"""Kết nối và khởi tạo cơ sở dữ liệu SQLite."""
from __future__ import annotations

import os
import sqlite3
from contextlib import contextmanager
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
DB_PATH = Path(os.environ.get("QLCV_DB_PATH", ROOT_DIR / "data" / "tasks.db"))

SCHEMA = """
CREATE TABLE IF NOT EXISTS members (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    name        TEXT NOT NULL,
    role        TEXT NOT NULL DEFAULT '',
    color       TEXT NOT NULL DEFAULT '#6366f1',
    created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS tasks (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    title        TEXT NOT NULL,
    description  TEXT NOT NULL DEFAULT '',
    member_id    INTEGER REFERENCES members(id) ON DELETE SET NULL,
    work_date    TEXT NOT NULL,              -- ngày thực hiện, dạng YYYY-MM-DD
    priority     TEXT NOT NULL DEFAULT 'trung_binh'
                 CHECK (priority IN ('thap', 'trung_binh', 'cao')),
    status       TEXT NOT NULL DEFAULT 'chua_lam'
                 CHECK (status IN ('chua_lam', 'dang_lam', 'hoan_thanh')),
    note         TEXT NOT NULL DEFAULT '',
    created_at   TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at   TEXT NOT NULL DEFAULT (datetime('now')),
    completed_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_tasks_date   ON tasks(work_date);
CREATE INDEX IF NOT EXISTS idx_tasks_member ON tasks(member_id);
CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status);
"""


def get_conn() -> sqlite3.Connection:
    """Mỗi request dùng một kết nối riêng (an toàn với threadpool của FastAPI)."""
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


@contextmanager
def db():
    conn = get_conn()
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def init_db() -> None:
    with db() as conn:
        conn.executescript(SCHEMA)
