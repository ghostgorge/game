# 荒岛六十日

**在线玩：https://ghostgorge.github.io/game/**

3D 荒岛求生 + 经营游戏。五个人漂到一座没有名字的岛上，补给船第 60 天早上七点会来。你来安排谁去打水、谁去捕鱼、房子盖在哪里、先学哪门手艺，把一堆篝火经营成村落、城镇，直到工业镇。

- **六十日**：等到第 60 天，让尽可能多的人上船。一局约 20 分钟（4 倍速）到 80 分钟（1 倍速）。
- **无尽**：船每六十天来一回，走不走由你。每一轮都比上一轮更难，比的是文明分。

每个种子是一座不同的岛：地形、天气、三条"岛的脾气"、灾害日程和各处藏着的东西都会变。随时可以暂停，进度自动保存在浏览器里。桌面和手机都能玩。

## 运行

需要 Node.js 22.18 或更新版本。

```bash
npm install
npm run dev            # 开发，浏览器打开终端里显示的地址
npm run build          # 生成 dist/，可部署到任何静态网站
npm run build:single   # 生成 dist-single/index.html，一个文件，双击就能玩
```

在线版放在 `gh-pages` 分支，里面只有 `npm run build` 生成的 `dist/` 内容和一个空的 `.nojekyll`。更新在线版：重新打包，把 `dist/` 的内容提交到这个分支并推送，一两分钟后生效。

## 操作

| 操作 | 桌面 | 手机 |
|---|---|---|
| 移动视角 | 拖动，或 W A S D | 单指拖动 |
| 旋转 / 缩放 | 右键拖动 / 滚轮 | 双指 |
| 看详情 | 点人、建筑、资源点 | 同左 |
| 暂停 / 变速 | 空格 / 1 2 3 | 右上角按钮（倍速键点一下换一档） |
| 排班、建造、手艺、地图、营地、日志 | J B T M C L | 底部按钮 |

## 目录

| 目录 | 内容 |
|---|---|
| `src/core` | 游戏规则与模拟，不依赖浏览器 |
| `src/render` | Three.js 三维场景 |
| `src/ui` | Vue 界面 |
| `src/audio` | 程序合成的音效与配乐 |
| `tools` | 平衡实验 |
| `tests` | 规则测试 |

## 调数值

数值集中在 `src/core/config.ts` 和 `src/core/data/`（建筑等级在 `levels.ts`，手艺树在 `techs.ts`，岛的脾气在 `traits.ts`，地区与航线在 `regions.ts`）。改完用实验看效果，不靠感觉：

```bash
npm test                                          # 规则测试
npm run balance -- 20 normal                      # 各种打法各跑 20 局
npm run balance -- 4 normal casual,steady 130     # 无尽模式跑到第 130 天
npm run sweep -- policy.hours 0,1,2,3             # 控制变量：只改工时，其余全部不变
npm run sweep -- exploreRisk 0.5,1.5,3 explorer   # 只改探索风险，用探险打法
```

- [设计说明](docs/DESIGN.md)：每条规则为什么这样定
- [平衡报告](docs/BALANCE.md)：实验结果
