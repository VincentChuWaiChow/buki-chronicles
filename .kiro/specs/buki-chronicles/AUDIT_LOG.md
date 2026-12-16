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

## 2026-12-12: weapon rotations (turntables)

**Request.** "Add visual rotations of the Japanese weapons." The owner chose a reusable system built on the tachi now, delivered in two forms: a real-time 3D turntable, plus one AI turntable clip per weapon as a labelled extra.

**AI 360° clip pilot. Rejected and not shipped** (verified by contact sheet).
- Job `10ce4edc-d539-4ddc-9129-37c81093644a`: Seedance 2.5, omni_reference, 480p, 8 s, 24 credits.
- The reference image was a screenshot of our own GLB. The prompt is in `docs/prompts/tachi-kamakura-turntable.txt`.
- I reviewed 16 frames at 2 fps. The blade never rotates: the tang points left in every frame, and the blade is never seen end-on or from the reverse face. The curvature also drifts, from nearly straight at 2–3.5 s to deeper at 6–7.5 s.
- What it got right: no habaki, edge down, no people.
- Calling this clip a 360° view would misrepresent it, so it was not added to `assets.json` or the UI.
- **Credits:** 24. Project total is now **59** (35 + 24). Retrying needs the owner's approval.

**Real-time turntable** (verified). Built and checked by e2e. The design is in D15.

**Defects found and fixed** (verified):
1. **WebGL contexts not released.** The console showed "Too many active WebGL contexts" 8 times during period ↔ exhibit cycling. `renderer.dispose()` does not release the context. Fixed by adding `forceContextLoss()`, after which the warning count is 0.
2. **Rotate button covered the blade tip on mobile.** I saw it in the screenshot. The button now sits below the image box.
3. **Turntable box grew to about 450 px tall.** Cause: the renderer's inline canvas size combined with `aspect-ratio`. The stage and canvas are now absolutely positioned.
4. **Blade framed too small.** A 30° lens made the near point loom when end-on. Changed to a 10° lens with a yaw-swept fit.

**False lead, recorded so it is not repeated.**
- The heap grew about 0.14 MB per cycle. Retainer traces pointed first at RemotePlayback, then at "DevTools console".
- Adding `disableremoteplayback` changed nothing and was reverted.
- The real cause was the harness. Playwright `waitForSelector` returns ElementHandles that pin detached DOM. With `locator().waitFor()` the heap is flat: 12.6 → 12.8 MB over 10 cycles after warm-up.

**Verification** (verified):
- `npm test`: 8 of 8. `npm run build`: passes.
- `npm run test:e2e`: 26 of 26.
- axe: 0 violations on home, period, exhibit, exhibit (mobile) and home (mobile).
- Home transfer is about 970 KB uncompressed, measured on a local preview server.
- Everything ran on SwiftShader; real-device cost is still unmeasured (P4).

## 2026-12-12: AI turntable, four drafts and a final

**Request.** "Check it as a draft first. With 4 combinations. Compare and choose the ones more realistic before going for a better final choice."

**Inputs.** Six renders of our GLB at 0, 45, 90, 135, 180 and 270°, rendered with the viewer's lighting (`scripts/ai-turntable/render.html`) and uploaded to Higgsfield.

**Drafts** (Seedance 2.5, 480p, 8 s, silent, 24 credits each). Details are in `docs/prompts/tachi-kamakura-ai-turntable-drafts.md`; contact sheets are in `evidence/ai-review/`.

| Draft | Conditioning | Mean IoU | Worst | Verdict |
|---|---|---|---|---|
| A `475c9b39…` | start 0° + end 180° | 0.63 | 0.31 | rejected: shrinks and regrows |
| B `7e9ab918…` | start 0° + 5 angle refs | 0.85 | 0.68 | rigid, but a half-turn only |
| C `77b5526e…` | 5 angle refs only | 0.84 | 0.61 | **chosen**: rigid, about 310°, most realistic |
| D `a3366cb6…` | start + end, camera orbit | 0.62 | 0.33 | rejected: same as A |

**Method** (verified):
- IoU is the best silhouette overlap with renders of our model every 3°.
- Calibrated first on our own renders: the width and tang-side trace read 0.70/L at 0°, 0.01 end-on, 0.63/R at 180°.
- Realism was judged by eye from full-size frames. That part is subjective.

**Reviewer errors caught by measurement:**
- I judged by eye that B tilted mid-turn. The IoU check matched those frames to real angles near 300°.
- I wondered whether A's mid-turn hooks were correct foreshortening. They match no angle of the model.

