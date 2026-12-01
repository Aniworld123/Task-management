/* Quản lý công việc v2 — CAM · TRẮNG · XANH DƯƠNG (thuần JS, không dependency) */
"use strict";

/* ===== Hằng số & trạng thái ===== */
const STATUS = {
  chua_lam: { label: "Chưa làm", cls: "gray" },
  dang_lam: { label: "Đang làm", cls: "amber" },
  hoan_thanh: { label: "Hoàn thành", cls: "green" },
};
const PRIORITY = { cao: { label: "Cao" }, trung_binh: { label: "Trung bình" }, thap: { label: "Thấp" } };
const COLORS = ["#2563eb", "#f97316", "#16a34a", "#7c3aed", "#dc2626", "#0891b2", "#d97706", "#db2777"];
const PLAN_COLORS = ["#f97316", "#2563eb", "#16a34a", "#7c3aed", "#dc2626", "#0891b2", "#d97706", "#db2777"];
const VIEWS = {
  ngay: { title: "Công việc hằng ngày", sub: "Theo dõi và cập nhật tiến độ công việc trong ngày" },
  thang: { title: "Phân công công việc trong tháng", sub: "Giao việc theo ngày, cân đối khối lượng giữa các nhân sự" },
  kehoach: { title: "Kế hoạch & Gantt", sub: "Lập kế hoạch theo khoảng ngày và xem tiến độ trên biểu đồ Gantt" },
  baocao: { title: "Báo cáo", sub: "Báo cáo ngày / tháng / năm — xuất Excel, CSV, tự lưu vào kho theo thư mục" },
  kho: { title: "Kho báo cáo", sub: "Thư mục con: Báo cáo ngày · Báo cáo tháng · Báo cáo năm — mỗi file một link tải" },
  luutru: { title: "Lưu trữ dữ liệu", sub: "Sao lưu, khôi phục SQLite và xuất / nhập toàn bộ dữ liệu JSON" },
  nhansu: { title: "Nhân sự", sub: "Thành viên nhóm và khối lượng công việc trong tháng" },
  taikhoan: { title: "Tài khoản", sub: "Quản trị người dùng truy cập hệ thống (chỉ quản trị viên)" },
};
const REDUCED = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const state = {
  view: "ngay", date: null, month: null,
  reportTab: "ngay", reportDate: null, reportMonth: null, reportYear: null,
  planTab: "plans", ganttFrom: null, ganttTo: null,
  vaultFolder: "", vaultFilter: "all",
  chartRot: { rx: 56, rz: -32 },
  filters: { dailyMember: "", dailyStatus: "", monthMember: "" },
};
let members = [], plans = [];
let meta = { today: localToday() };
let currentUser = null;
let pendingConfirm = null;

/* ===== Tiện ích ===== */
const $ = (sel, el = document) => el.querySelector(sel);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
function localToday() { return isoOf(new Date()); }
function isoOf(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
function addDays(iso, n) { const d = new Date(iso + "T00:00:00"); d.setDate(d.getDate() + n); return isoOf(d); }
function addMonths(ym, n) { const [y, m] = ym.split("-").map(Number); const d = new Date(y, m - 1 + n, 1); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0"); }
function fmtDateVN(iso) { const [y, m, d] = iso.split("-"); return `${d}/${m}/${y}`; }
function monthLabel(ym) { const [y, m] = ym.split("-"); return `Tháng ${Number(m)}/${y}`; }
function fmtSize(b) { if (b < 1024) return b + " B"; if (b < 1048576) return (b / 1024).toFixed(1) + " KB"; return (b / 1048576).toFixed(2) + " MB"; }
function fmtDateTime(iso) { if (!iso) return "—"; const [d, t] = iso.split("T"); return fmtDateVN(d) + (t ? " " + t.slice(0, 5) : ""); }
function initials(name) { return String(name || "?").trim().split(/\s+/).slice(-2).map((w) => w[0]).join("").toUpperCase(); }
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; }
  catch (_) {
    const ta = document.createElement("textarea"); ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select();
    let ok = false; try { ok = document.execCommand("copy"); } catch (__) {}
    ta.remove(); return ok;
  }
}
async function api(path, opts = {}) {
  const res = await fetch("/api" + path, { headers: { "Content-Type": "application/json" }, ...opts });
  if (!res.ok) {
    let msg = "Lỗi " + res.status;
    try { const j = await res.json(); if (typeof j.detail === "string") msg = j.detail; else if (Array.isArray(j.detail) && j.detail[0]) msg = j.detail[0].msg || msg; } catch (_) {}
    const err = new Error(msg); err.status = res.status; throw err;
  }
  return res.status === 204 ? null : res.json();
}
function toast(msg, type = "ok") {
  const el = document.createElement("div");
  el.className = "toast" + (type === "err" ? " err" : ""); el.textContent = msg;
  $("#toast-root").appendChild(el); setTimeout(() => el.remove(), 3400);
}
function handleErr(err) { if (err && err.status === 401) showAuth(); else toast(err.message || "Có lỗi xảy ra", "err"); }

/* ===== Nền hạt 3D (cam + xanh dương) ===== */
function initBackground() {
  const canvas = $("#bg-canvas"); if (!canvas || !canvas.getContext) return;
  const ctx = canvas.getContext("2d");
  const DPR = Math.min(2, window.devicePixelRatio || 1);
  const FOV = 420, N = 130;
  let W = 0, H = 0; const mouse = { x: .5, y: .5 };
  const spawn = (z) => ({ x: (Math.random() - .5) * 1700, y: (Math.random() - .5) * 1100, z: z ?? (20 + Math.random() * 1180), c: Math.random() < .5 ? "249,115,22" : "37,99,235", s: .6 + Math.random() * 1.7, tw: 1 + Math.random() * 3 });
  const pts = Array.from({ length: N }, () => spawn());
  function resize() { W = canvas.width = Math.floor(innerWidth * DPR); H = canvas.height = Math.floor(innerHeight * DPR); canvas.style.width = innerWidth + "px"; canvas.style.height = innerHeight + "px"; }
  addEventListener("resize", resize);
  addEventListener("mousemove", (e) => { mouse.x = e.clientX / innerWidth; mouse.y = e.clientY / innerHeight; });
  resize();
  let t = 0;
  (function frame() {
    t += .016; ctx.clearRect(0, 0, W, H);
    const cx = W / 2 + (mouse.x - .5) * 70 * DPR, cy = H / 2 + (mouse.y - .5) * 46 * DPR;
    for (const p of pts) {
      if (!REDUCED) { p.z -= 1.4; if (p.z < 20) Object.assign(p, spawn(1200)); }
      const k = FOV / p.z, sx = cx + p.x * k * DPR, sy = cy + p.y * k * DPR;
      if (sx < -20 || sx > W + 20 || sy < -20 || sy > H + 20) continue;
      const depth = 1 - p.z / 1200;
      const a = Math.max(0, Math.min(.5, depth * .55)) * (.7 + .3 * Math.sin(t * p.tw));
      const r = Math.max(.4, p.s * k * DPR * 1.1);
      ctx.beginPath(); ctx.arc(sx, sy, r, 0, 6.2832); ctx.fillStyle = `rgba(${p.c},${a.toFixed(3)})`; ctx.fill();
    }
    requestAnimationFrame(frame);
  })();
}

/* ===== Nghiêng 3D ===== */
let tiltEl = null;
function applyTilt(el, e) {
  const r = el.getBoundingClientRect();
  const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
  el.style.transform = `perspective(900px) rotateX(${((py - .5) * -7).toFixed(2)}deg) rotateY(${((px - .5) * 9).toFixed(2)}deg) translateZ(6px)`;
  el.style.setProperty("--mx", (px * 100).toFixed(1) + "%"); el.style.setProperty("--my", (py * 100).toFixed(1) + "%");
}
function resetTilt(el) { el.style.transform = ""; }
document.addEventListener("mousemove", (e) => {
  if (REDUCED) return;
  const el = e.target.closest ? e.target.closest(".tilt") : null;
  if (tiltEl && tiltEl !== el) { resetTilt(tiltEl); tiltEl = null; }
  if (el) { tiltEl = el; applyTilt(el, e); }
});
document.addEventListener("mouseleave", () => { if (tiltEl) { resetTilt(tiltEl); tiltEl = null; } });

