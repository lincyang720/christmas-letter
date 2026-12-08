# 圣诞来信（Christmas Letter）

浏览器里的定制圣诞来信：拆火漆信封 → 读文字贺卡 → 贺卡化成光点 → 粒子圣诞树展开。  
**第一版只做文字**，免费制作与预览，生成可分享的 HTTPS 链接（内容编码在 URL hash 里，无需账号）。

> 独立产品，与 [adventwall.com](https://adventwall.com) 的免费 Advent 日历分开部署，不改动其「$0 / 无付费计划」承诺。

**线上预览：** https://christmas-letter-73n.pages.dev/

## 本地运行

需要 Node.js 18+。

```bash
npm install
npm run dev
```

打开终端提示的本地地址（默认 `http://localhost:5173`）。

生产构建：

```bash
npm run build
npm run preview
```

`dist/` 为纯静态文件，可部署到 Vercel / Cloudflare Pages / 任意静态托管。

## 使用说明

1. **编辑页**（`/` 或 `#edit`）：填写送给、标题、正文、落款、日期。
2. **预览仪式**：本页走一遍拆信流程。
3. **生成分享链接**：得到带 `#g/...` 的 HTTPS URL，复制发给对方。
4. **收礼页**：对方打开链接后只有仪式体验，没有编辑 UI。

支付「解锁分享」尚未接入；按钮会直接生成链接，并标注支付为下一步。

## 技术概要

- Vite 静态前端（vanilla JS）
- 移动端优先；微信内需自行实测
- 信件 JSON → 可选 deflate → base64url → `location.hash`
- Canvas 2D 自研粒子圣诞树（非 WebGL、无照片）
- 简短程序化提示音（Web Audio），无外部音频文件

## 许可与素材

- **本仓库代码**：MIT（见 `LICENSE`）
- **字体**：Google Fonts 上的 [Noto Serif SC](https://fonts.google.com/noto/specimen/Noto+Serif+SC)、[ZCOOL XiaoWei](https://fonts.google.com/specimen/ZCOOL+XiaoWei)（SIL OFL）
- **粒子树**：本仓库原创 Canvas 实现。公开评估过 MIT 上游（如 `gracetyy/christmas-tree`、`2766792840/christmas-tree-gesture`、`annnguyentt/interactive-greeting-card-skill`），但未复制其代码；MVP 优先轻量、无相机/无 Three.js。
- **明确未使用**：[`SteinaGate/dear-you`](https://github.com/SteinaGate/dear-you) 中 PolyForm Noncommercial 的纸雕贺卡、信封、封面美术及其上游 `christmas-cards` / `3d-card-master` 代码与素材。流程与氛围可借鉴，美术与实现均为自写 CSS/Canvas。

## 部署

当前线上部署在 **Cloudflare Pages**：https://christmas-letter-73n.pages.dev/

```bash
npm run build
npx wrangler pages deploy dist --project-name=christmas-letter
```

也可挂到 Vercel（团队若未触发 fair-use 限制）：连接 GitHub 仓库 `lincyang720/christmas-letter`，框架 Vite，输出 `dist`。

## 下一步（产品）

1. 接入 Lemon Squeezy / Stripe，「付费解锁」后再显示/复制分享链接。
2. 可选短链（Neon / KV），长 hash 先上线。
3. 在 adventwall 放不打扰的入口链到独立域名（如 `letter.*`），保持日历本身免费。

## 微信说明

请在真实微信内置浏览器实测分享链接。部分环境对长 hash、字体 CDN 或自动播放音频有限制；音频已做成首次点击后解锁。
