# 藏書室

響應式藏書 Web App，使用 Supabase Auth、Postgres 和資料列層級安全性（RLS）。

## 本機開發

1. 安裝 Node.js 22.12 或更新版本，啟動 Docker，執行 `npm ci`。
2. 執行 `npx supabase start`，啟動開發資料庫並套用版本控管內的遷移。
3. 複製 `.env.example` 為 `.env`。將 Supabase CLI 顯示的 API/Project URL 與公開用 Publishable Key（或本機 anon key）填入。網站只需公開金鑰。
4. 執行 `npm run dev`，開啟 http://localhost:5173。開啟 http://localhost:54324 查看註冊確認及重設密碼信。
5. 執行 `npm test` 驗證 ISBN；執行 `npm run build` 建置與 `npm start` 啟動正式伺服器。

## 部署

將網站的正式 HTTPS 網址與 `/reset-password` 路徑加入目標 Supabase Auth 轉址清單，設定可實際送信的 SMTP。先將 SQL 遷移套用到目標環境，再以該環境的公開 URL 與 publishable key 建置前端。使用 HTTPS 反向代理部署 Express 伺服器；依部署環境設定 `HOST`、`PORT`。相機掃描需要安全來源，使用手機測試時也應使用受瀏覽器信任的 HTTPS 網址。

ISBN 書目查詢使用 Open Library。若要公開部署，可設定 `OPEN_LIBRARY_CONTACT` 作為請求識別的聯絡方式。書目無結果或服務暫時不可用時，仍可手動登錄。
