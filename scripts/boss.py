import numpy as np
from PIL import Image
import importlib.util,sys
sys.argv=['x']
src=open('/app/scripts/process_sprites.py').read().replace('\nmain()\n','\n')
ns={};exec(src,ns)
out=[]
for n in ['boss_idle','boss_throw']:
    im=Image.open(f'/app/scripts/{n}.jpg').convert('RGBA')
    a=np.array(im)
    ys,xs=np.where(a[:,:,:3].min(axis=2)<200)
    H=ys.max()-ys.min()
    scale=96/H
    mid=ns['downscale'](a,scale*4)
    b=ns['remove_bg'](Image.fromarray(mid,'RGBA'))
    s=ns['downscale'](b,0.25)
    s[:,:,3]=np.where(s[:,:,3]>127,255,0)
    out.append(s)
h=max(o.shape[0] for o in out);w=max(o.shape[1] for o in out)
sheet=np.zeros((h,w*2+1,4),np.uint8)
for i,o in enumerate(out):
    sheet[h-o.shape[0]:,i*(w+1)+(w-o.shape[1])//2:i*(w+1)+(w-o.shape[1])//2+o.shape[1]]=o
Image.fromarray(sheet).quantize(255,method=Image.Quantize.FASTOCTREE).save('/app/frontend/public/assets/boss.png',optimize=True)
print(w,h)
Image.fromarray(sheet).resize(((w*2+1)*4,h*4),Image.NEAREST).save('/tmp/bossprev.png')
