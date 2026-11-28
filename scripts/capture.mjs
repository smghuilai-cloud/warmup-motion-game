import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';

const CHROME = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9334;
const PROFILE = path.resolve('ref/chrome-profile-capture');
const OUT = path.resolve('ref/shots');
const BASE = (process.env.BASE || 'http://127.0.0.1:4173').replace(/\/$/, '');

await fs.rm(PROFILE, { recursive: true, force: true });
await fs.mkdir(OUT, { recursive: true });

const chrome = spawn(CHROME, [
  `--remote-debugging-port=${PORT}`,
  `--user-data-dir=${PROFILE}`,
  '--headless=new',
  '--no-sandbox',
  '--disable-dev-shm-usage',
  '--hide-scrollbars',
  '--window-size=1600,900',
  '--use-fake-ui-for-media-stream',
  '--use-fake-device-for-media-stream',
  '--autoplay-policy=no-user-gesture-required',
  '--enable-unsafe-swiftshader',
  'about:blank',
], { stdio: 'ignore' });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitVersion() {
  for (let i = 0; i < 100; i += 1) {
    try {
      const r = await fetch(`http://127.0.0.1:${PORT}/json/version`);
      if (r.ok) return r.json();
    } catch {}
    await sleep(150);
  }
  throw new Error('Chrome did not start');
}
await waitVersion();

const tab = await (await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: 'PUT' })).json();
const ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });

let seq = 0;
const pending = new Map();
const logs = [];
ws.onmessage = (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    if (msg.error) reject(new Error(msg.error.message));
    else resolve(msg.result);
    return;
  }
  if (msg.method === 'Runtime.exceptionThrown') {
    logs.push('[exception] ' + (msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text));
  }
  if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') {
    logs.push(`[log] ${msg.params.entry.text}`);
  }
};
const send = (method, params = {}) => new Promise((resolve, reject) => {
  const id = ++seq;
  pending.set(id, { resolve, reject });
  ws.send(JSON.stringify({ id, method, params }));
});
const evaluate = async (expression) => {
  const res = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (res.exceptionDetails) throw new Error(res.exceptionDetails.text);
  return res.result.value;
};
const waitFor = async (expression, timeout = 25000) => {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    try {
      if (await evaluate(expression)) return true;
    } catch {}
    await sleep(200);
  }
  throw new Error('Timed out: ' + expression);
};

await send('Runtime.enable');
await send('Page.enable');
await send('Log.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 900, deviceScaleFactor: 1, mobile: false });

async function navigate(url, wait = 1800) {
  await send('Page.navigate', { url });
  await waitFor('document.readyState === "complete"');
  await sleep(wait);
}
async function shot(name) {
  const res = await send('Page.captureScreenshot', { format: 'png', fromSurface: true });
  await fs.writeFile(path.join(OUT, `${name}.png`), Buffer.from(res.data, 'base64'));
  console.log('shot', name);
}

// 1. Menu
await navigate(`${BASE}/`, 2600);
await shot('01-menu');

// 2. Setup
await navigate(`${BASE}/?screen=setup`, 9000);
await shot('02-setup');

// 3. Gameplay
await navigate(`${BASE}/?autostart=quick&bot=1`, 1000);
await waitFor('window.__game && window.__game.state.phase === "playing"', 30000);
await evaluate('window.__game.seek(31)');
await sleep(2800);
await evaluate('window.__game.forceRep(0.96)');
await sleep(280);
await shot('03-game');
console.log('state', JSON.stringify(await evaluate('window.__game.state')));
console.log('fullscreen-before', await evaluate('!!document.fullscreenElement'));
await evaluate('document.getElementById("btn-fullscreen").click()');
await sleep(600);
console.log('fullscreen-after', await evaluate('!!document.fullscreenElement'));
if (await evaluate('!!document.fullscreenElement')) {
  await evaluate('document.exitFullscreen()');
  await sleep(300);
}

// Pause modal
await evaluate('window.__game.pause()');
await sleep(700);
await shot('03b-pause');
await evaluate('window.__game.resume()');
await sleep(500);

// 4. Results on a fresh run so the numbers are not polluted by the bot warm-up.
await navigate(`${BASE}/?autostart=quick`, 1000);
await waitFor('window.__game && window.__game.state.phase === "playing"', 30000);
await evaluate(`(() => {
  const plan = [
    [14, 'clap', 8], [30, 'point', 7], [46, 'knock', 6], [60, 'fan', 10], [84, 'punch', 10],
    [105, 'slam', 8], [124, 'shake', 8], [139, 'throw', 8], [162, 'walk', 10], [176, 'bye', 8],
  ];
  for (const [t, , reps] of plan) {
    window.__game.seek(t);
    for (let i = 0; i < reps; i += 1) window.__game.forceRep(0.95);
  }
  window.__game.finish();
  return true;
})()`);
await sleep(1800);
await shot('04-results');
console.log('results state', JSON.stringify(await evaluate('window.__game.state')));

// 5. Mobile menu + game
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await navigate(`${BASE}/`, 2400);
await shot('05-mobile-menu');
await navigate(`${BASE}/?autostart=quick&bot=1`, 1000);
await waitFor('window.__game && window.__game.state.phase === "playing"', 30000);
await evaluate('window.__game.seek(46)');
await sleep(2500);
await shot('06-mobile-game');

// 7. Full timeline smoke test: every cue maps to the expected move.
await send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 900, deviceScaleFactor: 1, mobile: false });
await navigate(`${BASE}/?autostart=full`, 1000);
await waitFor('window.__game && window.__game.state.phase === "playing"', 30000);
const timelineCheck = await evaluate(`(async () => {
  const plan = [
    [14, 'clap'], [30, 'point'], [46, 'knock'], [60, 'fan'], [84, 'punch'],
    [105, 'slam'], [124, 'shake'], [139, 'throw'], [162, 'walk'], [176, 'bye'],
    [203, 'clap'], [217, 'point'], [235, 'knock'], [252, 'fan'], [274, 'punch'],
    [294, 'slam'], [313, 'shake'], [328, 'throw'], [351, 'walk'], [365, 'bye'],
  ];
  const out = [];
  for (const [t, expected] of plan) {
    window.__game.seek(t);
    await new Promise((r) => setTimeout(r, 180));
    window.__game.forceRep(0.9);
    out.push({ t, expected, actual: window.__game.state.move, reps: window.__game.state.reps });
  }
  window.__game.finish();
  return out;
})()`);
const bad = timelineCheck.filter((x) => x.actual !== x.expected);
console.log('timeline', JSON.stringify({ checked: timelineCheck.length, bad }));

console.log('LOGS', logs.length ? '\n' + logs.slice(-20).join('\n') : 'none');
ws.close();
chrome.kill();
await sleep(300);
process.exit(0);
