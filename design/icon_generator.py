import math,sys
# Juratower-Icon: drei abgerundete Etagen, isometrisch, in den Farben der Rechtsgebiete.
W=1024; X0=100; S=824; R=185.4           # macOS-Raster (Big Sur): 824er Fläche, Radius ~185
cx=512
def diamond(cx,cy,w,h,r):
    # Raute mit abgerundeten Ecken (r = Anteil der Kante, 0..0.5)
    P=[(cx,cy-h),(cx+w,cy),(cx,cy+h),(cx-w,cy)]
    d=''
    for i in range(4):
        a=P[i-1];b=P[i];c=P[(i+1)%4]
        p1=(b[0]+(a[0]-b[0])*r,b[1]+(a[1]-b[1])*r); p2=(b[0]+(c[0]-b[0])*r,b[1]+(c[1]-b[1])*r)
        d+=('M' if i==0 else 'L')+f'{p1[0]:.1f},{p1[1]:.1f} Q{b[0]:.1f},{b[1]:.1f} {p2[0]:.1f},{p2[1]:.1f} '
    return d+'Z'
def slab(cy,top,left,right,hi,name,w=262,ratio=0.58,t=58,r=0.2):
    h=w*ratio;out=[]
    out.append(f'<linearGradient id="s{name}" gradientUnits="userSpaceOnUse" x1="{cx-w}" y1="0" x2="{cx+w}" y2="0"><stop offset="0" stop-color="{left}"/><stop offset=".5" stop-color="{left}"/><stop offset=".5" stop-color="{right}"/><stop offset="1" stop-color="{right}"/></linearGradient>')
    out.append(f'<linearGradient id="t{name}" gradientUnits="userSpaceOnUse" x1="0" y1="{cy-h}" x2="0" y2="{cy+h}"><stop offset="0" stop-color="{hi}"/><stop offset="1" stop-color="{top}"/></linearGradient>')
    defs=''.join(out)
    g=[f'<path d="{diamond(cx,cy+t+14,w*1.02,h*1.02,r)}" fill="#000" opacity=".16" filter="url(#blur)"/>',f'<g opacity="{OP}">']
    for k in range(t,0,-STEP):
        g.append(f'<path d="{diamond(cx,cy+k,w,h,r)}" fill="url(#s{name})"/>')
    g.append(f'<path d="{diamond(cx,cy,w,h,r)}" fill="url(#t{name})"/>')
    # feine Lichtkante oben
    g.append(f'<path d="{diamond(cx,cy,w,h,r)}" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="3"/>')
    g.append('</g>')
    if name=='g' and KIND!='plain': g.append(gavel(cy,ratio) if KIND=='hammer' else para(cy,ratio))
    return defs,''.join(g)
KIND=sys.argv[1] if len(sys.argv)>1 else 'para'
OP=sys.argv[2] if len(sys.argv)>2 else '.9'
SPLASH=KIND=='splash'
STEP=3 if SPLASH else 1
if SPLASH: KIND='para'
def gavel(cy,ratio):
    # Richterhammer als flache Form: Kopf quer, Griff nach rechts unten, dann wie die Platte geneigt
    shape=('<rect x="-42" y="-74" width="84" height="148" rx="18"/>'
           '<rect x="-52" y="-84" width="104" height="30" rx="12"/>'
           '<rect x="-52" y="54" width="104" height="30" rx="12"/>'
           '<rect x="34" y="-17" width="150" height="34" rx="17"/>')
    tf=lambda dy:f'translate({cx},{cy+dy}) scale(1,{ratio}) rotate(38) scale(1.02) translate(-66,0)'
    return (f'<g transform="{tf(5)}" fill="#1f7d43" opacity=".55">{shape}</g>'
            f'<g transform="{tf(0)}" fill="#ffffff">{shape}</g>')
