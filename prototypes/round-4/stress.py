# Load test: writes Big500, Big1000 and Big2000 next to a generated Main.dc.html.
#   python3 stress.py FOLDER
import sys
d=sys.argv[1].rstrip('/')+'/'
t=open(d+'Main.dc.html').read()
def r(t,a,b):
    assert t.count(a)==1,(t.count(a),a);return t.replace(a,b)
for n in (500,1000,2000):
    x=r(t,"const ALL=Object.keys(IT)","const BIG="+str(n)+"-195,CL=[];for(let m=0;CL.length<BIG;m++)for(const s in S)for(let v=1;v<=S[s].N&&CL.length<BIG;v++){const id=s+'_'+m+'_'+v;IT[id]={...IT[s+v],id,st:'own'};ART.ids[id]=ART.ids[s+v];CL.push(id)}\nconst MORE=(st)=>{const P={...st.P},cs=[];let k=0;for(let m=0;k<CL.length;m++){const id='z'+m;cs.push({id,x:3300+m*880,n:'Load '+(m+1)});for(let j=1;j<5;j++){let x=2;while(k<CL.length&&x+IT[CL[k]].w<690){P[CL[k]]={s:id+'s'+j,x,p:'stand'};x+=IT[CL[k++]].w;if(k%9===0)x+=34}}}return {...st,P,cases:CASES.concat(cs)}};\nconst ALL=Object.keys(IT)")
    x=r(x,"...START(),kept:[],ask:null,cases:CASES","...MORE(START()),kept:[],ask:null")
    open(d+f'Big{n}.dc.html','w').write(x)
print('ok')
