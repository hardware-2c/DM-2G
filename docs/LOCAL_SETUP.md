# 本機設定（每人做一次）

> 為什麼要這樣做：`project.config.json` 會進版控，所以裡面的 `appid` 全世界都看得到。我們把 `appid` 移到 `project.private.config.json`（已被 `.gitignore` 忽略），**四人填同一個 appid**，但這個值不會出現在 GitHub。
>
> 依據微信官方文件：`project.private.config.json` 中的設定優先級高於 `project.config.json`；只要 private 檔內有 `appid` 欄位，之後在開發者工具改 appid 只會寫回 private 檔，不會污染 `project.config.json`。

## 步驟

1. 從最新的 `develop` 取程式碼後，複製範本：
   ```bash
   cp project.private.config.example.json project.private.config.json
   ```
2. 打開 `project.private.config.json`，把 `"appid": ""` 填成**團隊共用的 appid**（向組長拿，不要在 GitHub issue／PR／commit 裡貼）。
3. 用微信開發者工具開啟專案 → **詳情 → 基本信息** 確認 AppID 正確、沒有顯示「遊客模式」。
4. 之後在開發者工具改任何設定（編譯熱重載、不校驗合法域名等），都會寫進這個本機檔，不會進版控。

## 規則

- `project.private.config.json` **永不提交**（已在 `.gitignore`）。
- 如果哪天 `git status` 出現 `project.config.json` 被改動（appid 被寫回來），**不要 commit**，先確認你的 private 檔裡有 `appid` 欄位。
- `AppSecret` 不屬於前端專案：只放在後端（Vercel）環境變數 `WX_SECRET`。
  