**Final** (verified):
- Job `067feb15-ce0c-4e10-97c4-99e282a0ba27`: C finalised at 1080p for 128 credits.
- Delivered as HEVC 1920×1080, source sha256 `786e53fb…d49b`.
- Re-scored: mean IoU 0.85, minimum 0.60, the same angle path as the draft.
- Cropped to 1920×480 to remove the empty turntable. The blade stays within rows 385–642 in every frame, and the turntable starts at row 878.
- Re-encoded to H.264 (326 KB) and labelled AI-generated.
- The description states the 310° extent and the departures from evidence.

**Defects:**
- The turn is incomplete (about 310°).
- The source showed the blade floating rather than resting on the turntable; cropping hides this.
- The surface detail is invented. All three are disclosed in the clip's description.

**Test-harness slip.** My first e2e check waited for video metadata, but the dialog uses `preload="none"`, so nothing loads until play. The harness timed out and closed the browser. The check now presses play, muted, with a 10 s limit. The page itself did not fail.

**Credits** (verified against the balance: 967.5 → 743.5): 96 for the drafts + 128 for the final = **224**. Project total is now **283** (35 + 24 + 224).

**Verification:**
- `npm test`: 8 of 8, including new checks on clip labels.
- `npm run build`: passes.
- `npm run test:e2e`: 28 of 28. The new dialog check passes, Chromium decodes the clip at 1920×480, and axe finds 0 violations with the dialog open.

## 2026-12-13: The 360° turn moves from AI to three.js

**Request.** The owner chose the recommended option: replace the AI turntable clip with a live three.js turn of the model.

**Change.**
- The exhibit toolbar's "AI turntable" button became "360° turn". It opens a dialog holding the existing turntable component (D15) of the same GLB at 12 s per turn, in the same 4:1 box (D17).
- The AI clip and poster moved from `public/media/` to `evidence/ai-review/archive/`, so they are no longer shipped. Their provenance records moved to `evidence/ai-review/archive/provenance.json`. The 152 credits spent on that clip remain in the project total.

**Verification:**
- `npm test`: 8 of 8.
- `npm run test:e2e`: 28 of 28. The new check: the dialog adds no canvas until opened; once open it turns, Rotate pauses it, and the stage measures 4.000:1. axe finds 0 violations with it open.

## 2026-12-13: Small chunks for GitHub Pages

**Request.** "For the GitHub publishing, make sure that it is optimised for the vite config with small chunks."

**Measured before:** home page 970 KB transferred. Of that, 452 KB was font (a 56 KB stylesheet plus about 25 unicode-range slices), 157 KB the single three.js viewer chunk (648 KB raw), and 387 KB the GLB.

**Changes:**
- Font: one 33 KiB subset of Shippori Mincho holding the 268 characters the site uses, built by `scripts/subset-font.py` from the sha256-pinned Google Fonts TTF. OFL 1.1 with no Reserved Font Name, so it keeps its name; `OFL.txt` ships with it. `@fontsource` removed. A new unit test fails if content uses a character the subset lacks; it caught 鍔 when one was injected, and the file was restored.
- Vite 8 (Rolldown) `codeSplitting` groups: `three` 572 KB (137 KB gzipped), `three-addons` 68 KB (18 KB), app `viewer` 8 KB. The first attempt put the addons first and Rolldown pulled the core into the addons chunk (it captures dependencies), so the core group now has the higher priority.
- `assetsInlineLimit: 0`; chunk warning at 600 KB, just above the core, which is one module and cannot split.
- `.github/workflows/pages.yml`: test, build and publish `dist/` from `main` only. `dist/` went from 234 files (10 MB) to 6 assets plus public media (1.7 MB).

**Measured after:** home 642 KB; before first paint 52 KB (JS 14, CSS 5, font 33). exhibitReadyMs was 1914 against 1680 before. It is one SwiftShader run each, so I do not read that as a regression or as no change.

**Not done, and why:**
- The GLB (387 KB, now the largest item) is not a Vite chunk. Quantising it is a listed task.
- GitHub Pages' `max-age=600` cannot be changed, so vendor caching is revalidation, not long-term.

**Verification:** `npx tsc --noEmit` passes. `npm test`: 9 of 9. `npm run build`: no warnings. `npm run test:e2e`: 28 of 28. The workflow has not run: it fires only on `main`.

