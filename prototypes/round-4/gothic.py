# More drawings: jars, posters, spider webs, bats and whoever is behind the window. Used by gen-room.py.
import math
JAR='<path d="M{a} 16H{b}Q{c} 20 {c} 30V{h}Q{c} {i} {b} {i}H{a}Q4 {i} 4 {h}V30Q4 20 {a} 16Z" fill="{f}"/>'
def jar(w,h,inside,glass='#333f3b',fluid='#4d6054'):
    a,b,c=10,w-10,w-4
    return (f'<path d="M{a} 16H{b}Q{c} 20 {c} 30V{h-8}Q{c} {h} {b} {h}H{a}Q4 {h} 4 {h-8}V30Q4 20 {a} 16Z" fill="{glass}"/>'
      f'<path d="M7 34Q{w/2} 30 {w-7} 34V{h-9}Q{w-7} {h-3} {b} {h-3}H{a}Q7 {h-3} 7 {h-9}Z" fill="{fluid}"/>{inside}'
      f'<path d="M{w-11} 36V{h-14}" stroke="#a9bdb0" stroke-width="2" opacity=".5"/><path d="M11 30V{h-26}" stroke="#c9d8cc" stroke-width="3" stroke-linecap="round" opacity=".55"/>'
      f'<path d="M{a-3} 3H{b+3}V14H{a-3}Z" fill="#5f4a34"/><path d="M{a-3} 11H{b+3}V16H{a-3}Z" fill="#2c2018"/>')
def eye(x,y,r,iris): return (f'<circle cx="{x}" cy="{y}" r="{r}" fill="#d8cdb8"/><path d="M{x-r*.8:.1f} {y+r*.4:.1f}q{r*.5:.1f} {-r*.1:.1f} {r*.7:.1f} {-r*.5:.1f}M{x+r*.7:.1f} {y+r*.5:.1f}q{-r*.3:.1f} 0 {-r*.5:.1f} {-r*.4:.1f}" fill="none" stroke="#8a3b36" stroke-width="1"/>'
      f'<g class="peek"><circle cx="{x}" cy="{y-1}" r="{r*.5:.1f}" fill="{iris}"/><circle cx="{x}" cy="{y-1}" r="{r*.24:.1f}" fill="#09080a"/></g>')
bone='stroke="#c9bda4" stroke-linecap="round" fill="none"'
DEC['eyejar']=(54,80,jar(54,80,eye(17,66,9,'#6e1a1f')+eye(36,65,9.5,'#3f5f68')+eye(27,48,8.5,'#5c6a34')+eye(42,47,6.5,'#6e1a1f')+eye(13,48,6,'#3f5f68')))
DEC['headjar']=(78,104,jar(78,104,
  '<path d="M18 60Q10 34 38 33Q67 34 60 62Q64 78 56 86L52 70L24 70L21 88Q12 76 18 60Z" fill="#171215"/>'
  '<path d="M22 54Q22 40 39 40T56 54Q57 70 48 80Q39 87 30 80Q21 70 22 54Z" fill="#b5a98f"/><path d="M42 41Q56 43 56 54Q57 70 48 80Q44 84 41 84Q50 64 42 41Z" fill="#8d826d"/>'
  '<path d="M31 80V92L35 88L38 95L42 89L47 93V80Z" fill="#8d826d"/><path d="M31 91L35 88L38 95L42 89L47 93" fill="none" stroke="#6e1a1f" stroke-width="2.500"/>'
  '<path d="M25 57q5 -6 10 0q-5 5 -10 0ZM43 57q5 -6 10 0q-5 5 -10 0Z" fill="#e4dac6"/><circle cx="30" cy="57" r="2.200" fill="#6e1a1f"/><circle cx="48" cy="57" r="2.200" fill="#6e1a1f"/>'
  '<g class="lids"><path d="M24 57q6 -8 12 0q-6 6 -12 0ZM42 57q6 -8 12 0q-6 6 -12 0Z" fill="#a3977f"/><path d="M25 58q5 3 10 0M43 58q5 3 10 0" fill="none" stroke="#2c2022" stroke-width="1.500"/></g>'
  '<path d="M24 50l11 3M54 50l-11 3" stroke="#171215" stroke-width="2.500"/><path d="M39 58l-3 9h5" fill="none" stroke="#6f6553" stroke-width="1.500"/><path d="M31 74H47M33 71v6M37 71v6M41 71v6M45 71v6" stroke="#171215" stroke-width="1.500"/>'))
