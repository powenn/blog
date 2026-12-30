# Powen's blog

用 [Astro](https://astro.build/) 做的部落格，放在 Cloudflare Workers：<https://blog.powenn.workers.dev>

## 本機執行

需要 Node 22.23.4 以上。

```bash
npm install
npm run dev       # 看得到草稿，沒有留言
npm run preview   # 和正式網站一樣，有留言
```

## 寫文章

在 `src/content/posts` 新增 `.md`，格式參考 `_hello.md`。

## 部署

推到 `main` 就會自動部署，也可以執行 `npm run deploy`。

留言用 [Twikoo](https://twikoo.js.org/)，管理密碼這樣設定：

```bash
npx wrangler secret put TWIKOO_ADMIN_PASSWORD
```
