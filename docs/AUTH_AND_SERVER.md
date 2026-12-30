# DM-2G 帳號、伺服器分類與後端架構

## 雲端資源

- **資料庫（Neon PostgreSQL 17）**：`gary-and-masahiro` 帳號（組織 `Rimuru` / `org-round-math-01162853`）下的 `dm-2g` 專案（`sweet-hat-10963335`，區域 `aws-ap-southeast-1`）。
- **HTTPS API 轉接層（Vercel Serverless）**：`dm-2g-api` 專案（區域 `sin1`），正式位址 `https://dm-2g-api.vercel.app`。小程序透過 `miniprogram/utils/auth.js` 呼叫 API，前端不包含任何資料庫連線字串或金鑰。

## 帳號與伺服器規則

| 帳號類型 | 建立方式 | 伺服器顯示 | 是否可更改 |
| --- | --- | --- | --- |
| 普通帳號（`normal`） | 玩家在登入面板切換「立即註冊」自行建立 | 首次登入必選：`Asia`、`Europe`、`America`、`TW,HK,MO` | **不可更改**（API 與 PostgreSQL 觸發器雙重鎖定） |
| 測試帳號（`test`） | 管理員透過腳本派發 | 固定顯示 `Develop`（跳過首次選服彈窗） | **不可更改**（API 回 403、觸發器拒絕變更） |

- 伺服器僅作帳號分類，所有帳號共用同一組資料庫綱要（`db/001_schema.sql`）。
- 密碼採 Node `crypto.scryptSync` + 隨機 salt 雜湊與 `timingSafeEqual` 比對；登入階段 token 只在 `public.sessions` 儲存 SHA-256 雜湊值（有效期 30 天）。
- 未選服的普通帳號在開始頁按「取消」後仍會停在開始頁，但點擊「開始遊戲」或伺服器膠囊會再次彈出「伺服器清單」，必須確認選定才能進入遊戲頁。

## 資料表（`db/001_schema.sql`）

- `public.users`：`id`（UUID）、`uid`（自 `100000001` 遞增的 `BIGINT`）、`username` / `username_lower`、`password_hash`、`account_type`（`normal` | `test`）、`server_region`、`server_locked_at`、`user_data`（`JSONB`，預留給設定、訓練進度等用戶數據）、時間戳記。
- `public.sessions`：`token_hash`、`user_id`（外鍵串聯刪除）、`created_at`、`expires_at`。
- 觸發器 `trg_users_server_immutable`：確保測試帳號固定 `Develop`、普通帳號一旦寫入 `server_region` 即永久鎖定（違規拋出 SQLSTATE `23514`）。

## API 端點（`server/api/*.js`）

| 方法 | 路徑 | 說明 |
| --- | --- | --- |
| `GET` | `/api/health` | 檢查 Neon 資料庫連線與延遲 |
| `POST` | `/api/register` | 建立普通帳號並回傳 `{ token, user }` |
| `POST` | `/api/login` | 帳密登入並回傳 `{ token, user }` |
| `POST` | `/api/logout` | 刪除目前 session token |
| `GET` | `/api/me` | 以 Bearer token 取得最新帳號狀態 |
| `POST` | `/api/server` | 普通帳號首次選定伺服器（已鎖定回 409、測試帳號回 403、非法選項或普通帳號傳 `Develop` 回 400） |
| `GET` / `PATCH` | `/api/user-data` | 讀寫合併 `user_data`（白名單鍵：`settings`、`trainingDone`、`position`、`profile`，單次上限 32 KB） |

## 管理員派發 `Develop` 測試帳號

在本地提供 `DATABASE_URL`（可用環境變數或未進版控的 `server/.env`），執行：

```bash
node server/scripts/provision-test-account.mjs <username> <password>
```

若該測試帳號已存在且需要重設密碼，加上 `--reset-password`。腳本拒絕將既有的普通帳號改為測試帳號，且不會印出密碼或連線字串。

## 微信小程序真機注意事項

- 開發者工具可關閉合法域名校驗先測；正式或體驗版真機測試需在微信公眾平台後台的 `request 合法域名` 加入 `https://dm-2g-api.vercel.app`。
- Neon 免費方案閒置 5 分鐘會自動休眠，首次喚醒查詢約需 0.4–0.6 秒；額度用完會暫停到下個計費週期，資料不會刪除。