DEC['brainjar']=(72,84,jar(72,84,
  '<path d="M36 70Q38 78 34 81H42Q46 76 43 68Z" fill="#6b5553"/><path d="M12 56Q10 42 24 40Q34 34 46 39Q60 40 60 54Q62 66 50 70Q36 76 24 70Q12 68 12 56Z" fill="#97807a"/><path d="M38 72Q60 70 60 54Q60 44 52 41Q58 56 38 72Z" fill="#6b5553"/>'
  '<path d="M16 54q6 -8 12 -2t10 -4M20 64q4 -8 12 -4t12 -4t12 -2M28 44q4 6 10 2M40 42q0 8 8 8t6 8M30 68q4 -4 10 -2t10 -4" fill="none" stroke="#4a3738" stroke-width="2" stroke-linecap="round"/>','#34393f','#56605f'))
DEC['hand']=(56,96,f'<g {bone} stroke-width="5"><path d="M19 60L13 42L10 28"/><path d="M25 57L22 34L21 18"/><path d="M31 57L32 32L33 14"/><path d="M37 60L42 38L45 24"/><path d="M38 70L48 60L52 48"/></g>'
  '<path d="M10 26L7 14L14 25ZM19 17L21 3L24 17ZM31 13L36 0L36 14ZM43 23L50 13L48 25ZM50 48L55 37L55 49Z" fill="#8d826d"/><path d="M15 58Q27 52 40 60Q44 70 37 80H20Q12 70 15 58Z" fill="#c9bda4"/><path d="M21 62L24 78M28 60V78M35 62L33 78" stroke="#6f6553" stroke-width="2"/>'
  '<g fill="#8d826d"><circle cx="13" cy="42" r="3.500"/><circle cx="22" cy="35" r="3.500"/><circle cx="32" cy="33" r="3.500"/><circle cx="42" cy="38" r="3.500"/></g><path d="M18 78H39L43 88H14Z" fill="#4b444a"/><path d="M8 87H49V96H8Z" fill="#2b272c"/>')
DEC['cauldron']=(88,72,'<path d="M20 60L14 72H22L27 63ZM68 60L74 72H66L61 63Z" fill="#17151a"/><path d="M8 18Q0 70 44 68Q88 70 80 18Z" fill="#232026"/><path d="M60 20Q66 54 44 68Q88 70 80 18Z" fill="#141216"/><path d="M4 12H84V21H4Z" fill="#3a3640"/><path d="M12 12Q44 2 76 12Z" fill="#48643f"/><circle cx="30" cy="10" r="4" fill="#6b8a54"/><circle cx="46" cy="8" r="5" fill="#5d7c4a"/><circle cx="60" cy="10" r="3" fill="#7f9c62"/><path d="M6 24Q-6 30 4 40M82 24Q94 30 84 40" fill="none" stroke="#48434e" stroke-width="4"/><path d="M16 28Q16 48 28 58" fill="none" stroke="#4b4652" stroke-width="3" stroke-linecap="round"/>')

