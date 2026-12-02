"""Pydantic schemas cho API."""
from __future__ import annotations

from datetime import date
from typing import Literal, Optional

from pydantic import BaseModel, Field, field_validator

Priority = Literal["thap", "trung_binh", "cao"]
Status = Literal["chua_lam", "dang_lam", "hoan_thanh"]


def _check_date(value: str) -> str:
    try:
        date.fromisoformat(value)
    except ValueError as exc:
        raise ValueError("Ngày phải có dạng YYYY-MM-DD hợp lệ") from exc
    return value


# ---------------------------------------------------------------------------
# Nhân sự
# ---------------------------------------------------------------------------


class MemberIn(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    role: str = Field(default="", max_length=100)
    color: str = Field(default="#2563eb", max_length=20)


class MemberPatch(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=100)
    role: Optional[str] = Field(default=None, max_length=100)
    color: Optional[str] = Field(default=None, max_length=20)


# ---------------------------------------------------------------------------
# Kế hoạch công việc
# ---------------------------------------------------------------------------


class PlanIn(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    description: str = ""
    owner_id: Optional[int] = None
    start_date: str
    end_date: str
    color: str = Field(default="#2563eb", max_length=20)

    @field_validator("start_date", "end_date")
    @classmethod
    def validate_dates(cls, v: str) -> str:
        return _check_date(v)


class PlanPatch(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=200)
    description: Optional[str] = None
    owner_id: Optional[int] = None
    start_date: Optional[str] = None
    end_date: Optional[str] = None
    color: Optional[str] = None

    @field_validator("start_date", "end_date")
    @classmethod
    def validate_dates(cls, v: Optional[str]) -> Optional[str]:
        return _check_date(v) if v is not None else v


# ---------------------------------------------------------------------------
# Công việc
# ---------------------------------------------------------------------------


class TaskIn(BaseModel):
    title: str = Field(min_length=1, max_length=300)
    description: str = ""
    member_id: Optional[int] = None
    plan_id: Optional[int] = None
    work_date: str
    priority: Priority = "trung_binh"
    status: Status = "chua_lam"
    note: str = ""

    @field_validator("work_date")
    @classmethod
    def validate_work_date(cls, v: str) -> str:
        return _check_date(v)


class TaskPatch(BaseModel):
    """Cập nhật từng phần — chỉ các trường được gửi lên mới thay đổi."""

    title: Optional[str] = Field(default=None, min_length=1, max_length=300)
    description: Optional[str] = None
    member_id: Optional[int] = None
    plan_id: Optional[int] = None
    work_date: Optional[str] = None
    priority: Optional[Priority] = None
    status: Optional[Status] = None
    note: Optional[str] = None

    @field_validator("work_date")
    @classmethod
    def validate_work_date(cls, v: Optional[str]) -> Optional[str]:
        return _check_date(v) if v is not None else v


# ---------------------------------------------------------------------------
# Kho báo cáo
# ---------------------------------------------------------------------------


class ArchiveIn(BaseModel):
    """Yêu cầu tạo & lưu báo cáo vào kho (folder con theo loại)."""

    kind: Literal["ngay", "thang", "nam"]
    period: str
    format: Literal["xlsx", "csv"] = "xlsx"
    lang: Literal["vi", "en"] = "vi"


# ---------------------------------------------------------------------------
# Tài khoản
# ---------------------------------------------------------------------------


class RegisterIn(BaseModel):
    username: str = Field(min_length=3, max_length=30)
    password: str = Field(min_length=6, max_length=128)
    display_name: str = Field(default="", max_length=100)


class LoginIn(BaseModel):
    username: str = Field(min_length=1, max_length=30)
    password: str = Field(min_length=1, max_length=128)


class PasswordIn(BaseModel):
    old_password: str = Field(min_length=1, max_length=128)
    new_password: str = Field(min_length=6, max_length=128)


class UserIn(BaseModel):
    username: str = Field(min_length=3, max_length=30)
    password: str = Field(min_length=6, max_length=128)
    display_name: str = Field(default="", max_length=100)
    role: Literal["admin", "member"] = "member"


class RoleIn(BaseModel):
    role: Literal["admin", "member"]
