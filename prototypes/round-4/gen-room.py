# Writes Main.dc.html (laptop) and Phone.dc.html (iPhone).
#   python3 gen-room.py OUT_FOLDER [cover-urls.json]
# Drawings: room.py. Behaviour: logic.js. Cover positions and colours: art.json (made by sheets.py).
import os,re,json,sys
out=sys.argv[1];src=os.path.dirname(os.path.abspath(__file__))+'/'
exec(open(src+'room.py').read())
LOGIC=open(src+'logic.js').read()
ART=json.load(open(src+'art.json'));URLS=json.load(open(sys.argv[2])) if len(sys.argv)>2 else {k:'covers/'+k+'.webp' for k in list(ART['cov'])+['sp']}
CSS=''.join('.cv-'+k+"{background-image:url('"+u+"')}\n" for k,u in URLS.items())
cnd='<path d="M{0} {1}h14v{2}h-14z" fill="#cabd9f"/><path d="M{3} {1}h5v{2}h-5z" fill="#978b72"/><path d="M{4} {1}v-7" stroke="#09080a" stroke-width="2"/>'
fl='<path d="M{0} {1}q9 12 5 19q-5 6 -10 0q-4 -7 5 -19Z" fill="#d08a3c"/><path d="M{0} {2}q4 6 2 9q-2 3 -4 0q-2 -4 2 -9Z" fill="#f0dfb0"/>'
def c(x,y,h): return cnd.format(x-7,y,h,x+2,x)
def f2(x,y): return fl.format(x,y-27,y-18)
DEC['trio']=(96,124,'<path d="M30 124H66L58 114H38Z" fill="#4b444a"/><path d="M45 60H51V116H45Z" fill="#4b444a"/><path d="M14 66Q14 90 48 90T82 66" fill="none" stroke="#4b444a" stroke-width="5"/><path d="M4 62H24V68H4ZM72 62H92V68H72ZM38 54H58V60H38Z" fill="#5d555b"/><circle cx="48" cy="90" r="7" fill="#5d555b"/>'+c(14,36,26)+c(48,30,24)+c(82,40,22)+'<g opacity="{{i.flame}}">'+f2(14,36)+f2(48,30)+f2(82,40)+'</g>')
DEC['lantern']=(56,98,'<path d="M20 12a8 8 0 1 1 16 0" fill="none" stroke="#5d555b" stroke-width="3"/><path d="M28 10L50 28H6Z" fill="#3b3539"/><path d="M9 28H47V86H9Z" fill="#241d1b"/><g opacity="{{i.flame}}"><path d="M12 31H44V83H12Z" fill="#8a5a2a"/><path d="M28 44Q38 58 33 66Q28 72 23 66Q18 58 28 44Z" fill="#e0a04c"/><path d="M28 54Q33 61 30 66Q28 69 26 66Q23 61 28 54Z" fill="#f5e6bc"/></g><path d="M21 70H35V84H21Z" fill="#cabd9f"/><path d="M9 28V86M47 28V86M28 28V44M9 56H20M36 56H47" stroke="#3b3539" stroke-width="3"/><path d="M4 85H52V92H4ZM9 92H47V98H9Z" fill="#3b3539"/>')
DEC['bottle']=(40,72,'<path d="M15 4H25V24Q37 32 37 48Q37 72 20 72T3 48Q3 32 15 24Z" fill="#4e6058"/><path d="M6 44Q20 38 34 44Q37 70 20 70T6 44Z" fill="#2f6b4c"/><path d="M14 0H26V8H14Z" fill="#6d4e37"/><path d="M9 44Q8 56 14 64" fill="none" stroke="#9db5a6" stroke-width="2"/><circle cx="23" cy="54" r="2.500" fill="#5c9a78"/><circle cx="17" cy="60" r="1.500" fill="#5c9a78"/><path d="M14 30H26V40H14Z" fill="#cabd9f"/><path d="M20 32l3 5h-6Z" fill="#09080a"/>')
rose=lambda x,y,k: f'<g transform="translate({x} {y}) scale({k})"><path d="M0 -13Q12 -13 12 -1Q11 11 0 12Q-11 11 -12 -1Q-12 -13 0 -13Z" fill="#5a1a1e"/><path d="M-6 -4Q0 -10 6 -4Q5 4 0 5Q-5 4 -6 -4Z" fill="#7d2a2c"/><path d="M-11 2Q-4 10 0 5Q5 10 11 2" fill="none" stroke="#38100f" stroke-width="2"/></g>'
DEC['roses']=(74,116,'<path d="M36 80Q34 50 20 28M38 80Q40 44 44 18M40 80Q48 54 60 40M36 80Q26 64 10 56" fill="none" stroke="#3c3a2a" stroke-width="2.500"/><path d="M28 48l-11 1l7 7ZM43 42l11 -2l-7 8ZM49 60l12 2l-9 5Z" fill="#4a4a34"/>'+rose(19,24,.95)+rose(45,15,1.05)+rose(61,38,.9)+rose(10,54,.75)+'<path d="M24 76H50L46 88Q58 98 50 116H24Q16 98 28 88Z" fill="#39333a"/><path d="M42 76H50L46 88Q58 98 50 116H40Q48 100 40 88Z" fill="#262127"/>')
DEC['orb']=(62,76,'<circle cx="31" cy="30" r="29" fill="#3c4757"/><path d="M6 36Q18 22 32 34T56 30Q54 52 31 59Q12 54 6 36Z" fill="#59687a"/><path d="M14 42Q26 32 36 42T54 42" fill="none" stroke="#93a3b0" stroke-width="2"/><path d="M12 20Q18 8 30 7" fill="none" stroke="#c9d2d6" stroke-width="3" stroke-linecap="round"/><path d="M12 54Q31 66 50 54L54 64Q31 74 8 64Z" fill="#5f4a34"/><path d="M14 64L8 76H18L22 67ZM48 64L54 76H44L40 67Z" fill="#4a3726"/>')
THING=f'''<div style="{{{{i.inner}}}}"><sc-if value="{{{{i.book}}}}" hint-placeholder-val="{{{{ true }}}}"><div style="{{{{i.spine}}}}">
<sc-if value="{{{{i.full}}}}" hint-placeholder-val="{{{{ true }}}}"><sc-if value="{{{{i.hasN}}}}" hint-placeholder-val="{{{{ true }}}}"><b style="{{{{i.vs}}}}">{{{{i.v}}}}</b></sc-if><span style="{{{{i.title}}}}">{{{{i.t}}}}</span><sc-if value="{{{{i.hasE}}}}" hint-placeholder-val="{{{{ true }}}}"><svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" style="flex: none"><path fill-rule="evenodd" d="{{{{i.e}}}}" fill="{{{{i.ink}}}}"></path></svg></sc-if></sc-if>
<sc-if value="{{{{i.art}}}}" hint-placeholder-val="{{{{ false }}}}"><span aria-hidden="true" class="cv-sp" style="{{{{i.artS}}}}"></span></sc-if>
<sc-if value="{{{{i.photo}}}}" hint-placeholder-val="{{{{ false }}}}"><img alt="" src="{{{{i.src}}}}" draggable="false" style="position: absolute; inset: 0; width: 100%; height: 100%"></sc-if>
<sc-if value="{{{{i.bare}}}}" hint-placeholder-val="{{{{ false }}}}"><span style="position: relative; padding: 2px 5px; {D}; font-size: 17px; line-height: 1; background: #0b0a0ccc">{{{{i.t}}}}</span><svg aria-hidden="true" width="40" height="40" viewBox="0 0 24 24" style="position: relative; flex: none"><path fill-rule="evenodd" d="{{{{i.e}}}}" fill="#d8cdb8"></path></svg><b style="position: relative; {D}; font-size: 28px; line-height: .9; padding: 0 6px; background: #0b0a0ccc">{{{{i.v}}}}</b></sc-if><sc-if value="{{{{i.out}}}}" hint-placeholder-val="{{{{ false }}}}"><span aria-hidden="true" class="{{{{i.cvC}}}}" style="{{{{i.cvS}}}}"></span></sc-if>
</div></sc-if>
<sc-if value="{{{{i.other}}}}" hint-placeholder-val="{{{{ false }}}}"><sc-if value="{{{{i.gojo}}}}" hint-placeholder-val="{{{{ false }}}}">{f}</sc-if><sc-if value="{{{{i.poch}}}}" hint-placeholder-val="{{{{ false }}}}">{q}</sc-if>
'''+'\n'.join(decsvg(k) for k in DEC)+'</sc-if></div>'
ROOM=ROOMTEXT
win=ROOM[ROOM.index('<path d="M574 452V214'):ROOM.index('<path d="M24 812V150')]
cas=ROOM[ROOM.index('<path d="M24 812V150'):ROOM.index('<path d="M604 716')]
che=ROOM[ROOM.index('<path d="M604 716'):ROOM.index("</svg>''')")]
win=eval("f'''"+win+"'''",{**globals(),'ns':'NS'})
a=cas.index('<path d="M280 84L296 112');b=cas.index('<rect x="50" y="142"')
cas=cas[:a]+'<path d="M96 126q22 -18 46 -6M418 120q24 -12 46 6" fill="none" stroke="#191213" stroke-width="4"/><path d="M272 64L280 34L288 64L280 72Z" fill="#473335"/>'+cas[b:]
def stretch(svg):
    f=lambda x: x if x<=60 else x+260 if x>=500 else 60+(x-60)*700/440
    n=lambda v: f'{v:.1f}'.rstrip('0').rstrip('.')
    def path(m):
        out='';x=0
        for cmd,args in re.findall(r'([MLQHVZq])([^MLQHVZq]*)',m.group(1)):
            v=[float(t) for t in re.findall(r'-?[0-9.]+',args)]
            if cmd in 'MLQ': v=[f(t) if k%2==0 else t for k,t in enumerate(v)]
            elif cmd=='H': v=[f(t) for t in v]
            elif cmd=='q': v=[t*700/440 if k%2==0 else t for k,t in enumerate(v)]
            out+=cmd+' '.join(n(t) for t in v)
        return 'd="'+out+'"'
    return re.sub(r'd="([^"]*)"',path,svg)
