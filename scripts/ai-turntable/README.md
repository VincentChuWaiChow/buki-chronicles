# AI turntable tools

These tools check an AI-generated rotation clip against our own model, so an "AI turntable" is not shipped on looks alone.

1. Serve the repository root: `python3 -m http.server 8765 --bind 127.0.0.1`
2. Render the model every N degrees: `node scripts/ai-turntable/sweep.mjs <outdir> [step=3]`. Add `?glb=/public/models/<file>.glb` to the page URL in `sweep.mjs` to render another model. Renders at a 45° step can serve as generation references.
3. Score a clip:
   - Run `python3 -I scripts/ai-turntable/review.py <clip.mp4> <framesdir>`. It writes a contact sheet and prints the width and tang-side trace.
   - Then run `python3 -I scripts/ai-turntable/rigid.py <outdir> <framesdir>`. It prints the IoU against the renders and the matched angle for each frame.

Acceptance used for the tachi:
- no frame below an IoU of 0.5;
- matched angles move steadily, allowing for the ±180° ambiguity of thin silhouettes;
- reviewed by eye for edge-down, no habaki, no people and no text.

Requires Playwright with Chromium, Python 3, numpy, Pillow and ffmpeg.
