// Motion -> game move recognition.
//
// One detector runs at a time (the move the video is asking for), which keeps
// the vocabulary unambiguous. Hands come from MediaPipe Hand Landmarker;
// wrists, knees and ankles come from Pose Landmarker. If hand landmarks are
// missing the pose wrists stand in, with slightly stricter thresholds.

import { angle, clamp, dist2, POSE } from './landmarks.js';

const SIDES = ['left', 'right'];

function sideOf(index) {
  return index === POSE.L_SHOULDER || index === POSE.L_ELBOW || index === POSE.L_WRIST ||
    index === POSE.L_HIP || index === POSE.L_KNEE || index === POSE.L_ANKLE
    ? 'left'
    : 'right';
}

function bySide(actors, side) {
  return actors.find((a) => a.side === side) || null;
}

function freshWave() {
  return {
    side: null,
    dir: 0,
    extreme: 0,
    reversals: 0,
    lastTurn: -9,
    last: -9,
    lastX: 0,
    idle: 0,
  };
}

function freshState() {
  return {
    clap: { phase: 'far', nearAt: 0, last: -9 },
    point: { held: { left: 0, right: 0 }, seen: { left: -9, right: -9 }, last: -9 },
    knock: { jabTimes: [], lastJab: -9, base: null, baseScale: null, last: -9, depth: 0 },
    punch: { last: -9 },
    slam: { last: -9 },
    throw: { last: -9, closedAt: -9 },
    walk: {
      base: { left: null, right: null },
      last: { left: -9, right: -9 },
      lastSide: null,
      lastAny: -9,
      armLast: { left: -9, right: -9 },
      fallback: false,
    },
    fan: freshWave(),
    fanWipe: { side: null, points: [] },
    shake: freshWave(),
    shakeSwipe: { side: null, startX: 0, startY: 0, startT: -9 },
    bye: freshWave(),
    lastRep: -9,
    startedAt: -9,
  };
}

export class MoveDetector {
  constructor(thresholds = {}) {
    this.thresholds = {
      clapNear: 0.095,
      clapFar: 0.165,
      ...thresholds,
    };
    this.state = freshState();
    this.moveId = null;
    this.reps = [];
    this.hint = null;
  }

  reset(moveId) {
    this.moveId = moveId;
    this.state = freshState();
    this.reps = [];
    this.hint = null;
  }

  update(moveId, input) {
    if (moveId !== this.moveId) this.reset(moveId);
    const st = this.state;
    const now = input.t;
    if (st.startedAt < 0) st.startedAt = now;
    this.reps = [];

    let progress = 0;
    let extra = {};
    switch (moveId) {
      case 'clap':
        progress = this.clap(input, now);
        break;
      case 'point':
        progress = this.point(input, now);
        break;
      case 'knock':
        ({ progress, ...extra } = this.knock(input, now));
        break;
      case 'fan':
        progress = this.fanMove(input, now);
        break;
      case 'punch':
        progress = this.punch(input, now);
        break;
      case 'slam':
        progress = this.slam(input, now);
        break;
      case 'shake':
        progress = this.shakeMove(input, now);
        break;
      case 'throw':
        progress = this.throwMove(input, now);
        break;
      case 'walk':
        ({ progress, ...extra } = this.walk(input, now));
        break;
      case 'bye':
        progress = this.waveMove('bye', input, now, {
          minAmp: 0.043,
          cooldown: 0.5,
          height: 'high',
          open: true,
        });
        break;
      default:
        break;
    }

    // Last-resort motion credit: if a hand is clearly moving but the strict
    // gesture did not fire for three seconds, give one low-quality rep. This
    // covers variants such as wiping a window or sliding a phone that are not
    // in the named vocabulary, so no round is impossible to score.
    if (!this.reps.length && moveId !== 'walk' && moveId !== 'clap' &&
      now - Math.max(st.lastRep, st.startedAt) > 3) {
      const active = input.actors.find((a) => a.speed > 0.65);
      if (active) this.emit(moveId, active, 0.5, now, { fallback: true });
    }

    const since = now - Math.max(st.lastRep, st.startedAt);
    if (since > 4.2 && this.reps.length === 0) {
      this.hint = input.hint || null;
    } else if (this.reps.length > 0) {
      this.hint = null;
    }

    return {
      reps: this.reps,
      hint: this.hint,
      progress,
      debug: {
        hands: input.actors.filter((a) => a.source === 'hand').length,
        actors: input.actors.length,
        legsVisible: Boolean(input.pose?.legsVisible),
        walkFallback: Boolean(extra.walkFallback),
        ...extra,
      },
    };
  }

