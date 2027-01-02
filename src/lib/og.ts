// 分享預覽圖。文章是斜放的圖牆，用文章裡的圖排成；首頁是首頁開場的粒子檔案夾。
// 建置時產生，字直接畫成路徑，所以跟建置機器裝了什麼字型無關。
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import opentype from 'opentype.js';
import sharp, { type Sharp } from 'sharp';
import { SITE } from '../config';
import { folderPoints } from '../scripts/folder';

export const OG = { width: 1200, height: 630 };
const BG = '#171a21', NAVY = '#0d1a3d';

const load = (file: string) => {
  const data = readFileSync(resolve('node_modules/@expo-google-fonts', file));
  return opentype.parse(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength));
};
let fonts: Record<'latin' | 'cjk', Record<500 | 700, opentype.Font>> | undefined;
const getFonts = () => (fonts ??= {
  latin: { 500: load('ubuntu/500Medium/Ubuntu_500Medium.ttf'), 700: load('ubuntu/700Bold/Ubuntu_700Bold.ttf') },
  cjk: { 500: load('noto-sans-tc/500Medium/NotoSansTC_500Medium.ttf'), 700: load('noto-sans-tc/700Bold/NotoSansTC_700Bold.ttf') },
});

/** 跟網站一樣，英數用 Ubuntu，其他用 Noto Sans TC */
function runs(text: string, weight: 500 | 700) {
  const { latin, cjk } = getFonts();
  return (text.match(/[\u0020-\u024f]+|[^\u0020-\u024f]+/g) ?? [])
    .map((part) => ({ part, font: (/^[\u0020-\u024f]/.test(part) ? latin : cjk)[weight] }));
}
const measure = (text: string, size: number, weight: 500 | 700 = 700) =>
  runs(text, weight).reduce((sum, { part, font }) => sum + font.getAdvanceWidth(part, size), 0);
function write(text: string, x: number, y: number, size: number, fill: string, weight: 500 | 700 = 700) {
  let d = '';
  for (const { part, font } of runs(text, weight)) {
    d += font.getPath(part, x, y, size).toPathData(1);
    x += font.getAdvanceWidth(part, size);
  }
  return `<path fill="${fill}" d="${d}"/>`;
}

/** 引號裡的字盡量留在同一行，放不下才以詞為單位切開 */
const phrases = (text: string) => text.split(/([「『《][^」』》]*[」』》])/).flatMap((part, i) => (i % 2 ? [part] : words(part)));
/** 以詞為單位切開，標點跟著前後的字，換行才不會切在詞中間 */
function words(text: string) {
  const out: string[] = [];
  let open = false;
  for (const { segment } of new Intl.Segmenter(SITE.lang, { granularity: 'word' }).segment(text)) {
    if (out.length && (open || /^[\s\p{Pe}\p{Pf}\p{Po}]+$/u.test(segment))) out[out.length - 1] += segment;
    else out.push(segment);
    open = /[\p{Ps}\p{Pi}]$/u.test(segment);
  }
  return out;
}
function wrap(parts: string[], size: number, width: number) {
  const lines = [''];
  const long = (part: string) => measure(part.trimEnd(), size) > width;
  for (const part of parts) {
    // 比一行還長的詞（例如網址）只好逐字切
    for (const piece of long(part) ? words(part).flatMap((word) => (long(word) ? [...word] : [word])) : [part]) {
      const line = lines[lines.length - 1];
      if (line && measure((line + piece).trimEnd(), size) > width) lines.push(piece);
      else lines[lines.length - 1] = line + piece;
    }
  }
  return lines.map((line) => line.trim());
}
/** 找放得下的最大字級，再把每行縮到差不多長 */
function fit(title: string, width: number, height: number) {
  const parts = phrases(title.replace(/\p{Extended_Pictographic}\uFE0F?/gu, '').trim());
  const leading = 1.32;
  let size = 104, lines = wrap(parts, size, width);
  // 為了不拆開引號，字可以小一點，但不小於 50
  const split = () => size > 50 && parts.some((part) => measure(part.trimEnd(), size) > width);
  while (size > 40 && (lines.length * size * leading > height || split())) lines = wrap(parts, (size -= 2), width);
  const most = Math.floor(height / (size * leading));
  if (lines.length > most) {
    lines = lines.slice(0, most);
    while (measure(lines[most - 1] + '…', size) > width) lines[most - 1] = lines[most - 1].slice(0, -1);
    lines[most - 1] += '…';
    return { lines, size, leading: size * leading };
  }
  const widest = Math.max(width / 2, ...parts.map((part) => measure(part.trimEnd(), size)).filter((w) => w <= width));
  for (let w = width - 10; w > widest; w -= 10) {
    const tighter = wrap(parts, size, w);
    if (tighter.length > lines.length) break;
    lines = tighter;
  }
  return { lines, size, leading: size * leading };
}

