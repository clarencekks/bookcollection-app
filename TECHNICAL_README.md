# 藏書室技術 README

藏書室是個人藏書管理 Web App。使用者可在手機或電腦登入同一帳號，管理實體藏書和存放位置，也能手動輸入 ISBN 或用手機相機掃描書本封底。本文說明系統如何運作，以及如何用 OpenSpec 開發下一個功能。基本啟動與部署步驟見 [README.md](README.md)。

## 系統架構

```mermaid
flowchart LR
    Browser["手機或電腦瀏覽器<br/>React 與 ZXing"]
    Web["Node.js 與 Express<br/>網站與書目 API"]
    Auth["Supabase Auth<br/>帳號、會話與重設密碼"]
    Data["Supabase Data API"]
    DB["PostgreSQL<br/>books 資料表與 RLS"]
    Catalog["Open Library<br/>外部書目"]
    Browser -->|"載入網站與查詢外部書目"| Web
    Browser -->|"註冊、登入、重設密碼"| Auth
    Browser -->|"以登入者身分讀寫館藏"| Data
    Data --> DB
    Web -->|"以 ISBN 查書名、作者與封面"| Catalog
```

| 路徑                                                                    | 職責                                                          |
| ----------------------------------------------------------------------- | ------------------------------------------------------------- |
| [src/main.jsx](src/main.jsx)                                             | 初始化 Supabase 用戶端、監聽會話、處理登入和密碼重設          |
| [src/library.jsx](src/library.jsx)                                       | 管理館藏清單、文字搜尋、ISBN 命中結果、新增與編輯表單         |
| [src/scanner.jsx](src/scanner.jsx)                                       | 取得相機權限、解碼條碼、結束掃描時釋放串流                    |
| [src/isbn.js](src/isbn.js)                                               | 驗證 ISBN-10 與 ISBN-13 的檢查碼，提供共用的標準化函式        |
| [server.js](server.js)                                                   | 開發時掛載 Vite，正式模式提供建置後的網頁，並處理書目查詢 API |
| [Supabase SQL 遷移](supabase/migrations/20261206000000_create_books.sql) | 建立藏書資料表、查詢索引、權限與資料列層級安全性政策          |

## 設計理念

1. **一筆館藏代表一本實體書。** `books.id` 識別複本，`owner_id` 記錄擁有者。ISBN 可以重複，每本可各自保存位置並獨立編輯或刪除。書名是唯一必填的書目欄位。
2. **帳號隔離由資料庫執行。** 瀏覽器透過 Supabase SDK 使用登入者的會話。Postgres 的 RLS 政策比對 `auth.uid()` 和 `owner_id`，控制查詢、新增、更新與刪除。更新同時檢查原資料列與寫入後的擁有者。前端只需要 Supabase URL 與 publishable key，具管理權限的金鑰應保存在可信任的伺服器環境。
3. **先查自己的藏書，再查外部書目。** 手動輸入和相機掃描共用 ISBN 驗證。有效的 ISBN-10 轉為等價 ISBN-13。畫面先從已載入的個人館藏找出相符的實體複本，使用者進入新增流程後，才由 Express 的 `GET /api/metadata/:isbn` 查詢 Open Library。
4. **外部服務失敗時仍能登錄。** 相機無法使用時可手動輸入 ISBN。書目查詢有逾時限制，查無資料或服務暫時中斷時仍可手動新增。書目回應只填入可填補的欄位，保留使用者已修改的內容。
5. **目前以小型個人書庫為設計前提。** 前端分頁讀取個人館藏，載入後在瀏覽器依書名、作者或位置比對文字搜尋。ISBN 不在文字搜尋範圍內，改由 ISBN 查詢以標準化後的 ISBN-13 比對。若日後館藏量大到影響載入時間，再評估伺服器端搜尋與分頁顯示。

## 技術棧與工具