# ---- what hangs on the wall
def web(n=6,rings=5,s=118):
    A=[i*math.pi/2/(n-1) for i in range(n)];L=[s*(.96 if i%2 else 1) for i in range(n)];L[0]=L[-1]=s
    p=lambda i,r: (math.cos(A[i])*L[i]*r,math.sin(A[i])*L[i]*r)
    d=''.join(f'M0 0L{p(i,1)[0]:.1f} {p(i,1)[1]:.1f}' for i in range(n))
    for k in range(1,rings+1):
        r=(k/rings)**1.25*.94
        for i in range(n-1):
            x,y=p(i,r);u,v=p(i+1,r);m,w=(x+u)/2*.86,(y+v)/2*.86
            d+=(f'M{x:.1f} {y:.1f}' if i==0 else '')+f'Q{m:.1f} {w:.1f} {u:.1f} {v:.1f}'
    return f'<path d="{d}" fill="none" stroke="#a39ba4" stroke-width="1.300" opacity=".62"/>'
SPIDER='<g fill="none" stroke="#0b090c" stroke-width="2" stroke-linecap="round"><path d="M-4 -2Q-14 -12 -17 0M-5 1Q-16 -4 -18 8M-5 4Q-14 4 -15 15M-3 6Q-10 10 -9 20M4 -2Q14 -12 17 0M5 1Q16 -4 18 8M5 4Q14 4 15 15M3 6Q10 10 9 20"/></g><ellipse cx="0" cy="6" rx="7" ry="9" fill="#0b090c"/><circle cx="0" cy="-4" r="5" fill="#1a161b"/><path d="M-2.500 4L2.500 4L0 8L2.500 12H-2.500L0 8Z" fill="#8c2227"/>'
T=lambda x,y,s,t,f='#d8cdb8',e='': f'<text x="{x}" y="{y}" text-anchor="middle" font-size="{s}" fill="{f}" style="{D}"{e}>{t}</text>'
def sheet(w,h,bg,body): return f'<rect width="{w}" height="{h}" fill="#0b090b"/><rect x="4" y="4" width="{w-8}" height="{h-8}" fill="{bg}"/>{body}<rect x="4" y="4" width="{w-8}" height="{h-8}" fill="none" stroke="#6b5a43" stroke-width="1.500"/>'
seal=lambda body: '<circle cx="28" cy="28" r="28" fill="#cfc4ae"/><circle cx="28" cy="28" r="25" fill="#2a1214"/>'+body
BAT='<g data-wing="1"><path d="M38 18Q30 4 14 4L2 14Q10 13 13 22Q20 17 24 26Q30 20 38 28Z" fill="#07060a" stroke="#6b6270" stroke-width="1"/></g><g data-wing="1"><path d="M42 18Q50 4 66 4L78 14Q70 13 67 22Q60 17 56 26Q50 20 42 28Z" fill="#07060a" stroke="#6b6270" stroke-width="1"/></g><path d="M34 14L35 6L38 11H42L45 6L46 14Q48 28 40 34Q32 28 34 14Z" fill="#0d0b10" stroke="#6b6270" stroke-width="1"/><circle cx="37.500" cy="15" r="1.500" fill="#c9392f"/><circle cx="42.500" cy="15" r="1.500" fill="#c9392f"/>'
thorn=''.join(f'<path d="M{x} {y}l{dx} {dy}l{ex} {ey}Z" fill="#1b1013"/>' for x,y,dx,dy,ex,ey in ((32,76,-9,-3,7,8),(46,92,-3,-10,9,6),(66,97,2,10,6,-9),(86,86,9,5,-2,-10),(40,60,-7,-7,10,2),(80,58,8,-7,-1,11)))
HANGART={
 'him':sheet(120,172,'#241013','<circle cx="60" cy="76" r="50" fill="#3d1418"/><path d="M60 122Q20 92 20 64Q20 42 40 42Q54 42 60 58Q66 42 80 42Q100 42 100 64Q100 92 60 122Z" fill="#8c2227"/><path d="M60 122Q100 92 100 64Q100 42 80 42Q92 60 60 122Z" fill="#5c171b"/><path d="M22 70Q44 98 62 92T98 74M30 56Q50 78 70 68T96 54" fill="none" stroke="#1b1013" stroke-width="4"/>'+thorn+T(60,164,34,'HIM','#e4dac6',' letter-spacing="5"')),
 'sheart':seal('<g transform="translate(5 2) scale(.385)"><path d="M60 122Q20 92 20 64Q20 42 40 42Q54 42 60 58Q66 42 80 42Q100 42 100 64Q100 92 60 122Z" fill="#8c2227"/><path d="M60 122Q100 92 100 64Q100 42 80 42Q92 60 60 122Z" fill="#5c171b"/><path d="M22 70Q44 98 62 92T98 74M30 56Q50 78 70 68T96 54" fill="none" stroke="#1b1013" stroke-width="4"/>'+thorn+'</g>'),
 'sbat':seal('<g transform="translate(5 17) scale(.575)">'+BAT.replace('#07060a','#d8cdb8').replace('#0d0b10','#d8cdb8').replace('#6b6270','#2a1214')+'</g>'),
 'sskull':seal('<g transform="translate(10.500 10) scale(.55)">'+DEC['skull'][2]+'</g>'),
 'nosferatu':sheet(120,172,'#7d7768','<path d="M4 4H116V124H4Z" fill="#a09885"/><path d="M4 150V124H26V112H48V100H70V88H92V76H116V168H4Z" fill="#4a4640"/><path d="M40 112Q36 60 52 48Q50 22 64 20Q79 22 76 48Q90 58 86 92L70 92V100H48V112Z" fill="#131115"/><path d="M50 32L42 22L54 26ZM77 32L86 22L74 26Z" fill="#131115"/><path d="M50 60Q30 52 22 34M22 34l-9 -9M22 34l-3 -14M22 34l5 -13M22 34l-13 1" fill="none" stroke="#131115" stroke-width="4" stroke-linecap="round"/><path d="M59 34h4M68 34h4" stroke="#d8cdb8" stroke-width="2.500"/><rect x="4" y="136" width="112" height="32" fill="#131115"/>'+T(60,158,23,'Nosferatu')),
 'raven':sheet(120,160,'#1b222c','<circle cx="76" cy="54" r="34" fill="#cfc6b2"/><path d="M76 20a34 34 0 0 1 0 68a50 50 0 0 0 0 -68Z" fill="#a39b8a"/><path d="M4 104Q40 92 66 100T116 88V98Q84 106 60 108T4 114Z" fill="#0b090c"/><path d="M34 100L20 70M20 70l-9 -8M20 70l2 -14M96 92l12 -22" stroke="#0b090c" stroke-width="3"/><g transform="translate(34 30) scale(.8)"><path d="M6 22L26 14Q30 4 42 6Q54 8 56 22Q72 34 74 56L84 78L66 70Q56 82 42 80Q26 74 28 50Q30 36 26 26Z" fill="#131115"/><path d="M50 30Q70 44 68 66Q52 66 44 52Q40 38 50 30Z" fill="#2a2730"/><circle cx="37" cy="16" r="2.500" fill="#b3322c"/></g>'+T(60,143,24,'Nevermore')),
 'memento':sheet(120,160,'#2b2320','<path d="M60 14L104 60L60 118L16 60Z" fill="none" stroke="#6b5a43" stroke-width="2"/><g transform="translate(22 34) scale(1.18)">'+DEC['skull'][2]+'</g><path d="M14 122Q36 108 60 116T106 122" fill="none" stroke="#5a1a1e" stroke-width="3"/>'+T(60,146,16,'Memento mori')),
 'moons':sheet(170,78,'#171b25',''.join(f'<circle cx="{x}" cy="32" r="{r}" fill="#cfc6b2"/>'+(f'<circle cx="{x+o}" cy="32" r="{r}" fill="#171b25"/>' if o else '') for x,r,o in ((24,10,5),(52,12,12),(85,17,0),(118,12,-12),(146,10,-5)))+T(85,68,15,'Wax and wane')),
 'pic':sheet(128,134,'#171316','<g transform="translate(13 2) scale(.85)"><path d="M60 122Q20 92 20 64Q20 42 40 42Q54 42 60 58Q66 42 80 42Q100 42 100 64Q100 92 60 122Z" fill="#8c2227"/><path d="M60 122Q100 92 100 64Q100 42 80 42Q92 60 60 122Z" fill="#5c171b"/><path d="M22 70Q44 98 62 92T98 74M30 56Q50 78 70 68T96 54" fill="none" stroke="#1b1013" stroke-width="4"/>'+thorn+'</g>'),
 'web':web(),
 'spider':'<path d="M20 0V126" stroke="#a39ba4" stroke-width="1.200" opacity=".7"/><g transform="translate(20 130)">'+SPIDER+'</g>'}

