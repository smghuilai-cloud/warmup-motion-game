// Entry point: menu, camera setup, tracking loop and game wiring.

import { Game } from './game/game.js';
import { UI } from './game/ui.js';
import { AudioEngine } from './game/audio.js';
import { Effects } from './render/effects.js';
import { CameraPreview } from './render/camera-preview.js';
import { MoveDetector } from './motion/detectors.js';
import { Tracker, startCamera, stopCamera } from './motion/tracker.js';
import { MODES } from './config.js';

const warmup = document.getElementById('warmup');
const cameraVideo = document.getElementById('camera-source');
const params = new URLSearchParams(location.search);

const ui = new UI(warmup);
const effects = new Effects(document.getElementById('fx'));
const audio = new AudioEngine(warmup);
const tracker = new Tracker();
const detector = new MoveDetector();
const preview = new CameraPreview(document.getElementById('camera-canvas'), cameraVideo);
const setupPreview = new CameraPreview(document.getElementById('setup-canvas'), cameraVideo);
setupPreview.guide = true;

const game = new Game({ video: warmup, ui, audio, tracker, preview, effects, detector });

const state = {
  mode: 'quick',
  stream: null,
  cameraReady: false,
  modelsReady: false,
  trackerStarted: false,
  fallback: false,
  starting: false,
  readyAt: 0,
  lastStatus: 0,
  lastSetup: 0,
  autoStarted: false,
};

function messageForCameraError(err) {
  if (!err) return '未知错误。';
  if (err.name === 'NotAllowedError') return '摄像头权限被拒绝。请在地址栏的权限设置里允许摄像头，然后重试。';
  if (err.name === 'NotFoundError') return '没有找到摄像头。插上摄像头，或者用“不用摄像头”继续。';
  if (err.name === 'NotReadableError') return '摄像头被其他程序占用了。关掉会议软件或相机应用后再试。';
  if (err.name === 'SecurityError') return '浏览器阻止了摄像头。请用 http://127.0.0.1 或 https 打开这个页面。';
  return err.message || '摄像头没有打开。';
}

function isLocalHost() {
  return ['localhost', '127.0.0.1', '::1', ''].includes(location.hostname);
}

async function toggleFullscreen() {
  if (!document.fullscreenEnabled) {
    ui.toast('这个浏览器不支持全屏；可以直接按 F11 / Ctrl+Cmd+F。');
    return;
  }
  try {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
    } else {
      await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    }
  } catch (err) {
    console.warn('Fullscreen failed', err);
    ui.toast('全屏没有打开，可以按 F11 试试。');
  }
}

function tryFullscreen() {
  if (!document.fullscreenEnabled || document.fullscreenElement) return;
  document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
}