| 技術或工具                         | 在本專案的用途                                              |
| ---------------------------------- | ----------------------------------------------------------- |
| React 19、CSS                      | 帳號畫面、館藏互動與響應式排版                              |
| Vite 7                             | 開發時在 Express 中提供前端模組，正式建置輸出到 `dist/`   |
| Node.js 22.12 以上、Express 5      | 執行網站伺服器、提供靜態產物及代理外部書目查詢              |
| Supabase JS 2、Supabase Auth       | 電子郵件註冊、登入、登出、密碼重設與登入者身分下的資料操作  |
| Supabase Postgres 17、SQL 遷移     | 保存跨裝置共用的藏書、管理資料結構與 RLS                    |
| `@zxing/browser`、瀏覽器相機 API | 在瀏覽器解碼書本條碼，掃描需要安全來源及相機權限            |
| Open Library Books API             | 依 ISBN 帶入書名、作者與封面                                |
| Supabase CLI、Docker、Mailpit      | 啟動本機後端、套用遷移，以及查看註冊確認與密碼重設郵件      |
| npm、Node.js 測試執行器            | 使用鎖定檔安裝套件、執行 ISBN 測試與正式建置                |
| Git、OpenSpec 1.8.0、Codex         | 管理版本與分支，把需求、設計、實作及驗收連結到同一個 change |