/* ===== Biểu đồ 3D ===== */
function cuboid(h, cls, title) {
  if (h < 1) return `<div class="bar3d ${cls}" style="--h:0px"></div>`;
  return `<div class="bar3d ${cls}" style="--h:${h.toFixed(1)}px" title="${esc(title)}"><i class="f-top"></i><i class="f-front"></i><i class="f-back"></i><i class="f-left"></i><i class="f-right"></i></div>`;
}
function chart3dHtml(items) {
  const max = Math.max(1, ...items.map((d) => d.total));
  const n = items.length;
  const target = Math.min(720, Math.max(300, innerWidth - 160));
  const scale = Math.min(1, target / (n * 28));
  const bars = items.map((d) => `<div class="day3d">
      ${cuboid(d.total / max * 120, "bar-total", `${d.label}: ${d.total} việc`)}
      ${cuboid(d.hoan_thanh / max * 120, "bar-done", `${d.label}: ${d.hoan_thanh} hoàn thành`)}
      <span class="day3d-label">${esc(d.label)}</span></div>`).join("");
  return `<div class="chart3d-scene" id="chart3d-scene"><div class="chart3d-float">
      <div class="chart3d" id="chart3d" style="--s:${scale.toFixed(3)};--rx:${state.chartRot.rx}deg;--rz:${state.chartRot.rz}deg">
        <div class="chart3d-floor"></div><div class="chart3d-row">${bars}</div>
      </div></div><div class="chart3d-hint">🖱️ KÉO ĐỂ XOAY BIỂU ĐỒ 3D</div></div>`;
}
let drag3d = null;
document.addEventListener("pointerdown", (e) => {
  const sc = e.target.closest && e.target.closest("#chart3d-scene"); if (!sc) return;
  e.preventDefault(); drag3d = { x: e.clientX, y: e.clientY, rx: state.chartRot.rx, rz: state.chartRot.rz }; sc.classList.add("grabbing");
});
document.addEventListener("pointermove", (e) => {
  if (!drag3d) return;
  state.chartRot.rz = Math.max(-75, Math.min(35, drag3d.rz + (e.clientX - drag3d.x) * .3));
  state.chartRot.rx = Math.max(18, Math.min(82, drag3d.rx - (e.clientY - drag3d.y) * .3));
  const el = $("#chart3d"); if (el) { el.style.setProperty("--rx", state.chartRot.rx + "deg"); el.style.setProperty("--rz", state.chartRot.rz + "deg"); }
});
function endDrag3d() { drag3d = null; const sc = $("#chart3d-scene"); if (sc) sc.classList.remove("grabbing"); }
document.addEventListener("pointerup", endDrag3d);
document.addEventListener("pointercancel", endDrag3d);

/* ===== Modal ===== */
function openModal(html, wide = false) {
  const root = $("#modal-root");
  root.innerHTML = `<div class="overlay"><div class="modal${wide ? " wide" : ""}">${html}</div></div>`;
  root.querySelector(".overlay").addEventListener("click", (e) => { if (e.target.classList.contains("overlay")) closeModal(); });
}
function closeModal() { $("#modal-root").innerHTML = ""; }
function showConfirm(message, onYes, label = "Xóa") {
  pendingConfirm = onYes;
  openModal(`<h3>Xác nhận</h3><p class="confirm-text">${esc(message)}</p>
    <div class="modal-actions"><button class="btn" data-action="close-modal">Hủy</button>
    <button class="btn danger-solid" data-action="confirm-yes">${esc(label)}</button></div>`);
}
document.addEventListener("keydown", (e) => { if (e.key === "Escape") { closeModal(); pendingConfirm = null; } });

