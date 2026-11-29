# MOVE! 体感热身秀

把 `运动互动TV-WarmUp-source-1920x1080.mp4` 变成一局用摄像头玩的互动热身游戏。

摄像头会同时看你的**双手**和**双腿**：拍手、指天、敲两下、扇风、出拳、砸拳、摇手指、投掷、原地高抬腿、挥手告别。视频里的口令一出现，跟着做，游戏负责数次数、连击和得分。

## 在线玩 / 发给朋友

**<https://smghuilai-cloud.github.io/warmup-motion-game/>**

这是 HTTPS 地址，手机或电脑打开后允许摄像头即可。页面右上角有「分享」按钮，会复制这个链接。

如果自己改了代码，重新推送到 GitHub 后，Actions 会自动更新这个网址。部署细节见 [SHARE.md](SHARE.md)。

![游戏中](docs/screenshots/03-game.png)

> 截图里的绿色画面是 Chrome 的虚拟摄像头测试图，不是真实摄像头。真人游玩时会看到镜像的自己和骨架。

## 快速开始（本地）

Windows 下双击 `start.bat`，或在本目录运行：

```bash
node server.mjs
```

然后打开 <http://127.0.0.1:4173>。

- 摄像头只在 `localhost` / `https` 下可用；本地开发用 `127.0.0.1`。
- 第一次点模式卡片时浏览器会请求摄像头权限。
- **不需要 `npm install`**：MediaPipe 的 JS、wasm 和模型都已经放进 `vendor/`、`wasm/`、`models/`。
- 没有摄像头，或在权限弹窗里拒绝后，可以点「不用摄像头」用空格 / 鼠标继续。
- 画面和视频都只在本机处理，不会上传。
- `F` 或右上角按钮进入 / 退出全屏；开始游戏时会自动尝试全屏。
- 首页、游戏中、结算页都有分享按钮；部署在 HTTPS 上后复制的是公网链接。

## 怎么玩

1. 选「快速热身」（第一组，约 3 分钟）或「完整挑战」（两组，约 6 分钟）。
2. 站到摄像头前。双手举到胸口以上，膝盖和脚踝尽量入镜。
3. 看屏幕左下角的动作卡，跟着视频里的口令做。每做一次会加分、涨连击。
4. 每个动作有目标次数；达标后回合结束会额外加分。

### 动作表

| 英文口令 | 中文 | 怎么算一次 |
| --- | --- | --- |
| CLAP | 拍手 | 双手靠近再分开 |
| POINT | 指天 | 食指伸出、手举过肩，保持约 0.3 秒 |
| KNOCK | 敲两下 | 握拳向前敲两下 |
| FAN | 扇风 / 擦窗 | 张开手掌，左右扇动，或像擦窗户一样画圈 / 上下抹动 |
| PUNCH | 出拳 | 握拳向镜头方向快速出击 |
| FIST SLAM | 砸拳 | 握拳向下砸 |
| SHAKE FINGER | 摇手指 / 滑屏 | 食指伸出左右摇，或像滑手机屏幕一样滑一下 |
| THROW IT | 投出去 | 张开手向上 / 向前快速甩出 |
| WALK | 原地高抬腿 | 左右膝盖交替抬高；看不到腿时改成摆臂 |
| SAY BYE | 挥手告别 | 手举高，左右挥手一个来回 |

### 键盘 / 鼠标兜底

- `空格` / `Enter`：完成一次当前动作（没有摄像头时用）。
- 鼠标点击画面：同样计一次。
- `P` / `Esc`：暂停 / 继续；全屏时按 `Esc` 先退出全屏。
- `M`：静音。
- `F`：进入 / 退出全屏；开始游戏时也会自动尝试全屏。
- 片头右上角有「跳过片头」；首页、游戏中、结算页有分享按钮。

## 识别是怎么做的

```
摄像头 1280×720
   ├─ MediaPipe Hand Landmarker → 每只手 21 个点 → 手指伸直 / 握拳 / 食指
   └─ MediaPipe Pose Landmarker → 全身 33 个点 → 肩、肘、腕、髋、膝、踝
        ↓
   同一帧融合成 actors（左右手 + 身体）
        ↓
   只运行当前动作的检测器（避免十个动作互相抢事件）
        ↓
   计次、连击、分数、粒子、音效
```

- 手部：掌心位置、手掌尺度、四指弯曲程度、食指是否伸出、手的速度和深度变化。
- 腿部：髋—膝—踝角度、脚踝相对站立基线的抬高量、左右交替。
- `WALK` 如果髋 / 膝 / 踝的可见度不够，会自动接受「摆臂原地走」，并在摄像头面板里提示 `双腿 --`。
- 所有坐标先镜像到「自拍」空间，画面与骨架对齐。

详细阈值在 `src/motion/detectors.js`，每个动作的 `target` 和视频时间线在 `src/config.js`。

## 视频时间线

口令时间点是从原视频逐秒 OCR 出来的，和视频里的卡片对齐：

