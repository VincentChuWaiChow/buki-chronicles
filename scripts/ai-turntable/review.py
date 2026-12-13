"""Usage: python3 -I review.py <video.mp4> <outdir>
Writes a 4x4 contact sheet (every 0.5 s) and prints a per-frame rotation trace:
  w  = horizontal extent of the bright object / frame width (wide side-on, narrow end-on)
  t  = tang side: L / R / - (brown pixels left or right of the steel centroid)"""
import sys, subprocess, pathlib
import numpy as np
from PIL import Image
vid, out = sys.argv[1], pathlib.Path(sys.argv[2]); out.mkdir(parents=True, exist_ok=True)
subprocess.run(['ffmpeg','-loglevel','error','-y','-i',vid,'-vf','fps=6',str(out/'f%03d.png')],check=True)
subprocess.run(['ffmpeg','-loglevel','error','-y','-i',vid,'-vf',
  "fps=2,scale=480:-1,drawtext=text='%{pts\\:hms}':x=6:y=6:fontcolor=white:fontsize=16,tile=4x4",
  '-frames:v','1',str(out/'sheet.jpg')],check=True)
rows=[]
for p in sorted(out.glob('f*.png')):
    a=np.asarray(Image.open(p).convert('RGB')).astype(int); r,g,b=a[...,0],a[...,1],a[...,2]
    lum=(r*3+g*6+b)/10
    obj=lum>45
    tang=(r>g+12)&(r>b+22)&(lum>22)
    steel=obj&~tang
    W=a.shape[1]
    if obj.sum()<30: rows.append((p.name,0,'-')); continue
    xs=np.where(obj.any(0))[0]; w=(xs[-1]-xs[0])/W
    side='-'
    if tang.sum()>40 and steel.sum()>40:
        side='L' if np.where(tang)[1].mean()<np.where(steel)[1].mean() else 'R'
    rows.append((p.name,round(w,2),side))
print(' '.join(f"{w:.2f}{s}" for _,w,s in rows))
