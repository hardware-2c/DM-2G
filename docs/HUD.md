# DM-2G 橫屏介面與換圖表

## 目前可以試甚麼

啟動過場會自動播放。未登入時顯示真實帳號登入面板，可切換「立即註冊」建立普通帳號或「忘記密碼」重設密碼（支援電子郵件驗證碼與管理員一次性重設碼）；普通帳號首次登入須在「伺服器清單」（`Asia`、`Europe`、`America`、`TW,HK,MO`）選擇伺服器且選定後無法更改。管理員派發的測試帳號會固定顯示 `Develop`，不彈選服視窗。已登入時開始頁「開始遊戲」下方會顯示目前伺服器膠囊。點安全區內的空白處切換至深藍入口，再點「點選進入」進入遊戲。設定和登出／選服視窗內的操作不會觸發轉頁。「設定 → 帳號 → 使用者中心」會以單次票券開啟 DM-2G 帳號管理網頁（若業務域名未就緒或連線失敗則提供複製網址於瀏覽器開啟）。

按住按鍵時，圖示、文字或按鍵底色會變成金色（`#D8C597`），放手或取消後復原。右側每一整列只用來切換隊員，沒有終結技按鍵。切換時沿用隊伍所在位置和朝向。攻擊、召喚各留一個空圓框，跑步鍵保留原圖。頭像和血條仍是示意，未接入戰鬥。未接入的入口會提示「尚未開放」，UID 會在首次點「點選進入」進入遊戲建立角色後依伺服器規則生成並顯示（`Develop` 隱藏前導零，未進遊戲建角／未登入顯示「—」）。右上角延遲顯示會每 5 秒呼叫 `/api/health?ping=1` 實測並顯示真實 RTT（`ms`）與三段訊號格（`<=120ms` 藍綠 3 格、`<=280ms` 黃 2 格、`>280ms` 紅 1 格；斷線或未測得時顯示「— ms」）。所有按鈕名稱皆透過 `utils/glossary.js` 的 `resolveUiLabel` 同步 `/admin` 人手維護的引用名詞（`lesson_catalog`、`tactical_training` 為顯式 `{{term:...}}` 引用，其餘按鈕於繁中完全相符時自動同步，未收錄則維持原字）。教學目錄的「下一頁」在本篇結束後會自動進到目前列表的下一條教學；啟動頁已移除左下角語言代號（仍於背景靜默識別）。

## 滑動搖桿與小地圖

按住左下搖桿往要走的方向拖，推得越遠走得越快，保持偏移便會繼續走。輕點不移動，推回中心或放手即停。另一隻手可同時切換隊員。小地圖沒有底圖，箭頭顯示位置和朝向；左上地名隨位置改變，不能點擊。

黃色場景目前是本機訓練場，並非正式關卡。從中庭出發，水平向左走進西營，或向右走近東哨守衛，即可檢查邊框：

| 顏色 | 角色狀態 |
| --- | --- |
| 白 | 一般區域，未受警戒 |
| 藍 | 位於安全區 |
| 黃橙 | 進入守衛警戒範圍，即將被發現 |
| 紅 | 已被守衛發現 |

`miniprogram/pages/game/field.js` 定義訓練場分區和守衛感知距離。搖桿或場景定位呼叫 `setPosition({ x, y })`，用同一組座標更新地名、箭頭和警戒框。訓練場兩軸範圍為 0–100，左上為原點。

## 紅點與角色圖示接口

- 紅點預設全關。資料層在項目新增、已讀或移除後，向 `miniprogram/utils/notices.js` 的 `publish(items)` 傳入**完整清單**。每項包含 `entry` 和布林值 `read`，例如 `{ entry: 'bag', read: false }`。同一入口仍有未讀就保留一個紅點，全部讀完才消失；空清單清除全部。支援七個捷徑、`menu`、`lesson`、`tasks`、`map`、`chat` 和 `status`。目前未接伺服器通知，不會虛構新項目。
- 在遊戲頁呼叫 `setActionIcons(id, { attack, summon })`，兩個欄位分別填本機透明 PNG 路徑。暫用角色 ID 為 `slot1` 至 `slot4`。每次設定取代該角色的整組圖示，省略的圖案留空；切換角色時自動換圖。也可直接在 `game.js` 的 `actionIcons` 按角色 ID 配置初始值。

## 換成團隊圖示

用同名、同尺寸的正方形透明 PNG 覆蓋原檔，重新編譯即可，不必改按鍵位置或另外畫按下版本。例如要換右上第 4 枚「指南」，只需替換 `miniprogram/assets/hud/guide.png`。單色圖示請留透明底及透明鏤空；按下時會依透明度上色。部分暫用圖示取自提供的參考截圖，對外發佈前請換成團隊原創或已獲授權素材。