本機預設服務為 [Web App](http://localhost:5173)、[Supabase Studio](http://localhost:54323) 與 [Mailpit](http://localhost:54324)。Supabase API 使用 `54321`，Postgres 使用 `54322`。本機設定存放於 [.env.example](.env.example) 的副本 `.env`，實際值留在 Git 忽略的檔案裡。Vite 的 `VITE_*` 值可能進入瀏覽器產物，應只填可公開的設定。

## 使用 OpenSpec 開發新功能

以下用「新增閱讀狀態」示範。實際 change 名稱由提案決定。以 `$` 開頭的技能在 **Codex 對話**輸入，`openspec.cmd` 與 `npm.cmd` 在 **PowerShell** 執行。使用 `.cmd` 可避免本機 PowerShell 對 npm 產生的 `.ps1` 啟動腳本限制。

### 階段 0｜初始化與讀取現有規格

新專案可在根目錄執行 `openspec.cmd init . --tools codex`。本專案已初始化，開始新功能時可先查看主規格與進行中的變更。

```powershell
openspec.cmd list
openspec.cmd list --specs
openspec.cmd show personal-library --type spec
```

**原因與做法**　`openspec/specs/` 記錄目前的產品行為，`openspec/changes/` 記錄每次變更的提案與增量規格。目前的主規格有 `account-auth`、`personal-library`、`isbn-lookup`、`member-preferences` 與 `development-quality-workflow`。先查 `personal-library`，就能判斷閱讀狀態可以擴充現有館藏能力，也能及早發現與其他 change 的重疊。

### 階段 1｜探索需求

```text
$openspec-explore 請閱讀 personal-library 規格，幫我確認閱讀狀態選項、既有藏書的預設值，以及同 ISBN 複本是否各自記錄。
```

**原因與做法**　先釐清會改變使用者體驗或資料結構的問題。確認狀態選項、舊資料如何處理、實體複本是否各自保存之後，就能把討論結果寫成具體驗收情境。需求已清楚時可以直接提案。

### 階段 2｜建立與審閱提案

```text
$openspec-propose 建立 add-reading-status。每本實體書可標記為未讀、閱讀中或已讀，既有藏書預設未讀，同 ISBN 複本各自記錄狀態。
```

| 規劃產出                           | 審閱重點                                   |
| ---------------------------------- | ------------------------------------------ |
| `proposal.md`                    | 功能目的、範圍與受影響的能力               |
| `specs/personal-library/spec.md` | 使用者可觀察到的行為與 WHEN／THEN 驗收情境 |
| `design.md`                      | Supabase 欄位、舊資料遷移與存取權限        |
| `tasks.md`                       | 可依序實作和驗收的工作清單                 |

**原因與做法**　一個 change 對應一個可以獨立驗收的成果。例如「當同 ISBN 有兩本藏書，將其中一本標記為已讀，另一筆維持原有狀態」。若審閱後要更改預設值，可使用 `$openspec-update-change add-reading-status` 更新相關文件。本專案也會依 [AGENTS.md](AGENTS.md) 載入分支技能，在 Git 有有效 HEAD 時建立與新 change 同名的本機分支。開始實作前，確認目前所在的分支。

### 階段 3｜依任務實作

```text
$openspec-apply-change add-reading-status
```

**原因與做法**　先建立 SQL 遷移與預設值，再接上介面，最後驗證資料遷移、實體複本與跨帳號存取。完成對應驗收後再勾選任務。若實作過程發現需求需要改動，用 `update-change` 更新受影響的規格、設計和任務，再接續 `apply-change`。

### 階段 4｜驗證文件與實際功能

```powershell
openspec.cmd status --change add-reading-status
openspec.cmd validate add-reading-status --strict
npm.cmd test
npm.cmd run build
```

| 檢查                               | 驗證範圍                                                |
| ---------------------------------- | ------------------------------------------------------- |
| `openspec.cmd status`            | 提案、規格、設計及任務等產出是否齊全                    |
| `openspec.cmd validate --strict` | OpenSpec 文件結構與驗證規則                             |
| `npm.cmd test`                   | 已加入自動測試的功能，目前包含 ISBN 驗證與轉換          |
| `npm.cmd run build`              | 前端正式建置是否成功                                    |
| 瀏覽器與 Supabase 驗收             | 逐條對照 WHEN／THEN，驗證使用者操作、資料變更與帳號隔離 |

**最佳做法**　把文件驗證、測試與實際驗收分開記錄。無法自動化的驗收（例如實體手機掃碼）記錄在對應 change 的任務中，寫明裝置、瀏覽器、日期與結果；未完成時保持未勾選，封存時列出。

### 階段 5｜同步與封存

```text
$openspec-archive-change add-reading-status
```

**原因與做法**　封存流程會比較增量規格與主規格，確認同步方式，再把 change 移到 `openspec/changes/archive/`。若需要提早更新主規格，可以先執行 `$openspec-sync-specs add-reading-status`。封存後，執行 `openspec.cmd validate --all --strict --no-interactive` 檢查主規格與進行中的變更。若有未完成任務，封存前明確確認並保留原有標記。

日常順序可採用 **讀主規格 → 提案 → 審閱 → 實作 → 驗收 → 封存**。[OpenSpec 工作流程](https://github.com/Fission-AI/OpenSpec/blob/main/docs/workflows.md) · [OpenSpec 指令說明](https://github.com/Fission-AI/OpenSpec/blob/main/docs/commands.md)

## 本機 E2E 與程式碼審查

開啟 Docker，再用 PowerShell 安裝瀏覽器並啟動獨立測試後端。E2E 會自動啟動 5174 埠的 Web App，測試用 Supabase 和 Mailpit 分別使用 55321 與 55324。應用程式的日常開發服務可同時運行。

```powershell
npm.cmd ci
npx.cmd --no-install playwright install chromium
npm.cmd run e2e:services -- start
npm.cmd run test:e2e
npm.cmd run e2e:services -- stop
```

測試涵蓋註冊確認、密碼重設、跨工作階段館藏、帳號隔離、ISBN 查詢、書目服務退路及合成條碼。失敗時可從 Playwright HTML 報告、截圖和 trace 排查。這些產物可能包含測試郵件連結和會話，已排除於 Git。

**實體手機驗收**　用手機開啟受信任的 HTTPS 網站，允許相機權限，掃描一本已收藏的書的封底。確認顯示正確 ISBN、複本和位置，再撤銷相機權限、改用手動輸入。將裝置、瀏覽器與結果記錄在對應的 change。合成相機測試只涵蓋瀏覽器解碼與介面流程。

**交付前審查**　OpenSpec 實作及測試完成後，依 [AGENTS.md](AGENTS.md) 載入專案的 `code-review` 技能。輸入這次變更的 Git 起點或已驗證的 merge-base，以及具體 delta spec 路徑，並將測試結果與 Standards／Spec 發現一起記錄。若修正阻擋問題，重跑相關測試和審查後再封存。

```powershell
npx.cmd --yes skills add https://github.com/mattpocock/skills --skill code-review --agent codex --copy --yes
```

上述安裝指令適用於需要重新安裝技能時。專案的鎖定檔記錄已安裝的來源版本。