  emit(moveId, actor, quality, now, meta = {}) {
    this.state.lastRep = now;
    this.reps.push({
      move: moveId,
      side: actor?.side || null,
      quality: clamp(quality, 0.35, 1),
      x: actor?.x ?? 0.5,
      y: actor?.y ?? 0.5,
      source: actor?.source || 'pose',
      at: now,
      ...meta,
    });
  }

  // ---------------------------------------------------------------- clap
  clap(input, now) {
    const st = this.state.clap;
    const a = bySide(input.actors, 'left');
    const b = bySide(input.actors, 'right');
    if (!a || !b) {
      st.phase = 'far';
      return 0;
    }
    const d = dist2(a, b);
    const scale = (a.scale || input.pose?.torso * 0.55 || 0.1) +
      (b.scale || input.pose?.torso * 0.55 || 0.1);
    const near = d < Math.max(this.thresholds.clapNear, (scale / 2) * 1.15);
    const far = d > Math.max(this.thresholds.clapFar, (scale / 2) * 1.95);

    if (near && st.phase !== 'near') {
      st.phase = 'near';
      st.nearAt = now;
    } else if (far && st.phase === 'near') {
      st.phase = 'far';
      if (now - st.nearAt > 0.04 && now - st.last > 0.26) {
        const energy = clamp((a.speed + b.speed) / 2.2, 0, 1);
        this.emit('clap', a, 0.7 + energy * 0.3, now);
        st.last = now;
      }
    }
    return st.phase === 'near' ? 0.5 : 0;
  }

  // --------------------------------------------------------------- point
  point(input, now) {
    const st = this.state.point;
    const shoulderY = input.pose?.shoulderY ?? 0.42;
    let best = null;
    let bestHold = 0;

    for (const a of input.actors) {
      const posePoint = !a.features && a.y < shoulderY - 0.01 && armExtended(a);
      const isPoint = a.features ? a.features.point : posePoint;
      const high = a.y < shoulderY + 0.035 && a.y > 0.035;
      if (isPoint && high) {
        st.seen[a.side] = now;
        if (!st.held[a.side]) {
          st.held[a.side] = now;
        }
        const hold = now - st.held[a.side];
        if (hold > bestHold) {
          bestHold = hold;
          best = a;
        }
      } else if (now - st.seen[a.side] > 0.28) {
        st.held[a.side] = 0;
      }
    }
    for (const side of SIDES) {
      if (now - st.seen[side] > 0.28) st.held[side] = 0;
    }

    if (best && bestHold > 0.32 && now - st.last > 0.85) {
      this.emit('point', best, 0.78 + clamp(bestHold / 1.2, 0, 1) * 0.22, now);
      st.last = now;
      st.held[best.side] = now - 0.18;
    }
    return best ? clamp(bestHold / 0.9, 0, 1) : 0;
  }

  // --------------------------------------------------------------- knock
  knock(input, now) {
    const st = this.state.knock;
    const shoulderY = input.pose?.shoulderY ?? 0.42;
    let changed = false;
    let depth = 0;

    for (const a of input.actors) {
      const canKnock = a.features ? a.features.fist : a.y < shoulderY + 0.1;
      if (!canKnock) continue;

      if (st.base === null) st.base = a.z;
      if (st.baseScale === null) st.baseScale = a.scale || 0.1;

      // The baseline follows the hand only while it is back near the body.
      if (now - st.lastJab > 0.3) {
        st.base += (a.z - st.base) * 0.035;
        st.baseScale += ((a.scale || 0.1) - st.baseScale) * 0.035;
      }

      const zDip = st.base - a.z;
      const sizeGain = (a.scale || 0.1) / st.baseScale - 1;
      const jab = (zDip > 0.022 || sizeGain > 0.05) && now - st.lastJab > 0.16;
      if (jab) {
        st.lastJab = now;
        st.depth = Math.max(st.depth, zDip, sizeGain * 0.5);
        st.jabTimes.push(now);
        changed = true;
      }
      if (a.z < st.base) st.base += (a.z - st.base) * 0.02;
    }

    st.jabTimes = st.jabTimes.filter((t) => now - t < 1.05);
    if (st.jabTimes.length >= 2 && now - st.last > 0.4) {
      const actor = input.actors.find((a) => a.features?.fist) || input.actors[0];
      this.emit('knock', actor, 0.72 + clamp(st.depth / 0.09, 0, 1) * 0.28, now);
      st.last = now;
      st.jabTimes = [];
      st.depth = 0;
    } else if (st.jabTimes.length === 0 && now - st.lastJab > 0.7) {
      st.depth *= 0.9;
    }

    return {
      progress: st.jabTimes.length >= 2 ? 1 : st.jabTimes.length ? 0.45 : 0,
      jabs: st.jabTimes.length,
      changed,
    };
  }

