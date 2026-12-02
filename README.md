# 📈 錢途 MoneyTrack

> 追蹤你的錢途 · See where your money is going.
>
> 你的淨值日記，一眼看見財富的成長軌跡。

一個**純前端、單一 HTML 檔**的個人資產追蹤工具。手動紀錄各期的銀行存款與股票總值，即時看見淨資產、與上期的變化、趨勢圖與目標達成率。

## ✨ 功能

- **摘要卡片**：最新淨資產／銀行／股票總額，與上期變化（漲綠跌紅、金額＋百分比），目標達成率進度條
- **趨勢折線圖**：銀行／股票／淨資產三條線，可點圖例切換、hover 顯示數值（inline SVG，無外部套件）
- **分帳戶／分持股**：可新增多個銀行帳戶、多檔股票，系統自動加總
- **歷史紀錄**：可展開看明細、可編輯／刪除
- **📸 本月戰報**：一鍵產生可分享的戰報卡片，直接下載成 PNG 或截圖分享
- **匯出／匯入**：JSON 完整備份、CSV 匯出，可再匯入還原
- **目標追蹤**：設定目標淨資產，自動算達成率
- 台幣格式、支援深／淺色、響應式、全繁體中文

## 🚀 使用方式

直接用瀏覽器打開 `index.html` 即可，無需安裝、無需伺服器。

## ☁️ Cloudflare Workers 部署

正式網域：<https://moneytrack.kanovra.com>。Worker 名稱為 `moneytrack`，由 `wrangler.jsonc` 管理 Custom Domain；`kanovra.com` 必須位於部署帳號下，並由 Cloudflare 管理 DNS。

GitHub Actions（`.github/workflows/deploy.yml`）會在 PR 建立時建置及執行 Wrangler dry run；推送到 `main` 或手動執行工作流程時，驗證成功後部署正式站並檢查首頁。

在 GitHub 儲存庫的 **Settings → Secrets and variables → Actions** 設定以下 Repository secrets：

- `CLOUDFLARE_ACCOUNT_ID`：部署帳號的 Account ID。
- `CLOUDFLARE_API_TOKEN`：專供 CI 使用的 Cloudflare API Token。可由 **Edit Cloudflare Workers** 範本建立，限制為部署帳號及 `kanovra.com` zone；須包含 Workers Scripts 編輯、Workers Routes 編輯及 Zone 讀取權限，以部署 Worker 和管理 Custom Domain。不要使用本機 OAuth Token 作為 CI 憑證。

參考：[Cloudflare GitHub Actions 部署文件](https://developers.cloudflare.com/workers/ci-cd/external-cicd/github-actions/)。

本機預覽與部署（Node.js 22）：

```sh
node scripts/build.mjs
npx --yes wrangler@4.170.0 dev
# 預檢
npx --yes wrangler@4.170.0 deploy --dry-run
# 手動部署（先執行 wrangler login 或設定 Cloudflare 環境變數）
npx --yes wrangler@4.170.0 deploy
```

建置只會將 `index.html` 複製到 `dist/`，部署資產限定在此目錄。切換到正式網域前，請先從原本使用的網址／本機檔案匯出 JSON，再於新網域匯入；localStorage 資料不會跨網址自動搬移。

## 🔒 隱私

所有資料僅存於**你自己的瀏覽器 localStorage**，不會上傳到任何伺服器，完全離線可用。建議定期用「匯出 JSON」備份。

## 🛠️ 技術

單一 `index.html`，內嵌 HTML / CSS / JavaScript，零外部相依（圖表與戰報卡皆為原生 SVG / Canvas 繪製）。
