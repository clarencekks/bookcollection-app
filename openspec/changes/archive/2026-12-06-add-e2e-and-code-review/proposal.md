## Why

藏書 App 已用一次性的瀏覽器腳本驗證核心功能，團隊需要能重複執行的 E2E 測試來捕捉回歸。將程式碼審查接到 OpenSpec 實作後，可在封存前確認程式碼符合規格與專案約定。

## What Changes

- 提供 PowerShell 可使用的本機 Playwright E2E 入口，使用開發用 Supabase 與本機郵件服務，產出可判讀的測試結果。
- 覆蓋帳號、跨裝置館藏、ISBN 查詢、書目服務退路與跨帳號隔離。使用合成相機串流驗證可自動化的掃描情境，另記錄實機驗收狀態。
- 在專案安裝指定的 Matt Pocock `code-review` 技能，透過專案指令在 OpenSpec 實作完成後、封存前啟用審查。
- 將測試結果、Git 比對基準、規格及審查發現列為交付資訊，並於修正後重新驗證。

## Capabilities

### New Capabilities

- `development-quality-workflow` 定義可重複執行的端對端驗證與 OpenSpec 程式碼審查流程。

### Modified Capabilities

## Impact

涉及 npm 開發依賴與腳本、Playwright 設定及測試、Supabase 開發環境、專案技能與 AGENTS.md、技術 README。此方案以本機驗證為第一版範圍。
