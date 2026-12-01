/* Quản lý công việc — HI-TECH 3D CONSOLE (frontend thuần JS, không dependency) */
"use strict";

/* ===== Hằng số & trạng thái ===== */
const STATUS = {
  chua_lam: { label: "Chưa làm", cls: "gray" },
  dang_lam: { label: "Đang làm", cls: "amber" },
  hoan_thanh: { label: "Hoàn thành", cls: "green" },
};
const PRIORITY = {
  cao: { label: "Cao" },
  trung_binh: { label: "Trung bình" },
  thap: { label: "Thấp" },
};
const COLORS = ["#22d3ee", "#a78bfa", "#34d399", "#fbbf24", "#fb7185", "#38bdf8", "#f472b6", "#4ade80"];
const VIEWS = {
  ngay: { title: "Công việc hằng ngày", sub: "Theo dõi và cập nhật tiến độ công việc trong ngày" },
  thang: { title: "Phân công công việc trong tháng", sub: "Giao việc theo ngày, cân đối khối lượng giữa các nhân sự" },
  baocao: { title: "Báo cáo", sub: "Báo cáo ngày & tháng tổng hợp từ dữ liệu — xuất Excel / CSV, tự lưu vào kho" },
  kho: { title: "Kho báo cáo", sub: "Folder lưu file báo cáo — mỗi file một link tải trực tiếp" },
  luutru: { title: "Lưu trữ dữ liệu", sub: "Sao lưu, khôi phục SQLite và xuất / nhập toàn bộ dữ liệu JSON" },
  nhansu: { title: "Nhân sự", sub: "Thành viên nhóm và khối lượng công việc trong tháng" },
};
const REDUCED = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const state = {
  view: "ngay",
  date: null,
  month: null,
  reportTab: "ngay",
  reportDate: null,
  reportMonth: null,
  vaultFilter: "all",
  chartRot: { rx: 56, rz: -32 },
  filters: { dailyMember: "", dailyStatus: "", monthMember: "" },
};
let members = [];
let meta = { today: localToday() };
let pendingConfirm = null;

/* ===== Tiện ích ===== */
const $ = (sel, el = document) => el.querySelector(sel);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function localToday() { return isoOf(new Date()); }
function isoOf(d) {
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}
function addDays(iso, n) {
  const d = new Date(iso + "T00:00:00");
  d.setDate(d.getDate() + n);
  return isoOf(d);
}
function addMonths(ym, n) {
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
}
function fmtDateVN(iso) {
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}
function monthLabel(ym) {
  const [y, m] = ym.split("-");
  return `Tháng ${Number(m)}/${y}`;
}
function fmtSize(b) {
  if (b < 1024) return b + " B";
  if (b < 1024 * 1024) return (b / 1024).toFixed(1) + " KB";
  return (b / 1024 / 1024).toFixed(2) + " MB";
}
function fmtDateTime(iso) {
  if (!iso) return "—";
  const [d, t] = iso.split("T");
  return fmtDateVN(d) + (t ? " " + t.slice(0, 5) : "");
}
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; }
  catch (_) {
    const ta = document.createElement("textarea");
    ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select();
    let ok = false;
    try { ok = document.execCommand("copy"); } catch (__) { /* bỏ qua */ }
    ta.remove();
    return ok;
  }
}

async function api(path, opts = {}) {
  const res = await fetch("/api" + path, { headers: { "Content-Type": "application/json" }, ...opts });
  if (!res.ok) {
    let msg = "Lỗi " + res.status;
    try {
      const j = await res.json();
      if (typeof j.detail === "string") msg = j.detail;
      else if (Array.isArray(j.detail) && j.detail[0]) msg = j.detail[0].msg || msg;
    } catch (_) { /* giữ msg mặc định */ }
    throw new Error(msg);
  }
  return res.status === 204 ? null : res.json();
}

function toast(msg, type = "ok") {
  const el = document.createElement("div");
  el.className = "toast" + (type === "err" ? " err" : "");
  el.textContent = msg;
  $("#toast-root").appendChild(el);
  setTimeout(() => el.remove(), 3200);
}

/* ===== Nền hạt 3D (warp starfield, parallax theo chuột) ===== */
function initBackground() {
  const canvas = $("#bg-canvas");
  if (!canvas || !canvas.getContext) return;
  const ctx = canvas.getContext("2d");
  const DPR = Math.min(2, window.devicePixelRatio || 1);
  const FOV = 420, N = 150;
  let W = 0, H = 0;
  const mouse = { x: .5, y: .5 };
  const spawn = (z) => ({
    x: (Math.random() - .5) * 1700,
    y: (Math.random() - .5) * 1100,
    z: z ?? (20 + Math.random() * 1180),
    c: Math.random() < .68 ? "34,211,238" : "167,139,250",
    s: .6 + Math.random() * 1.7,
    tw: 1 + Math.random() * 3,
  });
  const pts = Array.from({ length: N }, () => spawn());
  function resize() {
    W = canvas.width = Math.floor(innerWidth * DPR);
    H = canvas.height = Math.floor(innerHeight * DPR);
    canvas.style.width = innerWidth + "px";
    canvas.style.height = innerHeight + "px";
  }
  addEventListener("resize", resize);
  addEventListener("mousemove", (e) => { mouse.x = e.clientX / innerWidth; mouse.y = e.clientY / innerHeight; });
  resize();
  let t = 0;
  (function frame() {
    t += .016;
    ctx.clearRect(0, 0, W, H);
    const cx = W / 2 + (mouse.x - .5) * 70 * DPR;
    const cy = H / 2 + (mouse.y - .5) * 46 * DPR;
    for (const p of pts) {
      if (!REDUCED) {
        p.z -= 1.5;
        if (p.z < 20) Object.assign(p, spawn(1200));
      }
      const k = FOV / p.z;
      const sx = cx + p.x * k * DPR, sy = cy + p.y * k * DPR;
      if (sx < -20 || sx > W + 20 || sy < -20 || sy > H + 20) continue;
      const depth = 1 - p.z / 1200;
      const a = Math.max(0, Math.min(.7, depth * .8)) * (.7 + .3 * Math.sin(t * p.tw));
      const r = Math.max(.4, p.s * k * DPR * 1.15);
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, 6.2832);
      ctx.fillStyle = `rgba(${p.c},${a.toFixed(3)})`;
      ctx.fill();
    }
    requestAnimationFrame(frame);
  })();
}

