import assert from 'node:assert/strict';
import { test } from './harness.mjs';
import { computeResults } from '../src/game/scoring.js';
import { MOVES, MODES } from '../src/config.js';

function roundsFor(fraction, quality = 0.9, mode = 'quick') {
  const rounds = [];
  let no = 1;
  const sets = mode === 'full' ? 2 : 1;
  for (let s = 0; s < sets; s += 1) {
    for (const move of Object.values(MOVES)) {
      const reps = Math.round(move.target * fraction);
      rounds.push({ no: no++, move: move.id, target: move.target, reps, qualitySum: reps * quality, set: s + 1 });
    }
  }
  return rounds;
}

test('perfect quick run gets S rank', () => {
  const r = computeResults({ rounds: roundsFor(1, 0.95), mode: 'quick', score: 25000, bestCombo: 30 });
  assert.equal(r.rank.id, 'S');
  assert.equal(r.completion, 1);
  assert.equal(r.totalReps, r.targetReps);
  assert.ok(r.quality > 0.9);
});

test('three quarters of the targets gets an A', () => {
  const r = computeResults({ rounds: roundsFor(0.75, 0.7), mode: 'quick', score: 12000, bestCombo: 12 });
  assert.equal(r.rank.id, 'A');
  assert.ok(r.completion >= 0.7 && r.completion < 0.85);
});

test('a half-finished run is not an S', () => {
  const r = computeResults({ rounds: roundsFor(0.5, 0.8), mode: 'quick', score: 8000, bestCombo: 8 });
  assert.notEqual(r.rank.id, 'S');
  assert.ok(['B', 'C'].includes(r.rank.id));
});

test('zero reps is D and does not divide by zero', () => {
  const r = computeResults({ rounds: [], mode: 'quick', score: 0, bestCombo: 0 });
  assert.equal(r.rank.id, 'D');
  assert.equal(r.totalReps, 0);
  assert.equal(r.quality, 0);
  assert.equal(r.completion, 0);
});

test('full mode doubles the target', () => {
  const quick = computeResults({ rounds: roundsFor(1), mode: 'quick', score: 0, bestCombo: 0 });
  const full = computeResults({ rounds: roundsFor(1, 0.9, 'full'), mode: 'full', score: 0, bestCombo: 0 });
  assert.equal(full.targetReps, quick.targetReps * 2);
  assert.equal(full.completion, 1);
});

test('timeline mode durations are sane', () => {
  assert.ok(MODES.quick.end > 180 && MODES.quick.end < 210);
  assert.ok(MODES.full.end > 370 && MODES.full.end <= 387);
});
