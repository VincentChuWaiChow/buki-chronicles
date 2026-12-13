"""Usage: python3 -I edit-score.py <source-frames-dir> <edit-frames-dir>
Scores an AI surface edit of one of our own 360° turns against that source turn, frame by frame.
Both dirs hold f*.png frames scaled to the same size (e.g. ffmpeg -vf scale=427:240).
Source masks: any pixel brighter than our renderer's flat near-black background, so faces lit almost
black still count. Edit masks: background-subtracted (grey top-hat), because the AI adds a lit gradient
background that a fixed threshold (as in rigid.py) would count as object. Each edit frame is matched to the best source
frame within +-16 frames, because the model may run slightly faster or slower than the source.
Acceptance (D21): no frame below IoU 0.5, the offset changes steadily, and the last frame matches the
end of the source turn so the loop closes; then an eye check."""
import sys, pathlib, numpy as np
from PIL import Image, ImageFilter
def dilate(m):
    return np.asarray(Image.fromarray((m*255).astype('uint8')).filter(ImageFilter.MaxFilter(5))) > 0
def src_mask(p):
    return dilate(np.asarray(Image.open(p).convert('RGB'), int).max(2) > 16)
def mask(p):
    im = Image.open(p).convert('L')
    bg = im.filter(ImageFilter.MinFilter(15)).filter(ImageFilter.MaxFilter(15))
    return dilate((np.asarray(im, int) - np.asarray(bg, int)) > 18)
iou = lambda a, b: np.logical_and(a, b).sum() / max(1, np.logical_or(a, b).sum())
src = [src_mask(p) for p in sorted(pathlib.Path(sys.argv[1]).glob('f*.png'))]
edt = [mask(p) for p in sorted(pathlib.Path(sys.argv[2]).glob('f*.png'))]
same, best, off = [], [], []
for i, m in enumerate(edt):
    same.append(iou(m, src[i]))
    cands = [(iou(m, src[j % len(src)]), j - i) for j in range(i - 16, i + 17)]
    b = max(cands); best.append(b[0]); off.append(b[1])
same, best = np.array(same), np.array(best)
print(f"frames edit {len(edt)} src {len(src)}")
print(f"same-time IoU mean {same.mean():.2f} min {same.min():.2f} (<0.5: {(same<0.5).sum()})")
print(f"best-within-±16 IoU mean {best.mean():.2f} min {best.min():.2f} at edit frame {best.argmin()} (<0.5: {(best<0.5).sum()})")
print("offset every 8th frame:", off[::8])
print(f"seam: edit last vs edit first IoU {iou(edt[-1], edt[0]):.2f}; src last vs src first {iou(src[-1], src[0]):.2f}")
print("edit last frame best src frame:", max((iou(edt[-1], s), j) for j, s in enumerate(src)))
