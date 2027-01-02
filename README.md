# Blog

Astro 靜態部落格，部署在 Cloudflare Workers。

## 寫文章

在 `src/content/posts` 新增 `.md` 或 `.mdx`，格式見 `_hello.md`（底線開頭的檔案不會出現在網站上）。

### 留言通知

有人留言時用 [Resend](https://resend.com) 寄信通知站長。在 Cloudflare 的 Worker「blog」→ Settings → Variables and Secrets 加兩個 Secret，少一個就不會寄：

- `RESEND_API_KEY`：Resend 的 API key，權限選 Sending access 就夠。
- `NOTIFY_EMAIL`：收信的信箱，要和註冊 Resend 的信箱相同。

### 升級

`package.json` 的 `twikoo` 和 `worker/twikoo/build.sh` 的版本要一起改，再執行 `bash worker/twikoo/build.sh`（需要 Node 26 以上）。

### 分享預覽圖

貼連結到 LINE 或社群時的圖在建置時自動產生，文章不用另外設定。文章裡的圖會排成斜放的圖牆，直式、橫式、方形都可以；只有一兩張時放大，沒有圖時改用內文。樣子在 `src/lib/og.ts` 改。
