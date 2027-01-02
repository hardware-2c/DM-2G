# DM-2G 帳號、伺服器分類與後端架構

## 雲端資源

- **資料庫（Neon PostgreSQL 17）**：`gary-and-masahiro` 帳號（組織 `Rimuru` / `org-round-math-01162853`）下的 `dm-2g` 專案（`sweet-hat-10963335`，區域 `aws-ap-southeast-1`）。
- **HTTPS API 轉接層（Vercel Serverless）**：正式目標位址為 `https://dm-2g.vercel.app`（`main`），歸屬 `gary-and-masahiro` 團隊（`team_MZ0gCCAdZajz4ZrhonRfsrwL`）下的 `dm-2g` 專案（`prj_tuvEUEIOws1kUz5QDf3XtKctKaXE`，區域 `sin1`）。目前開發階段小程序 `miniprogram/utils/auth.js` 暫將 `DEFAULT_API_BASE` 指向 `develop`（Preview）`https://dm-2g-git-develop-rimuru0417tempest-9362.vercel.app`（對應 Neon `preview/develop` `br-small-sound-br321lki`），待全部功能完成並合入 `main` 後切回 `PROD_API_BASE`；前端不包含任何資料庫連線字串或金鑰。
  - **分支與部署策略**：舊 `mylearning` 帳號下的 `dm-2g-api` 已永久刪除（`list_projects` 確認 `count: 0`）。`gary-and-masahiro` 下的 `dm-2g` 已改連至 `hardware-2c/DM-2G`。**`beta` 分支已從本機與遠端刪除**：依 Hobby 方案限制，Production Branch 維持追蹤 `main`、Preview 改為追蹤 `develop`（請於 Vercel Dashboard 確認 Root Directory 設為 `server`、Preview Branch 規則與關閉 SSO 保護、設定 `DATABASE_URL` 及可選 `ADMIN_ACCESS_KEY`），Development 僅供本機 CLI（Custom Environments 需 Pro）。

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

- 靜態網頁位於 `server/public/`（`index.html`、`account.css`、`account.js`），無外部 CDN、無第三方品牌字樣、無「已綁定帳號」區塊；`server/vercel.json` 已將 `/account` 與 `/account/*` 重寫至 `/index.html`。未登入時右上角顯示「登入」按鈕並隱藏帳號選單／登出；登入後才顯示右上選單與「登出」。
- 四個分頁：`我的帳號`、`帳號資訊`（信箱綁定／更換、手機綁定／解除、普通帳號註銷申請）、`密碼及安全`（更新密碼、信任的裝置清單與撤銷）、`個人化推薦`（行銷訂閱管理與定向廣告開關）；另附 `中文(繁體)` / `简体中文` / `English` 語言切換與 DM-2G 使用條款／隱私政策／聯絡我們彈窗。
- 遷移檔 `db/003_account_center.sql` 已套用並驗證於 Neon `sweet-hat-10963335`：新增 `account_id_seq`、`users.account_id`/`email`/`phone`/`password_updated_at`/`marketing_subscribed`/`targeted_ads`、`sessions` 裝置欄位與 `portal_tickets` 表；既有帳號 `Rimuru`（`account_id: 100000001`, `uid: 800000001`）與 `失眠一只喵`（`account_id: 100000002`, `uid: 800000002`）完整保留。
- 新增端點（`server/api/*.js` 共 10 個 ≤ Vercel Hobby 12 上限）：
  - `GET` / `PATCH` / `POST /api/account`：查詢與更新信箱、手機、密碼、偏好設定、撤銷單一裝置、普通帳號註銷（開發帳號回 `403 TEST_ACCOUNT_PROTECTED`）。
  - `POST /api/portal-ticket`：小程序以 Bearer token 簽發 60 秒單次票券；網頁以票券原子交換 session token（重放回 `401 INVALID_TICKET`）。

## 忘記密碼雙軌重設機制（`db/007_password_reset.sql`、`server/lib/mail.js`）

