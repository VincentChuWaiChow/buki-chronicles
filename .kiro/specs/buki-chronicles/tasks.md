# Tasks

`[x]` done with evidence · `[ ]` open · `[!]` blocked on owner decision. Requirement ids refer to `requirements.md`.

## Phase 1: vertical slice (Kamakura tachi)

- [x] Data model and schema tests (C4, C5, C7, M2, M3): `src/data/*.json`, `tests/data.test.mjs`
- [x] Research the Kamakura period and the reference blade, with cited conflicts (C2, C3, C6)
- [x] Procedural schematic GLB from measured and assumed parameters, with anchors (D1, D2)
- [x] Exhibit viewer: orbit, zoom, reset, auto-rotate, fullscreen, keyboard, render on demand, disposal (I1, P2, P3)
- [x] Annotations linked between the list and markers; no-WebGL fallback (I2, I3)
- [x] Cinematic pilot at 480p, labelled, with provenance (M3, M4, D13)
- [x] Design mocks generated and critiqued as layout reference only (D12)
- [x] UI rebuilt to the mocks: intro, header, timeline rail, home, period, exhibit, mobile
- [x] e2e and axe on 4 views, with screenshot evidence (A1, A4, A5, I4, I5)
- [x] Spec, design, audit log, style guide, README, CI (S2)
- [x] Real-time turntable for every weapon on home and period views, with pause control and disposal (I7, A7, P1, P3, D15)
- [x] AI 360° clip pilot: generated, reviewed, rejected, not shipped (I8)
- [x] AI turntable: four drafts compared by measured rigidity, C finalised at 1080p, cropped, labelled and shipped (I8, M7, D16)
- [x] Rigidity tooling for future clips: `scripts/ai-turntable/`
- [x] Font subset to the glyphs used: 452 KB to 33 KB (P5, D7)
- [x] Four more exhibits from Met records: katana (Muromachi), yari, naginata and matchlock gun (Edo); Muromachi and Edo opened with sourced dates (C2, C9, D18)
- [x] One model builder for three forms, and a home collection of every exhibit with its own turntable (D18)
- [x] Labelled AI illustrations for the four new exhibits, with provenance and departures from the evidence (M3, M4, D19)
- [x] three.js in its own cacheable chunks; GitHub Pages deploy workflow from `main` (P6, S2, D7a)
- [x] 360° turn rendered live with three.js replaces the AI turntable clip, which is archived as evidence (I9, D17)
- [!] Choose the code licence and the media licence (M6)
- [!] Finalise the cinematic at 1080p, about 128 credits (D13)
- [!] Delete the unused Higgsfield website project (`AUDIT_LOG.md`)
- [!] Enable GitHub Pages (Settings → Pages → Source: GitHub Actions) and merge to `main`; publishing is the owner's call while the licence is undecided

## Next

- [x] Photoreal 360° turns as AI surface edits of our own render, measured against it (D21): tachi, katana, naginata, matchlock
- [x] Photoreal turns finalised at 1080p, one by one, each re-scored and eye-checked: katana (pilot), tachi, naginata (D21)
- [ ] Matchlock photoreal turn at 1080p: needs 160 credits (63.75 left); its draft can only be finalised until about 2026-12-20, after which a new draft is needed (D21)
- [ ] Yari photoreal turn: re-render the source with fill light so no face is near-black, then one more draft (D21)
- [ ] Real-device performance measurement on a mid-range Android phone and an integrated-GPU laptop; set budgets (P4)
- [ ] Manual screen-reader pass with VoiceOver and NVDA (A6)
- [ ] Primary-source check of the "textbooks name no single Kamakura start year" claim (C3)
- [ ] Verify the dates of the 11 remaining periods against at least two credible sources each (C2)
- [ ] Choose the next exhibit and research its reference object (C9). Ranked candidates with Open Access photos are in `docs/research/collection-gaps.md`: chokutō (Met 22714), Yayoi bronze ceremonial spearhead (Met 22094 or 27612; confirm the period from a museum source first), tantō (Met 24948), wakizashi (Met 21909), Jōmon arrowhead (Met 62273)
- [ ] Check ColBase for images of the TNM Yayoi bronze sword J-22931, spearhead J-9142-1 and halberd J-7282 (reuse permitted with credit)
- [x] Search The Met for Open Access tachi, katana, yari, naginata and matchlock photographs (D20): four found and shown; no naginata
- [ ] Find an Open Access photograph of a Kamakura-period tachi (The Met had none; try ColBase) to replace the 16th-century Met 22123
- [ ] Find an Open Access photograph of a naginata (ColBase or another museum)
- [ ] Find museum sources for the Heian kenukigata tachi, the ōdachi and the nagamaki (secondary sources only so far)
- [ ] Optionally add the peg hole (mekugi-ana) to the GLB, or keep it omitted and disclosed (D1)
- [ ] Comparison view, now that five exhibits exist (I6)
- [ ] Quantise the GLBs' vertices (KHR_mesh_quantization, no decoder needed): the home transfers about 905 KB with all five turntables, mostly GLB
- [ ] Check whether the Met naginata (24448) has grooves and whether the Met gun (24486) is decorated; the AI illustrations show neither
