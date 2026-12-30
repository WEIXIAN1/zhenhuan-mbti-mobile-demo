# 甄嬛 MBTI 改命局

一款面向移动端的 MBTI 剧情互动游戏。玩家选择初始人格和目标人格，在十轮宫廷情境中做出决策，体验不同人格的思考方式与行为差异，并获得可分享的荣格功能报告。

**[在线体验 →](https://weixian1.github.io/zhenhuan-mbti-mobile-demo/)**

## 产品功能

- 16 种初始人格与不同的目标人格组合。
- 10 轮剧情，每轮 4 个决策选项，共 40 个分支。
- 剧情回响、人格契合度、决策路径与名场面解析。
- 荣格八维雷达图、十轮选择回放及 URL Hash 分享报告。

## 技术实现

- **内容数据驱动**：人物卡、荣格八维映射和剧情配置独立维护，前端负责渲染、计分与交互。
- **内容质量控制**：统一剧情与视觉生成规范，使用 JSON Schema 及业务规则校验后构建运行内容包。
- **移动端性能**：16 张人格头像与 10 张场景图分别汇入两套 WebP 图集，配合首屏预加载与异步解码。
- **静态部署**：原生 HTML、CSS、JavaScript，GitHub Pages 托管，无需服务端或实时模型调用。

## 项目结构

| 路径 | 用途 |
| --- | --- |
| `index.html`、`mobile.css`、`app.js` | 页面、样式与交互逻辑 |
| `content/`、`content.schema.json` | 结构化剧情、人设、人格映射与校验约束 |
| `prompts/` | 剧情与视觉内容规范 |
| `scripts/` | 内容校验与构建 |
| `content.js` | 前端运行内容包 |
| `assets/` | 图集、角色立绘及页面素材 |

## 本地运行

```bash
node scripts/validate-content.mjs
node scripts/build-content.mjs
python3 -m http.server 8000
```

浏览器打开 `http://localhost:8000` 即可体验。正式站点由 GitHub Pages 从 `main` 分支发布。

本项目以 MBTI 和荣格功能作为大众化性格理解框架，供娱乐与自我观察使用，不属于心理测评或诊断。