| 时间 | 动作 | 时间 | 动作 |
| --- | --- | --- | --- |
| 0:00 | 片头 GET UP | 3:15 | 休息 |
| 0:13 | CLAP | 3:22 | CLAP |
| 0:27 | POINT | 3:36 | POINT |
| 0:45 | KNOCK | 3:54 | KNOCK |
| 0:59 | FAN | 4:08 | FAN |
| 1:23 | PUNCH | 4:33 | PUNCH |
| 1:44 | FIST SLAM | 4:53 | FIST SLAM |
| 2:03 | SHAKE FINGER | 5:12 | SHAKE FINGER |
| 2:18 | THROW IT | 5:27 | THROW IT |
| 2:41 | WALK | 5:50 | WALK |
| 2:55 | SAY BYE | 6:04 | SAY BYE |
| 3:15 | 第一组结束 | 6:23 | 收尾 |

- 快速模式在 3:15 结束（打完第一组的 SAY BYE）。
- 完整模式在 6:23 结束（两组都打完）。
- 视频转成 1280×720，45 MB，支持 Range 拖动。

## 得分

- 每次成功动作：`(60 + 动作质量 × 80) × 连击倍率`，质量 ≥ 0.9 再 +25。
- 连击倍率：`1 + min(连击, 20) × 0.05`，最高 2 倍。
- 单个动作达到目标次数：回合结束 +250。
- 结算显示 S / A / B / C / D、完成度、动作质量、最高连击和每个动作的明细。

## 文件结构

```
index.html              页面与所有界面层
styles.css              视觉样式、响应式布局
src/
  main.js               启动流程：首页 → 摄像头校准 → 游戏
  config.js             动作表、目标次数、视频时间线、模式
  motion/
    landmarks.js        关键点数学、手指特征、身体特征
    tracker.js          摄像头、两个 MediaPipe 模型、逐帧融合
    detectors.js        十个动作的判定器
  game/
    game.js             时钟、回合、计分、暂停、结算
    scoring.js          纯结算计算（可单测）
    ui.js               DOM 更新
    audio.js            Web Audio 音效
    icons.js            SVG 线图标
  render/
    camera-preview.js   镜像摄像头 + 骨架面板
    draw.js             骨架 / 手 / 引导线绘制
    effects.js          全屏粒子、光环、闪白
media/
  warmup.mp4            转码后的游戏视频
  poster.jpg            首页海报
models/                 手部 + 姿态 .task 模型
wasm/                   MediaPipe wasm
vendor/                 MediaPipe vision bundle
tests/                  23 个无浏览器单测
scripts/capture.mjs     用 Chrome CDP 截取各页面
selftest.html           对静态图片跑模型的自测页
docs/screenshots/       首页 / 校准 / 游戏 / 暂停 / 结算 / 手机截图
```

## 开发与验证

```bash
node tests/run.mjs        # 23 个单元测试
node server.mjs           # 本地服务
node scripts/capture.mjs  # Chrome 截图 + 20 个时间线冒烟测试
```

`scripts/capture.mjs` 默认使用：

```
C:\Program Files\Google\Chrome\Application\chrome.exe
```

可用 `CHROME_PATH` 覆盖。它需要 Chrome 能创建调试端口；在本项目的受限 Windows 沙箱里，这一步需要放宽文件/进程权限。

### 已验证

- 23 个单元测试全部通过：十个动作、擦窗 / 滑屏变体、腿部交替、静默误触、结算排名。
- Chrome headless 真实渲染：首页、校准页、游戏中、暂停、结算、390×844 手机布局，无 JS 异常。
- 20 个视频口令全部映射到正确动作，完整时间线冒烟测试 `20 / 20`。
- 对真实手部照片跑 MediaPipe：检测到 1 只手，并正确归类为 `open`。
- 对真实人物画面跑 Pose：输出 33 个关键点；该帧脚踝被遮挡，`legsVisible=false`，符合预期。
- 已部署到 GitHub Pages，并在公网地址用 Chrome 跑通首页、模型加载、游戏、暂停、结算、手机布局和 20 个回合，0 条 JS 异常。
- 全屏使用标准 Fullscreen API；Chrome headless 不支持该 API，所以按钮没有在无头浏览器里点开成功，真实窗口下应正常。

### 没有验证

- **没有用真实摄像头做连续手势测试**。当前机器只有虚拟摄像头 / 静态图，无法验证真人做拍手、敲拳、高抬腿时的阈值手感。第一次真人试玩后，最可能需要调的是 `KNOCK` 的 z 轴阈值和 `WALK` 的抬腿阈值。
- 没有测过低端集显上的帧率。两个模型同时在跑；如果掉帧，优先把摄像头分辨率降到 960×540，或把姿态模型改成隔帧运行。
- 没有测 Safari / Firefox 的摄像头权限差异。
- 没有做正式音压测量；音效是程序合成的。

## 调参入口

- `src/motion/detectors.js`：`clapNear` / `clapFar`，各动作的速度、位移、冷却时间。
- `src/motion/tracker.js`：摄像头分辨率、检测节流、模型置信度。
- `src/config.js`：动作目标次数、视频起止时间、模式时长。
- `src/motion/landmarks.js`：手指伸直 / 握拳的几何判定。
- `src/game/game.js`：计分公式、连击冷却、回合奖励。

## 许可与来源

见 [CREDITS.md](CREDITS.md)。游戏代码为 MIT；视频素材由使用者提供，请自行确认其使用权限。

