# raw covers -> one sheet per series, one sheet of spine pictures, and art.json (positions and colours)
#   python3 sheets.py RAW_FOLDER OUT_FOLDER art.json     (needs Pillow)
# RAW_FOLDER holds one picture per book, named by its id in logic.js without an extension (ber13, n4).
# The covers belong to their publishers, the packed sheets are in pictures/ (decision 75).
import sys,os,json,re,colorsys,io
from PIL import Image,ImageOps,ImageEnhance
raw,out,art=sys.argv[1:4];os.makedirs(out,exist_ok=True)
W,H=240,360;SW,SH=84,94
def load(p): return ImageOps.exif_transpose(Image.open(p)).convert('RGB')
def lum(c):
    f=lambda v:(v/12.92 if v<=.03928 else ((v+.055)/1.055)**2.4);r,g,b=[f(x) for x in c];return .2126*r+.7152*g+.0722*b
BONE=lum([x/255 for x in (0xe4,0xda,0xc6)])
def colour(im):
    q=im.resize((60,90)).quantize(10,kmeans=2);pal=q.getpalette();best=None
    for n,i in q.getcolors():
        c=[x/255 for x in pal[i*3:i*3+3]];h,l,s=colorsys.rgb_to_hls(*c)
        if l>.93 or l<.04: s=0
        k=n/5400*(.12+s*min(1,4*l*(1-l)))
        if not best or k>best[0]: best=(k,h,l,s)
    _,h,l,s=best;s=min(s,.28 if .8<h<.97 else .5);l=max(.12,min(.27,l*.62))
    while (BONE+.05)/(lum(colorsys.hls_to_rgb(h,l,s))+.05)<6.2:l-=.01
    return '#%02x%02x%02x'%tuple(round(x*255) for x in colorsys.hls_to_rgb(h,l,s))
ids=sorted([f for f in os.listdir(raw)],key=lambda k:(re.sub(r'\d','',k),int(re.sub(r'\D','',k) or 0)))
grp={}
for k in ids:
    g=re.sub(r'\d','',k);g='cd' if g in('hol','rain','dis','blue') else 'nov' if g=='n' else g;grp.setdefault(g,[]).append(k)
A={'sp':None,'cov':{},'ids':{}};sc=16;sr=-(-len(ids)//sc);A['sp']=[sc,sr];sp=Image.new('RGB',(sc*SW,sr*SH));z=0
for g,l in grp.items():
    c=min(5,len(l));r=-(-len(l)//c);cw,ch=(H,H) if g=='cd' else (W,H);sh=Image.new('RGB',(c*cw,r*ch))
    for n,k in enumerate(l):
        im=load(os.path.join(raw,k));im=ImageOps.fit(im,(cw,ch),Image.LANCZOS,centering=(.5,.5));sh.paste(im,(n%c*cw,n//c*ch))
        w=cw*(1 if g=='nov' else .62 if g!='cd' else .9);h=w*SH/SW;x=(cw-w)/2;y=(ch-h)*{'fma':.78,'vin':.3,'dn':.6}.get(g,.46)
        sp.paste(im.crop((int(x),int(y),int(x+w),int(y+h))).resize((SW,SH),Image.LANCZOS),(z%sc*SW,z//sc*SH))
        A['ids'][k]=[g,n,colour(im),z];z+=1
    A['cov'][g]=[c,r];sh=ImageEnhance.Brightness(sh).enhance(.88);sh.save(f'{out}/{g}.webp',quality=74,method=6)
sp=ImageEnhance.Brightness(ImageEnhance.Color(sp).enhance(.8)).enhance(.82);sp.save(f'{out}/sp.webp',quality=78,method=6);json.dump(A,open(art,'w'),separators=(',',':'))
print(len(ids),'covers',{g:(len(l),os.path.getsize(f'{out}/{g}.webp')//1024) for g,l in grp.items()},'spines',os.path.getsize(f'{out}/sp.webp')//1024,'kB')
