// 有新留言時寄信通知站長，用 Resend 的 API 寄。
// 沒有自己的網域時，Resend 只能寄到註冊 Resend 用的那個信箱，所以 NOTIFY_EMAIL 要填同一個。
import { SITE } from '../src/config';

export interface NotifyEnv {
  /** 兩個都用 secret 設定，少一個就不寄 */
  RESEND_API_KEY?: string;
  NOTIFY_EMAIL?: string;
}

export interface Comment {
  _id?: string;
  nick?: string;
  mail?: string;
  /** 清理過的 HTML */
  comment?: string;
  url?: string;
  /** 留言者的權杖 */
  uid?: string;
}

const ENTITIES: Record<string, string> = { lt: '<', gt: '>', quot: '"', '#39': "'", nbsp: ' ', amp: '&' };

const toText = (html: string) =>
  html
    .replace(/<img\b[^>]*>/gi, '[圖片]')
    .replace(/<br\s*\/?>|<\/(p|div|li|pre|blockquote|h[1-6])>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&(lt|gt|quot|#39|nbsp|amp);/g, (_, name: string) => ENTITIES[name])
    .replace(/\n{3,}/g, '\n\n')
    .trim();

/** 寄不出去只記錄，不影響留言 */
export async function notifyOwner(env: NotifyEnv, comment: Comment): Promise<void> {
  if (!env.RESEND_API_KEY || !env.NOTIFY_EMAIL) return;
  const nick = (comment.nick || '匿名').replace(/\s+/g, ' ').slice(0, 50);
  // url 是瀏覽器送來的，只取路徑，連結一定指到自己的網站
  const link = new URL(SITE.url);
  link.pathname = (comment.url || '/').split(/[?#]/)[0];
  if (comment._id) link.hash = comment._id;
  const text = [
    `${nick}${comment.mail ? `（${comment.mail}）` : ''} 留言：`,
    toText(comment.comment || '').slice(0, 5000),
    `查看留言：${link}`,
  ].join('\n\n');

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: `${SITE.title} <onboarding@resend.dev>`,
        to: env.NOTIFY_EMAIL,
        subject: `${nick} 在部落格留言`,
        text,
      }),
    });
    // 不印回應內容，裡面可能有信箱
    if (!response.ok) console.error(`留言通知寄送失敗：HTTP ${response.status}`);
  } catch (error) {
    console.error('留言通知寄送失敗：', error instanceof Error ? error.message : error);
  }
}