## 2026-12-13: Four more exhibits, a home collection and AI illustrations

**Requests.** "There is only one weapon rotating" (answered: a mix of weapon types), then "use Higgsfield for the photos, high resolution … highly realistic".

**Reference objects** (all at The Met, records scraped 2026-12-13): katana blade 24337 (15th century), yari head 24446 (18th century, signed Minamoto Kunishige), naginata blade 24448 (ca. 1660), matchlock gun 24486 (barrel inscribed Kan'ei 17 = 1640; the API's date fields read 1641, and the page says 1640).

**Periods opened.** Muromachi, 1336–1573: Columbia uses 1336 and The Met 1392 (it groups the Nanbokuchō years with Kamakura); both are shown. Edo, ca. 1603–1868: The Met has 1615–1868, Columbia 1600–1867, JAC ca. 1603; all three are shown.

**Models.** `scripts/build-models.mjs` replaces `build-tachi-glb.mjs` (D18). A refactor check at 600 stations: the tachi's accessor counts, bounds and anchors were identical; only userData differed. At 300 stations: 684 of about 187k pixels differ by more than 2% in the still. The first yari rendered as a smooth cone because the two omote faces shared ridge vertices; separate strips fixed it.

**AI illustrations** (D19). Eight 4K images (gpt_image_2_6, quality high, 21:9; 3.25 credits each), one with and one without a reference render of our model per weapon. The referenced images matched the measurements better, judged by eye and by measuring pixels on the images: yari blade 54% of overall length (Met 54%); naginata tip about 4.8 cm against the 4.8 cm published; the unreferenced naginata was about 5.6 cm wide, and the unreferenced katana was nearly straight. The service's safety filter refused the gun twice. A reworded prompt ("antique historical artifact", no bore or trigger) passed: barrel about 75% of overall length against the Met's 74%. The same prompt on nano_banana_flash gave a European-style lock with a trigger guard and was rejected. Used: 4 images; credits for the images: 10 × 3.25 = 32.5 at most (the two refusals may not have been charged; not checked).

**Not verified:** whether the Met naginata has grooves and whether the Met gun is decorated (the images show neither, and the captions say so); the copyright status of AI outputs (as for the cinematic).

**Verification:** `npx tsc --noEmit` passes. `npm test`: 10 of 10, including a new shape test for what `src/data.ts` casts without checking, and a check that every photo has a generation record, alt text and a departures statement. `npm run build`: no warnings; the app chunk is 90 KB (24 KB gzipped) because the data JSON is bundled. `npm run test:e2e`: 34 of 34, with axe on the matchlock exhibit, both new periods, and the five-card home. All five home turntables were confirmed mounted and turning after scrolling.

## 2026-12-13: A photo for the tachi, and photos on every card

**Request.** "The other photos are missing, like katanas … to make this a learning exhibition." Read as: the Kamakura tachi (a sword a visitor would call a katana) was the only exhibit with no illustration, and the home and period cards showed only the plain schematic model, so a visitor saw no realistic image until opening an exhibition.

**Tachi illustration** (D19). Two 4K images (gpt_image_2_6, quality high, 21:9; 3.25 credits each), one with and one without a reference render of our model. Used: the referenced one (job 8cbc3f94…). Measured on the image, the cutting blade is about 78% of the overall length, against 64.3 of 83 cm (77.5%) in The Met's record, and the blade tapers towards a small point as prompted. The unreferenced image's blade is wide and barely tapers. Departure, stated in the caption: the curve runs fairly evenly along the blade instead of being deepest near the hilt (koshi-zori), as the model assumes.

**Cards.** Each card now shows the exhibit's 1200 px illustration (about 5 KB each) above its turntable, with the same "AI-generated illustration" badge and label from the register. The full caption, with what the image invents, stays on the exhibition page. The home's transfer with every turntable loaded went from about 866 KB to 890 KB.

**Test changes.** The photo is taller than the gap it replaced, so on the period pages the first turntable now sits below the lazy-mount margin; the e2e script scrolls to it before waiting, as a visitor would. The new card-photo check runs after the home transfer is measured, because scrolling the cards mounts every turntable.

**Verification:** `npx tsc --noEmit` passes. `npm test`: 10 of 10. `npm run build`: no warnings. `npm run test:e2e`: 35 of 35, including a new check that all five home cards show a loaded, labelled illustration and that all five exhibitions (the tachi included) show theirs.

## 2026-12-13: Which weapons are missing (research)

