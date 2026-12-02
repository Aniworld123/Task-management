/* Quản lý công việc v2.1 — CAM · TRẮNG · XANH DƯƠNG · song ngữ VI/EN (thuần JS) */
"use strict";

/* ===== Hằng số & trạng thái ===== */
const STATUS_CLS = { chua_lam: "gray", dang_lam: "amber", hoan_thanh: "green" };
const STATUS_KEYS = ["chua_lam", "dang_lam", "hoan_thanh"];
const PRIORITY_KEYS = ["cao", "trung_binh", "thap"];
const stLabel = (k) => t("st_" + k);
const prLabel = (k) => t("pr_" + k);
const COLORS = ["#2563eb", "#f97316", "#16a34a", "#7c3aed", "#dc2626", "#0891b2", "#d97706", "#db2777"];
const PLAN_COLORS = ["#f97316", "#2563eb", "#16a34a", "#7c3aed", "#dc2626", "#0891b2", "#d97706", "#db2777"];
const VIEW_KEYS = ["ngay", "thang", "kehoach", "baocao", "kho", "luutru", "nhansu", "taikhoan"];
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
function fmtDate(iso) {
  const [y, m, d] = iso.split("-");
  if (LANG === "en") return `${MONTHS_SHORT.en[Number(m) - 1]} ${Number(d)}, ${y}`;
  return `${d}/${m}/${y}`;
}
function monthLabel(ym) {
  const [y, m] = ym.split("-");
  if (LANG === "en") return `${MONTHS_FULL.en[Number(m) - 1]} ${y}`;
  return `Tháng ${Number(m)}/${y}`;
}
function fmtSize(b) { if (b < 1024) return b + " B"; if (b < 1048576) return (b / 1024).toFixed(1) + " KB"; return (b / 1048576).toFixed(2) + " MB"; }
function fmtDateTime(iso) { if (!iso) return "—"; const [d, tm] = iso.split("T"); return fmtDate(d) + (tm ? " " + tm.slice(0, 5) : ""); }
function initials(name) { return String(name || "?").trim().split(/\s+/).slice(-2).map((w) => w[0]).join("").toUpperCase(); }
const langQ = () => `&lang=${LANG}`;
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
    let msg = t("err_http", { code: res.status });
    try { const j = await res.json(); if (typeof j.detail === "string") msg = trApiError(j.detail); else if (Array.isArray(j.detail) && j.detail[0]) msg = j.detail[0].msg || msg; } catch (_) {}
    const err = new Error(msg); err.status = res.status; throw err;
  }
  return res.status === 204 ? null : res.json();
}
function toast(msg, type = "ok") {
  const el = document.createElement("div");
  el.className = "toast" + (type === "err" ? " err" : ""); el.textContent = msg;
  $("#toast-root").appendChild(el); setTimeout(() => el.remove(), 3400);
}
function handleErr(err) { if (err && err.status === 401) showAuth(); else toast(err.message || t("err_generic"), "err"); }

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
  let tm = 0;
  (function frame() {
    tm += .016; ctx.clearRect(0, 0, W, H);
    const cx = W / 2 + (mouse.x - .5) * 70 * DPR, cy = H / 2 + (mouse.y - .5) * 46 * DPR;
    for (const p of pts) {
      if (!REDUCED) { p.z -= 1.4; if (p.z < 20) Object.assign(p, spawn(1200)); }
      const k = FOV / p.z, sx = cx + p.x * k * DPR, sy = cy + p.y * k * DPR;
      if (sx < -20 || sx > W + 20 || sy < -20 || sy > H + 20) continue;
      const depth = 1 - p.z / 1200;
      const a = Math.max(0, Math.min(.5, depth * .55)) * (.7 + .3 * Math.sin(tm * p.tw));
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
      ${cuboid(d.total / max * 120, "bar-total", t("chart_total_tip", { label: d.label, n: d.total }))}
      ${cuboid(d.hoan_thanh / max * 120, "bar-done", t("chart_done_tip", { label: d.label, n: d.hoan_thanh }))}
      <span class="day3d-label">${esc(d.label)}</span></div>`).join("");
  return `<div class="chart3d-scene" id="chart3d-scene"><div class="chart3d-float">
      <div class="chart3d" id="chart3d" style="--s:${scale.toFixed(3)};--rx:${state.chartRot.rx}deg;--rz:${state.chartRot.rz}deg">
        <div class="chart3d-floor"></div><div class="chart3d-row">${bars}</div>
      </div></div><div class="chart3d-hint">${t("chart_drag")}</div></div>`;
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
function showConfirm(message, onYes, label) {
  pendingConfirm = onYes;
  openModal(`<h3>${t("confirm_title")}</h3><p class="confirm-text">${esc(message)}</p>
    <div class="modal-actions"><button class="btn" data-action="close-modal">${t("cancel")}</button>
    <button class="btn danger-solid" data-action="confirm-yes">${esc(label || t("delete"))}</button></div>`);
}
document.addEventListener("keydown", (e) => { if (e.key === "Escape") { closeModal(); pendingConfirm = null; } });

/* ===== Khối HTML chung ===== */
function statCards(s) {
  const items = [[t("total_tasks"), s.total, ""], [t("done"), s.hoan_thanh, "green"], [t("doing"), s.dang_lam, "amber"], [t("todo"), s.chua_lam, "gray"], [t("overdue"), s.qua_han, "red"]];
  const cards = items.map(([lbl, num, cls]) => `<div class="card stat tilt ${cls}"><div class="lbl">${lbl}</div><div class="num">${num}</div></div>`).join("");
  return `<div class="stats">${cards}<div class="card stat rate tilt"><div class="lbl">${t("rate")}</div><div class="num">${s.ty_le}%</div><div class="progress"><span style="width:${Math.min(100, s.ty_le)}%"></span></div></div></div>`;
}
function statusSelect(task) {
  const opts = STATUS_KEYS.map((k) => `<option value="${k}"${task.status === k ? " selected" : ""}>${stLabel(k)}</option>`).join("");
  return `<select class="status-select ${STATUS_CLS[task.status]}" data-change="task-status" data-id="${task.id}" title="${t("change_status")}">${opts}</select>`;
}
function taskTable(tasks, showDate) {
  if (!tasks.length) return `<div class="empty">${t("empty_tasks")}</div>`;
  const rows = tasks.map((task) => `
    <tr>
      <td><div class="task-title">${esc(task.title)}</div>${task.description ? `<div class="task-desc">${esc(task.description)}</div>` : ""}
        ${task.plan_name ? `<span class="task-plan" style="color:${task.plan_color || "#2563eb"};border-color:${task.plan_color || "#2563eb"}">📋 ${esc(task.plan_name)}</span>` : ""}</td>
      ${showDate ? `<td class="mono">${fmtDate(task.work_date)}</td>` : ""}
      <td><span class="who"><span class="dot" style="background:${task.member_color}"></span>${task.member_id ? esc(task.member_name) : t("unassigned")}</span></td>
      <td><span class="badge prio-${task.priority}">${prLabel(task.priority)}</span></td>
      <td>${statusSelect(task)}</td>
      <td>${task.overdue ? `<span class="badge red">${t("overdue")}</span>` : ""}</td>
      <td class="actions"><button class="btn sm" data-action="open-task" data-id="${task.id}">${t("edit")}</button><button class="btn sm danger" data-action="del-task" data-id="${task.id}">${t("delete")}</button></td>
    </tr>`).join("");
  return `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>${t("th_task")}</th>${showDate ? `<th>${t("th_date")}</th>` : ""}<th>${t("th_member")}</th><th>${t("th_priority")}</th><th>${t("th_status")}</th><th></th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`;
}
function memberTable(byMember) {
  if (!byMember.length) return `<div class="empty">${t("empty_report")}</div>`;
  const rows = byMember.map((g) => `
    <tr><td><span class="who"><span class="dot" style="background:${g.color}"></span><b>${esc(g.name)}</b></span></td>
      <td class="mono">${g.total}</td><td class="mono">${g.hoan_thanh}</td><td class="mono">${g.dang_lam}</td><td class="mono">${g.chua_lam}</td>
      <td>${g.qua_han ? `<span class="badge red">${g.qua_han}</span>` : "0"}</td>
      <td><div class="rate-cell"><div class="progress"><span style="width:${Math.min(100, g.ty_le)}%"></span></div><b>${g.ty_le}%</b></div></td></tr>`).join("");
  return `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>${t("th_member")}</th><th>${t("total_short")}</th><th>${t("done")}</th><th>${t("doing")}</th><th>${t("todo")}</th><th>${t("overdue")}</th><th>${t("rate_short")}</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}
function memberFilterSelect(changeKey, current) {
  const opts = members.map((m) => `<option value="${m.id}"${current === String(m.id) ? " selected" : ""}>${esc(m.name)}</option>`).join("");
  return `<select data-change="${changeKey}"><option value="">${t("all_members")}</option>${opts}<option value="none"${current === "none" ? " selected" : ""}>${t("unassigned")}</option></select>`;
}
function statusFilterSelect(changeKey, current) {
  const opts = STATUS_KEYS.map((k) => `<option value="${k}"${current === k ? " selected" : ""}>${stLabel(k)}</option>`).join("");
  return `<select data-change="${changeKey}"><option value="">${t("all_statuses")}</option>${opts}</select>`;
}
function filterTasks(tasks, memberVal, statusVal) {
  let out = tasks;
  if (memberVal) out = out.filter((task) => memberVal === "none" ? !task.member_id : String(task.member_id) === memberVal);
  if (statusVal) out = out.filter((task) => task.status === statusVal);
  return out;
}
function vaultNote() {
  return `<div class="folder-line">${t("vault_note")}<button class="linklike" data-action="nav" data-view="kho">${t("open_vault")}</button></div>`;
}

/* ===== View: Hằng ngày ===== */
async function renderDaily() {
  const rep = await api(`/reports/daily?date=${state.date}${langQ()}`);
  const tasks = filterTasks(rep.tasks, state.filters.dailyMember, state.filters.dailyStatus);
  const isToday = state.date === meta.today;
  return `<div class="toolbar">
      <div class="datenav"><button class="btn sm" data-action="day-prev">‹</button><input type="date" value="${state.date}" data-change="daily-date"><button class="btn sm" data-action="day-next">›</button>
        ${isToday ? `<span class="badge orange">${t("today")}</span>` : `<button class="btn sm" data-action="day-today">${t("back_today")}</button>`}</div>
      <div class="spacer"></div>${memberFilterSelect("daily-member", state.filters.dailyMember)}${statusFilterSelect("daily-status", state.filters.dailyStatus)}
      <a class="btn" href="/api/reports/daily.xlsx?date=${state.date}${langQ()}" download>${t("excel_day")}</a><a class="btn" href="/api/reports/daily.csv?date=${state.date}${langQ()}" download>${t("csv")}</a>
    </div>${statCards(rep.summary)}
    <div class="sec-title">${t("daily_list", { date: rep.date_label, n: tasks.length })}</div>
    <div class="card">${taskTable(tasks, false)}</div>`;
}

/* ===== View: Phân công tháng ===== */
function chipHtml(task) {
  return `<div class="chip st-${task.status}${task.overdue ? " overdue" : ""}" draggable="true" data-task-id="${task.id}" data-action="open-task" data-id="${task.id}" title="${esc(task.title)} — ${task.member_id ? esc(task.member_name) : t("unassigned")}">
    <span class="dot" style="background:${task.member_color}"></span><span class="chip-title">${esc(task.title)}</span></div>`;
}
async function renderMonth() {
  const [tasks, rep] = await Promise.all([api(`/tasks?month=${state.month}`), api(`/reports/monthly?month=${state.month}${langQ()}`)]);
  const shown = filterTasks(tasks, state.filters.monthMember, "");
  const byDate = {}; shown.forEach((task) => { (byDate[task.work_date] = byDate[task.work_date] || []).push(task); });
  const [y, m] = state.month.split("-").map(Number);
  const startOffset = (new Date(y, m - 1, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(y, m, 0).getDate();
  const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;
  let cells = "";
  for (let i = 0; i < totalCells; i++) {
    const d = new Date(y, m - 1, i - startOffset + 1), ds = isoOf(d);
    const other = d.getMonth() !== m - 1, dayTasks = byDate[ds] || [];
    const chips = dayTasks.slice(0, 3).map(chipHtml).join("");
    const more = dayTasks.length > 3 ? `<button class="more-link" data-action="day-detail" data-date="${ds}">${t("more_tasks", { n: dayTasks.length - 3 })}</button>` : "";
    cells += `<div class="cal-cell${other ? " other" : ""}${ds === meta.today ? " today" : ""}" data-drop-date="${ds}" data-action="cell-new" data-date="${ds}">
      <div class="cal-daynum">${d.getDate()}</div><div class="cal-chips">${chips}</div>${more}</div>`;
  }
  const heads = WEEKDAYS[LANG].map((h) => `<div class="cal-head">${h}</div>`).join("");
  const max = Math.max(1, ...rep.by_member.map((g) => g.total));
  const wlRows = rep.by_member.map((g) => `<div class="wl-row"><span class="who"><span class="dot" style="background:${g.color}"></span><b>${esc(g.name)}</b></span>
      <div class="wl-bar"><span class="total" style="width:${g.total / max * 100}%"></span><span class="done" style="width:${g.hoan_thanh / max * 100}%"></span></div>
      <span class="wl-num">${t("tasks_frac", { done: g.hoan_thanh, total: g.total })}</span></div>`).join("");
  const s = rep.summary;
  return `<div class="toolbar"><div class="datenav"><button class="btn sm" data-action="month-prev">‹</button><input type="month" value="${state.month}" data-change="month-picker"><button class="btn sm" data-action="month-next">›</button></div>
      <div class="spacer"></div>${memberFilterSelect("month-member", state.filters.monthMember)}
      <a class="btn" href="/api/reports/monthly.xlsx?month=${state.month}${langQ()}" download>${t("excel_month")}</a>
      <button class="btn primary" data-action="new-task-date" data-date="${meta.today.startsWith(state.month) ? meta.today : state.month + "-01"}">${t("assign_task")}</button></div>
    <div class="month-summary">${t("month_summary", { month: monthLabel(state.month), total: s.total, done: s.hoan_thanh, rate: s.ty_le, overdue: s.qua_han })}</div>
    <div class="legend"><span><i class="sw" style="background:#cbd5e1"></i>${t("todo")}</span><span><i class="sw" style="background:#fbbf24"></i>${t("doing")}</span><span><i class="sw" style="background:#4ade80"></i>${t("done")}</span><span><i class="sw" style="background:#f87171"></i>${t("overdue")}</span></div>
    <div class="cal">${heads}${cells}</div>
    <p class="hint">${t("month_hint")}</p>
    <div class="sec-title">${t("workload", { month: monthLabel(state.month) })}</div>
    <div class="card wl">${wlRows || `<div class="empty">${t("empty_month")}</div>`}</div>`;
}

/* ===== View: Kế hoạch & Gantt ===== */
async function renderKehoach() {
  const tabs = `<div class="tabs">
    <button class="tab${state.planTab === "plans" ? " active" : ""}" data-action="plan-tab" data-tab="plans">${t("tab_plans")}</button>
    <button class="tab${state.planTab === "gantt" ? " active" : ""}" data-action="plan-tab" data-tab="gantt">${t("tab_gantt")}</button></div>`;
  return tabs + (state.planTab === "plans" ? await renderPlans() : await renderGantt());
}
async function renderPlans() {
  const cards = plans.map((p) => `<div class="card tilt plan-card">
      <div class="plan-color-bar" style="background:${p.color}"></div>
      <div class="plan-body">
        <div class="plan-name">${esc(p.name)}</div>
        ${p.description ? `<div class="plan-desc">${esc(p.description)}</div>` : ""}
        <div class="plan-dates">📅 ${fmtDate(p.start_date)} → ${fmtDate(p.end_date)}</div>
        <div class="plan-meta"><span class="who"><span class="dot" style="background:${p.owner_color}"></span>${p.owner_id ? esc(p.owner_name) : t("no_owner")}</span><span>${t("tasks_frac", { done: p.done_tasks, total: p.total_tasks })}</span></div>
        <div class="progress"><span style="width:${Math.min(100, p.progress)}%"></span></div>
        <div class="plan-meta"><span>${t("progress")}</span><b style="color:var(--orange-deep)">${p.progress}%</b></div>
        <div class="plan-actions">
          <button class="btn sm blue" data-action="plan-gantt" data-id="${p.id}">📊 Gantt</button>
          <button class="btn sm" data-action="open-plan" data-id="${p.id}">${t("edit")}</button>
          <button class="btn sm danger" data-action="del-plan" data-id="${p.id}">${t("delete")}</button>
        </div>
      </div></div>`).join("");
  return `<div class="toolbar" style="margin-top:14px"><span class="badge indigo">${t("n_plans", { n: plans.length })}</span><div class="spacer"></div>
      <button class="btn primary" data-action="add-plan">${t("create_plan")}</button></div>
    <div class="plan-grid">${cards || `<div class="card empty">${t("empty_plans")}</div>`}</div>`;
}
function ganttHtml(planList, tasks, from, to) {
  const start = new Date(from + "T00:00:00"), end = new Date(to + "T00:00:00");
  const days = Math.round((end - start) / 86400000) + 1;
  if (days < 1) return `<div class="card empty">${t("invalid_range")}</div>`;
  const dw = days <= 31 ? 34 : days <= 62 ? 24 : days <= 120 ? 14 : 8;
  const trackW = days * dw;
  const idxOf = (iso) => Math.round((new Date(iso + "T00:00:00") - start) / 86400000);
  let months = "", i = 0;
  while (i < days) {
    const d = new Date(start); d.setDate(d.getDate() + i);
    const mo = d.getMonth(), yr = d.getFullYear(); let j = i;
    while (j < days) { const dd = new Date(start); dd.setDate(dd.getDate() + j); if (dd.getMonth() !== mo || dd.getFullYear() !== yr) break; j++; }
    months += `<div class="g-month" style="width:${(j - i) * dw}px">${MONTHS_SHORT[LANG][mo]} ${yr}</div>`; i = j;
  }
  let dayCells = "";
  for (let k = 0; k < days; k++) {
    const d = new Date(start); d.setDate(d.getDate() + k);
    const wk = d.getDay() === 0 || d.getDay() === 6, isToday = isoOf(d) === meta.today;
    const lbl = dw >= 14 ? d.getDate() : (d.getDate() === 1 || d.getDay() === 1 ? d.getDate() : "");
    dayCells += `<div class="g-day${wk ? " weekend" : ""}${isToday ? " today" : ""}" style="width:${dw}px">${lbl}</div>`;
  }
  const head = `<div class="g-row g-head"><div class="g-label">${t("gantt_header")}</div>
    <div class="g-track" style="width:${trackW}px"><div class="g-months">${months}</div><div class="g-days">${dayCells}</div></div></div>`;
  let body = "", rowCount = 0;
  const taskRow = (task) => {
    const idx = idxOf(task.work_date);
    return `<div class="g-row"><div class="g-label task"><span class="dot" style="background:${task.member_color}"></span><span class="g-name" title="${esc(task.title)}">${esc(task.title)}</span></div>
      <div class="g-track" style="width:${trackW}px;height:34px"><div class="g-task st-${task.status}${task.overdue ? " overdue" : ""}" style="left:${idx * dw + 2}px;width:${Math.max(6, dw - 4)}px" data-action="open-task" data-id="${task.id}" title="${esc(task.title)} — ${fmtDate(task.work_date)} (${stLabel(task.status)})"></div></div></div>`;
  };
  for (const p of planList) {
    const l = Math.max(0, idxOf(p.start_date)), r = Math.min(days - 1, idxOf(p.end_date));
    if (r < 0 || l >= days) continue;
    const pTasks = tasks.filter((task) => task.plan_id === p.id);
    body += `<div class="g-row"><div class="g-label plan"><span class="dot" style="background:${p.color}"></span><span class="g-name" title="${esc(p.name)}">${esc(p.name)}</span></div>
      <div class="g-track" style="width:${trackW}px;height:38px">
        <div class="g-bar" style="left:${l * dw}px;width:${(r - l + 1) * dw}px;background:${p.color}" data-action="open-plan" data-id="${p.id}" title="${esc(p.name)}: ${fmtDate(p.start_date)} → ${fmtDate(p.end_date)} (${p.progress}%)">
          <div class="g-progress" style="width:${Math.min(100, p.progress)}%"></div><span>${esc(p.name)} · ${p.progress}%</span></div>
      </div></div>`;
    rowCount++;
    pTasks.forEach((task) => { body += taskRow(task); rowCount++; });
  }
  const unassigned = tasks.filter((task) => !task.plan_id);
  if (unassigned.length) {
    body += `<div class="g-row"><div class="g-label g-group-label">${t("no_plan_group", { n: unassigned.length })}</div><div class="g-track" style="width:${trackW}px"></div></div>`;
    unassigned.forEach((task) => { body += taskRow(task); rowCount++; });
  }
  if (!rowCount) body = `<div class="empty">${t("empty_gantt")}</div>`;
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
      <button class="btn sm" data-action="gantt-this-month">${t("this_month")}</button>
      <div class="spacer"></div>
      <div class="legend" style="margin:0"><span><i class="sw" style="background:#2563eb"></i>${t("plan_word")}</span><span><i class="sw" style="background:#cbd5e1"></i>${t("todo")}</span><span><i class="sw" style="background:#fbbf24"></i>${t("doing")}</span><span><i class="sw" style="background:#4ade80"></i>${t("done")}</span><span><i class="sw" style="background:#f87171"></i>${t("overdue")}</span></div>
      <button class="btn primary" data-action="add-plan">${t("add_plan_short")}</button></div>
    ${ganttHtml(overlapping, tasks, state.ganttFrom, state.ganttTo)}
    <p class="hint">${t("gantt_hint")}</p>`;
}

/* ===== View: Báo cáo (ngày / tháng / năm) ===== */
async function renderReports() {
  const tabs = `<div class="tabs">
    <button class="tab${state.reportTab === "ngay" ? " active" : ""}" data-action="report-tab" data-tab="ngay">${t("tab_day")}</button>
    <button class="tab${state.reportTab === "thang" ? " active" : ""}" data-action="report-tab" data-tab="thang">${t("tab_month")}</button>
    <button class="tab${state.reportTab === "nam" ? " active" : ""}" data-action="report-tab" data-tab="nam">${t("tab_year")}</button></div>`;
  if (state.reportTab === "ngay") {
    const rep = await api(`/reports/daily?date=${state.reportDate}${langQ()}`);
    return tabs + `<div class="toolbar" style="margin-top:14px"><input type="date" value="${state.reportDate}" data-change="report-date"><span class="badge orange">${rep.date_label}</span><div class="spacer"></div>
        <a class="btn primary" href="/api/reports/daily.xlsx?date=${state.reportDate}${langQ()}" download>${t("excel")}</a><a class="btn" href="/api/reports/daily.csv?date=${state.reportDate}${langQ()}" download>${t("csv")}</a></div>
      ${vaultNote()}${statCards(rep.summary)}
      <div class="sec-title">${t("by_member")}</div><div class="card">${memberTable(rep.by_member)}</div>
      <div class="sec-title">${t("detail_tasks", { n: rep.tasks.length })}</div><div class="card">${taskTable(rep.tasks, false)}</div>`;
  }
  if (state.reportTab === "thang") {
    const rep = await api(`/reports/monthly?month=${state.reportMonth}${langQ()}`);
    const prio = rep.by_priority.map((p) => `<span class="badge prio-${p.priority}">${p.label}: ${p.hoan_thanh}/${p.total}</span>`).join("");
    const chartItems = rep.by_day.map((d) => ({ label: String(d.day), total: d.total, hoan_thanh: d.hoan_thanh }));
    return tabs + `<div class="toolbar" style="margin-top:14px"><input type="month" value="${state.reportMonth}" data-change="report-month"><span class="badge orange">${rep.month_label}</span><div class="spacer"></div>
        <a class="btn primary" href="/api/reports/monthly.xlsx?month=${state.reportMonth}${langQ()}" download>${t("excel_4")}</a><a class="btn" href="/api/reports/monthly.csv?month=${state.reportMonth}${langQ()}" download>${t("csv")}</a></div>
      ${vaultNote()}${statCards(rep.summary)}
      <div class="sec-title">${t("by_day_3d")}</div>
      <div class="card chart-card"><div class="chart-legend"><span><i class="sw" style="background:#3b82f6"></i>${t("total_short")}</span><span><i class="sw" style="background:#fb923c"></i>${t("done")}</span></div>${chart3dHtml(chartItems)}</div>
      <div class="sec-title">${t("by_member")}</div><div class="card">${memberTable(rep.by_member)}</div>
      <div class="sec-title">${t("by_priority")}</div><div class="prio-chips">${prio}</div>
      <details class="card details-card"><summary>${t("detail_month", { n: rep.tasks.length })}</summary>${taskTable(rep.tasks, true)}</details>`;
  }
  const rep = await api(`/reports/yearly?year=${state.reportYear}${langQ()}`);
  const prio = rep.by_priority.map((p) => `<span class="badge prio-${p.priority}">${p.label}: ${p.hoan_thanh}/${p.total}</span>`).join("");
  return tabs + `<div class="toolbar" style="margin-top:14px"><input type="number" min="1900" max="2200" value="${state.reportYear}" data-change="report-year" style="width:110px"><span class="badge orange">${rep.year_label}</span><div class="spacer"></div>
      <a class="btn primary" href="/api/reports/yearly.xlsx?year=${state.reportYear}${langQ()}" download>${t("excel_4")}</a><a class="btn" href="/api/reports/yearly.csv?year=${state.reportYear}${langQ()}" download>${t("csv")}</a></div>
    ${vaultNote()}${statCards(rep.summary)}
    <div class="sec-title">${t("by_month_3d")}</div>
    <div class="card chart-card"><div class="chart-legend"><span><i class="sw" style="background:#3b82f6"></i>${t("total_short")}</span><span><i class="sw" style="background:#fb923c"></i>${t("done")}</span></div>${chart3dHtml(rep.by_month)}</div>
    <div class="sec-title">${t("by_member")}</div><div class="card">${memberTable(rep.by_member)}</div>
    <div class="sec-title">${t("by_priority")}</div><div class="prio-chips">${prio}</div>
    <details class="card details-card"><summary>${t("detail_year", { n: rep.tasks.length })}</summary>${taskTable(rep.tasks, true)}</details>`;
}

/* ===== View: Kho báo cáo (folder con) ===== */
const KIND_FOLDER_KEY = { ngay: "folder_day", thang: "folder_month", nam: "folder_year" };
function fileCard(f) {
  const icon = f.format === "xlsx" ? "📗" : "📄";
  const kindLabel = t(KIND_FOLDER_KEY[f.kind]);
  const period = f.kind === "ngay" ? fmtDate(f.period) : f.kind === "thang" ? monthLabel(f.period) : t("year_word", { y: f.period });
  return `<div class="card tilt vault-card"><div class="vault-top"><div class="vault-icon ${f.format}">${icon}</div>
      <div class="vault-body"><b>${kindLabel} · ${period}</b><span class="vault-name mono">${esc(f.name)}</span>
      <span class="vault-meta">${fmtSize(f.size)} • ${fmtDateTime(f.created_at)} • ${f.format.toUpperCase()}</span></div></div>
    <div class="vault-actions"><a class="btn sm primary" href="${f.url}" download>${t("download_file")}</a>
      <button class="btn sm" data-action="archive-copy" data-url="${f.url}">${t("copy_link")}</button>
      <button class="btn sm danger" data-action="archive-del" data-name="${esc(f.name)}">${t("delete")}</button></div></div>`;
}
async function renderVault() {
  const data = await api("/reports/archive");
  const files = data.files;
  const createBtns = `<button class="btn" data-action="archive-create" data-kind="ngay">${t("add_day")}</button>
    <button class="btn" data-action="archive-create" data-kind="thang">${t("add_month")}</button>
    <button class="btn" data-action="archive-create" data-kind="nam">${t("add_year")}</button>
    <button class="btn" data-action="refresh" title="${t("refresh")}">⟳</button>`;
  if (!state.vaultFolder) {
    const folders = [["ngay", "folder_day_desc"], ["thang", "folder_month_desc"], ["nam", "folder_year_desc"]];
    const cards = folders.map(([kind, descKey]) => {
      const fs = files.filter((f) => f.kind === kind);
      const size = fs.reduce((a, f) => a + f.size, 0);
      return `<div class="card tilt folder-card" data-action="vault-open" data-kind="${kind}">
        <div class="folder-icon ${kind}">📁</div>
        <div class="folder-info"><b>${t(KIND_FOLDER_KEY[kind])}</b><span>${t("n_files", { n: fs.length })} • ${fmtSize(size)}</span><span style="display:block">${t(descKey)}</span></div></div>`;
    }).join("");
    return `<div class="toolbar"><span class="badge indigo">${t("n_files_total", { n: files.length })}</span><div class="spacer"></div>${createBtns}</div>
      <div class="folder-line">${t("root_note", { folder: esc(data.folder) })}</div>
      <div class="folder-grid">${cards}</div>`;
  }
  const kind = state.vaultFolder;
  const kindName = t(KIND_FOLDER_KEY[kind]);
  let fs = files.filter((f) => f.kind === kind);
  if (state.vaultFilter !== "all") fs = fs.filter((f) => f.format === state.vaultFilter);
  const sel = (v, lbl) => `<option value="${v}"${state.vaultFilter === v ? " selected" : ""}>${lbl}</option>`;
  const saveKey = kind === "ngay" ? "save_today" : kind === "thang" ? "save_month" : "save_year";
  return `<div class="crumb"><button class="btn sm" data-action="vault-back">${t("back_vault")}</button><span class="sep">/</span><b>${kindName}</b><span class="badge indigo">${t("n_files", { n: fs.length })}</span></div>
    <div class="toolbar"><select data-change="vault-filter">${sel("all", t("all_formats"))}${sel("xlsx", "Excel (.xlsx)")}${sel("csv", "CSV (.csv)")}</select>
      <div class="spacer"></div><button class="btn" data-action="archive-create" data-kind="${kind}">${t(saveKey)}</button>
      <button class="btn" data-action="refresh">⟳</button></div>
    <div class="vault-grid">${fs.map(fileCard).join("") || `<div class="card empty">${t("empty_folder")}</div>`}</div>`;
}

/* ===== View: Lưu trữ ===== */
function storageStat(lbl, num, sub) { return `<div class="card stat tilt"><div class="lbl">${lbl}</div><div class="num">${num}</div><div class="stat-sub">${sub}</div></div>`; }
async function renderStorage() {
  const [s, backups] = await Promise.all([api("/storage"), api("/backups")]);
  const stats = `<div class="stats">${storageStat(t("database"), fmtSize(s.db_size), t("db_sub", { m: s.members, t: s.tasks, p: s.plans }))}
    ${storageStat(t("backups"), s.backup_count, fmtSize(s.backup_size) + (s.last_backup ? ` • ${t("latest", { time: fmtDateTime(s.last_backup) })}` : ` • ${t("none_yet")}`))}
    ${storageStat(t("vault"), s.report_count, t("vault_sub", { size: fmtSize(s.report_size), n: s.users }))}</div>`;
  const rows = backups.map((b) => `<tr><td class="mono" style="font-size:12px">${esc(b.name)}</td><td>${fmtDateTime(b.created_at)}</td><td class="mono">${fmtSize(b.size)}</td>
      <td class="actions"><a class="btn sm" href="/api/backups/${b.name}" download>${t("download")}</a><button class="btn sm" data-action="backup-restore" data-name="${b.name}">${t("restore")}</button><button class="btn sm danger" data-action="backup-del" data-name="${b.name}">${t("delete")}</button></td></tr>`).join("");
  return `<div class="toolbar"><span class="badge indigo">${t("sqlite_badge")}</span><div class="spacer"></div>
      <button class="btn" data-action="refresh">${t("refresh_btn")}</button><button class="btn primary" data-action="backup-create">${t("create_backup")}</button></div>
    ${stats}<div class="sec-title">${t("backup_section")}</div>
    <div class="card">${backups.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>${t("th_backup")}</th><th>${t("th_time")}</th><th>${t("th_size")}</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>` : `<div class="empty">${t("empty_backups")}</div>`}</div>
    <div class="storage-grid">
      <div class="card storage-card"><div class="card-head"><h3 class="card-title">${t("json_title")}</h3></div>
        <p class="muted-p">${t("json_desc")}</p>
        <div class="btn-row"><a class="btn primary" href="/api/data/export" download>${t("export_json")}</a><button class="btn" data-action="data-import">${t("import_json")}</button></div></div>
      <div class="card storage-card"><div class="card-head"><h3 class="card-title">${t("location_title")}</h3></div>
        <div class="kv"><span>${t("data_dir")}</span><code>${esc(s.data_dir)}</code></div>
        <div class="kv"><span>${t("db_file")}</span><code>${esc(s.db_path)}</code></div>
        <div class="kv"><span>${t("backup_dir")}</span><code>${esc(s.data_dir)}/backups/</code></div>
        <div class="kv"><span>${t("vault_dir")}</span><code>${esc(s.data_dir)}/reports/{ngay,thang,nam}/</code></div></div>
    </div>`;
}

/* ===== View: Nhân sự ===== */
async function renderMembers() {
  const rep = await api(`/reports/monthly?month=${state.month}${langQ()}`);
  const stats = {}; rep.by_member.forEach((g) => { if (g.member_id) stats[g.member_id] = g; });
  const cards = members.map((m) => {
    const s = stats[m.id] || { total: 0, hoan_thanh: 0, ty_le: 0 };
    return `<div class="card tilt member-card"><div class="member-head"><span class="avatar" style="background:${m.color}">${esc(initials(m.name))}</span>
        <div class="member-info"><b>${esc(m.name)}</b><span>${esc(m.role || t("member_role"))}</span></div></div>
      <div class="member-stats">${t("member_stats", { month: monthLabel(state.month), total: s.total, done: s.hoan_thanh, rate: s.ty_le })}</div>
      <div class="progress"><span style="width:${Math.min(100, s.ty_le)}%"></span></div>
      <div class="member-actions"><button class="btn sm" data-action="edit-member" data-id="${m.id}">${t("edit")}</button><button class="btn sm danger" data-action="del-member" data-id="${m.id}">${t("delete")}</button></div></div>`;
  }).join("");
  return `<div class="toolbar"><div class="datenav"><button class="btn sm" data-action="month-prev">‹</button><input type="month" value="${state.month}" data-change="month-picker"><button class="btn sm" data-action="month-next">›</button></div>
      <div class="spacer"></div><button class="btn primary" data-action="add-member">${t("add_member")}</button></div>
    <div class="member-grid">${cards || `<div class="card empty">${t("empty_members")}</div>`}</div>`;
}

/* ===== View: Tài khoản (admin) ===== */
async function renderAccounts() {
  const users = await api("/users");
  const rows = users.map((u) => `<tr><td><b>${esc(u.display_name)}</b></td><td class="mono">${esc(u.username)}</td>
      <td>${u.role === "admin" ? `<span class="badge orange">${t("admin_badge")}</span>` : `<span class="badge indigo">${t("member_role")}</span>`}</td>
      <td>${fmtDateTime(u.created_at)}</td>
      <td class="actions">${u.id === currentUser.id ? `<span class="badge green">${t("you")}</span>` : `
        <button class="btn sm" data-action="toggle-role" data-id="${u.id}" data-role="${u.role === "admin" ? "member" : "admin"}">${u.role === "admin" ? t("demote") : t("promote")}</button>
        <button class="btn sm danger" data-action="del-user" data-id="${u.id}">${t("delete")}</button>`}</td></tr>`).join("");
  return `<div class="toolbar"><span class="badge indigo">${t("n_accounts", { n: users.length })}</span><div class="spacer"></div>
      <button class="btn primary" data-action="add-user">${t("create_account")}</button></div>
    <div class="card"><div class="tbl-wrap"><table class="tbl"><thead><tr><th>${t("th_full_name")}</th><th>${t("username_label")}</th><th>${t("role_label")}</th><th>${t("th_created")}</th><th></th></tr></thead><tbody>${rows}</tbody></table></div></div>
    <p class="hint">${t("accounts_hint")}</p>`;
}

/* ===== Modal ===== */
function openTaskModal(task = null, presetDate = null) {
  const tk = task || { title: "", description: "", member_id: null, plan_id: null, work_date: presetDate || state.date, priority: "trung_binh", status: "chua_lam", note: "" };
  const memberOpts = `<option value="">${t("unassigned_dash")}</option>` + members.map((m) => `<option value="${m.id}"${tk.member_id === m.id ? " selected" : ""}>${esc(m.name)}${m.role ? " — " + esc(m.role) : ""}</option>`).join("");
  const planOpts = `<option value="">${t("no_plan_dash")}</option>` + plans.map((p) => `<option value="${p.id}"${tk.plan_id === p.id ? " selected" : ""}>${esc(p.name)}</option>`).join("");
  const prioOpts = PRIORITY_KEYS.map((k) => `<option value="${k}"${tk.priority === k ? " selected" : ""}>${prLabel(k)}</option>`).join("");
  const statusOpts = STATUS_KEYS.map((k) => `<option value="${k}"${tk.status === k ? " selected" : ""}>${stLabel(k)}</option>`).join("");
  openModal(`<h3>${task ? t("task_edit") : t("task_new")}</h3>
    <form id="task-form" data-id="${task ? task.id : ""}">
      <div class="field"><label>${t("f_title")}</label><input name="title" required maxlength="300" value="${esc(tk.title)}" placeholder="${t("f_title_ph")}"></div>
      <div class="field"><label>${t("f_desc")}</label><textarea name="description" rows="2">${esc(tk.description)}</textarea></div>
      <div class="form-row"><div class="field"><label>${t("f_member")}</label><select name="member_id">${memberOpts}</select></div>
        <div class="field"><label>${t("f_work_date")}</label><input type="date" name="work_date" required value="${tk.work_date}"></div></div>
      <div class="form-row"><div class="field"><label>${t("f_plan")}</label><select name="plan_id">${planOpts}</select></div>
        <div class="field"><label>${t("f_priority")}</label><select name="priority">${prioOpts}</select></div></div>
      <div class="form-row"><div class="field"><label>${t("f_status")}</label><select name="status">${statusOpts}</select></div>
        <div class="field"><label>${t("f_note")}</label><input name="note" value="${esc(tk.note)}"></div></div>
      <div class="modal-actions">${task ? `<button type="button" class="btn danger" data-action="del-task" data-id="${task.id}">${t("delete")}</button>` : ""}
        <button type="button" class="btn" data-action="close-modal">${t("cancel")}</button><button type="submit" class="btn primary">${task ? t("save_changes") : t("add_task")}</button></div>
    </form>`);
}
function openPlanModal(plan = null) {
  const p = plan || { name: "", description: "", owner_id: null, start_date: meta.today, end_date: addDays(meta.today, 14), color: PLAN_COLORS[plans.length % PLAN_COLORS.length] };
  const ownerOpts = `<option value="">${t("no_owner_dash")}</option>` + members.map((m) => `<option value="${m.id}"${p.owner_id === m.id ? " selected" : ""}>${esc(m.name)}</option>`).join("");
  const swatches = PLAN_COLORS.map((c) => `<label class="swatch"><input type="radio" name="color" value="${c}"${p.color === c ? " checked" : ""}><span style="background:${c}"></span></label>`).join("");
  openModal(`<h3>${plan ? t("plan_edit") : t("plan_new")}</h3>
    <form id="plan-form" data-id="${plan ? plan.id : ""}">
      <div class="field"><label>${t("f_plan_name")}</label><input name="name" required maxlength="200" value="${esc(p.name)}" placeholder="${t("f_plan_name_ph")}"></div>
      <div class="field"><label>${t("f_desc")}</label><textarea name="description" rows="2">${esc(p.description)}</textarea></div>
      <div class="form-row"><div class="field"><label>${t("f_start")}</label><input type="date" name="start_date" required value="${p.start_date}"></div>
        <div class="field"><label>${t("f_end")}</label><input type="date" name="end_date" required value="${p.end_date}"></div></div>
      <div class="field"><label>${t("f_owner")}</label><select name="owner_id">${ownerOpts}</select></div>
      <div class="field"><label>${t("f_color")}</label><div class="swatches">${swatches}</div></div>
      <div class="modal-actions"><button type="button" class="btn" data-action="close-modal">${t("cancel")}</button><button type="submit" class="btn primary">${plan ? t("save_changes") : t("plan_new")}</button></div>
    </form>`);
}
function openMemberModal(member = null) {
  const m = member || { name: "", role: "", color: COLORS[members.length % COLORS.length] };
  const swatches = COLORS.map((c) => `<label class="swatch"><input type="radio" name="color" value="${c}"${m.color === c ? " checked" : ""}><span style="background:${c}"></span></label>`).join("");
  openModal(`<h3>${member ? t("member_edit") : t("member_new")}</h3>
    <form id="member-form" data-id="${member ? member.id : ""}">
      <div class="field"><label>${t("f_name")}</label><input name="name" required maxlength="100" value="${esc(m.name)}"></div>
      <div class="field"><label>${t("f_role_dept")}</label><input name="role" maxlength="100" value="${esc(m.role)}"></div>
      <div class="field"><label>${t("f_color")}</label><div class="swatches">${swatches}</div></div>
      <div class="modal-actions"><button type="button" class="btn" data-action="close-modal">${t("cancel")}</button><button type="submit" class="btn primary">${member ? t("save_changes") : t("member_new")}</button></div>
    </form>`);
}
function openUserModal() {
  openModal(`<h3>${t("user_new")}</h3>
    <form id="user-form">
      <div class="field"><label>${t("auth_display_name")}</label><input name="display_name" maxlength="100" placeholder="${t("auth_display_ph")}"></div>
      <div class="field"><label>${t("auth_username_req")}</label><input name="username" required minlength="3" maxlength="30" placeholder="${t("f_username_rule")}"></div>
      <div class="field"><label>${t("f_password_min")}</label><input name="password" type="password" required minlength="6"></div>
      <div class="field"><label>${t("f_role")}</label><select name="role"><option value="member">${t("member_role")}</option><option value="admin">${t("admin_full")}</option></select></div>
      <div class="modal-actions"><button type="button" class="btn" data-action="close-modal">${t("cancel")}</button><button type="submit" class="btn primary">${t("user_new")}</button></div>
    </form>`);
}
function openUserMenu() {
  const u = currentUser;
  openModal(`<h3>👤 ${esc(u.display_name)}</h3>
    <p class="confirm-text">${t("account_info", { username: esc(u.username), role: u.role === "admin" ? t("admin_full") : t("member_role") })}</p>
    <form id="password-form">
      <div class="field"><label>${t("current_password")}</label><input name="old_password" type="password" required></div>
      <div class="field"><label>${t("new_password")}</label><input name="new_password" type="password" required minlength="6"></div>
      <div class="modal-actions"><button type="button" class="btn danger" data-action="logout">${t("logout")}</button>
        <button type="button" class="btn" data-action="close-modal">${t("close")}</button><button type="submit" class="btn primary">${t("change_password")}</button></div>
    </form>`);
}
function openDayDetail(dateStr, tasks) {
  openModal(`<h3>${t("day_tasks_title", { date: fmtDate(dateStr) })}</h3><div class="day-modal-list">${taskTable(tasks, false)}</div>
    <div class="modal-actions"><button class="btn" data-action="close-modal">${t("close")}</button><button class="btn primary" data-action="new-task-date" data-date="${dateStr}">${t("add_to_day")}</button></div>`, true);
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
      showConfirm(t("import_confirm", { name: file.name, m: nM, p: nP, t: nT }), async () => {
        const res = await api("/data/import", { method: "POST", body: JSON.stringify(payload) });
        toast(t("imported", { m: res.members, p: res.plans, t: res.tasks })); await render();
      }, t("import_data"));
    } catch (err) { toast(t("invalid_json", { msg: err.message }), "err"); }
  });
  input.click();
}

/* ===== Xác thực ===== */
function showAuth() { $("#auth-screen").classList.remove("hidden"); $("#app").classList.add("hidden"); }
function renderUserArea() {
  const u = currentUser;
  $("#user-area").innerHTML = `<button class="user-chip" data-action="user-menu" title="${t("account_menu")}">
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
  state.view = VIEW_KEYS.includes(v) ? v : "ngay";
  await render();
}

/* ===== Render & điều hướng ===== */
async function render() {
  let v = state.view;
  if (v === "taikhoan" && currentUser.role !== "admin") { v = state.view = "ngay"; }
  $("#view-title").textContent = t("view_" + v + "_title"); $("#view-sub").textContent = t("view_" + v + "_sub");
  document.querySelectorAll(".nav-item").forEach((b) => b.classList.toggle("active", b.dataset.view === v));
  const el = $("#view"); el.innerHTML = `<div class="card empty">${t("loading")}</div>`;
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
    el.innerHTML = `<div class="card empty">${t("load_error", { msg: esc(err.message) })}</div>`;
  }
}
window.addEventListener("hashchange", () => {
  const v = location.hash.replace("#/", "");
  if (VIEW_KEYS.includes(v) && v !== state.view && currentUser) { state.view = v; render(); }
});

/* ===== Sự kiện click ===== */
document.addEventListener("click", async (e) => {
  const el = e.target.closest("[data-action]"); if (!el) return;
  const a = el.dataset.action;
  try {
    switch (a) {
      case "nav": location.hash = "#/" + el.dataset.view; break;
      case "refresh": await render(); break;
      case "set-lang": setLang(el.dataset.lang); break;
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
      case "del-task": { const id = el.dataset.id; showConfirm(t("task_delete_confirm"), async () => { await api("/tasks/" + id, { method: "DELETE" }); toast(t("task_deleted")); await render(); }); break; }
      case "add-plan": openPlanModal(); break;
      case "open-plan": { const p = plans.find((x) => x.id === Number(el.dataset.id)); if (p) openPlanModal(p); break; }
      case "plan-gantt": { const p = plans.find((x) => x.id === Number(el.dataset.id)); if (p) { state.ganttFrom = p.start_date; state.ganttTo = p.end_date; state.planTab = "gantt"; render(); } break; }
      case "del-plan": { const id = el.dataset.id; showConfirm(t("plan_delete_confirm"), async () => { await api("/plans/" + id, { method: "DELETE" }); toast(t("plan_deleted")); await render(); }); break; }
      case "add-member": openMemberModal(); break;
      case "edit-member": { const m = members.find((x) => x.id === Number(el.dataset.id)); if (m) openMemberModal(m); break; }
      case "del-member": { const id = el.dataset.id; showConfirm(t("member_delete_confirm"), async () => { await api("/members/" + id, { method: "DELETE" }); toast(t("member_deleted")); await render(); }); break; }
      case "vault-open": state.vaultFolder = el.dataset.kind; state.vaultFilter = "all"; render(); break;
      case "vault-back": state.vaultFolder = ""; render(); break;
      case "archive-create": {
        const kind = el.dataset.kind;
        const period = kind === "ngay" ? meta.today : kind === "thang" ? meta.today.slice(0, 7) : meta.today.slice(0, 4);
        await api("/reports/archive", { method: "POST", body: JSON.stringify({ kind, period, format: "xlsx", lang: LANG }) });
        await api("/reports/archive", { method: "POST", body: JSON.stringify({ kind, period, format: "csv", lang: LANG }) });
        toast(t("archive_saved")); await render(); break;
      }
      case "archive-copy": { const ok = await copyText(location.origin + el.dataset.url); toast(ok ? t("link_copied") : t("copy_failed"), ok ? "ok" : "err"); break; }
      case "archive-del": { const name = el.dataset.name; showConfirm(t("file_delete_confirm", { name }), async () => { await api("/reports/archive/" + encodeURIComponent(name), { method: "DELETE" }); toast(t("file_deleted")); await render(); }); break; }
      case "backup-create": { const b = await api("/backups", { method: "POST" }); toast(t("backup_created", { name: b.name })); await render(); break; }
      case "backup-restore": { const name = el.dataset.name; showConfirm(t("restore_confirm", { name }), async () => { await api(`/backups/${name}/restore`, { method: "POST" }); toast(t("restored")); await render(); }, t("restore")); break; }
      case "backup-del": { const name = el.dataset.name; showConfirm(t("backup_delete_confirm", { name }), async () => { await api("/backups/" + name, { method: "DELETE" }); toast(t("file_deleted")); await render(); }); break; }
      case "data-import": pickImportFile(); break;
      case "add-user": openUserModal(); break;
      case "toggle-role": await api(`/users/${el.dataset.id}/role`, { method: "PUT", body: JSON.stringify({ role: el.dataset.role }) }); toast(t("role_changed")); await render(); break;
      case "del-user": { const id = el.dataset.id; showConfirm(t("account_delete_confirm"), async () => { await api("/users/" + id, { method: "DELETE" }); toast(t("account_deleted")); await render(); }); break; }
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
    if (k === "task-status") { await api("/tasks/" + el.dataset.id, { method: "PUT", body: JSON.stringify({ status: el.value }) }); toast(t("status_updated")); await render(); return; }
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
      toast(isReg ? t("register_ok") : t("login_ok"));
      await bootApp();
    } catch (err) { toast(err.message, "err"); }
    return;
  }
  if (id === "password-form") {
    e.preventDefault(); const fd = new FormData(e.target);
    try { await api("/auth/password", { method: "POST", body: JSON.stringify({ old_password: String(fd.get("old_password")), new_password: String(fd.get("new_password")) }) }); toast(t("password_changed")); closeModal(); }
    catch (err) { toast(err.message, "err"); }
    return;
  }
  if (id === "task-form") {
    e.preventDefault(); const f = e.target, fd = new FormData(f);
    const body = { title: String(fd.get("title") || "").trim(), description: String(fd.get("description") || ""), member_id: fd.get("member_id") ? Number(fd.get("member_id")) : null, plan_id: fd.get("plan_id") ? Number(fd.get("plan_id")) : null, work_date: String(fd.get("work_date") || ""), priority: String(fd.get("priority") || "trung_binh"), status: String(fd.get("status") || "chua_lam"), note: String(fd.get("note") || "") };
    if (!body.title) { toast(t("title_required"), "err"); return; }
    try { const tid = f.dataset.id; if (tid) { await api("/tasks/" + tid, { method: "PUT", body: JSON.stringify(body) }); toast(t("task_updated")); } else { await api("/tasks", { method: "POST", body: JSON.stringify(body) }); toast(t("task_created")); } closeModal(); await render(); }
    catch (err) { handleErr(err); }
    return;
  }
  if (id === "plan-form") {
    e.preventDefault(); const f = e.target, fd = new FormData(f);
    const body = { name: String(fd.get("name") || "").trim(), description: String(fd.get("description") || ""), owner_id: fd.get("owner_id") ? Number(fd.get("owner_id")) : null, start_date: String(fd.get("start_date") || ""), end_date: String(fd.get("end_date") || ""), color: String(fd.get("color") || PLAN_COLORS[0]) };
    if (!body.name) { toast(t("plan_name_required"), "err"); return; }
    if (body.end_date < body.start_date) { toast(t("end_before_start"), "err"); return; }
    try { const pid = f.dataset.id; if (pid) { await api("/plans/" + pid, { method: "PUT", body: JSON.stringify(body) }); toast(t("plan_updated")); } else { await api("/plans", { method: "POST", body: JSON.stringify(body) }); toast(t("plan_created")); } closeModal(); await render(); }
    catch (err) { handleErr(err); }
    return;
  }
  if (id === "member-form") {
    e.preventDefault(); const f = e.target, fd = new FormData(f);
    const body = { name: String(fd.get("name") || "").trim(), role: String(fd.get("role") || "").trim(), color: String(fd.get("color") || COLORS[0]) };
    if (!body.name) { toast(t("name_required"), "err"); return; }
    try { const mid = f.dataset.id; if (mid) { await api("/members/" + mid, { method: "PUT", body: JSON.stringify(body) }); toast(t("member_updated")); } else { await api("/members", { method: "POST", body: JSON.stringify(body) }); toast(t("member_created")); } closeModal(); await render(); }
    catch (err) { handleErr(err); }
    return;
  }
  if (id === "user-form") {
    e.preventDefault(); const fd = new FormData(e.target);
    const body = { username: String(fd.get("username") || "").trim(), password: String(fd.get("password") || ""), display_name: String(fd.get("display_name") || "").trim(), role: String(fd.get("role") || "member") };
    try { await api("/users", { method: "POST", body: JSON.stringify(body) }); toast(t("account_created")); closeModal(); await render(); }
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
  try { const tk = await api("/tasks/" + id); if (tk.work_date === date) return; await api("/tasks/" + id, { method: "PUT", body: JSON.stringify({ work_date: date }) }); toast(t("moved_to", { date: fmtDate(date) })); await render(); }
  catch (err) { handleErr(err); }
});

/* ===== Khởi động ===== */
$("#btn-new-task").addEventListener("click", () => {
  const preset = state.view === "thang" ? (meta.today.startsWith(state.month) ? meta.today : state.month + "-01") : state.date;
  openTaskModal(null, preset);
});
applyStaticI18n();
initBackground();
(async function init() {
  try { currentUser = await api("/auth/me"); await bootApp(); }
  catch (err) { showAuth(); }
})();
