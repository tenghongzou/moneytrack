"use strict";
(function () {
  const MT = (window.MoneyTrack = window.MoneyTrack || {});

  const SERIES = [
    { key: "net", label: "淨資產", color: "var(--net)", field: "netWorth" },
    { key: "bank", label: "銀行存款", color: "var(--bank)", field: "bankTotal" },
    { key: "stock", label: "股票總值", color: "var(--stock)", field: "stockTotal" },
  ];
  MT.SERIES = SERIES;

  MT.renderChart = function renderChart() {
    const holder = document.getElementById("chartHolder");
    const list = MT.sortedEntries();
    holder.querySelectorAll("svg, .tooltip").forEach((n) => n.remove());
    const emptyEl = document.getElementById("chartEmpty");
    if (list.length < 2) {
      emptyEl.style.display = "";
      return;
    }
    emptyEl.style.display = "none";

    const data = list.map((e) => Object.assign({ date: e.date }, MT.computeTotals(e)));
    const W = 860, H = 340, pad = { top: 16, right: 18, bottom: 46, left: 78 };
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
      const lbl = mk("text", { x: pad.left - 8, y: y + 4, "text-anchor": "end", "font-size": 11, fill: "var(--text-muted)" });
      lbl.textContent = MT.shortMoney(v);
      svg.appendChild(lbl);
    }

    const maxLabels = 6;
    const stepIdx = Math.max(1, Math.ceil(data.length / maxLabels));
    data.forEach((d, i) => {
      if (i % stepIdx !== 0 && i !== data.length - 1) return;
      const x = xOf(times[i]);
      const anchor = i === 0 ? "start" : (i === data.length - 1 ? "end" : "middle");
      const lbl = mk("text", { x: x, y: H - pad.bottom + 20, "text-anchor": anchor, "font-size": 11, fill: "var(--text-muted)" });
      lbl.textContent = d.date.slice(2);
      svg.appendChild(lbl);
    });

    visible.forEach((s) => {
      const pts = data.map((d, i) => `${xOf(times[i])},${yOf(d[s.field])}`).join(" ");
      svg.appendChild(mk("polyline", { points: pts, fill: "none", stroke: s.color, "stroke-width": 2.5, "stroke-linejoin": "round", "stroke-linecap": "round" }));
    });

    const tip = document.createElement("div");
    tip.className = "tooltip";
    holder.appendChild(tip);

    visible.forEach((s) => {
      data.forEach((d, i) => {
        const cx = xOf(times[i]), cy = yOf(d[s.field]);
        const c = mk("circle", { cx: cx, cy: cy, r: 4, fill: "var(--surface)", stroke: s.color, "stroke-width": 2, style: "cursor:pointer" });
        c.addEventListener("mouseenter", () => {
          c.setAttribute("r", 6);
          tip.innerHTML = `<div class="tt-date">${d.date}</div>` +
            SERIES.map((ss) => `<div class="tt-row"><span style="color:${ss.color}">${ss.label}</span><span class="num">${MT.fmt(d[ss.field])}</span></div>`).join("");
          const hb = holder.getBoundingClientRect();
          const scale = hb.width / W;
          let left = cx * scale + 12;
          if (left + 190 > hb.width) left = cx * scale - 190;
          tip.style.left = Math.max(4, left) + "px";
          tip.style.top = (cy * scale - 10) + "px";
          tip.style.opacity = "1";
        });
        c.addEventListener("mouseleave", () => { c.setAttribute("r", 4); tip.style.opacity = "0"; });
        svg.appendChild(c);
      });
    });

    holder.appendChild(svg);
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
  };
})();
