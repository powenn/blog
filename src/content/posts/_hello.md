---
title: 開始寫第一篇文章
description: 新增文章、放圖片、寫草稿的方法，以及內文樣式的範例。
date: 2026-12-30
tags: [Astro, 教學]
---

這篇是範例，看完可以直接刪掉。

## 新增文章

在 `src/content/posts` 新增一個 `.md` 檔。檔名就是網址，`my-first-post.md` 會變成 `/posts/my-first-post/`。檔案開頭要有這幾行：

```yaml
---
title: 文章標題
description: 一兩句摘要，會出現在列表、RSS 和搜尋結果
date: 2026-12-30
tags: [Astro, 筆記]
---
```

另外還有幾個選填欄位：

| 欄位 | 用途 |
| --- | --- |
| `updated` | 更新日期 |
| `draft: true` | 草稿，只在本機看得到 |
| `cover` | 封面圖路徑，也會用在社群預覽 |
| `coverAlt` | 封面圖的文字說明 |

## 放圖片

把圖片放在文章旁邊，用相對路徑引用，建置時會自動壓縮：

```md
![圖片說明](./photo.jpg)
```

## 內文樣式

**粗體**、*強調*、~~刪除線~~、`行內程式碼`，還有[連結](https://docs.astro.build/)。

> 引言會長這樣。

```ts
function greet(name: string) {
  // 程式碼會依深淺色模式換配色
  return `你好，${name}！`;
}
```

1. 有順序的清單
2. 第二項

- 沒有順序的清單
- 第二項
