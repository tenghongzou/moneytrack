"use strict";
(function () {
  const MT = (window.MoneyTrack = window.MoneyTrack || {});

  let tierMode = "personal";
  let simNetWorth = null;

  const TIER_MODELS = {
    personal: {
      title: "💎 個人資產階層分級總表（A0 ～ A10，台幣淨資產）",
      tiers: [
        { code: "A0", name: "負債調整期", min: -Infinity, max: 0, range: "低於 NT$0", color: "#dc2626", desc: "負債大於金融資產，優先止血、盤點收支並建立記帳紀律。" },
        { code: "A1", name: "剛起步／新手村", min: 0, max: 100000, range: "0 ～ 10 萬", color: "#64748b", desc: "資產累積起點，首要目標是先存下第一筆緊急預備金。" },
        { code: "A2", name: "預備金達標", min: 100000, max: 500000, range: "10 萬 ～ 50 萬", color: "#0284c7", desc: "具備基本緊急備用金，生活開始有安全緩衝與儲蓄節奏。" },
        { code: "A3", name: "第一桶金衝刺", min: 500000, max: 1000000, range: "50 萬 ～ 100 萬", color: "#0ea5e9", desc: "逼近人生第一桶金，適合建立紀律投資與股債配置習慣。" },
        { code: "A4", name: "百萬小資族", min: 1000000, max: 3000000, range: "100 萬 ～ 300 萬", color: "#14b8a6", desc: "跨過百萬門檻，長期投入的複利效果開始具體浮現。" },
        { code: "A5", name: "穩健累積族", min: 3000000, max: 5000000, range: "300 萬 ～ 500 萬", color: "#16a34a", desc: "具備抗風險底氣，能兼顧生活品質與中長期投資佈局。" },
        { code: "A6", name: "中產進階族", min: 5000000, max: 10000000, range: "500 萬 ～ 1,000 萬", color: "#4f46e5", desc: "穩健中產核心，資產規模開始對生活選擇產生明顯助力。" },
        { code: "A7", name: "千萬資產族", min: 10000000, max: 30000000, range: "1,000 萬 ～ 3,000 萬", color: "#7c3aed", desc: "千萬俱樂部，擁有高度職涯與生活選擇權，財務安全感充裕。" },
        { code: "A8", name: "高淨值富裕層", min: 30000000, max: 100000000, range: "3,000 萬 ～ 1 億", color: "#d97706", desc: "對應台灣前 10% 高資產門檻，4% 法則可支應基本生活開銷。" },
        { code: "A9", name: "億級富豪", min: 100000000, max: 300000000, range: "1 億 ～ 3 億", color: "#db2777", desc: "頂級私人銀行等級（全台前 1%），資本複利主導財富成長。" },
        { code: "A10", name: "超級富豪", min: 300000000, max: null, range: "3 億以上", color: "#be123c", desc: "超高淨值資本家等級，以資產配置與世代傳承為核心。" },
      ],
    },
    dgbas: {
      title: "🏛️ 台灣家庭財富十分位對照表（行政院主計總處參考）",
      tiers: [
        { code: "D1", name: "第 1 十分位（後 10%）", min: -Infinity, max: 1430000, range: "未滿 143 萬", color: "#64748b", desc: "多為剛起步、年輕單身或負債較高之家庭。" },
        { code: "D2", name: "第 2 十分位（10%～20%）", min: 1430000, max: 3190000, range: "143 萬 ～ 319 萬", color: "#0284c7", desc: "逐步累積存款、金融投資或基本代步資產。" },
        { code: "D3", name: "第 3 十分位（20%～30%）", min: 3190000, max: 4900000, range: "319 萬 ～ 490 萬", color: "#0ea5e9", desc: "接近部分地區首購頭期款與初期家庭資產水準。" },
        { code: "D4", name: "第 4 十分位（30%～40%）", min: 4900000, max: 6770000, range: "490 萬 ～ 677 萬", color: "#14b8a6", desc: "介於一般小資家庭與有房一族之間的穩健區間。" },
        { code: "D5", name: "第 5 十分位（40%～50%）", min: 6770000, max: 8940000, range: "677 萬 ～ 894 萬", color: "#10b981", desc: "逼近全台家庭淨資產中位數（894 萬元）。" },
        { code: "D6", name: "第 6 十分位（50%～60%）", min: 8940000, max: 11710000, range: "894 萬 ～ 1,171 萬", color: "#16a34a", desc: "超越全台半數家庭！跨入前 50% 分水嶺。" },
        { code: "D7", name: "第 7 十分位（60%～70%）", min: 11710000, max: 15470000, range: "1,171 萬 ～ 1,547 萬", color: "#4f46e5", desc: "超越六成家庭，逼近全台家庭平均數（1,638 萬）。" },
        { code: "D8", name: "第 8 十分位（70%～80%）", min: 15470000, max: 21340000, range: "1,547 萬 ～ 2,134 萬", color: "#7c3aed", desc: "全台前 30% 家庭，兼具資產厚度與投資餘裕。" },
        { code: "D9", name: "第 9 十分位（80%～90%）", min: 21340000, max: 33910000, range: "2,134 萬 ～ 3,391 萬", color: "#d97706", desc: "全台前 20% 富裕中產，抗風險與財務自由度高。" },
        { code: "D10", name: "第 10 十分位（前 10%）", min: 33910000, max: null, range: "3,391 萬以上", color: "#db2777", desc: "全台前 10% 高資產家庭門檻，資本複利顯著。" },
      ],
    },
  };
  MT.TIER_MODELS = TIER_MODELS;

  const TIERS_PAGE_TEMPLATE = `
    <div class="tier-toolbar">
      <div class="section-title" style="margin:0;">🏆 資產階層分級表</div>
      <div class="mode-switch" id="tierModeSwitch" role="tablist" aria-label="分級標準切換">
        <button type="button" class="mode-btn active" data-mode="personal" role="tab" aria-selected="true">💎 個人資產階層（A0–A10）</button>
        <button type="button" class="mode-btn" data-mode="dgbas" role="tab" aria-selected="false">🏛️ 台灣家庭十分位（主計總處）</button>
      </div>
    </div>

    <section>
      <div class="card tier-hero" id="tierHero">
        <div class="tier-hero-top">
          <div class="section-title" style="margin:0;">📍 目前所在階層</div>
          <span class="source-tag" id="tierSourceTag">尚無紀錄</span>
        </div>
        <div class="tier-hero-grid">
          <div>
            <div class="tier-identity">
              <div class="tier-emblem" id="tierEmblem" style="background:var(--primary)">—</div>
              <div>
                <h2 class="tier-name" id="tierCurrentName">尚未導入資產紀錄</h2>
                <div class="tier-range-sub" id="tierCurrentRange">新增紀錄或匯入 JSON 後，將自動對應你目前的階層</div>
                <div class="tier-desc-hero" id="tierCurrentDesc"></div>
              </div>
            </div>
            <div class="tier-net-display">
              <span class="big-num num" id="tierCurrentNet">—</span>
            </div>
            <div class="tier-breakdown" id="tierBreakdown"></div>
          </div>

          <div class="tier-progress-panel">
            <div class="tier-next-head">
              <span class="tier-next-label" id="tierNextLabel">下一階段進度</span>
              <span class="tier-next-pct num" id="tierNextPct">—</span>
            </div>
            <div class="progress"><i id="tierNextBar" style="width:0%"></i></div>
            <div class="tier-gap-text" id="tierGapText">新增第一筆淨資產紀錄後，這裡會顯示距離下一層還差多少。</div>
            <div class="tier-passive-hint" id="tierPassiveHint" hidden></div>
            <div class="tier-hero-actions" id="tierHeroActions"></div>
          </div>
        </div>

        <div class="tier-sim-bar">
          <label for="tierSimInput">🔍 試算其他金額</label>
          <input type="number" id="tierSimInput" step="10000" placeholder="輸入淨資產（元）即時模擬，不影響紀錄">
          <button type="button" class="btn btn-ghost btn-sm" id="tierSimReset" hidden>回到目前實際淨資產</button>
        </div>
      </div>
    </section>

    <section id="tierJourneySection" hidden>
      <div class="card tier-journey">
        <div class="section-title">🚀 階層成長軌跡</div>
        <div class="journey-summary" id="tierJourneySummary"></div>
        <div class="journey-steps" id="tierJourneySteps"></div>
      </div>
    </section>

    <section>
      <div class="section-title" id="tierTableTitle">💎 個人資產階層分級總表（台幣淨資產）</div>
      <div class="card tier-table-card">
        <table class="tier-table">
          <thead>
            <tr>
              <th>階層</th>
              <th>淨資產門檻</th>
              <th class="hide-tier-sm">階層特徵與財務定位</th>
              <th class="col-status">目前狀態</th>
            </tr>
          </thead>
          <tbody id="tierTableBody"></tbody>
        </table>
      </div>
    </section>

    <section>
      <div class="card tier-note">
        <strong style="color:var(--text)">ℹ️ 分級基準與資料說明</strong>
        <ul>
          <li>本頁自動導入 MoneyTrack 最新一筆紀錄的「淨資產（銀行存款＋股票總值）」進行即時定位，屬於純金融流動資產口徑（未納入不動產與負債）。</li>
          <li><b>個人資產階層（A0–A10）</b>：整理台灣現代常見的個人可投資／流動資產級距，採無斷層連續區間（下限含、上限不含），方便設定階段性理財目標。</li>
          <li><b>台灣家庭財富十分位</b>：參考行政院主計總處「家庭財富分配統計」（全台家庭淨資產中位數約 894 萬、平均數約 1,638 萬，計算口徑含自住房產扣除房貸）。若單以個人金融資產即進入高分位，實際財務實力通常更為充裕。</li>
        </ul>
      </div>
    </section>
  `;

  MT.mountTiersPage = function mountTiersPage() {
    const container = document.getElementById("page-tiers");
    if (container && !container.dataset.mounted) {
      container.innerHTML = TIERS_PAGE_TEMPLATE;
      container.dataset.mounted = "1";
    }
  };

  MT.getTierInfo = function getTierInfo(netWorth, mode = tierMode) {
    const model = TIER_MODELS[mode] || TIER_MODELS.personal;
    const tiers = model.tiers;
    let index = tiers.findIndex((t) => netWorth >= t.min && (t.max === null || netWorth < t.max));
    if (index === -1) index = netWorth < 0 ? 0 : tiers.length - 1;
    const current = tiers[index];
    const next = index < tiers.length - 1 ? tiers[index + 1] : null;
    let progress = 100;
    let gap = 0;
    if (next) {
      gap = Math.max(0, next.min - netWorth);
      if (Number.isFinite(current.min) && current.max !== null && current.max > current.min) {
        progress = Math.max(0, Math.min(100, ((netWorth - current.min) / (current.max - current.min)) * 100));
      } else {
        progress = 0;
      }
    }
    return { model, tiers, index, current, next, progress, gap };
  };

  MT.renderTiers = function renderTiers() {
    const container = document.getElementById("page-tiers");
    if (!container || !container.dataset.mounted) return;

    const list = MT.sortedEntries();
    const latest = list[list.length - 1] || null;
    const latestTotals = latest ? MT.computeTotals(latest) : null;
    const isSim = simNetWorth !== null && Number.isFinite(simNetWorth);
    const hasValue = isSim || !!latestTotals;
    const activeNet = isSim ? simNetWorth : (latestTotals ? latestTotals.netWorth : null);
    const model = TIER_MODELS[tierMode] || TIER_MODELS.personal;

    document.querySelectorAll("#tierModeSwitch .mode-btn").forEach((btn) => {
      const active = btn.dataset.mode === tierMode;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-selected", active ? "true" : "false");
    });
    document.getElementById("tierTableTitle").textContent = model.title;
    document.getElementById("tierSimReset").hidden = !isSim;

    const sourceTag = document.getElementById("tierSourceTag");
    const emblem = document.getElementById("tierEmblem");
    const nameEl = document.getElementById("tierCurrentName");
    const rangeEl = document.getElementById("tierCurrentRange");
    const descEl = document.getElementById("tierCurrentDesc");
    const netEl = document.getElementById("tierCurrentNet");
    const breakdownEl = document.getElementById("tierBreakdown");
    const nextLabelEl = document.getElementById("tierNextLabel");
    const nextPctEl = document.getElementById("tierNextPct");
    const nextBarEl = document.getElementById("tierNextBar");
    const gapTextEl = document.getElementById("tierGapText");
    const passiveHintEl = document.getElementById("tierPassiveHint");
    const actionsEl = document.getElementById("tierHeroActions");

    let activeInfo = null;
    if (hasValue) {
      activeInfo = MT.getTierInfo(activeNet, tierMode);
      const { current, next, progress, gap } = activeInfo;

      sourceTag.classList.toggle("sim", isSim);
      sourceTag.textContent = isSim
        ? "🔍 試算模式（未修改實際紀錄）"
        : `✅ 已導入最新紀錄 · ${latest.date}`;

      emblem.textContent = current.code;
      emblem.style.background = current.color;
      nameEl.textContent = current.name;
      rangeEl.textContent = `門檻區間：${current.range}`;
      descEl.textContent = current.desc;
      netEl.textContent = MT.fmt(activeNet);

      if (!isSim && latestTotals) {
        const bankPct = activeNet > 0 ? ((latestTotals.bankTotal / activeNet) * 100).toFixed(0) : 0;
        const stockPct = activeNet > 0 ? ((latestTotals.stockTotal / activeNet) * 100).toFixed(0) : 0;
        breakdownEl.innerHTML =
          `<span class="mini-chip">🏦 銀行存款 <b class="num">${MT.fmt(latestTotals.bankTotal)}</b>${activeNet > 0 ? ` (${bankPct}%)` : ""}</span>` +
          `<span class="mini-chip">📊 股票總值 <b class="num">${MT.fmt(latestTotals.stockTotal)}</b>${activeNet > 0 ? ` (${stockPct}%)` : ""}</span>`;
      } else {
        breakdownEl.innerHTML = `<span class="mini-chip">以試算淨資產定位</span>`;
      }

      if (next) {
        nextLabelEl.textContent = `下一階層：${next.code} ${next.name}（${MT.shortMoney(next.min)}）`;
        nextPctEl.textContent = progress.toFixed(1) + "%";
        nextBarEl.style.width = progress.toFixed(1) + "%";
        gapTextEl.innerHTML = `距離升級至 <b>${MT.escapeHtml(next.code)} ${MT.escapeHtml(next.name)}</b> 還差 <b class="num">${MT.fmt(gap)}</b>`;
      } else {
        nextLabelEl.textContent = "已達本分級表最高階層 🎉";
        nextPctEl.textContent = "100%";
        nextBarEl.style.width = "100%";
        gapTextEl.innerHTML = `你已站在 <b>${MT.escapeHtml(current.code)} ${MT.escapeHtml(current.name)}</b> 頂端！`;
      }

      if (activeNet > 0) {
        const annual4 = activeNet * 0.04;
        const monthly4 = annual4 / 12;
        passiveHintEl.hidden = false;
        passiveHintEl.innerHTML = `💡 依 4% 法則推估年被動提領約 <b class="num">${MT.fmt(annual4)}</b>（月均約 <b class="num">${MT.fmt(monthly4)}</b>）`;
      } else {
        passiveHintEl.hidden = true;
      }

      const btns = [];
      if (next && next.min > 0) {
        btns.push(`<button type="button" class="btn btn-primary btn-sm" data-set-goal="${next.min}">🎯 將 ${MT.escapeHtml(next.code)}（${MT.shortMoney(next.min)}）設為目標</button>`);
      }
      if (!latest) {
        btns.push(`<button type="button" class="btn btn-ghost btn-sm" data-goto-form="1">✍️ 前往新增紀錄</button>`);
      }
      actionsEl.innerHTML = btns.join("");
    } else {
      sourceTag.classList.remove("sim");
      sourceTag.textContent = "尚無紀錄";
      emblem.textContent = "—";
      emblem.style.background = "var(--text-muted)";
      nameEl.textContent = "尚未導入資產紀錄";
      rangeEl.textContent = "新增紀錄或匯入 JSON 後，系統會自動判讀你目前屬於哪一層";
      descEl.textContent = "也可以先使用下方「試算其他金額」體驗階層定位。";
      netEl.textContent = "—";
      breakdownEl.innerHTML = "";
      nextLabelEl.textContent = "下一階段進度";
      nextPctEl.textContent = "—";
      nextBarEl.style.width = "0%";
      gapTextEl.textContent = "尚未匯入任何淨資產資料。";
      passiveHintEl.hidden = true;
      actionsEl.innerHTML =
        `<button type="button" class="btn btn-primary btn-sm" data-goto-form="1">✍️ 新增第一筆紀錄</button>` +
        `<button type="button" class="btn btn-ghost btn-sm" data-trigger-import="1">⬆ 匯入 JSON</button>`;
    }

    const journeySec = document.getElementById("tierJourneySection");
    if (!isSim && list.length >= 2) {
      journeySec.hidden = false;
      const mapped = list.map((e) => {
        const net = MT.computeTotals(e).netWorth;
        return { date: e.date, net, info: MT.getTierInfo(net, tierMode) };
      });
      const first = mapped[0];
      const last = mapped[mapped.length - 1];
      const deltaIdx = last.info.index - first.info.index;
      const deltaText = deltaIdx > 0
        ? `共晉升 <b class="up">+${deltaIdx} 層</b>`
        : (deltaIdx < 0 ? `較起點變動 <b class="down">${deltaIdx} 層</b>` : `穩定維持於 <b>${MT.escapeHtml(last.info.current.code)}</b>`);
      document.getElementById("tierJourneySummary").innerHTML =
        `從 <b>${first.date}</b>（${MT.escapeHtml(first.info.current.code)} ${MT.escapeHtml(first.info.current.name)}）至今 <b>${last.date}</b>（${MT.escapeHtml(last.info.current.code)} ${MT.escapeHtml(last.info.current.name)}），${deltaText}。`;

      const nodes = [first];
      for (let i = 1; i < mapped.length; i++) {
        if (mapped[i].info.index !== mapped[i - 1].info.index) nodes.push(mapped[i]);
      }
      if (nodes[nodes.length - 1] !== last) nodes.push(last);

      document.getElementById("tierJourneySteps").innerHTML = nodes.map((n, idx) => {
        const isLast = idx === nodes.length - 1;
        const badge = `<span class="tier-code-badge" style="background:${n.info.current.color};margin-right:0">${MT.escapeHtml(n.info.current.code)}</span>`;
        const arrow = idx > 0 ? `<span class="journey-arrow">→</span>` : "";
        return `${arrow}<span class="journey-node${isLast ? " latest" : ""}">${badge}<span><b>${MT.escapeHtml(n.info.current.name)}</b> · ${n.date}</span></span>`;
      }).join("");
    } else {
      journeySec.hidden = true;
    }

    const tbody = document.getElementById("tierTableBody");
    tbody.innerHTML = model.tiers.map((t, idx) => {
      let rowCls = "tier-row";
      let statusHtml = `<span class="status-badge future">待導入</span>`;
      if (activeInfo) {
        if (idx === activeInfo.index) {
          rowCls += " is-current";
          const pctSub = activeInfo.next
            ? `<span class="tier-sub-pct num">本層進度 ${activeInfo.progress.toFixed(1)}%</span>`
            : `<span class="tier-sub-pct">已達最高層</span>`;
          statusHtml = `<span class="status-badge current">📍 目前所在</span>${pctSub}`;
        } else if (idx < activeInfo.index) {
          rowCls += " is-passed";
          statusHtml = `<span class="status-badge passed">✓ 已達成</span>`;
        } else {
          const diff = Math.max(0, t.min - activeNet);
          statusHtml = `<span class="status-badge future num">還差 ${MT.fmt(diff)}</span>`;
        }
      }
      return (
        `<tr class="${rowCls}">` +
        `<td><span class="tier-cell-title"><span class="tier-code-badge" style="background:${t.color}">${MT.escapeHtml(t.code)}</span>${MT.escapeHtml(t.name)}</span></td>` +
        `<td class="tier-cell-range num">${MT.escapeHtml(t.range)}</td>` +
        `<td class="tier-cell-desc hide-tier-sm">${MT.escapeHtml(t.desc)}</td>` +
        `<td class="col-status">${statusHtml}</td>` +
        `</tr>`
      );
    }).join("");
  };

  MT.bindTiersEvents = function bindTiersEvents() {
    document.getElementById("tierModeSwitch").addEventListener("click", (e) => {
      const btn = e.target.closest(".mode-btn");
      if (!btn || !TIER_MODELS[btn.dataset.mode]) return;
      tierMode = btn.dataset.mode;
      MT.renderTiers();
    });

    const simInput = document.getElementById("tierSimInput");
    simInput.addEventListener("input", () => {
      const raw = simInput.value.trim();
      simNetWorth = raw === "" ? null : Number(raw);
      MT.renderTiers();
    });
    document.getElementById("tierSimReset").addEventListener("click", () => {
      simInput.value = "";
      simNetWorth = null;
      MT.renderTiers();
    });

    document.getElementById("tierHeroActions").addEventListener("click", (e) => {
      const goalBtn = e.target.closest("[data-set-goal]");
      if (goalBtn) {
        const target = Number(goalBtn.dataset.setGoal) || 0;
        MT.state.goal = target;
        MT.saveState();
        document.getElementById("goalInput").value = target || "";
        MT.renderSummary();
        MT.showToast(`🎯 已將目標淨資產設為 ${MT.fmt(target)}`);
        return;
      }
      if (e.target.closest("[data-goto-form]")) {
        MT.setPage("overview");
        document.querySelector(".form-card").scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }
      if (e.target.closest("[data-trigger-import]")) {
        document.getElementById("importFile").click();
      }
    });
  };
})();
