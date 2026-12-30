// 取代 Twikoo 後端的 jsdom + DOMPurify。jsdom 第一次載入約要 300 ms CPU，
// 免費版 Workers 每個請求只有 10 ms，會讓留言送不出去。
// 前端顯示留言前還會再用真正的 DOMPurify 清理一次。
import { FilterXSS, getDefaultWhiteList } from 'xss';

const whiteList = getDefaultWhiteList();
whiteList.code = whiteList.pre = ['class'];
for (const tag of ['audio', 'video']) delete whiteList[tag];
const filter = new FilterXSS({
  whiteList,
  stripIgnoreTag: true,
  stripIgnoreTagBody: ['script', 'style'],
});

export default () => ({ sanitize: (html) => filter.process(html) });
