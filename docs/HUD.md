# DM-2G 橫屏介面與換圖表

## 目前可以試甚麼

啟動過場會自動播放。先按「進入遊戲」模擬登入，不用輸入帳密。已登入時會直接顯示「開始遊戲」。點安全區內的空白處切換至深藍入口，再點「點選進入」進入遊戲。設定和登出視窗內的操作不會觸發轉頁。

按住按鍵時，圖示、文字或按鍵底色會變成金色（`#D8C597`），放手或取消後復原。右側每一整列只用來切換隊員，沒有終結技按鍵。切換時沿用隊伍所在位置和朝向。攻擊、召喚各留一個空圓框，跑步鍵保留原圖。頭像和血條仍是示意，未接入戰鬥或存檔。未接入的入口會提示「尚未開放」，UID 和延遲以「—」表示。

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

捷徑及隊員的順序在 `miniprogram/pages/game/game.js`。改圖不用改 `id`，它同時用於檔名和觸控識別。

## 驗收

在專案根目錄執行 `node --test`。WXML 測試預設使用 macOS 微信開發者工具一般版的 `wcc`，其他安裝位置可用 `WCC` 指定執行檔，未安裝時相關項目會標為跳過。

最後以手機左右兩個橫屏方向為準：確認公告、設定、意見回饋及登出共用同一中線；查看設定的叉、地名、小地圖和右上捷徑是否都在微信膠囊下方，兩側文字、圖示及觸控區都避開靈動島。背景可鋪滿，前景邊距由 `miniprogram/utils/safe.js` 統一計算。
