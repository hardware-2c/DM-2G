# DM-2G 基礎架構規劃（草案 v0.1）

> 對應 Issue：[#7 規劃](../../issues/7)
> 狀態：**待四人確認**（依 [`AI_COLLAB_GUIDE.md`](../AI_COLLAB_GUIDE.md)，本文件經 PR 審核後才生效）
> 維護者：@RimuruTempest0417（AI 協助草擬，每一節需人工逐條確認，勿整段照收）
> 適用範圍：只講「骨架怎麼搭、誰負責哪塊」。產品功能細節仍在 #7 討論串收斂。

本文件把四個 issue 串成一條可執行路線：

| Issue | 內容 | 本文件對應章節 |
| --- | --- | --- |
| #7 | 規劃整體架構、框架 | 全篇（選型 → 目錄 → 資料 → 安全 → 分工） |
| #4 | 建立基礎框架 | §2 目錄結構、§3 導航、§8 M1 里程碑 |
| #6 | 連接後台資料庫 | §1.1 後端決策、§5 資料模型 |
| #5 | 美化 | §6 介面與互動規範、§8 M3 里程碑 |

---

## 1. 技術選型（含理由與被否決方案）

| 層 | 選擇 | 理由 | 否決了什麼、為什麼 |
| --- | --- | --- | --- |
| 前端框架 | **微信小程序原生**（WXML / WXSS / JS，基礎庫 `3.18.2`，已寫在 `project.config.json`） | 零建置步驟、除錯所見即所得、四人都是新手，出問題時錯誤訊息與官方文件對得上 | Taro / uni-app：多一層編譯，`npm` 建置與版本漂移會吃掉大量時間；本專案沒有跨端需求 |
| UI 元件 | **自建 `components/`**，不引入 UI 庫 | 4~6 個卡片類元件自己寫即可；避免 `npm` 建置流程與套件包體積 | Vant Weapp 等：好處是快，代價是「美化」issue（#5）會變成「改人家的樣式」，反而更難調 |
| 樣式 | 原生 WXSS + `rpx`，設計 token 集中在 `app.wxss`（顏色／間距／圓角／字級） | 一人改一處、全站一致；避免四人各自硬寫色碼 | 全域 CSS 變數在小程序可用，但 `app.wxss` 的 class 已足夠，降低心智負擔 |
| 狀態管理 | **不引入**（頁面 `data` + 一個 `utils/store.js` 輕量單例） | 專案規模小，`behaviors`/全域 store 套件增加理解成本 | MobX / Westore：目前沒有跨頁共享的複雜狀態 |
| 後端 | **見 §1.1，需先做一次 spike 才能定案** | 取決於本 AppID 是否支援雲開發，這點無法靠猜 | — |
| 版控與協作 | GitHub 雙軌 `main` / `develop` + 個人 `feat/<帳號>-xxx` 分支 | 已在 `AI_COLLAB_GUIDE.md` §1 規定 | 直接在 `main` 開發：明確禁止 |

### 1.1 後端決策（**決策點，需實測，不可假設**）

先確認一件客觀事實：**微信官方文件寫明「小程序測試號不支援雲開發」**（開發者工具裡「雲開發」按鈕會消失或變灰）。
判斷方法（1 分鐘）：用本專案的 AppID（`project.config.json` 內的 `appid`）在微信開發者工具開啟專案 → 看工具列上方 **「雲開發」** 按鈕是否可用且能建立環境。

- 按鈕可用 → 本 AppID 為正式小程序帳號 → 走 **路線 A**
- 按鈕反灰／消失 → 測試號 → 只能走 **路線 B**

| | **路線 A：微信雲開發（CloudBase）** | **路線 B：自建 API（Supabase / Neon + Vercel，或 Cloudflare Workers）** |
| --- | --- | --- |
| 前置條件 | 需正式 AppID；免網域、免備案 | 需 HTTPS 網域；**正式環境需 ICP 備案**，測試階段可勾「不校驗合法域名」在開發者工具與真機除錯模式跑 |
| 資料庫 | 內建（文檔型，含權限規則） | 內建（Postgres）；需自己寫 API 層 |
| 身分驗證 | `wx.login` → `openid` 直取，零設定 | 需把 `wx.login` 的 `code` 送到自家 API 換 `openid`（`jscode2session`，需 AppSecret） |
| 檔案儲存 | 內建雲儲存 | Supabase Storage / Vercel Blob |
| 營運成本 | 免費額度足夠校內專案 | 免費額度足夠，但多一層要顧（環境變數、CORS、部署） |
| 主要風險 | 測試號完全不可用；換 AppID 會影響所有雲端資料歸屬 | 備案門檻、跨域設定、Secret 管理不當會洩漏 |

**建議**：能開雲開發就走 A（自帶 DB／儲存／雲函數，且不需要域名備案，對「無大陸身分／無備案」的團隊最省事）；開不了就 B，且 API 一律走單一 `services/api.js` 介面層，日後換後端只改一個檔。

> ⚠️ 這個 spike 沒做完之前，**不要**開始寫資料相關程式碼（#6）。先把結論寫回 #7 留言。

---

## 2. 目錄結構（#4 建立基礎框架的驗收標準）

```text
DM-2G/
├─ miniprogram/                # 小程序本體
│  ├─ app.js                   # 全域啟動：初始化 store、登入流程
│  ├─ app.json                 # 頁面註冊、tabBar、視窗設定
│  ├─ app.wxss                 # 設計 token（顏色／間距／字級／圓角）
│  ├─ pages/
│  │  ├─ index/                # 首頁：卡片列表
│  │  ├─ detail/               # 卡片詳情
│  │  └─ profile/              # 我的：帳號與狀態
│  ├─ components/
│  │  ├─ card/                 # 卡片（唯一入口，禁止各頁自己刻一份）
│  │  ├─ empty/                # 空狀態
│  │  └─ loading/              # 骨架屏／載入中
│  ├─ services/
│  │  ├─ api.js                # 後端介面層：所有請求集中在這裡
│  │  └─ auth.js               # 登入／取得目前使用者
│  ├─ utils/
│  │  ├─ request.js            # 統一錯誤處理、逾時、重試
│  │  └─ format.js             # 日期、文字截斷
│  └─ assets/                  # 圖片（圖示優先 SVG/PNG，控制包體）
├─ docs/                       # 規劃與說明文件（本檔）
├─ .github/                    # Issue 模板、workflow、secret 掃描設定
├─ project.config.json         # 開發工具設定（含 appid，公開識別碼）
├─ AI_COLLAB_GUIDE.md
└─ SECURITY.md
```

**邊界規則**：`components/` 與 `utils/` 由框架負責人先立好骨架，其他人只新增不改人家的檔；跨模組需要改別人的檔案，先在 PR 討論。

---

## 3. 頁面與導航

| 頁面 | 路由 | 職責 | 資料來源 |
| --- | --- | --- | --- |
| 首頁 | `pages/index/index` | 卡片列表、下拉刷新、空狀態 | `services/api.js#listCards` |
| 詳情 | `pages/detail/detail?id=` | 單張卡片內容與操作 | `#getCard(id)` |
| 我的 | `pages/profile/profile` | 目前登入身分、登出、角色顯示 | `auth.getUser()` |

- tabBar 建議 2~3 個（首頁 / 我的），先少不多；**具體數量與名稱待 #7 討論確認**。
- 一律「頁面只負責渲染與互動，資料從 `services/` 拿」；頁面裡禁止直接寫 `wx.request`。

---

## 4. 互動與介面規範（給 #5 美化的前置約定）

- **可點元素必須有即時回饋**：`hover-class` 或 `:active` 的 `transform: scale(0.98)` + `opacity .85`，`transition: 120ms`；不要留「按了沒反應」的黏滯感。
- 留白用 8 的倍數（8 / 16 / 24 / 32rpx 對應設計 token），卡片圓角、陰影、間距全部引用 `app.wxss` 的 class，不寫死。
- **顏色未定案前不要自行選主色**：品牌色確認後統一寫進 `app.wxss` 的 token，再由 #5 全面套用。
- 文字：標題 34rpx/600、內文 28rpx、輔助說明 24rpx（`--muted` 色），行高 1.5。
- 動畫克制：只做進場淡入與點擊回饋，不做炫技轉場（低階機型掉幀會更難看）。

---

## 5. 資料模型（#6 連接後台資料庫）

命名一律 snake_case，時間一律存 `timestamp`（ISO 8601 字串或毫秒），不要存「本地時區格式字串」。

### `users`
| 欄位 | 型別 | 說明 |
| --- | --- | --- |
| `_id` | string | 主鍵（路線 A 自動生成） |
| `openid` | string | 微信唯一識別，**由後端取得，前端不可自行上報** |
| `nickname` | string | 顯示名稱（可空，需用戶同意才寫入） |
| `avatar_url` | string | 頭像（可空） |
| `role` | enum | `member` / `admin`，預設 `member` |
| `created_at` / `updated_at` | timestamp | 稽核用 |

### `cards`
| 欄位 | 型別 | 說明 |
| --- | --- | --- |
| `_id` | string | 主鍵 |
| `title` | string | 必填，1~40 字 |
| `summary` | string | 列表用摘要，≤80 字 |
| `cover_url` | string | 可空 |
| `owner_openid` | string | 建立者，**伺服器寫入，前端不可指定** |
| `status` | enum | `draft` / `published` / `archived` |
| `created_at` / `updated_at` | timestamp | |

索引：`cards(owner_openid)`、`cards(status, created_at desc)`；`users(openid)` 唯一。

**遷移規則**：任何欄位增減都要在 PR 說明「舊資料怎麼辦」，禁止只改前端就上。

---

## 6. 身分與權限

1. 登入：`wx.login` 取 `code` → 後端換 `openid` → 後端簽發 session（路線 B）或直接以 `openid` 認身分（路線 A）。
2. 前端**只**保存 `openid` 對應的公開資料，不保存任何密鑰。
3. 寫入一律由後端（雲函數 / API）補 `openid` 與時間戳；前端送來的 `owner_openid`、`role` 一律忽略。
4. `admin` 只能由後台或資料庫手動指定，前端不得提權。

---

## 7. 安全設計（呼應 `AI_COLLAB_GUIDE.md` §4）

| 風險 | 對策 |
| --- | --- |
| 機密進版控 | `AppSecret`、資料庫連線字串、雲函數金鑰**只放**環境變數或平台 Secret；`.env`、`project.private.config.json` 不進版控 |
| AppID 洩漏 | `appid` 是公開識別碼（等同 App 名稱），可出現在 `project.config.json`；但仍需讓 GitHub secret scanning 不再誤報 → 以 `.github/secret_scanning.yml` 排除該檔 |
| 前端可被改 | 所有權限判斷在後端；前端判斷只用來隱藏 UI |
| 資料外洩 | 資料庫規則／RLS：預設「只能讀自己的」，`status=published` 才對登入者開放 |
| 日誌洩漏 | 禁止 `console.log` 印 token、openid 全量、回應原文 |
| 依賴風險 | 目前無 npm 依賴；若日後引入，PR 必須說明用途與版本 |

---

## 8. 四人分工與里程碑

| 階段 | 產出 | 對應 Issue | 負責（`AI_COLLAB_GUIDE` §2） |
| --- | --- | --- | --- |
| M0 決策 spike | AppID 是否支援雲開發 → 後端路線定案（§1.1） | #7 | @RimuruTempest0417 |
| M1 基礎框架 | 目錄結構、`app.json` 頁面註冊、`services/` 空殼、`card` 元件、可跑的空白首頁 | #4 | 框架負責人（本文件 PR 確認後認領） |
| M2 資料接線 | §5 資料模型、登入流程、列表／詳情讀寫打通 | #6 | @RimuruTempest0417 |
| M3 美化 | §4 規範落地、token 化、空狀態與載入態 | #5 | @shimianyizhimiao |
| M4 驗收 | 真機跑主流程、PR 清單逐項勾、共識文件更新 | — | 全員 |

**每個階段都走同一條流程**：`feat/<帳號>-xxx` → PR → `develop`（需 2 位隊友核准）→ 發版時 PR → `main`（需 4 人核准）。詳見 `AI_COLLAB_GUIDE.md` §5 檢查清單。

---

## 9. 待決事項（請在 #7 留言表態，逐項打勾才進 M1）

- [ ] 本 AppID 是否支援雲開發？（實測結果：待填）
- [ ] 走路線 A 還是 B？
- [ ] tabBar 要幾個、分別叫什麼？
- [ ] 卡片要顯示哪些欄位？是否允許使用者自己新增卡片？
- [ ] 「多用戶線上帳號管理」是否需要角色（管理員／一般）？
- [ ] 品牌主色是什麼？（未定案前不選色）
- [ ] 四人分別認領哪些檔案／模組（對應 §8 與 §2 目錄）
