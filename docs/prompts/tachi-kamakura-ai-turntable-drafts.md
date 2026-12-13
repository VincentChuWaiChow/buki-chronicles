# AI turntable: four drafts compared (2026-12-12)

All four are Seedance 2.5, `omni_reference`, 480p draft, 8 s, silent, 16:9, 24 credits each. The inputs are renders of our own GLB (`scripts/ai-turntable/render.html`), see `evidence/ai-review/reference-renders.jpg`.

| Draft | Job | Conditioning | Asked for |
|---|---|---|---|
| A | `475c9b39-98e8-42c9-bef6-cd2647de540d` | start frame 0°, end frame 180° | blade turns 180° on a turntable |
| B | `7e9ab918-4c91-4bf3-9504-058b6806370d` | start frame 0°, references 45/90/135/180/270° | full 360° turn |
| C | `77b5526e-3058-4f9f-90ca-75d837abf178` | references only, 0/45/90/180/270°; "render as real steel, not a 3D model" | full 360° turn on a turntable |
| D | `a3366cb6-8b0e-4418-b856-b38bfd37272f` | start frame 0°, end frame 180° | blade still, camera orbits 180° |

Prompts: A, B and D are variants of C (`tachi-kamakura-ai-turntable.txt`). Their exact text is in each job's record on Higgsfield.

## How they were scored

- **Rigidity** (`scripts/ai-turntable/rigid.py`): each frame at 6 fps is compared by silhouette with renders of the GLB every 3°. The score is the best IoU over those renders, and the matching angle is recorded. A rigid, real turn matches some angle well in every frame, and the matched angles move steadily. The script ignores the bottom third of the frame, which removes C's turntable.
- **Turn trace** (`scripts/ai-turntable/review.py`): visible width and which side the tang is on. On our own renders it reads 0.70/L at 0°, 0.01 end-on, and 0.63/R at 180°.
- **Realism**: judged by eye from full-size frames. This is subjective.

## Results

| Draft | Mean IoU | Worst | Frames < 0.5 | Rotation | Realism | Verdict |
|---|---|---|---|---|---|---|
| A | 0.63 | 0.31 | 18/48 | about 180°; matches no real angle mid-turn | flat, copies the schematic | rejected: shrinks and regrows instead of turning |
| B | 0.85 | 0.68 | 0/48 | rigid 180° (asked for 360°) | middle | runner-up |
| C | 0.84 | 0.61 | 0/48 | rigid, about 310° (asked for 360°) | best: graded steel, edge band, warm rim | **chosen** |
| D | 0.62 | 0.33 | 18/48 | like A | flat | rejected: same distortion as A |

C's defects: the blade floats above an empty turntable instead of resting on it, and the turn stops about 50° short. The turntable was cropped out (4:1). The clip plays once and is described as about 310°, not 360°.

The final (`067feb15-ce0c-4e10-97c4-99e282a0ba27`) is C finalised at 1080p for 128 credits. It was re-scored: mean IoU 0.85, minimum 0.60, and the same angle path.

**Reviewer error, recorded:**
- By eye I judged that B tilted mid-turn. The IoU check showed those frames match real angles near 300°.
- I thought A's mid-turn hooks might be correct foreshortening. They match no angle of the model.
- In both cases the measurement overruled my first visual judgement.
