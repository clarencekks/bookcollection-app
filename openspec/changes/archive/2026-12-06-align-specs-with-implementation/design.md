## Context

這個 change 只補寫既有行為，不改應用程式。背景見 proposal.md 的 Why。規格寫入時對照了 `src/main.jsx`、`src/library.jsx`、`src/scanner.jsx` 與 `supabase/migrations/` 的實際行為，以及 `e2e/` 現有的測試。現有 E2E 已涵蓋的新 scenario 有：書目帶入不覆寫使用者輸入、ISBN-10 與 ISBN-13 等價、重設連結過期、掃描後釋放相機、擁有者無法改寫、主題在切換帳號時重設。

## Goals / Non-Goals

**Goals:**

- 每個新寫入規格的 scenario 都對應到一個 E2E 案例，或標示為手動驗收的任務。
- 拆出 `account-auth` 時，原本 `personal-library` 的 scenario 一個都不遺失。

**Non-Goals:**

- 修改應用程式行為。如果補測試時發現實作與規格不符，另開 change 處理，不在本 change 內修正程式。
- 把 Express 書目 API 的回應格式、逾時秒數、館藏全部載入前端的規模前提寫進規格。它們不是使用者可觀察的行為：書目 API 的契約只在前後端之間，規模前提已記錄在 `TECHNICAL_README.md` 的設計理念與 `openspec/config.yaml` 的 context。

## Decisions

1. **用 REMOVED + ADDED 拆分帳號需求，不用 RENAMED + MODIFIED。** MODIFIED 不允許省略原有的 scenario，而「重設密碼與登出」必須移出 `personal-library`。REMOVED 的 Migration 欄記錄每個 scenario 的去向：「跨裝置使用個人書庫」與「未授權請求」原文保留在「書庫帳號隔離」，重設與登出則改寫成 `account-auth` 中更細的 scenario。
2. **補測試優先擴充現有 spec 檔，不另開新檔。** 帳號相關放在 `e2e/auth.e2e.js`，編輯表單與排序放在 `e2e/library.e2e.js`，書目競態放在 `e2e/isbn.e2e.js`，非 ISBN 條碼放在 `e2e/scanner.e2e.js`。依照現有慣例，外部失敗（郵件 5xx、儲存失敗、書目延遲）用 Playwright 的 `page.route` 模擬，帳號一律透過 `accounts` fixture 建立與清理。
3. **未驗證信箱的帳號直接透過 UI 註冊建立。** fixture 的 `create()` 會建立已驗證的帳號，所以「尚未驗證就登入」由 UI 註冊後不開啟郵件連結、直接登入來驗證。帳號 ID 用 `accounts.track` 交給 fixture 清理，和現有的註冊測試相同。
4. **密碼長度只驗證「沒有送出請求」與表單被阻擋，不比對提示文字。** 提示由瀏覽器原生驗證產生，文字隨語系不同，比對文字會讓測試變得不穩定。
5. **實體手機驗收在本 change 的任務中完成。** 初版封存時未完成的任務 4.2 與它的驗收項目一起移到本 change，依新增的「手動驗收追蹤」需求記錄。它是本 change 唯一需要使用者實機操作的任務。
6. **審查基準用本 change 分支與 `main` 的 merge-base。** 本 change 只有測試與文件差異，但依規則仍要審查。目前 `main` 落後於工作分支，若 merge-base 包含其他 change 的實作，依新的審查範圍 scenario 在 `review.md` 列明並排除。

## Risks / Trade-offs

- [補測試時發現實作與新規格不符] → 不在本 change 修改程式。記下差異，若是規格寫錯就改規格，若是實作錯誤就另開 change。
- [「尚未驗證就登入」依賴本機 Supabase 要求信箱驗證的設定] → 測試先確認註冊回應沒有 session，再斷言登入被拒，避免設定改變時測試誤判通過。
- [排序測試受新增時間精度影響] → 透過 UI 依序新增並等待每次儲存完成，讓兩筆藏書的 `created_at` 明確不同。
- [實體手機驗收需要受信任的 HTTPS 網址] → 開發者可選用部署環境或本機 HTTPS 通道。沒完成時任務保持未勾選，封存時依規格列出。

## Migration Plan

不涉及資料或部署。封存時同步四份主規格：新增 `account-auth`；`personal-library` 移除舊的帳號需求並新增兩項需求。回退方式是還原規格與文件的 commit。
