// Pure results maths, kept out of the DOM so it can be tested.

import { MOVES, RANKS } from '../config.js';

export function computeResults({ rounds, mode, score, bestCombo, fallback }) {
  const sets = mode === 'full' ? 2 : 1;
  const rows = Object.values(MOVES).map((m) => ({
    ...m,
    reps: 0,
    qualitySum: 0,
    target: m.target * sets,
  }));

  for (const r of rounds) {
    const row = rows.find((x) => x.id === r.move);
    if (!row) continue;
    row.reps += r.reps;
    row.qualitySum += r.qualitySum;
  }

  const targetReps = rows.reduce((s, r) => s + r.target, 0);
  const totalReps = rows.reduce((s, r) => s + r.reps, 0);
  const qualitySum = rows.reduce((s, r) => s + r.qualitySum, 0);
  const completion = targetReps ? Math.min(1, totalReps / targetReps) : 0;
  const quality = totalReps ? qualitySum / totalReps : 0;
  const rank = RANKS.find((r) => completion >= r.min && quality >= r.quality) || RANKS[RANKS.length - 1];

  const subtitle = completion >= 0.92
    ? '整组动作全部拿下。今天的身体，醒了。'
    : completion >= 0.7
      ? '大部分动作都跟上了，再来一组会更顺。'
      : completion >= 0.4
        ? '已经动起来了。下次把动作做大一点。'
        : '先记住动作顺序，下一次会轻松很多。';

  return {
    score,
    rank,
    subtitle,
    completion,
    quality,
    totalReps,
    targetReps,
    bestCombo,
    rows: rows.map((r) => ({
      id: r.id,
      en: r.en,
      zh: r.zh,
      icon: r.icon,
      reps: r.reps,
      target: r.target,
    })),
    note: fallback
      ? '本次使用键盘 / 点击模式，没有读取摄像头。'
      : '摄像头画面只在你的电脑上处理，没有上传。',
  };
}
