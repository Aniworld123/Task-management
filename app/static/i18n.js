/* ===== Song ngữ Việt / Anh — Quản lý công việc v2.1 ===== */
"use strict";

const MONTHS_SHORT = {
  vi: ["T1","T2","T3","T4","T5","T6","T7","T8","T9","T10","T11","T12"],
  en: ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"],
};
const MONTHS_FULL = {
  vi: ["Tháng 1","Tháng 2","Tháng 3","Tháng 4","Tháng 5","Tháng 6","Tháng 7","Tháng 8","Tháng 9","Tháng 10","Tháng 11","Tháng 12"],
  en: ["January","February","March","April","May","June","July","August","September","October","November","December"],
};
const WEEKDAYS = {
  vi: ["T2","T3","T4","T5","T6","T7","CN"],
  en: ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"],
};

const I18N = {
  vi: {
    app_title: "Quản lý công việc — Cam · Trắng · Xanh dương",
    brand: "QUẢN LÝ CÔNG VIỆC",
    tagline: "Kế hoạch · Gantt · Báo cáo",
    tagline_upper: "KẾ HOẠCH · GANTT · BÁO CÁO",
    data_label: "Dữ liệu:",
    lang_name: "Tiếng Việt",

    nav_ngay: "Công việc hằng ngày", nav_thang: "Phân công tháng", nav_kehoach: "Kế hoạch & Gantt",
    nav_baocao: "Báo cáo", nav_kho: "Kho báo cáo", nav_luutru: "Lưu trữ dữ liệu",
    nav_nhansu: "Nhân sự", nav_taikhoan: "Tài khoản",

    view_ngay_title: "Công việc hằng ngày", view_ngay_sub: "Theo dõi và cập nhật tiến độ công việc trong ngày",
    view_thang_title: "Phân công công việc trong tháng", view_thang_sub: "Giao việc theo ngày, cân đối khối lượng giữa các nhân sự",
    view_kehoach_title: "Kế hoạch & Gantt", view_kehoach_sub: "Lập kế hoạch theo khoảng ngày và xem tiến độ trên biểu đồ Gantt",
    view_baocao_title: "Báo cáo", view_baocao_sub: "Báo cáo ngày / tháng / năm — xuất Excel, CSV, tự lưu vào kho theo thư mục",
    view_kho_title: "Kho báo cáo", view_kho_sub: "Thư mục con: Báo cáo ngày · Báo cáo tháng · Báo cáo năm — mỗi file một link tải",
    view_luutru_title: "Lưu trữ dữ liệu", view_luutru_sub: "Sao lưu, khôi phục SQLite và xuất / nhập toàn bộ dữ liệu JSON",
    view_nhansu_title: "Nhân sự", view_nhansu_sub: "Thành viên nhóm và khối lượng công việc trong tháng",
    view_taikhoan_title: "Tài khoản", view_taikhoan_sub: "Quản trị người dùng truy cập hệ thống (chỉ quản trị viên)",

    st_chua_lam: "Chưa làm", st_dang_lam: "Đang làm", st_hoan_thanh: "Hoàn thành",
    pr_cao: "Cao", pr_trung_binh: "Trung bình", pr_thap: "Thấp",
    overdue: "Quá hạn",

    edit: "Sửa", delete: "Xóa", cancel: "Hủy", close: "Đóng", save_changes: "Lưu thay đổi",
    confirm_title: "Xác nhận", refresh: "Làm mới", refresh_btn: "⟳ Làm mới", loading: "Đang tải dữ liệu…",
    load_error: "Lỗi tải dữ liệu: {msg}", err_generic: "Có lỗi xảy ra", err_http: "Lỗi {code}",
    today: "Hôm nay", back_today: "Về hôm nay", this_month: "Tháng này",
    download: "⬇ Tải", download_file: "⬇ Tải file", copy_link: "🔗 Copy link",
    unassigned: "Chưa phân công", unassigned_dash: "— Chưa phân công —",
    no_owner: "Chưa giao", no_owner_dash: "— Chưa giao —", no_plan_dash: "— Không thuộc kế hoạch —",
    word_tasks: "việc", word_members: "nhân sự", word_plans: "kế hoạch", word_files: "file", word_accounts: "tài khoản",
    tasks_frac: "{done}/{total} việc",

    auth_login: "Đăng nhập", auth_register: "Tạo tài khoản",
    auth_username: "Tên đăng nhập", auth_username_req: "Tên đăng nhập *",
    auth_password: "Mật khẩu", auth_password_req: "Mật khẩu * (tối thiểu 6 ký tự)",
    auth_display_name: "Họ tên hiển thị",
    auth_login_btn: "Đăng nhập →", auth_register_btn: "Tạo tài khoản →",
    auth_first_admin: "💡 Tài khoản <b>đầu tiên</b> sẽ trở thành <b>quản trị viên</b> (quản lý người dùng).",
    auth_username_ph: "VD: admin", auth_display_ph: "VD: Nguyễn Văn A",
    auth_username_rule_ph: "3–30 ký tự: chữ, số, . _ -",
    login_ok: "Đăng nhập thành công!", register_ok: "Tạo tài khoản thành công!",
    logout: "Đăng xuất", change_password: "Đổi mật khẩu",
    current_password: "Mật khẩu hiện tại", new_password: "Mật khẩu mới (≥6 ký tự)",
    password_changed: "Đã đổi mật khẩu", account_menu: "Tài khoản & đăng xuất",
    username_label: "Tên đăng nhập", role_label: "Vai trò",
    admin_full: "Quản trị viên", member_role: "Thành viên", admin_badge: "Quản trị", you: "Bạn",

    new_task: "＋ Thêm công việc",
    total_tasks: "Tổng công việc", done: "Hoàn thành", doing: "Đang làm", todo: "Chưa làm",
    rate: "Tỷ lệ hoàn thành", rate_short: "Tỷ lệ", total_short: "Tổng việc",
    change_status: "Đổi trạng thái", status_updated: "Đã cập nhật trạng thái",
    empty_tasks: "Không có công việc nào. Bấm “＋ Thêm công việc” để tạo mới.",
    empty_report: "Chưa có dữ liệu công việc.",
    th_task: "Công việc", th_date: "Ngày", th_member: "Nhân sự", th_priority: "Ưu tiên", th_status: "Trạng thái",
    all_members: "Tất cả nhân sự", all_statuses: "Tất cả trạng thái",
    excel_day: "⬇ Excel ngày", excel_month: "⬇ Excel tháng", excel: "⬇ Excel", excel_4: "⬇ Excel (4 sheet)", csv: "⬇ CSV",
    daily_list: "Danh sách công việc ngày {date} ({n})",
    vault_note: "📁 File xuất ra <b>tự lưu vào kho</b> theo thư mục <b>ngày / tháng / năm</b> — ",
    open_vault: "mở Kho báo cáo ↗",

    assign_task: "＋ Phân công việc",
    month_summary: "{month}: tổng <b>{total}</b> việc • hoàn thành <b>{done}</b> • tỷ lệ <b>{rate}%</b> • quá hạn <b class=\"red\">{overdue}</b>",
    more_tasks: "+{n} việc khác…",
    month_hint: "💡 <b>Kéo thả</b> công việc sang ngày khác để dời lịch • bấm ô ngày để thêm nhanh • bấm vào việc để sửa.",
    workload: "Khối lượng theo nhân sự — {month}",
    empty_month: "Chưa có công việc trong tháng.",
    moved_to: "Đã dời việc sang {date}",

    tab_plans: "📋 Kế hoạch", tab_gantt: "📊 Biểu đồ Gantt",
    n_plans: "{n} kế hoạch", create_plan: "＋ Tạo kế hoạch", add_plan_short: "＋ Kế hoạch",
    empty_plans: "Chưa có kế hoạch. Bấm “Tạo kế hoạch” để lập kế hoạch đầu tiên, sau đó gán công việc vào kế hoạch.",
    progress: "Tiến độ", plan_word: "Kế hoạch",
    plan_deleted: "Đã xóa kế hoạch",
    plan_delete_confirm: "Xóa kế hoạch này? Công việc thuộc kế hoạch sẽ chuyển về 'Không thuộc kế hoạch'.",
    plan_created: "Đã tạo kế hoạch", plan_updated: "Đã cập nhật kế hoạch",
    plan_name_required: "Vui lòng nhập tên kế hoạch", end_before_start: "Ngày kết thúc phải sau ngày bắt đầu",
    gantt_header: "Kế hoạch / Công việc", invalid_range: "Khoảng ngày không hợp lệ.",
    no_plan_group: "Chưa thuộc kế hoạch ({n})",
    empty_gantt: "Không có kế hoạch / công việc trong khoảng ngày này.",
    gantt_hint: "💡 Thanh màu = kế hoạch (phần sáng = tiến độ hoàn thành) • ô nhỏ = công việc theo ngày • đường cam = hôm nay • bấm thanh/ô để sửa.",

    tab_day: "📅 Ngày", tab_month: "🗓️ Tháng", tab_year: "📆 Năm",
    by_member: "Kết quả theo nhân sự", detail_tasks: "Chi tiết công việc ({n})",
    by_day_3d: "Công việc theo ngày — biểu đồ 3D", by_month_3d: "Công việc theo tháng — biểu đồ 3D",
    by_priority: "Theo độ ưu tiên",
    detail_month: "Chi tiết {n} công việc trong tháng", detail_year: "Chi tiết {n} công việc trong năm",
    chart_drag: "🖱️ KÉO ĐỂ XOAY BIỂU ĐỒ 3D",
    chart_total_tip: "{label}: {n} việc", chart_done_tip: "{label}: {n} hoàn thành",
    year_word: "Năm {y}",

    folder_day: "Báo cáo ngày", folder_month: "Báo cáo tháng", folder_year: "Báo cáo năm",
    folder_day_desc: "Theo từng ngày", folder_month_desc: "Theo từng tháng", folder_year_desc: "Theo từng năm",
    add_day: "＋ Ngày", add_month: "＋ Tháng", add_year: "＋ Năm",
    n_files_total: "{n} file tổng", n_files: "{n} file",
    root_note: "📁 Folder gốc: <b>{folder}</b> — chứa 3 thư mục con <b>ngay/</b>, <b>thang/</b>, <b>nam/</b>. Mỗi file có link tải <b>/api/reports/archive/&lt;tên-file&gt;</b>.",
    back_vault: "‹ Kho báo cáo", all_formats: "Tất cả định dạng",
    save_today: "＋ Lưu báo cáo hôm nay", save_month: "＋ Lưu báo cáo tháng này", save_year: "＋ Lưu báo cáo năm nay",
    empty_folder: "Thư mục trống. Bấm “Lưu báo cáo” hoặc xuất file ở mục Báo cáo.",
    archive_saved: "Đã lưu báo cáo vào kho (Excel + CSV)",
    link_copied: "Đã copy link tải báo cáo", copy_failed: "Không copy được",
    file_delete_confirm: "Xóa file \"{name}\" khỏi kho?", file_deleted: "Đã xóa file",

    database: "Cơ sở dữ liệu", backups: "Bản sao lưu", vault: "Kho báo cáo",
    db_sub: "{m} nhân sự • {t} việc • {p} kế hoạch",
    latest: "gần nhất {time}", none_yet: "chưa có",
    vault_sub: "{size} • {n} tài khoản",
    sqlite_badge: "SQLite • Backup an toàn", create_backup: "＋ Tạo bản sao lưu",
    backup_section: "Sao lưu cơ sở dữ liệu (data/backups)",
    th_backup: "Bản sao lưu", th_time: "Thời điểm", th_size: "Dung lượng",
    restore: "Khôi phục", empty_backups: "Chưa có bản sao lưu. Bấm “＋ Tạo bản sao lưu”.",
    backup_created: "Đã tạo bản sao lưu: {name}",
    restore_confirm: "Khôi phục từ \"{name}\"? Dữ liệu hiện tại sẽ thay thế (app tự tạo bản an toàn trước).",
    restored: "Đã khôi phục dữ liệu",
    backup_delete_confirm: "Xóa bản sao lưu \"{name}\"?",
    json_title: "📦 Xuất / Nhập dữ liệu (JSON)",
    json_desc: "Xuất toàn bộ nhân sự + kế hoạch + công việc ra .json. Nhập file sẽ <b style=\"color:var(--red)\">thay thế toàn bộ</b> dữ liệu (có xác nhận).",
    export_json: "⬇ Xuất toàn bộ JSON", import_json: "⬆ Nhập từ file JSON",
    import_confirm: "Nhập \"{name}\" ({m} nhân sự, {p} kế hoạch, {t} việc)? Toàn bộ dữ liệu hiện tại sẽ bị THAY THẾ.",
    imported: "Đã nhập {m} nhân sự, {p} kế hoạch, {t} việc",
    import_data: "Nhập dữ liệu", invalid_json: "File JSON không hợp lệ: {msg}",
    location_title: "🗄️ Vị trí lưu trữ",
    data_dir: "Thư mục dữ liệu", db_file: "File SQLite", backup_dir: "Backup", vault_dir: "Kho báo cáo",

    add_member: "＋ Thêm nhân sự", empty_members: "Chưa có nhân sự.",
    member_stats: "{month}: <b>{total}</b> việc • <b>{done}</b> hoàn thành ({rate}%)",
    member_deleted: "Đã xóa nhân sự",
    member_delete_confirm: "Xóa nhân sự này? Việc đã giao sẽ về 'Chưa phân công'.",
    member_created: "Đã thêm nhân sự", member_updated: "Đã cập nhật nhân sự",
    name_required: "Vui lòng nhập họ tên",

    n_accounts: "{n} tài khoản", create_account: "＋ Tạo tài khoản",
    demote: "Hạ quyền", promote: "Lên admin",
    th_full_name: "Họ tên", th_created: "Ngày tạo",
    accounts_hint: "💡 Tài khoản đầu tiên là quản trị viên. Thành viên xem và làm việc bình thường nhưng không quản lý được người dùng.",
    account_created: "Đã tạo tài khoản", account_deleted: "Đã xóa tài khoản",
    account_delete_confirm: "Xóa tài khoản này?", role_changed: "Đã đổi quyền",
    account_info: "Tên đăng nhập: <b class=\"mono\">{username}</b> · Vai trò: <b>{role}</b>",

    task_new: "Thêm công việc", task_edit: "Cập nhật công việc",
    f_title: "Tiêu đề *", f_title_ph: "VD: Chuẩn bị báo cáo tuần",
    f_desc: "Mô tả", f_member: "Nhân sự", f_work_date: "Ngày thực hiện *",
    f_plan: "Kế hoạch", f_priority: "Độ ưu tiên", f_status: "Trạng thái", f_note: "Ghi chú",
    add_task: "Thêm công việc",
    task_created: "Đã thêm công việc", task_updated: "Đã cập nhật công việc", task_deleted: "Đã xóa công việc",
    task_delete_confirm: "Xóa công việc này?", title_required: "Vui lòng nhập tiêu đề",
    day_tasks_title: "Công việc ngày {date}", add_to_day: "＋ Thêm vào ngày này",

    plan_new: "Tạo kế hoạch", plan_edit: "Cập nhật kế hoạch",
    f_plan_name: "Tên kế hoạch *", f_plan_name_ph: "VD: Chiến dịch marketing cuối năm",
    f_start: "Ngày bắt đầu *", f_end: "Ngày kết thúc *", f_owner: "Người phụ trách", f_color: "Màu hiển thị",

    member_new: "Thêm nhân sự", member_edit: "Cập nhật nhân sự",
    f_name: "Họ tên *", f_role_dept: "Vai trò / Bộ phận",
    user_new: "Tạo tài khoản", f_username_rule: "chữ, số, . _ -",
    f_password_min: "Mật khẩu * (≥6 ký tự)", f_role: "Vai trò",
  },

  en: {
    app_title: "Task Manager — Orange · White · Blue",
    brand: "TASK MANAGER",
    tagline: "Plans · Gantt · Reports",
    tagline_upper: "PLANS · GANTT · REPORTS",
    data_label: "Data:",
    lang_name: "English",

    nav_ngay: "Daily tasks", nav_thang: "Monthly assignment", nav_kehoach: "Plans & Gantt",
    nav_baocao: "Reports", nav_kho: "Report vault", nav_luutru: "Data storage",
    nav_nhansu: "Team", nav_taikhoan: "Accounts",

    view_ngay_title: "Daily tasks", view_ngay_sub: "Track and update today's task progress",
    view_thang_title: "Monthly task assignment", view_thang_sub: "Assign tasks by day and balance workload across the team",
    view_kehoach_title: "Plans & Gantt", view_kehoach_sub: "Plan work over date ranges and track progress on the Gantt chart",
    view_baocao_title: "Reports", view_baocao_sub: "Daily / monthly / yearly reports — export Excel, CSV, auto-saved to the vault",
    view_kho_title: "Report vault", view_kho_sub: "Subfolders: Daily · Monthly · Yearly reports — one download link per file",
    view_luutru_title: "Data storage", view_luutru_sub: "Back up, restore SQLite and export / import all data as JSON",
    view_nhansu_title: "Team", view_nhansu_sub: "Team members and their monthly workload",
    view_taikhoan_title: "Accounts", view_taikhoan_sub: "Manage user access (administrators only)",

    st_chua_lam: "To do", st_dang_lam: "In progress", st_hoan_thanh: "Done",
    pr_cao: "High", pr_trung_binh: "Medium", pr_thap: "Low",
    overdue: "Overdue",

    edit: "Edit", delete: "Delete", cancel: "Cancel", close: "Close", save_changes: "Save changes",
    confirm_title: "Confirm", refresh: "Refresh", refresh_btn: "⟳ Refresh", loading: "Loading data…",
    load_error: "Failed to load data: {msg}", err_generic: "Something went wrong", err_http: "Error {code}",
    today: "Today", back_today: "Back to today", this_month: "This month",
    download: "⬇ Download", download_file: "⬇ Download file", copy_link: "🔗 Copy link",
    unassigned: "Unassigned", unassigned_dash: "— Unassigned —",
    no_owner: "No owner", no_owner_dash: "— No owner —", no_plan_dash: "— No plan —",
    word_tasks: "tasks", word_members: "members", word_plans: "plans", word_files: "files", word_accounts: "accounts",
    tasks_frac: "{done}/{total} tasks",

    auth_login: "Sign in", auth_register: "Create account",
    auth_username: "Username", auth_username_req: "Username *",
    auth_password: "Password", auth_password_req: "Password * (min 6 characters)",
    auth_display_name: "Display name",
    auth_login_btn: "Sign in →", auth_register_btn: "Create account →",
    auth_first_admin: "💡 The <b>first</b> account becomes the <b>administrator</b> (manages users).",
    auth_username_ph: "e.g. admin", auth_display_ph: "e.g. John Smith",
    auth_username_rule_ph: "3–30 chars: letters, digits, . _ -",
    login_ok: "Signed in successfully!", register_ok: "Account created successfully!",
    logout: "Sign out", change_password: "Change password",
    current_password: "Current password", new_password: "New password (min 6 characters)",
    password_changed: "Password changed", account_menu: "Account & sign out",
    username_label: "Username", role_label: "Role",
    admin_full: "Administrator", member_role: "Member", admin_badge: "Admin", you: "You",

    new_task: "＋ New task",
    total_tasks: "Total tasks", done: "Done", doing: "In progress", todo: "To do",
    rate: "Completion rate", rate_short: "Rate", total_short: "Total",
    change_status: "Change status", status_updated: "Status updated",
    empty_tasks: "No tasks yet. Click “＋ New task” to create one.",
    empty_report: "No task data yet.",
    th_task: "Task", th_date: "Date", th_member: "Member", th_priority: "Priority", th_status: "Status",
    all_members: "All members", all_statuses: "All statuses",
    excel_day: "⬇ Daily Excel", excel_month: "⬇ Monthly Excel", excel: "⬇ Excel", excel_4: "⬇ Excel (4 sheets)", csv: "⬇ CSV",
    daily_list: "Tasks for {date} ({n})",
    vault_note: "📁 Exported files are <b>auto-saved to the vault</b> under <b>daily / monthly / yearly</b> folders — ",
    open_vault: "open Report vault ↗",

    assign_task: "＋ Assign task",
    month_summary: "{month}: <b>{total}</b> tasks • done <b>{done}</b> • rate <b>{rate}%</b> • overdue <b class=\"red\">{overdue}</b>",
    more_tasks: "+{n} more…",
    month_hint: "💡 <b>Drag & drop</b> a task to another day to reschedule • click a day cell to add quickly • click a task to edit.",
    workload: "Workload by member — {month}",
    empty_month: "No tasks this month.",
    moved_to: "Task moved to {date}",

    tab_plans: "📋 Plans", tab_gantt: "📊 Gantt chart",
    n_plans: "{n} plans", create_plan: "＋ Create plan", add_plan_short: "＋ Plan",
    empty_plans: "No plans yet. Click “Create plan” to make your first plan, then assign tasks to it.",
    progress: "Progress", plan_word: "Plan",
    plan_deleted: "Plan deleted",
    plan_delete_confirm: "Delete this plan? Its tasks will become 'No plan'.",
    plan_created: "Plan created", plan_updated: "Plan updated",
    plan_name_required: "Please enter a plan name", end_before_start: "End date must be after the start date",
    gantt_header: "Plan / Task", invalid_range: "Invalid date range.",
    no_plan_group: "No plan ({n})",
    empty_gantt: "No plans / tasks in this date range.",
    gantt_hint: "💡 Colored bar = plan (bright part = completion) • small cell = task by day • orange line = today • click a bar/cell to edit.",

    tab_day: "📅 Day", tab_month: "🗓️ Month", tab_year: "📆 Year",
    by_member: "Results by member", detail_tasks: "Task details ({n})",
    by_day_3d: "Tasks by day — 3D chart", by_month_3d: "Tasks by month — 3D chart",
    by_priority: "By priority",
    detail_month: "Details of {n} tasks this month", detail_year: "Details of {n} tasks this year",
    chart_drag: "🖱️ DRAG TO ROTATE THE 3D CHART",
    chart_total_tip: "{label}: {n} tasks", chart_done_tip: "{label}: {n} done",
    year_word: "Year {y}",

    folder_day: "Daily reports", folder_month: "Monthly reports", folder_year: "Yearly reports",
    folder_day_desc: "One per day", folder_month_desc: "One per month", folder_year_desc: "One per year",
    add_day: "＋ Day", add_month: "＋ Month", add_year: "＋ Year",
    n_files_total: "{n} files total", n_files: "{n} files",
    root_note: "📁 Root folder: <b>{folder}</b> — contains 3 subfolders <b>ngay/</b>, <b>thang/</b>, <b>nam/</b>. Each file has a download link <b>/api/reports/archive/&lt;filename&gt;</b>.",
    back_vault: "‹ Report vault", all_formats: "All formats",
    save_today: "＋ Save today's report", save_month: "＋ Save this month's report", save_year: "＋ Save this year's report",
    empty_folder: "Empty folder. Click “Save report” or export a file from the Reports view.",
    archive_saved: "Report saved to vault (Excel + CSV)",
    link_copied: "Download link copied", copy_failed: "Copy failed",
    file_delete_confirm: "Delete file \"{name}\" from the vault?", file_deleted: "File deleted",

    database: "Database", backups: "Backups", vault: "Report vault",
    db_sub: "{m} members • {t} tasks • {p} plans",
    latest: "latest {time}", none_yet: "none yet",
    vault_sub: "{size} • {n} accounts",
    sqlite_badge: "SQLite • Safe backup", create_backup: "＋ Create backup",
    backup_section: "Database backups (data/backups)",
    th_backup: "Backup", th_time: "Created", th_size: "Size",
    restore: "Restore", empty_backups: "No backups yet. Click “＋ Create backup”.",
    backup_created: "Backup created: {name}",
    restore_confirm: "Restore from \"{name}\"? Current data will be replaced (a safety backup is created first).",
    restored: "Data restored",
    backup_delete_confirm: "Delete backup \"{name}\"?",
    json_title: "📦 Export / Import data (JSON)",
    json_desc: "Export all members + plans + tasks to .json. Importing will <b style=\"color:var(--red)\">replace all</b> data (with confirmation).",
    export_json: "⬇ Export all JSON", import_json: "⬆ Import from JSON file",
    import_confirm: "Import \"{name}\" ({m} members, {p} plans, {t} tasks)? ALL current data will be REPLACED.",
    imported: "Imported {m} members, {p} plans, {t} tasks",
    import_data: "Import data", invalid_json: "Invalid JSON file: {msg}",
    location_title: "🗄️ Storage locations",
    data_dir: "Data folder", db_file: "SQLite file", backup_dir: "Backups", vault_dir: "Report vault",

    add_member: "＋ Add member", empty_members: "No members yet.",
    member_stats: "{month}: <b>{total}</b> tasks • <b>{done}</b> done ({rate}%)",
    member_deleted: "Member deleted",
    member_delete_confirm: "Delete this member? Their tasks will become 'Unassigned'.",
    member_created: "Member added", member_updated: "Member updated",
    name_required: "Please enter a name",

    n_accounts: "{n} accounts", create_account: "＋ Create account",
    demote: "Demote", promote: "Make admin",
    th_full_name: "Full name", th_created: "Created",
    accounts_hint: "💡 The first account is the administrator. Members can work normally but cannot manage users.",
    account_created: "Account created", account_deleted: "Account deleted",
    account_delete_confirm: "Delete this account?", role_changed: "Role updated",
    account_info: "Username: <b class=\"mono\">{username}</b> · Role: <b>{role}</b>",

    task_new: "New task", task_edit: "Edit task",
    f_title: "Title *", f_title_ph: "e.g. Prepare the weekly report",
    f_desc: "Description", f_member: "Member", f_work_date: "Work date *",
    f_plan: "Plan", f_priority: "Priority", f_status: "Status", f_note: "Note",
    add_task: "Add task",
    task_created: "Task added", task_updated: "Task updated", task_deleted: "Task deleted",
    task_delete_confirm: "Delete this task?", title_required: "Please enter a title",
    day_tasks_title: "Tasks on {date}", add_to_day: "＋ Add to this day",

    plan_new: "Create plan", plan_edit: "Edit plan",
    f_plan_name: "Plan name *", f_plan_name_ph: "e.g. Year-end marketing campaign",
    f_start: "Start date *", f_end: "End date *", f_owner: "Owner", f_color: "Display color",

    member_new: "Add member", member_edit: "Edit member",
    f_name: "Full name *", f_role_dept: "Role / Department",
    user_new: "Create account", f_username_rule: "letters, digits, . _ -",
    f_password_min: "Password * (min 6 characters)", f_role: "Role",
  },
};

