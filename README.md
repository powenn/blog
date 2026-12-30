# Blog

Astro 靜態部落格，部署在 Cloudflare Workers。

## 本機開發

需要 Node 22.23.4 以上。

```bash
npm install
npm run dev       # http://localhost:4321，看得到草稿
npm run preview   # 建置後用 Cloudflare 的環境預覽
```

## 上線前要改的地方

1. `src/config.ts`：`url`、`title`、`description`、`author`
2. `src/pages/about.astro`：自我介紹
3. `wrangler.jsonc`：`name`（Worker 名稱）

## 寫文章

在 `src/content/posts` 新增 `.md` 或 `.mdx`，格式見 `_hello.md`（底線開頭的檔案不會出現在網站上）。

## 部署

1. 推上 GitHub：

   ```bash
   git init -b main
   git add .
   git commit -m "Initial commit"
   git remote add origin git@github.com:<帳號>/<repo>.git
   git push -u origin main
   ```

2. 在 Cloudflare 後台的 Workers & Pages 建立新的 Worker，選擇匯入 GitHub repo。
   - Build command：`npm run build`
   - Deploy command：`npx wrangler deploy`
   - Worker 名稱要和 `wrangler.jsonc` 的 `name` 相同

之後每次 push 到 `main` 都會自動部署。也可以在本機執行 `npm run deploy` 直接部署。

綁定自己的網域後，記得把 `src/config.ts` 的 `url` 改成新網址。

## 留言（Twikoo）

任何人都能留言，無需登入。留言存在 Cloudflare D1，後端在 `worker/`，和部落格一起部署。

### 在本機試

`npm run dev` 沒有留言後端，要用 `npm run preview`。本機的留言存在 `.wrangler/`，不會上傳。

想試管理功能，先在專案根目錄建立 `.dev.vars`：

```
TWIKOO_ADMIN_PASSWORD=本機用的密碼
```

### 上線

1. 照上面「部署」的步驟部署，資料庫會自動建立
2. 設定管理密碼，選一個長的：

   ```bash
   npx wrangler secret put TWIKOO_ADMIN_PASSWORD
   ```

3. 到任一篇文章的留言區，按齒輪登入

沒做第 2 步也能留言，只是沒有人能登入管理。密碼只能用這個指令換，管理面板裡改的不會生效。

### 垃圾留言

預設每個 IP 和全站都是 10 分鐘約 10 則。不夠的話，在管理面板的「反垃圾」：

- 要驗證碼：到 Cloudflare 後台建立 Turnstile，把 Site Key 和 Secret Key 填進去，`CAPTCHA_PROVIDER` 選 Turnstile
- 要先審核再公開：`AKISMET_KEY` 填 `MANUAL_REVIEW`

### 新留言通知

SMTP 不能用。信件要走 Resend、SendGrid 或 MailChannels，在管理面板的「郵件通知」設定。

### 升級

`package.json` 的 `twikoo` 和 `worker/twikoo/build.sh` 的版本要一起改，再執行 `bash worker/twikoo/build.sh`（需要 Node 26 以上）。
