// The run: clock, scoring, combo, rounds and results.

import { MODES, MOVES, segmentAt, moveCount } from '../config.js';
import { computeResults } from './scoring.js';

export class Game {
  constructor({ video, ui, audio, tracker, preview, effects, detector }) {
    this.video = video;
    this.ui = ui;
    this.audio = audio;
    this.tracker = tracker;
    this.preview = preview;
    this.effects = effects;
    this.detector = detector;

    this.phase = 'menu';
    this.mode = 'quick';
    this.fallback = false;
    this.bot = false;
    this.score = 0;
    this.combo = 0;
    this.bestCombo = 0;
    this.lastRepAt = 0;
    this.segment = null;
    this.currentMove = null;
    this.currentRound = null;
    this.rounds = [];
    this.lastHud = 0;
    this.lastBot = 0;
    this.hintFor = null;
    this.startedAt = 0;
    this.pausedAt = 0;
    this.lastFrame = null;
    this.onExit = null;
  }

  setMode(mode) {
    this.mode = MODES[mode] ? mode : 'quick';
  }

  async start(mode = this.mode, { fallback = this.fallback } = {}) {
    this.mode = MODES[mode] ? mode : 'quick';
    this.fallback = fallback;
    this.phase = 'starting';
    this.score = 0;
    this.combo = 0;
    this.bestCombo = 0;
    this.rounds = [];
    this.currentRound = null;
    this.segment = null;
    this.currentMove = null;
    this.lastRepAt = 0;
    this.lastBot = 0;
    this.hintFor = null;
    this.startedAt = performance.now();
    this.scoreShown = 0;

    this.ui.showGame();
    this.ui.setCameraEnabled(!this.fallback);
    this.ui.setTotal(MODES[this.mode].end);
    this.ui.updateHUD(this.hudState(0));
    this.ui.setReps(0, 8);

    try {
      this.video.loop = false;
      this.video.currentTime = 0;
      this.video.muted = this.audio.muted;
      this.video.volume = this.audio.muted ? 0 : this.audio.videoVolume;
      await this.video.play();
    } catch (err) {
      console.warn('Video play failed', err);
      this.ui.banner('视频无法自动播放 · 点击画面继续', 'rest', 4000);
    }

    this.phase = 'playing';
    this.track(0);
    this.audio.moveStart();
    this.ui.banner('<b>GET UP!</b> 站好，跟着视频动起来', '', 2600);
  }

  hudState(time = this.video.currentTime) {
    const total = moveCount(this.mode);
    return {
      score: this.score,
      combo: this.combo,
      roundNo: this.segment?.no || 0,
      totalRounds: total,
      set: this.segment?.set || 1,
      move: this.currentMove,
      reps: this.currentRound?.reps || 0,
      progress: Math.min(1, time / MODES[this.mode].end),
      time,
      duration: MODES[this.mode].end,
      mode: this.mode,
      fps: this.tracker.fps,
    };
  }

  track(time) {
    const seg = segmentAt(time);
    if (seg !== this.segment) {
      this.leaveSegment();
      this.segment = seg;
      this.enterSegment(seg);
    }
  }

  enterSegment(seg) {
    this.currentMove = null;
    this.currentRound = null;
    this.hintFor = null;
    this.ui.clearHint();
    this.ui.showSkipIntro(seg.kind === 'intro');

    if (seg.kind === 'move') {
      const move = MOVES[seg.move];
      this.currentMove = move;
      this.currentRound = {
        no: seg.no,
        move: move.id,
        set: seg.set,
        target: move.target,
        reps: 0,
        qualitySum: 0,
        score: 0,
        bonus: 0,
        closed: false,
      };
      this.rounds.push(this.currentRound);
      this.combo = 0;
      this.detector.reset(move.id);
      this.ui.setMove(move, seg.no, moveCount(this.mode), seg.set);
      this.ui.setReps(0, move.target);
      this.audio.moveStart();
      this.effects.sweep();
    } else if (seg.kind === 'intro') {
      this.ui.el.moveCard.classList.add('hidden');
      this.ui.banner('<b>GET UP!</b> 别偷懒，先站起来', '', 2200);
    } else if (seg.kind === 'rest') {
      this.ui.el.moveCard.classList.add('hidden');
      this.combo = 0;
      this.ui.banner('<b>REST</b> 喘口气 · 第二组马上开始', 'rest', 3200);
    } else if (seg.kind === 'outro') {
      this.ui.el.moveCard.classList.add('hidden');
    }
  }

  leaveSegment() {
    if (!this.segment || this.segment.kind !== 'move' || !this.currentRound) return;
    const r = this.currentRound;
    if (r.closed) return;
    r.closed = true;
    if (r.reps >= r.target) {
      r.bonus = 250;
      this.score += r.bonus;
      this.audio.roundClear();
      this.ui.banner(`<b>ROUND CLEAR</b> 目标达成 +${r.bonus}`, '', 1800);
    }
  }

