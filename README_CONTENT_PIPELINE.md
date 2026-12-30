# 内容管线与校验

项目将人物卡、荣格功能映射、十轮剧情及分支反馈从交互代码中拆出。运行时通过 `content.js` 注入经过校验的内容包，`app.js` 负责渲染、计分和交互。线上站点无需 API 密钥，也无需实时调用大模型。

## 内容与视觉规范

- `content/persona-cards.json`：16 种人格及其角色人设、头像索引和功能栈。
- `content/function-map.json`：荣格八维、16 种人格栈、决策标签及白话解释。
- `content/rounds.json`：10 轮剧情、40 个选项、状态变化、场景解释及角色显示配置。
- `prompts/round-generation.md`：批量生成或修改剧情时的结构和人工复核要求。
- `prompts/visual-style.md`：统一人物与场景画风、生成约束和负例。
- `content.schema.json`：内容包的 JSON Schema。

## 修改、复核与构建

1. 按提示词与人物卡离线生成或修改对应 JSON 内容。
2. 运行 `node scripts/validate-content.mjs`。先检查 JSON Schema，再检查内容之间的引用关系、人物功能栈、分支映射、素材索引和数量。
3. 运行 `node scripts/build-content.mjs`，构建时再次校验，并生成根目录的 `content.js`。
4. 运行 `node --check app.js`，再在手机尺寸下完成一轮试玩。
5. 将更新后的源数据和构建产物一起提交到 GitHub Pages 仓库。

现有运行数据为 16 个初始人格，每个初始人格对应 15 个不同目标人格，10 轮剧情，每轮 4 个选项。人物头像和场景分别使用 4×4 与 5×2 的 WebP 图集，共覆盖 26 个素材位置。剧情中使用的 4 张独立角色立绘、首页背景和分享缩略图不在这 26 个位置内。
