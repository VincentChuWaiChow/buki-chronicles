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
- [x] 360° turn rendered live with three.js replaces the AI turntable clip, which is archived as evidence (I9, D17)
- [!] Choose the code licence and the media licence (M6)
- [!] Finalise the cinematic at 1080p, about 128 credits (D13)
- [!] Delete the unused Higgsfield website project (`AUDIT_LOG.md`)

## Next

- [ ] Real-device performance measurement on a mid-range Android phone and an integrated-GPU laptop; set budgets (P4)
- [ ] Manual screen-reader pass with VoiceOver and NVDA (A6)
- [ ] Subset Shippori Mincho to the glyphs used, then re-measure transfer (P5)
- [ ] Primary-source check of the "textbooks name no single Kamakura start year" claim (C3)
- [ ] Verify the dates of the 11 remaining periods against at least two credible sources each (C2)
- [ ] Choose the next exhibit and research its reference object (C9)
- [ ] Optionally add the peg hole (mekugi-ana) to the GLB, or keep it omitted and disclosed (D1)
- [ ] Comparison view, once two exhibits exist (I6)
