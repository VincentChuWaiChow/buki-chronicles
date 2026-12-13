# Buki Chronicles: requirements

Status keys: **Met** (has evidence), **Partial**, **Not started**, **Blocked (owner decision)**.
Evidence paths are relative to the repository root. `e2e` means `npm run test:e2e`, which writes `evidence/e2e-report.json`.

## 1. Content and historical accuracy

| ID | Requirement | Status | Evidence / gap |
|---|---|---|---|
| C1 | The site SHALL present 12 periods (Jōmon to Meiji) in chronological order. | Met | `src/data/periods.json`; timeline on every view. |
| C2 | Each period SHALL show dates, and dates not yet checked against sources SHALL be marked provisional. | Met | `datesVerified` flag; "Provisional" badge; e2e "planned period shows provisional notice". |
| C3 | Where credible sources disagree, the page SHALL show both positions with citations. | Met (Kamakura) | Kamakura start 1185 vs 1192, cited to Met, Columbia, Britannica and Wikipedia. |
| C4 | Each artifact SHALL give its Japanese name, kanji, romaji, pronunciation and English name. | Met (1 of 1) | `src/data/artifacts.json`; tests in `tests/data.test.mjs`. |
| C5 | Every factual claim SHALL carry a citation to a source in `sources.json`, and every citation SHALL resolve. | Met | Unit test: every cite id resolves. |
| C6 | No citation SHALL be fabricated. Every source SHALL have a URL that was opened and an access date. | Met | 10 sources, all with URLs and `accessed`. Fabricated sources in the AI mocks were rejected (`docs/design/README.md`). |
| C7 | Measured values and assumed values SHALL be stored and shown separately. | Met | `model.parameters.measured` and `.assumed`; measurement table vs "Assumed reconstruction parameters". |
| C8 | Content SHALL be educational and SHALL NOT instruct in weapon use. | Met | Footer disclaimer; the cinematic prompt excludes wielding and combat. |
| C9 | Periods other than Kamakura SHALL get exhibits. | Not started | 11 periods are "In research". |

## 2. Media labelling and provenance

| ID | Requirement | Status | Evidence / gap |
|---|---|---|---|
| M1 | Every visual SHALL say whether it is a surviving artifact, a replica, a reconstruction or AI-generated. | Met | Badges and captions; label text comes from `assets.json`. |
| M2 | Every served media file SHALL have a provenance record (origin, label, rights). | Met | `src/data/assets.json`; unit test checks both directions (no file without a record, no record without a file). |
| M3 | AI-generated media SHALL record tool, model, job id, prompt, credits and date. | Met | `generation` blocks; the prompt is in `docs/prompts/`. |
| M4 | Video SHALL NOT be presented as interactive 3D. | Met | The cinematic opens in a separate dialog labelled "Cinematic interpretation (AI-generated…)". |
| M7 | Every AI clip SHALL say "AI-generated" in its dialog title, have a text description, and have a generation record. | Met | `tests/data.test.mjs` "AI-generated media is labelled as such". |
| M5 | Redistribution rights SHALL be checked for every asset. | Partial | Project originals are fine. For the Higgsfield outputs the ToS were checked, but whether the outputs are copyrightable at all is unverified. |
| M6 | Code licence and media licence SHALL be stated separately. | Blocked (owner decision) | `package.json` says `UNLICENSED`; README states both are pending. |

## 3. Interaction

| ID | Requirement | Status | Evidence / gap |
|---|---|---|---|
| I1 | The exhibit SHALL offer a real-time 3D model with orbit, zoom, reset, auto-rotate and fullscreen. | Met | `src/viewer.ts`; e2e. |
| I2 | Annotations SHALL be selectable from the list and from markers on the model, and each SHALL highlight the other. | Met | e2e "annotation button highlights its marker". |
| I3 | Without WebGL, all annotation content SHALL remain available as text. | Met | e2e "no WebGL" (8 of 8 annotations readable). |
| I4 | The opening intro SHALL be skippable with one control and SHALL NOT repeat within a session. | Met | e2e intro checks; key `buki-intro-seen` in sessionStorage. |
| I5 | Navigating to a new view SHALL start at the top and move focus to the new content. | Met | e2e "new view starts at the top of the page". |
| I6 | A side-by-side comparison view. | Not started | Deferred (YAGNI until there are two exhibits). |
| I7 | Every weapon shown on home and period views SHALL have a real-time turntable: rotation about the vertical axis, with the tachi edge down at every angle. It SHALL come from the same GLB, so a new exhibit gets one without extra work. | Met (tachi) | `turntable(a)` in `src/main.ts`; `turntable: true` in `src/viewer.ts`; e2e "home turntable starts and turns". Screenshots at 0.8, 3.8 and 6.8 s show edge down and the reverse face at 180°. |
| I8 | An AI-generated turntable clip per weapon, labelled, as an optional extra. It SHALL be accepted only if it is a rigid rotation of our model: no frame below an IoU of 0.5 against GLB renders. | Superseded for the tachi by I9 | The accepted clip (mean IoU 0.85, minimum 0.60, about 310°) was withdrawn on 2026-12-13 and archived in `evidence/ai-review/archive/` with its provenance. |
| I9 | A 360° turn of each exhibit's model in a 4:1 dialog, rendered live with three.js: exact to the model, a seamless loop, mounted only when opened, with a pause control (WCAG 2.2.2) and a text description. | Met (tachi) | `turnDialog` in `src/main.ts`; e2e "360° turn dialog: mounts on open, turns, pauses, 4:1, described" and axe with the dialog open. |

