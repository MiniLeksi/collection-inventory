# Drawings for the second room: the rose window, the tomb and who lives in it, the doorways between the rooms, and the plain
# shapes for figures without a picture. Used by gen-room.py after gothic.py.
# The wall piece is drawn 968 wide; rooms.js puts its left edge at 700 (+ how far the room was widened).
STONE='#4b444a';DARKST='#3a343a';PALE='#5d555b';LEAD='#100e11'
def rot(n,body,off=0): return ''.join(f'<g transform="rotate({off+360/n*i:g})">{body(i)}</g>' for i in range(n))
petal=lambda fill: f'<path d="M0 -50Q25 -72 23 -98A23 23 0 0 0 -23 -98Q-25 -72 0 -50Z" fill="{fill}" stroke="{LEAD}" stroke-width="5"/><path d="M-12 -104A15 15 0 0 1 4 -110" fill="none" stroke="#cfd8e0" stroke-width="2.500" opacity=".35"/>'
ROSE=('<g transform="translate(320 292)"><circle r="154" fill="#26222a"/><circle r="149" fill="'+STONE+'"/><circle r="149" fill="none" stroke="#6a636c" stroke-width="3"/><circle r="136" fill="'+LEAD+'"/>'
  +rot(24,lambda i:f'<path d="M-2 -149H2V-137H-2Z" fill="#37323a"/>')
  +'<circle r="130" fill="#141c29"/>'+rot(12,lambda i:petal(('#6a1a20','#233a58')[i%2]))
  +rot(12,lambda i:f'<circle cy="-121" r="8.500" fill="{("#8a6a35","#4a2c52")[i%2]}" stroke="{LEAD}" stroke-width="3"/>',15)
  +rot(6,lambda i:f'<path d="M0 -14Q15 -24 12 -38A12 12 0 0 0 -12 -38Q-15 -24 0 -14Z" fill="{("#8a6a35","#5a1a1e")[i%2]}" stroke="{LEAD}" stroke-width="4"/>')
  +f'<circle r="14" fill="#cfc6b2" stroke="{LEAD}" stroke-width="4"/><circle r="130" fill="none" stroke="{LEAD}" stroke-width="5"/><path d="M-118 -60A132 132 0 0 1 -40 -126" fill="none" stroke="#dfe6ea" stroke-width="4" opacity=".16"/></g>')
def arch(x,w,y,b,r): return f'M{x} {b}V{y+r}Q{x} {y} {x+w/2:g} {y}Q{x+w} {y} {x+w} {y+r}V{b}Z'
HOLE='M268 822L266 776L272 752L269 742Q280 724 300 720L312 724L322 717Q350 720 366 742L371 756L367 770L374 790L372 822Z'
side=lambda x: f'<path d="{arch(x,104,722,816,46)}" fill="#3f3a41"/><path d="{arch(x+6,92,729,812,40)}" fill="#49434b"/><path d="M{x+6} 812V769Q{x+6} 729 {x+52} 729" fill="none" stroke="#2a262d" stroke-width="3"/>'
TOMB=('<path d="M112 826H528V838H112Z" fill="#2a262d"/><path d="M126 712H514V826H126Z" fill="#524c55"/><path d="M126 712H514V720H126Z" fill="#2a262d"/><path d="M126 816H514V826H126Z" fill="#3a353c"/>'
  '<path d="M120 690H520V704L511 713H129L120 704Z" fill="#6a636c"/><path d="M120 690H520V694H120Z" fill="#837b84"/><path d="M129 713H511V716H129Z" fill="#1f1b22"/>'
  +side(146)+side(390)+f'<path d="{arch(260,120,716,822,50)}" fill="#3a353c"/><path d="{HOLE}" fill="#08070a"/>'
  '<path d="M300 720l-7 -8M366 742l12 -6l5 5M269 742l-9 -3M374 790l9 4M266 776l-8 5" stroke="#1f1b22" stroke-width="2" fill="none"/>'
  '<path d="M252 838l8 -11l13 -2l7 13ZM286 838l5 -8l9 1l4 7ZM362 838l3 -12l14 -3l9 8l1 7Z" fill="#5d5660"/><path d="M273 825l7 13h-9ZM379 823l9 8l1 7h-9Z" fill="#39343b"/>'
  f'<text x="320" y="709" text-anchor="middle" font-size="16" fill="#1f1b22" style="{D}" letter-spacing="1">Here lies my money</text>')
