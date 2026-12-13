# Style guide

The mood is a quiet museum after hours. It draws on Ma (space), wabi-sabi and shibui. Restraint over spectacle: no neon, no gaming-style UI, no anime styling.

## Palette

The tokens live in `src/styles.css` (`:root`). The contrast ratios below were computed with the WCAG 2.x relative-luminance formula on 2026-12-12. Where text sits over the textured washi background or the radial gradient, contrast is slightly lower than on the flat colour; axe checks the rendered page.

| Token | Hex | Role |
|---|---|---|
| `--obsidian` | `#0c0b0a` | Page background |
| `--charcoal` | `#1c1b19` | Raised surfaces |
| `--charcoal-2` | `#2a2926` | Secondary surfaces |
| `--ivory` | `#ece4d3` | Body text, headings |
| `--ivory-dim` | `#b9b1a1` | Secondary text |
| `--gold` | `#b89f63` | Hairlines, focus ring, current item |
| `--vermilion` | `#b8402a` | Rules, dots, borders only |
| `--vermilion-deep` | `#a3361f` | Filled surfaces carrying ivory text (seal, active marker) |
| `--vermilion-text` | `#e2603f` | Links and accent text on dark surfaces |

| Pair | Ratio | Use |
|---|---|---|
| ivory on obsidian | 15.55 | Body text |
| ivory on charcoal | 13.61 | Body text on panels |
| ivory-dim on obsidian | 9.24 | Secondary text |
| ivory-dim on charcoal-2 | 6.83 | Secondary text on panels |
| gold on obsidian | 7.66 | Accent text, focus ring |
| vermilion-text on obsidian | 5.60 | Links |
| vermilion-text on charcoal | 4.90 | Links on panels: passes 4.5, with little margin |
| ivory on vermilion-deep | 5.35 | Text on a filled vermilion surface |
| ivory on vermilion | **4.36, fails 4.5** | Never put text on `--vermilion` |
| vermilion on obsidian | 3.56 | Non-text only (3:1 minimum) |

**The vermilion rule:** text never sits on `--vermilion`. Filled vermilion shapes that carry text use `--vermilion-deep`.

## Type

- **Serif (display, kanji, names):** Shippori Mincho 400, OFL-1.1, self-hosted as one subset (`src/fonts/`, rebuilt by `scripts/subset-font.py`). Fallbacks: Hiragino Mincho ProN, Yu Mincho, then serif.
- **Sans (body, UI):** system-ui stack, with Hiragino Sans and Noto Sans JP for Japanese.
- **Language markup:** Japanese text is marked `lang="ja"`, so it gets correct glyphs and screen-reader pronunciation.
- **Romaji:** italic serif, with macrons (Jōmon, shōgun).
- **Kanji and romaji:** kanji always appear with romaji and English. Never show kanji alone as the only label.

## Layout and motion

- **Space:** generous negative space and gold hairlines (`--line`) rather than boxes. One accent colour per view.
- **Motion:** the intro animation is an ink bleed; views fade in over 0.5 s. `prefers-reduced-motion: reduce` turns off all animation and transitions, and auto-rotate starts off. Turntables make one turn per 24 s, about the vertical axis, so a tachi always keeps its edge down. Each has a Rotate toggle (WCAG 2.2.2). Under reduced motion or Save-Data, nothing loads until Rotate is pressed.
- **Focus:** a 2 px gold ring, never removed.

## Labelling rules (non-negotiable)

Every visual shows one of these labels next to it, using the text from `src/data/assets.json`:

- **Surviving artifact:** a photograph of a real object, with its institution and accession number.
- **Replica:** a modern copy of a known object.
- **Schematic reconstruction:** our parametric model or a render of it.
- **AI-generated interpretation:** any Higgsfield output. Never call it footage, a photograph or a scan.
- **AI-generated illustration:** a Higgsfield still made to look like a catalogue photograph. Its caption must say what the image model invented and what it left out, and it never replaces the 3D model. It looks like a photograph, so the label must sit directly under it.

## Prompt template for Higgsfield media

Use this for any future AI media. Save each prompt under `docs/prompts/`, and record the job in `assets.json` before shipping it.

```
[HOOK: one restrained visual sentence, museum context, no action]
Camera: [slow eased move], 24fps, shallow depth of field, no cuts, no shake.
Render style: photorealistic museum-quality 3D CGI, restrained grading.
Lighting: single soft warm key (3200K) upper left, faint cool rim, subtle haze.
Subject: match the reference image's silhouette exactly. [Only features the
  evidence supports: edge orientation, curvature type, mounting present/absent.]
Materials: [physically based, aged, no plastic look].
Atmosphere: quiet, reverent, educational, culturally respectful.
Avoid: people, hands, wielding, combat, blood, fantasy ornament, glow, text,
  logos, watermarks, [period-wrong features, e.g. katana-style handle wrap],
  exaggerated proportions, geometry that changes shape.
```

Rules for using the template:

- **Reference:** always attach a reference image of our own schematic model.
- **Review:** check a contact sheet against the evidence before accepting.
- **Disclose departures:** list every departure from the evidence in the exhibit text.
- **Cost:** run a cheap draft first, and spend on a finalisation only with the owner's approval.
