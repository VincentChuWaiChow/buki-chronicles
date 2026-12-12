# Audit log

This log records decisions, source conflicts, spending, mistakes and verification results, in order. Each entry is labelled with what it rests on: **verified** (checked against a primary record or tool output), **source** (taken from a cited source), or **inference**.

## 2026-12-12: Phase 1 vertical slice (commit 2edaf1b)

**Content research** (source). There are 10 sources in `src/data/sources.json`. Conflicts found are shown on the pages, not resolved quietly:
- **Kamakura start date.** The Met and Columbia give 1185; Britannica gives 1192. Wikipedia reports that Japanese textbooks no longer name a single year; this is not yet checked against a primary source.
- **Nara end date.** Columbia lists 710–814, which contradicts its own Heian start of 794. 794 is used pending verification.
- **Yayoi start.** The conventional date is ca. 300 BCE. AMS dating (Fujio et al. 2005, as reported in a peer-reviewed article) suggests the 10th century BCE, and this is still debated.
- **Jōmon, Kofun, Muromachi (Nanbokuchō split), Azuchi–Momoyama end (1598, 1600, 1603 or 1615), and Edo (1600 or 1603).** The alternatives are recorded in `dateNote`. All 11 periods other than Kamakura remain `datesVerified: false`.
- **Two Met tachi records.** The reference blade is accession 36.25.1679a–c (object 24355, late 12th–early 13th century), which supplies the measurements. Accession 36.25.1657a–c (19th century) is cited only for its definition of a tachi.
- **Met "L. of blade" 83 cm.** This is taken to include the tang (inference, labelled on the page). "L. of cutting edge" 64.3 cm is used as an approximation of nagasa.
- **Mongol invasions.** Sesko (2013) says that crediting the Mongol invasions for later Kamakura blade changes is a common assumption he qualifies. The page attributes that view to him and does not state it as fact.

**3D model** (verified). This is the procedural schematic GLB of design decision D1. A peg-hole omission and the assumed widths, thicknesses and point length are disclosed.

**Cinematic pilot** (verified):
- Higgsfield Seedance 2.5, omni_reference mode, from a screenshot of our own GLB. 480p, 8 s, no audio, 24 credits, job `2d613944-…`.
- A contact-sheet review accepted it as a pilot: bare blade, edge down, stable geometry, no people.
- Departures from the evidence (habaki-like collar, an ambiguous tang texture) are disclosed in the exhibit text.
- Finalising at 1080p (about 128 credits) is held for the owner's decision.

**Rights** (source). Higgsfield Terms §4.4, read via its official help article on 2026-12-12: Higgsfield claims no ownership of outputs, places no commercial restriction on them, keeps a licence to train on them, and does not guarantee outputs are unique. Whether the outputs are copyrightable is unverified, and this is recorded in `assets.json`.

## 2026-12-12: Design mocks and UI rebuild (commit 8e0c7e6)

**What the owner asked.** "the website is for us as visual which you will code". The Higgsfield output is a design reference only; the UI is hand-coded in this repository.

**Mistake (verified).** Before that correction I created a Higgsfield website project (template scroll-scrub, category other). It was **never deployed**, so nothing was public. No delete tool was found, so it still exists in the owner's Higgsfield account and can be removed there.

**Mocks** (verified). 6 GPT Image 2.6 jobs: 5 layout mocks and 1 film storyboard. Provenance and the list of fabricated content rejected are in `docs/design/README.md`.

**Credits spent on this project, from the Higgsfield transaction log (verified 2026-12-12):**

| Time (UTC) | Item | Credits |
|---|---|---|
| 15:51 | Seedance 2.5 cinematic | 24 |
| 15:59 | GPT Image 2.6, 1 job (inference: the storyboard) | 1 |
| 16:01 | GPT Image 2.6, 5 jobs (layout mocks) | 10 |
| **Total** | | **35** |

An earlier working note said "mocks about 12, storyboard about 2". That was wrong and is corrected here.

**Test harness fixes** (verified):
- **"Preview server did not start."** A stale `vite preview` from earlier, combined with Vite 8's per-project lock, blocked new runs. The harness now prints the server's stderr.
- **Leaked server.** Killing the npx wrapper left its vite child running. The scripts now spawn `node_modules/.bin/vite` directly, and after each run a check confirms no vite process remains.
- **Heap baseline.** The baseline is now taken after the first exhibit visit, so loading three.js once is not counted as a leak.
- **Evidence screenshots.** They were PNG (25 MB per run). They are now JPEG taken after animations finish, and the mobile shot uses CSS scale (about 1 MB in total).
- **Syntax error.** A text replacement split a comment line and broke `e2e.mjs`. It was repaired.

**Defects found by inspecting screenshots and axe, and fixed** (verified):
1. **Marker callout inside the button.** The button's accessible name did not contain its visible text (axe `label-content-name-mismatch`, WCAG 2.5.3). The callout is now a sibling element.
2. **Exhibit view opened partly scrolled.** Hash navigation kept the previous scroll position. The router now resets it, and an e2e check was added.
3. **Compact timeline unlabelled.** The mock showed bare dots. Period names were added, and on narrow screens only the current period's name shows.
4. **Blade point clipped on portrait phones** (bounding-sphere framing). The fit now projects the box corners and re-fits on resize.
5. **Overlapping markers.** Fixing item 4 exposed them; axe `target-size`, WCAG 2.5.8. Markers are now decluttered.

**Verification at commit 8e0c7e6** (verified):
- `npm run build` passes, and `npm test` passes 8 of 8.
- `npm run test:e2e` passes 20 of 20.
- axe found 0 violations on home, period, exhibit (desktop) and exhibit (mobile, iPhone 13).
- Exhibit ready in about 1.5 s on a local preview server.
- 1 canvas while open and 0 after leaving; heap 11.0 to 11.4 MB over 5 cycles.
- Fonts: about 452 KB on the exhibit page.
- All of this ran in headless Chromium with SwiftShader software WebGL, so the frame rate says nothing about real GPUs.

**Secret scan** (verified). Before commits 8e0c7e6 and the docs commit, the staged diff was searched for key, secret, token and password assignments, bearer tokens, `hf_` and `sk-` key shapes, and personal email addresses. There were no matches.

## Open items requiring the owner

- Code licence and media licence (`package.json` is `UNLICENSED` until decided).
- Finalising the cinematic at 1080p (about 128 credits).
- Deleting the unused Higgsfield website project.
- A real-device performance budget and a manual screen-reader test.
