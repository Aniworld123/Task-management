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
        # Tài khoản đầu tiên tự thành admin và được đăng nhập luôn (cookie)
        r = c.post("/api/auth/register",
                   json={"username": "admin", "password": "secret123", "display_name": "Quản trị"})
        assert r.status_code == 201 and r.json()["role"] == "admin"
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


# ===== v2.0: Tài khoản, Kế hoạch, Báo cáo năm, Folder con =====


def test_auth_required():
    with TestClient(app) as c:  # client mới, chưa đăng nhập
        assert c.get("/api/tasks").status_code == 401
        assert c.get("/api/reports/daily?date=2030-05-15").status_code == 401
        assert c.get("/api/auth/me").status_code == 401
        assert c.get("/").status_code == 200  # trang đăng nhập vẫn mở


def test_me(client):
    me = client.get("/api/auth/me").json()
    assert me["username"] == "admin" and me["role"] == "admin"


def test_account_lifecycle():
    with TestClient(app) as c:
        assert c.post("/api/auth/login", json={"username": "admin", "password": "secret123"}).status_code == 200
        r = c.post("/api/users", json={"username": "nhanvien", "password": "matkhau1",
                                       "display_name": "Nhân viên", "role": "member"})
        assert r.status_code == 201
        assert any(u["username"] == "nhanvien" for u in c.get("/api/users").json())
        uid = next(u["id"] for u in c.get("/api/users").json() if u["username"] == "nhanvien")
        assert c.put(f"/api/users/{uid}/role", json={"role": "admin"}).status_code == 200
        assert c.put(f"/api/users/{uid}/role", json={"role": "member"}).status_code == 200
    with TestClient(app) as c2:
        assert c2.post("/api/auth/login", json={"username": "nhanvien", "password": "sai"}).status_code == 401
        assert c2.post("/api/auth/login", json={"username": "nhanvien", "password": "matkhau1"}).status_code == 200
        assert c2.get("/api/auth/me").json()["role"] == "member"
        assert c2.get("/api/users").status_code == 403  # member không quản trị được
        assert c2.post("/api/tasks", json={"title": "Việc nhân viên", "work_date": "2030-09-01"}).status_code == 201
        # đổi mật khẩu
        assert c2.post("/api/auth/password", json={"old_password": "matkhau1", "new_password": "matkhau2"}).status_code == 200
        assert c2.post("/api/auth/logout").status_code == 200
        assert c2.get("/api/auth/me").status_code == 401
        assert c2.post("/api/auth/login", json={"username": "nhanvien", "password": "matkhau2"}).status_code == 200


def test_plans_crud_and_task_link(client, member_id):
    p = client.post("/api/plans", json={"name": "Kế hoạch test", "owner_id": member_id,
                                        "start_date": "2030-05-01", "end_date": "2030-05-31",
                                        "color": "#f97316"}).json()
    assert p["progress"] == 0.0 and p["owner_name"] == "Nguyễn Test"
    t = client.post("/api/tasks", json={"title": "Việc thuộc kế hoạch", "work_date": "2030-05-10",
                                        "plan_id": p["id"], "member_id": member_id, "status": "hoan_thanh"}).json()
    assert t["plan_name"] == "Kế hoạch test"
    p2 = client.get(f"/api/plans/{p['id']}").json()
    assert p2["total_tasks"] == 1 and p2["done_tasks"] == 1 and p2["progress"] == 100.0
    assert client.post("/api/plans", json={"name": "X", "start_date": "2030-05-31",
                                           "end_date": "2030-05-01"}).status_code == 400
    assert client.put(f"/api/plans/{p['id']}", json={"name": "Kế hoạch đổi tên"}).json()["name"] == "Kế hoạch đổi tên"
    assert client.delete(f"/api/plans/{p['id']}").status_code == 200
    assert client.get(f"/api/tasks/{t['id']}").json()["plan_id"] is None


def test_yearly_report(client, member_id):
    client.post("/api/tasks", json={"title": "Việc năm", "work_date": "2031-03-15",
                                    "member_id": member_id, "status": "hoan_thanh"})
    rep = client.get("/api/reports/yearly?year=2031").json()
    assert rep["year_label"] == "Năm 2031" and len(rep["by_month"]) == 12
    assert rep["by_month"][2]["total"] == 1 and rep["summary"]["total"] == 1
    r = client.get("/api/reports/yearly.xlsx?year=2031")
    assert r.status_code == 200
    wb = load_workbook(io.BytesIO(r.content))
    assert wb.sheetnames == ["Tổng quan", "Theo nhân sự", "Theo tháng", "Chi tiết công việc"]
    assert len(wb["Theo tháng"]._charts) == 1
    assert client.get("/api/reports/yearly?year=203").status_code == 400


def test_archive_yearly_and_subfolders(client):
    r = client.post("/api/reports/archive", json={"kind": "nam", "period": "2031", "format": "xlsx"})
    assert r.status_code == 201
    info = r.json()
    assert info["kind"] == "nam" and info["folder"] == "nam"
    files = client.get("/api/reports/archive").json()["files"]
    assert any(f["name"] == "bao-cao-nam-2031.xlsx" and f["folder"] == "nam" for f in files)
    assert client.get(info["url"]).status_code == 200
    assert client.delete(f"/api/reports/archive/{info['name']}").status_code == 200
    assert client.post("/api/reports/archive", json={"kind": "nam", "period": "20x1"}).status_code == 400


