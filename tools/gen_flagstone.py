"""Generates public/textures/flagstone_*.jpg: the irregular bluestone flagging of Duke's quad walks. Run from the repo root."""
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G
R=np.random.default_rng(23);N=1024 # one tile covers 4.6 m
def noise(s,seed):
    g=G(np.random.default_rng(seed).normal(size=(N,N)),s,mode='wrap');return g/g.std()
# mostly blue-grey, some green-grey, with the odd lilac, buff or rusty flag
pal=[((112,126,140),.34),((132,144,152),.24),((96,108,122),.14),((128,134,124),.12),((140,126,132),.08),((164,146,122),.06),((150,116,88),.02)]
cols=np.array([p[0] for p in pal],float);pw=np.array([p[1] for p in pal]);pw/=pw.sum()
rects=[]
def cut(x,y,w,h):
    big=max(w,h);area=w*h
    if (big<330 and area<52000 and R.random()<.75) or area<17000 or big<150: rects.append((x,y,w,h));return
    f=R.uniform(.34,.66)
    if w>h*R.uniform(.75,1.25): k=int(w*f);cut(x,y,k,h);cut(x+k,y,w-k,h)
    else: k=int(h*f);cut(x,y,w,k);cut(x,y+k,w,h-k)
cut(0,0,N,N)
n1,n2,n3=noise(1.6,1),noise(14,2),noise(50,3)
C=np.empty((N,N,3));C[:]=(118,114,106);C+=n1[...,None]*6;H=np.zeros((N,N))
yy,xx=np.mgrid[0:N,0:N].astype(float)
for x,y,w,h in rects:
    s=np.s_[y:y+h,x:x+w];X,Y=xx[s]-x,yy[s]-y;g=2.6
    sk=R.uniform(-.012,.012,4)
    e=np.minimum.reduce([X-g-np.abs(sk[0])*Y,w-1-g-X-np.abs(sk[1])*Y,Y-g-np.abs(sk[2])*X,h-1-g-Y-np.abs(sk[3])*X])+n1[s]*.7
    m=np.clip(e/2,0,1);c=cols[R.choice(len(cols),p=pw)]*R.uniform(.9,1.12);c2=cols[R.choice(len(cols),p=pw)]
    k=np.clip(.12+n2[s]*.16,0,.45)[...,None]
    t=(c*(1-k)+c2*k)*(1+n1[s][...,None]*.025+n3[s][...,None]*.03)
    C[s]=C[s]*(1-m[...,None])+t*m[...,None]
    H[s]=m*(R.uniform(.72,.9)+n2[s]*.035+n1[s]*.012)
Hs=G(H,.9,mode='wrap');gx=(np.roll(Hs,-1,1)-np.roll(Hs,1,1))*2;gy=(np.roll(Hs,-1,0)-np.roll(Hs,1,0))*2
L=np.sqrt(gx**2+gy**2+1);nm=np.stack([-gx/L,gy/L,1/L],-1)*.5+.5
sv=lambda a,f:Image.fromarray(np.clip(a,0,255).astype(np.uint8)).save('public/textures/flagstone_'+f,quality=86)
g=C.mean(-1,keepdims=True);C=g+(C-g)*.75
sv(C,'c.jpg');sv(nm*255,'n.jpg');sv(np.stack([np.clip(.6+.45*G(H,3,mode='wrap'),0,1),np.clip(.8-n2*.04,0,1),np.clip(H,0,1)],-1)*255,'orm.jpg');print(len(rects),C.reshape(-1,3).mean(0))
