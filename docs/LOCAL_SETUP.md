# 本機設定（每人做一次）

> 為什麼要這樣做：`project.config.json` 會進版控，裡面的 `appid` 會出現在公開的 GitHub。所以 repo 裡這個欄位是空的，**appid 只存在每個人本機**的 `project.private.config.json`（已被 `.gitignore` 忽略），四人填**同一個值**。
>
> 依據微信官方文件：`project.private.config.json` 的設定優先級高於 `project.config.json`。

## 步驟

1. 取最新的 `develop` 後，複製範本：
   ```bash
   cp project.private.config.example.json project.private.config.json
   ```
2. 打開 `project.private.config.json`，把 `"appid": ""` 填成**團隊共用的 appid**（向組長拿；不要在 issue／PR／commit 裡貼）。
3. 用微信開發者工具開啟專案 → **詳情 → 基本信息** 確認 AppID 正確、不是遊客模式。
4. 讓 git 忽略這個檔的本機改動：
   ```bash
   git update-index --skip-worktree project.config.json
   ```

## 為什麼需要第 4 步（實測）

微信開發者工具**會**把 appid 寫回 `project.config.json`（本機檔案），即使 private 檔裡已經有 appid 也一樣——實測在清空後數十秒內就被寫回。若不處理，`git status` 會一直顯示這個檔被改動，很容易手滑 commit 出去。

`--skip-worktree` 讓 git 不再理會這個檔的本機改動，開發者工具照常寫、commit 不會帶上 appid。

要還原（例如上游改了這個檔、`git pull` 衝突時）：
```bash
git update-index --no-skip-worktree project.config.json
git checkout -- project.config.json
```

## 規則

- `project.private.config.json` **永不提交**（已在 `.gitignore`）。
- 提交前若看到 `project.config.json` 出現在 diff 裡，代表 skip-worktree 沒設或已被還原 —— **不要 commit**。
- `AppSecret` 不屬於前端專案：只放後端（Vercel）環境變數 `WX_SECRET`。
- 目前 repo 的 `project.config.json` 是 `"appid": ""`；如果你看到別的長相，代表你本機被工具改過了。
