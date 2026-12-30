# 甄嬛 MBTI 改命局

以宫廷剧情互动呈现不同人格的判断方式。选择自己的初始 MBTI 和一个想挑战的目标人格，在十轮情境中作出选择，观察后果与目标人格的思考差异，并生成可分享的荣格功能雷达报告。

[在线体验](https://weixian1.github.io/zhenhuan-mbti-mobile-demo/)

## 功能

- 16 种初始人格，自动排除与初始人格相同的目标人格。
- 10 轮剧情，每轮 4 个选项，共 40 个可体验的分支。
- 分支回响、目标人格契合度、功能解释及场景推理。
- 荣格八维雷达、十轮选择回放和基于 URL Hash 的报告分享。
- 移动端 WebP 图集、首屏预加载及角色立绘异步解码。

最终契合度按照十轮单项契合度的平均值计算，雷达图用于展示本局选择对应的荣格功能分布及目标人格的功能栈。

## 内容维护

静态站点通过 GitHub Pages 发布，无需服务端或实时模型调用。剧情、人物卡及功能映射维护在 `content/`，经过 JSON Schema 和规则校验后生成浏览器运行的 `content.js`，交互代码保存在 `app.js`。

```bash
node scripts/validate-content.mjs
node scripts/build-content.mjs
node --check app.js
```

详细生成规范与内容操作流程见 [内容管线说明](README_CONTENT_PIPELINE.md)。验收记录见 [QA_REPORT.md](QA_REPORT.md)。

本产品以 MBTI 和荣格功能作为大众化性格理解框架，供娱乐和自我观察使用，不属于心理测评或诊断。
