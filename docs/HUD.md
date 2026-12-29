# DM-2G 橫屏介面與換圖表

## 目前可以試甚麼

啟動過場會自動播放。先按「進入遊戲」模擬登入，不用輸入帳密。已登入時會直接顯示「開始遊戲」。點安全區內的空白處切換至深藍入口，再點「點選進入」進入遊戲。設定和登出視窗內的操作不會觸發轉頁。

按住按鍵時，圖示、文字或按鍵底色會變成金色（`#D8C597`），放手或取消後復原。點右側隊員可切換選中標記，與旁邊的終結技按鍵分開。小地圖、頭像、血條、召喚點數和黃色場景是版面示意，沒有接入戰鬥或存檔。未接入的入口會提示「尚未開放」，UID 和延遲以「—」表示。

## 換成團隊圖示

用同名、同尺寸的正方形透明 PNG 覆蓋原檔，重新編譯即可，不必改按鍵位置或另外畫按下版本。例如要換右上第 4 枚「指南」，只需替換 `miniprogram/assets/hud/guide.png`。單色圖示請留透明底及透明鏤空；按下時會依透明度上色。部分暫用圖示取自提供的參考截圖，對外發佈前請換成團隊原創或已獲授權素材。

| 位置（相對於 `miniprogram/assets/`） | 圖檔（按畫面順序） | 邊長 |
| --- | --- | ---: |
| `hud/` 左上選單、教學、任務、左下聊天 | `menu.png`、`lesson.png`、`tasks.png`、`chat.png` | 192 px |
| `hud/` 小地圖底圖、方向指針 | `minimap.png`、`pointer.png` | 384、192 px |
| `hud/` 右上捷徑（由左至右） | `store.png`、`events.png`、`warp.png`、`guide.png`、`bag.png`、`team.png`、`hero.png` | 192 px |
| `hud/` 隊員頭像（由上至下） | `slot1.png`、`slot2.png`、`slot3.png`、`slot4.png` | 256 px |
| `hud/` 隊員終結技（由上至下） | `burst1.png`、`burst2.png`、`burst3.png`、`burst4.png` | 192 px |
| `hud/` 隊員選中標記與攻擊鍵下方的小圖示共用，換圖會同時改動兩處 | `active.png` | 192 px |
| `hud/` 右下召喚、攻擊、跑步 | `summon.png`、`attack.png`、`sprint.png` | 192 px |
| `icons/` 公告、登入、設定、意見回饋、登出 | `notice.png`、`login.png`、`settings.png`、`feedback.png`、`logout.png` | 144 px |
| `icons/` 返回、關閉登入、關閉設定 | `back.png`、`close-panel.png`、`close.png` | 144 px |
| `icons/` 聲音、語言、帳號 | `tab_sound.png`、`tab_lang.png`、`tab_account.png` | 256 px |

地名、捷徑及隊員的順序在 `miniprogram/pages/game/game.js`。改圖不用改 `id`，它同時用於檔名和觸控識別。

## 驗收

在專案根目錄執行 `node --test`。WXML 測試預設使用 macOS 微信開發者工具一般版的 `wcc`，其他安裝位置可用 `WCC` 指定執行檔，未安裝時相關項目會標為跳過。

最後以手機左右兩個橫屏方向為準：確認公告、設定、意見回饋及登出共用同一中線；查看設定的叉、地名、小地圖和右上捷徑是否都在微信膠囊下方，兩側文字、圖示及觸控區都避開靈動島。背景可鋪滿，前景邊距由 `miniprogram/utils/safe.js` 統一計算。