- **資料表 `public.password_reset_codes`**：已套用至全部 5 條活躍 Neon 分支（`main`、`preview/develop`、`preview/chore/miniprogram-develop-preview`、`preview/feat/miniprogram-login`、`vercel-dev`）。欄位含 `user_id`、`code_hash`（SHA-256 雜湊，不存明碼）、`channel`（`email` | `admin`）、`attempts`、`max_attempts`（預設 5 次，錯滿立即作廢）、`issued_by`、`expires_at`、`consumed_at`。
- **電子郵件自助重設（`channel='email'`）**：
  - 呼叫 `POST /api/account` `{ action: 'requestPasswordReset', account }`（接受使用者名稱或已綁定信箱；登入端點 `POST /api/login` 亦已支援以已綁定信箱登入）。
  - `server/lib/mail.js` 優先支援 **B 方案 SMTP（`nodemailer`）**：已於 Vercel 寫入加密環境變數 `SMTP_USER`、`SMTP_PASS`（自動去除 Google 16 碼應用程式密碼空白）與 `MAIL_FROM`（`@gmail.com` 自動預設 `smtp.gmail.com:465` SSL），覆蓋 `production`／`preview`／`development`；並維持原有 Resend HTTP API 向下相容。未設定時誠實回傳 `503 MAIL_NOT_CONFIGURED`，`/admin` 亦回報 `mailMode`（`smtp` / `resend` / `none`）。
  - 查無帳號或未綁定信箱統一回傳 `200` 且不寄信、不洩漏帳號存在性；重設成功後原子消費驗證碼並撤銷該帳號全部既有 `sessions` 與 `portal_tickets`。
- **管理員簽發一次性重設碼（`channel='admin'`）**：
  - 管理員可於 `/admin`「密碼重設」分頁（呼叫 `POST /api/admin` `{ entity: 'accountReset', action: 'issue', account }`）為未綁定信箱帳號或開發測試帳號簽發 8 碼一次性重設碼（`XXXX-XXXX`，15 分鐘有效）。
  - 簽發操作不改變 `cms_meta.content_version`（永久維持 `1`），異動紀錄僅記摘要不含明碼重設碼；使用者於小程序登入面板或 `/account`「忘記密碼」輸入該重設碼與新密碼即可完成重設。
- **端點數量**：沿用 `server/api/account.js` 與 `server/api/admin.js`，`server/api/*.js` 維持 **12/12**（Vercel Hobby 上限）。

## 不公開管理員後台與四語引用名詞同步（`server/public/admin.*`、`db/004_admin_cms.sql`、`db/005_cms_glossary_and_lessons.sql`、`db/006_cms_final_content.sql`）

- 靜態頁面位於 `server/public/admin.html`、`admin.css`、`admin.js`，`server/vercel.json` 將 `/admin` 與 `/admin/*` 重寫至 `/admin.html`，並對 `/admin*`（含 `.js`/`.css`）與 `/api/admin` 加上 `X-Robots-Tag: noindex, nofollow, noarchive` 與 `Cache-Control: no-store`（`/account*` 靜態檔亦設 `Cache-Control: no-store`）；`server/public/robots.txt` 封鎖搜尋引擎爬取 `/admin`、`/admin.html` 與 `/api/admin`。帳號中心與小程序皆不放任何 `/admin` 連結。
  - **側欄與資料庫版本**：側欄固定顯示 `v1.0`，且所有 Neon 分支的 `public.cms_meta.content_version` 永遠保持 `1`（`v1`）；每次後台編輯更新 `updated_at` 並寫入 `cms_audit_logs`，客戶端透過完整回應摘要即時同步。
  - **穩定分支 Preview 網址**：`https://dm-2g-git-develop-rimuru0417tempest-9362.vercel.app/admin`（與 `/account`），會自動追蹤最新 `develop` 部署，避免停留在舊版固定 deployment URL。