/* ===== Hiệu ứng nghiêng 3D cho thẻ .tilt ===== */
let tiltEl = null;
function applyTilt(el, e) {
  const r = el.getBoundingClientRect();
  const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
  const rx = (py - .5) * -8, ry = (px - .5) * 10;
  el.style.transform = `perspective(900px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateZ(6px)`;
  el.style.setProperty("--mx", (px * 100).toFixed(1) + "%");
  el.style.setProperty("--my", (py * 100).toFixed(1) + "%");
}
function resetTilt(el) { el.style.transform = ""; }
document.addEventListener("mousemove", (e) => {
  if (REDUCED) return;
  const el = e.target.closest ? e.target.closest(".tilt") : null;
  if (tiltEl && tiltEl !== el) { resetTilt(tiltEl); tiltEl = null; }
  if (el) { tiltEl = el; applyTilt(el, e); }
});
document.addEventListener("mouseleave", () => { if (tiltEl) { resetTilt(tiltEl); tiltEl = null; } });

/* ===== Biểu đồ cột 3D (CSS cuboid) + kéo để xoay ===== */
function cuboid(h, cls, title) {
  if (h < 1) return `<div class="bar3d ${cls}" style="--h:0px"></div>`;
  return `<div class="bar3d ${cls}" style="--h:${h.toFixed(1)}px" title="${esc(title)}">
    <i class="f-top"></i><i class="f-front"></i><i class="f-back"></i><i class="f-left"></i><i class="f-right"></i>
  </div>`;
}
function chart3dHtml(byDay) {
  const max = Math.max(1, ...byDay.map((d) => d.total));
  const days = byDay.length;
  const target = Math.min(720, Math.max(300, innerWidth - 160));
  const scale = Math.min(1, target / (days * 28));
  const bars = byDay.map((d) => {
    const hT = d.total / max * 120;
    const hD = d.hoan_thanh / max * 120;
    return `<div class="day3d">
      ${cuboid(hT, "bar-total", `Ngày ${d.day}: ${d.total} việc`)}
      ${cuboid(hD, "bar-done", `Ngày ${d.day}: ${d.hoan_thanh} hoàn thành`)}
      <span class="day3d-label">${d.day}</span>
    </div>`;
  }).join("");
  return `<div class="chart3d-scene" id="chart3d-scene">
    <div class="chart3d-float">
      <div class="chart3d" id="chart3d" style="--s:${scale.toFixed(3)};--rx:${state.chartRot.rx}deg;--rz:${state.chartRot.rz}deg">
        <div class="chart3d-floor"></div>
        <div class="chart3d-row">${bars}</div>
      </div>
    </div>
    <div class="chart3d-hint">🖱️ KÉO ĐỂ XOAY BIỂU ĐỒ 3D</div>
  </div>`;
}
let drag3d = null;
document.addEventListener("pointerdown", (e) => {
  const sc = e.target.closest && e.target.closest("#chart3d-scene");
  if (!sc) return;
  e.preventDefault();
  drag3d = { x: e.clientX, y: e.clientY, rx: state.chartRot.rx, rz: state.chartRot.rz };
  sc.classList.add("grabbing");
});
document.addEventListener("pointermove", (e) => {
  if (!drag3d) return;
  state.chartRot.rz = Math.max(-75, Math.min(35, drag3d.rz + (e.clientX - drag3d.x) * .3));
  state.chartRot.rx = Math.max(18, Math.min(82, drag3d.rx - (e.clientY - drag3d.y) * .3));
  const el = $("#chart3d");
  if (el) {
    el.style.setProperty("--rx", state.chartRot.rx + "deg");
    el.style.setProperty("--rz", state.chartRot.rz + "deg");
  }
});
function endDrag3d() {
  drag3d = null;
  const sc = $("#chart3d-scene");
  if (sc) sc.classList.remove("grabbing");
}
document.addEventListener("pointerup", endDrag3d);
document.addEventListener("pointercancel", endDrag3d);

/* ===== Modal ===== */
function openModal(html, wide = false) {
  const root = $("#modal-root");
  root.innerHTML = `<div class="overlay"><div class="modal${wide ? " wide" : ""}">${html}</div></div>`;
  root.querySelector(".overlay").addEventListener("click", (e) => {
    if (e.target.classList.contains("overlay")) closeModal();
  });
}
function closeModal() { $("#modal-root").innerHTML = ""; }
function showConfirm(message, onYes, label = "Xóa") {
  pendingConfirm = onYes;
  openModal(`
    <h3>Xác nhận</h3>
    <p class="confirm-text">${esc(message)}</p>
    <div class="modal-actions">
      <button class="btn" data-action="close-modal">Hủy</button>
      <button class="btn danger-solid" data-action="confirm-yes">${esc(label)}</button>
    </div>`);
}
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") { closeModal(); pendingConfirm = null; }
});

/* ===== Các khối HTML dùng chung ===== */
function statCards(s) {
  const items = [
    ["Tổng công việc", s.total, ""],
    ["Hoàn thành", s.hoan_thanh, "green"],
    ["Đang làm", s.dang_lam, "amber"],
    ["Chưa làm", s.chua_lam, "gray"],
    ["Quá hạn", s.qua_han, "red"],
  ];
  const cards = items.map(([lbl, num, cls]) =>
    `<div class="card stat tilt ${cls}"><div class="lbl">${lbl}</div><div class="num">${num}</div></div>`).join("");
  return `<div class="stats">${cards}
    <div class="card stat rate tilt"><div class="lbl">Tỷ lệ hoàn thành</div><div class="num">${s.ty_le}%</div>
      <div class="progress"><span style="width:${Math.min(100, s.ty_le)}%"></span></div></div>
  </div>`;
}

function statusSelect(t) {
  const opts = Object.entries(STATUS).map(([k, v]) =>
    `<option value="${k}"${t.status === k ? " selected" : ""}>${v.label}</option>`).join("");
  return `<select class="status-select ${STATUS[t.status].cls}" data-change="task-status" data-id="${t.id}" title="Đổi trạng thái">${opts}</select>`;
}