def test_json_roundtrip_with_plans(client, member_id):
    p = client.post("/api/plans", json={"name": "KH roundtrip", "start_date": "2031-01-01",
                                        "end_date": "2031-01-31"}).json()
    client.post("/api/tasks", json={"title": "Việc roundtrip", "work_date": "2031-01-15", "plan_id": p["id"]})
    data = client.get("/api/data/export").json()
    assert data["version"] == 2 and len(data["plans"]) >= 1
    before = client.get("/api/storage").json()
    r = client.post("/api/data/import", json=data).json()
    assert r["plans"] == before["plans"] and r["tasks"] == before["tasks"]


def test_migration_adds_plan_id_to_old_db(tmp_path):
    """DB cũ (tasks chưa có plan_id) phải được nâng cấp mà không mất dữ liệu."""
    import sqlite3
    from app.database import _migrate
    conn = sqlite3.connect(tmp_path / "old.db")
    conn.row_factory = sqlite3.Row
    conn.executescript("""
        CREATE TABLE members (id INTEGER PRIMARY KEY, name TEXT);
        CREATE TABLE plans (id INTEGER PRIMARY KEY, name TEXT, start_date TEXT, end_date TEXT);
        CREATE TABLE tasks (id INTEGER PRIMARY KEY, title TEXT, work_date TEXT,
                            status TEXT DEFAULT 'chua_lam', priority TEXT DEFAULT 'trung_binh');
        INSERT INTO tasks(title, work_date) VALUES ('việc cũ', '2026-01-01');
    """)
    conn.commit()
    _migrate(conn)
    conn.commit()
    cols = {r["name"] for r in conn.execute("PRAGMA table_info(tasks)")}
    assert "plan_id" in cols
    assert conn.execute("SELECT title FROM tasks").fetchone()["title"] == "việc cũ"
    conn.close()


# ===== v2.1: Song ngữ Việt / Anh =====


def test_english_daily_report(client, member_id):
    client.post("/api/tasks", json={"title": "EN task", "work_date": "2032-01-10", "member_id": member_id})
    client.post("/api/tasks", json={"title": "EN unassigned", "work_date": "2032-01-10"})
    rep = client.get("/api/reports/daily?date=2032-01-10&lang=en").json()
    assert rep["lang"] == "en"
    assert rep["date_label"] == "January 10, 2032"
    names = {g["name"] for g in rep["by_member"]}
    assert "Unassigned" in names
    un = next(t for t in rep["tasks"] if t["title"] == "EN unassigned")
    assert un["member_name"] == "Unassigned"
    # mặc định vẫn tiếng Việt
    vi = client.get("/api/reports/daily?date=2032-01-10").json()
    assert vi["date_label"] == "10/01/2032"
    assert any(g["name"] == "Chưa phân công" for g in vi["by_member"])


def test_english_monthly_yearly_labels(client):
    m = client.get("/api/reports/monthly?month=2032-01&lang=en").json()
    assert m["month_label"] == "January 2032"
    assert {p["label"] for p in m["by_priority"]} == {"High", "Medium", "Low"}
    y = client.get("/api/reports/yearly?year=2032&lang=en").json()
    assert y["year_label"] == "Year 2032"
    assert y["by_month"][0]["label"] == "Jan" and y["by_month"][11]["label"] == "Dec"


def test_english_xlsx_sheets_and_headers(client):
    r = client.get("/api/reports/monthly.xlsx?month=2032-01&lang=en")
    assert r.status_code == 200
    wb = load_workbook(io.BytesIO(r.content))
    assert wb.sheetnames == ["Overview", "By member", "By day", "Task details"]
    assert wb["Task details"]["B3"].value == "Task"
    assert wb["Task details"]["A1"].value.startswith("TASK DETAILS")
    r2 = client.get("/api/reports/yearly.xlsx?year=2032&lang=en")
    wb2 = load_workbook(io.BytesIO(r2.content))
    assert wb2.sheetnames == ["Overview", "By member", "By month", "Task details"]
    assert len(wb2["By month"]._charts) == 1


def test_english_csv_headers(client):
    r = client.get("/api/reports/daily.csv?date=2032-01-10&lang=en")
    assert r.status_code == 200 and r.content.startswith(b"\xef\xbb\xbf")
    text = r.content.decode("utf-8-sig")
    assert "Task" in text and "Status" in text and "Priority" in text
    assert "Công việc" not in text


def test_english_archive_create(client):
    r = client.post("/api/reports/archive", json={"kind": "ngay", "period": "2032-01-10", "format": "csv", "lang": "en"})
    assert r.status_code == 201
    info = r.json()
    dl = client.get(info["url"])
    assert "Task" in dl.content.decode("utf-8-sig")
    assert client.delete(f"/api/reports/archive/{info['name']}").status_code == 200
    # lang không hợp lệ → 422 (Literal)
    assert client.post("/api/reports/archive", json={"kind": "ngay", "period": "2032-01-10", "lang": "fr"}).status_code == 422