- **管理員權限、0 開頭 9 位 ID 與測試服規則（`db/010_admin_ids_and_beta_routing.sql`）**：`public.users.is_admin` 預設 `FALSE`；透過 `node server/scripts/set-admin.mjs <username> [--revoke]` 設定（升格時呼叫 `public.promote_user_to_admin(p_username_lower)`，撤銷時僅將 `is_admin` 設回 `FALSE`）。資料庫約束 `users_admin_beta_rules` 確保所有管理員皆鎖定為 `account_type = 'test'`、`server_region = 'Develop'`，且帳號中心 ID（由 `public.admin_account_id_seq` 分配）與遊戲 UID（由 `public.uid_seq_develop` 分配）皆為 9 位 0 開頭保留前導零（`Rimuru` → `000000001` / `000000001`、`shimianyizhimiao` → `000000002` / `000000002`）。若 Vercel 環境變數有設定 `ADMIN_ACCESS_KEY`，`/api/admin` 會額外以 `crypto.timingSafeEqual` 驗證 `X-Admin-Key`。
- **管理員動態內測最新版導流**：`public.cms_meta.internal_api_base` 存放目前指定的內測最新版純 HTTPS 網域（可於 `/admin`「內測連線」分頁即時更新或清除覆寫，亦支援 `INTERNAL_API_BASE` 環境變數作備援；更新不改變 `content_version = 1`）。`POST /api/login` 與 `GET /api/me` **僅對管理員**回傳 `internalApiBase`；微信小程序偵測管理員登入時會自動改連該內測端點重新登入、撤銷入口暫時 session、並將後續 API／遊戲資料／帳號中心／延遲探測切換至內測端點（連線失敗絕不靜默降級，會清除 session 並明確報錯）；登出時將 `/api/logout` 送往內測端點並清除 `dm2g_admin_api_base`，還原一般預設端點。若後台更新了內測網址，`GET /api/me` 同步檢查到不一致時會清除舊 session 並提示重新登入切換至最新版。
- **遷移檔與全量遷移原則（`db/004`–`db/009`）**：`004` 與 `005` 僅維護結構與約束（不內嵌舊種子，重跑不會復活已刪除項目）；`006` 封裝最終精簡版內容（**222** 組引用名詞＝既有 12 組＋`附表35：物件列表.md` 匯入 210 組道具、4 篇教學 `T001`–`T004`、1 個戰術訓練 `F001` 且 `rewards: []`、卡池與活動為空；若 `cms_audit_logs` 已有後台編修紀錄則整份略過，不覆寫人手修改）；`008` 新增 `sub_category` 與 `chk_glossary_sub_category`；`009` 為冪等 `DO $mig$` 遷移，新增 `public.glossary_terms.item_props`（JSONB）與 `chk_glossary_item_props` 約束，並初始化 210 項道具屬性至全部 5 條活躍 Neon 分支。資料庫遷移採**全量遷移原則**：每次結構或內容變動皆同步至全部活躍 Neon 分支（`main`、`preview/develop`、PR preview 分支、`vercel-dev` 與既有功能預覽分支），並以 MD5 驗證一致性與 `content_version = 1`，與小程序離線備援（`miniprogram/utils/glossary.js`、`miniprogram/pages/lesson/content.js`）逐欄一致。原暫存 `docs/DM-2G-教學填寫表.xlsx` 已匯入並刪除。
- **「引用名詞」與「道具管理」分離、側欄滾動修正與道具屬性**：後台左側選單將 **道具（210 筆）** 從 **引用名詞（12 筆）** 獨立拆分為「道具管理」分頁（底層仍共用 `public.glossary_terms`，維持 `{{term:item_xxx}}` 解析、全域鍵值唯一與 `409 TERM_IN_USE` 刪除保護，含被其他道具設為「使用後返還」目標時的保護）；並修正 `.admin-shell`（改用 `overflow-x: clip` 取代 `hidden`＋桌面側欄底色延伸）與 `.sidebar`（`position: sticky; align-self: flex-start; height: 100dvh; overflow-y: auto`），確保向下滾動時左側黑底選單始終完整貼合至視窗底部。新增項目僅繁體中文（`zh`）必填，鍵值由系統自動生成且建立後唯讀。
  - **「引用名詞」5 分類**：`system`（系統・藍）、`battle`（戰鬥・紅）、`story`（劇情・紫）、`adventure`（冒險・綠）、`general`（一般・灰藍）。
  - **「道具管理」7 細分＋3 項屬性**：`upgrade_material`（養成素材 24）、`zhishu`（智樞 0）、`zaidao`（載道 1）、`other_material`（其他素材 34）、`consumable`（消耗品 131）、`mission`（任務 1）、`valuable`（貴重物 19）；每項道具支援設定 `canDirectUse`（**可直接使用**）、`canUpgrade`（**可升級**）與 `returnOnUse`（**使用後返還指定物件／名詞與數量**）。
  所有教學、戰術訓練、卡池與活動模板皆可使用 `{{term:<key>}}` 引用名詞與道具，並統一以全形 `［］` 標記橙色重點（保留原文 `【】`）；修改後 `/api/game-data?lang=zh|cn|en|pt`（同步回傳 `glossaryMeta`，含 `category`／`subCategory`／`itemProps`／`note`）與小程序 `miniprogram/utils/glossary.js`＋`game-data.js` 會立即自動同步更新所有引用處與背包頁面。遊戲介面按鈕（`game`／`lesson`／`main`／`bag`）亦透過 `resolveUiLabel` 同步引用人手維護的名詞（`lesson_catalog`、`tactical_training`、`term_sys_001`、`item_1`、`item_2` 為顯式綁定並納入後台 `CLIENT_UI_TERM_REFS` 引用統計；其餘按鈕僅在繁中完全相符時動態替換）。若嘗試刪除仍被其他內容、道具返還或遊戲介面引用的項目，API 回傳 `409 TERM_IN_USE` 並列出 `references`。
