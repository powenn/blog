import type { ImageMetadata } from 'astro';
import { getCollection, type CollectionEntry } from 'astro:content';

export type Post = CollectionEntry<'posts'>;

/** 由新到舊。草稿只在本機開發時出現。 */
export async function getPosts(): Promise<Post[]> {
  const posts = await getCollection('posts', ({ data }) => import.meta.env.DEV || !data.draft);
  return posts.sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());
}

const images = import.meta.glob<ImageMetadata>('/src/content/posts/**/*.{png,jpg,jpeg,webp,avif,gif}', {
  eager: true,
  import: 'default',
});
/** 圖示格的縮圖：封面圖，沒有的話用內文第一張圖 */
export function postThumb(post: Post): ImageMetadata | undefined {
  if (post.data.cover) return post.data.cover;
  const src = post.body?.match(/!\[[^\]]*\]\((\.{1,2}\/[^)\s]+)/)?.[1];
  return src && post.filePath ? images[new URL(src, `file:///${post.filePath}`).pathname] : undefined;
}
/** 文章裡所有圖的原始檔路徑，封面排第一，產生分享預覽圖時用 */
export function postPhotos(post: Post): string[] {
  const cover = Object.keys(images).filter((file) => images[file].src === post.data.cover?.src);
  const body = [...(post.body ?? '').matchAll(/!\[[^\]]*\]\((\.{1,2}\/[^)\s]+)/g)].map(([, src]) => new URL(src, `file:///${post.filePath}`).pathname);
  return [...new Set([...cover, ...body])].filter((file) => file in images).map((file) => file.slice(1));
}

export const postUrl = (post: Post) => `/posts/${post.id}/`;
/** 網址不能直接放 # / ?，所以 C# 的網址會是 /tags/Csharp/ */
export const tagSlug = (tag: string) =>
  tag.replaceAll('#', 'sharp').replaceAll('/', '-').replaceAll('?', '');
export const tagUrl = (tag: string) => `/tags/${encodeURIComponent(tagSlug(tag))}/`;

export function groupByYear(posts: Post[]): [number, Post[]][] {
  const years = new Map<number, Post[]>();
  for (const post of posts) {
    const year = post.data.date.getUTCFullYear();
    years.set(year, [...(years.get(year) ?? []), post]);
  }
  return [...years];
}

export function countTags(posts: Post[]): [string, number][] {
  const counts = new Map<string, number>();
  for (const tag of posts.flatMap((p) => p.data.tags)) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'zh-Hant'));
}

/** 內文開頭的純文字，給列表上抽出來的那張紙和分享預覽圖用 */
export const excerpt = (post: Post, length = 180) =>
  (post.body ?? '')
    .replace(/```[\s\S]*?```|!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^#+ .*$|^\|.*$|[*`>]|^- /gm, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, length);
