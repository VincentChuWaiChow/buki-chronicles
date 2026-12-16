# Buki Chronicles (武器)

**Weapons of Japan. Centuries of Evolution.**

Buki Chronicles is an open-source digital museum of the historical evolution of Japanese weaponry. It is for education only and does not instruct in weapon use.

**Status: Phase 1.** Five exhibits in three open periods: a Kamakura tachi; a Muromachi katana; and an Edo yari, naginata and matchlock gun. Each is based on a museum record at The Met, and each is shown as an interactive schematic 3D reconstruction with annotations, cited history, and a real-time turntable and 360° turn rendered from the model. Four exhibits also show an Open Access photograph of a comparable object from The Met, labelled as a different object from the one the model is measured from. AI-generated media is labelled as such: a cinematic for the tachi, a photorealistic illustration for every exhibit, and, for four exhibits, a photoreal 360° turn made by restyling a render of the model itself, so its shape and motion stay measured (1080p for three, a 480p draft for the matchlock). The other 9 periods are in research.

## Run it

```bash
npm ci
```

```bash
npm run dev
```

| Command | What it does |
|---|---|
| `npm run build` | Type-check and build the static site into `dist/` |
| `npm test` | Data integrity tests (citations, provenance, schema) |
| `npm run test:e2e` | Build first. Runs Playwright + axe against `vite preview` and writes `evidence/`. Needs Chromium; not run in CI. |
| `npm run build:models` | Regenerate the schematic GLBs from `src/data/artifacts.json` (pass exhibit ids to build only those) |
| `node scripts/render-stills.mjs` | Build first. Re-render the side-view stills from the GLBs and record their sizes |
| `python3 scripts/subset-font.py` | Rebuild the subset serif font after adding new characters to the content (needs `pip install fonttools brotli`). `npm test` says when. |

**Publishing:** `.github/workflows/pages.yml` deploys `dist/` to GitHub Pages on every push to `main`. Turn it on once in Settings → Pages → Source: GitHub Actions.

## How the content works

- **Content files:** all text, dates, citations and media provenance live in `src/data/*.json`.
- **Sources:** every claim cites a source in `sources.json`. Disputed dates show both positions.
- **Measured vs assumed:** measured values (from The Met's collection record) and assumed values are stored and shown separately.
- **Provenance:** `src/data/assets.json` is the provenance register. Every served media file must have an entry, and the tests enforce this.

## Licensing

**Not yet decided.** The project owner has not chosen a licence. Until they do, `package.json` says `UNLICENSED` and no reuse rights are granted.

When chosen, code and media will be licensed separately:

- **Code** (`src/`, `scripts/`, `tests/`): licence to be decided.
- **Project-original media** (the schematic GLBs, their renders and the favicon): licence to be decided.
- **AI-generated media** (the cinematic, its poster, the five exhibit illustrations `public/media/*-ai-photo*.webp`, the four photoreal turns `public/media/*-cgi-turn*` and the design mocks; an archived AI turntable in `evidence/ai-review/archive/`): generated with Higgsfield. See the rights note in `src/data/assets.json`. Whether these outputs are protected by copyright, and therefore whether they can be licensed to others, is unverified.
- **Third-party:** the Shippori Mincho font is SIL OFL-1.1 (subset, licence in `src/fonts/OFL.txt`) and three.js is MIT. Measurements cited from The Met are facts with attribution.
- **Museum photographs** (`public/media/*-met-photo*.webp`): four images from The Met's Open Access programme, which releases them under CC0 (public domain). The project cropped them and credits The Met; each object, image file and change is recorded in `src/data/assets.json`, and `evidence/met-photos.json` records the API's public-domain status.

## Security

- The site is static, with no backend.
- No API keys, tokens or MCP credentials belong in this repository. Paid generation runs offline by maintainers and is never called from the frontend.
- `.env*` files are git-ignored.

## Project documents

- `.kiro/specs/buki-chronicles/`: requirements, design decisions, tasks, audit log
- `docs/STYLE_GUIDE.md`: palette with contrast ratios, type, labelling rules, AI prompt template
- `docs/design/README.md`: AI design mocks, what was used and what was rejected
- `evidence/`: latest e2e report and screenshots
