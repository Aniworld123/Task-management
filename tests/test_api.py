"""Kiểm thử API & báo cáo bằng FastAPI TestClient.

Dùng database tạm + tắt seed để không đụng dữ liệu thật.
Chạy: python -m pytest -q
"""
import io
import os
import sys
import tempfile
from pathlib import Path

# Đặt biến môi trường TRƯỚC khi import app
_TMP = tempfile.mkdtemp(prefix="qlcv-test-")
os.environ["QLCV_DB_PATH"] = str(Path(_TMP) / "test.db")
os.environ["QLCV_SEED"] = "0"

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from openpyxl import load_workbook  # noqa: E402

from app.main import app  # noqa: E402

D = "2030-05-15"   # ngày cô lập cho test báo cáo ngày
M = "2030-06"      # tháng cô lập cho test báo cáo tháng


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c


@pytest.fixture(scope="module")
def member_id(client):
    r = client.post("/api/members", json={"name": "Nguyễn Test", "role": "QA"})
    assert r.status_code == 201
    return r.json()["id"]


def test_meta(client):
    r = client.get("/api/meta")
    assert r.status_code == 200
    body = r.json()
    assert "today" in body and "statuses" in body


def test_create_and_get_task(client, member_id):
    r = client.post("/api/tasks", json={
        "title": "Việc kiểm thử", "member_id": member_id,
        "work_date": "2030-07-01", "priority": "cao",
    })
    assert r.status_code == 201
    t = r.json()
    assert t["status"] == "chua_lam"
    assert t["member_name"] == "Nguyễn Test"
    assert t["completed_at"] is None
    r2 = client.get(f"/api/tasks/{t['id']}")
    assert r2.status_code == 200
    assert r2.json()["title"] == "Việc kiểm thử"


def test_invalid_date_rejected(client):
    r = client.post("/api/tasks", json={"title": "X", "work_date": "01-12-2030"})
    assert r.status_code == 422
    r2 = client.get("/api/reports/daily?date=2030-13-99")
    assert r2.status_code == 400


def test_partial_update_keeps_other_fields(client, member_id):
    t = client.post("/api/tasks", json={
        "title": "Giữ nguyên tiêu đề", "work_date": "2030-07-02", "member_id": member_id,
    }).json()
    r = client.put(f"/api/tasks/{t['id']}", json={"note": "chỉ sửa ghi chú"})
    assert r.status_code == 200
    assert r.json()["title"] == "Giữ nguyên tiêu đề"
    assert r.json()["note"] == "chỉ sửa ghi chú"


def test_status_flow_completed_at(client, member_id):
    t = client.post("/api/tasks", json={
        "title": "Luồng trạng thái", "work_date": "2030-07-03", "member_id": member_id,
    }).json()
    r = client.put(f"/api/tasks/{t['id']}", json={"status": "hoan_thanh"})
    assert r.json()["completed_at"] is not None
    r2 = client.put(f"/api/tasks/{t['id']}", json={"status": "dang_lam"})
    assert r2.json()["completed_at"] is None


def test_overdue_flag(client, member_id):
    t = client.post("/api/tasks", json={
        "title": "Việc cũ chưa xong", "work_date": "2020-01-01", "member_id": member_id,
    }).json()
    assert t["overdue"] is True
    done = client.post("/api/tasks", json={
        "title": "Việc cũ đã xong", "work_date": "2020-01-01",
        "member_id": member_id, "status": "hoan_thanh",
    }).json()
    assert done["overdue"] is False


def test_daily_report_aggregation(client, member_id):
    client.post("/api/tasks", json={
        "title": "A", "work_date": D, "member_id": member_id, "status": "hoan_thanh",
    })
    client.post("/api/tasks", json={"title": "B", "work_date": D, "member_id": member_id})
    rep = client.get(f"/api/reports/daily?date={D}").json()
    assert rep["summary"]["total"] == 2
    assert rep["summary"]["hoan_thanh"] == 1
    assert rep["summary"]["ty_le"] == 50.0
    assert len(rep["by_member"]) == 1
    assert rep["by_member"][0]["name"] == "Nguyễn Test"


def test_monthly_report_structure(client, member_id):
    client.post("/api/tasks", json={"title": "C", "work_date": f"{M}-10", "member_id": member_id})
    client.post("/api/tasks", json={"title": "D", "work_date": f"{M}-20", "member_id": member_id})
    rep = client.get(f"/api/reports/monthly?month={M}").json()
    assert rep["days_in_month"] == 30
    assert len(rep["by_day"]) == 30
    assert rep["summary"]["total"] == 2
    assert rep["by_day"][9]["total"] == 1   # ngày 10
    assert rep["by_day"][19]["total"] == 1  # ngày 20
    assert {p["priority"] for p in rep["by_priority"]} == {"cao", "trung_binh", "thap"}


def test_daily_xlsx(client):
    r = client.get(f"/api/reports/daily.xlsx?date={D}")
    assert r.status_code == 200
    assert "spreadsheetml" in r.headers["content-type"]
    wb = load_workbook(io.BytesIO(r.content))
    assert wb.sheetnames == ["Tổng quan", "Chi tiết"]