function taskTable(tasks, showDate) {
  if (!tasks.length) {
    return `<div class="empty">Không có công việc nào. Bấm “＋ Thêm công việc” để tạo mới.</div>`;
  }
  const rows = tasks.map((t) => `
    <tr>
      <td><div class="task-title">${esc(t.title)}</div>${t.description ? `<div class="task-desc">${esc(t.description)}</div>` : ""}</td>
      ${showDate ? `<td class="mono">${fmtDateVN(t.work_date)}</td>` : ""}
      <td><span class="who"><span class="dot" style="background:${t.member_color};color:${t.member_color}"></span>${esc(t.member_name)}</span></td>
      <td><span class="badge prio-${t.priority}">${PRIORITY[t.priority].label}</span></td>
      <td>${statusSelect(t)}</td>
      <td>${t.overdue ? `<span class="badge red">Quá hạn</span>` : ""}</td>
      <td class="actions">
        <button class="btn sm" data-action="open-task" data-id="${t.id}">Sửa</button>
        <button class="btn sm danger" data-action="del-task" data-id="${t.id}">Xóa</button>
      </td>
    </tr>`).join("");
  return `<table class="tbl">
    <thead><tr>
      <th>Công việc</th>${showDate ? "<th>Ngày</th>" : ""}<th>Nhân sự</th><th>Ưu tiên</th><th>Trạng thái</th><th></th><th></th>
    </tr></thead>
    <tbody>${rows}</tbody>
  </table>`;
}

function memberTable(byMember) {
  if (!byMember.length) return `<div class="empty">Chưa có dữ liệu công việc.</div>`;
  const rows = byMember.map((g) => `
    <tr>
      <td><span class="who"><span class="dot" style="background:${g.color};color:${g.color}"></span><b>${esc(g.name)}</b></span></td>
      <td class="mono">${g.total}</td>
      <td class="mono">${g.hoan_thanh}</td>
      <td class="mono">${g.dang_lam}</td>
      <td class="mono">${g.chua_lam}</td>
      <td>${g.qua_han ? `<span class="badge red">${g.qua_han}</span>` : "0"}</td>
      <td><div class="rate-cell"><div class="progress"><span style="width:${Math.min(100, g.ty_le)}%"></span></div><b>${g.ty_le}%</b></div></td>
    </tr>`).join("");
  return `<table class="tbl">
    <thead><tr><th>Nhân sự</th><th>Tổng việc</th><th>Hoàn thành</th><th>Đang làm</th><th>Chưa làm</th><th>Quá hạn</th><th>Tỷ lệ</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>`;
}

function memberFilterSelect(changeKey, current) {
  const opts = members.map((m) =>
    `<option value="${m.id}"${current === String(m.id) ? " selected" : ""}>${esc(m.name)}</option>`).join("");
  return `<select data-change="${changeKey}" title="Lọc theo nhân sự">
    <option value="">Tất cả nhân sự</option>${opts}
    <option value="none"${current === "none" ? " selected" : ""}>Chưa phân công</option>
  </select>`;
}
function statusFilterSelect(changeKey, current) {
  const opts = Object.entries(STATUS).map(([k, v]) =>
    `<option value="${k}"${current === k ? " selected" : ""}>${v.label}</option>`).join("");
  return `<select data-change="${changeKey}" title="Lọc theo trạng thái"><option value="">Tất cả trạng thái</option>${opts}</select>`;
}
function filterTasks(tasks, memberVal, statusVal) {
  let out = tasks;
  if (memberVal) out = out.filter((t) => memberVal === "none" ? !t.member_id : String(t.member_id) === memberVal);
  if (statusVal) out = out.filter((t) => t.status === statusVal);
  return out;
}
function vaultNote() {
  return `<div class="folder-line">📁 File xuất ra được <b>tự động lưu vào kho</b> (data/reports) —
    <button class="linklike" data-action="nav" data-view="kho">mở Kho báo cáo ↗</button></div>`;
}

/* ===== View: Công việc hằng ngày ===== */
async function renderDaily() {
  const rep = await api(`/reports/daily?date=${state.date}`);
  const f = state.filters;
  const tasks = filterTasks(rep.tasks, f.dailyMember, f.dailyStatus);
  const isToday = state.date === meta.today;
  return `
    <div class="toolbar">
      <div class="datenav">
        <button class="btn sm" data-action="day-prev" title="Ngày trước">‹</button>
        <input type="date" value="${state.date}" data-change="daily-date">
        <button class="btn sm" data-action="day-next" title="Ngày sau">›</button>
        ${isToday ? `<span class="badge indigo">Hôm nay</span>` : `<button class="btn sm" data-action="day-today">Về hôm nay</button>`}
      </div>
      <div class="spacer"></div>
      ${memberFilterSelect("daily-member", f.dailyMember)}
      ${statusFilterSelect("daily-status", f.dailyStatus)}
      <a class="btn" href="/api/reports/daily.xlsx?date=${state.date}" download title="Tải về + tự lưu vào Kho báo cáo">⬇ Excel ngày</a>
      <a class="btn" href="/api/reports/daily.csv?date=${state.date}" download title="Tải về + tự lưu vào Kho báo cáo">⬇ CSV</a>
    </div>
    ${statCards(rep.summary)}
    <div class="sec-title">Danh sách công việc ngày ${rep.date_label} (${tasks.length})</div>
    <div class="card">${taskTable(tasks, false)}</div>`;
}

/* ===== View: Phân công tháng ===== */
function chipHtml(t) {
  return `<div class="chip st-${t.status}${t.overdue ? " overdue" : ""}" draggable="true"
    data-task-id="${t.id}" data-action="open-task" data-id="${t.id}"
    title="${esc(t.title)} — ${esc(t.member_name)} (${STATUS[t.status].label})">
    <span class="dot" style="background:${t.member_color};color:${t.member_color}"></span>
    <span class="chip-title">${esc(t.title)}</span>
  </div>`;
}