  // --------------------------------------------------------------- punch
  punch(input, now) {
    const st = this.state.punch;
    const hipY = input.pose?.hipY ?? 0.7;
    for (const a of input.actors) {
      const fist = a.features ? a.features.fist : true;
      if (!fist || a.y > hipY + 0.02) continue;
      const forward = a.vz < -0.35 || a.speed > (a.features ? 1.2 : 1.7);
      if (forward && now - st.last > 0.4) {
        const energy = clamp((Math.abs(a.vz) + a.speed) / 2.8, 0, 1);
        this.emit('punch', a, 0.68 + energy * 0.32, now);
        st.last = now;
        return 1;
      }
    }
    return 0;
  }

  // ---------------------------------------------------------------- slam
  slam(input, now) {
    const st = this.state.slam;
    const shoulderY = input.pose?.shoulderY ?? 0.42;
    for (const a of input.actors) {
      const fist = a.features ? a.features.fist : true;
      if (!fist || a.y < shoulderY - 0.12) continue;
      if (a.vy > (a.features ? 0.6 : 1.0) && now - st.last > 0.46) {
        this.emit('slam', a, 0.65 + clamp(a.vy / 2.4, 0, 1) * 0.35, now);
        st.last = now;
        return 1;
      }
    }
    return 0;
  }

  // --------------------------------------------------------------- throw
  throwMove(input, now) {
    const st = this.state.throw;
    for (const a of input.actors) {
      if (a.features) {
        if (a.features.fist) st.closedAt = now;
        const open = a.features.open || a.features.victory || a.features.point;
        if (!open) continue;
      }
      const upward = a.vy < -0.35 || a.vz < -0.4;
      if (a.speed > (a.features ? 1.35 : 1.75) && upward && now - st.last > 0.5) {
        const quickRelease = now - st.closedAt < 0.6 ? 0.12 : 0;
        this.emit('throw', a, 0.68 + clamp(a.speed / 2.6, 0, 1) * 0.32 + quickRelease, now, {
          release: quickRelease > 0,
        });
        st.last = now;
        return 1;
      }
    }
    return 0;
  }

  // ------------------------------------------------------- fan / bye / shake
  // FAN: fanning and window-wiping. The video's FAN clip mixes both, so accept
  // a horizontal/vertical/circular wipe as well as the classic side-to-side fan.
  fanMove(input, now) {
    const wave = this.waveMove('fan', input, now, {
      minAmp: 0.045,
      cooldown: 0.45,
      height: 'any',
      open: true,
    });
    const wipe = this.wipeMove(input, now);
    return Math.max(wave, wipe);
  }

  // SHAKE: finger wagging and the "slide a phone screen" motion from the clip.
  shakeMove(input, now) {
    const wave = this.waveMove('shake', input, now, {
      minAmp: 0.022,
      cooldown: 0.4,
      height: 'high',
      point: true,
    });
    const swipe = this.swipeMove(input, now);
    return Math.max(wave, swipe);
  }