- **API 總數剛好 12/12（Vercel Hobby 上限）**：新增公開唯讀 `GET /api/game-data` 與受保護管理端點 `GET` / `POST` / `PATCH /api/admin`。
- **小程序語言設定**：`miniprogram/pages/main/main.js` 的遊戲語言已擴充至 4 語（`繁體中文`、`简体中文`、`English`、`Português`），切換時同步更新 `game-data.js` 並即時重解析 `pages/lesson/lesson.js`。

## 9 位數伺服器 UID 規則

UID 改在**玩家首次進入遊戲建立角色**（呼叫 `POST /api/enter`）時才分配，與註冊或選服順序無關；首位數字代表伺服器，後 8 位依該服建角順序遞增（`1..99999999`，`NO CYCLE`）。`Develop`（前綴 `0`）顯示與回傳時皆**保留前導零**補齊為 9 位數（例如 `000000001`、`000000002`）。

| 前綴 | 伺服器識別碼 | 範圍 | 備註 |
| --- | --- | --- | --- |
| `0` | `Develop` | `1..99999999` | 內部／管理員／測試帳號（9 位數保留前導零，如 `000000001`） |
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
| `GET` | `/api/health` | 檢查 Neon 資料庫連線與延遲（區分 `503 DB_NOT_CONFIGURED` 與 `DB_UNREACHABLE`）；加上 `?ping=1` 時走輕量 RTT 探測（不喚醒 Neon，回 `200 { ok, mode: 'ping', serverTime }` 並帶 `Cache-Control: no-store`），供遊戲頁右上角即時延遲顯示 |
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

- 開發者工具可關閉合法域名校驗先測；目前暫連 `develop`（Preview）期間，若真機測試未開啟調試模式需在微信公眾平台後台的 `request 合法域名` 加入 `https://dm-2g-git-develop-rimuru0417tempest-9362.vercel.app`；日後切回正式站後改用 `https://dm-2g.vercel.app`。
- Neon 免費方案閒置 5 分鐘會自動休眠，首次喚醒查詢約需 0.4–0.6 秒；額度用完會暫停到下個計費週期，資料不會刪除。
