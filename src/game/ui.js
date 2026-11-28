// DOM layer. All copy and layout live here; game logic stays in game.js.

import { icon } from './icons.js';

const $ = (id) => document.getElementById(id);

function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export class UI {
  constructor(video) {
    this.video = video;
    this.el = {
      hud: $('hud'),
      score: $('score'),
      combo: $('combo'),
      comboFill: $('combo-fill'),
      roundNo: $('round-no'),
      setLabel: $('set-label'),
      progress: $('progress-fill'),
      time: $('time'),
      timeTotal: $('time-total'),
      modeLabel: $('mode-label'),
      moveCard: $('move-card'),
      moveIcon: $('move-icon'),
      moveNo: $('move-no'),
      moveEn: $('move-en'),
      moveZh: $('move-zh'),
      moveHint: $('move-hint'),
      pips: $('pips'),
      moveCount: $('move-count'),
      moveTarget: $('move-target'),
      camera: $('camera-panel'),
      camFps: $('cam-fps'),
      chipHands: $('chip-hands'),
      chipLegs: $('chip-legs'),
      feedback: $('feedback'),
      hint: $('hint'),
      banner: $('banner'),
      countdown: $('countdown'),
      skipIntro: $('btn-skip-intro'),
      toast: $('toast'),
      fsMenu: $('btn-fs-menu'),
      shareMenu: $('btn-share-menu'),
      shareHud: $('btn-share'),
      shareResults: $('btn-share-results'),
      screens: {
        menu: $('screen-menu'),
        setup: $('screen-setup'),
        pause: $('screen-pause'),
        results: $('screen-results'),
        error: $('screen-error'),
      },
      checks: {
        hands: $('check-hands'),
        legs: $('check-legs'),
        light: $('check-light'),
      },
      setupTip: $('setup-tip'),
      setupStatus: $('setup-status'),
      modelText: $('mp-text'),
      modelPct: $('mp-pct'),
      modelFill: $('mp-fill'),
      begin: $('btn-begin'),
      pauseBtn: $('btn-pause'),
      resultsSub: $('results-sub'),
      rankLetter: $('rank-letter'),
      rankName: $('rank-name'),
      finalScore: $('final-score'),
      statReps: $('stat-reps'),
      statCompletion: $('stat-completion'),
      statQuality: $('stat-quality'),
      statCombo: $('stat-combo'),
      breakdown: $('breakdown-list'),
      resultsNote: $('results-note'),
      errorText: $('error-text'),
      sound: $('btn-sound'),
    };
    this.handlers = {};
    this.scoreShown = 0;
    this.scoreRaf = 0;
    this.feedbackTimer = 0;
    this.hintTimer = 0;
    this.bannerTimer = 0;
    this.screen = 'menu';
    this.muted = false;
    this.cameraEnabled = true;
    this.bind();
    this.setSoundMuted(false);
    this.el.pauseBtn.innerHTML = icon('pause');
    this.el.moveIcon.innerHTML = icon('spark');
    this.el.shareMenu.innerHTML = icon('share');
    this.el.shareHud.innerHTML = icon('share');
    this.el.shareResults.innerHTML = `${icon('share')} 分享给朋友`;
    this.setFullscreen(false);
    document.getElementById('cam-expand').innerHTML = '&#x2922;';
  }

  on(name, fn) {
    this.handlers[name] = fn;
  }

  bind() {
    document.querySelectorAll('[data-mode]').forEach((b) => {
      b.addEventListener('click', () => this.handlers.mode?.(b.dataset.mode));
    });
    this.el.begin.addEventListener('click', () => this.handlers.begin?.());
    $('btn-skip-camera').addEventListener('click', () => this.handlers.skipCamera?.());
    $('btn-sound').addEventListener('click', () => this.handlers.sound?.());
    $('btn-pause').addEventListener('click', () => this.handlers.pause?.());
    $('btn-resume').addEventListener('click', () => this.handlers.resume?.());
    $('btn-restart').addEventListener('click', () => this.handlers.restart?.());
    $('btn-quit').addEventListener('click', () => this.handlers.quit?.());
    $('btn-again').addEventListener('click', () => this.handlers.again?.());
    $('btn-change').addEventListener('click', () => this.handlers.change?.());
    $('btn-retry').addEventListener('click', () => this.handlers.retry?.());
    $('btn-fallback').addEventListener('click', () => this.handlers.fallback?.());
    $('btn-error-home').addEventListener('click', () => this.handlers.home?.());
    $('cam-expand').addEventListener('click', () => this.toggleCameraSize());
    this.el.skipIntro.addEventListener('click', () => this.handlers.skipIntro?.());
    this.el.fsMenu.addEventListener('click', () => this.handlers.fullscreen?.());
    document.getElementById('btn-fullscreen').addEventListener('click', () => this.handlers.fullscreen?.());
    this.el.shareMenu.addEventListener('click', () => this.handlers.share?.());
    this.el.shareHud.addEventListener('click', () => this.handlers.share?.());
    this.el.shareResults.addEventListener('click', () => this.handlers.share?.());
  }

  setScreen(name) {
    this.screen = name;
    for (const [key, node] of Object.entries(this.el.screens)) {
      node.classList.toggle('hidden', key !== name);
    }
    const inGame = name === 'game' || name === 'pause';
    this.el.hud.classList.toggle('hidden', !inGame);
    this.el.camera.classList.toggle('hidden', !inGame || !this.cameraEnabled);
    this.el.moveCard.classList.toggle('hidden', !inGame || this.el.moveCard.dataset.empty === '1');
    this.el.skipIntro.classList.add('hidden');
    document.body.classList.toggle('is-playing', name === 'game');
    document.body.classList.toggle('is-paused', name === 'pause');
    document.body.classList.toggle('is-menu', name === 'menu');
    if (name !== 'game') {
      this.clearHint();
      this.el.banner.classList.remove('show');
    }
  }

  showSkipIntro(show) {
    this.el.skipIntro.classList.toggle('hidden', !show || this.screen !== 'game');
  }

  setFullscreen(on) {
    document.querySelectorAll('.js-fs').forEach((btn) => {
      btn.innerHTML = icon(on ? 'collapse' : 'expand');
      btn.setAttribute('aria-label', on ? '退出全屏' : '进入全屏');
      btn.setAttribute('title', on ? '退出全屏 (F)' : '全屏 (F)');
    });
  }

  toast(text, ms = 3200) {
    const el = this.el.toast;
    el.textContent = text;
    el.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => el.classList.remove('show'), ms);
  }

  showGame() {
    this.setScreen('game');
  }

  setCameraEnabled(enabled) {
    this.cameraEnabled = enabled;
    this.el.camera.classList.toggle('hidden', !enabled || this.screen !== 'game');
  }

  showMenu() {
    this.setScreen('menu');
    this.el.moveCard.dataset.empty = '1';
    this.el.moveCard.classList.add('hidden');
  }

  showSetup() {
    this.setScreen('setup');
    this.el.moveCard.dataset.empty = '1';
    this.el.moveCard.classList.add('hidden');
  }

  showPause() {
    this.setScreen('pause');
  }

  showError(text) {
    this.el.errorText.textContent = text;
    this.setScreen('error');
  }

  setModelProgress({ text, value }) {
    const pct = Math.round((value || 0) * 100);
    this.el.modelText.textContent = text || '准备中';
    this.el.modelPct.textContent = `${pct}%`;
    this.el.modelFill.style.width = `${pct}%`;
  }

  setBeginEnabled(enabled, label) {
    this.el.begin.disabled = !enabled;
    if (label) this.el.begin.innerHTML = `${label} <span>→</span>`;
  }

  setSetupCheck(name, status, text) {
    const node = this.el.checks[name];
    if (!node) return;
    node.classList.remove('ok', 'warn');
    if (status === 'ok') node.classList.add('ok');
    if (status === 'warn') node.classList.add('warn');
    node.querySelector('.check-state').textContent = text;
  }

  setSetupStatus(text, ok = true) {
    this.el.setupStatus.textContent = text;
    this.el.setupStatus.style.color = ok ? 'var(--lime)' : 'var(--amber)';
  }

  setSetupTip(text) {
    this.el.setupTip.textContent = text;
  }

  setCamera({ hands = 0, legs = false, fps = 0 } = {}) {
    this.el.camFps.textContent = 'LIVE';
    this.el.chipHands.textContent = hands > 0 ? `双手 ${hands}/2` : '双手 --';
    this.el.chipLegs.textContent = legs ? '双腿 OK' : '双腿 --';
    this.el.chipHands.classList.toggle('ok', hands > 0);
    this.el.chipHands.classList.toggle('warn', hands === 0);
    this.el.chipLegs.classList.toggle('ok', legs);
    this.el.chipLegs.classList.toggle('warn', !legs);
  }

  toggleCameraSize() {
    this.el.camera.classList.toggle('expanded');
  }

  setMove(move, no, total, set) {
    const card = this.el.moveCard;
    card.dataset.empty = '0';
    this.el.moveIcon.innerHTML = icon(move.icon);
    this.el.moveNo.textContent = String(no).padStart(2, '0');
    this.el.moveEn.textContent = move.en;
    this.el.moveZh.textContent = move.zh;
    this.el.moveHint.textContent = move.hint;
    this.el.moveTarget.textContent = move.target;
    this.el.moveCount.textContent = '0';
    this.el.roundNo.textContent = `${String(no).padStart(2, '0')} / ${String(total).padStart(2, '0')}`;
    this.el.setLabel.textContent = `SET ${set}`;
    this.el.pips.innerHTML = Array.from({ length: move.target }, () => '<i></i>').join('');
    card.classList.remove('hidden');
    card.style.animation = 'none';
    void card.offsetWidth;
    card.style.animation = '';
  }

  setReps(reps, target) {
    this.el.moveCount.textContent = String(reps);
    const pips = this.el.pips.children;
    for (let i = 0; i < pips.length; i += 1) {
      pips[i].className = i < reps ? (i >= target ? 'over' : 'on') : '';
    }
  }

  updateHUD({ score, combo, roundNo, totalRounds, set, move, reps, progress, time, duration, mode, fps }) {
    this.animateScore(score);
    this.el.combo.textContent = `连击 ${combo}`;
    this.el.comboFill.style.width = `${Math.min(100, (combo / 20) * 100)}%`;
    this.el.roundNo.textContent = `${String(roundNo || 0).padStart(2, '0')} / ${String(totalRounds || 10).padStart(2, '0')}`;
    this.el.setLabel.textContent = `SET ${set || 1}`;
    this.el.progress.style.width = `${Math.min(100, (progress || 0) * 100)}%`;
    this.el.time.textContent = formatTime(time);
    this.el.timeTotal.textContent = formatTime(duration);
    const modeLabel = mode === 'full' ? 'FULL SHOW' : 'QUICK SET';
    this.el.modeLabel.textContent = modeLabel;
    if (move) {
      this.el.moveTarget.textContent = move.target;
      this.setReps(reps, move.target);
    }
    if (fps !== undefined) this.el.camFps.textContent = 'LIVE';
  }

  animateScore(value) {
    const from = this.scoreShown;
    if (value === from) return;
    cancelAnimationFrame(this.scoreRaf);
    const start = performance.now();
    const dur = 260;
    const tick = (now) => {
      const t = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - t, 3);
      const v = Math.round(from + (value - from) * eased);
      this.el.score.textContent = v.toLocaleString('en-US');
      if (t < 1) this.scoreRaf = requestAnimationFrame(tick);
      else {
        this.scoreShown = value;
        this.el.score.textContent = value.toLocaleString('en-US');
      }
    };
    this.scoreShown = value;
    this.scoreRaf = requestAnimationFrame(tick);
  }

  feedback(text, sub = '', kind = 'perfect') {
    const el = this.el.feedback;
    el.className = `feedback ${kind}`;
    el.innerHTML = `${text}${sub ? `<small>${sub}</small>` : ''}`;
    void el.offsetWidth;
    el.classList.add('show');
    clearTimeout(this.feedbackTimer);
    this.feedbackTimer = setTimeout(() => el.classList.remove('show'), 820);
  }

  hint(text) {
    const el = this.el.hint;
    if (!text) {
      this.clearHint();
      return;
    }
    if (el.textContent !== text) el.textContent = text;
    el.classList.add('show');
    clearTimeout(this.hintTimer);
    this.hintTimer = setTimeout(() => el.classList.remove('show'), 2600);
  }

  clearHint() {
    this.el.hint.classList.remove('show');
    clearTimeout(this.hintTimer);
  }

  banner(html, kind = '', ms = 2200) {
    const el = this.el.banner;
    el.innerHTML = html;
    el.className = `banner ${kind}`;
    void el.offsetWidth;
    el.classList.add('show');
    clearTimeout(this.bannerTimer);
    if (ms > 0) this.bannerTimer = setTimeout(() => el.classList.remove('show'), ms);
  }

  countdown(value) {
    const el = this.el.countdown;
    el.textContent = value;
    el.classList.remove('hidden', 'pop');
    void el.offsetWidth;
    el.classList.add('pop');
    setTimeout(() => el.classList.add('hidden'), 760);
  }

  setSoundMuted(muted) {
    this.muted = muted;
    this.el.sound.innerHTML = icon(muted ? 'mute' : 'sound');
    this.el.sound.setAttribute('aria-label', muted ? '打开声音' : '关闭声音');
  }

  showResults(data) {
    this.setScreen('results');
    this.el.resultsSub.textContent = data.subtitle;
    this.el.rankLetter.textContent = data.rank.id;
    this.el.rankLetter.style.color = data.rank.id === 'S' || data.rank.id === 'A' ? 'var(--lime)' :
      data.rank.id === 'B' ? 'var(--cyan)' : 'var(--amber)';
    this.el.rankName.textContent = data.rank.label;
    this.el.statReps.textContent = String(data.totalReps);
    this.el.statCompletion.textContent = `${Math.round(data.completion * 100)}%`;
    this.el.statQuality.textContent = `${Math.round(data.quality * 100)}%`;
    this.el.statCombo.textContent = String(data.bestCombo);
    this.el.resultsNote.textContent = data.note || '';
    this.el.breakdown.innerHTML = data.rows.map((r) => `
      <div class="bd-row">
        <span class="bd-icon">${icon(r.icon)}</span>
        <span class="bd-name">${r.en}<i>${r.zh}</i></span>
        <span class="bd-bar"><i style="width:${Math.min(100, (r.reps / Math.max(1, r.target)) * 100)}%"></i></span>
        <span class="bd-num"><b>${r.reps}</b> / ${r.target}</span>
      </div>
    `).join('');
    this.animateFinalScore(data.score);
  }

  animateFinalScore(value) {
    const el = this.el.finalScore;
    const start = performance.now();
    const dur = 900;
    const tick = (now) => {
      const t = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = Math.round(value * eased).toLocaleString('en-US');
      if (t < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  setTotal(seconds) {
    this.el.timeTotal.textContent = formatTime(seconds);
  }
}
