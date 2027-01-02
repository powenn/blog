# Blog

Astro 靜態部落格，部署在 Cloudflare Workers。

## 寫文章

在 `src/content/posts` 新增 `.md` 或 `.mdx`，格式見 `_hello.md`（底線開頭的檔案不會出現在網站上）。

### 升級

`package.json` 的 `twikoo` 和 `worker/twikoo/build.sh` 的版本要一起改，再執行 `bash worker/twikoo/build.sh`（需要 Node 26 以上）。

### 分享預覽圖

貼連結到 LINE 或社群時的圖在建置時自動產生，文章不用另外設定。圖上是標題、日期，和封面圖（沒設 `cover` 就用內文第一張圖）。樣子在 `src/lib/og.ts` 改。