def para(cy,ratio):
    # Paragrafzeichen aus Geist, flach auf der grünen Fläche liegend (gleiche Neigung wie die Platte)
    (x0,y0,x1,y1),d=eval(open(__import__('os').path.join(__import__('os').path.dirname(__file__),'para.txt')).read())
    sc=225/(y1-y0);mx=(x0+x1)/2;my=(y0+y1)/2
    tf=lambda dy:f'translate({cx},{cy+dy}) scale(1,{ratio}) scale({sc:.4f},{-sc:.4f}) translate({-mx:.1f},{-my:.1f})'
    return (f'<g class="jt-para"><path d="{d}" transform="{tf(5)}" fill="#1f7d43" opacity=".55"/>'
            f'<path d="{d}" transform="{tf(0)}" fill="#ffffff"/></g>')
def bars(cy,w,h):
    # Kleine Säulen auf der grünen Fläche, steigend nach vorn. Ort auf der Platte (u,v in -1..1)
    P=lambda u,v,z=0:(cx+(u-v)*w/2, cy+(u+v)*h/2-z)
    poly=lambda pts,f:'<path d="M'+' L'.join(f'{x:.1f},{y:.1f}' for x,y in pts)+f'Z" fill="{f}"/>'
    # Reihe quer über die Mitte: (t,-t) liegt auf dem Bildschirm waagerecht
    out=[];b=.11
    for t,H in [(-.45,58),(-.15,92),(.15,128),(.45,170)]:
        uc,vc=t,-t+.08
        u0,u1,va,v1=uc-b,uc+b,vc-b,vc+b
        out.append(poly([P(u0,v1),P(u1,v1),P(u1,v1,H),P(u0,v1,H)],'#e6f2ea'))
        out.append(poly([P(u1,va),P(u1,v1),P(u1,v1,H),P(u1,va,H)],'#c3dccb'))
        out.append(poly([P(u0,va,H),P(u1,va,H),P(u1,v1,H),P(u0,v1,H)],'#ffffff'))
    return ''.join(out)
# Farben: Öffentliches Recht (blau) unten, Strafrecht (rot) Mitte, Zivilrecht (grün) oben
slabs=[(668,'#3b7bea','#2d63c4','#2452a6','#5c95f2','b'),
       (512,'#ee5048','#cc3d36','#ad2f2a','#f5716a','r'),
       (356,'#33b866','#279651','#1f7d43','#52cd80','g')]
defs=[];body=[]
for cy,top,l,rgt,hi,n in slabs:
    d,g=slab(cy-40,top,l,rgt,hi,n);defs.append(d);body.append(f'<g class="jt-slab jt-slab-{n}">{g}</g>' if SPLASH else g)
svg=f'''<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{W}" viewBox="0 0 {W} {W}">
<defs>
<linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#e9eaee"/></linearGradient>
<filter id="blur" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="16"/></filter>
<filter id="ishadow" x="-10%" y="-10%" width="120%" height="125%"><feGaussianBlur stdDeviation="10"/></filter>
<clipPath id="sq"><rect x="{X0}" y="{X0}" width="{S}" height="{S}" rx="{R}"/></clipPath>
{''.join(defs)}
</defs>
<rect x="{X0}" y="{X0+12}" width="{S}" height="{S}" rx="{R}" fill="#000" opacity=".28" filter="url(#ishadow)"/>
<rect x="{X0}" y="{X0}" width="{S}" height="{S}" rx="{R}" fill="url(#bg)"/>
<g clip-path="url(#sq)">{''.join(body)}</g>
<rect x="{X0+1}" y="{X0+1}" width="{S-2}" height="{S-2}" rx="{R-1}" fill="none" stroke="#000" stroke-opacity=".08" stroke-width="2"/>
</svg>'''
if SPLASH:
    # Startbildschirm: nur die Etagen, ohne Hintergrund, eindeutige IDs, Etagen einzeln animierbar
    import re
    inner=''.join(defs)
    svg=(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="230 140 564 780" class="jt-logo" aria-hidden="true">'
         f'<defs><filter id="blur" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="16"/></filter>{inner}</defs>'
         f'{"".join(body)}</svg>')
    svg=re.sub(r'id="([^"]+)"',r'id="jt-\1"',svg);svg=re.sub(r'url\(#([^)]+)\)',r'url(#jt-\1)',svg)
    open('splash-logo.svg','w').write(svg)
else:
    open(f'icon_{KIND}.svg','w').write(svg)
