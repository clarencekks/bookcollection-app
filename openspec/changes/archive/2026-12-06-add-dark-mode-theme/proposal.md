## Why

會員在低光環境使用藏書 App 時，需要能自行選擇較舒適的顯示主題。將偏好儲存至會員設定，讓同一帳號在不同瀏覽器或裝置登入時可沿用選擇。

## What Changes

- 在登入後的會員設定提供淺色與深色選項，套用至書庫及其操作介面。
- 將主題偏好存入個人會員設定，並在登入後載入。
- 尚未儲存偏好的會員沿用現有淺色主題。儲存失敗時顯示提示並保留原先主題。

## Capabilities

### New Capabilities

- `member-preferences` 定義會員偏好設定，本次涵蓋主題選擇、套用、儲存與帳號隔離。

### Modified Capabilities

## Impact

涉及 React 會員設定與根層主題、CSS 調色、Supabase 會員設定與權限遷移，以及既有 Playwright 驗證流程。
