# HANDOVER — MOVE! 体感热身秀

日期：2026-11-28  
状态：**已部署到 GitHub Pages，可发链接给别人玩；已通过无摄像头自动化验证，尚未用真人连续动作调过阈值。**

在线地址：<https://smghuilai-cloud.github.io/warmup-motion-game/>  
仓库：<https://github.com/smghuilai-cloud/warmup-motion-game>

## 1. 这次交付了什么

一个零构建的本地网页游戏：

- 输入视频：`E:\Downloads\运动互动TV-WarmUp-source-1920x1080.mp4`（6:26，1920×1080，30 fps）。
- 转码为 `media/warmup.mp4`（1280×720，45 MB，AAC 128k，faststart）。
- 视频里的口令时间点用 Windows OCR 逐秒提取，映射成 20 个回合（两组 × 10 个动作）。
- MediaPipe Hand Landmarker（21 点 / 手）+ Pose Landmarker（33 点 / 全身），每帧融合。
- 只运行当前口令对应的检测器；每个动作有独立阈值、冷却、质量评分。
- 摄像头面板显示镜像画面、骨架、左右手颜色、命中光环。
- 首页、校准、游戏 HUD、暂停、结算、错误页、手机布局。
- Web Audio 程序音效；无音频文件。
- 无摄像头时可用空格 / 鼠标继续；`WALK` 看不到腿时自动以摆臂兜底。
- 23 个无浏览器单测；Chrome CDP 截图与 20 个时间线冒烟测试。

## 2. 已验证

| 项目 | 命令 / 方法 | 结果 |
| --- | --- | --- |
| 动作判定单测 | `node tests/run.mjs` | 23 / 23 通过，包含擦窗 / 滑屏变体 |
| 时间线映射 | `node scripts/capture.mjs` 中的 full 模式检查 | 20 / 20 正确 |
| 页面渲染 | Chrome headless 1600×900 | 首页 / 校准 / 游戏中 / 暂停 / 结算均正常 |
| 手机布局 | Chrome 390×844 DPR 2 | 首页 / 游戏中正常 |
| JS 异常 | CDP `Runtime.exceptionThrown` | 0 条 |
| 手部模型 | `selftest.html` + 真实手部照片 | 1 只手，`open=true` |
| 姿态模型 | `selftest.html` + 真实人物画面 | 33 个点；该帧脚踝遮挡，`legsVisible=false` |
| 视频 Range | Chrome seek 到 176s | 正常 |
| 静态资源 | `/vendor`、`/wasm`、`/models`、`/media` | 200 / 可加载 |
| 公开部署 | GitHub Pages `.../warmup-motion-game/` | 首页、模型、视频 Range、20 个回合均正常 |
| 全屏 / 分享 | 代码 + 按钮 | 全屏在 headless 下被浏览器禁用，未在真实窗口验证；分享按钮会复制公网链接 |

截图见 `docs/screenshots/`。

## 3. 没有验证（重要）

1. **真人连续动作**：没有真实摄像头可用。拍手、敲拳、出拳、高抬腿的手感与阈值没有经过真人试玩。
   - 最可能需要调：`KNOCK` 的 `z` 深度阈值、`WALK` 的抬腿阈值、`PUNCH` 的 `vz` 阈值。
   - 建议先让一个人站在 2–3 米外、全身入镜，用 `?bot=0` 玩一局，观察每个动作的计数。
2. **性能**：SwiftShader 下两个模型只有约 2 fps；真实 GPU 未测。若低端机掉帧：
   - 把 `tracker.js` 的摄像头 `width/height` 降到 960×540；
   - 姿态模型改成每 2 帧跑一次；
   - 或提供「只用手部」模式。
3. **音压**：没有做 p90 / peak 测量；只做了主观音量控制。
4. **Safari / Firefox**：只在 Chrome 158 验证。
5. **手机摄像头**：手机布局只验证了 DOM，没有验证竖屏下的后置/前置摄像头切换。
6. **全屏**：Chrome headless 不支持 Fullscreen API，按钮逻辑没有在真实窗口里点过；真实浏览器里 `F` 和右上角按钮走标准 `requestFullscreen`。
7. **分享**：浏览器剪贴板/系统分享在 headless 下无法完整验证；公网链接本身已用 Chrome 打开并跑通。

## 4. 下一步优先级

1. 真人试玩 10 分钟，按 `KNOCK → WALK → PUNCH` 的顺序调阈值。
2. 增加「校准动作」：在开始前让玩家做一次拍手和一次抬腿，自动记录手掌尺度 / 站立踝线。
3. 性能模式：手部每帧、姿态隔帧；或 960×540 采集。
4. 手机端把视频改成 16:9 上半屏 + 摄像头下半屏，避免竖屏裁掉大半画面。
5. 结算页增加「每个动作的最佳连击 / 最常见失误」。
6. 中英双语切换（当前中文为主、英文口令保留）。

