# 一元賀歲小卡訂購網站（大誠保險經紀人）

每年一頁，同一個 repo：

- https://evelynytliu.github.io/honesty_coincard/ — 歷年小卡列表
- https://evelynytliu.github.io/honesty_coincard/2027/ — 2027 羊年（三陽開泰、好運綿綿）
- https://evelynytliu.github.io/honesty_coincard/2026/ — 2026 馬年（金馬呈祥、馬上有錢）
- 各年後台：在該年網址後面加 `?page=admin`

## 結構

- `src/OrderPage.jsx`、`src/AdminOrders.jsx`：共用的訂購頁和後台
- `src/years/<年>/config.js`：該年的文案、截止時間、價格級距、卡片圖片
- `<年>/index.html`：該年的網址入口

## 資料

所有年份共用 Supabase 的 `cny_card_orders` 表，用訂單的 `created_at` 分年
（`config.season`，例如 2027 = 2026/6/1 ~ 2027/6/1）。
「手動加開」開關每年用不同的 key（`config.settingsKey`）。

## 新增一年

1. 複製 `src/years/2027/` 成新的年份資料夾，換圖片、改 `config.js`
   （`season`、`settingsKey`、`deadline` 都要改）
2. 複製 `2027/index.html` 成新年份，改標題和 script 路徑
3. 在 `src/years/index.js` 和 `vite.config.js` 加上新年份

## 部署

```
npm install
npm run deploy
```

會 build 並推到 `gh-pages` 分支（GitHub Pages）。