CRYPTGUESTS={
 'bones':('<g transform="translate(322 776) scale(.74)"><path d="M-34 -16Q-34 -52 0 -52T34 -16Q34 2 22 12V28Q0 38 -22 28V12Q-34 2 -34 -16Z" fill="#b9ae96"/><path d="M6 -51Q34 -48 34 -16Q34 2 22 12V28Q14 32 6 33Q28 -10 6 -51Z" fill="#867c67"/><path d="M-27 -12Q-24 -26 -12 -24T-3 -8Q-7 4 -17 3T-27 -12ZM27 -12Q24 -26 12 -24T3 -8Q7 4 17 3T27 -12Z" fill="#0b090c"/><g data-pupils="1"><circle cx="-15" cy="-10" r="3.500" fill="#c9392f"/><circle cx="15" cy="-10" r="3.500" fill="#c9392f"/></g><path d="M-4 10L0 1L4 10Z" fill="#171215"/><path d="M-15 17H15M-11 15v9M-5 15v10M1 15v10M7 15v9" stroke="#2a2420" stroke-width="2.500"/></g>'
   '<g data-knuckle="1"><g transform="translate(284 800) scale(.62)">'+claw(1)+'</g></g><g transform="translate(362 804) scale(.62)">'+claw(-1)+'</g>'),
 'hand':'<g data-knuckle="1"><g transform="translate(316 776) scale(.95)">'+claw(1)+'<path d="M-2 56H13V130H-2Z" fill="#8f887a"/></g></g>',
 'eyes':'<g data-pupils="1"><path d="M290 768Q299 758 308 769Q299 775 290 768ZM350 768Q341 758 332 769Q341 775 350 768Z" fill="#d9a441"/><path d="M299 761V774M341 761V774" stroke="#0b0a0e" stroke-width="3"/></g>'}
# ---- the doorways, 260 wide. The opening is the same on both sides
OPEN='M56 838V424Q60 322 130 268Q200 322 204 424V838Z'
def torch(x): return (f'<circle cx="{x}" cy="404" r="62" fill="#e2b46e" opacity=".07"/><circle cx="{x}" cy="404" r="34" fill="#e2b46e" opacity=".12"/><path d="M{x-4} 424H{x+4}L{x+2} 492H{x-2}Z" fill="#4d3a2c"/><path d="M{x-9} 416H{x+9}L{x+6} 432H{x-6}Z" fill="#2a262d"/><path d="M{x-10} 470H{x+10}V477H{x-10}Z" fill="#2a262d"/>'
  f'<path d="M{x} 376q14 17 8 32q-8 9 -16 0q-6 -13 8 -32Z" fill="#d08a3c"/><path d="M{x} 392q6 9 3 16q-3 4 -6 0q-3 -7 3 -16Z" fill="#f5e6bc"/>')
FRAME=(f'<path fill-rule="evenodd" d="M28 838V420Q34 296 130 228Q226 296 232 420V838Z{OPEN}" fill="{STONE}"/><path d="M28 838V420Q34 296 130 228Q226 296 232 420V838" fill="none" stroke="#2a262d" stroke-width="3"/><path d="{OPEN}" fill="none" stroke="#1b181d" stroke-width="4"/>'
  +''.join(f'<path d="M28 {y}H56M204 {y}H232" stroke="#2a262d" stroke-width="3"/>' for y in range(440,838,57))+''.join(f'<path d="M{a} {b}L{c} {e}" stroke="#2a262d" stroke-width="3"/>' for a,b,c,e in ((36,366,62,380),(60,304,82,324),(94,254,110,280),(224,366,198,380),(200,304,178,324),(166,254,150,280)))
  +'<path d="M112 226L130 208L148 226L140 262H120Z" fill="#6a636c"/><path d="M20 826H240V838H20Z" fill="#5d555b"/>')
def tunnel():
    o='';col=['#171419','#121015','#0f1218','#131b26','#1d2b3c']
    for k in range(5):
        s=.9-.155*k;b=838-k*34+k*k*3;m=lambda x:130+(x-130)*s;h=(838-268)*s*.93
        o+=f'<path d="M{m(56):.1f} {b:.1f}V{b-h*.72:.1f}Q{m(60):.1f} {b-h*.9:.1f} 130 {b-h:.1f}Q{m(200):.1f} {b-h*.9:.1f} {m(204):.1f} {b-h*.72:.1f}V{b:.1f}Z" fill="{col[k]}"/><path d="M{m(56):.1f} {b-7:.1f}H{m(204):.1f}V{b:.1f}H{m(56):.1f}Z" fill="{["#4b444a","#3d373e","#332f38","#2c2f3a","#2c3a4c"][k]}"/>'
    return o
