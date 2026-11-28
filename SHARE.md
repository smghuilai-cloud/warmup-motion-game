# 把游戏发给别人玩

摄像头只在 **HTTPS** 或 **localhost** 下工作。所以不能直接把 `E:\...` 的本地路径发给朋友——对方的浏览器会拒绝摄像头。需要把整个文件夹放到一个 HTTPS 静态网站上，或者用临时隧道。

游戏已经改成**相对路径**，放在网站根目录或子目录（例如 GitHub Pages 的 `/warmup-motion-game/`）都能跑。

## 方式 A：GitHub Pages（推荐，永久链接）

适合：想有一个长期可用的网址，朋友点开就能玩。

1. 在 GitHub 新建一个 **Public** 仓库，例如 `warmup-motion-game`。
2. 把这个文件夹里的所有文件上传上去（GitHub Desktop 拖进去最简单；命令行见下）。
3. 仓库 **Settings → Pages → Build and deployment**：
   - Source 选 **GitHub Actions**（仓库里已经带了 `.github/workflows/pages.yml`）。
   - 或者 Source 选 **Deploy from a branch**，分支 `main`，目录 `/ (root)`。
4. 等 1–2 分钟，网址是：

   ```
   https://<你的用户名>.github.io/warmup-motion-game/
   ```

5. 用手机/另一台电脑打开，允许摄像头，试玩一局。

命令行版本（在本目录）：

```bash
git init -b main
git add .
git commit -m "MOVE! warm-up game"
gh repo create <你的用户名>/warmup-motion-game --public --source=. --remote=origin --push
gh api -X POST repos/<你的用户名>/warmup-motion-game/pages \
  -f build_type=workflow
```

> 文件夹约 97 MB，其中视频 45 MB、MediaPipe wasm/模型约 50 MB。GitHub Pages 单文件上限 100 MB、站点上限 1 GB，放得下。

## 方式 B：Netlify Drop（不用命令行）

1. 打开 <https://app.netlify.com/drop>。
2. 把整个 `互动游戏` 文件夹拖进去。
3. 等上传完成，会得到一个 `https://....netlify.app` 的 HTTPS 网址。
4. 注册/登录后可把站点认领，避免过期。

> 如果 Netlify 对单次拖拽大小有限制，先删掉 `docs/`、`tests/`、`scripts/` 再拖；游戏运行只需要 `index.html`、`styles.css`、`src/`、`media/`、`models/`、`wasm/`、`vendor/`。

## 方式 C：临时 HTTPS 链接（本机开着才有效）

适合：现在就发给朋友试一下，不打算长期维护。

本机已装 `cloudflared`，在游戏服务运行时另开一个终端：

```bash
cloudflared tunnel --url http://127.0.0.1:4173
```

它会打印一个 `https://....trycloudflare.com` 的地址。把这个地址发给朋友即可。

注意：

- 你的电脑和 `node server.mjs` 必须一直开着。
- 免费 quick tunnel 的地址是临时的，重启后变化。
- 上传 45 MB 视频，第一次打开会慢一点。

## 方式 D：打包发给别人，对方自己运行

适合：对方有 Windows 电脑和 Node.js，愿意双击运行。

1. 把整个文件夹压缩成 ZIP（不要包含 `node_modules`、`ref`、`.npm-cache`）。
2. 对方解压后双击 `start.bat`，浏览器打开 `http://127.0.0.1:4173`。
3. 摄像头在 localhost 下可用。

这个方式不需要公网，但对方必须装 Node.js。

## 分享按钮

页面右上角（首页 / 游戏中 / 结算页）有分享按钮：

- 支持系统分享的浏览器会调起分享面板。
- 否则复制当前网址。
- 如果当前是 `127.0.0.1`，会提示“这是本机地址，别人打不开”——部署到 HTTPS 后再点就会复制公网链接。

## 检查清单

- [ ] 网址是 `https://` 开头（或 `http://127.0.0.1`）。
- [ ] 打开后能看到首页海报，不是 404。
- [ ] 点模式卡片能弹出摄像头权限。
- [ ] 允许后校准页能看到自己和骨架。
- [ ] 视频能播放、能暂停、能全屏。
- [ ] 分享按钮复制的是公网网址，不是 `127.0.0.1`。

## 版权提醒

`media/warmup.mp4` 是使用者提供的视频。公开部署前请确认你拥有它的公开传播权；如果不确定，把视频换成自己的素材，或只在自己人之间用临时链接。