## 5. 设计决策

- **不重新剪辑视频**：保留原视频的口令与节奏，游戏层只叠加 HUD、计分和识别。
- **按口令时间线切回合**：OCR 得到 13 / 27 / 45 / 59 / 83 / 104 / 123 / 138 / 161 / 175 秒等起点；每组 10 个动作，两组重复。
- **只跑当前动作的检测器**：避免“挥手”同时被 FAN / BYE / THROW 抢事件；动作之间不共享状态。
- **手 + 姿态双模型**：手部负责手指细节（point / fist / open），姿态负责腿和身体高度；手部缺失时用姿态手腕兜底。
- **WALK 的摆臂兜底**：桌面摄像头经常看不到腿。与其让这一轮变成死局，不如接受摆臂并明确显示「双腿 --」。
- **暗色广播风**：视频本身是 meme 拼贴，明暗差异大；比赛记分板式的深色 HUD + 顶部渐隐让画面统一。
- **不引入构建工具**：运行时直接由 `server.mjs` 提供 ES modules、wasm、模型；`npm install` 不是必需步骤。

## 6. 踩过的坑

- **`node --test` 在受限 Windows 沙箱里会 `spawn EPERM`**：改成 `tests/run.mjs` 单进程 runner，`node tests/run.mjs` 即可。
- **MediaPipe 资源路径**：最初资源放在 `public/`，但页面从根目录提供，导致 `/models` 404；已把 `media/ models/ wasm/ vendor/` 放到站点根。
- **`media-frame` 海报**：原视频顶部有大字，直接做海报会露出半截 “FAN”；最后换成 18 秒处两只手合掌的暖色实拍帧。
- **暂停按钮空白**：`UI` 里把 `pause` 指向了 `screen-pause` 容器，`innerHTML` 把整个暂停弹窗覆盖了；已拆成 `pauseBtn`。
- **`walk` 状态里的 `last` 被数字覆盖**：同一对象里既有 `last: {left,right}` 又有 `last: now`，导致交替判断失效；已改成 `lastAny`。
- **菜单背景视频的字幕**：原视频 “GET UP!” 大字透过遮罩，和菜单文案打架；最后首页直接隐藏视频，用海报 + 网格渐变。
- **结算页统计被调试脚本污染**：先跑了一局 bot，再 seek 到各回合强制计分，POINT 会多出前一轮的 5 次；最终截图改为新开一局、按目标次数逐回合推进。
- **CDP 截图相对路径**：Chrome headless 的 `--screenshot=ref\...` 不认当前目录；必须传绝对路径。

## 7. 进度日志

- 2026-11-28 11:43 — 读取仓库 README / AGENTS.md / MAKING-A-GAME.md；确认这是手部手势库，不含腿。
- 11:50 — 修复工作区 Windows 权限；逐秒 OCR 原视频，得到 20 个口令时间点。
- 12:00 — 转码视频、下载手部 + 姿态模型、搭建零构建静态站点。
- 12:10 — 完成关键点数学、双模型 tracker、十个动作判定器、18 个单测。
- 12:20 — 完成首页 / 校准 / HUD / 摄像头面板 / 暂停 / 结算。
- 12:30 — Chrome 截图三轮，修正菜单背景、海报、暂停按钮、结果页数据。
- 12:40 — 完整时间线 20/20 通过；整理 README / HANDOVER / CREDITS / 截图。
- 13:05 — 增加全屏按钮、`F` 快捷键、自动全屏、分享按钮（首页 / HUD / 结算页）。
- 13:10 — 资源路径改为相对路径，支持部署到 GitHub Pages 子目录；加 Pages workflow 和 `.nojekyll`。
- 13:13 — 创建公开仓库并推送；GitHub Actions 部署成功。
- 13:18 — 在公网地址用 Chrome 跑通首页、模型加载、游戏、暂停、结算、手机布局和 20 个回合，0 条 JS 异常。
- 2026-11-29 21:15 — 补上 FAN 的「擦窗户」变体（开放手掌上下 / 画圈抹动）和 SHAKE 的「滑手机屏幕」变体（食指单次滑动）；两者都保留原有的扇风 / 摇手指判定。另加三层兜底：3 秒没有得分时，只要手在明显移动就记一次低质量动作，避免整轮无法计分。

## 8. 联系点 / 复现命令

```bash
cd "E:\DeepSeek download\互动游戏"
node server.mjs
# 打开 http://127.0.0.1:4173

node tests/run.mjs
node scripts/capture.mjs
```

如果 `scripts/capture.mjs` 报 Chrome 启动失败，先确认 `CHROME_PATH`，并确保当前终端允许 Chrome 创建调试端口。