**Request.** "What historical Japanese weapons did we not produce and are missing? Look this up with the ULTRACODE workflow."

**Spec.** Hand-held and projectile weapons, Jōmon to Edo, named by museum records or essays. Armour, fittings, practice weapons, Meiji and "ninja" weapons are out of scope (stated in the note).

**Implementation.** `scripts/met-candidates.mjs` searches The Met's Collection API for 15 weapon types and records, per object, the date, dimensions and Open Access status (`evidence/met-candidates.json`). The API's v1 search endpoint was retired on 2026-10-01 (HTTP 410); the script uses v1.1. Results were read by hand: the bow, ōdachi, nagamaki and capture-tool searches returned prints, a 1972 bowl and other false hits, which the note does not count. Museum pages read: TNM (Yayoi bronzes), Kyoto National Museum, Shimane Museum of Ancient Izumo, Meiji University Museum, and the ColBase terms of use (free reuse, commercial included, with source citation; compatible with CC BY 4.0).

**Findings.** The five exhibits cover 3 of 12 periods. The missing types are tabled by period, each with an evidence level; Sengoku and Azuchi-Momoyama have no exhibit because our yari and matchlock are Edo objects. 10 Met objects are Open Access with an image (chokutō, ken, tantō, wakizashi, Jōmon arrowhead, yanone, jūmonji-yari, hand cannon, war fan). The Met's long bows are not Open Access. The Heian sword, ōdachi, nagamaki and the Edo arrest tools have only secondary sources so far.

**Test.** `tests/research.test.mjs` checks that the note's "in the collection" list matches the data and that every Met object it cites is in the evidence, and every one it marks OA is Open Access with an image. The test caught the note's own example "Met 12345 OA" on its first run.

**Verification:** `npm test`: 13 of 13.

## 2026-12-13: Real museum photographs (D20)

**Request.** "Go ahead for the real photos."

**Spec.** Show a real photograph wherever one may be reused, without implying it shows the object the model is measured from. Reuse only images The Met marks public domain (Open Access, CC0), and record the object, the image file and every change made to it.

**Search.** The five reference objects are not Open Access (`isPublicDomain: false`, no image; rechecked). Met searches for Open Access objects of the same types gave: tachi 22123 and 24370 (no Kamakura-period tachi is Open Access; 26571 and 23064 are Kamakura-era but a tantō and a ken), katana 27614 and 24978, yari 24447 (30843 rejected: its photograph shows a hooked side blade), matchlock 22492, naginata none with an image. Chosen: 22123 (in its mounting and laid edge down, the way a tachi was slung; its blade is 16th century, said in the caption), 27614 (late 15th–early 16th century, the closest in date to the katana exhibit), 24447 and 22492.

**Processing.** Each crop was cut from the object's primary image as the API returns it (checksums match for three; the yari file differs only in metadata, pixel RMSE 0 against a fresh download). Katana and yari turned 90° to level; all cropped to 4:1; the tachi cropped to the sword without its scabbard and extended top and bottom with the photograph's own background grey. 2400 px and 1200 px WebP, quality 82; 4.9 to 46 KB each. Each asset record states the steps.

