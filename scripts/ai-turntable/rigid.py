"""Usage: python3 -I rigid.py <sweepdir> <framesdir>...
For each 6-fps frame: silhouette mask (dilated 3 px, top 66% of frame to exclude a plinth),
best IoU against renders of our model every 3 deg, and the matching yaw.
Masks are centroid-aligned, so small drifts in position do not count against a frame."""
import sys, pathlib
import numpy as np
from PIL import Image, ImageFilter
H, W = 240, 427  # common analysis size (16:9)
def mask(path):
    im = Image.open(path).convert('L').resize((W, H), Image.BILINEAR)
    m = (np.asarray(im) > 30)
    m[int(H*0.66):] = False
    m = np.asarray(Image.fromarray((m*255).astype('uint8')).filter(ImageFilter.MaxFilter(7))) > 0
    if m.sum() == 0: return m
    ys, xs = np.nonzero(m); cy, cx = int(ys.mean()), int(xs.mean())
    return np.roll(np.roll(m, H//2 - cy, 0), W//2 - cx, 1)
sweep = sorted(pathlib.Path(sys.argv[1]).glob('y*.png'))
refs = [(int(p.stem[1:]), mask(p)) for p in sweep]
for d in sys.argv[2:]:
    frames = sorted(pathlib.Path(d).glob('f*.png'))
    ious, yaws = [], []
    for f in frames:
        m = mask(f)
        best = max(((np.logical_and(m, r).sum() / max(1, np.logical_or(m, r).sum()), y) for y, r in refs))
        ious.append(best[0]); yaws.append(best[1])
    ious = np.array(ious)
    print(f"{pathlib.Path(d).name}: IoU mean {ious.mean():.2f}  min {ious.min():.2f} (frame {ious.argmin()} = {ious.argmin()/6:.1f}s)  frames<0.5: {(ious<0.5).sum()}/{len(ious)}")
    print("   yaw:", ' '.join(str(y) for y in yaws))
    print("   iou:", ' '.join(f"{v:.2f}" for v in ious))