async function renderMonth() {
  const [tasks, rep] = await Promise.all([
    api(`/tasks?month=${state.month}`),
    api(`/reports/monthly?month=${state.month}`),
  ]);
  const shown = filterTasks(tasks, state.filters.monthMember, "");
  const byDate = {};
  shown.forEach((t) => { (byDate[t.work_date] = byDate[t.work_date] || []).push(t); });

  const [y, m] = state.month.split("-").map(Number);
  const startOffset = (new Date(y, m - 1, 1).getDay() + 6) % 7; // Thứ 2 đầu tuần
  const daysInMonth = new Date(y, m, 0).getDate();
  const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;

  let cells = "";
  for (let i = 0; i < totalCells; i++) {
    const d = new Date(y, m - 1, i - startOffset + 1);
    const ds = isoOf(d);
    const other = d.getMonth() !== m - 1;
    const dayTasks = byDate[ds] || [];
    const chips = dayTasks.slice(0, 3).map(chipHtml).join("");
    const more = dayTasks.length > 3
      ? `<button class="more-link" data-action="day-detail" data-date="${ds}">+${dayTasks.length - 3} việc khác…</button>` : "";
    cells += `<div class="cal-cell${other ? " other" : ""}${ds === meta.today ? " today" : ""}"
      data-drop-date="${ds}" data-action="cell-new" data-date="${ds}" title="Bấm để thêm công việc ngày ${fmtDateVN(ds)}">
      <div class="cal-daynum">${d.getDate()}</div>
      <div class="cal-chips">${chips}</div>${more}
    </div>`;
  }
  const heads = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"].map((h) => `<div class="cal-head">${h}</div>`).join("");

  const max = Math.max(1, ...rep.by_member.map((g) => g.total));
  const wlRows = rep.by_member.map((g) => `
    <div class="wl-row">
      <span class="who"><span class="dot" style="background:${g.color};color:${g.color}"></span><b>${esc(g.name)}</b></span>
      <div class="wl-bar">
        <span class="total" style="width:${g.total / max * 100}%"></span>
        <span class="done" style="width:${g.hoan_thanh / max * 100}%"></span>
      </div>
      <span class="wl-num">${g.hoan_thanh}/${g.total} việc</span>
    </div>`).join("");

  const s = rep.summary;
  return `
    <div class="toolbar">
      <div class="datenav">
        <button class="btn sm" data-action="month-prev" title="Tháng trước">‹</button>
        <input type="month" value="${state.month}" data-change="month-picker">
        <button class="btn sm" data-action="month-next" title="Tháng sau">›</button>
      </div>
      <div class="spacer"></div>
      ${memberFilterSelect("month-member", state.filters.monthMember)}
      <a class="btn" href="/api/reports/monthly.xlsx?month=${state.month}" download title="Tải về + tự lưu vào Kho báo cáo">⬇ Excel tháng</a>
      <button class="btn primary" data-action="new-task-date" data-date="${meta.today.startsWith(state.month) ? meta.today : state.month + "-01"}">＋ Phân công việc</button>
    </div>
    <div class="month-summary">${monthLabel(state.month)}: tổng <b>${s.total}</b> việc • hoàn thành <b>${s.hoan_thanh}</b> • tỷ lệ <b>${s.ty_le}%</b> • quá hạn <b class="red">${s.qua_han}</b></div>
    <div class="legend">
      <span><i class="sw" style="background:#94a3b8;color:#94a3b8"></i>Chưa làm</span>
      <span><i class="sw" style="background:#fbbf24;color:#fbbf24"></i>Đang làm</span>
      <span><i class="sw" style="background:#34d399;color:#34d399"></i>Hoàn thành</span>
      <span><i class="sw" style="background:#fb7185;color:#fb7185"></i>Quá hạn</span>
    </div>
    <div class="cal">${heads}${cells}</div>
    <p class="hint">💡 Mẹo: <b>kéo thả</b> công việc sang ô ngày khác để dời lịch • bấm ô ngày để thêm nhanh • bấm vào công việc để sửa / đổi người phụ trách.</p>
    <div class="sec-title">Khối lượng công việc theo nhân sự — ${monthLabel(state.month)}</div>
    <div class="card wl">${wlRows || `<div class="empty">Chưa có công việc trong tháng.</div>`}</div>`;
}

/* ===== View: Báo cáo ===== */
async function renderReports() {
  const tabs = `<div class="tabs">
    <button class="tab${state.reportTab === "ngay" ? " active" : ""}" data-action="report-tab" data-tab="ngay">📅 Báo cáo ngày</button>
    <button class="tab${state.reportTab === "thang" ? " active" : ""}" data-action="report-tab" data-tab="thang">🗓️ Báo cáo tháng</button>
  </div>`;

  if (state.reportTab === "ngay") {
    const rep = await api(`/reports/daily?date=${state.reportDate}`);
    return tabs + `
      <div class="toolbar" style="margin-top:14px">
        <input type="date" value="${state.reportDate}" data-change="report-date">
        <span class="badge indigo">${rep.date_label}</span>
        <div class="spacer"></div>
        <a class="btn primary" href="/api/reports/daily.xlsx?date=${state.reportDate}" download>⬇ Xuất Excel</a>
        <a class="btn" href="/api/reports/daily.csv?date=${state.reportDate}" download>⬇ Xuất CSV</a>
      </div>
      ${vaultNote()}
      ${statCards(rep.summary)}
      <div class="sec-title">Kết quả theo nhân sự</div>
      <div class="card">${memberTable(rep.by_member)}</div>
      <div class="sec-title">Chi tiết công việc (${rep.tasks.length})</div>
      <div class="card">${taskTable(rep.tasks, false)}</div>`;
  }

  const rep = await api(`/reports/monthly?month=${state.reportMonth}`);
  const prioChips = rep.by_priority.map((p) =>
    `<span class="badge prio-${p.priority}">${p.label}: ${p.hoan_thanh}/${p.total} hoàn thành</span>`).join("");
  return tabs + `
    <div class="toolbar" style="margin-top:14px">
      <input type="month" value="${state.reportMonth}" data-change="report-month">
      <span class="badge indigo">${rep.month_label}</span>
      <div class="spacer"></div>
      <a class="btn primary" href="/api/reports/monthly.xlsx?month=${state.reportMonth}" download>⬇ Xuất Excel (4 sheet)</a>
      <a class="btn" href="/api/reports/monthly.csv?month=${state.reportMonth}" download>⬇ Xuất CSV</a>
    </div>
    ${vaultNote()}
    ${statCards(rep.summary)}
    <div class="sec-title">Công việc theo ngày — biểu đồ 3D</div>
    <div class="card chart-card">
      <div class="chart-legend">
        <span><i class="sw" style="background:#22d3ee;color:#22d3ee"></i>Tổng việc</span>
        <span><i class="sw" style="background:#34d399;color:#34d399"></i>Hoàn thành</span>
      </div>
      ${chart3dHtml(rep.by_day)}
    </div>
    <div class="sec-title">Kết quả theo nhân sự</div>
    <div class="card">${memberTable(rep.by_member)}</div>
    <div class="sec-title">Theo độ ưu tiên</div>
    <div class="prio-chips">${prioChips}</div>
    <details class="card details-card">
      <summary>Chi tiết ${rep.tasks.length} công việc trong tháng</summary>
      ${taskTable(rep.tasks, true)}
    </details>`;
}

