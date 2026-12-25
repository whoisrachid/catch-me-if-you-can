import numpy as np, os
from PIL import Image, ImageDraw, ImageFilter, ImageOps
M='/tmp/mk/'; OUT='/home/claude/woyo/src/client/assets/menu/'; os.makedirs(OUT,exist_ok=True)
def cut(n):
    a=np.asarray(Image.open(M+n+'_k.png').convert('RGB')).astype(float); b=np.asarray(Image.open(M+n+'_w.png').convert('RGB')).astype(float); d=(b[3,3]-a[3,3]).mean(); al=np.clip(1-(b-a).mean(2)/d,0,1); rgb=np.clip(a/np.maximum(al[...,None],1e-3),0,255)
    im=Image.fromarray(np.dstack([rgb,al*255]).astype('uint8'),'RGBA'); return im.crop(im.getchannel('A').point(lambda v:255 if v>10 else 0).getbbox())
C={}
for i in list(range(12))+[13]:
    im=cut(f'p{i}'); C[i]=im; w,h=im.size; s=int(h*.56); A=np.asarray(im.getchannel('A'))[:int(h*.3)].sum(0); cx=int((A*np.arange(w)).sum()/A.sum()); c=Image.new('RGBA',(s,s)); c.paste(im,(s//2-cx,int(s*.05))); c.resize((176,176),Image.LANCZOS).save(f'{OUT}p{i}.webp',quality=80)
# plateau : un décor arrondi à bord blanc, les personnages en débordent
W,H=960,640; S=2; G=cut('gars2'); load=lambda n:Image.open(M+n+'.png').convert('RGBA')
def panel(name,bg,box,tint,chars,plate=None):
    im=Image.new('RGBA',(W*S,H*S)); R=(56,96,904,582); sc=lambda r:[v*S for v in r]
    sh=Image.new('L',im.size); ImageDraw.Draw(sh).rounded_rectangle(sc((56,112,904,600)),52*S,fill=120); im.paste((4,24,18),(0,0),sh); d=ImageDraw.Draw(im); d.rounded_rectangle(sc(R),52*S,fill='#fff')
    m=Image.new('L',im.size); ImageDraw.Draw(m).rounded_rectangle(sc((67,107,893,571)),42*S,fill=255); src=Image.open(M+bg+'.png').convert('RGB'); src=src.crop([int(v*src.width/1688) for v in box]); f=Image.new('RGB',im.size); f.paste(ImageOps.fit(src,(826*S,464*S),Image.LANCZOS),(67*S,107*S))
    g=np.clip((np.linspace(0,1,H*S)-.62)*3.4,0,.88)[:,None,None]; f=Image.fromarray((np.asarray(f)*(1-g)+np.array(tint)*g).astype('uint8')); im.paste(f,(0,0),m)
    for c,h,x,y,flip in chars:
        t=ImageOps.mirror(c) if flip else c; t=t.resize((int(t.width*h*S/t.height),h*S),Image.LANCZOS); s2=Image.new('RGBA',t.size,(4,24,18,0)); s2.putalpha(t.getchannel('A').point(lambda v:int(v*.38))); L=Image.new('RGBA',im.size); L.paste(s2,(int(x*S)+6*S,int(y*S)+10*S)); im.alpha_composite(L); L=Image.new('RGBA',im.size); L.paste(t,(int(x*S),int(y*S)),t); im.alpha_composite(L)
    if plate: p=load('plat'); w=plate[2]; p=p.resize((w*S,int(p.height*w*S/p.width)),Image.LANCZOS); im.alpha_composite(p,(plate[0]*S,plate[1]*S))
    im.resize((W,H),Image.LANCZOS).save(OUT+name+'.webp',quality=82)
panel('boro','boro',(0,60,1300,780),(140,54,6),[(C[6],430,112,110,0),(C[10],440,690,96,0),(G,520,384,34,0)])
panel('garba','garba',(420,40,1500,640),(12,96,66),[(load('mecano'),440,120,108,1),(load('tantie'),430,690,104,0),(load('porte'),520,380,30,0)],(366,262,286))
panel('cache','musee',(230,0,1460,680),(9,74,112),[(load('touriste'),450,120,92,0),(C[13],460,650,84,0),(C[2],500,394,52,0)])
def solo(n): im=load(n); return im.crop(im.getchannel('A').point(lambda v:255 if v>10 else 0).getbbox())
panel('manawa','chantier',(60,0,1628,780),(122,62,14),[(solo('mw4'),470,120,86,0),(solo('mw3'),440,690,112,0),(solo('mw1'),560,366,8,0)])
for n,b in (('boro','boro'),('garba','garba'),('cache','musee'),('manawa','chantier')): Image.open(M+b+'.png').convert('RGB').resize((96,44),Image.LANCZOS).filter(ImageFilter.GaussianBlur(1.6)).save(f'{OUT}fond-{n}.webp',quality=70)
t=cut('gars2'); t=load('perso'); t.thumbnail((400,760))
o=Image.new('RGB',(1500,760),'#0c4a38'); 
for i,n in enumerate(['boro','garba','manawa']): t=Image.open(OUT+n+'.webp').resize((495,330)); o.paste(t,(i*500,10),t)
for i,n in enumerate(list(range(12))+[13]): t=Image.open(f'{OUT}p{n}.webp'); o.paste(t.resize((114,114)),(i*115,400),t.resize((114,114)))
o.save('/tmp/mk/art.png')
