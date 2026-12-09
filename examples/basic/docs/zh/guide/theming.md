---
title: 主题定制
order: 2
---

# 主题定制 :art:

外观是**数据**。三层定制，任意组合，都不需要改核心或主题源码。

## 1. 设计令牌

在 `theme.tokens` 里覆盖任意 CSS 变量：

```ts
theme: {
  tokens: { '--pd-brand': '#6d5efc', '--pd-radius': '14px' },
  schemes: { dark: { '--pd-brand': '#8b7dff' } },
}
```

## 2. 自己的 CSS

用 `theme.css` 追加样式表，构建时注入在主题之后，永远优先。

## 3. 布局

| 布局     | 用途                               |
| -------- | ---------------------------------- |
| `docs`   | 侧边栏 + 正文 + 本页目录（当前页） |
| `wide`   | 仅正文，全宽                       |
| `single` | 居中文单，无两侧栏                 |

> `order: 2` 写在上面的 frontmatter 里——它让本页在 `navFrom: 'frontmatter'` 模式下排在第二位。
