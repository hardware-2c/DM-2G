# DM-2G 帳號、伺服器分類與後端架構

## 雲端資源

- **資料庫（Neon PostgreSQL 17）**：`gary-and-masahiro` 帳號（組織 `Rimuru` / `org-round-math-01162853`）下的 `dm-2g` 專案（`sweet-hat-10963335`，區域 `aws-ap-southeast-1`）。
- **HTTPS API 轉接層（Vercel Serverless）**：目標遷移至 `gary-and-masahiro` 團隊（`team_MZ0gCCAdZajz4ZrhonRfsrwL`）下的 `dm-2g` 專案（`prj_tuvEUEIOws1kUz5QDf3XtKctKaXE`，區域 `sin1`），目標位址 `https://dm-2g.vercel.app`。小程序透過 `miniprogram/utils/auth.js` 呼叫 API，前端不包含任何資料庫連線字串或金鑰。
  - **目前部署狀態**：舊 `mylearning` 帳號下的 `dm-2g-api` 已永久刪除（`list_projects` 確認 `count: 0`）。`gary-and-masahiro` 下的 `dm-2g` 已連結至 `RimuruTempest0417/dm-2g`（空範本），須由用戶在 Vercel Dashboard 改連 `hardware-2c/DM-2G`、Root Directory 設為 `server` 並確認關閉 Deployment Protection（SSO）。依 Hobby 方案限制：Production 追蹤 1 條分支（預設 `main`）、Preview 自動追蹤所有未指派分支（已新建並推送 `beta` 分支供 Preview 測試）、Development 僅供本機 CLI（Custom Environments 需 Pro）。

## 帳號與伺服器規則

| 帳號類型 | 建立方式 | 伺服器顯示 | 是否可更改 |
| --- | --- | --- | --- |
| 普通帳號（`normal`） | 玩家在登入面板切換「立即註冊」自行建立 | 首次登入必選：`Asia`、`Europe`、`America`、`TW,HK,MO` | **不可更改**（API 與 PostgreSQL 觸發器雙重鎖定） |
| 測試帳號（`test`） | 管理員透過腳本派發 | 固定顯示 `Develop`（跳過首次選服彈窗） | **不可更改**（API 回 403、觸發器拒絕變更） |

- 伺服器僅作帳號分類，所有帳號共用同一組資料庫綱要（`db/001_schema.sql`）。
- 遊戲「設定 → 帳號 → 帳號資訊」僅開發／測試帳號在帳號名稱後標註 `（beta）`，普通帳號不加註。
- 小程序「設定 → 帳號 → 使用者中心」會呼叫 `POST /api/portal-ticket` 取得 60 秒單次票券，並於 `pages/account/account` 透過 `<web-view>` 開啟 `${apiBase}/account#ticket=...`；若網路失敗或業務域名受限則自動切換複製網址降級卡片。
- 密碼採 Node `crypto.scryptSync` + 隨機 salt 雜湊與 `timingSafeEqual` 比對；登入階段 token 只在 `public.sessions` 儲存 SHA-256 雜湊值（有效期 30 天）。
- 未選服的普通帳號在開始頁按「取消」後仍會停在開始頁，但點擊「開始遊戲」或伺服器膠囊會再次彈出「伺服器清單」，必須確認選定才能進入遊戲頁。

## 帳號管理網頁與 API（`server/public/`、`db/003_account_center.sql`）

- 靜態網頁位於 `server/public/`（`index.html`、`account.css`、`account.js`），無外部 CDN、無第三方品牌字樣、無「已綁定帳號」區塊；`server/vercel.json` 已將 `/account` 與 `/account/*` 重寫至 `/index.html`。
- 四個分頁：`我的帳號`、`帳號資訊`（信箱綁定／更換、手機綁定／解除、普通帳號註銷申請）、`密碼及安全`（更新密碼、信任的裝置清單與撤銷）、`個人化推薦`（行銷訂閱管理與定向廣告開關）；另附 `中文(繁體)` / `简体中文` / `English` 語言切換與 DM-2G 使用條款／隱私政策／聯絡我們彈窗。
- 遷移檔 `db/003_account_center.sql` 已套用並驗證於 Neon `sweet-hat-10963335`：新增 `account_id_seq`、`users.account_id`/`email`/`phone`/`password_updated_at`/`marketing_subscribed`/`targeted_ads`、`sessions` 裝置欄位與 `portal_tickets` 表；既有帳號 `Rimuru`（`account_id: 100000001`, `uid: 800000001`）與 `失眠一只喵`（`account_id: 100000002`, `uid: 800000002`）完整保留。
- 新增端點（`server/api/*.js` 共 10 個 ≤ Vercel Hobby 12 上限）：
  - `GET` / `PATCH` / `POST /api/account`：查詢與更新信箱、手機、密碼、偏好設定、撤銷單一裝置、普通帳號註銷（開發帳號回 `403 TEST_ACCOUNT_PROTECTED`）。
  - `POST /api/portal-ticket`：小程序以 Bearer token 簽發 60 秒單次票券；網頁以票券原子交換 session token（重放回 `401 INVALID_TICKET`）。

## 9 位數伺服器 UID 規則

