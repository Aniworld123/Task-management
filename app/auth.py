"""Xác thực: băm mật khẩu (PBKDF2), session cookie, tiện ích người dùng."""
from __future__ import annotations

import hashlib
import hmac
import secrets
from datetime import datetime, timedelta

from .database import db

SESSION_COOKIE = "qlcv_session"
SESSION_DAYS = 7
ITERATIONS = 200_000


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, ITERATIONS)
    return salt.hex() + "$" + dk.hex()


def verify_password(password: str, stored: str) -> bool:
    try:
        salt_hex, dk_hex = stored.split("$")
        expected = bytes.fromhex(dk_hex)
        salt = bytes.fromhex(salt_hex)
    except (ValueError, AttributeError):
        return False
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, ITERATIONS)
    return hmac.compare_digest(dk, expected)


def _now() -> datetime:
    return datetime.now()


def create_session(user_id: int) -> str:
    token = secrets.token_urlsafe(32)
    expires = (_now() + timedelta(days=SESSION_DAYS)).isoformat(timespec="seconds")
    with db() as conn:
        conn.execute("DELETE FROM sessions WHERE expires_at < ?", (_now().isoformat(timespec="seconds"),))
        conn.execute(
            "INSERT INTO sessions(token, user_id, expires_at) VALUES (?, ?, ?)",
            (token, user_id, expires),
        )
    return token


def delete_session(token: str) -> None:
    with db() as conn:
        conn.execute("DELETE FROM sessions WHERE token = ?", (token,))


def user_from_token(token: str | None) -> dict | None:
    if not token:
        return None
    with db() as conn:
        row = conn.execute(
            """SELECT u.id, u.username, u.display_name, u.role
               FROM sessions s JOIN users u ON u.id = s.user_id
               WHERE s.token = ? AND s.expires_at > ?""",
            (token, _now().isoformat(timespec="seconds")),
        ).fetchone()
    return dict(row) if row else None


def public_user(row) -> dict:
    return {
        "id": row["id"], "username": row["username"],
        "display_name": row["display_name"] or row["username"],
        "role": row["role"], "created_at": row["created_at"],
    }
