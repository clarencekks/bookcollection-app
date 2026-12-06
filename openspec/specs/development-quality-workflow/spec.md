# development-quality-workflow Specification

## Purpose

讓開發者能在獨立的開發環境重複驗證藏書應用的核心流程，並以一致的變更基準與規格交付程式碼審查結果，作為 OpenSpec 封存前的驗收依據。

## Requirements

### Requirement: 可重複執行的本機 E2E
專案 SHALL 提供單一且有文件說明的本機 E2E 入口。測試 SHALL 使用與日常開發服務分離的獨立本機測試後端與測試資料，並以執行結果區分通過、失敗及無法啟動。每個 capability 中使用者可觀察的 scenario SHALL 由 E2E 驗證，或標示為手動驗收。失敗輸出 SHALL 能指出對應情境與診斷產物。

#### Scenario: 本機環境可用
- **WHEN** 開發者啟動獨立測試後端並執行 E2E 入口
- **THEN** 測試以瀏覽器走過各 capability 的 scenario，並回報各情境結果

#### Scenario: 與日常開發並行
- **WHEN** 日常開發用的網站與後端正在執行，開發者同時執行 E2E
- **THEN** E2E 使用自己的網站埠與測試後端，不讀寫日常開發的資料

#### Scenario: 測試環境缺少必要服務
- **WHEN** 測試設定不完整、指向非本機或非測試用後端，或測試服務無法啟動
- **THEN** 入口回報具體原因並以非零狀態結束

#### Scenario: 新增 capability scenario
- **WHEN** 一個 change 新增或修改使用者可觀察的 scenario
- **THEN** 該 change 加入對應的 E2E，或在 change 中記錄改以手動驗收的理由

### Requirement: 館藏隔離與 ISBN 回歸驗證
端對端流程 SHALL 驗證帳號資料隔離、ISBN 標準化與複本、外部書目帶入與失敗退路。驗證紀錄 SHALL 清楚標示模擬相機與實體手機驗收結果。

#### Scenario: 兩個帳號及匿名請求
- **WHEN** 測試建立兩個獨立帳號且其中一個已有館藏
- **THEN** 驗證其他帳號及匿名使用者無法讀寫該館藏，並確認擁有者可以正常操作

#### Scenario: ISBN 查詢及書目退路
- **WHEN** 測試輸入等價 ISBN、無效 ISBN，或模擬書目服務命中、無結果及故障
- **THEN** 驗證複本與位置正確顯示、無效資料被拒絕，以及使用者仍能手動新增並保留已填資料

#### Scenario: 相機驗證
- **WHEN** 測試使用合成條碼串流或模擬相機權限遭拒
- **THEN** 驗證掃描或手動替代流程，並將實體手機驗收另行標記

### Requirement: OpenSpec 交付前審查
專案 SHALL 提供安裝指定審查技能的流程，並在有實作差異的 OpenSpec 變更完成驗證後、封存前執行程式碼審查。審查 SHALL 使用可解析的 Git 基準與明確的 OpenSpec 規格，回報程式碼慣例和規格符合性。審查範圍 SHALL 限於該 change 的差異。

#### Scenario: 差異與規格可用
- **WHEN** 提供 Git 比對基準、實作差異及對應規格
- **THEN** 審查交付記錄包含基準、規格路徑、測試結果及兩類審查發現，並標明阻擋問題的處置狀態

#### Scenario: 審查前提缺失
- **WHEN** 技能不可用、Git 基準或規格缺失，或審查沒有涵蓋實作差異
- **THEN** 回報缺失並將審查標為未完成，讓交付者知道仍需補做什麼

#### Scenario: 差異混有其他 change
- **WHEN** 比對基準與目前版本之間包含其他 change 的實作
- **THEN** 審查改用只涵蓋本 change 的基準，或在記錄中明列並排除不屬於本 change 的差異

### Requirement: 手動驗收追蹤
無法以自動化測試完整驗證的驗收（例如實體手機相機掃碼）SHALL 記錄在對應 change 的任務中，並寫明裝置、瀏覽器、日期與結果。未完成的手動驗收 SHALL 保持未勾選，並在封存時明確告知。

#### Scenario: 完成實體手機驗收
- **WHEN** 開發者以實體手機透過受信任的 HTTPS 網址完成掃碼驗收
- **THEN** 對應任務記錄裝置、瀏覽器、日期與各項結果後才勾選

#### Scenario: 封存時仍有未完成的手動驗收
- **WHEN** change 封存時仍有未勾選的手動驗收任務
- **THEN** 封存摘要列出該項目，並保留未勾選狀態供後續追蹤