  // A window-cleaning wipe: open palm, back-and-forth or circular, any height
  // between the face and the hips. Counts on one full reversal with enough
  // cumulative travel. The classic fan path also satisfies this, but the
  // shared cooldown prevents a double count.
  wipeMove(input, now) {
    const st = this.state.fanWipe;
    const hipY = input.pose?.hipY ?? 0.7;
    let candidate = null;
    let best = -1;
    for (const a of input.actors) {
      if (a.y < 0.04 || a.y > hipY + 0.05) continue;
      if (a.features && !(a.features.open || a.features.victory || a.features.point)) continue;
      const score = a.conf ?? 0.5;
      if (score > best) {
        best = score;
        candidate = a;
      }
    }
    if (!candidate) {
      st.side = null;
      st.points = [];
      return 0;
    }
    if (st.side !== candidate.side) {
      st.side = candidate.side;
      st.points = [];
    }
    st.points.push({ x: candidate.x, y: candidate.y, t: now });
    st.points = st.points.filter((p) => now - p.t <= 0.9);
    if (st.points.length < 4) return 0;

    let travel = 0;
    let turnsX = 0;
    let turnsY = 0;
    let lastDx = 0;
    let lastDy = 0;
    for (let i = 1; i < st.points.length; i += 1) {
      const dx = st.points[i].x - st.points[i - 1].x;
      const dy = st.points[i].y - st.points[i - 1].y;
      travel += Math.hypot(dx, dy);
      if (Math.abs(dx) > 0.012) {
        const d = Math.sign(dx);
        if (lastDx && d !== lastDx) turnsX += 1;
        lastDx = d;
      }
      if (Math.abs(dy) > 0.012) {
        const d = Math.sign(dy);
        if (lastDy && d !== lastDy) turnsY += 1;
        lastDy = d;
      }
    }

    if (travel > 0.16 && turnsX + turnsY >= 1 && now - this.state.fan.last > 0.5) {
      const q = 0.66 + clamp(travel / 0.42, 0, 1) * 0.32;
      this.emit('fan', candidate, q, now, { wipe: true, travel, turns: turnsX + turnsY });
      this.state.fan.last = now;
      st.points = [];
      return 1;
    }
    return 0;
  }

  // A single finger slide (the phone-screen clip), not just a back-and-forth
  // wag. Accepts an extended index at chest height, or any pose wrist when the
  // hand model is not available.
  swipeMove(input, now) {
    const st = this.state.shakeSwipe;
    const hipY = input.pose?.hipY ?? 0.7;
    let candidate = null;
    let best = -1;
    for (const a of input.actors) {
      if (a.y < 0.04 || a.y > hipY + 0.05) continue;
      if (a.features) {
        const indexOut = a.features.fingers?.index && !a.features.fist;
        if (!indexOut) continue;
      }
      const score = a.conf ?? 0.5;
      if (score > best) {
        best = score;
        candidate = a;
      }
    }
    if (!candidate) {
      st.side = null;
      return 0;
    }
    if (st.side !== candidate.side || now - st.startT > 0.9) {
      st.side = candidate.side;
      st.startX = candidate.x;
      st.startY = candidate.y;
      st.startT = now;
      return 0;
    }

    const d = Math.hypot(candidate.x - st.startX, candidate.y - st.startY);
    if (d > 0.075 && candidate.speed > 0.25 && now - this.state.shake.last > 0.4) {
      const q = 0.66 + clamp(d / 0.22, 0, 1) * 0.3;
      this.emit('shake', candidate, q, now, { swipe: true, distance: d });
      this.state.shake.last = now;
      st.startX = candidate.x;
      st.startY = candidate.y;
      st.startT = now;
      return 1;
    }
    return 0;
  }

