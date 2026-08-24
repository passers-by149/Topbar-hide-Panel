# Topbar-hide-Panel

SillyTavern 顶栏自动隐藏插件 — 鼠标离开顶部区域后自动收起顶栏，鼠标靠近顶部时平滑展开，最大化聊天区域的可视空间。

## 功能特性

- **自动隐藏**：鼠标离开页面顶部区域后，顶栏自动向上滑出，释放更多屏幕空间
- **悬停显示**：鼠标移动到页面顶部时，顶栏平滑滑入，方便快速操作
- **一键开关**：在扩展设置面板中提供开关，可随时启用或禁用自动隐藏
- **状态持久化**：开关状态自动保存到浏览器本地存储，刷新页面后保持不变
- **轻量无依赖**：纯原生 JavaScript 实现，不依赖任何第三方库

## 在线安装

在 SillyTavern 的扩展面板中，点击「安装扩展」，粘贴以下地址：

```
https://github.com/passers-by149/Topbar-hide-Panel
```

## 手动安装

1. 将 `manifest.json` 和 `index.js` 放入 SillyTavern 的 `data/default-user/extensions/Topbar-hide-Panel/` 目录下
2. 重启 SillyTavern 或刷新页面
3. 在扩展面板中启用该插件

## 使用方法

1. 安装并启用插件后，顶栏默认处于**自动隐藏模式**
2. 在 SillyTavern 的 **扩展设置** 面板中找到「Topbar-hide-Panel」设置项
3. 开关切换：
   - **关闭开关**（默认）：自动隐藏模式，顶栏在鼠标离开顶部时自动收起
   - **打开开关**（显示顶栏）：顶栏始终显示，等同禁用自动隐藏

## 文件结构

```
Topbar-hide-Panel/
├── manifest.json    # 扩展清单文件
└── index.js         # 插件主逻辑
```

## 兼容性

- 适用于 SillyTavern 1.12.0 及以上版本
- 支持所有主流现代浏览器（Chrome、Firefox、Edge）

## 许可证

MIT License