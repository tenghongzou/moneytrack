"use strict";
(function () {
  const MT = (window.MoneyTrack = window.MoneyTrack || {});
  let reportCanvas = null;

  function rrect(ctx, x, y, w, h, r) {
    if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); return; }
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function periodLabel(d) {
    const p = String(d).split("-");
    return p.length >= 2 ? `${p[0]} 年 ${parseInt(p[1], 10)} 月` : d;
  }

  function buildReportCanvas() {
    const CN = MT.CN;
    const list = MT.sortedEntries();
    const latest = list[list.length - 1];
    const prev = list[list.length - 2];
    const lt = MT.computeTotals(latest);
    const pt = prev ? MT.computeTotals(prev) : null;

    const W = 1080, H = 1350, pad = 80;
    const cv = document.createElement("canvas");
    cv.width = W; cv.height = H;
    const ctx = cv.getContext("2d");
    const C = {
      text: "#f1f5f9", muted: "#9aa6c0", net: "#a5b4fc", bank: "#5cc8ff",
      stock: "#fbbf24", up: "#4ade80", down: "#f87171",
      panel: "rgba(255,255,255,0.06)", line: "rgba(255,255,255,0.12)",
    };

    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, "#0f1836"); g.addColorStop(1, "#322a74");
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const rg = ctx.createRadialGradient(W * 0.5, -140, 60, W * 0.5, 0, 720);
    rg.addColorStop(0, "rgba(129,140,248,0.28)"); rg.addColorStop(1, "rgba(129,140,248,0)");
    ctx.fillStyle = rg; ctx.fillRect(0, 0, W, 320);
    ctx.textBaseline = "alphabetic";

    ctx.textAlign = "left";
    ctx.fillStyle = C.text; ctx.font = `700 42px ${CN}`;
    ctx.fillText("📈 錢途", pad, 120);
    ctx.fillStyle = C.muted; ctx.font = `600 30px ${CN}`;
    ctx.fillText("MoneyTrack", pad + ctx.measureText("📈 錢途 ").width + 90, 120);
    ctx.textAlign = "right";
    ctx.fillStyle = C.net; ctx.font = `700 36px ${CN}`;
    ctx.fillText("本月戰報", W - pad, 106);
    ctx.fillStyle = C.muted; ctx.font = `500 27px ${CN}`;
    ctx.fillText(periodLabel(latest.date), W - pad, 150);
    ctx.strokeStyle = C.line; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(pad, 188); ctx.lineTo(W - pad, 188); ctx.stroke();

    ctx.textAlign = "left";
    ctx.fillStyle = C.muted; ctx.font = `600 34px ${CN}`;
    ctx.fillText("淨資產", pad, 288);
    const netStr = MT.fmt(lt.netWorth);
    let heroSize = 120;
    ctx.font = `800 ${heroSize}px ${CN}`;
    while (ctx.measureText(netStr).width > (W - pad * 2) && heroSize > 56) {
      heroSize -= 4; ctx.font = `800 ${heroSize}px ${CN}`;
    }
    ctx.fillStyle = C.text;
    let y = 320 + heroSize;
    ctx.fillText(netStr, pad, y);

    y += 74;
    if (pt) {
      const diff = lt.netWorth - pt.netWorth;
      const pct = pt.netWorth !== 0 ? (diff / Math.abs(pt.netWorth)) * 100 : 0;
      const col = diff > 0 ? C.up : (diff < 0 ? C.down : C.muted);
      const arrow = diff > 0 ? "▲" : (diff < 0 ? "▼" : "•");
      const txt = `較上期 ${arrow} ${diff >= 0 ? "+" : "-"}${MT.num.format(Math.abs(Math.round(diff)))}`
        + (pt.netWorth !== 0 ? ` (${diff >= 0 ? "+" : ""}${pct.toFixed(1)}%)` : "");
      ctx.font = `700 32px ${CN}`;
      const tw = ctx.measureText(txt).width, chipH = 62;
      ctx.fillStyle = diff > 0 ? "rgba(74,222,128,0.16)" : (diff < 0 ? "rgba(248,113,113,0.16)" : C.panel);
      rrect(ctx, pad, y - 44, tw + 56, chipH, 31); ctx.fill();
      ctx.fillStyle = col; ctx.textAlign = "left";
      ctx.fillText(txt, pad + 28, y);
    } else {
      ctx.fillStyle = C.muted; ctx.font = `600 30px ${CN}`;
      ctx.fillText("✨ 首筆紀錄，成長從這裡開始", pad, y);
    }
    y += 44;

    y += 58;
    const gap = 30, panelW = (W - pad * 2 - gap) / 2, panelH = 152;
    const drawPanel = (px, label, amount, color) => {
      ctx.fillStyle = C.panel; rrect(ctx, px, y, panelW, panelH, 26); ctx.fill();
      ctx.textAlign = "left"; ctx.fillStyle = C.muted; ctx.font = `600 30px ${CN}`;
      ctx.fillText(label, px + 36, y + 58);
      let s = 48; const amtStr = MT.fmt(amount);
      ctx.font = `800 ${s}px ${CN}`;
      while (ctx.measureText(amtStr).width > panelW - 64 && s > 26) { s -= 3; ctx.font = `800 ${s}px ${CN}`; }
      ctx.fillStyle = color; ctx.fillText(amtStr, px + 36, y + 116);
    };
    drawPanel(pad, "🏦 銀行存款", lt.bankTotal, C.bank);
    drawPanel(pad + panelW + gap, "📊 股票總值", lt.stockTotal, C.stock);
    y += panelH + 66;

    const goal = Number(MT.state.goal) || 0;
    const pctGoal = goal > 0 ? (lt.netWorth / goal) * 100 : 0;
    ctx.textAlign = "left"; ctx.fillStyle = C.muted; ctx.font = `600 30px ${CN}`;
    ctx.fillText("目標達成率", pad, y);
    ctx.textAlign = "right"; ctx.fillStyle = C.net; ctx.font = `800 38px ${CN}`;
    ctx.fillText(goal > 0 ? pctGoal.toFixed(1) + "%" : "未設定", W - pad, y + 2);
    y += 30;
    const barW = W - pad * 2, barH = 26;
    ctx.fillStyle = "rgba(255,255,255,0.10)"; rrect(ctx, pad, y, barW, barH, 13); ctx.fill();
    if (goal > 0) {
      const fillW = Math.max(barH, barW * Math.min(1, pctGoal / 100));
      const bg = ctx.createLinearGradient(pad, 0, pad + barW, 0);
      bg.addColorStop(0, C.bank); bg.addColorStop(1, C.net);
      ctx.fillStyle = bg; rrect(ctx, pad, y, fillW, barH, 13); ctx.fill();
    }
    y += barH + 34;
    if (goal > 0) {
      ctx.textAlign = "left"; ctx.fillStyle = C.muted; ctx.font = `500 26px ${CN}`;
      ctx.fillText(`目標 ${MT.fmt(goal)}`, pad, y);
    }

    y += 62;
    ctx.textAlign = "left"; ctx.fillStyle = C.muted; ctx.font = `600 28px ${CN}`;
    ctx.fillText(`淨資產走勢（${list.length} 期）`, pad, y);
    y += 22;
    const sx = pad, sy = y, sw = W - pad * 2, sh = 150;
    if (list.length >= 2) {
      const nets = list.map((e) => MT.computeTotals(e).netWorth);
      const mn = Math.min(...nets), mx = Math.max(...nets), range = (mx - mn) || 1;
      const X = (i) => sx + sw * (i / (list.length - 1));
      const Y = (v) => sy + sh - 12 - ((v - mn) / range) * (sh - 30);
      ctx.beginPath(); ctx.moveTo(X(0), Y(nets[0]));
      for (let i = 1; i < nets.length; i++) ctx.lineTo(X(i), Y(nets[i]));
      ctx.lineTo(X(nets.length - 1), sy + sh); ctx.lineTo(X(0), sy + sh); ctx.closePath();
      const ag = ctx.createLinearGradient(0, sy, 0, sy + sh);
      ag.addColorStop(0, "rgba(165,180,252,0.38)"); ag.addColorStop(1, "rgba(165,180,252,0)");
      ctx.fillStyle = ag; ctx.fill();
      ctx.beginPath(); ctx.moveTo(X(0), Y(nets[0]));
      for (let i = 1; i < nets.length; i++) ctx.lineTo(X(i), Y(nets[i]));
      ctx.strokeStyle = C.net; ctx.lineWidth = 4; ctx.lineJoin = "round"; ctx.lineCap = "round"; ctx.stroke();
      const lx = X(nets.length - 1), ly = Y(nets[nets.length - 1]);
      ctx.fillStyle = C.net; ctx.beginPath(); ctx.arc(lx, ly, 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#0f1836"; ctx.beginPath(); ctx.arc(lx, ly, 4, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = C.muted; ctx.font = `500 26px ${CN}`;
      ctx.fillText("需 2 筆以上紀錄才有走勢圖", pad, sy + 64);
    }

    ctx.textAlign = "center";
    ctx.fillStyle = C.text; ctx.font = `700 32px ${CN}`;
    ctx.fillText("追蹤你的錢途", W / 2, H - 122);
    ctx.fillStyle = C.muted; ctx.font = `500 24px ${CN}`;
    ctx.fillText("See where your money is going.", W / 2, H - 84);
    ctx.fillStyle = "rgba(255,255,255,0.38)"; ctx.font = `500 22px ${CN}`;
    ctx.fillText(`由 錢途 MoneyTrack 產生 · ${MT.todayStr()}`, W / 2, H - 46);

    return cv;
  }

  MT.openReport = function openReport() {
    const list = MT.sortedEntries();
    if (list.length === 0) {
      MT.showToast("⚠️ 尚無紀錄，先新增一筆再產生戰報");
      return;
    }
    reportCanvas = buildReportCanvas();
    const preview = document.getElementById("reportPreview");
    preview.innerHTML = "";
    preview.appendChild(reportCanvas);
    document.getElementById("reportOverlay").classList.add("show");
  };

  MT.closeReport = function closeReport() {
    document.getElementById("reportOverlay").classList.remove("show");
  };

  MT.downloadReport = function downloadReport() {
    if (!reportCanvas) return;
    const latest = MT.sortedEntries().slice(-1)[0];
    const name = `錢途戰報_${latest ? latest.date : MT.todayStr()}.png`;
    reportCanvas.toBlob((blob) => {
      if (!blob) { MT.showToast("❌ 產生圖片失敗"); return; }
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = name;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      MT.showToast("⬇ 已下載本月戰報");
    }, "image/png");
  };

  MT.bindReportEvents = function bindReportEvents() {
    document.getElementById("reportBtn").addEventListener("click", MT.openReport);
    document.getElementById("reportClose").addEventListener("click", MT.closeReport);
    document.getElementById("reportDownload").addEventListener("click", MT.downloadReport);
    document.getElementById("reportOverlay").addEventListener("click", (e) => {
      if (e.target.id === "reportOverlay") MT.closeReport();
    });
  };
})();