/* Ngôn ngữ hiện tại — ghi nhớ trong localStorage */
let LANG = (typeof localStorage !== "undefined" && localStorage.getItem("qlcv_lang")) || "vi";
if (LANG !== "en") LANG = "vi";

function t(key, vars) {
  let s = (I18N[LANG] && I18N[LANG][key]) || I18N.vi[key] || key;
  if (vars) for (const k of Object.keys(vars)) s = s.split("{" + k + "}").join(String(vars[k]));
  return s;
}

/* Dịch thông báo lỗi trả về từ backend (tiếng Việt) sang tiếng Anh khi cần */
const API_ERR_EN = {
  "Chưa đăng nhập. Vui lòng đăng nhập để tiếp tục.": "Not signed in. Please sign in to continue.",
  "Chưa đăng nhập": "Not signed in",
  "Sai tên đăng nhập hoặc mật khẩu": "Wrong username or password",
  "Tên đăng nhập đã tồn tại": "Username already exists",
  "Tên đăng nhập 3–30 ký tự, chỉ chữ/số và . _ -": "Username must be 3–30 chars: letters, digits, . _ -",
  "Mật khẩu hiện tại không đúng": "Current password is incorrect",
  "Chỉ quản trị viên mới được thao tác": "Administrators only",
  "Không thể tự xóa tài khoản của mình": "You cannot delete your own account",
  "Không thể tự đổi quyền của mình": "You cannot change your own role",
  "Không tìm thấy tài khoản": "Account not found",
  "Không tìm thấy công việc": "Task not found",
  "Không tìm thấy nhân sự": "Member not found",
  "Không tìm thấy kế hoạch": "Plan not found",
  "Nhân sự không tồn tại": "Member does not exist",
  "Nhân sự phụ trách không tồn tại": "Owner does not exist",
  "Kế hoạch không tồn tại": "Plan does not exist",
  "Ngày kết thúc phải sau hoặc bằng ngày bắt đầu": "End date must be on or after the start date",
  "Ngày phải có dạng YYYY-MM-DD": "Date must be in YYYY-MM-DD format",
  "Ngày phải có dạng YYYY-MM-DD hợp lệ": "Date must be a valid YYYY-MM-DD",
  "Ngày không hợp lệ": "Invalid date",
  "Tháng phải có dạng YYYY-MM hợp lệ": "Month must be a valid YYYY-MM",
  "Năm phải có dạng YYYY hợp lệ": "Year must be a valid YYYY",
  "Trạng thái không hợp lệ": "Invalid status",
  "Không có trường nào để cập nhật": "No fields to update",
  "Tên bản sao lưu không hợp lệ": "Invalid backup name",
  "Không tìm thấy bản sao lưu": "Backup not found",
  "Tên file báo cáo không hợp lệ": "Invalid report filename",
  "Không tìm thấy file báo cáo": "Report file not found",
  "Kỳ báo cáo không hợp lệ (ngày YYYY-MM-DD, tháng YYYY-MM, năm YYYY)": "Invalid report period (day YYYY-MM-DD, month YYYY-MM, year YYYY)",
  "File JSON phải có khóa 'members' và 'tasks' (định dạng xuất từ ứng dụng)": "JSON file must contain 'members' and 'tasks' keys (app export format)",
  "'members', 'plans' và 'tasks' phải là danh sách": "'members', 'plans' and 'tasks' must be lists",
  "Mỗi nhân sự phải có trường 'name'": "Each member must have a 'name' field",
  "Mỗi kế hoạch phải có 'name', 'start_date', 'end_date'": "Each plan must have 'name', 'start_date', 'end_date'",
  "Mỗi công việc phải có 'title' và 'work_date'": "Each task must have 'title' and 'work_date'",
};
function trApiError(msg) {
  if (LANG !== "en") return msg;
  if (API_ERR_EN[msg]) return API_ERR_EN[msg];
  if (msg.startsWith("Ngày không hợp lệ:")) return "Invalid date:" + msg.slice("Ngày không hợp lệ:".length);
  if (msg.startsWith("Trạng thái không hợp lệ:")) return "Invalid status:" + msg.slice("Trạng thái không hợp lệ:".length);
  if (msg.startsWith("Độ ưu tiên không hợp lệ:")) return "Invalid priority:" + msg.slice("Độ ưu tiên không hợp lệ:".length);
  if (msg.startsWith("Dữ liệu tham chiếu không hợp lệ")) return "Invalid reference data (member_id/plan_id?)";
  return msg;
}

/* Áp dụng dịch cho phần HTML tĩnh (data-i18n / data-i18n-ph / data-i18n-title) */
function applyStaticI18n() {
  document.documentElement.lang = LANG;
  document.title = t("app_title");
  document.querySelectorAll("[data-i18n]").forEach((el) => { el.innerHTML = t(el.dataset.i18n); });
  document.querySelectorAll("[data-i18n-ph]").forEach((el) => { el.placeholder = t(el.dataset.i18nPh); });
  document.querySelectorAll("[data-i18n-title]").forEach((el) => { el.title = t(el.dataset.i18nTitle); });
  document.querySelectorAll(".lang-toggle button").forEach((b) => b.classList.toggle("active", b.dataset.lang === LANG));
}

function setLang(lang) {
  LANG = lang === "en" ? "en" : "vi";
  try { localStorage.setItem("qlcv_lang", LANG); } catch (_) {}
  applyStaticI18n();
  if (typeof currentUser !== "undefined" && currentUser && !document.getElementById("app").classList.contains("hidden")) {
    if (typeof renderUserArea === "function") renderUserArea();
    if (typeof render === "function") render();
  }
}