def stairs():
    o='<path d="M98 560V452Q100 408 130 384Q160 408 162 452V560Z" fill="#c08a4c"/><path d="M106 560V456Q108 420 130 400Q152 420 154 456V560Z" fill="#e8c48a"/>'
    for k in range(10,-1,-1):
        y=838-k*27;x=56+k*4.4;c=[58+k*8,50+k*5,52+k*2];o+=f'<path d="M{x:.1f} {y-27}H{260-x:.1f}V{y}H{x:.1f}Z" fill="rgb({c[0]} {c[1]} {c[2]})"/><path d="M{x:.1f} {y-27}H{260-x:.1f}V{y-20}H{x:.1f}Z" fill="rgb({c[0]+38} {c[1]+28} {c[2]+14})"/>'
    return o
def door(inside,ns,id): return f'<g id="{ns}{id}"><g clip-path="url(#{ns}open)"><path d="{OPEN}" fill="#0b090c"/>{inside}</g>{FRAME}{torch(14)}{torch(246)}</g>'
def leaf(l):
    x0,x1=(58,129) if l else (131,202);bars=''.join(f'M{x} 826V262' for x in range(x0+6,x1,13))
    return f'<g data-gate="{"l" if l else "r"}" style="transform-origin: {x0 if l else x1}px 560px"><path d="{bars}" stroke="#0c0a0d" stroke-width="5" fill="none"/><path d="{bars}" stroke="#5d555b" stroke-width="1.500" fill="none" transform="translate(-1 0)"/><path d="M{x0} 470H{x1}M{x0} 690H{x1}M{x0} 812H{x1}" stroke="#0c0a0d" stroke-width="8"/><path d="M{x0} 468H{x1}M{x0} 688H{x1}" stroke="#5d555b" stroke-width="1.500"/></g>'
GATES='<g clip-path="url(#NSopen)">'+leaf(True)+leaf(False)+'</g><circle cx="130" cy="600" r="10" fill="#8a7758"/><circle cx="130" cy="600" r="10" fill="none" stroke="#0c0a0d" stroke-width="2"/><path d="M130 596a3 3 0 0 1 2 5l1 5h-6l1 -5a3 3 0 0 1 2 -5Z" fill="#0c0a0d"/>'
def doorway(ns): return close('<svg aria-hidden="true" width="260" height="848" viewBox="0 0 260 848" style="position: absolute; left: 0; top: 0; overflow: visible"><use href="{{door.ref}}"></use>'+GATES.replace('#NS','#'+ns)+f'<path d="M48 160H212V204H48Z" fill="#191213" stroke="#8a7758" stroke-width="1.500"/><path d="M70 160V140M190 160V140" stroke="#5d555b" stroke-width="3"/><text x="130" y="191" text-anchor="middle" font-size="28" fill="#d9c7a0" style="{D}">'+'{{door.sign}}</text></svg>')
# ---- a figure or a Pop whose picture is not there, 60 x 100
FIGSHAPE='<path d="M30 4a10 10 0 0 1 10 10q0 7 -5 10l10 5q6 3 6 12l1 22l-7 1l-3 -18l-2 12l3 34h-10l-3 -26l-3 26h-10l3 -34l-2 -12l-3 18l-7 -1l1 -22q0 -9 6 -12l10 -5q-5 -3 -5 -10a10 10 0 0 1 10 -10Z" fill="#6f6560"/><path d="M12 92H48V98H12Z" fill="#2b2529"/>'
POPSHAPE='<path d="M12 18H48Q57 18 57 28V52Q57 62 48 62H12Q3 62 3 52V28Q3 18 12 18Z" fill="#857a70"/><path d="M18 63H42L45 84H40L41 97H31V88H29V97H19L20 84H15Z" fill="#6f6560"/><circle cx="18" cy="43" r="5" fill="#131015"/><circle cx="42" cy="43" r="5" fill="#131015"/>'
STONES=''.join(f'<path d="{d}" fill="{c}" opacity="{o}"/>' for d,c,o in (('M0 0H88V50H0Z','#ffffff','.022'),('M180 52H270V102H180Z','#ffffff','.02'),('M92 104H210V154H92Z','#000000','.16'),('M214 156H300V206H214Z','#ffffff','.018'),('M0 156H60V206H0Z','#000000','.14')))+'<path d="M0 51H320M0 103H320M0 155H320M0 207H320M90 0V51M212 0V51M300 0V51M40 51V103M176 51V103M272 51V103M90 103V155M212 103V155M62 155V207M152 155V207M302 155V207" stroke="#000" stroke-width="3" opacity=".34" fill="none"/><path d="M0 54H320M0 106H320M0 158H320" stroke="#fff" stroke-width="1" opacity=".05"/>'
FLAGS='<path d="M0 30H420M0 72H420M0 128H420M0 204H420M0 306H420M0 440H420M0 610H420M60 0L54 30M200 0L198 30M340 0L344 30M130 30L122 72M290 30L294 72M30 72L16 128M210 72V128M380 72L392 128M110 128L92 204M310 128L324 204M200 204V306M20 204L0 250M400 204L420 250" stroke="#0e0c10" stroke-width="4" fill="none"/><path d="M0 33H420M0 75H420M0 131H420M0 207H420" stroke="#4b444a" stroke-width="1.500" opacity=".5"/>'
def cryptdefs(ns):
    return close(f'<g id="{ns}rose">{ROSE}</g><g id="{ns}tomb"><use href="#{ns}rose"/>{TOMB}</g>{altar(ns)}{organ(ns)}<clipPath id="{ns}hole"><path d="{HOLE}"/></clipPath><clipPath id="{ns}open"><path d="{OPEN}"/></clipPath>{door(tunnel(),ns,"stairdown")}{door(stairs(),ns,"stairup")}<g id="{ns}figshape">{FIGSHAPE}</g><g id="{ns}popshape">{POPSHAPE}</g>'
      f'<pattern id="{ns}stones" width="320" height="208" patternUnits="userSpaceOnUse">{STONES}</pattern><pattern id="{ns}flags" width="420" height="900" patternUnits="userSpaceOnUse">{FLAGS}</pattern>'
      f'<pattern id="{ns}ribs" width="460" height="460" patternUnits="userSpaceOnUse"><path d="M0 460Q20 160 230 24Q440 160 460 460" fill="none" stroke="#0e0c10" stroke-width="22"/><path d="M0 460Q34 176 230 46Q426 176 460 460" fill="none" stroke="#3a343a" stroke-width="5"/><path d="M230 24L206 60L230 96L254 60Z" fill="#3a343a"/><path d="M230 38L216 60L230 82L244 60Z" fill="#5d555b"/></pattern>')
