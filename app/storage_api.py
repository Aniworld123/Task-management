"""API lưu trữ dữ liệu & kho báo cáo (router gắn vào app chính)."""
from __future__ import annotations

import json
import re
from datetime import date, datetime

from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse, Response

from . import reports, storage
from .database import db
from .models import ArchiveIn

router = APIRouter(prefix="/api", tags=["Lưu trữ & Kho báo cáo"])
XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"


def _backup_or_http(name: str):
    try:
        return storage.backup_path(name)
    except ValueError:
        raise HTTPException(400, "Tên bản sao lưu không hợp lệ")
    except FileNotFoundError:
        raise HTTPException(404, "Không tìm thấy bản sao lưu")


def _report_or_http(name: str):
    try:
        return storage.report_path(name)
    except ValueError:
        raise HTTPException(400, "Tên file báo cáo không hợp lệ")
    except FileNotFoundError:
        raise HTTPException(404, "Không tìm thấy file báo cáo")


# ---------------------------------------------------------------------------
# Thống kê & backup
# ---------------------------------------------------------------------------


@router.get("/storage")
def storage_stats():
    with db() as conn:
        return storage.storage_stats(conn)


@router.post("/backups", status_code=201)
def create_backup():
    return storage.create_backup()


@router.get("/backups")
def list_backups():
    return storage.list_backups()


@router.get("/backups/{name}")
def download_backup(name: str):
    return FileResponse(_backup_or_http(name), media_type="application/octet-stream", filename=name)


@router.post("/backups/{name}/restore")
def restore_backup(name: str):
    _backup_or_http(name)
    return storage.restore_backup(name)


@router.delete("/backups/{name}")
def delete_backup(name: str):
    _backup_or_http(name)
    storage.delete_backup(name)
    return {"ok": True}


# ---------------------------------------------------------------------------
# Xuất / nhập toàn bộ dữ liệu (JSON)
# ---------------------------------------------------------------------------


@router.get("/data/export")
def export_data():
    with db() as conn:
        data = storage.export_data(conn)
    filename = f"qlcv-data-{datetime.now():%Y%m%d-%H%M%S}.json"
    return Response(
        json.dumps(data, ensure_ascii=False, indent=2).encode("utf-8"),
        media_type="application/json",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.post("/data/import")
def import_data(payload: dict):
    try:
        with db() as conn:
            return storage.import_data(conn, payload)
    except ValueError as exc:
        raise HTTPException(400, str(exc))


# ---------------------------------------------------------------------------
# Kho báo cáo — folder file + link tải trực tiếp
# ---------------------------------------------------------------------------


@router.get("/reports/archive")
def list_archive():
    return {"folder": str(storage.REPORTS_DIR), "files": storage.list_reports()}


@router.post("/reports/archive", status_code=201)
def create_archive(payload: ArchiveIn):
    kind, period, fmt, lang = payload.kind, payload.period, payload.format, payload.lang
    try:
        if kind == "ngay":
            if not re.match(r"^\d{4}-\d{2}-\d{2}$", period):
                raise ValueError
            date.fromisoformat(period)
            with db() as conn:
                rep = reports.build_daily_report(conn, period, lang)
            name = f"bao-cao-ngay-{period}.{fmt}"
            content = (reports.daily_to_xlsx(rep).getvalue() if fmt == "xlsx"
                       else reports.tasks_to_csv(rep["tasks"], include_date=False, lang=lang).encode("utf-8-sig"))
        elif kind == "thang":
            if not re.match(r"^\d{4}-\d{2}$", period) or not 1 <= int(period[5:7]) <= 12:
                raise ValueError
            with db() as conn:
                rep = reports.build_monthly_report(conn, period, lang)
            name = f"bao-cao-thang-{period}.{fmt}"
            content = (reports.monthly_to_xlsx(rep).getvalue() if fmt == "xlsx"
                       else reports.tasks_to_csv(rep["tasks"], include_date=True, lang=lang).encode("utf-8-sig"))
        else:  # nam
            if not re.match(r"^\d{4}$", period) or not 1900 <= int(period) <= 2200:
                raise ValueError
            with db() as conn:
                rep = reports.build_yearly_report(conn, period, lang)
            name = f"bao-cao-nam-{period}.{fmt}"
            content = (reports.yearly_to_xlsx(rep).getvalue() if fmt == "xlsx"
                       else reports.tasks_to_csv(rep["tasks"], include_date=True, lang=lang).encode("utf-8-sig"))
    except ValueError:
        raise HTTPException(400, "Kỳ báo cáo không hợp lệ (ngày YYYY-MM-DD, tháng YYYY-MM, năm YYYY)")
    return storage.save_report(name, content)


@router.get("/reports/archive/{name}")
def download_archive(name: str):
    path = _report_or_http(name)
    mime = XLSX_MIME if name.endswith(".xlsx") else "text/csv; charset=utf-8"
    return FileResponse(path, media_type=mime, filename=name)


@router.delete("/reports/archive/{name}")
def delete_archive(name: str):
    _report_or_http(name)
    storage.delete_report(name)
    return {"ok": True}
