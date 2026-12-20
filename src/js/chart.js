"use strict";
(function () {
  const MT = (window.MoneyTrack = window.MoneyTrack || {});

  const SERIES = [
    { key: "net", label: "淨資產", color: "var(--net)", field: "netWorth" },
    { key: "bank", label: "銀行存款", color: "var(--bank)", field: "bankTotal" },
    { key: "stock", label: "股票總值", color: "var(--stock)", field: "stockTotal" },
  ];
  MT.SERIES = SERIES;

  const NARROW_W = 560;    // 容器窄於此寬度時改用手機版字級與邊距
  let drawnWidth = 0;      // 上次繪製時的容器寬度，供 ResizeObserver 比對
  let hideTip = () => {};  // 收起目前這張圖的準線與 tooltip

  MT.renderChart = function renderChart() {
    const holder = document.getElementById("chartHolder");
    const list = MT.sortedEntries();
    holder.querySelectorAll("svg, .tooltip").forEach((n) => n.remove());
    hideTip = () => {};
    drawnWidth = holder.clientWidth;
    const emptyEl = document.getElementById("chartEmpty");
    if (list.length < 2) {
      emptyEl.style.display = "";
      return;
    }
    emptyEl.style.display = "none";
    if (!drawnWidth) return; // 頁面隱藏中，等切回來有寬度時再畫

    const data = list.map((e) => Object.assign({ date: e.date }, MT.computeTotals(e)));
    // 依容器實際寬度 1:1 繪製，文字大小不受縮放影響
    const W = drawnWidth, narrow = W < NARROW_W;
    const H = Math.max(240, Math.round(W * 340 / 860));
    const fontSize = narrow ? 11 : 13;
    const pad = narrow ? { top: 14, right: 10, bottom: 32, left: 52 } : { top: 18, right: 20, bottom: 50, left: 84 };
    const plotW = W - pad.left - pad.right;
    const plotH = H - pad.top - pad.bottom;

    const times = data.map((d) => new Date(d.date + "T00:00:00").getTime());
    const tMin = Math.min(...times), tMax = Math.max(...times);
    const visible = SERIES.filter((s) => !MT.hiddenSeries.has(s.key));
    let maxVal = 0;
    data.forEach((d) => visible.forEach((s) => { if (d[s.field] > maxVal) maxVal = d[s.field]; }));
    if (maxVal <= 0) maxVal = 1;
    const pow = Math.pow(10, Math.floor(Math.log10(maxVal)));
    const niceMax = Math.ceil(maxVal / pow) * pow;

    const xOf = (t) => (tMax === tMin ? pad.left + plotW / 2 : pad.left + ((t - tMin) / (tMax - tMin)) * plotW);
    const yOf = (v) => pad.top + (1 - v / niceMax) * plotH;

    const svgNS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("class", "chart");
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.setAttribute("preserveAspectRatio", "xMidYMid meet");
    const mk = (tag, attrs) => {
      const el = document.createElementNS(svgNS, tag);
      for (const k in attrs) el.setAttribute(k, attrs[k]);
      return el;
    };

    const steps = 4;
    for (let i = 0; i <= steps; i++) {
      const v = (niceMax / steps) * i;
      const y = yOf(v);
      svg.appendChild(mk("line", { x1: pad.left, y1: y, x2: pad.left + plotW, y2: y, stroke: "var(--border)", "stroke-width": 1 }));
      const lbl = mk("text", { x: pad.left - 8, y: y + 4, "text-anchor": "end", "font-size": fontSize, fill: "var(--text-muted)" });
      lbl.textContent = MT.shortMoney(v);
      svg.appendChild(lbl);
    }

    // 日期標籤：頭尾固定，中間等間隔取樣，會重疊的就略過；選放得下最多標籤的間隔
    const labelW = fontSize * 4.8, labelGap = 10;
    const maxLabels = Math.max(2, Math.min(6, Math.floor(plotW / (labelW + labelGap))));
    const lastIdx = data.length - 1;
    const pickLabels = (step) => {
      const lastLeft = xOf(times[lastIdx]) - labelW;
      const picked = [];
      let prevRight = -Infinity;
      for (let i = 0; i < lastIdx; i += step) {
        const left = i === 0 ? xOf(times[i]) : xOf(times[i]) - labelW / 2;
        if (left < prevRight + labelGap || left + labelW > lastLeft - labelGap) continue;
        prevRight = left + labelW;
        picked.push(i);
      }
      return [...picked, lastIdx];
    };
    let labelIdx = [];
    for (let step = Math.max(1, Math.ceil(data.length / maxLabels)); step <= lastIdx; step++) {
      const picked = pickLabels(step);
      if (picked.length > labelIdx.length) labelIdx = picked;
    }
    labelIdx.forEach((i) => {
      const anchor = i === lastIdx ? "end" : (i === 0 ? "start" : "middle");
      const lbl = mk("text", { x: xOf(times[i]), y: H - pad.bottom + 20, "text-anchor": anchor, "font-size": fontSize, fill: "var(--text-muted)" });
      lbl.textContent = data[i].date.slice(2);
      svg.appendChild(lbl);
    });

    visible.forEach((s) => {
      const pts = data.map((d, i) => `${xOf(times[i])},${yOf(d[s.field])}`).join(" ");
      svg.appendChild(mk("polyline", { points: pts, fill: "none", stroke: s.color, "stroke-width": 2.5, "stroke-linejoin": "round", "stroke-linecap": "round" }));
    });

    const dotR = narrow ? 3 : 4;
    const xs = times.map(xOf);
    visible.forEach((s) => {
      data.forEach((d, i) => {
        svg.appendChild(mk("circle", { cx: xs[i], cy: yOf(d[s.field]), r: dotR, fill: "var(--surface)", stroke: s.color, "stroke-width": 2 }));
      });
    });

    if (visible.length) bindTooltip();
    holder.appendChild(svg);

    // 準線、放大的資料點與 tooltip；感應層蓋住整個繪圖區，滑鼠與觸控共用
    function bindTooltip() {
      const tip = document.createElement("div");
      tip.className = "tooltip";
      holder.appendChild(tip);

      const focus = mk("g", { visibility: "hidden" });
      const guide = mk("line", { y1: pad.top, y2: pad.top + plotH, stroke: "var(--text-muted)", "stroke-width": 1, "stroke-dasharray": "4 3" });
      focus.appendChild(guide);
      const marks = visible.map((s) => {
        const c = mk("circle", { r: dotR + 2, fill: "var(--surface)", stroke: s.color, "stroke-width": 2 });
        focus.appendChild(c);
        return c;
      });
      svg.appendChild(focus);

      // 左右各多留一點，頭尾兩筆也好點
      const hit = mk("rect", { class: "chart-hit", x: pad.left - 10, y: 0, width: plotW + 20, height: H - pad.bottom + 10, fill: "transparent" });
      svg.appendChild(hit);

      const show = (e) => {
        const box = svg.getBoundingClientRect();
        const px = (e.clientX - box.left) * (W / box.width);
        let idx = 0;
        xs.forEach((x, i) => { if (Math.abs(x - px) < Math.abs(xs[idx] - px)) idx = i; });
        const d = data[idx], x = xs[idx];

        guide.setAttribute("x1", x);
        guide.setAttribute("x2", x);
        const ys = visible.map((s) => yOf(d[s.field]));
        marks.forEach((c, i) => { c.setAttribute("cx", x); c.setAttribute("cy", ys[i]); });
        focus.setAttribute("visibility", "visible");

        tip.innerHTML = `<div class="tt-date">${d.date}</div>` +
          visible.map((s) => `<div class="tt-row"><span style="color:${s.color}">${s.label}</span><span class="num">${MT.fmt(d[s.field])}</span></div>`).join("");
        // 優先放準線右側，放不下改左側；上下同時夾在圖表與可視範圍內
        const tw = tip.offsetWidth, th = tip.offsetHeight;
        let left = x + 12;
        if (left + tw > W) left = x - 12 - tw;
        const minTop = Math.max(0, 4 - box.top);
        const maxTop = Math.min(H, window.innerHeight - box.top - 4) - th;
        tip.style.left = Math.max(0, Math.min(W - tw, left)) + "px";
        tip.style.top = Math.max(minTop, Math.min(maxTop, Math.min(...ys) - 10)) + "px";
        tip.style.opacity = "1";
      };
      hideTip = () => {
        focus.setAttribute("visibility", "hidden");
        tip.style.opacity = "0";
      };

      hit.addEventListener("pointerdown", show);
      hit.addEventListener("pointermove", show);
      // 觸控放開後保留數值，點圖表以外的地方才收起；改成捲動頁面時（pointercancel）也收起
      hit.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") hideTip(); });
      hit.addEventListener("pointercancel", () => hideTip());
    }
  };

  MT.renderLegend = function renderLegend() {
    document.querySelectorAll("#legend button").forEach((btn) => {
      btn.classList.toggle("off", MT.hiddenSeries.has(btn.dataset.series));
    });
  };

  MT.bindChartEvents = function bindChartEvents() {
    document.getElementById("legend").addEventListener("click", (e) => {
      const btn = e.target.closest("button");
      if (!btn) return;
      const key = btn.dataset.series;
      if (MT.hiddenSeries.has(key)) MT.hiddenSeries.delete(key);
      else MT.hiddenSeries.add(key);
      MT.renderLegend();
      MT.renderChart();
    });

    document.addEventListener("pointerdown", (e) => {
      if (!e.target.closest(".chart-hit")) hideTip();
    });

    // 只比對寬度：重畫只會改變高度，不會再次觸發
    const holder = document.getElementById("chartHolder");
    const redraw = () => {
      const w = holder.clientWidth;
      if (w && w !== drawnWidth) MT.renderChart();
    };
    if (window.ResizeObserver) new ResizeObserver(() => requestAnimationFrame(redraw)).observe(holder);
    else window.addEventListener("resize", redraw);
  };
})();
