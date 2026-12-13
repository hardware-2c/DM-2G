# DM-2G · 家務提醒器

一個「家務清單 + 定時提醒 + 完成統計」的微信小程序，配一個放在清潔工具旁邊的小提醒器。

> 家務常常不是不會做，而是**忘了要做、或忘了自己做過沒有**。小程序負責記錄與統計，硬件負責在對的時間、對的地點真的吵你一下。

## 為什麼需要硬件

微信訂閱消息是**一次性**的——用戶不重新授權，就收不到第二次提醒。所以「到點一定要提醒你」這件事只能靠硬件：放在掃把／清潔工具旁，到點亮燈出聲，按一下就是打卡。

小程序本身**完全可以獨立使用**；硬件只是疊加，不會成為單點故障。

## 架構

```
微信小程序（原生 WXML/WXSS/JS）
        │  HTTPS + Bearer token
        ▼
Vercel Serverless API（Node）        ◄── 硬件每 60s 輪詢
        │  @neondatabase/serverless
        ▼
Neon Postgres（users / devices / chores / chore_logs / sessions）
```

技術決定與理由見 `docs/ARCHITECTURE.md`；產品規格見 `docs/SPEC.md`；設計規範見 `docs/DESIGN.md`。

## 目錄

```
miniprogram/          小程序本體（app.js / app.json / app.wxss + pages/）
  pages/today/        今日到期清單（首頁）
  pages/chores/       家務管理
  pages/profile/      我的：裝置配對、統計
  components/         共用元件（card / empty / loading）
  services/           api.js（所有 HTTP）、auth.js
  utils/              request.js（統一帶 token）、format.js、store.js
api/                  Vercel Serverless：login / me / chores / stats / device/*
db/migrations/        Neon Postgres migration（依檔名順序執行）
docs/                 架構、規格、設計規範、本機設定
```

## 本機執行

1. 裝微信開發者工具，`導入專案` 選這個資料夾。
2. 依 `docs/LOCAL_SETUP.md` 建立 `project.private.config.json` 並填入 AppID（AppID 不進版控）。
3. 開發階段在開發者工具勾選「不校驗合法域名」，才能連 `*.vercel.app`。
4. 後端環境變數（只放 Vercel，不進 repo）：`WX_APPID`、`WX_SECRET`、`DATABASE_URL`。

## 協作

分支與 PR 規則見 `AI_COLLAB_GUIDE.md`：`feat/<帳號>-xxx` → PR → `develop`；發版才 PR → `main`。

| 範圍 | 負責 |
| --- | --- |
| 架構、登入、資料庫、API | @RimuruTempest0417 |
| 介面、設計規範、美化 | @shimianyizhimiao |
| 待認領（見看板） | @daniellei0087 |

任務與進度在 [專案看板](https://github.com/orgs/hardware-2c/projects/1) 追蹤。