cas=stretch(cas.replace('<rect x="50" y="142" width="460" height="656" fill="#0d0b0d"/>','<path d="M50 142H510V798H50Z" fill="#0d0b0d"/>'))
assert '<rect' not in cas
def scenedefs(ns):
    return defs(ns).replace('</defs>',close(f'<g id="{ns}case">{cas}</g><g id="{ns}bay">{win}{che}</g><pattern id="{ns}vault" width="562" height="460" patternUnits="userSpaceOnUse"><g fill="none" stroke="#100e11" stroke-width="16"><path d="M0 460Q20 120 281 20Q542 120 562 460"/></g><g fill="none" stroke="#3a343a" stroke-width="4"><path d="M0 460Q34 140 281 40Q528 140 562 460"/></g><circle cx="281" cy="26" r="20" fill="#3a343a"/></pattern>'.replace('NS',ns))+'</defs>',1)
def world(ns): return f'''<div data-cam="1" style="{{{{cam}}}}">
<div aria-hidden="true" style="{{{{paper}}}}"><svg aria-hidden="true" width="{{{{wallW}}}}" height="1690"><rect width="100%" height="1690" fill="url(#{ns}paper)"></rect><rect y="440" width="100%" height="460" fill="url(#{ns}vault)"></rect><rect y="420" width="100%" height="20" fill="#3a343a"></rect></svg></div>
<div aria-hidden="true" style="{{{{ground}}}}"></div><div aria-hidden="true" style="{{{{rug}}}}"></div>
<svg aria-hidden="true" width="968" height="848" viewBox="0 0 968 848" style="position: absolute; left: 260px; top: 0"><use href="#{ns}bay"></use></svg>
<sc-for list="{{{{cases}}}}" as="k" hint-placeholder-count="4"><div style="{{{{k.box}}}}"><svg aria-hidden="true" width="820" height="848" viewBox="0 0 820 848"><use href="#{ns}case"></use></svg><button type="button" aria-label="{{{{k.aria}}}}" onClick="{{{{k.click}}}}" style="{{{{k.plate}}}}">{{{{k.pn}}}}</button></div></sc-for>
<button type="button" aria-label="{{{{crate.aria}}}}" onClick="{{{{crate.click}}}}" style="{{{{crate.style}}}}"><sc-for list="{{{{crate.tops}}}}" as="t" hint-placeholder-count="6"><span style="{{{{t.style}}}}"></span></sc-for><svg aria-hidden="true" width="200" height="150" viewBox="0 0 200 150" style="position: absolute; left: 0; top: 0"><path d="M0 50H200V150H0Z" fill="#4d3a2c"></path><path d="M0 50H200V56H0ZM0 81H200V85H0ZM0 115H200V119H0Z" fill="#231812"></path><path d="M0 50H16V150H0ZM184 50H200V150H184Z" fill="#6a5140"></path><path d="M74 94Q74 88 80 88H120Q126 88 126 94V104Q126 110 120 110H80Q74 110 74 104Z" fill="#120c09"></path></svg></button>
<sc-for list="{{{{planks}}}}" as="b" hint-placeholder-count="2"><button type="button" aria-label="{{{{b.aria}}}}" onPointerDown="{{{{b.down}}}}" onClick="{{{{b.click}}}}" style="{{{{b.style}}}}"></button><span aria-hidden="true" style="{{{{b.b1}}}}"></span><span aria-hidden="true" style="{{{{b.b2}}}}"></span></sc-for>
<sc-for list="{{{{things}}}}" as="i" hint-placeholder-count="40"><sc-if value="{{{{i.show}}}}" hint-placeholder-val="{{{{ true }}}}"><button type="button" aria-label="{{{{i.aria}}}}" aria-pressed="{{{{i.on}}}}" onPointerDown="{{{{i.down}}}}" onClick="{{{{i.click}}}}" style="{{{{i.style}}}}">{THING}</button></sc-if></sc-for>
<sc-for list="{{{{glows}}}}" as="g" hint-placeholder-count="6"><div aria-hidden="true" style="{{{{g.style}}}}"></div></sc-for>
<sc-if value="{{{{marked}}}}" hint-placeholder-val="{{{{ false }}}}"><div data-mark="1" aria-hidden="true" style="position: absolute; left: 0; top: 0; z-index: 8; pointer-events: none"><sc-for list="{{{{marks}}}}" as="m" hint-placeholder-count="1"><div style="{{{{m.style}}}}"><div style="{{{{m.inner}}}}"></div></div></sc-for></div></sc-if>
</div>'''
HEAD=HEADTEXT.replace('</style>','*{scrollbar-width:thin;scrollbar-color:#5f555a #171316}\ninput[type=range]{width:100%;height:30px;margin:0;accent-color:#d8cdb8}\n</style>')
def sif(k,body,ph='false'): return f'<sc-if value="{{{{{k}}}}}" hint-placeholder-val="{{{{ {ph} }}}}">\n{body}\n</sc-if>'
SB="min-height: 46px; padding: 0 12px; border: 1px solid #5f555a; background: transparent; font-size: 17px; font-weight: 700"
RED="border: 0; background: #6e1a1f; color: #f3ebdb; font-weight: 800"
H2=f"margin: 0; {D}; font-size: 31px; line-height: 1.05";H3="margin: 4px 0 -8px; font-size: 17px; font-weight: 800"
G2="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px"
def b(go,t,st=SB): return f'<button type="button" onClick="{{{{{go}}}}}" style="{st}">{t}</button>'
def step(go,t): return f'<button type="button" onPointerDown="{{{{{go}D}}}}" onClick="{{{{{go}}}}}" style="{SB}; touch-action: manipulation">{t}</button>'
def sel(fn,first,st=''): return f'<select onChange="{{{{{fn}}}}}" style="min-height: 46px; width: 100%; padding: 0 8px; border: 1px solid #5f555a; background: #171316; font-size: 16px; font-weight: 500{st}"><option value="">{first}</option><sc-for list="{{{{places}}}}" as="o" hint-placeholder-count="20"><option value="{{{{o.id}}}}">{{{{o.n}}}}</option></sc-for></select>'
RW='display: flex; flex-direction: column; font-weight: 800';RS='display: flex; justify-content: space-between';TI='width: 100%; height: 44px; box-sizing: border-box; padding: 0 10px; border: 0; border-bottom: 2px solid #8d8378; background: #0b0a0c; font-size: 17px; font-weight: 500'
def rng(t,val,txt,lo,hi,step,go): return f'<label style="{RW}"><span style="{RS}">{t}<span style="font-weight: 500">{{{{{txt}}}}}</span></span><input type="range" min="{lo}" max="{hi}" step="{step}" value="{{{{{val}}}}}" onChange="{{{{{go}}}}}"></label>'
def colr(t,val,go): return f'<label style="{RW}; gap: 5px">{t}<input type="color" value="{{{{{val}}}}}" onChange="{{{{{go}}}}}" style="width: 100%; height: 44px; box-sizing: border-box; padding: 4px; border: 1px solid #5f555a; background: #0b0a0c"></label>'
looks=sif("c.spineOn",rng("Thickness","c.wv","c.wT",14,64,1,"c.wGo"),'true')+rng("Height","c.hv","c.hT",90,150,1,"c.hGo")+sif("c.tight",b("gapGo","Make a gap after it"))+sif("c.spineOff",'<p style="margin: 0; line-height: 1.3">It stands cover out now. The rest is for its spine.</p>')+f'<div style="{G2}">{colr("Book colour","c.cc","c.ccGo")}{colr("Text colour","c.tc","c.tcGo")}</div>'+sif("c.faint",'<p aria-live="polite" style="margin: 0; line-height: 1.3; font-weight: 700; color: #f0c987">That text is hard to read on that colour.</p>')+f'<div style="display: grid; grid-template-columns: minmax(0, 1fr) 84px; gap: 8px"><label style="{RW}; gap: 5px">Words on the spine<input value="{{{{c.words}}}}" onChange="{{{{c.wordsGo}}}}" maxlength="34" style="{TI}"></label><label style="{RW}; gap: 5px">Number<input value="{{{{c.numV}}}}" onChange="{{{{c.numGo}}}}" maxlength="5" style="{TI}"></label></div>'+sif("c.hasSr",'<label style="display: flex; align-items: center; gap: 12px; min-height: 44px; line-height: 1.2; font-weight: 800"><input type="checkbox" checked="{{c.rom}}" onChange="{{c.romGo}}" style="flex: none; width: 24px; height: 24px; margin: 0; accent-color: #d8cdb8"><span>Roman numerals on all of {{c.srN}}</span></label>')+b("c.spineGo","{{c.spineT}}")+sif("c.changed",b("c.plainGo","Back to how it came"))
close_btn=b("close","Close","align-self: flex-start; min-height: 44px; margin: -10px 0 -8px; padding: 0; border: 0; background: none; font-weight: 700; text-decoration: underline")
decor=f'''<h2 style="{H2}">Decorate</h2>
<h3 style="{H3}">Wall</h3><div style="{G2}"><sc-for list="{{{{walls}}}}" as="w" hint-placeholder-count="4"><button type="button" aria-pressed="{{{{w.on}}}}" onClick="{{{{w.go}}}}" style="{{{{w.style}}}}">{{{{w.n}}}}</button></sc-for></div>
<h3 style="{H3}">Bring something in</h3><div style="{G2}"><sc-for list="{{{{decos}}}}" as="d" hint-placeholder-count="10"><button type="button" onClick="{{{{d.go}}}}" style="{SB}">{{{{d.n}}}}</button></sc-for>{b("addShelf","Wall shelf")}{b("addCase","Bookcase")}</div>
<h3 style="{H3}">Still looking for</h3><div style="display: flex; flex-direction: column"><sc-for list="{{{{wants}}}}" as="w" hint-placeholder-count="7"><div style="display: flex; align-items: center; gap: 10px; min-height: 54px; border-top: 1px solid #3b3438"><span style="flex: 1; min-width: 0; line-height: 1.2"><b style="font-weight: 700">{{{{w.n}}}}</b><br>{{{{w.p}}}}</span>{b("w.go","Found it","min-height: 44px; padding: 0 12px; font-size: 16px; "+RED)}</div></sc-for></div>'''
kase=f'''<h2 style="{H2}">Bookcase</h2><label style="display: flex; flex-direction: column; gap: 5px; font-weight: 800">Name<input value="{{{{caseN}}}}" onChange="{{{{rename}}}}" maxlength="22" style="height: 48px; box-sizing: border-box; padding: 0 12px; border: 0; border-bottom: 2px solid #8d8378; background: #0b0a0c; font-size: 18px; font-weight: 500"></label><p style="margin: 0">{{{{caseNote}}}}</p>{b("caseGone","Take the bookcase away")}'''
shelf=f'''<h2 style="{H2}">Wall shelf</h2><p style="margin: 0; line-height: 1.4">Drag it by its edge. What stands on it comes along.</p><div style="{G2}">{b("shorter","Shorter")}{b("longer","Longer")}</div>{b("gone","Take it down")}'''
hand=f'''<h2 style="{H2}">{{{{handT}}}}</h2><p style="margin: 0; line-height: 1.4">Click more books to add them. Drag any one and they all come along.</p>{sel("trayPut","Put them on")}<div style="{G2}">{b("handBox","In the box")}{b("letGo","Let go")}</div><ul style="margin: 0; padding: 0; list-style: none; line-height: 1.5"><sc-for list="{{{{hands}}}}" as="h" hint-placeholder-count="3"><li>{{{{h.n}}}}</li></sc-for></ul>'''
item=f'''<div style="{{{{c.box}}}}">
{sif("c.plain",f'<div style="{{{{c.cover}}}}"><span style="{D}; font-size: 27px; line-height: 1">{{{{c.n}}}}</span><svg aria-hidden="true" viewBox="0 0 24 24" style="width: 78px; height: 78px; align-self: center"><path fill-rule="evenodd" d="{{{{c.e}}}}" fill="#d8cdb8"></path></svg><span style="font-size: 15px; line-height: 1.15; font-weight: 700">{{{{c.by}}}}</span></div>')}
{sif("c.hasCv",'<div aria-hidden="true" class="{{c.cvC}}" style="{{c.cvS}}"></div>')}
{sif("c.gojo",f'<div style="position: absolute; left: 22px; top: 12px; width: 124px; height: 206px">{f}</div>')}{sif("c.poch",f'<div style="position: absolute; left: 14px; top: 32px; width: 140px; height: 166px">{q}</div>')}
{''.join(decsvg(k,True) for k in DEC)}</div>
<div style="display: flex; flex-direction: column; gap: 2px; margin-top: 4px"><h2 style="margin: 0; {D}; font-size: 28px; line-height: 1.05">{{{{c.n}}}}</h2><p style="margin: 0; line-height: 1.3">{{{{c.by}}}}</p><p style="margin: 0; line-height: 1.3; font-weight: 800">{{{{c.where}}}}</p></div>
{sif("away",b("found","Found it","min-height: 52px; font-size: 19px; "+RED))}
{sif("here",sif("c.hasSeg",'<div style="display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 2px"><sc-for list="{{c.seg}}" as="p" hint-placeholder-count="3"><button type="button" aria-pressed="{{p.on}}" onClick="{{p.go}}" style="{{p.style}}">{{p.t}}</button></sc-for></div>')+sif("c.canTilt",'<label style="display: flex; flex-direction: column; font-weight: 800"><span style="display: flex; justify-content: space-between">Tilt<span style="font-weight: 500">{{c.aT}}</span></span><input type="range" min="-18" max="18" step="2" value="{{c.a}}" onChange="{{c.tilt}}"></label>')+b("c.flip","{{c.flipT}}")+sif("c.candle",b("snuff","{{c.lit}}"))+f'<div style="{G2}">{step("left","Move left")}{step("right","Move right")}</div>'+sif("c.hasSeg",b("gapGo","Make a gap after it"))+sif("c.canSize",rng("Size","c.kv","c.kT",60,170,5,"c.kGo")))}
{sif("c.canLook",b("c.lookGo","Change its look"))}
{sif("placed",sif("c.hasSeg","").replace("\n","")+'<label style="display: flex; flex-direction: column; gap: 5px; font-weight: 800">Move it to'+sel("to","Choose a place").replace("{{places}}","{{c.places}}")+'</label>')}
{sif("here",sif("c.hasSeg",f'<div style="{G2}">{b("several","Pick up more")}{b("toBoxOne","In the box")}</div>')+sif("c.deco",b("away2","Take it out of the room")))}'''
TH=lambda p: f'<sc-if value="{{{{{p}pc}}}}" hint-placeholder-val="{{{{ true }}}}"><div aria-hidden="true" style="{{{{{p}pcBox}}}}"><div class="{{{{{p}pcC}}}}" style="{{{{{p}pcS}}}}"></div></div></sc-if>'
CH=lambda l: f'<div role="list" style="display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 8px; padding: 6px 0 16px"><sc-for list="{{{{{l}}}}}" as="v" hint-placeholder-count="12"><span role="listitem" aria-label="{{{{v.aria}}}}" style="{{{{v.style}}}}">{{{{v.n}}}}</span></sc-for></div>'
LR='display: flex; align-items: center; gap: 14px; min-height: 68px; padding: 6px 0; border-top: 1px solid #2f292c'
LN=lambda l: f'<sc-for list="{{{{{l}}}}}" as="m" hint-placeholder-count="6"><div style="{LR}">{TH("m.")}<span style="flex: 1; min-width: 0; line-height: 1.2"><b style="font-weight: 700">{{{{m.n}}}}</b><br>{{{{m.by}}}}</span><span style="{{{{m.stS}}}}">{{{{m.st}}}}</span></div></sc-for>'
LIST=f'''<div data-page="1" style="{{{{phPage}}}}">
<header style="{{{{phHead}}}}"><label style="display: block"><span style="{D}; font-size: 26px; line-height: 1.2">Do I have this book?</span><span style="display: flex; gap: 8px; margin-top: 6px"><input type="search" aria-label="Do I have this book?" value="{{{{q}}}}" onChange="{{{{type}}}}" placeholder="Title, volume or author" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search" style="flex: 1; min-width: 0; height: 54px; box-sizing: border-box; padding: 0 14px; border: 0; border-bottom: 2px solid #d8cdb8; border-radius: 0; background: #1f1a1d; font-size: 20px; -webkit-appearance: none">{sif("asked",b("clear","Clear",SB+"; min-height: 54px"))}</span></label></header>
{sif("asked",'<section aria-live="polite" style="{{ans}}">'+TH("")+f'<div style="flex: 1; min-width: 0"><p style="margin: 0; font-size: 18px; line-height: 1.2; font-weight: 800">{{{{what}}}}</p><p style="margin: 2px 0 4px; {D}; font-size: 38px; line-height: 1">{{{{big}}}}</p><p style="margin: 0; font-size: 17px; line-height: 1.3">{{{{line}}}}</p></div></section><div style="padding: 12px 18px 40px">'+sif("vols",CH("chips"))+sif("many",LN("lines"))+'</div>')}
{sif("browse",'<div style="padding: 14px 18px 40px"><div style="display: flex; gap: 2px; margin-bottom: 12px"><sc-for list="{{tabs}}" as="t" hint-placeholder-count="2"><button type="button" aria-pressed="{{t.on}}" onClick="{{t.go}}" style="{{t.style}}">{{t.n}}</button></sc-for></div>'
+sif("isAll",f'<sc-for list="{{{{rows}}}}" as="r" hint-placeholder-count="10"><button type="button" aria-expanded="{{{{r.open}}}}" onClick="{{{{r.go}}}}" style="{LR}; width: 100%; border-width: 1px 0 0; border-style: solid; border-color: #2f292c; background: none; text-align: left; font-size: 17px">{TH("r.")}<span style="flex: 1; min-width: 0; line-height: 1.25"><b style="font-weight: 800; font-size: 19px">{{{{r.n}}}}</b><br>{{{{r.sub}}}}</span><span style="flex: none; font-weight: 800">{{{{r.count}}}}</span></button>'+sif("r.vols",CH("r.chips"))+sif("r.names",'<div style="padding: 0 0 14px 22px">'+LN("r.lines")+'</div>')+'</sc-for>','true')
+sif("isMiss",f'<sc-for list="{{{{wants}}}}" as="w" hint-placeholder-count="7"><div style="{LR}">{TH("w.")}<span style="flex: 1; min-width: 0; line-height: 1.25"><b style="font-weight: 800; font-size: 19px">{{{{w.n}}}}</b><br>{{{{w.p}}}}</span></div></sc-for>')+'</div>','true')}
</div>'''
main=HEAD.replace('%s','Shelf, your room').replace('</style>',CSS+'</style>',1).replace('<meta charset="utf-8">','<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">')+f'''<sc-if value="{{{{desk}}}}" hint-placeholder-val="{{{{ true }}}}"><div data-page="1" onPointerMove="{{{{move}}}}" onPointerUp="{{{{up}}}}" onPointerCancel="{{{{cancel}}}}" onContextMenu="{{{{noMenu}}}}" style="{{{{page}}}}">
{scenedefs("L")}
<main data-stage="1" onPointerDown="{{{{panStart}}}}" onClick="{{{{bgClick}}}}" onWheel="{{{{wheel}}}}" style="{{{{stage}}}}">
{world("L")}
{sif("far",'<sc-for list="{{cases}}" as="k" hint-placeholder-count="4"><button type="button" aria-label="{{k.goAria}}" onClick="{{k.go}}" style="{{k.hot}}"><span style="FD; font-size: 25px; line-height: 1.1">{{k.n}}</span><span style="{{k.noteStyle}}">{{k.note}}</span></button></sc-for>'.replace('FD',D),'true')}
{sif("near",'<button type="button" aria-label="Walk left" onClick="{{stepL}}" style="AR; left: 0"><svg aria-hidden="true" width="16" height="30" viewBox="0 0 16 30"><path d="M13 3L3 15L13 27" fill="none" stroke="#e4dac6" stroke-width="3"></path></svg></button><button type="button" aria-label="Walk right" onClick="{{stepR}}" style="{{arrowR}}"><svg aria-hidden="true" width="16" height="30" viewBox="0 0 16 30"><path d="M3 3L13 15L3 27" fill="none" stroke="#e4dac6" stroke-width="3"></path></svg></button>'.replace('AR','position: absolute; z-index: 22; top: 42%; width: 46px; height: 92px; border: 0; background: #0f0d10d9; display: flex; align-items: center; justify-content: center'))}
</main>
<header style="{{{{headStyle}}}}">
<h1 style="margin: 0; {D}; font-size: 42px; line-height: 1">Shelf</h1>
<input aria-label="Find a book" value="{{{{q}}}}" onChange="{{{{type}}}}" placeholder="Find a book. Typos are fine." style="flex: 1 1 220px; min-width: 0; height: 48px; box-sizing: border-box; padding: 0 16px; border: 0; border-bottom: 2px solid #8d8378; background: #1b171a; font-size: 18px">
<p aria-live="polite" style="margin: 0; flex: 0 1 250px; font-size: 16px; line-height: 1.25; font-weight: 700">{{{{answer}}}}</p>
{b("zoom","{{zoomT}}",SB+"; width: 134px")}
<button type="button" aria-pressed="{{{{trayOn}}}}" onClick="{{{{trayGo}}}}" style="{SB}">Unpack {{{{boxN}}}}</button>
<button type="button" aria-pressed="{{{{decorOn}}}}" onClick="{{{{decorate}}}}" style="{SB}">Decorate</button>
</header>
{sif("side",'<aside style="{{sideStyle}}">'+close_btn+sif("isRoom",decor)+sif("isCase",kase)+sif("isShelf",shelf)+sif("isHand",hand)+sif("isItem",item)+sif("isLook",f'<h2 style="{H2}">{{{{c.n}}}}</h2>'+looks+b("c.lookEnd","Done"))+'</aside>')}
{sif("tray",f'<section aria-label="Unpacking box" style="{{{{trayStyle}}}}"><div style="flex: none; width: 268px; box-sizing: border-box; padding: 12px 16px; display: flex; flex-direction: column; gap: 7px"><h2 style="margin: 0; {D}; font-size: 24px; line-height: 1">Unpacking box</h2><p style="margin: 0; font-size: 16px; line-height: 1.2">Drag books up, or click a few and drag them together.</p>'+sel("trayPut","{{trayT}}","; background: #1b1214; margin-top: auto")+'</div><div style="flex: 1; min-width: 0; display: flex; align-items: flex-end; overflow-x: auto; overflow-y: hidden; padding: 0 20px 10px; background: #1b1214"><sc-for list="{{boxItems}}" as="i" hint-placeholder-count="12"><button type="button" aria-label="{{i.aria}}" aria-pressed="{{i.on}}" onPointerDown="{{i.down}}" onClick="{{i.click}}" style="{{i.style}}">'+THING+'</button></sc-for>'+sif("trayEmpty",'<p style="margin: 0; align-self: center; font-size: 19px">Empty. Everything has a place.</p>')+'</div></section>')}
{sif("hasSay",'<div aria-live="polite" style="{{toast}}"><span>{{say}}</span>'+sif("undo",b("undoGo","Undo",SB+"; min-height: 44px"))+'</div>')}
{sif("ghost",'<div data-ghost="1" aria-hidden="true" style="{{ghostStyle}}"><sc-for list="{{ghosts}}" as="i" hint-placeholder-count="1"><div style="{{i.style}}">'+THING+'</div></sc-for></div>')}
</div></sc-if>
{sif("phone",LIST)}
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{{"$preview":{{"width":1280,"height":848}}}}'>
const FORCE=false,NS='L',ART='''+json.dumps(ART,separators=(',',':'))+''';
'''+LOGIC+'''</script>
</body>
</html>
'''
a=main.index('<sc-if value="{{desk}}"');z=main.index('</x-dc>')
phone=(main[:a]+LIST+'\n'+main[z:]).replace('Shelf, your room','Shelf, on the phone').replace("const FORCE=false","const FORCE=true").replace('"width":1280,"height":848','"width":390,"height":844')
open(out+'/Main.dc.html','w').write(main);open(out+'/Phone.dc.html','w').write(phone)
for n,t in(('Main',main),('Phone',phone)):
    tpl=t[:t.index('<script type="text/x-dc"')]
    print(n,len(t),'nonlatin',re.findall(r'[Ͱ-ӿ　-鿿]',t),'sc',tpl.count('<sc-if'),tpl.count('</sc-if>'),tpl.count('<sc-for'),tpl.count('</sc-for>'),'div',tpl.count('<div'),tpl.count('</div>'),'odd holes',re.findall(r'\{\{\{+|\}\}\}+',tpl)[:3])

if len(sys.argv)>2 and '/_blob/' in open(sys.argv[2]).read():
    for n,t in(('Main',main),('Phone',phone)):
        blobs=set(re.findall('/_blob/[0-9a-f]{32}',t));want=set(json.load(open(sys.argv[2])).values())
        assert blobs==want,(n,len(blobs),len(want))
        assert 'data:image' not in t and '127.0.0.1' not in t and not re.search(r'covers/[a-z]+[.]webp',t) and t.count('./support.js')==1,n
        print(n,'ready to publish:',len(blobs),'sheets')