  waveMove(key, input, now, opts) {
    const st = this.state[key];
    const shoulderY = input.pose?.shoulderY ?? 0.42;
    const hipY = input.pose?.hipY ?? 0.7;

    let candidate = null;
    let bestScore = -1;
    for (const a of input.actors) {
      if (a.features) {
        if (opts.open && !(a.features.open || a.features.victory || a.features.point)) continue;
        if (opts.point && !a.features.point) continue;
      }
      const high = a.y < shoulderY - 0.015;
      const mid = a.y > shoulderY - 0.09 && a.y < hipY + 0.04;
      if (opts.height === 'high' && !high) continue;
      if (opts.height === 'mid' && !mid) continue;
      const score = a.conf ?? 0.5;
      if (score > bestScore) {
        bestScore = score;
        candidate = a;
      }
    }
    if (!candidate) {
      st.dir = 0;
      st.reversals = 0;
      return 0;
    }
    if (st.side !== candidate.side) {
      st.side = candidate.side;
      st.dir = 0;
      st.reversals = 0;
      st.extreme = candidate.x;
      st.lastX = candidate.x;
      st.lastTurn = now;
      st.idle = now;
    }

    const dx = candidate.x - st.lastX;
    if (Math.abs(dx) > 0.0015) {
      const dir = Math.sign(dx);
      if (st.dir === 0) {
        st.dir = dir;
        st.extreme = candidate.x;
      } else if (dir !== st.dir) {
        const swing = Math.abs(candidate.x - st.extreme);
        if (swing >= opts.minAmp && now - st.lastTurn > 0.05) {
          st.reversals += 1;
          st.lastTurn = now;
          st.extreme = candidate.x;
          st.dir = dir;
          st.idle = now;
          if (st.reversals >= 2 && now - st.last > opts.cooldown) {
            const q = 0.74 + clamp(swing / (opts.minAmp * 1.8), 0, 1) * 0.26;
            this.emit(key, candidate, q, now, { swing });
            st.last = now;
            st.reversals = 0;
            return 1;
          }
        } else {
          st.dir = dir;
          st.extreme = candidate.x;
          st.lastTurn = now;
        }
      } else if ((dir > 0 && candidate.x > st.extreme) || (dir < 0 && candidate.x < st.extreme)) {
        st.extreme = candidate.x;
      }
      st.lastX = candidate.x;
      st.idle = now;
    }

    if (now - st.lastTurn > 1.05) {
      st.reversals = 0;
      st.dir = 0;
    }
    return clamp(st.reversals / 2, 0, 0.9);
  }

  // ---------------------------------------------------------------- walk
  walk(input, now) {
    const st = this.state.walk;
    const pose = input.pose;
    if (!pose) return { progress: 0, walkFallback: false };

    if (pose.legsVisible) {
      st.fallback = false;
      let did = false;
      for (const side of SIDES) {
        const hipI = side === 'left' ? POSE.L_HIP : POSE.R_HIP;
        const kneeI = side === 'left' ? POSE.L_KNEE : POSE.R_KNEE;
        const ankleI = side === 'left' ? POSE.L_ANKLE : POSE.R_ANKLE;
        const hip = pose.landmarks[hipI];
        const knee = pose.landmarks[kneeI];
        const ankle = pose.landmarks[ankleI];
        if (!hip || !knee || !ankle) continue;

        if (st.base[side] === null) {
          st.base[side] = Math.min(0.985, Math.max(ankle.y, pose.hipY + pose.torso * 0.9));
        }
        const kneeAngle = angle(hip, knee, ankle);
        const lift = (st.base[side] - ankle.y) / Math.max(pose.torso, 0.05);
        const kneeUp = (hip.y - knee.y) / Math.max(pose.torso, 0.05);

        if (lift < 0.12) st.base[side] += (ankle.y - st.base[side]) * 0.06;

        const stepped =
          (lift > 0.22 && kneeAngle < 168) ||
          (kneeUp > -0.05 && lift > 0.06 && kneeAngle < 150);

        if (stepped && now - st.last[side] > 0.28) {
          if (st.lastSide === side && now - st.lastAny < 0.62) {
            continue;
          }
          const q = 0.66 + clamp(Math.max(lift / 0.55, kneeUp / 0.45), 0, 1) * 0.34;
          this.emit('walk', { side, x: (hip.x + knee.x) / 2, y: knee.y, source: 'pose' }, q, now, {
            leg: side,
            lift,
          });
          st.last[side] = now;
          st.lastSide = side;
          st.lastAny = now;
          did = true;
          break;
        }
      }
      return { progress: did ? 1 : 0, walkFallback: false, legsVisible: true };
    }

    // Legs out of frame: accept a vigorous arm march so the round is not a wall.
    st.fallback = true;
    const hipY = pose.hipY ?? 0.7;
    let did = false;
    for (const side of SIDES) {
      const a = bySide(input.actors, side);
      if (!a) continue;
      if (a.vy < -0.55 && a.y < hipY + 0.03 && now - st.armLast[side] > 0.3) {
        if (st.lastSide === side && now - st.lastAny < 0.55) continue;
        this.emit('walk', a, 0.5 + clamp(a.speed / 2.4, 0, 1) * 0.2, now, { arm: true });
        st.armLast[side] = now;
        st.lastSide = side;
        st.lastAny = now;
        did = true;
        break;
      }
    }
    return { progress: did ? 1 : 0, walkFallback: true, legsVisible: false };
  }
}

function armExtended(a) {
  return a.armAngle === undefined || a.armAngle > 140;
}