## 4. Accessibility (WCAG 2.2 AA)

| ID | Requirement | Status | Evidence / gap |
|---|---|---|---|
| A1 | axe-core SHALL report no WCAG 2.x A/AA violations on home, period, exhibit (desktop), exhibit (mobile) and home (mobile). | Met | e2e: 0 violations on 5 runs. axe covers roughly a third of WCAG criteria; a manual audit has not been done. |
| A2 | All functions SHALL be operable by keyboard: timeline arrows, Home and End, viewer arrows and +/-. | Met (automated) | e2e for timeline and viewer focus. No manual screen-reader pass yet. |
| A3 | Text contrast SHALL be at least 4.5:1 for body text. | Met | Computed ratios are in `docs/STYLE_GUIDE.md`. |
| A4 | Motion SHALL respect `prefers-reduced-motion`. | Met | CSS kill switch; e2e "reduced motion: auto-rotate off by default". Turntables load nothing until Rotate is pressed (e2e "reduced motion: turntable loads nothing…"). |
| A7 | Auto-moving content SHALL have a pause control (WCAG 2.2.2). | Met | Each turntable has a Rotate toggle with `aria-pressed`; e2e "turntable pause control stops the motion". |
| A5 | Touch targets SHALL NOT overlap (2.5.8), and accessible names SHALL contain the visible label (2.5.3). | Met | Marker decluttering; the callout sits outside the button. |
| A6 | Manual testing with a screen reader (VoiceOver, NVDA). | Not started | Requires a human tester. |

## 5. Performance

| ID | Requirement | Status | Evidence / gap |
|---|---|---|---|
| P1 | three.js and the GLB SHALL NOT load until a 3D view is needed: the exhibit, or a turntable scrolled within 200 px of the viewport. Under reduced motion or Save-Data, nothing loads until the user presses Rotate. | Met (revised) | Was "exhibit only"; revised for I7. e2e: home transfer is now about 642 KB (local preview; three.js is 137 + 18 KB gzipped and the GLB 387 KB uncompressed). With reduced motion, no viewer chunk or GLB is fetched. Whether 970 KB is acceptable on mobile data is untested (P4). |
| P2 | The viewer SHALL render on demand and stop when idle. | Met | `wake()` loop in `src/viewer.ts`. |
| P3 | Moving between views SHALL NOT leak canvases, WebGL contexts or memory. | Met | e2e, period ↔ exhibit: 1 canvas on each view. After 5 warm-up cycles, heap went 12.6 → 12.8 MB over 10 more cycles (limit 1.5 MB). No "too many active WebGL contexts" warning. |
| P4 | Frame rate and load time SHALL be measured on real devices. | Not started | e2e uses SwiftShader (software WebGL), so its 60 fps figure says nothing about real GPUs. |
| P5 | Web-font transfer SHALL be kept proportionate. | Met | One 33 KiB subset (D7) replaced about 452 KB of unicode-range slices. `npm test` fails if content uses a character the subset lacks. e2e `fontKB`: 33.3. |
| P6 | The static build SHALL keep the first load small and three.js in cacheable vendor chunks, with no chunk over 600 KB. | Met | `vite.config.ts` (D7a). Before first paint: 52 KB (JS 14, CSS 5, font 33). Home with the turntable: 642 KB, down from 970 KB. |

## 6. Security and repository hygiene

| ID | Requirement | Status | Evidence / gap |
|---|---|---|---|
| S1 | No API keys or MCP credentials SHALL be committed, and paid generation SHALL stay out of the frontend. | Met | Static site with no backend. Staged diffs are grepped for secrets before each commit (`AUDIT_LOG.md`). |
| S2 | CI SHALL build and test on every push. Only `main` SHALL deploy. | Met | `.github/workflows/ci.yml` on every push; `.github/workflows/pages.yml` publishes to GitHub Pages from `main` only. |