/* ===== View: Kho báo cáo (folder + link) ===== */
function fileCard(f) {
  const icon = f.format === "xlsx" ? "📗" : "📄";
  const kindLabel = f.kind === "ngay" ? "Báo cáo ngày" : "Báo cáo tháng";
  const period = f.kind === "ngay" ? fmtDateVN(f.period) : monthLabel(f.period);
  return `<div class="card tilt vault-card">
    <div class="vault-top">
      <div class="vault-icon ${f.format}">${icon}</div>
      <div class="vault-body">
        <b>${kindLabel} · ${period}</b>
        <span class="vault-name mono">${esc(f.name)}</span>
        <span class="vault-meta">${fmtSize(f.size)} • ${fmtDateTime(f.created_at)} • ${f.format.toUpperCase()}</span>
      </div>
    </div>
    <div class="vault-actions">
      <a class="btn sm primary" href="${f.url}" download>⬇ Tải file</a>
      <button class="btn sm" data-action="archive-copy" data-url="${f.url}" title="Copy link tải trực tiếp">🔗 Copy link</button>
      <button class="btn sm danger" data-action="archive-del" data-name="${esc(f.name)}">Xóa</button>
    </div>
  </div>`;
}

async function renderVault() {
  const data = await api("/reports/archive");
  let files = data.files;
  const f = state.vaultFilter;
  if (f === "ngay" || f === "thang") files = files.filter((x) => x.kind === f);
  else if (f === "xlsx" || f === "csv") files = files.filter((x) => x.format === f);
  const sel = (v, lbl) => `<option value="${v}"${f === v ? " selected" : ""}>${lbl}</option>`;
  const cards = files.map(fileCard).join("");
  return `
    <div class="toolbar">
      <select data-change="vault-filter" title="Lọc file">
        ${sel("all", "Tất cả file")}${sel("ngay", "Báo cáo ngày")}${sel("thang", "Báo cáo tháng")}${sel("xlsx", "Excel (.xlsx)")}${sel("csv", "CSV (.csv)")}
      </select>
      <span class="badge indigo">${files.length} file</span>
      <div class="spacer"></div>
      <button class="btn" data-action="archive-create" data-kind="ngay">＋ Lưu báo cáo hôm nay</button>
      <button class="btn" data-action="archive-create" data-kind="thang">＋ Lưu báo cáo tháng này</button>
      <button class="btn" data-action="refresh" title="Làm mới">⟳</button>
    </div>
    <div class="folder-line">📁 Folder: <b>${esc(data.folder)}</b> — mỗi file có link tải trực tiếp dạng <b>/api/reports/archive/&lt;tên-file&gt;</b>. File mới tự vào kho mỗi khi bạn xuất báo cáo.</div>
    <div class="vault-grid">${cards || `<div class="card empty">Kho trống. Xuất báo cáo ở mục Báo cáo, hoặc bấm “Lưu báo cáo” để tạo file đầu tiên.</div>`}</div>`;
}

/* ===== View: Lưu trữ dữ liệu ===== */
function storageStat(lbl, num, sub) {
  return `<div class="card stat tilt"><div class="lbl">${lbl}</div><div class="num">${num}</div><div class="stat-sub">${sub}</div></div>`;
}

async function renderStorage() {
  const [s, backups] = await Promise.all([api("/storage"), api("/backups")]);
  const stats = `<div class="stats">
    ${storageStat("Cơ sở dữ liệu", fmtSize(s.db_size), `${s.members} nhân sự • ${s.tasks} công việc`)}
    ${storageStat("Bản sao lưu", s.backup_count, fmtSize(s.backup_size) + (s.last_backup ? ` • gần nhất ${fmtDateTime(s.last_backup)}` : " • chưa có"))}
    ${storageStat("Kho báo cáo", s.report_count, `${fmtSize(s.report_size)} • data/reports`)}
  </div>`;

  const backupRows = backups.map((b) => `
    <tr>
      <td class="mono" style="font-size:12px">${esc(b.name)}</td>
      <td>${fmtDateTime(b.created_at)}</td>
      <td class="mono">${fmtSize(b.size)}</td>
      <td class="actions">
        <a class="btn sm" href="/api/backups/${b.name}" download>⬇ Tải</a>
        <button class="btn sm" data-action="backup-restore" data-name="${b.name}">Khôi phục</button>
        <button class="btn sm danger" data-action="backup-del" data-name="${b.name}">Xóa</button>
      </td>
    </tr>`).join("");

  return `
    <div class="toolbar">
      <span class="badge indigo">SQLite • WAL-safe backup</span>
      <div class="spacer"></div>
      <button class="btn" data-action="refresh" title="Làm mới">⟳ Làm mới</button>
      <button class="btn primary" data-action="backup-create">＋ Tạo bản sao lưu</button>
    </div>
    ${stats}
    <div class="sec-title">Sao lưu cơ sở dữ liệu (data/backups)</div>
    <div class="card">
      ${backups.length ? `<table class="tbl">
        <thead><tr><th>Bản sao lưu</th><th>Thời điểm</th><th>Dung lượng</th><th></th></tr></thead>
        <tbody>${backupRows}</tbody>
      </table>` : `<div class="empty">Chưa có bản sao lưu nào. Bấm “＋ Tạo bản sao lưu” để chụp lại toàn bộ dữ liệu hiện tại.</div>`}
    </div>
    <div class="storage-grid">
      <div class="card storage-card">
        <div class="card-head"><h3 class="card-title">📦 Xuất / Nhập dữ liệu (JSON)</h3></div>
        <p class="muted-p">Xuất toàn bộ nhân sự + công việc ra file .json để cất giữ hoặc chuyển sang máy khác. Nhập file sẽ <b style="color:#fda4af">thay thế toàn bộ</b> dữ liệu hiện tại (có xác nhận).</p>
        <div class="btn-row">
          <a class="btn primary" href="/api/data/export" download>⬇ Xuất toàn bộ JSON</a>
          <button class="btn" data-action="data-import">⬆ Nhập từ file JSON</button>
        </div>
      </div>
      <div class="card storage-card">
        <div class="card-head"><h3 class="card-title">🗄️ Vị trí lưu trữ trên đĩa</h3></div>
        <div class="kv"><span>Thư mục dữ liệu</span><code>${esc(s.data_dir)}</code></div>
        <div class="kv"><span>File SQLite</span><code>${esc(s.db_path)}</code></div>
        <div class="kv"><span>Backup</span><code>${esc(s.data_dir)}/backups/</code></div>
        <div class="kv"><span>Kho báo cáo</span><code>${esc(s.data_dir)}/reports/</code></div>
      </div>
    </div>`;
}

