"""Generates public/textures/dukestone_*.jpg: thin-coursed Hillsborough stone. Run from the repo root."""
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G
R=np.random.default_rng(7);N=1024;SC=2.6 # metres per tile
def noise(s,seed):
    r=np.random.default_rng(seed).normal(size=(N,N));g=G(r,s,mode='wrap');return g/g.std()
# weighted after street-level photographs: blue-black slate, rust, tan and grey courses side by side
pal=[((46,54,68),.25),((74,84,98),.17),((106,110,110),.12),((146,88,50),.15),((118,68,42),.09),((160,124,84),.1),((86,64,54),.06),((150,142,122),.06)]
cols=np.array([p[0] for p in pal],float);pw=np.array([p[1] for p in pal]);pw/=pw.sum()
C=np.zeros((N,N,3));H=np.zeros((N,N));rough=np.full((N,N),.95)
mort=np.array([150,142,128.]);C[:]=mort+noise(1.2,1)[...,None]*7
wob=noise(26,3)*2.0;yy,xx=np.mgrid[0:N,0:N].astype(float);Y=(yy+wob)%N
y=0;rowsz=[]
while y<N-14:
    h=int(np.clip(R.gamma(6,5.2),16,62))
    if N-y-h<16:h=N-y
    rowsz.append((y,h));y+=h
n1,n2=noise(2.2,5),noise(9,6);strat=G(R.normal(size=(N,N)),(1.2,24),mode='wrap');strat/=strat.std()
for (y,h) in rowsz:
    x=R.integers(0,200);end=x+N;first=x
    while x<end:
        w=int(np.clip(R.gamma(4,40)*(.7+h/70),50,330))
        if end-x-w<50:w=end-x
        g=R.uniform(.6,2);sk=R.uniform(-.06,.06);dx=(xx-x)%N
        ya=y+g+R.uniform(0,1.4);yb=y+h-g-R.uniform(0,1.4)
        e=np.minimum.reduce([dx-g+sk*(Y-y),w-g-dx+sk*(Y-y),Y-ya,yb-Y])+n1*.8
        m=np.clip(e/2.2,0,1)*(dx<w+4)
        if m.any():
            c=cols[R.choice(len(cols),p=pw)]*R.uniform(.82,1.2);c2=cols[R.choice(len(cols),p=pw)]
            mix=np.clip(.18+n2*.22,0,.6)[...,None]
            t=(c*(1-mix)+c2*mix)*(1+strat[...,None]*.09+n1[...,None]*.05)
            C=C*(1-m[...,None])+t*m[...,None]
            H=np.maximum(H,m*(R.uniform(.6,1)+strat*.10+n1*.05)+np.clip(e/9,0,1)*m*.2)
        x+=w
Hs=G(H,.8,mode='wrap');gx=(np.roll(Hs,-1,1)-np.roll(Hs,1,1))*2.6;gy=(np.roll(Hs,-1,0)-np.roll(Hs,1,0))*2.6
nz=np.ones_like(gx);L=np.sqrt(gx**2+gy**2+1);nm=np.stack([-gx/L,gy/L,nz/L],-1)*.5+.5
ao=np.clip(.55+.45*G(H,3,mode='wrap')/.8,0,1);ro=np.clip(.86-.1*(H>.5)+n1*.03,0,1)
D='public/textures/dukestone_'
sv=lambda a,f:Image.fromarray(np.clip(a,0,255).astype(np.uint8)).save(D+f,quality=88)
g=C.mean(-1,keepdims=True);C=(g+(C-g)*.68)*1.06 # weathered
sv(C,'c.jpg');sv(nm*255,'n.jpg');sv(np.stack([ao,ro,np.clip(H,0,1)],-1)*255,'orm.jpg');print(C.reshape(-1,3).mean(0))
