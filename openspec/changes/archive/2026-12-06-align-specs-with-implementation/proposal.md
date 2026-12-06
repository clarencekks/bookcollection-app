## Why

主規格是新 change 判斷現有行為的依據，但目前有多項已實作並經 E2E 驗證的行為沒有寫入規格，例如信箱驗證後才能登入、書目帶入不覆寫使用者輸入、掃描後釋放相機。`TECHNICAL_README.md` 宣稱搜尋可比對 ISBN，與實作及規格不符。`development-quality-workflow` 仍描述「使用開發環境」，實際上 E2E 使用獨立測試後端；它還逐項列出 E2E 流程，每加一個功能就會過時。實體手機驗收也一直沒有完成。這些落差會讓下一個 change 從錯誤的前提出發，所以要在功能繼續增加之前先對齊。

## What Changes

- 從 `personal-library` 拆出帳號認證，成為獨立的 `account-auth` capability，並補上信箱驗證、密碼長度、重設郵件不揭露帳號是否存在、無效或過期的重設連結，以及同一瀏覽器切換帳號等 scenario。`personal-library` 只保留書庫的帳號隔離。
- `personal-library` 補上封面網址格式、ISBN 格式錯誤的提示，以及書庫與清單「依新增時間由新到舊」的排列順序。
- `isbn-lookup` 補上：以 ISBN-10 儲存後可用 ISBN-13 命中、書目回應不覆寫使用者已修改的欄位、ISBN 改變後忽略舊的回應，以及結束掃描時釋放相機。
- `development-quality-workflow` 改為描述獨立的 E2E 測試後端；E2E 涵蓋範圍改成以 capability scenario 為準，不再逐項列出流程；新增手動驗收（實體手機）的追蹤要求；審查範圍限定在單一 change 的差異。
- 修正 `TECHNICAL_README.md` 中搜尋比對 ISBN 的描述。搜尋行為維持比對書名、作者與位置，ISBN 仍走專用的查詢流程。
- 為新寫入規格但尚無自動驗證的 scenario 補上 E2E，並完成並記錄長期未完成的實體手機驗收。

應用程式行為不改變，沒有 **BREAKING** 變更。

## Capabilities

### New Capabilities

- `account-auth`：電子郵件帳號的註冊與信箱驗證、登入、登出、重設密碼，以及切換帳號時的畫面隔離。

### Modified Capabilities

- `personal-library`：原「個人帳號與書庫隔離」移除帳號認證機制，只保留書庫存取隔離；維護藏書補上封面網址與 ISBN 的驗證；新增藏書排列順序的需求。
- `isbn-lookup`：補上 ISBN 等價儲存、書目帶入不覆寫使用者輸入，以及相機釋放的 scenario。
- `development-quality-workflow`：改寫 E2E 環境與涵蓋範圍的需求，新增手動驗收追蹤，並限定審查範圍。

## Impact

- 規格：新增 `openspec/specs/account-auth/`，修改三份既有主規格。
- 文件：`TECHNICAL_README.md` 的搜尋描述與 capability 說明。
- 測試：在既有 Playwright E2E 加入案例，沿用現有獨立測試後端與帳號 fixture。
- 不涉及資料庫遷移、RLS、Express API 或外部服務的變更。
- 實體手機驗收需要使用者以受信任 HTTPS 網址和實機執行。