const svg = (body: string) =>
  sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${OG.width}" height="${OG.height}"><rect width="100%" height="100%" fill="${BG}"/>${body}</svg>`))
    .jpeg({ quality: 90, chromaSubsampling: '4:4:4', mozjpeg: true })
    .toBuffer();

type Shape = 'tall' | 'square' | 'wide';
interface Photo { file: string; shape: Shape; /** 高除以寬 */ ratio: number; vivid: number }
async function read(file: string): Promise<Photo> {
  const { width, height } = (await sharp(file).metadata()).autoOrient;
  const [r, g = r, b = r] = (await sharp(file).resize(200).flatten({ background: '#fff' }).toColourspace('srgb').stats()).channels;
  // 太長的截圖只留上面，太寬的只留中間，其他都照原本的比例
  const ratio = Math.min(2.1, Math.max(0.4, height / width));
  return {
    file, ratio, shape: ratio > 1.25 ? 'tall' : ratio < 0.8 ? 'wide' : 'square',
    vivid: Math.abs(r.mean - g.mean) + Math.abs(g.mean - b.mean) + (r.stdev + g.stdev + b.stdev) / 6,
  };
}
const jpeg = async (image: Sharp) => `data:image/jpeg;base64,${(await image.flatten({ background: '#fff' }).jpeg({ quality: 92 }).toBuffer()).toString('base64')}`;

// 圖牆的座標以畫面中心為原點，轉 -14 度以後大約要鋪滿這個範圍
const TILT = -14, HALF_W = 670, HALF_H = 470, GAP = 20;
/** 轉過以後，畫面上緣在 x 這個位置的高度 */
const edge = (x: number) => -325 + x * 0.25;
interface Tile { photo: Photo; x: number; y: number; w: number }

/** 三張以上：同形狀的圖排同一直欄，欄寬跟著形狀走，所以不用裁切也不會有空隙 */
function wall(photos: Photo[]): Tile[] {
  const widths: Record<Shape, number> = { tall: 240, square: 300, wide: 410 };
  const groups: Photo[][] = [];
  for (const photo of photos) {
    const group = groups.find(([first]) => first.shape === photo.shape);
    if (group) group.push(photo); else groups.push([photo]);
  }
  // 只有一張的形狀併進張數最多的那組，免得整欄都是同一張
  const most = [...groups].sort((a, b) => b.length - a.length)[0];
  const sets = groups.filter((group) => group === most || group.length > 1);
  most.push(...groups.filter((group) => !sets.includes(group)).flat());

  const tiles: Tile[] = [];
  const column = (set: Photo[], w: number, x: number, n: number) => {
    // 每欄換一張開頭，上下也跳著拿，相鄰的才不會是同一張
    const first = Math.floor(n / sets.length), jump = Math.max(1, Math.floor(set.length / 2));
    const pick = (row: number) => set[(((first + row * jump) % set.length) + set.length) % set.length];
    // 每欄都有一張從畫面上緣附近開始，截圖的開頭才看得到，空白的下半截不會佔滿畫面
    const start = edge(x + w / 2) + [70, -30, 110, 20][n % 4];
    for (let y = start, row = 0; y < HALF_H; row++) {
      const photo = pick(row);
      tiles.push({ photo, x, y, w });
      y += w * photo.ratio + GAP;
    }
    for (let y = start, row = -1; y > -HALF_H; row--) {
      const photo = pick(row);
      y -= w * photo.ratio + GAP;
      tiles.push({ photo, x, y, w });
    }
  };
  // 右邊最清楚，從那裡開始往左排，再補滿右邊
  const width = (n: number) => widths[sets[n % sets.length][0].shape];
  let left = 190, right = 190, n = 0;
  while (right < HALF_W || left > -HALF_W) {
    const w = width(n);
    if (right < HALF_W) { column(sets[n % sets.length], w, right, n); right += w + GAP; }
    else { left -= w + GAP; column(sets[n % sets.length], w, left, n); }
    n++;
  }
  return tiles;
}