# ---- behind the window. Drawn in the window's own measures, so it can be cut off by the glass.
claw=lambda s: f'<g transform="scale({s} 1)"><path d="M0 26Q-10 10 -13 -10M3 22Q-2 4 -3 -18M7 22Q8 4 8 -18M11 26Q18 12 20 -6M0 30Q-12 26 -20 16" fill="none" stroke="#b3ab9c" stroke-width="5.500" stroke-linecap="round"/><path d="M-2 24Q6 16 13 24L11 60H0Z" fill="#b3ab9c"/><path d="M-13 -10l-2 -11l5 9ZM-3 -18l0 -12l4 11ZM8 -18l2 -12l2 12ZM20 -6l5 -10l-1 12ZM-20 16l-8 -6l5 8Z" fill="#2a2428"/></g>'
GUESTS={
 'vampire':'<g transform="translate(650 262)"><path d="M-84 200Q-84 78 -36 52L0 70L36 52Q84 78 84 200Z" fill="#0b090c"/><path d="M-66 84L-46 14L-10 62ZM66 84L46 14L10 62Z" fill="#5a1a1e"/><path d="M-33 -12L-42 -24L-31 -26ZM33 -12L42 -24L31 -26Z" fill="#a39c8e"/><path d="M-31 -30Q-33 18 -12 44Q0 54 12 44Q33 18 31 -30Q22 -54 0 -54T-31 -30Z" fill="#beb7a8"/><path d="M8 -52Q28 -48 31 -30Q33 18 12 44Q6 49 2 50Q24 8 8 -52Z" fill="#8f887a"/><path d="M-34 -18Q-38 -66 0 -68Q38 -66 34 -18Q27 -42 15 -43Q6 -43 0 -24Q-6 -43 -15 -43Q-27 -42 -34 -18Z" fill="#0b090c"/><path d="M-26 -14L-6 -6L-8 4Q-20 8 -26 -14ZM26 -14L6 -6L8 4Q20 8 26 -14Z" fill="#2a2023"/><g data-pupils="1"><circle cx="-14" cy="-3" r="4" fill="#c9392f"/><circle cx="14" cy="-3" r="4" fill="#c9392f"/><circle cx="-14" cy="-3" r="1.600" fill="#f5e6bc"/><circle cx="14" cy="-3" r="1.600" fill="#f5e6bc"/></g><path d="M-3 6L-5 18H5L3 6" fill="#8f887a"/><path d="M-14 28Q0 22 14 28Q0 36 -14 28Z" fill="#3d1013"/><path d="M-8 27L-6 37L-3 27ZM8 27L6 37L3 27Z" fill="#efe6d4"/></g><g data-knuckle="1"><g transform="translate(604 344)">'+claw(1)+'</g></g><g transform="translate(700 352)">'+claw(-1)+'</g>',
 'ghoul':'<g transform="translate(706 270)"><path d="M-40 190Q-44 70 -16 48H16Q44 70 40 190Z" fill="#17161a"/><path d="M-36 -18Q-36 -62 0 -62T36 -18Q36 8 24 22Q22 58 0 60Q-22 58 -24 22Q-36 8 -36 -18Z" fill="#a3a592"/><path d="M8 -61Q36 -56 36 -18Q36 8 24 22Q22 58 2 60Q34 6 8 -61Z" fill="#74776a"/><path d="M-28 -14Q-26 -28 -14 -26T-4 -8Q-8 4 -18 2T-28 -14ZM28 -14Q26 -28 14 -26T4 -8Q8 4 18 2T28 -14Z" fill="#0b090c"/><g data-pupils="1"><circle cx="-16" cy="-11" r="2.500" fill="#e8d9a8"/><circle cx="16" cy="-11" r="2.500" fill="#e8d9a8"/></g><path d="M-4 8L0 2L4 8L2 14H-2Z" fill="#2a2a26"/><path d="M-14 28Q0 18 14 28Q16 52 0 54Q-16 52 -14 28Z" fill="#0b090c"/><path d="M-10 27v6M-4 24v6M3 24v6M9 27v6M-6 51v-5M2 52v-5" stroke="#cfc8ae" stroke-width="2.500"/><path d="M-30 -40Q-50 -10 -44 40M-22 -54Q-44 -30 -50 10M30 -40Q48 -10 44 40M22 -54Q46 -34 50 4" fill="none" stroke="#24222a" stroke-width="2.500"/></g><g data-knuckle="1"><g transform="translate(640 330)">'+claw(1)+'</g></g>',
 'eyes':'<g transform="translate(652 300)"><path d="M-70 160Q-76 -10 0 -44Q76 -10 70 160Z" fill="#0b0a0e"/><g data-pupils="1"><path d="M-34 4Q-22 -10 -10 6Q-22 12 -34 4ZM34 4Q22 -10 10 6Q22 12 34 4Z" fill="#d9a441"/><path d="M-22 -4V10M22 -4V10" stroke="#0b0a0e" stroke-width="3.500"/></g></g>'}