/* ===== Khối HTML chung ===== */
function statCards(s) {
  const items = [["Tổng công việc", s.total, ""], ["Hoàn thành", s.hoan_thanh, "green"], ["Đang làm", s.dang_lam, "amber"], ["Chưa làm", s.chua_lam, "gray"], ["Quá hạn", s.qua_han, "red"]];
  const cards = items.map(([lbl, num, cls]) => `<div class="card stat tilt ${cls}"><div class="lbl">${lbl}</div><div class="num">${num}</div></div>`).join("");
  return `<div class="stats">${cards}<div class="card stat rate tilt"><div class="lbl">Tỷ lệ hoàn thành</div><div class="num">${s.ty_le}%</div><div class="progress"><span style="width:${Math.min(100, s.ty_le)}%"></span></div></div></div>`;
}
function statusSelect(t) {
  const opts = Object.entries(STATUS).map(([k, v]) => `<option value="${k}"${t.status === k ? " selected" : ""}>${v.label}</option>`).join("");
  return `<select class="status-select ${STATUS[t.status].cls}" data-change="task-status" data-id="${t.id}" title="Đổi trạng thái">${opts}</select>`;
}
function taskTable(tasks, showDate) {
  if (!tasks.length) return `<div class="empty">Không có công việc nào. Bấm “＋ Thêm công việc” để tạo mới.</div>`;
  const rows = tasks.map((t) => `
    <tr>
      <td><div class="task-title">${esc(t.title)}</div>${t.description ? `<div class="task-desc">${esc(t.description)}</div>` : ""}
        ${t.plan_name ? `<span class="task-plan" style="color:${t.plan_color || "#2563eb"};border-color:${t.plan_color || "#2563eb"}">📋 ${esc(t.plan_name)}</span>` : ""}</td>
      ${showDate ? `<td class="mono">${fmtDateVN(t.work_date)}</td>` : ""}
      <td><span class="who"><span class="dot" style="background:${t.member_color}"></span>${esc(t.member_name)}</span></td>
      <td><span class="badge prio-${t.priority}">${PRIORITY[t.priority].label}</span></td>
      <td>${statusSelect(t)}</td>
      <td>${t.overdue ? `<span class="badge red">Quá hạn</span>` : ""}</td>
      <td class="actions"><button class="btn sm" data-action="open-task" data-id="${t.id}">Sửa</button><button class="btn sm danger" data-action="del-task" data-id="${t.id}">Xóa</button></td>
    </tr>`).join("");
  return `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Công việc</th>${showDate ? "<th>Ngày</th>" : ""}<th>Nhân sự</th><th>Ưu tiên</th><th>Trạng thái</th><th></th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`;
}
function memberTable(byMember) {
  if (!byMember.length) return `<div class="empty">Chưa có dữ liệu công việc.</div>`;
  const rows = byMember.map((g) => `
    <tr><td><span class="who"><span class="dot" style="background:${g.color}"></span><b>${esc(g.name)}</b></span></td>
      <td class="mono">${g.total}</td><td class="mono">${g.hoan_thanh}</td><td class="mono">${g.dang_lam}</td><td class="mono">${g.chua_lam}</td>
      <td>${g.qua_han ? `<span class="badge red">${g.qua_han}</span>` : "0"}</td>
      <td><div class="rate-cell"><div class="progress"><span style="width:${Math.min(100, g.ty_le)}%"></span></div><b>${g.ty_le}%</b></div></td></tr>`).join("");
  return `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Nhân sự</th><th>Tổng việc</th><th>Hoàn thành</th><th>Đang làm</th><th>Chưa làm</th><th>Quá hạn</th><th>Tỷ lệ</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}
function memberFilterSelect(changeKey, current) {
  const opts = members.map((m) => `<option value="${m.id}"${current === String(m.id) ? " selected" : ""}>${esc(m.name)}</option>`).join("");
  return `<select data-change="${changeKey}"><option value="">Tất cả nhân sự</option>${opts}<option value="none"${current === "none" ? " selected" : ""}>Chưa phân công</option></select>`;
}
function statusFilterSelect(changeKey, current) {
  const opts = Object.entries(STATUS).map(([k, v]) => `<option value="${k}"${current === k ? " selected" : ""}>${v.label}</option>`).join("");
  return `<select data-change="${changeKey}"><option value="">Tất cả trạng thái</option>${opts}</select>`;
}
function filterTasks(tasks, memberVal, statusVal) {
  let out = tasks;
  if (memberVal) out = out.filter((t) => memberVal === "none" ? !t.member_id : String(t.member_id) === memberVal);
  if (statusVal) out = out.filter((t) => t.status === statusVal);
  return out;
}
function vaultNote() {
  return `<div class="folder-line">📁 File xuất ra <b>tự lưu vào kho</b> theo thư mục <b>ngày / tháng / năm</b> — <button class="linklike" data-action="nav" data-view="kho">mở Kho báo cáo ↗</button></div>`;
}

/* ===== View: Hằng ngày ===== */
async function renderDaily() {
  const rep = await api(`/reports/daily?date=${state.date}`);
  const tasks = filterTasks(rep.tasks, state.filters.dailyMember, state.filters.dailyStatus);
  const isToday = state.date === meta.today;
  return `<div class="toolbar">
      <div class="datenav"><button class="btn sm" data-action="day-prev">‹</button><input type="date" value="${state.date}" data-change="daily-date"><button class="btn sm" data-action="day-next">›</button>
        ${isToday ? `<span class="badge orange">Hôm nay</span>` : `<button class="btn sm" data-action="day-today">Về hôm nay</button>`}</div>
      <div class="spacer"></div>${memberFilterSelect("daily-member", state.filters.dailyMember)}${statusFilterSelect("daily-status", state.filters.dailyStatus)}
      <a class="btn" href="/api/reports/daily.xlsx?date=${state.date}" download>⬇ Excel ngày</a><a class="btn" href="/api/reports/daily.csv?date=${state.date}" download>⬇ CSV</a>
    </div>${statCards(rep.summary)}
    <div class="sec-title">Danh sách công việc ngày ${rep.date_label} (${tasks.length})</div>
    <div class="card">${taskTable(tasks, false)}</div>`;
}

/* ===== View: Phân công tháng ===== */
function chipHtml(t) {
  return `<div class="chip st-${t.status}${t.overdue ? " overdue" : ""}" draggable="true" data-task-id="${t.id}" data-action="open-task" data-id="${t.id}" title="${esc(t.title)} — ${esc(t.member_name)}">
    <span class="dot" style="background:${t.member_color}"></span><span class="chip-title">${esc(t.title)}</span></div>`;
}
async function renderMonth() {
  const [tasks, rep] = await Promise.all([api(`/tasks?month=${state.month}`), api(`/reports/monthly?month=${state.month}`)]);
  const shown = filterTasks(tasks, state.filters.monthMember, "");
  const byDate = {}; shown.forEach((t) => { (byDate[t.work_date] = byDate[t.work_date] || []).push(t); });
  const [y, m] = state.month.split("-").map(Number);
  const startOffset = (new Date(y, m - 1, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(y, m, 0).getDate();
  const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;
  let cells = "";
  for (let i = 0; i < totalCells; i++) {
    const d = new Date(y, m - 1, i - startOffset + 1), ds = isoOf(d);
    const other = d.getMonth() !== m - 1, dayTasks = byDate[ds] || [];
    const chips = dayTasks.slice(0, 3).map(chipHtml).join("");
    const more = dayTasks.length > 3 ? `<button class="more-link" data-action="day-detail" data-date="${ds}">+${dayTasks.length - 3} việc khác…</button>` : "";
    cells += `<div class="cal-cell${other ? " other" : ""}${ds === meta.today ? " today" : ""}" data-drop-date="${ds}" data-action="cell-new" data-date="${ds}">
      <div class="cal-daynum">${d.getDate()}</div><div class="cal-chips">${chips}</div>${more}</div>`;
  }
  const heads = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"].map((h) => `<div class="cal-head">${h}</div>`).join("");
  const max = Math.max(1, ...rep.by_member.map((g) => g.total));
  const wlRows = rep.by_member.map((g) => `<div class="wl-row"><span class="who"><span class="dot" style="background:${g.color}"></span><b>${esc(g.name)}</b></span>
      <div class="wl-bar"><span class="total" style="width:${g.total / max * 100}%"></span><span class="done" style="width:${g.hoan_thanh / max * 100}%"></span></div>
      <span class="wl-num">${g.hoan_thanh}/${g.total} việc</span></div>`).join("");
  const s = rep.summary;
  return `<div class="toolbar"><div class="datenav"><button class="btn sm" data-action="month-prev">‹</button><input type="month" value="${state.month}" data-change="month-picker"><button class="btn sm" data-action="month-next">›</button></div>
      <div class="spacer"></div>${memberFilterSelect("month-member", state.filters.monthMember)}
      <a class="btn" href="/api/reports/monthly.xlsx?month=${state.month}" download>⬇ Excel tháng</a>
      <button class="btn primary" data-action="new-task-date" data-date="${meta.today.startsWith(state.month) ? meta.today : state.month + "-01"}">＋ Phân công việc</button></div>
    <div class="month-summary">${monthLabel(state.month)}: tổng <b>${s.total}</b> việc • hoàn thành <b>${s.hoan_thanh}</b> • tỷ lệ <b>${s.ty_le}%</b> • quá hạn <b class="red">${s.qua_han}</b></div>
    <div class="legend"><span><i class="sw" style="background:#cbd5e1"></i>Chưa làm</span><span><i class="sw" style="background:#fbbf24"></i>Đang làm</span><span><i class="sw" style="background:#4ade80"></i>Hoàn thành</span><span><i class="sw" style="background:#f87171"></i>Quá hạn</span></div>
    <div class="cal">${heads}${cells}</div>
    <p class="hint">💡 <b>Kéo thả</b> công việc sang ngày khác để dời lịch • bấm ô ngày để thêm nhanh • bấm vào việc để sửa.</p>
    <div class="sec-title">Khối lượng theo nhân sự — ${monthLabel(state.month)}</div>
    <div class="card wl">${wlRows || `<div class="empty">Chưa có công việc trong tháng.</div>`}</div>`;
}

/* ===== View: Kế hoạch & Gantt ===== */
async function renderKehoach() {
  const tabs = `<div class="tabs">
    <button class="tab${state.planTab === "plans" ? " active" : ""}" data-action="plan-tab" data-tab="plans">📋 Kế hoạch</button>
    <button class="tab${state.planTab === "gantt" ? " active" : ""}" data-action="plan-tab" data-tab="gantt">📊 Biểu đồ Gantt</button></div>`;
  return tabs + (state.planTab === "plans" ? await renderPlans() : await renderGantt());
}
async function renderPlans() {
  const cards = plans.map((p) => `<div class="card tilt plan-card">
      <div class="plan-color-bar" style="background:${p.color}"></div>
      <div class="plan-body">
        <div class="plan-name">${esc(p.name)}</div>
        ${p.description ? `<div class="plan-desc">${esc(p.description)}</div>` : ""}
        <div class="plan-dates">📅 ${fmtDateVN(p.start_date)} → ${fmtDateVN(p.end_date)}</div>
        <div class="plan-meta"><span class="who"><span class="dot" style="background:${p.owner_color}"></span>${esc(p.owner_name)}</span><span>${p.done_tasks}/${p.total_tasks} việc</span></div>
        <div class="progress"><span style="width:${Math.min(100, p.progress)}%"></span></div>
        <div class="plan-meta"><span>Tiến độ</span><b style="color:var(--orange-deep)">${p.progress}%</b></div>
        <div class="plan-actions">
          <button class="btn sm blue" data-action="plan-gantt" data-id="${p.id}">📊 Gantt</button>
          <button class="btn sm" data-action="open-plan" data-id="${p.id}">Sửa</button>
          <button class="btn sm danger" data-action="del-plan" data-id="${p.id}">Xóa</button>
        </div>
      </div></div>`).join("");
  return `<div class="toolbar" style="margin-top:14px"><span class="badge indigo">${plans.length} kế hoạch</span><div class="spacer"></div>
      <button class="btn primary" data-action="add-plan">＋ Tạo kế hoạch</button></div>
    <div class="plan-grid">${cards || `<div class="card empty">Chưa có kế hoạch. Bấm “Tạo kế hoạch” để lập kế hoạch đầu tiên, sau đó gán công việc vào kế hoạch.</div>`}</div>`;
}
function ganttHtml(planList, tasks, from, to) {
  const start = new Date(from + "T00:00:00"), end = new Date(to + "T00:00:00");
  const days = Math.round((end - start) / 86400000) + 1;
  if (days < 1) return `<div class="card empty">Khoảng ngày không hợp lệ.</div>`;
  const dw = days <= 31 ? 34 : days <= 62 ? 24 : days <= 120 ? 14 : 8;
  const trackW = days * dw;
  const idxOf = (iso) => Math.round((new Date(iso + "T00:00:00") - start) / 86400000);
  // header tháng
  let months = "", i = 0;
  while (i < days) {
    const d = new Date(start); d.setDate(d.getDate() + i);
    const mo = d.getMonth(), yr = d.getFullYear(); let j = i;
    while (j < days) { const dd = new Date(start); dd.setDate(dd.getDate() + j); if (dd.getMonth() !== mo || dd.getFullYear() !== yr) break; j++; }
    months += `<div class="g-month" style="width:${(j - i) * dw}px">T${mo + 1}/${yr}</div>`; i = j;
  }
  let dayCells = "";
  for (let k = 0; k < days; k++) {
    const d = new Date(start); d.setDate(d.getDate() + k);
    const wk = d.getDay() === 0 || d.getDay() === 6, isToday = isoOf(d) === meta.today;
    const lbl = dw >= 14 ? d.getDate() : (d.getDate() === 1 || d.getDay() === 1 ? d.getDate() : "");
    dayCells += `<div class="g-day${wk ? " weekend" : ""}${isToday ? " today" : ""}" style="width:${dw}px">${lbl}</div>`;
  }
  const head = `<div class="g-row g-head"><div class="g-label">Kế hoạch / Công việc</div>
    <div class="g-track" style="width:${trackW}px"><div class="g-months">${months}</div><div class="g-days">${dayCells}</div></div></div>`;
  // body
  let body = "", rowCount = 0;
  const taskRow = (t) => {
    const idx = idxOf(t.work_date);
    return `<div class="g-row"><div class="g-label task"><span class="dot" style="background:${t.member_color}"></span><span class="g-name" title="${esc(t.title)}">${esc(t.title)}</span></div>
      <div class="g-track" style="width:${trackW}px;height:34px"><div class="g-task st-${t.status}${t.overdue ? " overdue" : ""}" style="left:${idx * dw + 2}px;width:${Math.max(6, dw - 4)}px" data-action="open-task" data-id="${t.id}" title="${esc(t.title)} — ${fmtDateVN(t.work_date)} (${STATUS[t.status].label})"></div></div></div>`;
  };
  for (const p of planList) {
    const l = Math.max(0, idxOf(p.start_date)), r = Math.min(days - 1, idxOf(p.end_date));
    if (r < 0 || l >= days) continue;
    const pTasks = tasks.filter((t) => t.plan_id === p.id);
    body += `<div class="g-row"><div class="g-label plan"><span class="dot" style="background:${p.color}"></span><span class="g-name" title="${esc(p.name)}">${esc(p.name)}</span></div>
      <div class="g-track" style="width:${trackW}px;height:38px">
        <div class="g-bar" style="left:${l * dw}px;width:${(r - l + 1) * dw}px;background:${p.color}" data-action="open-plan" data-id="${p.id}" title="${esc(p.name)}: ${fmtDateVN(p.start_date)} → ${fmtDateVN(p.end_date)} (${p.progress}%)">
          <div class="g-progress" style="width:${Math.min(100, p.progress)}%"></div><span>${esc(p.name)} · ${p.progress}%</span></div>
      </div></div>`;
    rowCount++;
    pTasks.forEach((t) => { body += taskRow(t); rowCount++; });
  }
  const unassigned = tasks.filter((t) => !t.plan_id);
  if (unassigned.length) {
    body += `<div class="g-row"><div class="g-label g-group-label">Chưa thuộc kế hoạch (${unassigned.length})</div><div class="g-track" style="width:${trackW}px"></div></div>`;
    unassigned.forEach((t) => { body += taskRow(t); rowCount++; });
  }
  if (!rowCount) body = `<div class="empty">Không có kế hoạch / công việc trong khoảng ngày này.</div>`;
  const todayIdx = idxOf(meta.today);
  const todayLine = todayIdx >= 0 && todayIdx < days ? `<div class="g-today-line" style="--today-x:${todayIdx * dw + dw / 2}px"></div>` : "";
  return `<div class="gantt-wrap"><div class="gantt">${head}<div class="g-body">${todayLine}${body}</div></div></div>`;
}
async function renderGantt() {
  if (!state.ganttFrom) { state.ganttFrom = state.month + "-01"; state.ganttTo = isoOf(new Date(Number(state.month.slice(0, 4)), Number(state.month.slice(5, 7)), 0)); }
  const tasks = await api(`/tasks?from=${state.ganttFrom}&to=${state.ganttTo}`);
  const overlapping = plans.filter((p) => p.start_date <= state.ganttTo && p.end_date >= state.ganttFrom);
  return `<div class="toolbar" style="margin-top:14px">
      <div class="datenav"><input type="date" value="${state.ganttFrom}" data-change="gantt-from"><span>→</span><input type="date" value="${state.ganttTo}" data-change="gantt-to"></div>
      <button class="btn sm" data-action="gantt-this-month">Tháng này</button>
      <div class="spacer"></div>
      <div class="legend" style="margin:0"><span><i class="sw" style="background:#2563eb"></i>Kế hoạch</span><span><i class="sw" style="background:#cbd5e1"></i>Chưa làm</span><span><i class="sw" style="background:#fbbf24"></i>Đang làm</span><span><i class="sw" style="background:#4ade80"></i>Hoàn thành</span><span><i class="sw" style="background:#f87171"></i>Quá hạn</span></div>
      <button class="btn primary" data-action="add-plan">＋ Kế hoạch</button></div>
    ${ganttHtml(overlapping, tasks, state.ganttFrom, state.ganttTo)}
    <p class="hint">💡 Thanh màu = kế hoạch (phần sáng = tiến độ hoàn thành) • ô nhỏ = công việc theo ngày • đường cam = hôm nay • bấm thanh/ô để sửa.</p>`;
}

/* ===== View: Báo cáo (ngày / tháng / năm) ===== */
async function renderReports() {
  const tabs = `<div class="tabs">
    <button class="tab${state.reportTab === "ngay" ? " active" : ""}" data-action="report-tab" data-tab="ngay">📅 Ngày</button>
    <button class="tab${state.reportTab === "thang" ? " active" : ""}" data-action="report-tab" data-tab="thang">🗓️ Tháng</button>
    <button class="tab${state.reportTab === "nam" ? " active" : ""}" data-action="report-tab" data-tab="nam">📆 Năm</button></div>`;
  if (state.reportTab === "ngay") {
    const rep = await api(`/reports/daily?date=${state.reportDate}`);
    return tabs + `<div class="toolbar" style="margin-top:14px"><input type="date" value="${state.reportDate}" data-change="report-date"><span class="badge orange">${rep.date_label}</span><div class="spacer"></div>
        <a class="btn primary" href="/api/reports/daily.xlsx?date=${state.reportDate}" download>⬇ Excel</a><a class="btn" href="/api/reports/daily.csv?date=${state.reportDate}" download>⬇ CSV</a></div>
      ${vaultNote()}${statCards(rep.summary)}
      <div class="sec-title">Kết quả theo nhân sự</div><div class="card">${memberTable(rep.by_member)}</div>
      <div class="sec-title">Chi tiết công việc (${rep.tasks.length})</div><div class="card">${taskTable(rep.tasks, false)}</div>`;
  }
  if (state.reportTab === "thang") {
    const rep = await api(`/reports/monthly?month=${state.reportMonth}`);
    const prio = rep.by_priority.map((p) => `<span class="badge prio-${p.priority}">${p.label}: ${p.hoan_thanh}/${p.total}</span>`).join("");
    const chartItems = rep.by_day.map((d) => ({ label: String(d.day), total: d.total, hoan_thanh: d.hoan_thanh }));
    return tabs + `<div class="toolbar" style="margin-top:14px"><input type="month" value="${state.reportMonth}" data-change="report-month"><span class="badge orange">${rep.month_label}</span><div class="spacer"></div>
        <a class="btn primary" href="/api/reports/monthly.xlsx?month=${state.reportMonth}" download>⬇ Excel (4 sheet)</a><a class="btn" href="/api/reports/monthly.csv?month=${state.reportMonth}" download>⬇ CSV</a></div>
      ${vaultNote()}${statCards(rep.summary)}
      <div class="sec-title">Công việc theo ngày — biểu đồ 3D</div>
      <div class="card chart-card"><div class="chart-legend"><span><i class="sw" style="background:#3b82f6"></i>Tổng việc</span><span><i class="sw" style="background:#fb923c"></i>Hoàn thành</span></div>${chart3dHtml(chartItems)}</div>
      <div class="sec-title">Kết quả theo nhân sự</div><div class="card">${memberTable(rep.by_member)}</div>
      <div class="sec-title">Theo độ ưu tiên</div><div class="prio-chips">${prio}</div>
      <details class="card details-card"><summary>Chi tiết ${rep.tasks.length} công việc trong tháng</summary>${taskTable(rep.tasks, true)}</details>`;
  }
  const rep = await api(`/reports/yearly?year=${state.reportYear}`);
  const prio = rep.by_priority.map((p) => `<span class="badge prio-${p.priority}">${p.label}: ${p.hoan_thanh}/${p.total}</span>`).join("");
  return tabs + `<div class="toolbar" style="margin-top:14px"><input type="number" min="1900" max="2200" value="${state.reportYear}" data-change="report-year" style="width:110px"><span class="badge orange">${rep.year_label}</span><div class="spacer"></div>
      <a class="btn primary" href="/api/reports/yearly.xlsx?year=${state.reportYear}" download>⬇ Excel (4 sheet)</a><a class="btn" href="/api/reports/yearly.csv?year=${state.reportYear}" download>⬇ CSV</a></div>
    ${vaultNote()}${statCards(rep.summary)}
    <div class="sec-title">Công việc theo tháng — biểu đồ 3D</div>
    <div class="card chart-card"><div class="chart-legend"><span><i class="sw" style="background:#3b82f6"></i>Tổng việc</span><span><i class="sw" style="background:#fb923c"></i>Hoàn thành</span></div>${chart3dHtml(rep.by_month)}</div>
    <div class="sec-title">Kết quả theo nhân sự</div><div class="card">${memberTable(rep.by_member)}</div>
    <div class="sec-title">Theo độ ưu tiên</div><div class="prio-chips">${prio}</div>
    <details class="card details-card"><summary>Chi tiết ${rep.tasks.length} công việc trong năm</summary>${taskTable(rep.tasks, true)}</details>`;
}

/* ===== View: Kho báo cáo (folder con) ===== */
function fileCard(f) {
  const icon = f.format === "xlsx" ? "📗" : "📄";
  const kindLabel = f.kind === "ngay" ? "Báo cáo ngày" : f.kind === "thang" ? "Báo cáo tháng" : "Báo cáo năm";
  const period = f.kind === "ngay" ? fmtDateVN(f.period) : f.kind === "thang" ? monthLabel(f.period) : "Năm " + f.period;
  return `<div class="card tilt vault-card"><div class="vault-top"><div class="vault-icon ${f.format}">${icon}</div>
      <div class="vault-body"><b>${kindLabel} · ${period}</b><span class="vault-name mono">${esc(f.name)}</span>
      <span class="vault-meta">${fmtSize(f.size)} • ${fmtDateTime(f.created_at)} • ${f.format.toUpperCase()}</span></div></div>
    <div class="vault-actions"><a class="btn sm primary" href="${f.url}" download>⬇ Tải file</a>
      <button class="btn sm" data-action="archive-copy" data-url="${f.url}">🔗 Copy link</button>
      <button class="btn sm danger" data-action="archive-del" data-name="${esc(f.name)}">Xóa</button></div></div>`;
}
async function renderVault() {
  const data = await api("/reports/archive");
  const files = data.files;
  const createBtns = `<button class="btn" data-action="archive-create" data-kind="ngay">＋ Ngày</button>
    <button class="btn" data-action="archive-create" data-kind="thang">＋ Tháng</button>
    <button class="btn" data-action="archive-create" data-kind="nam">＋ Năm</button>
    <button class="btn" data-action="refresh" title="Làm mới">⟳</button>`;
  if (!state.vaultFolder) {
    const folders = [["ngay", "📁", "Báo cáo ngày", "Theo từng ngày"], ["thang", "📁", "Báo cáo tháng", "Theo từng tháng"], ["nam", "📁", "Báo cáo năm", "Theo từng năm"]];
    const cards = folders.map(([kind, ic, name, desc]) => {
      const fs = files.filter((f) => f.kind === kind);
      const size = fs.reduce((a, f) => a + f.size, 0);
      return `<div class="card tilt folder-card" data-action="vault-open" data-kind="${kind}">
        <div class="folder-icon ${kind}">${ic}</div>
        <div class="folder-info"><b>${name}</b><span>${fs.length} file • ${fmtSize(size)}</span><span style="display:block">${desc}</span></div></div>`;
    }).join("");
    return `<div class="toolbar"><span class="badge indigo">${files.length} file tổng</span><div class="spacer"></div>${createBtns}</div>
      <div class="folder-line">📁 Folder gốc: <b>${esc(data.folder)}</b> — chứa 3 thư mục con <b>ngay/</b>, <b>thang/</b>, <b>nam/</b>. Mỗi file có link tải <b>/api/reports/archive/&lt;tên-file&gt;</b>.</div>
      <div class="folder-grid">${cards}</div>`;
  }
  const kind = state.vaultFolder;
  const kindName = kind === "ngay" ? "Báo cáo ngày" : kind === "thang" ? "Báo cáo tháng" : "Báo cáo năm";
  let fs = files.filter((f) => f.kind === kind);
  if (state.vaultFilter !== "all") fs = fs.filter((f) => f.format === state.vaultFilter);
  const sel = (v, lbl) => `<option value="${v}"${state.vaultFilter === v ? " selected" : ""}>${lbl}</option>`;
  return `<div class="crumb"><button class="btn sm" data-action="vault-back">‹ Kho báo cáo</button><span class="sep">/</span><b>${kindName}</b><span class="badge indigo">${fs.length} file</span></div>
    <div class="toolbar"><select data-change="vault-filter">${sel("all", "Tất cả định dạng")}${sel("xlsx", "Excel (.xlsx)")}${sel("csv", "CSV (.csv)")}</select>
      <div class="spacer"></div><button class="btn" data-action="archive-create" data-kind="${kind}">＋ Lưu báo cáo ${kind === "ngay" ? "hôm nay" : kind === "thang" ? "tháng này" : "năm nay"}</button>
      <button class="btn" data-action="refresh">⟳</button></div>
    <div class="vault-grid">${fs.map(fileCard).join("") || `<div class="card empty">Thư mục trống. Bấm “Lưu báo cáo” hoặc xuất file ở mục Báo cáo.</div>`}</div>`;
}

/* ===== View: Lưu trữ ===== */
function storageStat(lbl, num, sub) { return `<div class="card stat tilt"><div class="lbl">${lbl}</div><div class="num">${num}</div><div class="stat-sub">${sub}</div></div>`; }
async function renderStorage() {
  const [s, backups] = await Promise.all([api("/storage"), api("/backups")]);
  const stats = `<div class="stats">${storageStat("Cơ sở dữ liệu", fmtSize(s.db_size), `${s.members} nhân sự • ${s.tasks} việc • ${s.plans} kế hoạch`)}
    ${storageStat("Bản sao lưu", s.backup_count, fmtSize(s.backup_size) + (s.last_backup ? ` • gần nhất ${fmtDateTime(s.last_backup)}` : " • chưa có"))}
    ${storageStat("Kho báo cáo", s.report_count, `${fmtSize(s.report_size)} • ${s.users} tài khoản`)}</div>`;
  const rows = backups.map((b) => `<tr><td class="mono" style="font-size:12px">${esc(b.name)}</td><td>${fmtDateTime(b.created_at)}</td><td class="mono">${fmtSize(b.size)}</td>
      <td class="actions"><a class="btn sm" href="/api/backups/${b.name}" download>⬇ Tải</a><button class="btn sm" data-action="backup-restore" data-name="${b.name}">Khôi phục</button><button class="btn sm danger" data-action="backup-del" data-name="${b.name}">Xóa</button></td></tr>`).join("");
  return `<div class="toolbar"><span class="badge indigo">SQLite • Backup an toàn</span><div class="spacer"></div>
      <button class="btn" data-action="refresh">⟳ Làm mới</button><button class="btn primary" data-action="backup-create">＋ Tạo bản sao lưu</button></div>
    ${stats}<div class="sec-title">Sao lưu cơ sở dữ liệu (data/backups)</div>
    <div class="card">${backups.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Bản sao lưu</th><th>Thời điểm</th><th>Dung lượng</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>` : `<div class="empty">Chưa có bản sao lưu. Bấm “＋ Tạo bản sao lưu”.</div>`}</div>
    <div class="storage-grid">
      <div class="card storage-card"><div class="card-head"><h3 class="card-title">📦 Xuất / Nhập dữ liệu (JSON)</h3></div>
        <p class="muted-p">Xuất toàn bộ nhân sự + kế hoạch + công việc ra .json. Nhập file sẽ <b style="color:var(--red)">thay thế toàn bộ</b> dữ liệu (có xác nhận).</p>
        <div class="btn-row"><a class="btn primary" href="/api/data/export" download>⬇ Xuất toàn bộ JSON</a><button class="btn" data-action="data-import">⬆ Nhập từ file JSON</button></div></div>
      <div class="card storage-card"><div class="card-head"><h3 class="card-title">🗄️ Vị trí lưu trữ</h3></div>
        <div class="kv"><span>Thư mục dữ liệu</span><code>${esc(s.data_dir)}</code></div>
        <div class="kv"><span>File SQLite</span><code>${esc(s.db_path)}</code></div>
        <div class="kv"><span>Backup</span><code>${esc(s.data_dir)}/backups/</code></div>
        <div class="kv"><span>Kho báo cáo</span><code>${esc(s.data_dir)}/reports/{ngay,thang,nam}/</code></div></div>
    </div>`;
}

/* ===== View: Nhân sự ===== */
async function renderMembers() {
  const rep = await api(`/reports/monthly?month=${state.month}`);
  const stats = {}; rep.by_member.forEach((g) => { if (g.member_id) stats[g.member_id] = g; });
  const cards = members.map((m) => {
    const s = stats[m.id] || { total: 0, hoan_thanh: 0, ty_le: 0 };
    return `<div class="card tilt member-card"><div class="member-head"><span class="avatar" style="background:${m.color}">${esc(initials(m.name))}</span>
        <div class="member-info"><b>${esc(m.name)}</b><span>${esc(m.role || "Thành viên")}</span></div></div>
      <div class="member-stats">${monthLabel(state.month)}: <b>${s.total}</b> việc • <b>${s.hoan_thanh}</b> hoàn thành (${s.ty_le}%)</div>
      <div class="progress"><span style="width:${Math.min(100, s.ty_le)}%"></span></div>
      <div class="member-actions"><button class="btn sm" data-action="edit-member" data-id="${m.id}">Sửa</button><button class="btn sm danger" data-action="del-member" data-id="${m.id}">Xóa</button></div></div>`;
  }).join("");
  return `<div class="toolbar"><div class="datenav"><button class="btn sm" data-action="month-prev">‹</button><input type="month" value="${state.month}" data-change="month-picker"><button class="btn sm" data-action="month-next">›</button></div>
      <div class="spacer"></div><button class="btn primary" data-action="add-member">＋ Thêm nhân sự</button></div>
    <div class="member-grid">${cards || `<div class="card empty">Chưa có nhân sự.</div>`}</div>`;
}

/* ===== View: Tài khoản (admin) ===== */
async function renderAccounts() {
  const users = await api("/users");
  const rows = users.map((u) => `<tr><td><b>${esc(u.display_name)}</b></td><td class="mono">${esc(u.username)}</td>
      <td>${u.role === "admin" ? `<span class="badge orange">Quản trị</span>` : `<span class="badge indigo">Thành viên</span>`}</td>
      <td>${fmtDateTime(u.created_at)}</td>
      <td class="actions">${u.id === currentUser.id ? `<span class="badge green">Bạn</span>` : `
        <button class="btn sm" data-action="toggle-role" data-id="${u.id}" data-role="${u.role === "admin" ? "member" : "admin"}">${u.role === "admin" ? "Hạ quyền" : "Lên admin"}</button>
        <button class="btn sm danger" data-action="del-user" data-id="${u.id}">Xóa</button>`}</td></tr>`).join("");
  return `<div class="toolbar"><span class="badge indigo">${users.length} tài khoản</span><div class="spacer"></div>
      <button class="btn primary" data-action="add-user">＋ Tạo tài khoản</button></div>
    <div class="card"><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Họ tên</th><th>Tên đăng nhập</th><th>Vai trò</th><th>Ngày tạo</th><th></th></tr></thead><tbody>${rows}</tbody></table></div></div>
    <p class="hint">💡 Tài khoản đầu tiên là quản trị viên. Thành viên xem và làm việc bình thường nhưng không quản lý được người dùng.</p>`;
}

/* ===== Modal ===== */
function openTaskModal(task = null, presetDate = null) {
  const t = task || { title: "", description: "", member_id: null, plan_id: null, work_date: presetDate || state.date, priority: "trung_binh", status: "chua_lam", note: "" };
  const memberOpts = `<option value="">— Chưa phân công —</option>` + members.map((m) => `<option value="${m.id}"${t.member_id === m.id ? " selected" : ""}>${esc(m.name)}${m.role ? " — " + esc(m.role) : ""}</option>`).join("");
  const planOpts = `<option value="">— Không thuộc kế hoạch —</option>` + plans.map((p) => `<option value="${p.id}"${t.plan_id === p.id ? " selected" : ""}>${esc(p.name)}</option>`).join("");
  const prioOpts = Object.entries(PRIORITY).map(([k, v]) => `<option value="${k}"${t.priority === k ? " selected" : ""}>${v.label}</option>`).join("");
  const statusOpts = Object.entries(STATUS).map(([k, v]) => `<option value="${k}"${t.status === k ? " selected" : ""}>${v.label}</option>`).join("");
  openModal(`<h3>${task ? "Cập nhật công việc" : "Thêm công việc"}</h3>
    <form id="task-form" data-id="${task ? task.id : ""}">
      <div class="field"><label>Tiêu đề *</label><input name="title" required maxlength="300" value="${esc(t.title)}" placeholder="VD: Chuẩn bị báo cáo tuần"></div>
      <div class="field"><label>Mô tả</label><textarea name="description" rows="2">${esc(t.description)}</textarea></div>
      <div class="form-row"><div class="field"><label>Nhân sự</label><select name="member_id">${memberOpts}</select></div>
        <div class="field"><label>Ngày thực hiện *</label><input type="date" name="work_date" required value="${t.work_date}"></div></div>
      <div class="form-row"><div class="field"><label>Kế hoạch</label><select name="plan_id">${planOpts}</select></div>
        <div class="field"><label>Độ ưu tiên</label><select name="priority">${prioOpts}</select></div></div>
      <div class="form-row"><div class="field"><label>Trạng thái</label><select name="status">${statusOpts}</select></div>
        <div class="field"><label>Ghi chú</label><input name="note" value="${esc(t.note)}"></div></div>
      <div class="modal-actions">${task ? `<button type="button" class="btn danger" data-action="del-task" data-id="${task.id}">Xóa</button>` : ""}
        <button type="button" class="btn" data-action="close-modal">Hủy</button><button type="submit" class="btn primary">${task ? "Lưu thay đổi" : "Thêm công việc"}</button></div>
    </form>`);
}
function openPlanModal(plan = null) {
  const p = plan || { name: "", description: "", owner_id: null, start_date: meta.today, end_date: addDays(meta.today, 14), color: PLAN_COLORS[plans.length % PLAN_COLORS.length] };
  const ownerOpts = `<option value="">— Chưa giao —</option>` + members.map((m) => `<option value="${m.id}"${p.owner_id === m.id ? " selected" : ""}>${esc(m.name)}</option>`).join("");
  const swatches = PLAN_COLORS.map((c) => `<label class="swatch"><input type="radio" name="color" value="${c}"${p.color === c ? " checked" : ""}><span style="background:${c}"></span></label>`).join("");
  openModal(`<h3>${plan ? "Cập nhật kế hoạch" : "Tạo kế hoạch"}</h3>
    <form id="plan-form" data-id="${plan ? plan.id : ""}">
      <div class="field"><label>Tên kế hoạch *</label><input name="name" required maxlength="200" value="${esc(p.name)}" placeholder="VD: Chiến dịch marketing cuối năm"></div>
      <div class="field"><label>Mô tả</label><textarea name="description" rows="2">${esc(p.description)}</textarea></div>
      <div class="form-row"><div class="field"><label>Ngày bắt đầu *</label><input type="date" name="start_date" required value="${p.start_date}"></div>
        <div class="field"><label>Ngày kết thúc *</label><input type="date" name="end_date" required value="${p.end_date}"></div></div>
      <div class="field"><label>Người phụ trách</label><select name="owner_id">${ownerOpts}</select></div>
      <div class="field"><label>Màu hiển thị</label><div class="swatches">${swatches}</div></div>
      <div class="modal-actions"><button type="button" class="btn" data-action="close-modal">Hủy</button><button type="submit" class="btn primary">${plan ? "Lưu thay đổi" : "Tạo kế hoạch"}</button></div>
    </form>`);
}
function openMemberModal(member = null) {
  const m = member || { name: "", role: "", color: COLORS[members.length % COLORS.length] };
  const swatches = COLORS.map((c) => `<label class="swatch"><input type="radio" name="color" value="${c}"${m.color === c ? " checked" : ""}><span style="background:${c}"></span></label>`).join("");
  openModal(`<h3>${member ? "Cập nhật nhân sự" : "Thêm nhân sự"}</h3>
    <form id="member-form" data-id="${member ? member.id : ""}">
      <div class="field"><label>Họ tên *</label><input name="name" required maxlength="100" value="${esc(m.name)}"></div>
      <div class="field"><label>Vai trò / Bộ phận</label><input name="role" maxlength="100" value="${esc(m.role)}"></div>
      <div class="field"><label>Màu hiển thị</label><div class="swatches">${swatches}</div></div>
      <div class="modal-actions"><button type="button" class="btn" data-action="close-modal">Hủy</button><button type="submit" class="btn primary">${member ? "Lưu thay đổi" : "Thêm nhân sự"}</button></div>
    </form>`);
}
function openUserModal() {
  openModal(`<h3>Tạo tài khoản</h3>
    <form id="user-form">
      <div class="field"><label>Họ tên hiển thị</label><input name="display_name" maxlength="100" placeholder="VD: Nguyễn Văn A"></div>
      <div class="field"><label>Tên đăng nhập *</label><input name="username" required minlength="3" maxlength="30" placeholder="chữ, số, . _ -"></div>
      <div class="field"><label>Mật khẩu * (≥6 ký tự)</label><input name="password" type="password" required minlength="6"></div>
      <div class="field"><label>Vai trò</label><select name="role"><option value="member">Thành viên</option><option value="admin">Quản trị viên</option></select></div>
      <div class="modal-actions"><button type="button" class="btn" data-action="close-modal">Hủy</button><button type="submit" class="btn primary">Tạo tài khoản</button></div>
    </form>`);
}
function openUserMenu() {
  const u = currentUser;
  openModal(`<h3>👤 ${esc(u.display_name)}</h3>
    <p class="confirm-text">Tên đăng nhập: <b class="mono">${esc(u.username)}</b> · Vai trò: <b>${u.role === "admin" ? "Quản trị viên" : "Thành viên"}</b></p>
    <form id="password-form">
      <div class="field"><label>Mật khẩu hiện tại</label><input name="old_password" type="password" required></div>
      <div class="field"><label>Mật khẩu mới (≥6 ký tự)</label><input name="new_password" type="password" required minlength="6"></div>
      <div class="modal-actions"><button type="button" class="btn danger" data-action="logout">Đăng xuất</button>
        <button type="button" class="btn" data-action="close-modal">Đóng</button><button type="submit" class="btn primary">Đổi mật khẩu</button></div>
    </form>`);
}
function openDayDetail(dateStr, tasks) {
  openModal(`<h3>Công việc ngày ${fmtDateVN(dateStr)}</h3><div class="day-modal-list">${taskTable(tasks, false)}</div>
    <div class="modal-actions"><button class="btn" data-action="close-modal">Đóng</button><button class="btn primary" data-action="new-task-date" data-date="${dateStr}">＋ Thêm vào ngày này</button></div>`, true);
}
function pickImportFile() {
  const input = document.createElement("input"); input.type = "file"; input.accept = ".json,application/json";
  input.addEventListener("change", async () => {
    const file = input.files && input.files[0]; if (!file) return;
    try {
      const payload = JSON.parse(await file.text());
      const nM = Array.isArray(payload.members) ? payload.members.length : "?";
      const nP = Array.isArray(payload.plans) ? payload.plans.length : 0;
      const nT = Array.isArray(payload.tasks) ? payload.tasks.length : "?";
      showConfirm(`Nhập "${file.name}" (${nM} nhân sự, ${nP} kế hoạch, ${nT} việc)? Toàn bộ dữ liệu hiện tại sẽ bị THAY THẾ.`, async () => {
        const res = await api("/data/import", { method: "POST", body: JSON.stringify(payload) });
        toast(`Đã nhập ${res.members} nhân sự, ${res.plans} kế hoạch, ${res.tasks} việc`); await render();
      }, "Nhập dữ liệu");
    } catch (err) { toast("File JSON không hợp lệ: " + err.message, "err"); }
  });
  input.click();
}

/* ===== Xác thực ===== */
function showAuth() { $("#auth-screen").classList.remove("hidden"); $("#app").classList.add("hidden"); }
function renderUserArea() {
  const u = currentUser;
  $("#user-area").innerHTML = `<button class="user-chip" data-action="user-menu" title="Tài khoản & đăng xuất">
    <span class="user-avatar">${esc(initials(u.display_name))}</span><span>${esc(u.display_name)}</span>
    ${u.role === "admin" ? `<span class="badge orange">Admin</span>` : ""}</button>`;
  $("#nav-accounts").classList.toggle("hidden", u.role !== "admin");
}
async function bootApp() {
  $("#auth-screen").classList.add("hidden"); $("#app").classList.remove("hidden");
  try { meta = await api("/meta"); } catch (_) {}
  state.date = meta.today; state.month = meta.today.slice(0, 7);
  state.reportDate = meta.today; state.reportMonth = meta.today.slice(0, 7); state.reportYear = meta.today.slice(0, 4);
  renderUserArea();
  const v = location.hash.replace("#/", "");
  state.view = VIEWS[v] ? v : "ngay";
  await render();
}

/* ===== Render & điều hướng ===== */
async function render() {
  let v = state.view;
  if (v === "taikhoan" && currentUser.role !== "admin") { v = state.view = "ngay"; }
  $("#view-title").textContent = VIEWS[v].title; $("#view-sub").textContent = VIEWS[v].sub;
  document.querySelectorAll(".nav-item").forEach((b) => b.classList.toggle("active", b.dataset.view === v));
  const el = $("#view"); el.innerHTML = `<div class="card empty">Đang tải dữ liệu…</div>`;
  try {
    [members, plans] = await Promise.all([api("/members"), api("/plans")]);
    if (v === "ngay") el.innerHTML = await renderDaily();
    else if (v === "thang") el.innerHTML = await renderMonth();
    else if (v === "kehoach") el.innerHTML = await renderKehoach();
    else if (v === "baocao") el.innerHTML = await renderReports();
    else if (v === "kho") el.innerHTML = await renderVault();
    else if (v === "luutru") el.innerHTML = await renderStorage();
    else if (v === "taikhoan") el.innerHTML = await renderAccounts();
    else el.innerHTML = await renderMembers();
  } catch (err) {
    if (err.status === 401) { showAuth(); return; }
    el.innerHTML = `<div class="card empty">Lỗi tải dữ liệu: ${esc(err.message)}</div>`;
  }
}
window.addEventListener("hashchange", () => {
  const v = location.hash.replace("#/", "");
  if (VIEWS[v] && v !== state.view && currentUser) { state.view = v; render(); }
});

/* ===== Sự kiện click ===== */
document.addEventListener("click", async (e) => {
  const el = e.target.closest("[data-action]"); if (!el) return;
  const a = el.dataset.action;
  try {
    switch (a) {
      case "nav": location.hash = "#/" + el.dataset.view; break;
      case "refresh": await render(); break;
      case "auth-tab": {
        const tab = el.dataset.tab;
        document.querySelectorAll(".auth-tabs .tab").forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
        $("#login-form").classList.toggle("hidden", tab !== "login");
        $("#register-form").classList.toggle("hidden", tab !== "register");
        break;
      }
      case "user-menu": openUserMenu(); break;
      case "logout": await api("/auth/logout", { method: "POST" }); location.reload(); break;
      case "day-prev": state.date = addDays(state.date, -1); render(); break;
      case "day-next": state.date = addDays(state.date, 1); render(); break;
      case "day-today": state.date = meta.today; render(); break;
      case "month-prev": state.month = addMonths(state.month, -1); render(); break;
      case "month-next": state.month = addMonths(state.month, 1); render(); break;
      case "report-tab": state.reportTab = el.dataset.tab; render(); break;
      case "plan-tab": state.planTab = el.dataset.tab; render(); break;
      case "gantt-this-month": state.ganttFrom = state.month + "-01"; state.ganttTo = isoOf(new Date(Number(state.month.slice(0, 4)), Number(state.month.slice(5, 7)), 0)); render(); break;
      case "open-task": openTaskModal(await api("/tasks/" + el.dataset.id)); break;
      case "cell-new": case "new-task-date": openTaskModal(null, el.dataset.date); break;
      case "day-detail": openDayDetail(el.dataset.date, await api(`/tasks?date=${el.dataset.date}`)); break;
      case "del-task": { const id = el.dataset.id; showConfirm("Xóa công việc này?", async () => { await api("/tasks/" + id, { method: "DELETE" }); toast("Đã xóa công việc"); await render(); }); break; }
      case "add-plan": openPlanModal(); break;
      case "open-plan": { const p = plans.find((x) => x.id === Number(el.dataset.id)); if (p) openPlanModal(p); break; }
      case "plan-gantt": { const p = plans.find((x) => x.id === Number(el.dataset.id)); if (p) { state.ganttFrom = p.start_date; state.ganttTo = p.end_date; state.planTab = "gantt"; render(); } break; }
      case "del-plan": { const id = el.dataset.id; showConfirm("Xóa kế hoạch này? Công việc thuộc kế hoạch sẽ chuyển về 'Không thuộc kế hoạch'.", async () => { await api("/plans/" + id, { method: "DELETE" }); toast("Đã xóa kế hoạch"); await render(); }); break; }
      case "add-member": openMemberModal(); break;
      case "edit-member": { const m = members.find((x) => x.id === Number(el.dataset.id)); if (m) openMemberModal(m); break; }
      case "del-member": { const id = el.dataset.id; showConfirm("Xóa nhân sự này? Việc đã giao sẽ về 'Chưa phân công'.", async () => { await api("/members/" + id, { method: "DELETE" }); toast("Đã xóa nhân sự"); await render(); }); break; }
      case "vault-open": state.vaultFolder = el.dataset.kind; state.vaultFilter = "all"; render(); break;
      case "vault-back": state.vaultFolder = ""; render(); break;
      case "archive-create": {
        const kind = el.dataset.kind;
        const period = kind === "ngay" ? meta.today : kind === "thang" ? meta.today.slice(0, 7) : meta.today.slice(0, 4);
        await api("/reports/archive", { method: "POST", body: JSON.stringify({ kind, period, format: "xlsx" }) });
        await api("/reports/archive", { method: "POST", body: JSON.stringify({ kind, period, format: "csv" }) });
        toast("Đã lưu báo cáo vào kho (Excel + CSV)"); await render(); break;
      }
      case "archive-copy": { const ok = await copyText(location.origin + el.dataset.url); toast(ok ? "Đã copy link tải báo cáo" : "Không copy được", ok ? "ok" : "err"); break; }
      case "archive-del": { const name = el.dataset.name; showConfirm(`Xóa file "${name}" khỏi kho?`, async () => { await api("/reports/archive/" + encodeURIComponent(name), { method: "DELETE" }); toast("Đã xóa file"); await render(); }); break; }
      case "backup-create": { const b = await api("/backups", { method: "POST" }); toast("Đã tạo bản sao lưu: " + b.name); await render(); break; }
      case "backup-restore": { const name = el.dataset.name; showConfirm(`Khôi phục từ "${name}"? Dữ liệu hiện tại sẽ thay thế (app tự tạo bản an toàn trước).`, async () => { await api(`/backups/${name}/restore`, { method: "POST" }); toast("Đã khôi phục dữ liệu"); await render(); }, "Khôi phục"); break; }
      case "backup-del": { const name = el.dataset.name; showConfirm(`Xóa bản sao lưu "${name}"?`, async () => { await api("/backups/" + name, { method: "DELETE" }); toast("Đã xóa bản sao lưu"); await render(); }); break; }
      case "data-import": pickImportFile(); break;
      case "add-user": openUserModal(); break;
      case "toggle-role": await api(`/users/${el.dataset.id}/role`, { method: "PUT", body: JSON.stringify({ role: el.dataset.role }) }); toast("Đã đổi quyền"); await render(); break;
      case "del-user": { const id = el.dataset.id; showConfirm("Xóa tài khoản này?", async () => { await api("/users/" + id, { method: "DELETE" }); toast("Đã xóa tài khoản"); await render(); }); break; }
      case "close-modal": closeModal(); pendingConfirm = null; break;
      case "confirm-yes": { const fn = pendingConfirm; pendingConfirm = null; closeModal(); if (fn) await fn(); break; }
    }
  } catch (err) { handleErr(err); }
});

/* ===== Sự kiện change ===== */
document.addEventListener("change", async (e) => {
  const el = e.target.closest("[data-change]"); if (!el) return;
  const k = el.dataset.change;
  try {
    if (k === "task-status") { await api("/tasks/" + el.dataset.id, { method: "PUT", body: JSON.stringify({ status: el.value }) }); toast("Đã cập nhật trạng thái"); await render(); return; }
    if (k === "daily-date" && el.value) state.date = el.value;
    else if (k === "month-picker" && el.value) state.month = el.value;
    else if (k === "report-date" && el.value) state.reportDate = el.value;
    else if (k === "report-month" && el.value) state.reportMonth = el.value;
    else if (k === "report-year" && el.value) state.reportYear = el.value;
    else if (k === "gantt-from" && el.value) state.ganttFrom = el.value;
    else if (k === "gantt-to" && el.value) state.ganttTo = el.value;
    else if (k === "daily-member") state.filters.dailyMember = el.value;
    else if (k === "daily-status") state.filters.dailyStatus = el.value;
    else if (k === "month-member") state.filters.monthMember = el.value;
    else if (k === "vault-filter") state.vaultFilter = el.value;
    await render();
  } catch (err) { handleErr(err); }
});

/* ===== Sự kiện submit ===== */
document.addEventListener("submit", async (e) => {
  const id = e.target.id;
  if (id === "login-form" || id === "register-form") {
    e.preventDefault();
    const fd = new FormData(e.target);
    const isReg = id === "register-form";
    const body = isReg
      ? { username: String(fd.get("username") || "").trim(), password: String(fd.get("password") || ""), display_name: String(fd.get("display_name") || "").trim() }
      : { username: String(fd.get("username") || "").trim(), password: String(fd.get("password") || "") };
    try {
      currentUser = await api(isReg ? "/auth/register" : "/auth/login", { method: "POST", body: JSON.stringify(body) });
      toast(isReg ? "Tạo tài khoản thành công!" : "Đăng nhập thành công!");
      await bootApp();
    } catch (err) { toast(err.message, "err"); }
    return;
  }
  if (id === "password-form") {
    e.preventDefault(); const fd = new FormData(e.target);
    try { await api("/auth/password", { method: "POST", body: JSON.stringify({ old_password: String(fd.get("old_password")), new_password: String(fd.get("new_password")) }) }); toast("Đã đổi mật khẩu"); closeModal(); }
    catch (err) { toast(err.message, "err"); }
    return;
  }
  if (id === "task-form") {
    e.preventDefault(); const f = e.target, fd = new FormData(f);
    const body = { title: String(fd.get("title") || "").trim(), description: String(fd.get("description") || ""), member_id: fd.get("member_id") ? Number(fd.get("member_id")) : null, plan_id: fd.get("plan_id") ? Number(fd.get("plan_id")) : null, work_date: String(fd.get("work_date") || ""), priority: String(fd.get("priority") || "trung_binh"), status: String(fd.get("status") || "chua_lam"), note: String(fd.get("note") || "") };
    if (!body.title) { toast("Vui lòng nhập tiêu đề", "err"); return; }
    try { const tid = f.dataset.id; if (tid) { await api("/tasks/" + tid, { method: "PUT", body: JSON.stringify(body) }); toast("Đã cập nhật công việc"); } else { await api("/tasks", { method: "POST", body: JSON.stringify(body) }); toast("Đã thêm công việc"); } closeModal(); await render(); }
    catch (err) { handleErr(err); }
    return;
  }
  if (id === "plan-form") {
    e.preventDefault(); const f = e.target, fd = new FormData(f);
    const body = { name: String(fd.get("name") || "").trim(), description: String(fd.get("description") || ""), owner_id: fd.get("owner_id") ? Number(fd.get("owner_id")) : null, start_date: String(fd.get("start_date") || ""), end_date: String(fd.get("end_date") || ""), color: String(fd.get("color") || PLAN_COLORS[0]) };
    if (!body.name) { toast("Vui lòng nhập tên kế hoạch", "err"); return; }
    if (body.end_date < body.start_date) { toast("Ngày kết thúc phải sau ngày bắt đầu", "err"); return; }
    try { const pid = f.dataset.id; if (pid) { await api("/plans/" + pid, { method: "PUT", body: JSON.stringify(body) }); toast("Đã cập nhật kế hoạch"); } else { await api("/plans", { method: "POST", body: JSON.stringify(body) }); toast("Đã tạo kế hoạch"); } closeModal(); await render(); }
    catch (err) { handleErr(err); }
    return;
  }
  if (id === "member-form") {
    e.preventDefault(); const f = e.target, fd = new FormData(f);
    const body = { name: String(fd.get("name") || "").trim(), role: String(fd.get("role") || "").trim(), color: String(fd.get("color") || COLORS[0]) };
    if (!body.name) { toast("Vui lòng nhập họ tên", "err"); return; }
    try { const mid = f.dataset.id; if (mid) { await api("/members/" + mid, { method: "PUT", body: JSON.stringify(body) }); toast("Đã cập nhật nhân sự"); } else { await api("/members", { method: "POST", body: JSON.stringify(body) }); toast("Đã thêm nhân sự"); } closeModal(); await render(); }
    catch (err) { handleErr(err); }
    return;
  }
  if (id === "user-form") {
    e.preventDefault(); const fd = new FormData(e.target);
    const body = { username: String(fd.get("username") || "").trim(), password: String(fd.get("password") || ""), display_name: String(fd.get("display_name") || "").trim(), role: String(fd.get("role") || "member") };
    try { await api("/users", { method: "POST", body: JSON.stringify(body) }); toast("Đã tạo tài khoản"); closeModal(); await render(); }
    catch (err) { handleErr(err); }
    return;
  }
});

/* ===== Kéo thả lịch tháng ===== */
document.addEventListener("dragstart", (e) => { const chip = e.target.closest && e.target.closest(".chip"); if (!chip) return; e.dataTransfer.setData("text/plain", chip.dataset.taskId); e.dataTransfer.effectAllowed = "move"; });
document.addEventListener("dragover", (e) => { const cell = e.target.closest && e.target.closest("[data-drop-date]"); if (cell) { e.preventDefault(); cell.classList.add("drop-hover"); } });
document.addEventListener("dragleave", (e) => { const cell = e.target.closest && e.target.closest("[data-drop-date]"); if (cell) cell.classList.remove("drop-hover"); });
document.addEventListener("drop", async (e) => {
  const cell = e.target.closest && e.target.closest("[data-drop-date]"); if (!cell) return;
  e.preventDefault(); cell.classList.remove("drop-hover");
  const id = e.dataTransfer.getData("text/plain"); if (!id) return;
  const date = cell.dataset.dropDate;
  try { const t = await api("/tasks/" + id); if (t.work_date === date) return; await api("/tasks/" + id, { method: "PUT", body: JSON.stringify({ work_date: date }) }); toast(`Đã dời việc sang ${fmtDateVN(date)}`); await render(); }
  catch (err) { handleErr(err); }
});

/* ===== Khởi động ===== */
$("#btn-new-task").addEventListener("click", () => {
  const preset = state.view === "thang" ? (meta.today.startsWith(state.month) ? meta.today : state.month + "-01") : state.date;
  openTaskModal(null, preset);
});
initBackground();
(async function init() {
  try { currentUser = await api("/auth/me"); await bootApp(); }
  catch (err) { showAuth(); }
})();
