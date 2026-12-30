import { defineConfig } from 'astro/config';
import { unified } from '@astrojs/markdown-remark';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import remarkCjkFriendly from 'remark-cjk-friendly';
import remarkCjkStrikethrough from 'remark-cjk-friendly-gfm-strikethrough';
import { SITE } from './src/config.ts';

export default defineConfig({
  site: SITE.url,
  trailingSlash: 'always',
  integrations: [mdx(), sitemap()],
  markdown: {
    // 標準 Markdown 遇到「**「重點」**文字」這種緊鄰中文標點的粗體會失效，
    // 這兩個外掛會修正。Astro 預設的引擎不支援，所以改用 unified。
    processor: unified({
      remarkPlugins: [remarkCjkFriendly, remarkCjkStrikethrough],
      smartypants: false,
    }),
    shikiConfig: {
      themes: { light: 'github-light', dark: 'github-dark-default' },
      // 顏色由 global.css 依深淺色模式決定
      defaultColor: false,
    },
  },
});
