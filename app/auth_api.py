"""API tài khoản: đăng ký / đăng nhập / đăng xuất, đổi mật khẩu, quản trị người dùng."""
from __future__ import annotations

import re

from fastapi import APIRouter, Depends, HTTPException, Request, Response

from . import auth
from .database import db
from .models import LoginIn, PasswordIn, RegisterIn, RoleIn, UserIn

router = APIRouter(prefix="/api", tags=["Tài khoản"])
USERNAME_RE = re.compile(r"^[a-zA-Z0-9._-]{3,30}$")


def _set_cookie(response: Response, token: str) -> None:
    response.set_cookie(
        auth.SESSION_COOKIE, token,
        max_age=auth.SESSION_DAYS * 86400, httponly=True, samesite="lax", path="/",
    )


def current_user(request: Request) -> dict | None:
    return auth.user_from_token(request.cookies.get(auth.SESSION_COOKIE))


def require_admin(request: Request) -> dict:
    u = current_user(request)
    if not u or u["role"] != "admin":
        raise HTTPException(403, "Chỉ quản trị viên mới được thao tác")
    return u


def _check_username(username: str) -> None:
    if not USERNAME_RE.match(username):
        raise HTTPException(400, "Tên đăng nhập 3–30 ký tự, chỉ chữ/số và . _ -")


@router.post("/auth/register", status_code=201)
def register(payload: RegisterIn, response: Response):
    _check_username(payload.username)
    with db() as conn:
        if conn.execute("SELECT 1 FROM users WHERE username = ?", (payload.username,)).fetchone():
            raise HTTPException(400, "Tên đăng nhập đã tồn tại")
        is_first = conn.execute("SELECT COUNT(*) AS c FROM users").fetchone()["c"] == 0
        role = "admin" if is_first else "member"
        cur = conn.execute(
            "INSERT INTO users(username, password_hash, display_name, role) VALUES (?, ?, ?, ?)",
            (payload.username, auth.hash_password(payload.password),
             payload.display_name.strip() or payload.username, role),
        )
        row = conn.execute("SELECT * FROM users WHERE id = ?", (cur.lastrowid,)).fetchone()
    _set_cookie(response, auth.create_session(row["id"]))
    return {**auth.public_user(row), "first_admin": is_first}


@router.post("/auth/login")
def login(payload: LoginIn, response: Response):
    with db() as conn:
        row = conn.execute("SELECT * FROM users WHERE username = ?", (payload.username,)).fetchone()
    if not row or not auth.verify_password(payload.password, row["password_hash"]):
        raise HTTPException(401, "Sai tên đăng nhập hoặc mật khẩu")
    _set_cookie(response, auth.create_session(row["id"]))
    return auth.public_user(row)


@router.post("/auth/logout")
def logout(request: Request, response: Response):
    token = request.cookies.get(auth.SESSION_COOKIE)
    if token:
        auth.delete_session(token)
    response.delete_cookie(auth.SESSION_COOKIE, path="/")
    return {"ok": True}


@router.get("/auth/me")
def me(request: Request):
    u = current_user(request)
    if not u:
        raise HTTPException(401, "Chưa đăng nhập")
    return u


@router.post("/auth/password")
def change_password(payload: PasswordIn, request: Request):
    u = current_user(request)
    if not u:
        raise HTTPException(401, "Chưa đăng nhập")
    with db() as conn:
        row = conn.execute("SELECT * FROM users WHERE id = ?", (u["id"],)).fetchone()
        if not auth.verify_password(payload.old_password, row["password_hash"]):
            raise HTTPException(400, "Mật khẩu hiện tại không đúng")
        conn.execute("UPDATE users SET password_hash = ? WHERE id = ?",
                     (auth.hash_password(payload.new_password), u["id"]))
    return {"ok": True}


# ---------------------------------------------------------------------------
# Quản trị người dùng (admin)
# ---------------------------------------------------------------------------


@router.get("/users")
def list_users(_: dict = Depends(require_admin)):
    with db() as conn:
        rows = conn.execute("SELECT * FROM users ORDER BY id").fetchall()
    return [auth.public_user(r) for r in rows]


@router.post("/users", status_code=201)
def create_user(payload: UserIn, _: dict = Depends(require_admin)):
    _check_username(payload.username)
    with db() as conn:
        if conn.execute("SELECT 1 FROM users WHERE username = ?", (payload.username,)).fetchone():
            raise HTTPException(400, "Tên đăng nhập đã tồn tại")
        cur = conn.execute(
            "INSERT INTO users(username, password_hash, display_name, role) VALUES (?, ?, ?, ?)",
            (payload.username, auth.hash_password(payload.password),
             payload.display_name.strip() or payload.username, payload.role),
        )
        row = conn.execute("SELECT * FROM users WHERE id = ?", (cur.lastrowid,)).fetchone()
    return auth.public_user(row)


@router.delete("/users/{user_id}")
def delete_user(user_id: int, admin: dict = Depends(require_admin)):
    if user_id == admin["id"]:
        raise HTTPException(400, "Không thể tự xóa tài khoản của mình")
    with db() as conn:
        if not conn.execute("SELECT 1 FROM users WHERE id = ?", (user_id,)).fetchone():
            raise HTTPException(404, "Không tìm thấy tài khoản")
        conn.execute("DELETE FROM users WHERE id = ?", (user_id,))
    return {"ok": True}


@router.put("/users/{user_id}/role")
def set_role(user_id: int, payload: RoleIn, admin: dict = Depends(require_admin)):
    if user_id == admin["id"]:
        raise HTTPException(400, "Không thể tự đổi quyền của mình")
    with db() as conn:
        if not conn.execute("SELECT 1 FROM users WHERE id = ?", (user_id,)).fetchone():
            raise HTTPException(404, "Không tìm thấy tài khoản")
        conn.execute("UPDATE users SET role = ? WHERE id = ?", (payload.role, user_id))
    return {"ok": True}
