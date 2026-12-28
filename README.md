# 活体身体说明书（Q 版治愈系人体解剖科普游戏）

一套代码同时支持 **独立手机 H5 网页**、**小红书小工具** 与 **抖音小站互动内容** 三端发布。

## 核心玩法

- **主舞台 · Q 版人体手账标本台**：暖奶油纸感 + 柔和马卡龙色 + 软萌呼吸/跳动 Q 版器官。
- **6 大明星器官（拼装归位 + 专属开工微游戏 + 科普真相卡）**：
  1. **心脏**（节拍泵房：窦房结自主发电 → 房室结 0.1s 延时 → 心室泵血）
  2. **肺**（网球场换气：右 3 叶左 2 叶不对称肺叶 + 吸氧躲烟雾）
  3. **肝脏**（血糖大管家：葡萄糖存糖原仓 + 拦截酒精）
  4. **胃与十二指肠**（消化接力站：胃酸分解肉蛋白 + 胆汁乳化油脂）
  5. **肾脏**（质检小筛网：180 升血浆 99% 重吸收 + 右肾略低彩蛋）
  6. **眼睛**（睫状肌对焦：调晶状体凸度 + 眨眼铺泪膜）
- **6 大【身体急诊室】互动排障病例**：耳石症滚珠复位、右腹隐痛透视辨位、胃食管反流阀门、一紧张就想上厕所呼吸安抚、盯屏眼干 20-20-20 急救、肾结石喝水稀释冲刷。
- **《我的身体了解度体检单》**：3:4 高清手账海报生成与晒证。

## 三端平台差异化能力

| 平台 | 构建命令 | 产物位置 | 平台专属定制 |
| --- | --- | --- | --- |
| **独立手机 H5** | `npm run build:web` | `dist/` | `localStorage` 存档、PNG 体检单下载、挑战链接分享 |
| **小红书小工具** | `npm run pack:xhs` | `dist-xhs/` + `body-manual-xhs.zip` | 经典 IIFE 纯离线包、`window.xhs.miniTool` 排行榜（`submitScore`/`getRankList`/`getMyRank`）、`postNote` 一键带图发笔记、`JS-MEDIA-001` 合规保存相册、`rewardAuthor` 赞赏、`window.xhs.AI` 免费官方大模型器官陪聊 |
| **抖音小站互动内容** | `npm run pack:douyin` | `douyin-app/` + `body-manual-douyin.zip` | `scenes/feed.js`（3 秒单击钩子 + 主题自绘 `dy.enterDetail()` 入口）+ `scenes/detail.js` 完整游乐场、`dy` 云存档、离线 44.1 kHz MP3 音频池、零缺字 `.ttf` 字体子集 |

## 本地运行与验收

```bash
npm install
npm run dev          # 启动本地 H5 开发服（http://localhost:5175/）
npm run build:web    # 构建 H5 版
npm run pack:xhs     # 构建并打包小红书小工具 ZIP
npm run pack:douyin  # 构建并打包抖音小站互动内容 ZIP
npm run check:douyin # 抖音小站 CLI 合规校验
```
