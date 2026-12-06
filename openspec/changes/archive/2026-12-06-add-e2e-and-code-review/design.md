## Context

現有 Node.js 測試只涵蓋 ISBN。先前使用臨時瀏覽器腳本驗證過 Supabase Auth、館藏及掃描流程。目前沒有版本控管的 E2E 入口，也沒有 OpenSpec 交付前的程式碼審查指引。

## Goals / Non-Goals

**Goals**

- 以同一套測試入口重跑核心流程，失敗時能從報告定位。
- 在專案層接入指定技能，讓審查結果能追溯到 Git 基準及 OpenSpec 規格。

**Non-Goals**

- 遠端正式資料庫、正式郵件、CI 平台設定。

## Decisions

1. 使用 `@playwright/test` 和 Chromium，新增獨立的 `npm run test:e2e` 入口。沿用既有 ISBN 單元測試。瀏覽器測試涵蓋桌面與手機視窗，失敗時保留 trace，依需要附上截圖與 HTML 報告。相比保留臨時腳本，Playwright runner 有可重跑的設定與報告。
2. 使用本機 Supabase、SQL 遷移及 Mailpit 執行真實帳號和館藏流程。測試啟動前驗證指向本機測試環境，使用唯一的測試帳號與測試資料，結束時只清理本次測試建立的資料。Playwright 管理獨立埠的應用伺服器，避免誤連其他開發服務。
3. 在書目請求邊界模擬成功、無結果、錯誤與延遲，以避免外部 API 波動影響回歸測試。合成相機資料可驗證解碼與資源釋放，實體手機 HTTPS、權限與封底條碼驗收仍由裝置實測記錄。
4. 在實作階段使用指定的 `npx skills add https://github.com/mattpocock/skills --skill code-review`，PowerShell 可使用 `npx.cmd`。以專案範圍安裝，確認 Codex 可讀取技能和來源鎖定資訊。保留 OpenSpec 產生的技能檔案，將介入規則寫入 `AGENTS.md` 並在技術 README 說明。
5. 在 apply 完成實作及測試後，向 `code-review` 提供本次 change 的 Git 起點或明確選定的 merge-base、包含未追蹤檔案的差異，以及 `openspec/changes/<change>/specs/` 下的明確規格路徑。以本機 OpenSpec 作為規格來源，並核對技能是否需要專案的本機 issue-tracker 設定。記錄 Standards 和 Spec 的發現，修正阻擋問題後重跑相關測試及審查，再封存。

## Risks / Trade-offs

- 本機 Supabase、Mailpit 和相機行為可能因機器而異。入口提供服務檢查及可重現測試資料，實機結果另行追蹤。
- 第三方技能可能更新安裝或執行條件。核對安裝版本、專案技能位置和 Codex 可用的審查能力，缺失時回報審查未完成。
- 共用報告可能包含測試帳號、會話或郵件連結。將報告及測試認證狀態排除在 Git 之外，避免在審查摘要輸出憑證。

## Migration Plan

先加入本機測試入口和核心情境，再安裝第三方審查技能及新增專案指引。確認入口可連續重跑，並用一個實際 change 的差異演練審查。這項變更不需要正式資料遷移。