**Implementation.** `artifact.museumPhoto` (src, sizes, alt, description, and The Met's title, date, accession, credit and URL). The exhibition page shows it before the AI illustration, with a plain "Museum photograph" badge and a link to the object record; cards show it instead of the illustration and say it is a comparable object. `scripts/met-photos.mjs` writes `evidence/met-photos.json`; `scripts/met-api.mjs` now holds the API helper both research scripts share.

**Tests.** A data test checks, against the evidence, that each photo object is Open Access with the image we cut from, that accession, credit and URL match The Met, that the caption says it is another object, and that no reference object has become Open Access (then it should be shown). A mutation run caught a reference object flipped to Open Access, first only for exhibits with a photo; the test was widened to every exhibit, and the naginata mutation was then caught. The e2e checks count museum and AI badges on the cards against the data, and require the museum photograph first, linked to The Met, on each exhibition page.

**Also fixed.** On the matchlock page the romaji "hinawabasami" ran into "match holder": the annotation grid had fixed column widths. The two name columns now grow to fit, with minimums that keep the current terms aligned.

**Gap note.** The Met's bronze ceremonial spearheads 27612 and 22094 ("probably 1st–2nd century CE", Open Access) were missed by the first search, which filtered on the word Yayoi; The Met names no period for them. Added as a Yayoi candidate, ranked second, with the period attribution marked as our inference to be confirmed.

**Verification:** `npx tsc --noEmit` clean; `npm test` 14/14; `npm run build` (index 107.55 kB, 26.58 kB gzip); `npm run test:e2e` 35/35 on two consecutive runs (home 905.1 KB, 4 museum-labelled cards, 1 AI-labelled card, every exhibition view axe-clean). One earlier e2e run failed: on an iPhone 13 the longer card caption put the first card's turntable at 871 px, past the lazy-mount margin (664 + 200 px), so it never mounted. That is the designed lazy loading; the mobile-home check now scrolls to the turntable before waiting, as the desktop checks do. Screenshots checked by eye.

**Not verified:** the photographs' own claims beyond The Met's record, for example 27614's maker, which The Met gives only as "probably Gassan Mitsunaga". The shaft in the yari photograph is not described in The Met's record; the caption says only that it is visible.

## 2026-12-13: Photoreal 360° turns (D21)

**Request:** "higgsfield mcp for the 3d rotation and cgi realistic for learning history of Japan."

**Spec:** a realistic CGI 360° view per exhibit that keeps the measured shape. It must loop, be labelled AI-generated, and not replace the live turn.

**Method:** a true 360° render of each GLB (192 frames, 24 fps), uploaded to Higgsfield and restyled with `seedance_2_5` `video_edit` at 480p, with no audio. The prompt keeps geometry, camera and rotation and changes only surfaces; it forbids added handles, guards, shafts, decoration and text. A tachi pilot came first (28 credits), and the others ran only after it passed.

**Scoring:** `scripts/ai-turntable/edit-score.py` reports best-match silhouette IoU against the source turn. The first scorer used a background-subtracted mask on both sides and under-scored the yari and naginata, whose renders have faces lit almost black. The source mask now counts anything above our flat background.

| Exhibit | Job | Mean IoU | Min IoU | Loop seam | Eye check | Result |
|---|---|---|---|---|---|---|
| tachi | 9244215b | 0.95 | 0.85 | 0.89 | faint stray shadow end-on; hamon invented | shipped |
| katana | f0991215 | 0.94 | 0.81 | 0.92 | as tachi | shipped |
| naginata | 66b5c1ae | 0.95 | 0.85 | 0.94 | schematic hamon became a cloudy band; stray shadow | shipped |
| matchlock | be331e8b | 0.91 | 0.80 | 0.91 | plain, no added decoration; muzzle bore visible | shipped |
| yari 1 | a4d6b4a9 | 0.77 | 0.48 | 0.92 | tang turned into a hollow socket (historically wrong) | rejected |
| yari 2 | b9eacc65 | 0.76 | 0.60 | 0.81 | round knob added to the tang end | rejected |

All six clips run about 3.6% faster than the source (185 frames instead of 192) yet complete the turn: the last frame matches source frame 190 or 191. Credits: 6 × 28 = 168.

**Implementation:** `Clip.loop` renders a `loop` attribute. Four clips and eight asset records (video and poster) were added, plus the prompts in `docs/prompts/*-cgi-turn.txt`. A unit test requires a looping clip to be a `video_edit` of this exhibit's model render with passing acceptance scores and a "departs from the evidence" description. Mutation runs (min IoU 0.41; mode `omni_reference`) were both caught.

**Verification:** `npx tsc --noEmit` clean; `npm test` 14/14; build (index 121.36 kB, 28.16 kB gzip; up from 107.55 kB because the clip descriptions are bundled); `npm run test:e2e` 37/37. The new e2e check opens the katana clip: AI-generated badge, `loop` set, 852-character description, axe-clean dialog. It also confirms the clip plays and advances in this Chromium, and that the yari has no clip. Home transfer is 906.5 KB, since videos load only when their dialog opens.

**Not verified:** how the clips look on a real phone; whether 480p is sharp enough for the blade surfaces (1080p finalisation is pending the owner); the copyright status of AI outputs.

## 2026-12-13: Review fixes on PR #3 (automated review, two P2 findings)

**1. A failed Met search was recorded as "no candidates".** `getJSON` returns `undefined` after exhausted retries, and `met-candidates.mjs` treated that as an empty result, so an outage could overwrite `evidence/met-candidates.json` with false negatives. Now the script exits 1 before writing. Verified with a simulated outage (every request HTTP 503): exit 1, evidence checksum unchanged. `met-photos.mjs` already threw on a failed read.

**2. Mobile layout.** The finding (annotation labels squeezed at 320 px) was right, and checking it exposed a worse problem of my own. The mobile toolbar was a single non-wrapping grid row, so the photoreal-turn button from D21 pushed the tachi page 39 px past an iPhone 13's screen and every exhibit with a clip past 320 px. The yari also overflowed 12 px at 320 px before this session. The e2e overflow check had passed because it compared `scrollWidth` with `innerWidth`, which under mobile emulation grows with the content, so it could never fail.
- Fix: the mobile toolbar wraps (flex items, base width 4.2rem, overlapping 1 px borders). Below 480 px the English annotation label takes its own line.
- Test: the overflow checks compare with `clientWidth`, and a new check loads every exhibit at 320 px for page overflow and clipped labels. A mutation run with the old CSS failed both the 390 px and the 320 px checks (tachi 108 px, katana 28 px, yari 12 px, "curvature" clipped).
- Verification: `npx tsc --noEmit` clean; `npm test` 14/14; build; `npm run test:e2e` 38/38, rerun after the mutation run so the evidence report and screenshots reflect the fixed build. Screenshots of the 320 px and 390 px toolbar and annotations checked by eye.

## 2026-12-16: Photoreal turns finalised at 1080p (D21)

**Request:** "all exhibits one by one, starting with a draft first." Pricing first: 160 credits per final, 640 for four, against a balance of 543.75. So at most three could be done, and the matchlock waits.

**Method:** one at a time, each gated before the next was paid for. Each final used `draft_job_id` on the approved 480p draft with that draft's own prompt and reference video. A first call without a prompt was rejected by the backend (422) and charged nothing. Each 1080p file went through the D21 gate unchanged: frames scaled to 427×240, `edit-score.py` against the same source turn, then an eye check of blade crops at four poses against the draft.

| Exhibit | Final job | Mean IoU | Min IoU | Seam | Draft min / seam | Eye check |
|---|---|---|---|---|---|---|
| katana (pilot) | 80171d54 | 0.94 | 0.82 | 0.93 | 0.81 / 0.92 | no added parts; edges and tang junction sharper |
| tachi | aea1feeb | 0.95 | 0.88 | 0.86 | 0.85 / 0.89 | no added parts; tang end reads as iron end-on; hamon pattern differs from the draft (both invented) |
| naginata | 25fa3605 | 0.96 | 0.90 | 0.94 | 0.85 / 0.94 | no added parts; faint pinkish cast on the steel at some angles (added to its description) |

The tachi's seam fell from 0.89 to 0.86, still above the 0.85 bar. The faint diagonal shadow at end-on poses is still visible in the 1080p katana, so all three descriptions keep that warning. Credits: 3 × 160 = 480.

**Found while shipping:** Higgsfield delivers finals as HEVC (H.265), which Firefox and many Chrome builds cannot play. Each was re-encoded to H.264 High at CRF 23 (SSIM 0.995 against the original), forcing level 4.0 because x264 picked 5.0 on its own. Files are 645–785 KB, up from 352–389 KB. They load only when the dialog opens. Posters are 1920×1080 first frames (26–31 KB).

**Test:** a new unit test reads every clip file and requires an H.264 track (no `hvc1`/`hev1`) whose sample-entry width and height match the record. A first version read the `avc1` brand in `ftyp` instead of the track and failed on the cinematic; it now locates the sample entry from its `avcC` box. Two mutation runs were caught: the raw HEVC katana, and a declared width of 854. The e2e playability probe now asks for `avc1.640028` (level 4.0).

**Verification:** `npx tsc --noEmit` clean; `npm test` 15/15; build (index 123.05 kB, 28.75 kB gzip); `npm run test:e2e` 38/38. The katana dialog plays the 1080p H.264 file and advances in this Chromium; the dialog is axe-clean; home transfer 907.1 KB is unchanged because videos load on demand.

**Not verified:** playback on a real phone, Safari and Firefox (only this Chromium was run); whether visitors notice the extra sharpness in a dialog that is often smaller than 1920 px.

## Open items requiring the owner

- Code licence and media licence (`package.json` is `UNLICENSED` until decided).
- Finalising the cinematic at 1080p (about 128 credits).
- Finalising the matchlock photoreal turn at 1080p (160 credits; 63.75 left). Its draft can be finalised only until about 2026-12-20.
- Deleting the unused Higgsfield website project.
- A real-device performance budget and a manual screen-reader test.