async function shareGame() {
  const url = location.protocol === 'file:'
    ? ''
    : `${location.origin}${location.pathname}`;
  if (!url) {
    ui.toast('请先把游戏部署到 HTTPS 网址，再分享链接。见 SHARE.md。', 5000);
    return;
  }
  if (navigator.share) {
    try {
      await navigator.share({
        title: 'MOVE! 体感热身秀',
        text: '用摄像头玩的热身游戏：拍手、出拳、高抬腿。',
        url,
      });
      return;
    } catch (err) {
      if (err?.name === 'AbortError') return;
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    ui.toast(isLocalHost()
      ? '链接已复制。但这是本机地址，别人打不开；部署到公网后用同一按钮分享。见 SHARE.md。'
      : '链接已复制，发给朋友吧。', 4200);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = url;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    let copied = false;
    try { copied = document.execCommand('copy'); } catch { copied = false; }
    ta.remove();
    if (copied) {
      ui.toast(isLocalHost()
        ? '已复制本机地址；别人打不开。部署到公网后再分享公网链接。'
        : '链接已复制，发给朋友吧。', 4200);
    } else {
      ui.toast(`复制失败，手动复制：${url}`, 7000);
    }
  }
}

function setMenuLoop() {
  warmup.loop = true;
  warmup.muted = true;
  warmup.volume = 0;
  try { warmup.currentTime = 0; } catch { /* metadata not ready yet */ }
  warmup.pause();
}

function stopTracker() {
  if (state.trackerStarted) {
    tracker.stop();
    state.trackerStarted = false;
  }
}

function stopStream() {
  stopCamera(state.stream);
  state.stream = null;
  cameraVideo.srcObject = null;
  state.cameraReady = false;
}

function goHome() {
  stopTracker();
  stopStream();
  game.quit();
  state.fallback = false;
  state.starting = false;
  state.autoStarted = false;
  state.cameraReady = false;
  state.readyAt = 0;
  ui.setCameraEnabled(true);
  ui.setScreen('menu');
  ui.setBeginEnabled(false);
  setMenuLoop();
  history.replaceState(null, '', location.pathname);
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
}

async function ensureCamera() {
  if (state.cameraReady && cameraVideo.srcObject) return true;
  ui.setSetupStatus('正在打开摄像头…', true);
  try {
    state.stream = await startCamera(cameraVideo);
    state.cameraReady = true;
    ui.setSetupStatus('摄像头已连接', true);
    return true;
  } catch (err) {
    console.warn('Camera error', err);
    ui.showError(messageForCameraError(err));
    return false;
  }
}

async function ensureModels() {
  if (state.modelsReady) {
    ui.setModelProgress({ text: '识别引擎就绪', value: 1 });
    return true;
  }
  try {
    await tracker.load((p) => ui.setModelProgress(p));
    state.modelsReady = true;
    ui.setModelProgress({ text: '识别引擎就绪', value: 1 });
    return true;
  } catch (err) {
    console.error('Model load failed', err);
    ui.showError(`识别模型没有加载成功：${err.message || err}。可以重试，或者不用摄像头继续。`);
    return false;
  }
}

function maybeStartTracker() {
  if (!state.cameraReady || !state.modelsReady || state.trackerStarted) return;
  tracker.start(cameraVideo, {
    onFrame: (frame) => {
      window.__frame = frame;
      game.onFrame(frame);
      updateSetupFromFrame(frame);
    },
    onError: (err) => {
      console.error('Tracker stopped', err);
      ui.showError('识别引擎运行中断了。可以重试，或者不用摄像头继续。');
    },
    onStatus: (status) => {
      const now = performance.now();
      if (now - state.lastStatus > 450) {
        state.lastStatus = now;
        ui.setCamera(status);
      }
    },
  });
  state.trackerStarted = true;
}

function updateSetupFromFrame(frame) {
  if (ui.screen !== 'setup') return;
  const hands = Math.min(2, frame?.actors?.length || 0);
  const legs = Boolean(frame?.pose?.legsVisible);
  const body = Boolean(frame?.pose);
  const now = performance.now();
  if (now - state.lastSetup < 220) return;
  state.lastSetup = now;

  setupPreview.guide = !body;
  ui.setSetupCheck('hands', hands > 0 ? 'ok' : 'warn', hands > 0 ? `${hands} / 2` : '未识别');
  ui.setSetupCheck('legs', legs ? 'ok' : 'warn', legs ? '已入镜' : '没看到');
  ui.setSetupCheck('light', body ? 'ok' : 'warn', body ? '可用' : '看不到人');

  if (hands > 0 && legs) {
    ui.setSetupStatus('双手和双腿都看到了 · 可以开始', true);
    ui.setSetupTip('很好。站住别动，开始后跟着视频做动作。');
  } else if (hands > 0) {
    ui.setSetupStatus('双手 OK · 退后一步让双腿入镜', true);
    ui.setSetupTip('WALK 需要看到膝盖和脚踝。看不到时，这一轮会自动改成摆臂。');
  } else {
    ui.setSetupStatus('站进画面，举起双手', false);
    ui.setSetupTip('把肩膀、双手、膝盖和脚踝都放进画面里。');
  }

  // Never trap the player behind perfect detection.
  if (state.cameraReady && state.modelsReady && now - state.readyAt > 1200 && ui.el.begin.disabled) {
    ui.setBeginEnabled(true, '开始热身');
  }
}

function updateReady() {
  if (state.cameraReady && state.modelsReady) {
    state.readyAt = performance.now();
    ui.setBeginEnabled(true, '开始热身');
    ui.setSetupStatus('摄像头与识别引擎就绪', true);
    maybeStartTracker();
  }
}

async function startFlow(mode = 'quick') {
  if (state.starting) return;
  state.mode = MODES[mode] ? mode : 'quick';
  state.fallback = false;
  state.starting = true;
  state.readyAt = 0;
  state.autoStarted = false;
  game.setMode(state.mode);
  audio.unlock();
  ui.setCameraEnabled(true);
  ui.setScreen('setup');
  ui.setModelProgress({ text: '打开摄像头', value: 0.02 });
  ui.setSetupCheck('hands', 'warn', '检测中');
  ui.setSetupCheck('legs', 'warn', '检测中');
  ui.setSetupCheck('light', 'warn', '自动');
  ui.setSetupStatus('正在打开摄像头…', true);
  ui.setBeginEnabled(false, '准备中');
  ui.setSetupTip('提示：退后一步，让双手和双腿都进入画面。');
  setupPreview.guide = true;

  const [camOk, modelsOk] = await Promise.all([ensureCamera(), ensureModels()]);
  if (!camOk || !modelsOk) {
    state.starting = false;
    return;
  }
  updateReady();
  state.starting = false;

  if (params.get('autostart') && !state.autoStarted && params.get('screen') !== 'setup') {
    state.autoStarted = true;
    setTimeout(() => beginGame(), 450);
  }
}

async function beginGame() {
  if (state.starting) return;
  audio.unlock();
  tryFullscreen();
  setupPreview.guide = false;
  const t = Number(params.get('t') || 0);
  await game.start(state.mode, { fallback: state.fallback });
  if (t > 0) game.seek(t);
  if (params.get('finish') === '1') {
    setTimeout(() => game.finish(), 1200);
  }
  if (params.get('freeze') === '1') {
    setTimeout(() => warmup.pause(), 400);
  }
}

function useFallback(reason) {
  state.fallback = true;
  state.starting = false;
  stopTracker();
  stopStream();
  ui.setCameraEnabled(false);
  ui.setScreen('setup');
  ui.setBeginEnabled(true, '开始热身');
  ui.setSetupStatus(reason || '键盘模式 · 空格或点击计分', false);
  ui.setModelProgress({ text: '键盘 / 点击模式', value: 1 });
  setTimeout(() => beginGame(), 350);
}

/* ------------------------------------------------------------- wiring */
ui.on('mode', (mode) => startFlow(mode));
ui.on('begin', () => beginGame());
ui.on('skipCamera', () => useFallback('键盘模式 · 空格或点击计分'));
ui.on('pause', () => game.pause());
ui.on('resume', () => game.resume());
ui.on('restart', () => {
  state.autostart = false;
  game.restart();
});
ui.on('quit', () => goHome());
ui.on('again', () => {
  game.start(game.mode, { fallback: state.fallback });
});
ui.on('change', () => goHome());
ui.on('home', () => goHome());
ui.on('retry', () => startFlow(state.mode));
ui.on('fallback', () => useFallback('键盘模式 · 空格或点击继续'));
ui.on('sound', () => {
  const muted = !audio.muted;
  audio.unlock();
  audio.setMuted(muted);
  ui.setSoundMuted(muted);
});
ui.on('skipIntro', () => game.seek(13.2));
ui.on('fullscreen', () => toggleFullscreen());
ui.on('share', () => shareGame());
document.addEventListener('fullscreenchange', () => ui.setFullscreen(Boolean(document.fullscreenElement)));

document.getElementById('cam-expand').addEventListener('click', () => {
  ui.toggleCameraSize();
});

document.addEventListener('keydown', (e) => {
  if (e.code === 'Space' || e.code === 'Enter') {
    if (game.phase === 'playing') {
      e.preventDefault();
      game.forceRep(0.82);
    }
  } else if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') {
    if (e.key === 'Escape' && document.fullscreenElement) return;
    if (game.phase === 'playing') game.pause();
    else if (game.phase === 'paused') game.resume();
  } else if (e.key === 'm' || e.key === 'M') {
    const muted = !audio.muted;
    audio.unlock();
    audio.setMuted(muted);
    ui.setSoundMuted(muted);
  } else if (e.key === 'f' || e.key === 'F') {
    toggleFullscreen();
  }
});