def cryptguests(ns):
    g=''.join(f'<g data-guest="{k}" data-rise="{ {"bones":120,"hand":130}.get(k,0)}" style="visibility: hidden">{v}</g>' for k,v in CRYPTGUESTS.items())
    return close(f'<svg data-glass="1" aria-hidden="true" width="968" height="848" viewBox="0 0 968 848" style="{{{{bay}}}}"><g clip-path="url(#{ns}hole)">{g}</g></svg>')
# ---- the third room: the rose window high up, its light on the wall, and a chalk circle with candles on the floor.
# Drawn 968 wide; the middle is at 484. The same four candles are in summon.js, for their glow.
# the Choir: organ pipes in a dark wooden case, the tallest at the sides. The wheel of CDs turns in front of it
def organ(ns):
    def pipe(x,w,top,foot):
        r=w/2;m=foot-w*1.5
        return (f'<path d="M{x} {top}Q{x+r} {top-w*.22:.0f} {x+w} {top}V{m:.0f}L{x+r+3} {foot}H{x+r-3}L{x} {m:.0f}Z" fill="#4c4750"/><path d="M{x+w*.16:.1f} {top}V{m:.0f}" stroke="#837b88" stroke-width="{max(2,w*.1):.1f}"/><path d="M{x+w*.6:.1f} {top}H{x+w}V{m:.0f}L{x+r+3} {foot}Z" fill="#2c2830"/>'
            f'<path d="M{x+w*.18:.1f} {m-w*.35:.0f}Q{x+r} {m-w*1.2:.0f} {x+w*.82:.1f} {m-w*.35:.0f}Z" fill="#0c0a0d"/><path d="M{x} {top+3}H{x+w}" stroke="#8a7758" stroke-width="3"/>')
    o='';x=55
    for n,w,h,k in ((3,56,880,-60),(7,27,364,34),(1,70,760,0),(7,27,568,-34),(3,56,760,60)):
        for i in range(n): o+=pipe(round(x),w,round(560-h-(k*i if n!=1 else 0)),560);x+=w+2
        x+=9
    tower=lambda x,w,y: f'<path d="M{x} {y}L{x+w/2} {y-76}L{x+w} {y}V{y+16}H{x}Z" fill="#2b1d1f"/><path d="M{x+10} {y+2}L{x+w/2} {y-62}L{x+w-10} {y+2}" fill="none" stroke="#6b5a3a" stroke-width="3"/><path d="M{x+w/2} {y-76}V{y-112}M{x+w/2-11} {y-98}H{x+w/2+11}" stroke="#8a7758" stroke-width="5"/>'
    panel=''.join(f'<path d="M{48+i*109} 800V668Q{48+i*109+43} 606 {48+i*109+86} 668V800Z" fill="#1c1214" stroke="#4a3436" stroke-width="3"/>' for i in range(8))
    return (f'<linearGradient id="{ns}organlight" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#060507" stop-opacity=".72"/><stop offset=".6" stop-color="#060507" stop-opacity=".36"/><stop offset="1" stop-color="#060507" stop-opacity=".5"/></linearGradient>'
      f'<g id="{ns}organ"><path d="M30 590V-190H938V590Z" fill="#141015"/>{o}<path d="M20 560H948V592H20Z" fill="#3a2729"/><path d="M20 560H948V567H20Z" fill="#5f4345"/><path d="M28 592H940V838H28Z" fill="#241719"/>{panel}<path d="M12 818H956V838H12Z" fill="#33211f"/>'
      f'<path d="M20 590V-330H52V590ZM916 590V-330H948V590Z" fill="#2b1d1f"/><path d="M46 590V-330H52V590ZM916 590V-330H922V590Z" fill="#150d0f"/>{tower(14,240,-330)}{tower(714,240,-330)}<path d="M20 -334H948V592H940V838H28V592H20Z" fill="url(#{ns}organlight)"/></g>')
