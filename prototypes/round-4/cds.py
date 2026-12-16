# CD covers -> cda.webp, photos of the discs themselves -> cdd.webp, and their places and colours into art.json (run it after sheets.py)
#   python3 cds.py RAW_FOLDER OUT_FOLDER art.json     (needs Pillow)
# RAW_FOLDER holds ID.c (the cover) and, when there is one, ID.d (a photo of the disc). The names of the CDs are in choir.js.
# Pictures: Cover Art Archive. They belong to their labels (decision 75).
import sys,os,json,re,colorsys
from PIL import Image,ImageOps,ImageEnhance
raw,out,art=sys.argv[1:4];here=os.path.dirname(os.path.abspath(__file__))+'/'
src=open(here+'sheets.py').read();exec(src[src.index('def load('):src.index('ids=sorted(')])
ids=re.findall(r"^  (\w+): \['",open(here+'choir.js').read(),re.M);A=json.load(open(art));S,DS=300,260
CROP={'b05':(.2,0,1,1),'h06':(.1,.1,.9,.9),'h18':(.07,.07,.93,.91),'h23':(.25,0,1,.98)} # a paper strip, a frame or a back cover next to it
DISC={'h42':(.072,.03,.935,.94),'h25':(.03,.025,.972,.965)} # where the disc is when it does not fill the photo
def cover(k):
    im=load(f'{raw}/{k}.c');w,h=im.size;a,b,c,d=CROP.get(k,(0,0,1,1));im=im.crop((int(a*w),int(b*h),int(c*w),int(d*h)))
    return ImageOps.fit(im,(S,S),Image.LANCZOS,centering=(1 if k not in CROP else .5,.5)) # on a wide scan the spine is at the left
def disc(k):
    im=load(f'{raw}/{k}.d');w,h=im.size;a,b,c,d=DISC.get(k,(.012,.012,.988,.988));return im.crop((int(a*w),int(b*h),int(c*w),int(d*h))).resize((DS,DS),Image.LANCZOS)
ds=[k for k in ids if os.path.exists(f'{raw}/{k}.d') and k!='h10'] # that photo shows only the middle
def sheet(l,c,s,f,name):
    r=-(-len(l)//c);im=Image.new('RGB',(c*s,r*s))
    for n,k in enumerate(l): im.paste(f(k),(n%c*s,n//c*s))
    ImageEnhance.Brightness(im).enhance(.9).save(f'{out}/{name}.webp',quality=76,method=6);A['cov'][name]=[c,r]
sheet(ids,10,S,cover,'cda');sheet(ds,6,DS,disc,'cdd')
for n,k in enumerate(ids): A['ids'][k]=['cda',n,colour(cover(k)),None]
A['disc']={k:n for n,k in enumerate(ds)}
json.dump(A,open(art,'w'),separators=(',',':'));print(len(ids),'covers',len(ds),'discs',[os.path.getsize(f'{out}/{n}.webp')//1024 for n in('cda','cdd')],'kB')