def test_monthly_xlsx_with_chart(client):
    r = client.get(f"/api/reports/monthly.xlsx?month={M}")
    assert r.status_code == 200
    wb = load_workbook(io.BytesIO(r.content))
    assert wb.sheetnames == ["Tổng quan", "Theo nhân sự", "Theo ngày", "Chi tiết công việc"]
    assert len(wb["Theo ngày"]._charts) == 1


def test_csv_utf8_bom(client):
    r = client.get(f"/api/reports/daily.csv?date={D}")
    assert r.status_code == 200
    assert r.content.startswith(b"\xef\xbb\xbf")  # BOM cho Excel tiếng Việt
    text = r.content.decode("utf-8-sig")
    assert "Công việc" in text and "Trạng thái" in text


def test_delete_member_unassigns_tasks(client):
    m = client.post("/api/members", json={"name": "Sắp xóa"}).json()
    t = client.post("/api/tasks", json={
        "title": "Việc của người sắp xóa", "work_date": "2030-07-05", "member_id": m["id"],
    }).json()
    assert client.delete(f"/api/members/{m['id']}").status_code == 200
    t2 = client.get(f"/api/tasks/{t['id']}").json()
    assert t2["member_id"] is None
    assert t2["member_name"] == "Chưa phân công"


def test_delete_task(client):
    t = client.post("/api/tasks", json={"title": "Sẽ xóa", "work_date": "2030-07-06"}).json()
    assert client.delete(f"/api/tasks/{t['id']}").status_code == 200
    assert client.get(f"/api/tasks/{t['id']}").status_code == 404


# ===== Lưu trữ dữ liệu & kho báo cáo (v1.1) =====


def test_storage_stats(client):
    s = client.get("/api/storage").json()
    assert s["tasks"] > 0
    for key in ("db_size", "backup_count", "report_count", "data_dir"):
        assert key in s


def test_export_autosaves_to_archive(client):
    r = client.get(f"/api/reports/monthly.xlsx?month={M}")
    assert r.status_code == 200
    files = client.get("/api/reports/archive").json()["files"]
    assert any(f["name"] == f"bao-cao-thang-{M}.xlsx" for f in files)


def test_archive_create_download_delete(client):
    r = client.post("/api/reports/archive", json={"kind": "ngay", "period": D, "format": "csv"})
    assert r.status_code == 201
    info = r.json()
    assert info["kind"] == "ngay" and info["url"].endswith(".csv")
    dl = client.get(info["url"])
    assert dl.status_code == 200 and dl.content.startswith(b"\xef\xbb\xbf")
    assert client.delete(f"/api/reports/archive/{info['name']}").status_code == 200
    assert client.get(info["url"]).status_code == 404


def test_archive_invalid_period(client):
    r = client.post("/api/reports/archive", json={"kind": "thang", "period": "2030-99"})
    assert r.status_code == 400


def test_backup_create_list_download_delete(client):
    b = client.post("/api/backups")
    assert b.status_code == 201
    name = b.json()["name"]
    assert any(x["name"] == name for x in client.get("/api/backups").json())
    dl = client.get(f"/api/backups/{name}")
    assert dl.status_code == 200 and dl.content[:16] == b"SQLite format 3\x00"
    assert client.delete(f"/api/backups/{name}").status_code == 200


def test_backup_restore(client):
    name = client.post("/api/backups").json()["name"]
    t = client.post("/api/tasks", json={"title": "Tạo sau backup", "work_date": "2030-08-01"}).json()
    r = client.post(f"/api/backups/{name}/restore")
    assert r.status_code == 200 and r.json()["safety_backup"]
    assert client.get(f"/api/tasks/{t['id']}").status_code == 404  # đã quay về trạng thái backup
    for b in client.get("/api/backups").json():  # dọn backup của test
        client.delete(f"/api/backups/{b['name']}")


def test_path_traversal_blocked(client):
    assert client.get("/api/backups/evil.db").status_code == 400
    assert client.get("/api/reports/archive/evil.xlsx").status_code == 400


def test_data_export_import_roundtrip(client):
    data = client.get("/api/data/export").json()
    assert data["app"] == "quan-ly-cong-viec" and len(data["tasks"]) > 0
    before = client.get("/api/storage").json()["tasks"]
    r = client.post("/api/data/import", json=data)
    assert r.status_code == 200 and r.json()["tasks"] == before
    assert client.get("/api/storage").json()["tasks"] == before


def test_import_invalid_rejected_and_data_intact(client):
    assert client.post("/api/data/import", json={"foo": 1}).status_code == 400
    bad = {"members": [], "tasks": [{"title": "x", "work_date": "không-hợp-lệ"}]}
    assert client.post("/api/data/import", json=bad).status_code == 400
    assert client.get("/api/storage").json()["tasks"] > 0  # không bị xóa khi import lỗi