/** 一兩張：放大，不重複 */
function few(photos: Photo[]): Tile[] {
  const [a, b] = photos;
  if (!b) {
    const w = { tall: 440, square: 620, wide: 860 }[a.shape];
    return [{ photo: a, w, x: 620 - w, y: a.shape === 'tall' ? edge(400) + 40 : (-w * a.ratio) / 2 - 20 }];
  }
  if (a.shape !== 'tall' && b.shape !== 'tall') {
    const w = 620;
    return [{ photo: a, w, x: 10, y: edge(320) + 30 }, { photo: b, w, x: 10, y: edge(320) + 30 + w * a.ratio + GAP }];
  }
  const widths = { tall: 330, square: 440, wide: 560 };
  const w = widths[a.shape], w2 = widths[b.shape];
  return [{ photo: a, w, x: 640 - w, y: edge(640 - w / 2) + 50 }, { photo: b, w: w2, x: 640 - w - GAP - w2, y: edge(620 - w - w2 / 2) + 90 }];
}

async function photoWall(photos: Photo[]) {
  const tiles = photos.length > 2 ? wall(photos) : few(photos);
  const used = [...new Set(tiles.map(({ photo }) => photo))];
  const symbols = await Promise.all(used.map(async (photo, i) => {
    const w = Math.max(...tiles.filter((tile) => tile.photo === photo).map((tile) => tile.w)), h = Math.round(w * photo.ratio);
    const href = await jpeg(sharp(photo.file).autoOrient().resize(Math.round(w * 1.5), Math.round(h * 1.5), { fit: 'cover', position: photo.shape === 'tall' ? 'top' : 'centre' }));
    return `<symbol id="p${i}" viewBox="0 0 ${w} ${h}"><clipPath id="c${i}"><rect width="${w}" height="${h}" rx="${w / 17}"/></clipPath><image clip-path="url(#c${i})" width="${w}" height="${h}" href="${href}"/></symbol>`;
  }));
  // 圖少的時候會露出底，用同一張圖放大模糊墊著
  const back = photos.length > 2 ? '' : `<image width="1200" height="630" opacity=".55" href="${await jpeg(sharp(photos[0].file).autoOrient().resize(300, 158, { fit: 'cover' }).blur(14).resize(1200, 630))}"/>`;
  return `${back}${symbols.join('')}<g transform="translate(600 315) rotate(${TILT})">${tiles.map(({ photo, x, y, w }) =>
    `<use href="#p${used.indexOf(photo)}" x="${x}" y="${y}" width="${w}" height="${Math.round(w * photo.ratio)}"/>`).join('')}</g>`;
}

