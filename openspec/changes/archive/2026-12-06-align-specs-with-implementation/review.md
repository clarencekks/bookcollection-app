# 規格與實作對齊審查

比對 [account-auth](specs/account-auth/spec.md)、[personal-library](specs/personal-library/spec.md)、[isbn-lookup](specs/isbn-lookup/spec.md) 與 [development-quality-workflow](specs/development-quality-workflow/spec.md) 的增量規格。

## 驗證

- Git 比對基準為 `c9bca99`（本分支的起點）。本分支與 `main` 的 merge-base 是 `d18a299`，但它會把先前已提交的主題與清單功能也算進差異，所以改用 `c9bca99`。工作區內尚未提交、但不屬於本 change 的項目（兩個 change 的封存、`openspec/config.yaml`、主規格同步）排除在審查範圍之外，審查只涵蓋 `TECHNICAL_README.md`、四個 E2E 檔案與本 change 資料夾。
- 單元測試 2 項、Playwright E2E 23 項（先前 14 項、新增 9 項）全部通過。正式建置與 `openspec validate --strict` 通過。
- 依專案 code-review 技能執行 Standards 與 Spec 兩項審查，兩項均無阻擋問題。

## Standards

無違反文件化標準的項目，全部屬於判斷性意見。已處理：

- 以 `signInClient` 取代重複的登入程式碼。
- 書目競態測試改為等待路由處理完成並經兩個畫面更新，取代固定 500 ms 等待。
- 掃描測試改為等待相機畫面計數增加，取代固定 1500 ms 等待。

未處理（非阻擋）：

- `signInForm` 與 fixture 的 `logIn` 有重複的前三個步驟，註冊流程也與既有註冊測試相似。可日後抽到 `fixtures.js`。
- 清單排序測試使用 CSS 定位器，其餘測試以角色為主。
- `TECHNICAL_README.md` 列出目前的主規格名稱，新增 capability 時需要更新。

## Spec

四份增量規格與程式碼一致，包含 `supabase/config.toml` 的信箱驗證與密碼長度設定。`personal-library` 的 REMOVED／ADDED 拆分沒有遺失原有的 scenario：兩個隔離 scenario 原文保留，重設與登出由 `account-auth` 涵蓋。已處理：

- 「登出」補上重新整理後仍須登入的檢查。
- 「重設連結無效或已過期」補上重新申請入口的檢查。
- 新增 ISBN-10 輸入後儲存、顯示為 ISBN-13 並能以 ISBN-13 命中的測試。
- 「重設郵件服務暫時無法使用」的 scenario 改為「回應伺服器錯誤」，與程式碼一致。

已知限制（非阻擋，不在本 change 修正）：

- 重設郵件在沒有狀態碼的網路失敗時，畫面顯示與成功相同的提示。已寫入規格措辭，若要改善行為，另開 change。
- 非 ISBN 條碼的測試無法證明該條碼確實被解碼，只證明相機持續掃描且之後出示 ISBN 時可成功。分支 `scanner.jsx` 的「對準 ISBN 條碼」提示與相機開啟時相同，兩者在畫面上無法區分。
- 「依新增時間排列」未單獨涵蓋搜尋結果，搜尋以過濾保留原有排序。
- `account-auth` 在封存同步後才成為主規格，`TECHNICAL_README.md` 在那之前提到它是提前的。

## 未完成

- 任務 4.1（實體手機驗收）需要使用者以實體手機執行，保持未勾選，封存時必須列出。
