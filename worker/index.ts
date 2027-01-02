// 留言後端（Twikoo），和部落格放在同一個 Worker。其他網址照常交給靜態檔案。
import { waitUntil } from 'cloudflare:workers';
import { createHash, randomUUID } from 'node:crypto';
import { COMMENTS_API, SITE } from '../src/config';
import { notifyOwner, type Comment, type NotifyEnv } from './notify';
import { D1Database, createCloudflareFunc } from './twikoo/server.js';

interface Env extends NotifyEnv {
  ASSETS: { fetch(request: Request): Promise<Response> };
  DB: object;
  /** 管理密碼。用 `npx wrangler secret put TWIKOO_ADMIN_PASSWORD` 設定 */
  TWIKOO_ADMIN_PASSWORD?: string;
}

/** 預設值。在留言區的管理面板存過設定後，以管理面板為準 */
const DEFAULTS = {
  SITE_NAME: SITE.title,
  SITE_URL: SITE.url,
  MASTER_TAG: '作者',
  COMMENT_PLACEHOLDER: '無需登入',
  // 留言前面顯示文件圖示，不用頭像。指到自己的網域，信箱的雜湊就不會送到別的網站
  GRAVATAR_CDN: new URL(SITE.url).host,
  DISPLAYED_FIELDS: 'nick,mail',
  REQUIRED_FIELDS: 'nick',
  SHOW_IMAGE: 'false',
  SHOW_EMOTION: 'false',
  SHOW_UA: 'false',
  SHOW_REGION: 'false',
  HIGHLIGHT: 'false',
};

const md5 = (text: string) => createHash('md5').update(text).digest('hex');

type Handler = (request: Request, env: Env, ctx: unknown) => Promise<Response>;
let handler: Handler | undefined;

function createComments(env: Env): Handler {
  // Twikoo 原本讓第一個打開管理面板的人設定密碼，這裡改成只認 secret。
  // 沒設定時用猜不到的亂數，誰都登入不了。
  // 瀏覽器會先把密碼做一次 md5 再送來，所以這裡要做兩次。
  const ADMIN_PASS = md5(md5(env.TWIKOO_ADMIN_PASSWORD || randomUUID()));
  class Database extends D1Database {
    async getConfig() {
      return { ...DEFAULTS, ...(await super.getConfig()), ADMIN_PASS };
    }
    async addComment(data: Comment) {
      const comment = await super.addComment({ ...data, avatar: `${SITE.url}/favicon.svg` });
      // 登入管理面板後留的言，uid 就是管理權杖，自己留的言不用通知
      if (md5(data.uid ?? '') !== ADMIN_PASS) waitUntil(notifyOwner(env, comment));
      return comment;
    }
  }
  return createCloudflareFunc({ database: new Database(env.DB) });
}

export default {
  async fetch(request: Request, env: Env, ctx: unknown) {
    if (new URL(request.url).pathname !== COMMENTS_API) return env.ASSETS.fetch(request);
    handler ??= createComments(env);
    return handler(request, env, ctx);
  },
};