def altar(ns):
    import math
    P=[(484+300*math.cos(math.pi*(2*i/7-.5)),898+42*math.sin(math.pi*(2*i/7-.5))) for i in range(7)]
    star='M'+'L'.join(f'{P[i*3%7][0]:.0f} {P[i*3%7][1]:.0f}' for i in range(7))+'Z'
    ticks=''.join(f'M{484+316*math.cos(a):.0f} {898+45*math.sin(a):.0f}L{484+334*math.cos(a):.0f} {898+48*math.sin(a):.0f}' for a in (math.pi*i/18 for i in range(36)))
    def candle(x,y,h): return f'<path d="M{x-15} {y+2}q15 7 30 0v5q-15 7 -30 0Z" fill="#1b181d"/><path d="M{x-9} {y-h}H{x+9}V{y+2}q-9 4 -18 0Z" fill="#cabd9f"/><path d="M{x+3} {y-h}H{x+9}V{y+2}q-3 2 -6 2Z" fill="#978b72"/><path d="M{x-9} {y-h}q3 12 5 0" fill="#e4dac6"/><path d="M{x} {y-h}v-6" stroke="#09080a" stroke-width="2"/><path d="M{x} {y-h-24}q9 12 5 19q-5 6 -10 0q-4 -7 5 -19Z" fill="#d08a3c"/><path d="M{x} {y-h-15}q4 6 2 9q-2 3 -4 0q-2 -4 2 -9Z" fill="#f0dfb0"/>'
    return (f'<linearGradient id="{ns}moonfall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#96b0ce" stop-opacity=".2"/><stop offset="1" stop-color="#96b0ce" stop-opacity="0"/></linearGradient>'
      f'<g id="{ns}altar"><path d="M360 -90L608 -90L860 838H108Z" fill="url(#{ns}moonfall)"/><use href="#{ns}rose" transform="translate(164 -472)"/>'
      f'<g fill="none" stroke="#b9ae96" stroke-linejoin="round"><ellipse cx="484" cy="898" rx="338" ry="49" stroke-width="4" opacity=".75"/><ellipse cx="484" cy="898" rx="312" ry="44.500" stroke-width="2" opacity=".6"/><path d="{star}" stroke-width="2.500" opacity=".5"/><path d="{ticks}" stroke-width="2" opacity=".6"/></g>'
      +''.join(candle(484+x,y,h) for x,y,h in ((-330,886,20),(-196,922,56),(196,922,48),(330,886,24)))+'</g>')
CRYPTCSS='@keyframes fog{from{transform:translateX(0)}to{transform:translateX(var(--w))}}\n'+''.join(f'@keyframes conjure{q}{{from{{opacity:0;transform:translateY(34px) scale(.86);filter:brightness(3)}}}}\n@keyframes raise{q}{{from{{opacity:0;transform:translateY(90px)}}}}\n@keyframes burst{q}{{from{{opacity:0;transform:scale(.2)}}30%{{opacity:.9}}to{{opacity:0;transform:scale(1.15)}}}}\n' for q in 'ab')