/* ===== View: Nhân sự ===== */
async function renderMembers() {
  const rep = await api(`/reports/monthly?month=${state.month}`);
  const stats = {};
  rep.by_member.forEach((g) => { if (g.member_id) stats[g.member_id] = g; });
  const cards = members.map((m) => {
    const s = stats[m.id] || { total: 0, hoan_thanh: 0, ty_le: 0 };
    const initials = m.name.trim().split(/\s+/).slice(-2).map((w) => w[0]).join("").toUpperCase();
    return `<div class="card tilt member-card">
      <div class="member-head">
        <span class="avatar" style="background:${m.color}">${esc(initials)}</span>
        <div class="member-info"><b>${esc(m.name)}</b><span>${esc(m.role || "Thành viên")}</span></div>
      </div>
      <div class="member-stats">${monthLabel(state.month)}: <b>${s.total}</b> việc • <b>${s.hoan_thanh}</b> hoàn thành (${s.ty_le}%)</div>
      <div class="progress"><span style="width:${Math.min(100, s.ty_le)}%"></span></div>
      <div class="member-actions">
        <button class="btn sm" data-action="edit-member" data-id="${m.id}">Sửa</button>
        <button class="btn sm danger" data-action="del-member" data-id="${m.id}">Xóa</button>
      </div>
    </div>`;
  }).join("");
  return `
    <div class="toolbar">
      <div class="datenav">
        <button class="btn sm" data-action="month-prev">‹</button>
        <input type="month" value="${state.month}" data-change="month-picker">
        <button class="btn sm" data-action="month-next">›</button>
      </div>
      <div class="spacer"></div>
      <button class="btn primary" data-action="add-member">＋ Thêm nhân sự</button>
    </div>
    <div class="member-grid">${cards || `<div class="card empty">Chưa có nhân sự nào — bấm “Thêm nhân sự”.</div>`}</div>`;
}

/* ===== Modal công việc / nhân sự / chi tiết ngày ===== */
function openTaskModal(task = null, presetDate = null) {
  const t = task || {
    title: "", description: "", member_id: null,
    work_date: presetDate || state.date, priority: "trung_binh", status: "chua_lam", note: "",
  };
  const memberOpts = `<option value="">— Chưa phân công —</option>` + members.map((m) =>
    `<option value="${m.id}"${t.member_id === m.id ? " selected" : ""}>${esc(m.name)}${m.role ? " — " + esc(m.role) : ""}</option>`).join("");
  const prioOpts = Object.entries(PRIORITY).map(([k, v]) =>
    `<option value="${k}"${t.priority === k ? " selected" : ""}>${v.label}</option>`).join("");
  const statusOpts = Object.entries(STATUS).map(([k, v]) =>
    `<option value="${k}"${t.status === k ? " selected" : ""}>${v.label}</option>`).join("");
  openModal(`
    <h3>${task ? "Cập nhật công việc" : "Thêm công việc"}</h3>
    <form id="task-form" data-id="${task ? task.id : ""}">
      <div class="field"><label>Tiêu đề *</label>
        <input name="title" required maxlength="300" value="${esc(t.title)}" placeholder="VD: Chuẩn bị báo cáo tuần"></div>
      <div class="field"><label>Mô tả</label>
        <textarea name="description" rows="2" placeholder="Mô tả ngắn (không bắt buộc)">${esc(t.description)}</textarea></div>
      <div class="form-row">
        <div class="field"><label>Nhân sự phụ trách</label><select name="member_id">${memberOpts}</select></div>
        <div class="field"><label>Ngày thực hiện *</label><input type="date" name="work_date" required value="${t.work_date}"></div>
      </div>
      <div class="form-row">
        <div class="field"><label>Độ ưu tiên</label><select name="priority">${prioOpts}</select></div>
        <div class="field"><label>Trạng thái</label><select name="status">${statusOpts}</select></div>
      </div>
      <div class="field"><label>Ghi chú</label><input name="note" value="${esc(t.note)}" placeholder="Ghi chú thêm (không bắt buộc)"></div>
      <div class="modal-actions">
        ${task ? `<button type="button" class="btn danger" data-action="del-task" data-id="${task.id}">Xóa</button>` : ""}
        <button type="button" class="btn" data-action="close-modal">Hủy</button>
        <button type="submit" class="btn primary">${task ? "Lưu thay đổi" : "Thêm công việc"}</button>
      </div>
    </form>`);
}

function openMemberModal(member = null) {
  const m = member || { name: "", role: "", color: COLORS[members.length % COLORS.length] };
  const swatches = COLORS.map((c) =>
    `<label class="swatch"><input type="radio" name="color" value="${c}"${m.color === c ? " checked" : ""}><span style="background:${c};color:${c}"></span></label>`).join("");
  openModal(`
    <h3>${member ? "Cập nhật nhân sự" : "Thêm nhân sự"}</h3>
    <form id="member-form" data-id="${member ? member.id : ""}">
      <div class="field"><label>Họ tên *</label><input name="name" required maxlength="100" value="${esc(m.name)}" placeholder="VD: Nguyễn Văn A"></div>
      <div class="field"><label>Vai trò / Bộ phận</label><input name="role" maxlength="100" value="${esc(m.role)}" placeholder="VD: Kỹ thuật"></div>
      <div class="field"><label>Màu hiển thị</label><div class="swatches">${swatches}</div></div>
      <div class="modal-actions">
        <button type="button" class="btn" data-action="close-modal">Hủy</button>
        <button type="submit" class="btn primary">${member ? "Lưu thay đổi" : "Thêm nhân sự"}</button>
      </div>
    </form>`);
}

