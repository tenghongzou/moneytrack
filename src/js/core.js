"use strict";
(function () {
  const MT = (window.MoneyTrack = window.MoneyTrack || {});

  const STORAGE_KEY = "personal-bank-log-v1";
  const BACKUP_KEY = "personal-bank-log-v1-before-merge";
  const THEME_KEY = "personal-bank-log-theme";
  const CN = "'PingFang TC','Microsoft JhengHei','Heiti TC','Noto Sans TC',system-ui,sans-serif";
  const money = new Intl.NumberFormat("zh-TW", { style: "currency", currency: "TWD", maximumFractionDigits: 0 });
  const num = new Intl.NumberFormat("zh-TW", { maximumFractionDigits: 0 });
  const fmt = (n) => money.format(Math.round(n || 0));

  const defaultState = () => ({ version: 1, goal: 0, currency: "TWD", entries: [] });

  // ---------- normalize / merge ----------
  // 舊資料的銀行帳戶只有 name（如「國泰世華 台幣活期存款」），以第一個空白拆成銀行與帳戶。
  function normalizeBank(item) {
    const name = String(item.name ?? "").trim();
    if (item.bank != null) return { ...item, bank: MT.canonicalBank(item.bank), name };
    const m = name.match(/^(\S+)\s+(.+)$/);
    return m ? { ...item, bank: MT.canonicalBank(m[1]), name: m[2] } : { ...item, bank: "", name };
  }

  // 以銀行簡稱比對並忽略空白，讓舊資料「台新活存」與「台新國際商業銀行／活存」視為同一帳戶
  const itemKey = (item) =>
    ((MT.findBank(item.bank)?.short ?? item.bank ?? "") + (item.name ?? "")).replace(/\s+/g, "").replace(/台/g, "臺");
  MT.itemKey = itemKey;

  // 金額是餘額快照：同名項目以後者為準，其餘保留；未命名項目無從比對，一律保留。
  function mergeItems(base, incoming) {
    const keys = new Set(incoming.map(itemKey).filter(Boolean));
    return [...base.filter((x) => !keys.has(itemKey(x))), ...incoming];
  }

  // 同一天只留一筆；陣列中較後面的紀錄視為較新。
  MT.mergeEntriesByDate = function mergeEntriesByDate(entries) {
    const byDate = new Map();
    const result = [];
    for (const entry of entries) {
      const target = entry.date ? byDate.get(entry.date) : null;
      if (!target) {
        const copy = { ...entry };
        result.push(copy);
        if (copy.date) byDate.set(copy.date, copy);
        continue;
      }
      target.banks = mergeItems(target.banks || [], entry.banks || []);
      target.stocks = mergeItems(target.stocks || [], entry.stocks || []);
      target.note = [...new Set([target.note, entry.note].filter(Boolean))].join("；");
    }
    return result;
  };

  MT.normalizeState = function normalizeState(data) {
    const entries = data.entries.map((e) => ({ ...e, banks: (e.banks || []).map(normalizeBank) }));
    return Object.assign(defaultState(), data, { entries: MT.mergeEntriesByDate(entries) });
  };

  MT.STORAGE_KEY = STORAGE_KEY;
  MT.THEME_KEY = THEME_KEY;
  MT.CN = CN;
  MT.num = num;
  MT.fmt = fmt;
  MT.defaultState = defaultState;

  MT.state = defaultState();
  MT.editingId = null;
  MT.hiddenSeries = new Set();
  MT.currentPage = "overview";

  // ---------- persistence ----------
  MT.loadState = function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      const data = JSON.parse(raw);
      if (!data || !Array.isArray(data.entries)) return defaultState();
      const state = MT.normalizeState(data);
      // 合併會捨棄同日同名的舊金額，先留一份合併前的原始資料
      if (state.entries.length < data.entries.length) localStorage.setItem(BACKUP_KEY, raw);
      return state;
    } catch (e) {
      console.warn("讀取資料失敗，改用空資料。", e);
      return defaultState();
    }
  };

  MT.saveState = function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(MT.state));
    } catch (e) {
      console.warn("寫入資料失敗。", e);
      MT.showToast("⚠️ 無法儲存到瀏覽器（可能為隱私模式）");
    }
  };

  // ---------- helpers ----------
  MT.uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  MT.sum = (arr) => (arr || []).reduce((a, b) => a + (Number(b.amount) || 0), 0);

  MT.computeTotals = function computeTotals(entry) {
    const bankTotal = MT.sum(entry.banks);
    const stockTotal = MT.sum(entry.stocks);
    return { bankTotal, stockTotal, netWorth: bankTotal + stockTotal };
  };

  MT.sortedEntries = function sortedEntries() {
    return [...MT.state.entries].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  };

  MT.todayStr = function todayStr() {
    const d = new Date();
    const off = d.getTimezoneOffset();
    return new Date(d.getTime() - off * 60000).toISOString().slice(0, 10);
  };

  MT.shortMoney = function shortMoney(v) {
    if (v >= 1e8) return (v / 1e8).toFixed(v % 1e8 ? 1 : 0) + "億";
    if (v >= 1e4) return (v / 1e4).toFixed(v % 1e4 ? 1 : 0) + "萬";
    return num.format(Math.round(v));
  };

  MT.escapeHtml = function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  };

  MT.deltaHtml = function deltaHtml(cur, prev) {
    if (prev == null) return '<span class="flat">—</span>';
    const diff = cur - prev;
    const pct = prev !== 0 ? (diff / Math.abs(prev)) * 100 : (cur !== 0 ? 100 : 0);
    if (diff === 0) return '<span class="flat">持平</span>';
    const cls = diff > 0 ? "up" : "down";
    const arrow = diff > 0 ? "▲" : "▼";
    const pctStr = prev !== 0 ? ` (${diff > 0 ? "+" : ""}${pct.toFixed(1)}%)` : "";
    return `<span class="${cls}">${arrow} ${diff > 0 ? "+" : "-"}${num.format(Math.abs(Math.round(diff)))}${pctStr}</span>`;
  };

  MT.download = function download(filename, text, mime) {
    const blob = new Blob([text], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  // ---------- modal / toast ----------
  let modalResolve = null;
  MT.confirmModal = function confirmModal(msg) {
    return new Promise((resolve) => {
      modalResolve = resolve;
      document.getElementById("modalMsg").textContent = msg;
      document.getElementById("overlay").classList.add("show");
    });
  };
  MT.closeModal = function closeModal(result) {
    document.getElementById("overlay").classList.remove("show");
    if (modalResolve) {
      modalResolve(result);
      modalResolve = null;
    }
  };

  let toastTimer = null;
  MT.showToast = function showToast(msg) {
    const t = document.getElementById("toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("show"), 2200);
  };

  // ---------- theme ----------
  MT.applyTheme = function applyTheme(theme) {
    if (theme === "light" || theme === "dark") document.documentElement.setAttribute("data-theme", theme);
    else document.documentElement.removeAttribute("data-theme");
    const isDark = theme === "dark" || (theme !== "light" && window.matchMedia("(prefers-color-scheme: dark)").matches);
    const btn = document.getElementById("themeBtn");
    if (btn) btn.textContent = isDark ? "☀️ 淺色" : "🌙 深色";
  };

  MT.getStoredTheme = function getStoredTheme() {
    try { return localStorage.getItem(THEME_KEY) || "system"; } catch (e) { return "system"; }
  };

  MT.toggleTheme = function toggleTheme() {
    const cur = MT.getStoredTheme();
    const isDark = cur === "dark" || (cur !== "light" && window.matchMedia("(prefers-color-scheme: dark)").matches);
    const next = isDark ? "light" : "dark";
    try { localStorage.setItem(THEME_KEY, next); } catch (e) {}
    MT.applyTheme(next);
    if (MT.renderChart) MT.renderChart();
  };

  MT.renderAll = function renderAll() {
    if (MT.renderSummary) MT.renderSummary();
    if (MT.renderLegend) MT.renderLegend();
    if (MT.renderChart) MT.renderChart();
    if (MT.renderHistory) MT.renderHistory();
    if (MT.renderTiers) MT.renderTiers();
  };
})();
