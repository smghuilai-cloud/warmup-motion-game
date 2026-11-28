# CREDITS / NOTICES

## Game code

Original code written for this project. Released under the MIT License (see `LICENSE`).
The video is provided by the user and is **not** covered by the MIT license; confirm its rights before redistribution.

## Inspiration / input architecture

- [open-source-hands](https://github.com/abouchedidxcode/open-source-hands) by abouchedidxcode — MIT.
  The request linked this project. It describes the MediaPipe hand-landmarker + gesture-engine approach used by
  games such as Show of Hands. This implementation is a fresh, smaller hand + pose engine tailored to the warm-up
  video; no source files from that repository are copied into this project.

## MediaPipe

- [MediaPipe Tasks Vision](https://ai.google.dev/edge/mediapipe/solutions/vision) — Apache License 2.0.
  - `vendor/vision_bundle.mjs` is the `@mediapipe/tasks-vision@1.1.0` browser bundle.
  - `wasm/` contains the matching wasm runtime files from the same package.
  - `models/hand_landmarker.task` is Google's official float16 hand landmarker model.
  - `models/pose_landmarker_lite.task` is Google's official float16 pose landmarker lite model.
  - Models are unmodified copies from Google's model storage.
- Model sources:
  - <https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task>
  - <https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task>

## Video

- `media/warmup.mp4` is a 1280×720 H.264/AAC transcode of the user-supplied
  `运动互动TV-WarmUp-source-1920x1080.mp4`.
- `media/poster.jpg` is a still from that same video (around 18 s).
- The video's own audio track is preserved and played at 0.42 volume by default.

## Fonts

No web fonts are downloaded. The UI uses locally installed system fonts:

- Bahnschrift / DIN Condensed / Arial Narrow for display text (Windows).
- Segoe UI / Microsoft YaHei UI for body text.
- Fallbacks: system sans-serif.

## Icons and sound

- All move icons are original inline SVG paths in `src/game/icons.js`.
- All sound effects are synthesized at runtime with the Web Audio API in `src/game/audio.js`.
- No emoji are used in the game UI.

## Test / QA tools

- `scripts/capture.mjs` uses the Chrome DevTools Protocol directly; no Playwright dependency.
- `selftest.html` runs MediaPipe on two still images extracted from the supplied video.
- Unit tests use only Node's built-in `assert`.
