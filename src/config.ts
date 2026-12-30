// 網站的所有設定都在這裡。

export const SITE = {
  /** 正式網址。RSS、sitemap、canonical 和社群預覽都會用到，上線前一定要改 */
  url: 'https://blog.powenn.workers.dev',
  title: "Powen's blog",
  description: '隨意紀錄點東西',
  author: 'Powen',
  lang: 'zh-Hant-TW',
};

export const NAV = [
  { href: '/#posts', label: '文章' },
  { href: '/tags/', label: '標籤' },
  { href: '/about/', label: '關於' },
];

/** 留言後端的路徑，由 worker/index.ts 處理。要關掉留言就改成空字串 */
export const COMMENTS_API: string = '/api/comments';
