# 書名與作者清單審查

比對 [personal-library 增量規格](specs/personal-library/spec.md)。

## 驗證

- Git 比對基準為 `d18a299b13b2d9a173d13a47b4fcac2b34984a39`，包含本次相關的未追蹤檔案。既存 E2E 工具及 OpenSpec profile 變更在此審查範圍之外。
- Playwright E2E 14 項、ISBN 單元測試 2 項，全部通過。正式建置及 OpenSpec 嚴格驗證通過。
- 依專案 code-review 技能執行 Standards 與 Spec 兩項審查，修正阻擋問題後再審查，兩項均無剩餘阻擋問題。

## Standards

已修正清單錯誤案例被 PostgREST 自動重試掩蓋的問題，並讓返回書庫時將鍵盤焦點移回清單入口。深連結登入測試可日後與共用登入 fixture 合併，同屬非阻擋改善。

## Spec

清單只顯示當前帳號館藏，保留複本，並涵蓋空清單、作者未填、錯誤重試、未登入入口及瀏覽器返回。複審無發現。