/** 沒有圖：把內文排成一張張藍色的紙，一樣鋪成牆 */
function textWall(text: string) {
  const size = 25, leading = 42, w = 400, pad = 34;
  const lines = wrap(words(text.replace(/\p{Extended_Pictographic}\uFE0F?/gu, '')), size, w - pad * 2);
  const colors = [['#2563d9', '#dbe7ff'], ['#8fbaff', '#12275c'], ['#1c479f', '#a9c8ff'], ['#3f7be8', '#ffffff']];
  let out = '', at = 0;
  for (let c = 0; c < 4; c++) {
    let y = -HALF_H - 60 - ((c * 190) % 340);
    for (let r = 0; y < HALF_H; r++) {
      const count = 7 + ((c * 3 + r * 2) % 5), h = count * leading + pad * 2 - 14;
      const [fill, ink] = colors[(c * 2 + r + (c >> 1)) % colors.length];
      const x = 250 - (c - 1) * -(w + GAP) - (w + GAP) * 2;
      out += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="16" fill="${fill}"/>`;
      for (let i = 0; i < count; i++) out += write(lines[at++ % lines.length], x + pad, y + pad + 22 + i * leading, size, ink, 500);
      y += h + GAP;
    }
  }
  return `<g transform="translate(600 315) rotate(${TILT})">${out}</g>`;
}

const ICON = '<path fill="#5f83c9" d="M1 5a2 2 0 0 1 2-2h5l2 2h9a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2z"/><path fill="#fff" d="M4 6.600h14v5H4z"/><path fill="#8fbaff" d="M1 8.500h20V17a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2z"/>';

/** files 是文章裡的圖，text 是內文開頭的純文字 */
export async function postImage({ title, files, text }: { title: string; files: string[]; text: string }) {
  const photos = (await Promise.all(files.map((file) => read(resolve(file))))).sort((a, b) => b.vivid - a.vivid).slice(0, 8);
  const { lines, size, leading } = fit(title, 860, 340);
  const top = 490 - lines.length * leading + (leading - size) / 2;
  // 行首的引號左半邊是空的，往左推才會對齊
  const heading = lines.map((line, i) => write(line, /^[「『《（]/.test(line) ? 64 - size / 2 : 64, top + size * 0.88 + i * leading, size, '#fff')).join('');
  return svg(`<rect width="1200" height="630" fill="${NAVY}"/>${photos.length ? await photoWall(photos) : textWall(text || title)}
    <linearGradient id="shade" x1="0" y1="1" x2=".55" y2="0"><stop offset=".12" stop-color="${NAVY}" stop-opacity=".97"/><stop offset=".5" stop-color="#132c6e" stop-opacity=".8"/><stop offset=".78" stop-color="#16337f" stop-opacity=".22"/><stop offset="1" stop-color="#16337f" stop-opacity="0"/></linearGradient>
    <rect width="1200" height="630" fill="url(#shade)"/>
    <filter id="soft"><feGaussianBlur stdDeviation="16"/><feComponentTransfer><feFuncA type="linear" slope="2.2"/></feComponentTransfer></filter><g filter="url(#soft)" opacity=".8">${heading.replaceAll('#fff', NAVY)}</g>${heading}
    <g transform="translate(64 539) scale(2)">${ICON}</g>${write(SITE.title, 122, 572, 34, '#fff')}`);
}

export function homeImage() {
  const { place, part } = folderPoints(26000);
  const mix = (a: number[], b: number[], k: number) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
  const lo = [41, 67, 124], mid = [63, 123, 232], hi = [169, 200, 255];
  // 跟 folder.ts 的著色器一樣的角度，只是停在打開之前
  const turn = -0.42, far = 9.5, zoom = 1010;
  let dots = '';
  for (let i = 0; i < part.length; i++) {
    if (part[i] > 1) continue;
    const [x, y, z, c] = place.subarray(i * 4, i * 4 + 4);
    const depth = far - (Math.cos(turn) * z - Math.sin(turn) * x);
    const px = 840 + ((Math.cos(turn) * x + Math.sin(turn) * z) * zoom) / depth;
    const color = c < 0.5 ? mix(lo, mid, c * 2) : mix(mid, hi, c * 2 - 1);
    dots += `<circle cx="${px.toFixed(1)}" cy="${(315 - (y * zoom) / depth).toFixed(1)}" r="${(0.8 + ((i * 0.618) % 1) * 1.3).toFixed(1)}" fill="rgb(${color})" opacity="${(0.35 + 0.65 * c).toFixed(2)}"/>`;
  }
  return svg(`${dots}${write(SITE.description, 72, 322, 66, '#fff', 500)}${write(SITE.title, 74, 392, 34, '#aab3c7', 500)}`);
}
