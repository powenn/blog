// 全站的互動。事件都掛在 document 上，之後才出現的元素也有效。
const root = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const rowOf = (e: Event) => (e.target as Element).closest?.<HTMLAnchorElement>('main li > a:has(.icon)') ?? null;
const isGrid = () => root.dataset.view === 'grid';

/** 用瀏覽器的換頁動畫包住一次畫面更新；不支援就直接換 */
function turn(kind: string, change: () => void, after?: () => void) {
  const start = (document as any).startViewTransition?.bind(document);
  if (!start || calm.matches) { change(); after?.(); return; }
  root.dataset.go = kind;
  const move = start(change);
  move.ready.catch(() => {}); // 中途改變視窗大小會取消動畫，內容照樣會換
  move.finished.catch(() => {}).then(() => { if (root.dataset.go === kind) delete root.dataset.go; after?.(); });
}

/* 滑動的底色 */
const GLIDE = 'aside nav, main ul:has(> li > a)';
function glideTo(link: Element | null) {
  const box = link?.closest(GLIDE);
  for (const g of document.querySelectorAll('.glide.on')) if (g.parentElement !== box) g.classList.remove('on');
  if (!link || !box || calm.matches || (isGrid() && link.matches(':has(.icon)')) || link.closest('.prose, .tags, .column')) return;
  let bar = box.querySelector<HTMLElement>(':scope > .glide');
  if (!bar) { bar = document.createElement(box.matches('ul') ? 'li' : 'i'); bar.className = 'glide'; bar.setAttribute('aria-hidden', 'true'); box.append(bar); box.classList.add('glides'); }
  const a = link.getBoundingClientRect(), b = box.getBoundingClientRect();
  const fresh = !bar.classList.contains('on');
  if (fresh) bar.style.transition = 'opacity .15s';
  bar.style.height = `${a.height}px`;
  bar.style.transform = `translateY(${a.top - b.top + box.scrollTop - box.clientTop}px)`;
  if (fresh) { bar.offsetWidth; bar.style.transition = ''; }
  bar.classList.add('on');
}

document.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse') return;
  // 圖示格的紙會跟著滑鼠傾斜
  const card = isGrid() && rowOf(e), pic = card && card.querySelector<HTMLElement>('.pic');
  if (pic) {
    const b = pic.getBoundingClientRect();
    pic.style.setProperty('--ry', `${((e.clientX - b.left) / b.width - 0.5) * 22}deg`);
    pic.style.setProperty('--rx', `${(0.5 - (e.clientY - b.top) / b.height) * 16}deg`);
  }
});
document.addEventListener('pointerover', (e) => {
  if (e.pointerType !== 'mouse') return;
  glideTo((e.target as Element).closest('aside a, main li > a'));
});
document.addEventListener('pointerout', (e) => {
  const pic = rowOf(e)?.querySelector<HTMLElement>('.pic');
  if (pic && !rowOf(e)!.contains(e.relatedTarget as Node)) { pic.style.removeProperty('--rx'); pic.style.removeProperty('--ry'); }
  if (!e.relatedTarget) glideTo(null);
});
// 鍵盤：上下鍵一篇一篇翻
document.addEventListener('focusin', (e) => {
  const row = rowOf(e);
  if (row?.matches(':focus-visible')) glideTo(row);
});
document.addEventListener('keydown', (e) => {
  const step = { ArrowDown: 1, ArrowUp: -1 }[e.key], row = step && rowOf(e);
  if (!row) return;
  const rows = [...document.querySelectorAll<HTMLAnchorElement>('main li > a:has(.icon)')], next = rows[rows.indexOf(row) + step!];
  if (next) { e.preventDefault(); next.focus({ preventScroll: true }); next.scrollIntoView({ block: 'nearest' }); }
});
addEventListener('scroll', () => {
  const list = [...document.querySelectorAll<HTMLAnchorElement>('aside .toc')];
  if (!list.length) return;
  const at = list.findLastIndex((a) => (document.getElementById(decodeURIComponent(a.hash.slice(1)))?.getBoundingClientRect().top ?? 1e9) < 160);
  list.forEach((a, i) => (i === at ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
}, { passive: true });

/* 深淺色和排列切換也加上動畫：攔下點擊，包進換頁動畫裡再點一次 */
let again = false;
document.addEventListener('click', (e) => {
  const button = (e.target as Element).closest<HTMLElement>('#theme-toggle, [data-set-view]');
  if (!button || again) return;
  e.stopImmediatePropagation(); e.preventDefault();
  const press = () => { again = true; button.click(); again = false; glideTo(null); };
  if (button.id === 'theme-toggle') return turn('theme', press);
  // 每一篇各自移動到新的位置
  const items = [...document.querySelectorAll<HTMLElement>('main li:has(> a .icon)')].filter((el) => el.getBoundingClientRect().top < innerHeight * 1.5);
  items.forEach((el, i) => { el.style.viewTransitionName = `item-${i}`; });
  turn('view', press, () => items.forEach((el) => { el.style.viewTransitionName = ''; }));
}, true);

