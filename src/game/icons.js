// Line icons for each move (no emoji, no external icon package).

const S = 'fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"';

const openHand = `
  <path ${S} d="M25 33V15a4 4 0 0 1 8 0v13" />
  <path ${S} d="M33 28V11a4 4 0 0 1 8 0v17" />
  <path ${S} d="M41 28V15a4 4 0 0 1 8 0v19" />
  <path ${S} d="M49 34V24a4 4 0 0 1 8 0v16c0 11-8 19-19 19h-4c-7 0-11-3-15-9l-8-12a4 4 0 0 1 6-5l7 7" />
`;

const fist = `
  <path ${S} d="M18 37V26a5 5 0 0 1 10 0v-3a5 5 0 0 1 10 0v3a5 5 0 0 1 10 0v14c0 8-5 13-14 13h-4c-7 0-12-5-12-12z" />
  <path ${S} d="M28 36h4M38 36h4M18 36h4" />
`;

const pointHand = `
  <path ${S} d="M24 38V24a5 5 0 0 1 10 0v14" />
  <path ${S} d="M34 30V12a4 4 0 0 1 8 0v26" />
  <path ${S} d="M42 30a5 5 0 0 1 10 0v14c0 8-6 13-15 13h-2c-6 0-10-2-13-8l-6-11a4 4 0 0 1 7-4l5 6" />
`;

const ICONS = {
  clap: `<svg viewBox="0 0 64 64" aria-hidden="true">
    <g transform="rotate(-18 20 36)">${openHand}</g>
    <g transform="translate(64 0) scale(-1 1) rotate(-18 20 36)">${openHand}</g>
    <path ${S} d="M30 9l3-5M38 8l2-5M22 10l-2-5" />
  </svg>`,
  point: `<svg viewBox="0 0 64 64" aria-hidden="true">${pointHand}<path ${S} d="M16 12l-6 5M19 20l-8 2M50 12l6 5" /></svg>`,
  knock: `<svg viewBox="0 0 64 64" aria-hidden="true">${fist}<path ${S} d="M8 12h20v40H8zM13 20h10M13 28h10M13 36h10" /><path ${S} d="M38 22l7 5M38 32l9 0M38 42l7-5" /></svg>`,
  fan: `<svg viewBox="0 0 64 64" aria-hidden="true">${openHand}<path ${S} d="M9 17c4-4 8-4 12 0M7 27c5-5 10-5 15 0M9 37c4-4 8-4 12 0" /></svg>`,
  punch: `<svg viewBox="0 0 64 64" aria-hidden="true"><g transform="rotate(90 32 32)">${fist}</g><path ${S} d="M8 23h12M4 32h14M8 41h12" /></svg>`,
  slam: `<svg viewBox="0 0 64 64" aria-hidden="true">${fist}<path ${S} d="M18 8v10M32 6v12M46 8v10M12 12l-4 4M52 12l4 4" /></svg>`,
  shake: `<svg viewBox="0 0 64 64" aria-hidden="true">${pointHand}<path ${S} d="M8 30h12M12 26l-5 4 5 4M56 30H44M52 26l5 4-5 4" /></svg>`,
  throw: `<svg viewBox="0 0 64 64" aria-hidden="true">${openHand}<circle ${S} cx="48" cy="12" r="5" /><path ${S} d="M8 52c12 2 20-4 24-14" /></svg>`,
  walk: `<svg viewBox="0 0 64 64" aria-hidden="true">
    <circle ${S} cx="32" cy="11" r="6" />
    <path ${S} d="M32 17v17M32 22l-9 8M32 22l10 5M32 34l-9 12M32 34l10 10" />
    <path ${S} d="M20 46l-3 9M42 44l4 11M12 26l7-3M45 22l7 2" />
  </svg>`,
  bye: `<svg viewBox="0 0 64 64" aria-hidden="true">${openHand}<path ${S} d="M9 20c4-3 8-3 12 0M6 30c5-4 10-4 15 0M9 40c4-3 8-3 12 0" /></svg>`,
  spark: `<svg viewBox="0 0 64 64" aria-hidden="true"><path ${S} d="M32 6l5 18 18 5-18 5-5 18-5-18-18-5 18-5z" /></svg>`,
  camera: `<svg viewBox="0 0 64 64" aria-hidden="true"><path ${S} d="M8 20h32v24H8zM40 27l14-7v24l-14-7z" /><circle ${S} cx="24" cy="32" r="6" /></svg>`,
  play: `<svg viewBox="0 0 64 64" aria-hidden="true"><path ${S} d="M22 14l28 18-28 18z" /></svg>`,
  pause: `<svg viewBox="0 0 64 64" aria-hidden="true"><path ${S} d="M22 14v36M42 14v36" /></svg>`,
  sound: `<svg viewBox="0 0 64 64" aria-hidden="true"><path ${S} d="M10 26h10l12-10v32L20 38H10zM42 24c4 4 4 12 0 16M49 18c8 8 8 20 0 28" /></svg>`,
  mute: `<svg viewBox="0 0 64 64" aria-hidden="true"><path ${S} d="M10 26h10l12-10v32L20 38H10zM44 26l12 12M56 26L44 38" /></svg>`,
  expand: `<svg viewBox="0 0 64 64" aria-hidden="true"><path ${S} d="M25 10H10v15M39 10h15v15M25 54H10V39M39 54h15V39" /></svg>`,
  collapse: `<svg viewBox="0 0 64 64" aria-hidden="true"><path ${S} d="M10 25h15V10M54 25H39V10M10 39h15v15M54 39H39v15" /></svg>`,
  share: `<svg viewBox="0 0 64 64" aria-hidden="true"><circle ${S} cx="48" cy="14" r="7" /><circle ${S} cx="16" cy="32" r="7" /><circle ${S} cx="48" cy="50" r="7" /><path ${S} d="M22 28l19-10M22 36l19 10" /></svg>`,
};

export function icon(name) {
  return ICONS[name] || ICONS.spark;
}
