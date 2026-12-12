# Design mocks: provenance and rules

The images in `mocks/` are **AI-generated design references**. They set layout, hierarchy and mood for the hand-coded UI. They are not part of the site, and nothing in them is evidence.

| File | Shows | Higgsfield job |
|---|---|---|
| `0-intro.jpg` | Opening title | 643f452b |
| `1-timeline.jpg` | Home timeline rail | 951b11d5 |
| `2-period.jpg` | Period page (Kamakura) | bb42fc10 |
| `3-exhibit.jpg` | Exhibit page (tachi) | 1a727116 |
| `4-exhibit-mobile.jpg` | Exhibit on a phone | 165dcb01 |
| `5-film-storyboard.jpg` | Storyboard for the cinematic | 5d0e53ed |

- **How they were made:** Higgsfield GPT Image 2.6, generated on 2026-12-12. Credits are in `.kiro/specs/buki-chronicles/AUDIT_LOG.md`.
- **Conversion:** PNG to JPEG for size.
- **Rights:** the same Higgsfield terms as the cinematic (see `src/data/assets.json`). They are not covered by the code licence.

## What was taken from them

- Composition: the intro, the 12-node timeline rail, the vertical period kanji, the "Developments" column and the exhibit card.
- The large kanji beside the artifact name, the annotation table with an active bar, and the marker callout with a leader line.
- The 4-cell icon toolbar on mobile.

## What was rejected, and why

The mocks contain fabricated content. None of it was used. Rejected items include:

- **Sources that do not support the page.** Examples: Amino (2000); *Nihontō Zufu* (1971); Sansom's 1334–1615 volume cited for the Kamakura period; Kanan (2000); Satō (2012). None was verified, and judging by its title (1334–1615) the Sansom volume begins after the Kamakura period ends in 1333.
- **Measurements not in the reference record.** Examples: 96.8 cm length, 2.7 cm curvature, and the 94.1 cm, 3.2 cm and 0.7 cm values. The Met's record gives 83 cm, 64.3 cm and 1.6 cm.
- **A wrong period label.** "Heian – Muromachi (c. 794 – 1573)" is not the dating of this exhibit.
- **An unsupported claim.** An "elongated kissaki" contradicts the small point described for early-Kamakura tachi.
- **Interface choices that conflict with accessibility.** The compact rail of unlabelled dots got labels in the code. Phone annotation chips stayed disclosure rows. Placeholder navigation (Collections, Learn, About, JP/EN) has no content behind it, so it was left out (YAGNI).