UID 改在**玩家首次進入遊戲建立角色**（呼叫 `POST /api/enter`）時才分配，與註冊或選服順序無關；首位數字代表伺服器，後 8 位依該服建角順序遞增（`1..99999999`，`NO CYCLE`）。`Develop`（前綴 `0`）顯示時會**隱藏前導零**，因此會少於 9 位數（例如 `1`、`2`）。

| 前綴 | 伺服器識別碼 | 範圍 | 備註 |
| --- | --- | --- | --- |
| `0` | `Develop` | `1..99999999` | 內部／測試帳號（顯示去除前導零） |
| `1` | `CN_Official` | `100000001..199999999` | 預留：中國大陸官服 |
| `5` | `CN_Channel` | `500000001..599999999` | 預留：中國大陸渠道服 |
| `6` | `America` | `600000001..699999999` | 美洲服（前端開放） |
| `7` | `Europe` | `700000001..799999999` | 歐洲服（前端開放） |
| `8` | `Asia` | `800000001..899999999` | 亞洲服（前端開放） |
| `9` | `TW,HK,MO` | `900000001..999999999` | 台港澳服（前端開放） |

- 前端「伺服器清單」目前維持 4 個國際服（`Asia`、`Europe`、`America`、`TW,HK,MO`），資料庫與 `SERVER_UID_PREFIX` 預留全部 7 服。
- 遷移檔 `db/002_server_uid_rules.sql` 已套用並驗證於 Neon `sweet-hat-10963335`：移除舊 `user_uid_seq`，建立 7 條 `uid_seq_*` 序列，並完整保留與依序重編既有兩名真實帳號（`Rimuru` → `800000001`、`失眠一只喵` → `800000002`、`uid_seq_asia` 為 `2`／`is_called = true`，其餘 6 條為 `1`／`is_called = false`）。

## 資料表（`db/001_schema.sql`）

- `public.users`：`id`（UUID）、`uid`（`BIGINT NULL UNIQUE`，首次進遊戲由 `public.allocate_server_uid(server_region)` 分配）、`username` / `username_lower`、`password_hash`、`account_type`（`normal` | `test`）、`server_region`（支援 7 服 CHECK）、`server_locked_at`、`character_created_at`（`TIMESTAMPTZ NULL`）、`user_data`（`JSONB`，預留給設定、訓練進度等用戶數據）、時間戳記。
- `public.sessions`：`token_hash`、`user_id`（外鍵串聯刪除）、`created_at`、`expires_at`。
- 7 條獨立序列：`uid_seq_develop`、`uid_seq_cn_official`、`uid_seq_cn_channel`、`uid_seq_america`、`uid_seq_europe`、`uid_seq_asia`、`uid_seq_tw_hk_mo`。
- 觸發器 `trg_users_server_immutable`：確保測試帳號固定 `Develop`、普通帳號一旦寫入 `server_region` 即永久鎖定，且 `uid` 一旦分配不可修改或清空（違規拋出 SQLSTATE `23514`）。

## API 端點（`server/api/*.js`）

| 方法 | 路徑 | 說明 |
| --- | --- | --- |
| `GET` | `/api/health` | 檢查 Neon 資料庫連線與延遲（區分 `503 DB_NOT_CONFIGURED` 與 `DB_UNREACHABLE`） |
| `POST` | `/api/register` | 建立普通帳號並回傳 `{ token, user }`（此時尚未選服、`uid` 為空） |
| `POST` | `/api/login` | 帳密登入並回傳 `{ token, user }` |
| `POST` | `/api/logout` | 刪除目前 session token |
| `GET` | `/api/me` | 以 Bearer token 取得最新帳號狀態 |
| `POST` | `/api/server` | 普通帳號首次選定伺服器（已鎖定回 409、測試帳號回 403、非法選項或普通帳號傳 `Develop` 回 400；此時仍未分配 `uid`） |
| `POST` | `/api/enter` | 首次進入遊戲建立角色並原子分配該服 `uid`（未登入 401、未選服 409 `SERVER_REQUIRED`、已有 UID 冪等回 `200 created: false`） |
| `GET` / `PATCH` | `/api/user-data` | 讀寫合併 `user_data`（白名單鍵：`settings`、`trainingDone`、`position`、`profile`，單次上限 32 KB） |

## 管理員派發 `Develop` 測試帳號

在本地提供 `DATABASE_URL`（或 `POSTGRES_URL`，可用環境變數或未進版控的 `server/.env`），執行：

```bash
node server/scripts/provision-test-account.mjs <username> <password>
```

若該測試帳號已存在且需要重設密碼，加上 `--reset-password`。腳本拒絕將既有的普通帳號改為測試帳號，建立後 `uid` 留空，將於首次進入遊戲建角時依 `Develop` 規則生成；腳本不會印出密碼或連線字串。

## 微信小程序真機注意事項

- 開發者工具可關閉合法域名校驗先測；正式或體驗版真機測試需在微信公眾平台後台的 `request 合法域名` 加入 `https://dm-2g.vercel.app`。
- Neon 免費方案閒置 5 分鐘會自動休眠，首次喚醒查詢約需 0.4–0.6 秒；額度用完會暫停到下個計費週期，資料不會刪除。
