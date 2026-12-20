# 📈 錢途 MoneyTrack

> 追蹤你的錢途 · See where your money is going.
>
> 你的淨值日記，一眼看見財富的成長軌跡。

一個**純前端、零外部套件**的個人資產追蹤工具。手動紀錄各期的銀行存款與股票總值，即時看見淨資產、與上期的變化、趨勢圖、資產階層定位與目標達成率。

## ✨ 功能

- **摘要卡片**：最新淨資產／銀行／股票總額，與上期變化（漲綠跌紅、金額＋百分比），目標達成率進度條
- **趨勢折線圖**：銀行／股票／淨資產三條線，可點圖例切換、hover 顯示數值（inline SVG，無外部套件）
- **分帳戶／分持股**：銀行與帳戶分欄填寫，可新增多個帳戶、多檔股票，系統自動加總；舊資料的「銀行 帳戶」名稱會以第一個空白自動拆分
- **內建銀行名單**：可用代碼（013）、簡稱（國泰）或全名輸入，自動轉成正式名稱；既有紀錄的簡稱也會一併轉換，名單外的名稱仍可自行輸入
- **帶入上次紀錄**：一鍵帶出上一筆紀錄的所有銀行帳戶、股票持股與金額，已填的列不動，只需修改有變動的金額
- **防止漏填**：有名稱但沒填金額的列會標示錯誤並擋下儲存（沒有餘額請輸入 0）；上一期有股票、這次完全沒填時會先確認
- **表單草稿**：填到一半關閉頁面，下次開啟會自動還原，也可一鍵捨棄
- **同日合併**：同一天只保留一筆紀錄，同名帳戶／持股以較新輸入的金額為準，其餘項目保留
- **歷史紀錄**：可展開看明細、可編輯／刪除
- **🏆 資產階層分級表**：獨立分頁提供個人資產階層（A0–A10）與主計總處台灣家庭財富十分位對照，自動導入最新淨資產標示目前所在層級、升級進度、歷期晉升軌跡與金額試算
- **📸 本月戰報**：一鍵產生可分享的戰報卡片，直接下載成 PNG 或截圖分享
- **匯出／匯入**：JSON 完整備份、CSV 匯出，可再匯入還原
- **備份提醒**：顯示距離上次匯出 JSON 的天數，從未備份或超過 30 天會醒目提醒（CSV 不算備份）
- **資料保護**：寫入失敗時不會假裝成功並保留表單內容；資料無法讀取時會先保留原始內容、顯示警告並提供下載，避免被覆寫
- **目標追蹤**：設定目標淨資產，自動算達成率
- 台幣格式、支援深／淺色、響應式（手機表單收合重複的銀行欄，儲存列固定在底部）、全繁體中文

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

建置只會將白名單中的 `index.html` 與 `src/` 靜態檔案複製到 `dist/`，部署資產限定在此目錄（不會包含本機資料檔）。切換到正式網域前，請先從原本使用的網址／本機檔案匯出 JSON，再於新網域匯入；localStorage 資料不會跨網址自動搬移。

## 🔒 隱私

所有資料（含未儲存的表單草稿）僅存於**你自己的瀏覽器 localStorage**，不會上傳到任何伺服器，完全離線可用。建議定期用「匯出 JSON」備份。

## 🛠️ 技術與檔案結構

純原生 HTML / CSS / JavaScript，零外部相依（圖表與戰報卡皆為原生 SVG / Canvas 繪製），直接開 `index.html` 即可離線使用：

- `index.html`：主入口與共用版面，導入各樣式與功能模組
- `src/styles/base.css`、`src/styles/form.css`、`src/styles/tiers.css`：共用主題樣式、表單與資料安全提示樣式、資產階層頁樣式
- `src/js/banks.js`：台灣金融機構代碼、名稱與簡稱對照（來源：財金公司開放資料）
- `src/js/core.js`：狀態持久化（localStorage）與損壞資料保護、格式化工具、Modal / Toast、主題切換
- `src/js/chart.js`：資產趨勢折線圖（原生 SVG）
- `src/js/report.js`：本月戰報卡片產生與 PNG 下載（原生 Canvas）
- `src/js/tiers.js`：資產階層分級表頁面模板、A0–A10／主計總處十分位對照與試算
- `src/js/app.js`：總覽摘要、表單（含草稿與驗證）與歷史紀錄、匯出／匯入、備份提醒與分頁路由
