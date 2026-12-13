# DM-2G 基礎架構規劃（草案 v0.2）

> 對應 Issue：[#7 規劃](../../issues/7)
> 狀態：**後端選型已定案：不用微信雲開發**；其餘章節待四人確認
> v0.1 → v0.2：§1.1 由「雲開發 vs 自建」的決策矩陣，改為已定案的自建 API 架構
> 維護者：@RimuruTempest0417（AI 協助草擬，每一節需人工逐條確認）
> 適用範圍：只講「骨架怎麼搭、誰負責哪塊」。產品功能細節仍在 #7 討論串收斂。

| Issue | 內容 | 本文件對應章節 |
| --- | --- | --- |
| #7 | 規劃整體架構、框架 | 全篇 |
| #4 | 建立基礎框架 | §2 目錄結構、§3 導航、§9 M1 |
| #6 | 連接後台資料庫 | §1.1 後端架構、§5 資料模型 |
| #5 | 美化 | §4 介面規範、§9 M3 |

---

## 1. 技術選型

| 層 | 選擇 | 理由 | 否決了什麼 |
| --- | --- | --- | --- |
| 前端 | **微信小程序原生**（WXML / WXSS / JS，基礎庫 `3.18.2`） | 零建置、除錯直觀、錯誤訊息與官方文件對得上 | Taro / uni-app：多一層編譯，沒有跨端需求 |
| UI | **自建 `components/`**，不引入 UI 庫 | 4~6 個卡片類元件自己寫更快；避免 npm 建置與包體 | Vant Weapp：改別人的樣式比自寫更慢 |
| 樣式 | 原生 WXSS + `rpx`，設計 token 集中 `app.wxss` | 一人改一處、全站一致 | 各自硬寫色碼 |
| 狀態 | 不引入套件（頁面 `data` + `utils/store.js`） | 規模小 | MobX / Westore |
| 後端 | **自建 HTTP API：Vercel Serverless（Node）+ PostgreSQL** | 見 §1.1 | **微信雲開發**：已否決，理由見 §1.1 |
| 版控 | GitHub，`main` / `develop` + `feat/<帳號>-xxx` | 已有 `AI_COLLAB_GUIDE.md` §1 | 直接在 `main` 開發：禁止 |

### 1.1 後端架構（**已定案：不用微信雲開發**）

**決策**：不採用微信雲開發（CloudBase），改自建 HTTP API。

**為什麼不用微信雲**
1. **綁死平台**：資料、雲函數、儲存在微信側，日後想搬走要全部重寫；換 AppID 等於資料歸屬跟著換。
2. **測試號不可用**：微信官方文件明載「小程序測試號不支援雲開發」，開發環境會被卡。
3. **除錯差**：雲函數本機跑不起來，變成「改一行 → 上傳 → 等」；自建 API 可以本機 `curl` 打。

**要接受的代價**（團隊要知道，不是隱藏成本）
- 需要一個 **HTTPS 網域**；正式對外時微信要求請求域名已 **ICP 備案**。校內開發與測試可繞過：開發者工具勾「不校驗合法域名」，真機用開發版／體驗版開調試模式。
- 資料庫、部署、日誌分散在兩個平台（但都在免費額度內）。

**架構圖**

```text
微信小程序（原生）
  │  1. wx.login() → code
  ├──────────────► Vercel Serverless API ──► 微信 jscode2session（appid + AppSecret）
  │  2. code                        │            └─ 取得 openid
  │                                 ├──► PostgreSQL：users / cards / sessions
  │  3. Authorization: Bearer …     │
  ├──────────────► /api/cards …     │
  └──────────────► JSON ◄───────────┘
```

**技術細節**
- 執行環境：Vercel Serverless Functions（Node 20）。**API 路徑保持單段**（`/api/cards`、`/api/card?id=`），因為 Vercel 的 catch-all 只匹配一段，`/api/cards/123` 這種二段路由會在平台層 404。
- 資料庫存取：`@neondatabase/serverless`（HTTP driver）或 `pg` + **參數化 SQL**，不引入 ORM。Migration 放 `db/migrations/000x_*.sql`，依檔名順序手動執行。
- 身分：`wx.login` → `code` → `POST /api/login` → 後端用 `appid + AppSecret` 呼叫 `jscode2session` 換 `openid` → 後端建 `sessions` 列並回傳 32 bytes 隨機 token → 小程序 `wx.setStorageSync` 保存，之後帶 `Authorization: Bearer <token>`。**用可撤銷的 session token，不用 JWT**：登出／換裝置／踢人只要刪一列。
- 端點（第一版只要這 6 個）：`POST /api/login`、`GET /api/me`、`GET /api/cards`、`GET /api/card?id=`、`POST /api/cards`、`PATCH /api/card`。
- 環境變數（**只放 Vercel，不進 repo**）：`WX_APPID`、`WX_SECRET`、`DATABASE_URL`、`SESSION_TTL_HOURS`。
- 檔案／圖片：第一版不做上傳（卡片先純文字）；要做另開 issue，屆時選 Vercel Blob 或 Supabase Storage。

> 待確認（不影響開工）：資料庫用 **Neon**（預設）還是 **Supabase Postgres**——兩者都是 Postgres，差別只在連線方式與是否附帶 Storage，決定後只改 `db/` 的連線設定。

---

## 2. 目錄結構（#4 建立基礎框架的驗收標準）

```text
DM-2G/
├─ miniprogram/                # 小程序本體
│  ├─ app.js                   # 全域啟動：初始化 store、登入流程
│  ├─ app.json                 # 頁面註冊、tabBar、視窗設定
│  ├─ app.wxss                 # 設計 token（顏色／間距／字級／圓角）
│  ├─ pages/{index,detail,profile}/
│  ├─ components/{card,empty,loading}/
│  ├─ services/
│  │  ├─ api.js                # 後端介面層：所有 HTTP 集中在這裡
│  │  └─ auth.js               # 登入／取得目前使用者
│  ├─ utils/{request.js,format.js,store.js}
│  └─ assets/                  # 圖片（控制包體）
├─ api/                        # Vercel Serverless（後端）
│  ├─ login.js  me.js  cards.js  card.js
├─ db/
│  ├─ migrations/0001_init.sql
│  └─ README.md                # 怎麼跑 migration
├─ docs/ARCHITECTURE.md        # 本檔
├─ .github/                    # Issue 模板、workflow、secret 掃描設定
├─ project.config.json         # 開發工具設定（含 appid，公開識別碼）
├─ AI_COLLAB_GUIDE.md
└─ SECURITY.md
```

> ⚠️ 現況 `project.config.json` **沒有** `miniprogramRoot` 欄位（= 小程序根目錄就是 repo 根目錄）。要採用上面的 `miniprogram/` 子目錄，M1 必須**同時**在 `project.config.json` 加上 `"miniprogramRoot": "miniprogram/"`，否則開發者工具開啟專案會找不到 `app.json`（表現在畫面上就是一片空白 + 編譯失敗）。`project.private.config.json` 不用改。

**邊界規則**：`components/`、`utils/`、`api/` 由框架負責人先立骨架，其他人只新增不改人家的檔；跨模組需要改別人的檔案，先在 PR 討論。

---

## 3. 頁面與導航

| 頁面 | 路由 | 職責 | 資料來源 |
| --- | --- | --- | --- |
| 首頁 | `pages/index/index` | 卡片列表、下拉刷新、空狀態 | `services/api.js#listCards` |
| 詳情 | `pages/detail/detail?id=` | 單張卡片內容與操作 | `#getCard(id)` |
| 我的 | `pages/profile/profile` | 目前登入身分、登出、角色顯示 | `GET /api/me` |

- tabBar 建議 2 個（首頁／我的），先少不多；**具體數量與名稱待 #7 討論確認**。
- 一律「頁面只負責渲染與互動，資料從 `services/` 拿」；頁面裡禁止直接寫 `wx.request`。

---

## 4. 互動與介面規範（給 #5 美化的前置約定）

- **可點元素必須有即時回饋**：`hover-class` 或 `:active` 的 `transform: scale(0.98)` + `opacity .85`，`transition: 120ms`；不要留「按了沒反應」的黏滯感。
- 留白用 8 的倍數（8 / 16 / 24 / 32rpx 對應設計 token），圓角、陰影、間距全部引用 `app.wxss` 的 class，不寫死。
- **顏色未定案前不要自行選主色**：品牌色確認後統一寫進 token，再由 #5 全面套用。
- 文字：標題 34rpx/600、內文 28rpx、輔助說明 24rpx（`--muted` 色），行高 1.5。
- 動畫克制：只做進場淡入與點擊回饋，不做炫技轉場。

---

## 5. 資料模型（#6，PostgreSQL）

命名 snake_case；時間一律 `timestamptz`，不存「本地時區格式字串」。

```sql
-- db/migrations/0001_init.sql（草案，PR 討論後定稿）
create table users (
  id          bigserial primary key,
  openid      text not null unique,
  nickname    text,
  avatar_url  text,
  role        text not null default 'member' check (role in ('member','admin')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table cards (
  id          bigserial primary key,
  title       text not null check (char_length(title) between 1 and 40),
  summary     text check (char_length(summary) <= 80),
  cover_url   text,
  owner_id    bigint not null references users(id) on delete cascade,
  status      text not null default 'published' check (status in ('draft','published','archived')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index cards_owner_idx on cards(owner_id);
create index cards_status_created_idx on cards(status, created_at desc);

-- 只用來驗身分，不對外回傳
create table sessions (
  token       text primary key,
  user_id     bigint not null references users(id) on delete cascade,
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null
);
create index sessions_user_idx on sessions(user_id);
```

**規則**：`owner_id`、`role`、時間戳一律由 API 寫入，前端送來的一律忽略。欄位增減的 PR 必須說明「舊資料怎麼處理」。

---

## 6. 身分與權限

1. 前端只送 `code`（`POST /api/login`），**不碰 openid、不碰 AppSecret**。
2. 後端 `jscode2session` → `openid` → `users` upsert → 發隨機 token 存 `sessions` → 回 `{ token, user }`。
3. 之後每個請求帶 `Authorization: Bearer <token>`；後端以 `sessions.expires_at > now()` 驗證，失敗一律 401，前端清 storage 並回登入頁。
4. `admin` 只能由資料庫手動指定；API 不提供任何提權端點。

---

## 7. 安全設計（呼應 `AI_COLLAB_GUIDE.md` §4）

| 風險 | 對策 |
| --- | --- |
| 機密進版控 | `WX_SECRET`、`DATABASE_URL` 只放 Vercel 環境變數；`.env*` 不進 repo |
| AppSecret 外流 | 只在 `api/login` 使用，永不回傳、永不寫入 log |
| 前端可被改 | 所有權限判斷在 API；前端判斷只用來隱藏 UI |
| 越權讀取 | 查詢一律帶 `owner_id = 目前使用者`（`role='admin'` 例外），不接受前端傳 owner |
| SQL 注入 | 只用參數化查詢，禁止字串拼接 SQL |
| 濫用登入 | `/api/login` 節流：同一 openid／IP 每分鐘上限 |
| 日誌洩漏 | 不印 token、不印完整 openid；錯誤只回代碼 |
| AppID 掃描誤報 | `.github/secret_scanning.yml` 排除 `project.config.json`（AppID 是公開識別碼，見 PR #9） |

---

## 8. 與現有 rulesets 的關係（現況，不建議改動）

- `develop`：需 1 個核准、禁 force push、有新提交撤銷舊核准；另有 Copilot review、CodeQL、Code quality 檢查。
- `main`：需 2 個核准、禁刪除、禁 force push、要求 linear history、CodeQL 門檻更高。
- 兩個分支都不允許管理員繞過，四人一律走 PR，沒有例外。
- 核准數與其他規則屬 repo 設定，調整與否由團隊決定，不在本文件範圍。

---

## 9. 四人分工與里程碑

| 階段 | 產出 | 對應 Issue | 負責 |
| --- | --- | --- | --- |
| M0 API spike | 建資料庫 + 部署一支 `/api/health`（回 DB 時間）→ 證明路線可行 | #6 | @RimuruTempest0417 |
| M1 基礎框架 | §2 目錄、`app.json` 頁面註冊、`services/api.js` 空殼、`card` 元件、可跑的空白首頁 | #4 | 框架負責人（本 PR 確認後認領） |
| M2 資料接線 | §5 schema、`/api/login`、列表／詳情讀寫打通 | #6 | @RimuruTempest0417 |
| M3 美化 | §4 規範落地、token 化、空狀態與載入態 | #5 | @shimianyizhimiao |
| M4 驗收 | 真機跑主流程、PR 清單逐項勾 | — | 全員 |

**每個階段都走同一條流程**：`feat/<帳號>-xxx` → PR → `develop` → 發版時 PR → `main`（核准數見 §8）。

---

## 10. 待決事項（請在 #7 留言表態）

- [x] 後端：**不用微信雲開發，走自建 API**（已定案）
- [ ] 資料庫用 Neon 還是 Supabase Postgres？（都是 Postgres，預設 Neon）
- [ ] API 網域：先直接用 Vercel 指派的 `*.vercel.app` 開發，還是買／借一個網域？（正式對外才需要備案）
- [ ] tabBar 要幾個、分別叫什麼？
- [ ] 卡片要顯示哪些欄位？使用者可否自行新增卡片？
- [ ] 是否需要 `admin` 角色？
- [ ] 品牌主色是什麼？（未定案前不寫死顏色）
- [ ] 四人分別認領哪些檔案／模組（對應 §2 與 §9）