document.getElementById('app').addEventListener('pointerdown', (e) => {
  if (e.target.closest('button') || e.target.closest('.screen')) return;
  if (game.phase === 'playing') game.forceRep(0.78);
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden && game.phase === 'playing') game.pause();
});

window.addEventListener('beforeunload', () => {
  stopTracker();
  stopStream();
});

/* ------------------------------------------------------------- loop */
let lastNow = performance.now();
function frameLoop(now) {
  const dt = Math.min(0.05, (now - lastNow) / 1000);
  lastNow = now;

  if (ui.screen === 'setup') setupPreview.render(dt);
  if (ui.screen === 'game' || ui.screen === 'pause') preview.render(dt);

  game.update(now);
  effects.update(dt);
  effects.draw();
  requestAnimationFrame(frameLoop);
}

/* ------------------------------------------------------------- debug */
window.__game = {
  get state() {
    return {
      phase: game.phase,
      mode: game.mode,
      score: game.score,
      combo: game.combo,
      time: warmup.currentTime,
      move: game.currentMove?.id || null,
      reps: game.currentRound?.reps || 0,
      camera: state.cameraReady,
      models: state.modelsReady,
      fallback: state.fallback,
      screen: ui.screen,
    };
  },
  start: (mode = 'quick') => startFlow(mode),
  begin: () => beginGame(),
  forceRep: (q = 0.86) => game.forceRep(q),
  seek: (t) => game.seek(t),
  finish: () => game.finish(),
  pause: () => game.pause(),
  resume: () => game.resume(),
  home: () => goHome(),
  clickMode: (mode) => startFlow(mode),
};

/* -------------------------------------------------------------- boot */
ui.showMenu();
setMenuLoop();
requestAnimationFrame(frameLoop);

if (params.get('bot') === '1') game.bot = true;
if (params.get('autostart') && params.get('screen') !== 'setup') {
  const mode = params.get('autostart') === 'full' ? 'full' : 'quick';
  startFlow(mode);
} else if (params.get('screen') === 'setup') {
  startFlow(params.get('autostart') === 'full' ? 'full' : 'quick');
}

// The "start" button is enabled as soon as both inputs are ready; allow a
// little extra time for the first frame so the checks can light up.
setInterval(() => {
  if (ui.screen !== 'setup') return;
  if (state.cameraReady && state.modelsReady && ui.el.begin.disabled) {
    ui.setBeginEnabled(true, '开始热身');
  }
  if (state.cameraReady && state.modelsReady) maybeStartTracker();
}, 900);
