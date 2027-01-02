// 分享預覽圖。文章是從檔案夾抽出來的一張紙，首頁是首頁開場的粒子檔案夾。
// 建置時產生，字直接畫成路徑，所以跟建置機器裝了什麼字型無關。
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import opentype from 'opentype.js';
import sharp from 'sharp';
import { SITE } from '../config';
import { folderPoints } from '../scripts/folder';

export const OG = { width: 1200, height: 630 };
const BG = '#171a21', FOLDER = '#3f7be8', BACK = '#3366c2', INK = '#101318';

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
  let size = 92, lines = wrap(parts, size, width);
  // 為了不拆開引號，字可以小一點，但不小於 56
  const split = () => size > 56 && parts.some((part) => measure(part.trimEnd(), size) > width);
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

export async function postImage({ title, date, photo }: { title: string; date: Date; photo?: string }) {
  const sheet = photo ? 740 : 1000;
  const { lines, size, leading } = fit(title, sheet - 112, 320);
  // 紙露出來的部分大約高 410，標題放在中間。行首的引號左半邊是空的，往左推才會對齊
  const top = (410 - lines.length * leading) / 2 + (leading - size) / 2;
  const text = lines.map((line, i) => write(line, /^[「『《（]/.test(line) ? 56 - size / 2 : 56, top + size * 0.88 + i * leading, size, INK)).join('');
  let picture = '';
  if (photo) {
    const data = await sharp(resolve(photo)).resize(312, 560, { fit: 'cover', position: 'top' }).flatten({ background: '#fff' }).png().toBuffer();
    picture = `<g transform="translate(806 84) rotate(5)"><clipPath id="c"><rect width="312" height="560" rx="10"/></clipPath>
      <image clip-path="url(#c)" width="312" height="560" href="data:image/png;base64,${data.toString('base64')}"/></g>`;
  }
  const day = new Intl.DateTimeFormat('zh-TW', { timeZone: 'UTC', dateStyle: 'long' }).format(date);
  return svg(`
    <path fill="${BACK}" d="M40 700V172a28 28 0 0 1 28-28h290a28 28 0 0 1 20 8l44 44h710a28 28 0 0 1 28 28v476z"/>
    ${picture}
    <g transform="translate(76 64) rotate(-1.5)"><rect width="${sheet}" height="620" rx="10" fill="#fff"/>${text}</g>
    <path fill="${FOLDER}" d="M16 700V500a28 28 0 0 1 28-28h1112a28 28 0 0 1 28 28v200z"/>
    ${write(SITE.title, 64, 566, 40, '#fff')}
    ${write(day, 1136 - measure(day, 30, 500), 564, 30, '#fff', 500)}`);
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
