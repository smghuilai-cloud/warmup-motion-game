// Game configuration: the video timeline, move catalogue and tuning knobs.

export const VIDEO_SRC = '/media/warmup.mp4';
export const VIDEO_END = 386.7;

export const MODES = {
  quick: {
    id: 'quick',
    name: '快速热身',
    en: 'QUICK SET',
    duration: '3 分钟',
    end: 195.6,
    blurb: '第一组 · 10 个动作',
  },
  full: {
    id: 'full',
    name: '完整挑战',
    en: 'FULL SHOW',
    duration: '6 分钟',
    end: 383.2,
    blurb: '两组 · 20 个动作',
  },
};

export const MOVES = {
  clap: {
    id: 'clap',
    en: 'CLAP',
    zh: '拍手',
    hint: '双手掌心相对，连续拍手',
    target: 8,
    icon: 'clap',
    cue: '啪！啪！啪！',
  },
  point: {
    id: 'point',
    en: 'POINT',
    zh: '指天',
    hint: '食指向上指，举过肩膀',
    target: 7,
    icon: 'point',
    cue: '指向天花板',
  },
  knock: {
    id: 'knock',
    en: 'KNOCK',
    zh: '敲两下',
    hint: '握拳向前敲，连续两下算一次',
    target: 6,
    icon: 'knock',
    cue: '叩叩——',
  },
  fan: {
    id: 'fan',
    en: 'FAN',
    zh: '扇风 / 擦窗',
    hint: '张开手掌，左右扇动，或像擦窗户一样画圈抹动',
    target: 10,
    icon: 'fan',
    cue: '扇一扇，擦一擦',
  },
  punch: {
    id: 'punch',
    en: 'PUNCH',
    zh: '出拳',
    hint: '握拳向镜头方向出击',
    target: 10,
    icon: 'punch',
    cue: '用力！',
  },
  slam: {
    id: 'slam',
    en: 'FIST SLAM',
    zh: '砸拳',
    hint: '握拳，用力向下砸',
    target: 8,
    icon: 'slam',
    cue: '砸下去！',
  },
  shake: {
    id: 'shake',
    en: 'SHAKE FINGER',
    zh: '摇手指 / 滑屏',
    hint: '食指伸出左右摇，或像滑手机屏幕一样滑一下',
    target: 8,
    icon: 'shake',
    cue: '不不不 / 滑一下',
  },
  throw: {
    id: 'throw',
    en: 'THROW IT',
    zh: '投出去',
    hint: '像扔东西一样，向上甩手',
    target: 8,
    icon: 'throw',
    cue: '走你！',
  },
  walk: {
    id: 'walk',
    en: 'WALK',
    zh: '原地高抬腿',
    hint: '左右膝盖交替抬高；看不到腿时改为摆臂',
    target: 10,
    icon: 'walk',
    cue: '原地走起来',
    legs: true,
  },
  bye: {
    id: 'bye',
    en: 'SAY BYE',
    zh: '挥手告别',
    hint: '手举高，左右挥手',
    target: 8,
    icon: 'bye',
    cue: '拜拜～',
  },
};

const SET_ONE = [
  [13, 27, 'clap'],
  [27, 45, 'point'],
  [45, 59, 'knock'],
  [59, 83, 'fan'],
  [83, 104, 'punch'],
  [104, 123, 'slam'],
  [123, 138, 'shake'],
  [138, 161, 'throw'],
  [161, 175, 'walk'],
  [175, 195.6, 'bye'],
];

const SET_TWO = [
  [202, 216, 'clap'],
  [216, 234, 'point'],
  [234, 251, 'knock'],
  [251, 273, 'fan'],
  [273, 293, 'punch'],
  [293, 312, 'slam'],
  [312, 327, 'shake'],
  [327, 350, 'throw'],
  [350, 364, 'walk'],
  [364, 383.2, 'bye'],
];

function buildTimeline() {
  const items = [
    { start: 0, end: 13, kind: 'intro', label: 'GET UP!', sub: '准备开始' },
  ];
  let n = 1;
  for (const [start, end, move] of SET_ONE) {
    items.push({ start, end, kind: 'move', move, set: 1, no: n++ });
  }
  items.push({ start: 195.6, end: 202, kind: 'rest', label: "YOU'RE TIRED?", sub: '喘口气，第二组马上开始' });
  for (const [start, end, move] of SET_TWO) {
    items.push({ start, end, kind: 'move', move, set: 2, no: n++ });
  }
  items.push({ start: 383.2, end: VIDEO_END, kind: 'outro', label: 'SEE YOU AGAIN', sub: '热身完成' });
  return items;
}

export const TIMELINE = buildTimeline();

export function segmentAt(t) {
  for (const s of TIMELINE) {
    if (t >= s.start && t < s.end) return s;
  }
  return TIMELINE[TIMELINE.length - 1];
}

export function moveCount(mode) {
  return TIMELINE.filter((s) => s.kind === 'move' && s.start < MODES[mode].end).length;
}

export const RANKS = [
  { id: 'S', label: '热身之神', min: 0.9, quality: 0.78 },
  { id: 'A', label: '状态火热', min: 0.75, quality: 0.62 },
  { id: 'B', label: '渐入佳境', min: 0.55, quality: 0 },
  { id: 'C', label: '完成就好', min: 0.32, quality: 0 },
  { id: 'D', label: '下次再来', min: 0, quality: 0 },
];