| 位置（相對於 `miniprogram/assets/`） | 圖檔（按畫面順序） | 邊長 |
| --- | --- | ---: |
| `hud/` 左上選單、教學、任務、左下聊天 | `menu.png`、`lesson.png`、`tasks.png`、`chat.png` | 192 px |
| `hud/` 方向指針（原圖箭嘴朝下） | `pointer.png` | 192 px |
| `hud/` 舊底圖（不載入） | `minimap.png` | 384 px |
| `hud/` 右上捷徑（由左至右） | `store.png`、`events.png`、`warp.png`、`guide.png`、`bag.png`、`team.png`、`hero.png` | 192 px |
| `hud/` 隊員頭像（由上至下） | `slot1.png`、`slot2.png`、`slot3.png`、`slot4.png` | 256 px |
| `hud/` 舊終結技圖（不載入） | `burst1.png`、`burst2.png`、`burst3.png`、`burst4.png` | 192 px |
| `hud/` 隊員選中標記 | `active.png` | 192 px |
| `hud/` 可選召喚與攻擊圖（預設不載入） | `summon.png`、`attack.png` | 192 px |
| `hud/` 跑步 | `sprint.png` | 192 px |
| `icons/` 公告、登入、設定、意見回饋、登出 | `notice.png`、`login.png`、`settings.png`、`feedback.png`、`logout.png` | 144 px |
| `icons/` 返回、關閉登入、關閉設定 | `back.png`、`close-panel.png`、`close.png` | 144 px |
| `icons/` 聲音、語言、帳號 | `tab_sound.png`、`tab_lang.png`、`tab_account.png` | 256 px |
| `bag/` 背包 7 分類軸（由上至下，不含左下鈴鐺） | `tab_upgrade.png`、`tab_zhishu.png`、`tab_zaidao.png`、`tab_other.png`、`tab_consumable.png`、`tab_mission.png`、`tab_valuable.png` | 192 px |
| `bag/` 背包工具與貨幣圖示 | `trash.png`、`filter.png`、`sort.png`、`star.png`、`lock.png`、`currency_credit.png`、`currency_jade.png` | 192 px |

捷徑及隊員的順序在 `miniprogram/pages/game/game.js`。改圖不用改 `id`，它同時用於檔名和觸控識別。

## 驗收

在專案根目錄執行 `node --test`。WXML 測試預設使用 macOS 微信開發者工具一般版的 `wcc`，其他安裝位置可用 `WCC` 指定執行檔，未安裝時相關項目會標為跳過。

最後以手機左右兩個橫屏方向為準：確認公告、設定、意見回饋及登出共用同一中線；設定頁的叉維持在微信膠囊下方。遊戲頁的地名、小地圖與右上七枚捷徑移至頂部安全線，其中右上七枚捷徑會向左避開微信膠囊，訊號、狀態效果與隊員列則保持在微信膠囊下方；兩側文字、圖示及觸控區都避開靈動島。背景可鋪滿，前景邊距由 `miniprogram/utils/safe.js` 統一計算。

## 強制橫屏與全頁實時同步

- `miniprogram/app.json` 設定 `"resizable": false`、`window.pageOrientation: "landscape"` 與 `window.restartStrategy: "homePage"`，六個分頁（含 `pages/bag/bag` 與 `pages/account/account`）的 `.json` 皆顯式指定 `"pageOrientation": "landscape"`。
- 遊戲樣式統一改用 `vmin` / `vmax`（橫屏時與 `vh` / `vw` 等值），並於 `miniprogram/app.wxss` 加入 `@media (orientation: portrait)` 90° 旋轉鎖定；`safe.js` 在收到微信重置瞬間的異常直屏尺寸時會折算為橫屏邏輯邊距，透過 `watchSafeArea` 監聽 `wx.onWindowResize` 並於 `[120, 350, 700]` ms 有限重量度，搖桿拖動亦自動對應旋轉座標。
- `app.js` 啟動／切回前景、`main`／`game`／`lesson`／`bag` 駐留前景期間皆會透過 `gameData.startLiveSync()` 每 5 秒以 `_t` 防快取同步 `/api/game-data`（內容相同不重複重繪，伺服器空陣列／空獎勵與已刪除名詞如實反映，不退回寫死備援），並同步呼叫 `/api/me`（帶 `_t`）更新帳號 UID、語系與訓練進度；離頁時自動停止輪詢與監聽。

## 遊戲內背包頁（`miniprogram/pages/bag/`）與無滑動直接切頁

- **遊戲內無滑動直接切換**：`utils/game-state.js` 透過 `wx.redirectTo` 在 `game`／`lesson`／`bag` 之間直接切換（不播放推入／滑出動畫），並於記憶體保留座標、朝向、目前隊員與角色技能圖示；遊戲開始前（`login`／`main`／`account`）維持既有轉頁方式，且每次進入遊戲或登出時重置狀態。
- 由遊戲頁右上「背包」捷徑開啟（含防連點保護與安全返回原隊員位置）；採橫屏分欄版面（背景滿版、前景 `.safe-frame` 避開膠囊與靈動島）。
- 左側垂直圖示分類軸依序顯示 **7 個道具細分**：`養成素材`、`智樞`（綁定 `{{term:term_sys_001}}`）、`載道`、`其他素材`、`消耗品`、`任務`、`貴重物`，**不含左下角鈴鐺／隨寵分頁**。
- 中央為 7 欄可捲動網格與各分頁底部工具列（篩選圓鈕、排序方式／升降冪切換、`銷毀`／`批次疊影`／`分解`／`生效中消耗品`）；右側顯示稀有度漸層展示橫幅、**即時同步的道具屬性標籤**（`可直接使用`、`可升級`、`使用後返還 XX ×N`）、說明、物件編號／持有上限、取得途徑與對應按鈕（`消耗品` 支援本機收藏星標切換並持久化至 `dm2g_bag_favorites`）。尚未接入伺服器背包存檔的動作（`使用`、`升級`、`銷毀`、`強化`、`詳情`、`批次疊影`、`分解`、`+`）皆誠實顯示「尚未開放」。
- 道具名稱、細分異動、屬性、新增與刪除會隨 `/api/game-data` 的 `glossaryFull`／`glossaryMeta` 即時同步更新。