  onFrame(frame) {
    this.lastFrame = frame;
    if (this.preview) this.preview.frame = frame;
    if (this.phase !== 'playing' || !this.currentMove) return;
    const result = this.detector.update(this.currentMove.id, {
      ...frame,
      hint: this.currentMove.hint,
    });
    for (const rep of result.reps) this.addRep(rep);
    const now = performance.now() / 1000;
    if (result.hint && this.hintFor !== this.currentMove.id && now - this.lastRepAt > 4.2) {
      this.hintFor = this.currentMove.id;
      this.ui.hint(`${this.currentMove.zh} · ${result.hint}`);
    }
  }

  addRep(rep) {
    if (!this.currentMove || !this.currentRound) return;
    const quality = Math.max(0.35, Math.min(1, rep.quality));
    const mult = 1 + Math.min(this.combo, 20) * 0.05;
    const perfect = quality >= 0.9;
    const points = Math.round((60 + quality * 80) * mult) + (perfect ? 25 : 0);

    this.combo += 1;
    this.bestCombo = Math.max(this.bestCombo, this.combo);
    this.score += points;
    this.lastRepAt = performance.now() / 1000;

    const r = this.currentRound;
    r.reps += 1;
    r.qualitySum += quality;
    r.score += points;

    const color = rep.side === 'left' ? '#59e3ff' : rep.side === 'right' ? '#ffb35c' : '#d8ff3e';
    this.preview?.addPulse(rep.x, rep.y, color);
    const rect = this.preview?.canvas.getBoundingClientRect();
    if (rect && rect.width) {
      this.effects.burst(rect.left + rep.x * rect.width, rect.top + rep.y * rect.height, color, perfect ? 18 : 10);
    }
    if (perfect) this.effects.flash('#d8ff3e', 0.1);

    this.audio.hit(quality, this.combo);
    const label = perfect ? 'PERFECT' : quality > 0.72 ? 'GOOD' : 'NICE';
    this.ui.feedback(label, `+${points}${this.combo >= 5 ? ` · x${mult.toFixed(2)}` : ''}`, perfect ? 'perfect' : 'good');
    this.ui.setReps(r.reps, r.target);

    if (this.combo === 10 || this.combo === 20) {
      this.ui.banner(`<b>COMBO x${(1 + Math.min(this.combo, 20) * 0.05).toFixed(2)}</b> 火力全开`, '', 1400);
    }
  }

  forceRep(quality = 0.86) {
    if (this.phase !== 'playing' || !this.currentMove) return;
    this.addRep({
      move: this.currentMove.id,
      side: Math.random() > 0.5 ? 'right' : 'left',
      quality,
      x: 0.42 + Math.random() * 0.18,
      y: 0.32 + Math.random() * 0.2,
    });
  }

  pause() {
    if (this.phase !== 'playing') return;
    this.phase = 'paused';
    this.pausedAt = performance.now();
    this.video.pause();
    this.ui.showPause();
  }

  resume() {
    if (this.phase !== 'paused') return;
    this.ui.showGame();
    this.phase = 'playing';
    this.ui.showSkipIntro(this.segment?.kind === 'intro');
    this.video.play().catch(() => {});
  }

  restart() {
    this.start(this.mode, { fallback: this.fallback });
  }

  finish() {
    if (this.phase === 'results' || this.phase === 'menu') return;
    this.leaveSegment();
    this.phase = 'results';
    this.video.pause();
    this.audio.finish();
    this.effects.flash('#d8ff3e', 0.16);
    const data = this.results();
    this.ui.showResults(data);
  }

  results() {
    return computeResults({
      rounds: this.rounds,
      mode: this.mode,
      score: this.score,
      bestCombo: this.bestCombo,
      fallback: this.fallback,
    });
  }

  update(nowMs) {
    const now = nowMs / 1000;
    if (this.phase === 'playing') {
      const t = this.video.currentTime;
      this.track(t);

      if (t >= MODES[this.mode].end - 0.05) {
        this.finish();
        return;
      }

      // Combo cools down after five quiet seconds.
      if (this.currentMove && this.combo > 0 && now - this.lastRepAt > 5) {
        this.combo = 0;
      }

      if (now - this.lastHud > 0.09) {
        this.lastHud = now;
        this.ui.updateHUD(this.hudState(t));
      }

      if (this.bot && this.currentMove) {
        const interval = this.currentMove.id === 'walk' ? 0.52 : 1.05;
        if (now - this.lastBot > interval) {
          this.lastBot = now;
          if (Math.random() > 0.08) this.forceRep(0.68 + Math.random() * 0.3);
        }
      }
    } else if (this.phase === 'paused') {
      if (now - this.lastHud > 0.2) {
        this.lastHud = now;
        this.ui.updateHUD(this.hudState());
      }
    }
  }

  seek(time) {
    this.video.currentTime = Math.max(0, Math.min(MODES[this.mode].end - 0.2, time));
    this.segment = null;
    this.currentMove = null;
    this.currentRound = null;
    this.combo = 0;
    this.lastRepAt = performance.now() / 1000;
    this.phase = 'playing';
    this.ui.showSkipIntro(false);
    this.video.play().catch(() => {});
    this.track(this.video.currentTime);
    this.ui.showGame();
  }

  quit() {
    this.phase = 'menu';
    this.video.pause();
    this.ui.showMenu();
  }
}