function openDayDetail(dateStr, tasks) {
  openModal(`
    <h3>Công việc ngày ${fmtDateVN(dateStr)}</h3>
    <div class="day-modal-list">${taskTable(tasks, false)}</div>
    <div class="modal-actions">
      <button class="btn" data-action="close-modal">Đóng</button>
      <button class="btn primary" data-action="new-task-date" data-date="${dateStr}">＋ Thêm vào ngày này</button>
    </div>`, true);
}

/* ===== Nhập dữ liệu JSON từ file ===== */
function pickImportFile() {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = ".json,application/json";
  input.addEventListener("change", async () => {
    const file = input.files && input.files[0];
    if (!file) return;
    try {
      const payload = JSON.parse(await file.text());
      const nM = Array.isArray(payload.members) ? payload.members.length : "?";
      const nT = Array.isArray(payload.tasks) ? payload.tasks.length : "?";
      showConfirm(
        `Nhập "${file.name}" (${nM} nhân sự, ${nT} công việc)? Toàn bộ dữ liệu hiện tại sẽ bị THAY THẾ. Nên tạo bản sao lưu trước.`,
        async () => {
          const res = await api("/data/import", { method: "POST", body: JSON.stringify(payload) });
          toast(`Đã nhập ${res.members} nhân sự, ${res.tasks} công việc`);
          await render();
        },
        "Nhập dữ liệu"
      );
    } catch (err) {
      toast("File JSON không hợp lệ: " + err.message, "err");
    }
  });
  input.click();
}

/* ===== Render & điều hướng ===== */
async function render() {
  const v = state.view;
  $("#view-title").textContent = VIEWS[v].title;
  $("#view-sub").textContent = VIEWS[v].sub;
  document.querySelectorAll(".nav-item").forEach((b) => b.classList.toggle("active", b.dataset.view === v));
  const el = $("#view");
  el.innerHTML = `<div class="card empty">Đang tải dữ liệu…</div>`;
  try {
    members = await api("/members");
    if (v === "ngay") el.innerHTML = await renderDaily();
    else if (v === "thang") el.innerHTML = await renderMonth();
    else if (v === "baocao") el.innerHTML = await renderReports();
    else if (v === "kho") el.innerHTML = await renderVault();
    else if (v === "luutru") el.innerHTML = await renderStorage();
    else el.innerHTML = await renderMembers();
  } catch (err) {
    el.innerHTML = `<div class="card empty">Lỗi tải dữ liệu: ${esc(err.message)}</div>`;
  }
}

window.addEventListener("hashchange", () => {
  const v = location.hash.replace("#/", "");
  if (VIEWS[v] && v !== state.view) { state.view = v; render(); }
});

/* ===== Xử lý sự kiện (ủy quyền) ===== */
document.addEventListener("click", async (e) => {
  const el = e.target.closest("[data-action]");
  if (!el) return;
  const a = el.dataset.action;
  try {
    switch (a) {
      case "nav": location.hash = "#/" + el.dataset.view; break;
      case "refresh": await render(); break;
      case "day-prev": state.date = addDays(state.date, -1); render(); break;
      case "day-next": state.date = addDays(state.date, 1); render(); break;
      case "day-today": state.date = meta.today; render(); break;
      case "month-prev": state.month = addMonths(state.month, -1); render(); break;
      case "month-next": state.month = addMonths(state.month, 1); render(); break;
      case "report-tab": state.reportTab = el.dataset.tab; render(); break;
      case "open-task": {
        const t = await api("/tasks/" + el.dataset.id);
        openTaskModal(t);
        break;
      }
      case "cell-new": openTaskModal(null, el.dataset.date); break;
      case "new-task-date": openTaskModal(null, el.dataset.date); break;
      case "day-detail": {
        const tasks = await api(`/tasks?date=${el.dataset.date}`);
        openDayDetail(el.dataset.date, tasks);
        break;
      }
      case "del-task": {
        const id = el.dataset.id;
        showConfirm("Xóa công việc này? Hành động không thể hoàn tác.", async () => {
          await api("/tasks/" + id, { method: "DELETE" });
          toast("Đã xóa công việc");
          await render();
        });
        break;
      }
      case "add-member": openMemberModal(); break;
      case "edit-member": {
        const m = members.find((x) => x.id === Number(el.dataset.id));
        if (m) openMemberModal(m);
        break;
      }
      case "del-member": {
        const id = el.dataset.id;
        showConfirm("Xóa nhân sự này? Công việc đã giao sẽ chuyển về “Chưa phân công”.", async () => {
          await api("/members/" + id, { method: "DELETE" });
          toast("Đã xóa nhân sự");
          await render();
        });
        break;
      }
      /* --- Kho báo cáo --- */
      case "archive-create": {
        const kind = el.dataset.kind;
        const period = kind === "ngay" ? meta.today : meta.today.slice(0, 7);
        await api("/reports/archive", { method: "POST", body: JSON.stringify({ kind, period, format: "xlsx" }) });
        await api("/reports/archive", { method: "POST", body: JSON.stringify({ kind, period, format: "csv" }) });
        toast("Đã lưu báo cáo vào kho (Excel + CSV)");
        await render();
        break;
      }
      case "archive-copy": {
        const ok = await copyText(location.origin + el.dataset.url);
        toast(ok ? "Đã copy link tải báo cáo" : "Không copy được — hãy copy link thủ công", ok ? "ok" : "err");
        break;
      }
      case "archive-del": {
        const name = el.dataset.name;
        showConfirm(`Xóa file "${name}" khỏi kho báo cáo?`, async () => {
          await api("/reports/archive/" + encodeURIComponent(name), { method: "DELETE" });
          toast("Đã xóa file khỏi kho");
          await render();
        });
        break;
      }
      /* --- Lưu trữ dữ liệu --- */
      case "backup-create": {
        const b = await api("/backups", { method: "POST" });
        toast("Đã tạo bản sao lưu: " + b.name);
        await render();
        break;
      }
      case "backup-restore": {
        const name = el.dataset.name;
        showConfirm(
          `Khôi phục từ bản "${name}"? Dữ liệu hiện tại sẽ được thay thế. App tự tạo một bản sao lưu an toàn trước khi khôi phục.`,
          async () => {
            await api(`/backups/${name}/restore`, { method: "POST" });
            toast("Đã khôi phục dữ liệu từ " + name);
            await render();
          },
          "Khôi phục"
        );
        break;
      }
      case "backup-del": {
        const name = el.dataset.name;
        showConfirm(`Xóa bản sao lưu "${name}"?`, async () => {
          await api("/backups/" + name, { method: "DELETE" });
          toast("Đã xóa bản sao lưu");
          await render();
        });
        break;
      }
      case "data-import": pickImportFile(); break;
      case "close-modal": closeModal(); pendingConfirm = null; break;
      case "confirm-yes": {
        const fn = pendingConfirm;
        pendingConfirm = null;
        closeModal();
        if (fn) await fn();
        break;
      }
    }
  } catch (err) {
    toast(err.message, "err");
  }
});

