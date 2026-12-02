import math
def pts(n,r1,r2):
    return ' '.join(f'{100+(r1 if i%2==0 else r2)*math.cos(math.pi*i/n):.1f},{100+(r1 if i%2==0 else r2)*math.sin(math.pi*i/n):.1f}' for i in range(2*n))
leaves=''
for side in (1,-1):
    for k in range(7):
        a=math.radians(90+side*(28+k*21)); x=100+58*math.cos(a); y=100+58*math.sin(a)
        leaves+=f'<ellipse cx="{x:.1f}" cy="{y:.1f}" rx="10" ry="4.2" transform="rotate({math.degrees(a)+90+side*25:.0f} {x:.1f} {y:.1f})"/>'
svg=f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 244">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff3b0"/><stop offset=".45" stop-color="#f4bc2c"/><stop offset="1" stop-color="#a86a05"/></linearGradient>
<radialGradient id="e" cx=".38" cy=".3" r=".8"><stop offset="0" stop-color="#39b56a"/><stop offset="1" stop-color="#0d4f2b"/></radialGradient></defs>
<path d="M62 150L38 236l28-14 18 20 20-80z" fill="#c8372d"/><path d="M138 150l24 86-28-14-18 20-20-80z" fill="#a92b23"/>
<polygon points="{pts(24,97,87)}" fill="url(#g)" stroke="#8a5503" stroke-width="2" stroke-linejoin="round"/>
<circle cx="100" cy="100" r="79" fill="url(#g)" stroke="#8a5503" stroke-width="2"/>
<circle cx="100" cy="100" r="70" fill="url(#e)" stroke="#fff3b0" stroke-width="3"/>
<g fill="url(#g)">{leaves}</g>
<text x="100" y="119" text-anchor="middle" font-family="Lalezar,Arial Black,sans-serif" font-size="56" fill="#fff6d0" stroke="#0a3a20" stroke-width="5" paint-order="stroke">250</text>
</svg>'''
open('art/medal.svg','w',encoding='utf-8').write(svg)
p='zariba-cards.html';s=open(p,encoding='utf-8').read()
cards=[('rooster',10,'الديك'),('goose',40,'الوزة'),('cat',90,'القطة'),('dog',160,'الكلب'),('sheep',250,'الخروف'),('goat',350,'المعزة'),('donkey',500,'الحمار'),('pig',650,'الخنزير'),('cow',800,'البقرة'),('horse',1000,'الحصان')]
inline=svg.replace('<svg ','<svg class="medal" role="img" aria-label="ميدالية 250" ')
items=''
for i,(f,v,n) in enumerate(cards):
    one=inline.replace('id="g"',f'id="g{i}"').replace('id="e"',f'id="e{i}"').replace('url(#g)',f'url(#g{i})').replace('url(#e)',f'url(#e{i})')
    items+=f'<figure><div class="card"><img src="art/{f}.webp" alt="سلالة {n}"><b>{v}</b>{one}</div><figcaption>سلالة {n}</figcaption></figure>'
s=s.replace('<main>','<main><h2>كروت السلالة</h2>'+items+'<h2>باقي الكروت</h2>',1)
s=s.replace('</style>','h2{grid-column:1/-1;font-weight:400;font-size:28px}.medal{position:absolute;left:6%;bottom:3%;width:42%;filter:drop-shadow(0 4px 6px var(--shade))}</style>')
open(p,'w',encoding='utf-8').write(s)
