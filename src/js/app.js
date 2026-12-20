"use strict";
(function () {
  const MT = (window.MoneyTrack = window.MoneyTrack || {});

  // ---------- render summary ----------
  MT.renderSummary = function renderSummary() {
    const list = MT.sortedEntries();
    const latest = list[list.length - 1];
    const prev = list[list.length - 2];
    const setCard = (elId, deltaId, curVal, prevVal) => {
      document.getElementById(elId).textContent = latest ? MT.fmt(curVal) : "—";
      document.getElementById(deltaId).innerHTML = latest ? MT.deltaHtml(curVal, prev ? prevVal : null) : "";
    };
    if (latest) {
      const lt = MT.computeTotals(latest);
      const pt = prev ? MT.computeTotals(prev) : null;
      setCard("sumNet", "sumNetDelta", lt.netWorth, pt ? pt.netWorth : null);
      setCard("sumBank", "sumBankDelta", lt.bankTotal, pt ? pt.bankTotal : null);
      setCard("sumStock", "sumStockDelta", lt.stockTotal, pt ? pt.stockTotal : null);
    } else {
      ["sumNet", "sumBank", "sumStock"].forEach((id) => { document.getElementById(id).textContent = "—"; });
      ["sumNetDelta", "sumBankDelta", "sumStockDelta"].forEach((id) => { document.getElementById(id).innerHTML = ""; });
    }

    const goal = Number(MT.state.goal) || 0;
    const net = latest ? MT.computeTotals(latest).netWorth : 0;
    const pct = goal > 0 ? (net / goal) * 100 : 0;
    document.getElementById("goalPct").textContent = goal > 0 ? pct.toFixed(1) + "%" : "未設定";
    document.getElementById("goalBar").style.width = Math.max(0, Math.min(100, pct)) + "%";

    const tierPill = document.getElementById("sumTierPill");
    if (latest && MT.getTierInfo) {
      const info = MT.getTierInfo(net, "personal");
      tierPill.textContent = `🏆 ${info.current.code} ${info.current.name} →`;
      tierPill.title = "查看完整資產階層分級表";
      tierPill.hidden = false;
    } else {
      tierPill.hidden = true;
    }
  };

  // ---------- render history ----------
  function bankListHtml(banks) {
    if (!banks.length) return '<li><span class="flat">無</span></li>';
    const groups = new Map();
    for (const b of banks) {
      const key = b.bank || "";
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(b);
    }
    const line = (label, amount, cls) =>
      `<li class="${cls}"><span>${MT.escapeHtml(label)}</span><span class="num">${MT.fmt(amount)}</span></li>`;
    return [...groups].map(([bank, items]) =>
      (bank ? line(bank, MT.sum(items), "bank-group") : "") +
      items.map((b) => line(b.name || "（未命名）", b.amount, bank ? "bank-account" : "")).join("")
    ).join("");
  }

  MT.renderHistory = function renderHistory() {
    const tbody = document.getElementById("historyBody");
    const emptyEl = document.getElementById("historyEmpty");
    tbody.innerHTML = "";
    const asc = MT.sortedEntries();
    if (asc.length === 0) { emptyEl.style.display = ""; return; }
    emptyEl.style.display = "none";

    const totalsByIndex = asc.map(MT.computeTotals);
    const desc = [...asc].reverse();
    desc.forEach((entry) => {
      const idxAsc = asc.indexOf(entry);
      const t = totalsByIndex[idxAsc];
      const prevT = idxAsc > 0 ? totalsByIndex[idxAsc - 1] : null;

      const tr = document.createElement("tr");
      tr.className = "main";
      tr.innerHTML =
        `<td><span class="row-toggle" data-id="${entry.id}"><span class="caret">▶</span>${entry.date}</span></td>` +
        `<td class="num">${MT.fmt(t.bankTotal)}</td>` +
        `<td class="num">${MT.fmt(t.stockTotal)}</td>` +
        `<td class="num" style="font-weight:600">${MT.fmt(t.netWorth)}</td>` +
        `<td class="num hide-sm">${MT.deltaHtml(t.netWorth, prevT ? prevT.netWorth : null)}</td>` +
        `<td class="row-actions"><button class="link-btn" data-edit="${entry.id}">編輯</button>` +
        `<button class="link-btn danger" data-del="${entry.id}">刪除</button></td>`;
      tbody.appendChild(tr);

      const detail = document.createElement("tr");
      detail.className = "detail-row";
      detail.hidden = true;
      detail.dataset.detail = entry.id;
      const bankList = bankListHtml(entry.banks || []);
      const stockList = (entry.stocks || []).length
        ? entry.stocks.map((s) => `<li><span>${MT.escapeHtml(s.name || "（未命名）")}</span><span class="num">${MT.fmt(s.amount)}</span></li>`).join("")
        : '<li><span class="flat">無</span></li>';
      detail.innerHTML = `<td colspan="6"><div class="detail-wrap">` +
        `<div><h4>🏦 銀行帳戶</h4><ul>${bankList}</ul></div>` +
        `<div><h4>📊 股票持股</h4><ul>${stockList}</ul></div>` +
        (entry.note ? `<div class="detail-note">📝 ${MT.escapeHtml(entry.note)}</div>` : "") +
        `</div></td>`;
      tbody.appendChild(detail);
    });
  };

  // ---------- form (dynamic rows) ----------
  function refreshNameSuggestions() {
    fillSuggestions("bankRows-banks", "banks", "bank");
    appendBankDirectory();
    fillSuggestions("bankRows-names", "banks", "name");
    fillSuggestions("stockRows-names", "stocks", "name");
  }

  function fillSuggestions(listId, field, prop, filter = () => true) {
    const values = new Set();
    for (const entry of MT.sortedEntries().reverse()) {
      for (const item of entry[field] || []) {
        const value = String(item[prop] ?? "").trim();
        if (value && filter(item)) values.add(value);
      }
    }
    document.getElementById(listId).replaceChildren(...[...values].map((value) => {
      const option = document.createElement("option");
      option.value = value;
      return option;
    }));
  }

  // 用過的銀行排前面，其後接內建名單；標籤含代碼與簡稱，方便搜尋
  function appendBankDirectory() {
    const list = document.getElementById("bankRows-banks");
    const used = new Set([...list.options].map((o) => o.value));
    for (const { name } of MT.BANKS) {
      if (!used.has(name)) list.appendChild(Object.assign(document.createElement("option"), { value: name }));
    }
    for (const option of list.options) {
      const bank = MT.findBank(option.value);
      if (bank) option.label = `${bank.code} ${bank.short}`;
    }
  }

  // 帳戶建議只列出該列銀行用過的帳戶；新銀行則列出全部
  function suggestAccounts(bank) {
    const known = MT.state.entries.some((e) => (e.banks || []).some((b) => b.bank === bank));
    fillSuggestions("bankRows-names", "banks", "name", (b) => !bank || !known || b.bank === bank);
  }

  function addRow(container, item) {
    const row = document.createElement("div");
    const isBank = container.id === "bankRows";
    row.className = isBank ? "line-row bank-row" : "line-row";
    row.innerHTML =
      (isBank ? `<input type="text" class="li-bank" placeholder="銀行／代碼" aria-label="銀行" list="bankRows-banks" autocomplete="off" value="${item ? MT.escapeHtml(item.bank || "") : ""}">` : "") +
      `<input type="text" class="li-name" placeholder="${isBank ? "帳戶" : "名稱"}" aria-label="${isBank ? "帳戶" : "名稱"}" list="${container.id}-names" autocomplete="off" value="${item ? MT.escapeHtml(item.name || "") : ""}">` +
      `<input type="number" class="li-amount" placeholder="金額" min="0" step="1" value="${item && item.amount != null ? item.amount : ""}">` +
      `<button type="button" class="icon-btn" title="刪除此列">✕</button>`;
    row.querySelector(".icon-btn").addEventListener("click", () => { row.remove(); recalcForm(); });
    row.querySelectorAll("input").forEach((inp) => inp.addEventListener("input", recalcForm));
    if (isBank) {
      const bankInput = row.querySelector(".li-bank");
      bankInput.addEventListener("change", () => { bankInput.value = MT.canonicalBank(bankInput.value); });
      row.querySelector(".li-name").addEventListener("focus", () => suggestAccounts(MT.canonicalBank(bankInput.value)));
    }
    container.appendChild(row);
  }

  function collectRows(container) {
    return [...container.querySelectorAll(".line-row")].map((r) => {
      const item = {
        name: r.querySelector(".li-name").value.trim(),
        amount: Number(r.querySelector(".li-amount").value) || 0,
      };
      const bank = r.querySelector(".li-bank");
      return bank ? { bank: MT.canonicalBank(bank.value), ...item } : item;
    }).filter((x) => x.bank || x.name !== "" || x.amount !== 0);
  }

  function recalcForm() {
    const bank = MT.sum(collectRows(document.getElementById("bankRows")));
    const stock = MT.sum(collectRows(document.getElementById("stockRows")));
    document.getElementById("bankSubtotal").textContent = MT.fmt(bank);
    document.getElementById("stockSubtotal").textContent = MT.fmt(stock);
    document.getElementById("formNet").textContent = MT.fmt(bank + stock);
  }

  function sameDateEntry(date) {
    return MT.state.entries.find((x) => x.date === date && x.id !== MT.editingId);
  }

  function updateDateState() {
    document.getElementById("mergeHint").hidden = !sameDateEntry(document.getElementById("dateInput").value);
    document.getElementById("fillLastBanks").hidden = !lastBankEntry();
  }

  // 表單日期（含）以前最近一筆有銀行帳戶的紀錄；補登更早的日期時改用最新一筆
  function lastBankEntry() {
    const date = document.getElementById("dateInput").value;
    const list = MT.sortedEntries().reverse()
      .filter((e) => e.id !== MT.editingId && (e.banks || []).some(MT.itemKey));
    return list.find((e) => !date || e.date <= date) || list[0];
  }

  // 已填的列保留不動，只補上表單裡還沒有的帳戶
  function fillLastBanks() {
    const last = lastBankEntry();
    if (!last) return;
    const container = document.getElementById("bankRows");
    const current = collectRows(container);
    const keys = new Set(current.map(MT.itemKey));
    const added = last.banks.filter((b) => MT.itemKey(b) && !keys.has(MT.itemKey(b)));
    if (!added.length) { MT.showToast("ℹ️ 上次的帳戶都已在表單中"); return; }
    container.innerHTML = "";
    [...current, ...added].forEach((b) => addRow(container, b));
    recalcForm();
    MT.showToast(`✅ 已帶入 ${last.date} 的 ${added.length} 個帳戶，請更新金額`);
  }

  function resetForm() {
    MT.editingId = null;
    refreshNameSuggestions();
    document.getElementById("dateInput").value = MT.todayStr();
    document.getElementById("bankRows").innerHTML = "";
    document.getElementById("stockRows").innerHTML = "";
    document.getElementById("noteInput").value = "";
    addRow(document.getElementById("bankRows"));
    addRow(document.getElementById("stockRows"));
    document.getElementById("saveBtn").textContent = "儲存紀錄";
    document.getElementById("editingBadge").hidden = true;
    document.getElementById("cancelEditBtn").hidden = true;
    updateDateState();
    recalcForm();
  }

  function loadIntoForm(entry) {
    MT.editingId = entry.id;
    document.getElementById("dateInput").value = entry.date;
    const bankC = document.getElementById("bankRows");
    const stockC = document.getElementById("stockRows");
    bankC.innerHTML = "";
    stockC.innerHTML = "";
    (entry.banks && entry.banks.length ? entry.banks : [null]).forEach((b) => addRow(bankC, b));
    (entry.stocks && entry.stocks.length ? entry.stocks : [null]).forEach((s) => addRow(stockC, s));
    document.getElementById("noteInput").value = entry.note || "";
    document.getElementById("saveBtn").textContent = "更新紀錄";
    document.getElementById("editingBadge").hidden = false;
    document.getElementById("cancelEditBtn").hidden = false;
    updateDateState();
    recalcForm();
    document.querySelector(".form-card").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function saveEntry() {
    const date = document.getElementById("dateInput").value;
    if (!date) { MT.showToast("⚠️ 請選擇紀錄日期"); return; }
    const banks = collectRows(document.getElementById("bankRows"));
    const stocks = collectRows(document.getElementById("stockRows"));
    if (banks.length === 0 && stocks.length === 0) { MT.showToast("⚠️ 請至少填入一筆金額"); return; }
    const note = document.getElementById("noteInput").value.trim();

    const merging = Boolean(sameDateEntry(date));
    const editing = MT.state.entries.find((x) => x.id === MT.editingId);
    const entry = { ...(editing || { id: MT.uid() }), date, banks, stocks, note };
    // 放到最後面，合併時以本次輸入的金額為準
    MT.state.entries = MT.mergeEntriesByDate([...MT.state.entries.filter((x) => x !== editing), entry]);
    MT.showToast(merging ? `✅ 已合併到 ${date} 的紀錄` : editing ? "✅ 已更新紀錄" : "✅ 已新增紀錄");
    MT.saveState();
    resetForm();
    MT.renderAll();
  }

  // ---------- export / import ----------
  function exportJson() {
    MT.download(`資產紀錄_${MT.todayStr()}.json`, JSON.stringify(MT.state, null, 2), "application/json");
    MT.showToast("⬇ 已匯出 JSON 備份");
  }

  function exportCsv() {
    const rows = [["日期", "銀行存款", "股票總值", "淨資產", "備註"]];
    MT.sortedEntries().forEach((e) => {
      const t = MT.computeTotals(e);
      rows.push([e.date, t.bankTotal, t.stockTotal, t.netWorth, (e.note || "").replace(/"/g, '""')]);
    });
    const csv = "\uFEFF" + rows.map((r) => r.map((c) => `"${c}"`).join(",")).join("\r\n");
    MT.download(`資產紀錄_${MT.todayStr()}.csv`, csv, "text/csv;charset=utf-8");
    MT.showToast("⬇ 已匯出 CSV");
  }

  function importJson(file) {
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const data = JSON.parse(reader.result);
        if (!data || !Array.isArray(data.entries)) throw new Error("格式不符");
        const ok = await MT.confirmModal(`確定匯入嗎？將以檔案中的 ${data.entries.length} 筆紀錄「覆蓋」目前所有資料。`);
        if (!ok) return;
        MT.state = MT.normalizeState(data);
        MT.saveState();
        document.getElementById("goalInput").value = MT.state.goal || "";
        resetForm();
        MT.renderAll();
        MT.showToast("✅ 已匯入並還原資料");
      } catch (e) {
        MT.showToast("❌ 匯入失敗：檔案格式不正確");
      }
    };
    reader.readAsText(file);
  }

  // ---------- page routing ----------
  MT.setPage = function setPage(page, updateHash = true) {
    MT.currentPage = page === "tiers" ? "tiers" : "overview";
    document.getElementById("page-overview").hidden = MT.currentPage !== "overview";
    document.getElementById("page-tiers").hidden = MT.currentPage !== "tiers";
    document.querySelectorAll(".nav-tab").forEach((tab) => {
      const active = tab.dataset.page === MT.currentPage;
      tab.classList.toggle("active", active);
      tab.setAttribute("aria-current", active ? "page" : "false");
    });
    if (updateHash) {
      const targetHash = MT.currentPage === "tiers" ? "#tiers" : "#overview";
      if (location.hash !== targetHash) history.replaceState(null, "", targetHash);
    }
    if (MT.currentPage === "tiers") {
      if (MT.renderTiers) MT.renderTiers();
    } else {
      if (MT.renderChart) MT.renderChart();
    }
  };

  // ---------- events ----------
  function bindEvents() {
    document.getElementById("addBank").addEventListener("click", () => addRow(document.getElementById("bankRows")));
    document.getElementById("fillLastBanks").addEventListener("click", fillLastBanks);
    document.getElementById("addStock").addEventListener("click", () => addRow(document.getElementById("stockRows")));
    document.getElementById("dateInput").addEventListener("input", updateDateState);
    document.getElementById("saveBtn").addEventListener("click", saveEntry);
    document.getElementById("cancelEditBtn").addEventListener("click", resetForm);

    document.getElementById("goalInput").addEventListener("change", (e) => {
      MT.state.goal = Number(e.target.value) || 0;
      MT.saveState();
      MT.renderSummary();
    });

    document.getElementById("historyBody").addEventListener("click", async (e) => {
      const toggle = e.target.closest(".row-toggle");
      if (toggle) {
        const id = toggle.dataset.id;
        const detail = document.querySelector(`[data-detail="${id}"]`);
        if (detail) { detail.hidden = !detail.hidden; toggle.classList.toggle("open", !detail.hidden); }
        return;
      }
      const editBtn = e.target.closest("[data-edit]");
      if (editBtn) {
        const entry = MT.state.entries.find((x) => x.id === editBtn.dataset.edit);
        if (entry) loadIntoForm(entry);
        return;
      }
      const delBtn = e.target.closest("[data-del]");
      if (delBtn) {
        const entry = MT.state.entries.find((x) => x.id === delBtn.dataset.del);
        if (!entry) return;
        const ok = await MT.confirmModal(`確定刪除 ${entry.date} 的紀錄嗎？此動作無法復原。`);
        if (!ok) return;
        MT.state.entries = MT.state.entries.filter((x) => x.id !== delBtn.dataset.del);
        if (MT.editingId === delBtn.dataset.del) resetForm();
        else { refreshNameSuggestions(); updateDateState(); }
        MT.saveState();
        MT.renderAll();
        MT.showToast("🗑️ 已刪除紀錄");
      }
    });

    document.getElementById("exportJson").addEventListener("click", exportJson);
    document.getElementById("exportCsv").addEventListener("click", exportCsv);
    document.getElementById("importBtn").addEventListener("click", () => document.getElementById("importFile").click());
    document.getElementById("importFile").addEventListener("change", (e) => {
      if (e.target.files[0]) importJson(e.target.files[0]);
      e.target.value = "";
    });

    document.getElementById("modalOk").addEventListener("click", () => MT.closeModal(true));
    document.getElementById("modalCancel").addEventListener("click", () => MT.closeModal(false));
    document.getElementById("overlay").addEventListener("click", (e) => { if (e.target.id === "overlay") MT.closeModal(false); });

    document.querySelectorAll(".nav-tab").forEach((tab) => {
      tab.addEventListener("click", (e) => {
        e.preventDefault();
        MT.setPage(tab.dataset.page);
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    });
    window.addEventListener("hashchange", () => {
      MT.setPage(location.hash === "#tiers" ? "tiers" : "overview", false);
    });
    document.getElementById("sumTierPill").addEventListener("click", () => {
      MT.setPage("tiers");
      window.scrollTo({ top: 0, behavior: "smooth" });
    });

    document.getElementById("themeBtn").addEventListener("click", MT.toggleTheme);
    window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
      if (MT.getStoredTheme() === "system") {
        MT.applyTheme("system");
        if (MT.renderChart) MT.renderChart();
      }
    });

    if (MT.bindChartEvents) MT.bindChartEvents();
    if (MT.bindReportEvents) MT.bindReportEvents();
    if (MT.bindTiersEvents) MT.bindTiersEvents();
  }

  // ---------- init ----------
  function init() {
    MT.applyTheme(MT.getStoredTheme());
    MT.state = MT.loadState();
    document.getElementById("goalInput").value = MT.state.goal || "";
    if (MT.mountTiersPage) MT.mountTiersPage();
    bindEvents();
    resetForm();
    MT.renderAll();
    MT.setPage(location.hash === "#tiers" ? "tiers" : "overview", false);
  }
  init();
})();
