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


class MemberIn(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    role: str = Field(default="", max_length=100)
    color: str = Field(default="#6366f1", max_length=20)


class MemberPatch(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=100)
    role: Optional[str] = Field(default=None, max_length=100)
    color: Optional[str] = Field(default=None, max_length=20)


class TaskIn(BaseModel):
    title: str = Field(min_length=1, max_length=300)
    description: str = ""
    member_id: Optional[int] = None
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
    work_date: Optional[str] = None
    priority: Optional[Priority] = None
    status: Optional[Status] = None
    note: Optional[str] = None

    @field_validator("work_date")
    @classmethod
    def validate_work_date(cls, v: Optional[str]) -> Optional[str]:
        return _check_date(v) if v is not None else v


class ArchiveIn(BaseModel):
    """Yêu cầu tạo & lưu báo cáo vào kho (folder data/reports)."""

    kind: Literal["ngay", "thang"]
    period: str
    format: Literal["xlsx", "csv"] = "xlsx"