document.addEventListener("change", async (e) => {
  const el = e.target.closest("[data-change]");
  if (!el) return;
  const k = el.dataset.change;
  try {
    if (k === "task-status") {
      await api("/tasks/" + el.dataset.id, { method: "PUT", body: JSON.stringify({ status: el.value }) });
      toast("Đã cập nhật trạng thái");
      await render();
      return;
    }
    if (k === "daily-date" && el.value) state.date = el.value;
    else if (k === "month-picker" && el.value) state.month = el.value;
    else if (k === "report-date" && el.value) state.reportDate = el.value;
    else if (k === "report-month" && el.value) state.reportMonth = el.value;
    else if (k === "daily-member") state.filters.dailyMember = el.value;
    else if (k === "daily-status") state.filters.dailyStatus = el.value;
    else if (k === "month-member") state.filters.monthMember = el.value;
    else if (k === "vault-filter") state.vaultFilter = el.value;
    await render();
  } catch (err) {
    toast(err.message, "err");
  }
});

document.addEventListener("submit", async (e) => {
  if (e.target.id === "task-form") {
    e.preventDefault();
    const f = e.target;
    const fd = new FormData(f);
    const body = {
      title: String(fd.get("title") || "").trim(),
      description: String(fd.get("description") || ""),
      member_id: fd.get("member_id") ? Number(fd.get("member_id")) : null,
      work_date: String(fd.get("work_date") || ""),
      priority: String(fd.get("priority") || "trung_binh"),
      status: String(fd.get("status") || "chua_lam"),
      note: String(fd.get("note") || ""),
    };
    if (!body.title) { toast("Vui lòng nhập tiêu đề công việc", "err"); return; }
    try {
      const id = f.dataset.id;
      if (id) {
        await api("/tasks/" + id, { method: "PUT", body: JSON.stringify(body) });
        toast("Đã cập nhật công việc");
      } else {
        await api("/tasks", { method: "POST", body: JSON.stringify(body) });
        toast("Đã thêm công việc");
      }
      closeModal();
      await render();
    } catch (err) { toast(err.message, "err"); }
  } else if (e.target.id === "member-form") {
    e.preventDefault();
    const f = e.target;
    const fd = new FormData(f);
    const body = {
      name: String(fd.get("name") || "").trim(),
      role: String(fd.get("role") || "").trim(),
      color: String(fd.get("color") || COLORS[0]),
    };
    if (!body.name) { toast("Vui lòng nhập họ tên", "err"); return; }
    try {
      const id = f.dataset.id;
      if (id) {
        await api("/members/" + id, { method: "PUT", body: JSON.stringify(body) });
        toast("Đã cập nhật nhân sự");
      } else {
        await api("/members", { method: "POST", body: JSON.stringify(body) });
        toast("Đã thêm nhân sự");
      }
      closeModal();
      await render();
    } catch (err) { toast(err.message, "err"); }
  }
});

/* ===== Kéo thả dời lịch trong lịch tháng ===== */
document.addEventListener("dragstart", (e) => {
  const chip = e.target.closest && e.target.closest(".chip");
  if (!chip) return;
  e.dataTransfer.setData("text/plain", chip.dataset.taskId);
  e.dataTransfer.effectAllowed = "move";
});
document.addEventListener("dragover", (e) => {
  const cell = e.target.closest && e.target.closest("[data-drop-date]");
  if (cell) { e.preventDefault(); cell.classList.add("drop-hover"); }
});
document.addEventListener("dragleave", (e) => {
  const cell = e.target.closest && e.target.closest("[data-drop-date]");
  if (cell) cell.classList.remove("drop-hover");
});
document.addEventListener("drop", async (e) => {
  const cell = e.target.closest && e.target.closest("[data-drop-date]");
  if (!cell) return;
  e.preventDefault();
  cell.classList.remove("drop-hover");
  const id = e.dataTransfer.getData("text/plain");
  if (!id) return;
  const date = cell.dataset.dropDate;
  try {
    const t = await api("/tasks/" + id);
    if (t.work_date === date) return;
    await api("/tasks/" + id, { method: "PUT", body: JSON.stringify({ work_date: date }) });
    toast(`Đã dời công việc sang ngày ${fmtDateVN(date)}`);
    await render();
  } catch (err) { toast(err.message, "err"); }
});

/* ===== Khởi động ===== */
$("#btn-new-task").addEventListener("click", () => {
  const preset = state.view === "thang"
    ? (meta.today.startsWith(state.month) ? meta.today : state.month + "-01")
    : state.date;
  openTaskModal(null, preset);
});

initBackground();

(async function init() {
  try { meta = await api("/meta"); } catch (_) { /* dùng ngày cục bộ */ }
  state.date = meta.today;
  state.month = meta.today.slice(0, 7);
  state.reportDate = meta.today;
  state.reportMonth = meta.today.slice(0, 7);
  const v = location.hash.replace("#/", "");
  state.view = VIEWS[v] ? v : "ngay";
  await render();
})();
