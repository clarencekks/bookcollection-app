## 1. 文件對齊

- [x] 1.1 修正 `TECHNICAL_README.md` 設計理念第 5 點：文字搜尋比對書名、作者與位置，ISBN 走專用的查詢流程；同步更新文中主規格數量與 capability 名稱的描述。

## 2. 帳號認證 E2E（`account-auth`）

- [x] 2.1 驗證以 UI 註冊後、尚未開啟驗證連結就登入會被拒絕並顯示提示；先確認註冊回應沒有 session。
- [x] 2.2 驗證錯誤密碼登入失敗且不顯示書庫；註冊與設定新密碼時，少於 8 個字元的密碼不會送出請求。
- [x] 2.3 驗證以未註冊信箱申請重設時，提示與已註冊信箱相同；以 `page.route` 模擬郵件服務 5xx 時，提示稍後再試。
- [x] 2.4 驗證同一瀏覽器先後登入兩個帳號時，第二個帳號看不到第一個帳號的藏書與 ISBN 查詢結果。

## 3. 書庫與 ISBN E2E（`personal-library`、`isbn-lookup`）

- [x] 3.1 驗證編輯表單填入無效 ISBN 或非 http／https 封面網址時會提示且不儲存；以 `page.route` 模擬儲存失敗時，保留表單內容並可重試。
- [x] 3.2 驗證先後新增兩本藏書後，書庫與書名作者清單都依新增時間由新到舊排列。
- [x] 3.3 驗證書目查詢尚未完成時修改 ISBN，舊 ISBN 的書目結果不會套用到表單。
- [x] 3.4 在行動版專案以合成的非 ISBN EAN-13 條碼驗證掃描會持續進行並顯示對準提示。

## 4. 手動驗收

- [ ] 4.1 用實體手機透過受信任的 HTTPS 網址驗證：ISBN-10 與 ISBN-13 等價命中、有效封底條碼掃描、無效 ISBN、同 ISBN 複本與各自位置、撤銷相機權限後改用手動輸入。記錄裝置、瀏覽器、日期與結果後才勾選（承接初版封存時未完成的 4.2）。

## 5. 驗證與審查

- [x] 5.1 執行 `npm test`、E2E（`npm run e2e:services -- start` 後執行 `npm run test:e2e`）、`npm run build`，以及 `openspec validate align-specs-with-implementation --strict`。
- [x] 5.2 依 AGENTS.md 執行 code-review：基準使用本分支與 `main` 的 merge-base，傳入四份 delta spec 路徑，將基準、規格路徑、測試結果與 Standards／Spec 發現寫入本 change 的 `review.md`，處理阻擋問題後重跑相關檢查。若補測試時發現實作與規格不符，依 design 的決策記錄並另開 change。