a=win.index('<g fill="none" stroke="#3a343a" stroke-width="9">');BARS=win[a:win.index('<path d="M566 440')]
GOTHCSS='''@keyframes puff{0%{transform:translate(0,0) scale(.4);opacity:0}20%{opacity:.55}100%{transform:translate(12px,-112px) scale(2.5);opacity:0}}
@keyframes mote{0%{transform:translate(0,0);opacity:0}15%{opacity:.7}50%{transform:translate(34px,-70px);opacity:.35}85%{opacity:.6}100%{transform:translate(-12px,-150px);opacity:0}}
@keyframes lids{0%{opacity:0}92%{opacity:1}95%{opacity:0}97%{opacity:1}100%{opacity:0}}
@keyframes peek{0%{transform:translate(0,0)}40%{transform:translate(2.5px,0)}55%{transform:translate(-2.5px,0)}70%{transform:translate(0,1.5px)}}
.lids{opacity:0;animation:lids 7s steps(1) infinite;animation-play-state:var(--calm,running)}.peek{animation:peek 9s steps(1) infinite;animation-play-state:var(--calm,running)}
'''
def gothdefs(ns):
    s=''.join(f'<g id="{ns}d-{k}">'+v[2].replace('opacity="{{i.flame}}"','style="opacity: var(--f, 1)"')+'</g>' for k,v in DEC.items())
    return close(s+''.join(f'<g id="{ns}h-{k}">{v}</g>' for k,v in HANGART.items())+f'<g id="{ns}bars">{BARS}</g>')
def guests(ns):
    g=''.join(f'<g data-guest="{k}" style="visibility: hidden">{v}</g>' for k,v in GUESTS.items())
    return close(f'<svg data-glass="1" aria-hidden="true" width="968" height="848" viewBox="0 0 968 848" style="{{{{bay}}}}"><g clip-path="url(#{ns}win)">{g}</g><g data-bars="1"><use href="#{ns}bars"/></g></svg>')
def bats(): return close(''.join('<svg data-bat="1" aria-hidden="true" viewBox="0 0 80 40" width="80" height="40" style="position: absolute; left: 0; top: 0; overflow: visible; visibility: hidden">'+BAT+'</svg>' for _ in range(3)))
