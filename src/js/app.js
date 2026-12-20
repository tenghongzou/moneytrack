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
      const id = MT.escapeHtml(entry.id);

      const tr = document.createElement("tr");
      tr.className = "main";
      tr.innerHTML =
        `<td><span class="row-toggle" data-id="${id}"><span class="caret">▶</span>${MT.escapeHtml(entry.date)}</span></td>` +
        `<td class="num">${MT.fmt(t.bankTotal)}</td>` +
        `<td class="num">${MT.fmt(t.stockTotal)}</td>` +
        `<td class="num" style="font-weight:600">${MT.fmt(t.netWorth)}</td>` +
        `<td class="num hide-sm">${MT.deltaHtml(t.netWorth, prevT ? prevT.netWorth : null)}</td>` +
        `<td class="row-actions"><button class="link-btn" data-edit="${id}">編輯</button>` +
        `<button class="link-btn danger" data-del="${id}">刪除</button></td>`;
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
        `<div><h4>🏦 銀行帳戶 <span class="num detail-total">${MT.fmt(t.bankTotal)}</span></h4><ul>${bankList}</ul></div>` +
        `<div><h4>📊 股票持股 <span class="num detail-total">${MT.fmt(t.stockTotal)}</span></h4><ul>${stockList}</ul></div>` +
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
      `<input type="number" class="li-amount" placeholder="金額" min="0" step="1" aria-label="金額" value="${item && item.amount != null ? MT.escapeHtml(item.amount) : ""}">` +
      `<button type="button" class="icon-btn" title="刪除此列">✕</button>`;
    row.querySelector(".icon-btn").addEventListener("click", () => { row.remove(); refreshSameBank(); formChanged(); });
    row.querySelectorAll("input").forEach((inp) => inp.addEventListener("input", () => { setRowError(row, ""); formChanged(); }));
    if (isBank) {
      const bankInput = row.querySelector(".li-bank");
      bankInput.addEventListener("change", () => {
        bankInput.value = MT.canonicalBank(bankInput.value);
        scheduleSameBank();
        scheduleDraft();
      });
      bankInput.addEventListener("blur", scheduleSameBank);
      row.querySelector(".li-name").addEventListener("focus", () => suggestAccounts(MT.canonicalBank(bankInput.value)));
    }
    container.appendChild(row);
    if (isBank) refreshSameBank();
  }

  // 與上一列同銀行的列加上 same-bank，手機上會隱藏其銀行欄；輸入中的那列不動，等失焦再算
  function refreshSameBank() {
    let prev = "";
    document.querySelectorAll("#bankRows .bank-row").forEach((row) => {
      const input = row.querySelector(".li-bank");
      const bank = MT.canonicalBank(input.value);
      row.classList.toggle("same-bank", bank !== "" && bank === prev && input !== document.activeElement);
      prev = bank;
    });
  }

  // 稍等再收合，避免失焦當下版面位移，讓手指正要點的按鈕跑掉
  let sameBankTimer = null;
  function scheduleSameBank() {
    clearTimeout(sameBankTimer);
    sameBankTimer = setTimeout(refreshSameBank, 150);
  }

  let rowErrorSeq = 0;
  function setRowError(row, msg) {
    const amount = row.querySelector(".li-amount");
    row.querySelector(".row-error")?.remove();
    if (!msg) {
      amount.removeAttribute("aria-invalid");
      amount.removeAttribute("aria-describedby");
      return;
    }
    const el = Object.assign(document.createElement("div"), { className: "row-error", id: `rowError${++rowErrorSeq}`, textContent: msg });
    row.appendChild(el);
    amount.setAttribute("aria-invalid", "true");
    amount.setAttribute("aria-describedby", el.id);
  }

  // 有名稱卻沒有有效金額的列會被當成 0 元，先擋下來；0 必須明確輸入
  function markInvalidRows() {
    const invalid = [...document.querySelectorAll("#bankRows .line-row, #stockRows .line-row")].filter((row) => {
      const amount = row.querySelector(".li-amount");
      const named = [...row.querySelectorAll(".li-bank, .li-name")].some((inp) => inp.value.trim() !== "");
      const bad = amount.validity.badInput || (named && amount.value.trim() === "");
      setRowError(row, !bad ? "" : amount.validity.badInput ? "金額不是有效的數字" : "請填寫金額，沒有餘額請輸入 0");
      return bad;
    });
    if (invalid.length) invalid[0].querySelector(".li-amount").focus();
    return invalid.length;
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
    document.getElementById("fillLast").hidden = !lastEntry();
  }

  // 表單日期（含）以前最近一筆有帳戶或持股的紀錄；補登更早的日期時改用最新一筆
  function lastEntry() {
    const date = document.getElementById("dateInput").value;
    const list = MT.sortedEntries().reverse()
      .filter((e) => e.id !== MT.editingId && [...(e.banks || []), ...(e.stocks || [])].some(MT.itemKey));
    return list.find((e) => !date || e.date <= date) || list[0];
  }

  // 已填的列保留不動，只補上表單裡還沒有的項目；回傳補上的數量
  function fillRows(container, items) {
    const keys = new Set(collectRows(container).map(MT.itemKey));
    const added = (items || []).filter((x) => MT.itemKey(x) && !keys.has(MT.itemKey(x)));
    if (!added.length) return 0;
    container.querySelectorAll(".line-row").forEach((row) => { if (isBlankRow(row)) row.remove(); });
    added.forEach((x) => addRow(container, x));
    return added.length;
  }

  function isBlankRow(row) {
    return [...row.querySelectorAll("input")].every((inp) => inp.value.trim() === "" && !inp.validity.badInput);
  }

  // 銀行與股票取自同一筆紀錄；各自往前找會把已賣光的持股帶回來
  function fillLast() {
    const last = lastEntry();
    if (!last) return;
    const bankCount = fillRows(document.getElementById("bankRows"), last.banks);
    const stockCount = fillRows(document.getElementById("stockRows"), last.stocks);
    if (!bankCount && !stockCount) { MT.showToast("ℹ️ 上次的帳戶與持股都已在表單中"); return; }
    refreshSameBank();
    formChanged();
    const parts = [bankCount && `${bankCount} 個帳戶`, stockCount && `${stockCount} 檔持股`].filter(Boolean);
    MT.showToast(`✅ 已帶入 ${last.date} 的 ${parts.join("、")}，請更新金額`);
  }

  // ---------- draft ----------
  let draftTimer = null;
  let formBaseline = "";

  // 金額保留輸入框的原始字串，未填的才不會變成 0
  function formSnapshot() {
    const rows = (id) => [...document.getElementById(id).querySelectorAll(".line-row")]
      .filter((row) => !isBlankRow(row))
      .map((row) => ({
        ...(id === "bankRows" ? { bank: row.querySelector(".li-bank").value.trim() } : {}),
        name: row.querySelector(".li-name").value.trim(),
        amount: row.querySelector(".li-amount").value,
      }));
    return {
      editingId: MT.editingId,
      date: document.getElementById("dateInput").value,
      banks: rows("bankRows"),
      stocks: rows("stockRows"),
      note: document.getElementById("noteInput").value.trim(),
    };
  }

  // 新增時只改日期不算有內容；編輯時則要比對日期
  function formSignature() {
    const s = formSnapshot();
    return JSON.stringify(MT.editingId ? s : { ...s, date: "" });
  }

  const isFormDirty = () => formSignature() !== formBaseline;

  function formChanged() {
    recalcForm();
    scheduleDraft();
  }

  function scheduleDraft() {
    clearTimeout(draftTimer);
    draftTimer = setTimeout(flushDraft, 400);
  }

  function flushDraft() {
    if (draftTimer === null) return;
    clearTimeout(draftTimer);
    draftTimer = null;
    if (isFormDirty()) MT.writeStore(MT.DRAFT_KEY, JSON.stringify(formSnapshot()));
    else clearDraft();
  }

  function clearDraft() {
    clearTimeout(draftTimer);
    draftTimer = null;
    MT.writeStore(MT.DRAFT_KEY, null);
    document.getElementById("draftNotice").hidden = true;
  }

  function readDraft() {
    try {
      const draft = JSON.parse(MT.readStore(MT.DRAFT_KEY));
      const isRows = (rows) => Array.isArray(rows) && rows.every((x) => x && typeof x === "object");
      return draft && isRows(draft.banks) && isRows(draft.stocks) ? draft : null;
    } catch (e) {
      return null;
    }
  }

  function restoreDraft() {
    const draft = readDraft();
    if (!draft) return;
    const entry = draft.editingId && MT.state.entries.find((x) => x.id === draft.editingId);
    if (entry) loadIntoForm(entry);
    document.getElementById("dateInput").value = String(draft.date ?? "");
    setRows(draft.banks, draft.stocks);
    document.getElementById("noteInput").value = String(draft.note ?? "");
    updateDateState();
    recalcForm();
    if (!isFormDirty()) { clearDraft(); return; }
    document.getElementById("draftNoticeMsg").textContent = entry
      ? `📝 已還原上次編輯 ${entry.date} 紀錄時尚未儲存的草稿`
      : draft.editingId
        ? "📝 已還原上次尚未儲存的草稿；原本編輯的紀錄已不存在，儲存後會新增一筆"
        : "📝 已還原上次尚未儲存的草稿";
    document.getElementById("draftNotice").hidden = false;
    // 原紀錄已不存在時草稿改為新增，同步更新存檔中的 id
    if (draft.editingId && !entry) scheduleDraft();
  }

  async function confirmDiscard() {
    return !isFormDirty() || MT.confirmModal("表單有尚未儲存的變更，確定要捨棄嗎？");
  }

  function discardForm() {
    clearDraft();
    resetForm();
  }

  function setRows(banks, stocks) {
    const bankC = document.getElementById("bankRows");
    const stockC = document.getElementById("stockRows");
    bankC.innerHTML = "";
    stockC.innerHTML = "";
    (banks && banks.length ? banks : [null]).forEach((b) => addRow(bankC, b));
    (stocks && stocks.length ? stocks : [null]).forEach((s) => addRow(stockC, s));
  }

  function resetForm() {
    MT.editingId = null;
    refreshNameSuggestions();
    document.getElementById("dateInput").value = MT.todayStr();
    setRows();
    document.getElementById("noteInput").value = "";
    document.getElementById("saveBtn").textContent = "儲存紀錄";
    document.getElementById("editingBadge").hidden = true;
    document.getElementById("cancelEditBtn").hidden = true;
    updateDateState();
    recalcForm();
    formBaseline = formSignature();
  }

  function loadIntoForm(entry) {
    MT.editingId = entry.id;
    document.getElementById("dateInput").value = entry.date;
    setRows(entry.banks, entry.stocks);
    document.getElementById("noteInput").value = entry.note || "";
    document.getElementById("saveBtn").textContent = "更新紀錄";
    document.getElementById("editingBadge").hidden = false;
    document.getElementById("cancelEditBtn").hidden = false;
    updateDateState();
    recalcForm();
    formBaseline = formSignature();
  }

  // 寫入失敗就還原，避免畫面與實際保存的資料不一致
  function commitState(next) {
    const prev = MT.state;
    MT.state = next;
    if (MT.saveState()) return true;
    MT.state = prev;
    return false;
  }

  function setGoal(goal) {
    const ok = commitState({ ...MT.state, goal });
    document.getElementById("goalInput").value = MT.state.goal || "";
    MT.renderSummary();
    return ok;
  }

  async function saveEntry() {
    const date = document.getElementById("dateInput").value;
    if (!date) { MT.showToast("⚠️ 請選擇紀錄日期"); return; }
    const invalid = markInvalidRows();
    if (invalid) { MT.showToast(`⚠️ 有 ${invalid} 列的金額需要修正`); return; }
    const banks = collectRows(document.getElementById("bankRows"));
    const stocks = collectRows(document.getElementById("stockRows"));
    if (banks.length === 0 && stocks.length === 0) { MT.showToast("⚠️ 請至少填入一筆金額"); return; }
    const note = document.getElementById("noteInput").value.trim();

    const same = sameDateEntry(date);
    const prev = MT.sortedEntries().reverse().find((e) => e.id !== MT.editingId && e.date < date);
    if (!stocks.length && !(same?.stocks || []).length && (prev?.stocks || []).length) {
      const ok = await MT.confirmModal(`上一期（${prev.date}）有 ${prev.stocks.length} 檔股票持股，這次沒有填寫任何股票，股票總值會是 0。確定要儲存嗎？`);
      if (!ok) return;
    }

    const editing = MT.state.entries.find((x) => x.id === MT.editingId);
    const entry = { ...(editing || { id: MT.uid() }), date, banks, stocks, note };
    // 放到最後面，合併時以本次輸入的金額為準
    const entries = MT.mergeEntriesByDate([...MT.state.entries.filter((x) => x !== editing), entry]);
    if (!commitState({ ...MT.state, entries })) return;
    discardForm();
    MT.renderAll();
    MT.showToast(same ? `✅ 已合併到 ${date} 的紀錄` : editing ? "✅ 已更新紀錄" : "✅ 已新增紀錄");
  }

  // ---------- export / import ----------
  function exportJson() {
    MT.download(`資產紀錄_${MT.todayStr()}.json`, JSON.stringify(MT.state, null, 2), "application/json");
    MT.writeStore(MT.EXPORT_TIME_KEY, String(Date.now()));
    MT.renderBackupStatus();
    MT.showToast("⬇ 已匯出 JSON 備份");
  }

  // 距離上次匯出 JSON 的日曆天數；從未備份回傳 null
  function daysSinceBackup() {
    const time = Number(MT.readStore(MT.EXPORT_TIME_KEY));
    if (!time) return null;
    const days = (new Date().setHours(0, 0, 0, 0) - new Date(time).setHours(0, 0, 0, 0)) / 86400000;
    return Number.isFinite(days) ? Math.max(0, Math.round(days)) : null;
  }

  MT.renderBackupStatus = function renderBackupStatus() {
    const el = document.getElementById("backupStatus");
    const days = daysSinceBackup();
    const overdue = MT.state.entries.length > 0 && (days === null || days > 30);
    const text = days === null ? "尚未備份" : `上次備份：${days === 0 ? "今天" : `${days} 天前`}`;
    el.textContent = overdue ? `⚠️ ${text}，建議匯出 JSON` : text;
    el.classList.toggle("overdue", overdue);
  };

  // ---------- 資料讀取異常 ----------
  function renderStorageAlert() {
    const c = MT.corruptData;
    document.getElementById("storageAlert").hidden = !c;
    if (!c) return;
    document.getElementById("storageAlertMsg").textContent = "⚠️ 先前的資料無法讀取，目前以空白資料顯示。" + (c.saved
      ? "原始資料已另外保留在瀏覽器中，建議下載一份留存；若有 JSON 備份，可用「匯入 JSON」還原。"
      : c.downloaded
        ? "你已下載原始資料，現在可以正常儲存；新的儲存會取代瀏覽器中的舊資料。"
        : "原始資料無法另外保留，為避免覆寫，已暫停儲存；請先下載原始資料。");
  }

  function downloadRaw() {
    MT.download(`資產紀錄_原始資料_${MT.todayStr()}.json`, MT.corruptData.raw, "application/json");
    MT.corruptData.downloaded = true;
    renderStorageAlert();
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
      let count, next;
      try {
        const data = JSON.parse(reader.result);
        next = MT.normalizeState(data);
        count = data.entries.length;
      } catch (e) {
        MT.showToast("❌ 匯入失敗：檔案格式不正確");
        return;
      }
      const ok = await MT.confirmModal(`確定匯入嗎？將以檔案中的 ${count} 筆紀錄「覆蓋」目前所有資料。` +
        (isFormDirty() ? "表單中尚未儲存的變更也會捨棄。" : ""));
      if (!ok || !commitState(next)) return;
      document.getElementById("goalInput").value = MT.state.goal || "";
      discardForm();
      MT.renderAll();
      MT.showToast("✅ 已匯入並還原資料");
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
    document.getElementById("fillLast").addEventListener("click", fillLast);
    document.getElementById("addStock").addEventListener("click", () => addRow(document.getElementById("stockRows")));
    document.getElementById("dateInput").addEventListener("input", () => { updateDateState(); scheduleDraft(); });
    document.getElementById("noteInput").addEventListener("input", scheduleDraft);
    document.getElementById("saveBtn").addEventListener("click", saveEntry);
    document.getElementById("cancelEditBtn").addEventListener("click", async () => { if (await confirmDiscard()) discardForm(); });
    document.getElementById("discardDraft").addEventListener("click", () => { discardForm(); MT.showToast("🗑️ 已捨棄草稿"); });
    window.addEventListener("pagehide", flushDraft);
    document.getElementById("downloadRaw").addEventListener("click", downloadRaw);

    document.getElementById("goalInput").addEventListener("change", (e) => setGoal(Number(e.target.value) || 0));

    document.getElementById("historyBody").addEventListener("click", async (e) => {
      const toggle = e.target.closest(".row-toggle");
      if (toggle) {
        const id = toggle.dataset.id;
        const detail = document.querySelector(`[data-detail="${CSS.escape(id)}"]`);
        if (detail) { detail.hidden = !detail.hidden; toggle.classList.toggle("open", !detail.hidden); }
        return;
      }
      const editBtn = e.target.closest("[data-edit]");
      if (editBtn) {
        const entry = MT.state.entries.find((x) => x.id === editBtn.dataset.edit);
        if (!entry || !(await confirmDiscard())) return;
        clearDraft();
        loadIntoForm(entry);
        document.querySelector(".form-card").scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }
      const delBtn = e.target.closest("[data-del]");
      if (delBtn) {
        const entry = MT.state.entries.find((x) => x.id === delBtn.dataset.del);
        if (!entry) return;
        const ok = await MT.confirmModal(`確定刪除 ${entry.date} 的紀錄嗎？此動作無法復原。`);
        if (!ok) return;
        if (!commitState({ ...MT.state, entries: MT.state.entries.filter((x) => x !== entry) })) return;
        if (MT.editingId === entry.id) discardForm();
        else { refreshNameSuggestions(); updateDateState(); }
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
    // 分級頁的「設為目標」固定顯示成功，改由這裡先處理，寫入失敗時才不會誤報
    document.getElementById("page-tiers").addEventListener("click", (e) => {
      const goalBtn = e.target.closest("[data-set-goal]");
      if (!goalBtn) return;
      e.stopPropagation();
      if (setGoal(Number(goalBtn.dataset.setGoal) || 0)) MT.showToast(`🎯 已將目標淨資產設為 ${MT.fmt(MT.state.goal)}`);
    }, true);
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
    renderStorageAlert();
    restoreDraft();
    MT.setPage(location.hash === "#tiers" ? "tiers" : "overview", false);
  }
  init();
})();
