# Draws the three diagrams in this folder. Run: python3 docs/draw.py
import os
P=os.path.dirname(os.path.abspath(__file__));INK='#322b24';LEAF='#46613f';SOFT='#5a5148'
def esc(t):return t.replace('&','&amp;')
def box(x,y,w,h,title,lines=(),fill='#fff',size=17):
    o=f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="12" fill="{fill}" stroke="{INK}" stroke-width="1.4"/><text x="{x+w/2}" y="{y+29}" text-anchor="middle" font-size="{size}" font-weight="600">{esc(title)}</text>'
    return o+''.join(f'<text x="{x+w/2}" y="{y+53+i*21}" text-anchor="middle" font-size="14.5" fill="{SOFT}">{esc(l)}</text>' for i,l in enumerate(lines))
def arrow(d,label='',x=0,y=0,both=False,c=INK,a='middle'):
    return f'<path d="{d}" fill="none" stroke="{c}" stroke-width="1.7" marker-end="url(#a)"'+(' marker-start="url(#a)"' if both else '')+'/>'+(f'<text x="{x}" y="{y}" text-anchor="{a}" font-size="14.5" fill="{INK}">{esc(label)}</text>' if label else '')
def save(name,w,h,claim,body):
    t=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}" role="img" aria-label="{esc(claim)}" font-family="Be Vietnam Pro, Segoe UI, Helvetica, Arial, sans-serif" fill="{INK}"><defs><marker id="a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0 0L10 5 0 10Z" fill="{INK}"/></marker></defs><rect width="{w}" height="{h}" fill="#fff"/>{body}</svg>'
    open(f'{P}/{name}.svg','w',encoding='utf8').write(t)
band=lambda x,y,w,h,t,c:f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="18" fill="{c}"/><text x="{x+20}" y="{y+30}" font-size="16" font-weight="600">{t}</text>'
# 1. the system
save('system',1040,560,'The shop and the admin page both use one small server, which keeps the words and prices in one file and the pictures in one folder.',
 band(20,20,300,520,'In the browser','#eaf4fc')+band(420,20,300,520,'On the server','#f0f6ed')+band(820,20,200,520,'On disk','#fdf6e4')
 +box(45,70,250,150,'Shop',('Home, Menu, Store, About us','Basket and member card stay','in the visitor’s browser'))+box(45,345,250,150,'Admin',('Menu, Store, Cats, Pages','Picture upload','Preview before saving'))
 +box(445,70,250,150,'Page builder',('Puts the saved content','into the page, so it opens','with nothing to wait for'))+box(445,265,250,75,'Sign-in',('One owner, one password',))+box(445,385,250,110,'Checks',('Prices, empty names, ids,','picture type and size'))
 +box(840,95,160,100,'content.json',('words, prices,','order of items'),size=16)+box(840,240,160,80,'Last version',('kept for safety',),size=16)+box(840,400,160,80,'uploads',('pictures',),size=16)
 +arrow('M445 145H299','opens',372,135)+arrow('M295 370C350 370 380 302 441 302','password',328,316)+arrow('M295 430H441','save',370,420)+arrow('M295 470H441','upload',370,490)
 +arrow('M840 145H699','read',770,135)+arrow('M695 425C765 425 765 170 836 170','write',752,330,a='end')+arrow('M695 455H836','store',768,476)+arrow('M920 195V236','copy',930,221,a='start'))
# 2. the screens
W=lambda x,y,t,l,c:box(x,y,190,96,t,l,c)
save('screens',1040,600,'Visitors move between four pages with one basket. The owner has four lists and one preview.',
 band(20,20,1000,292,'Visitor','#f7f8f4')+W(45,70,'Home',('season drinks, goods,','hours'),'#eaf4fc')+W(300,70,'Menu',('season and everyday','drinks, food'),'#eaf4fc')+W(555,70,'Store',('six goods to','deliver'),'#fdeeed')+W(805,70,'About us',('story, cats,','join form'),'#f0f6ed')
 +W(300,195,'Recipe',('what’s in it,','how it is made'),'#fff')+W(555,195,'Basket',('voucher, delivery,','clear all, undo'),'#fff')+W(805,195,'Cat profile',('three photos,','notes for visitors'),'#fff')+W(45,195,'Member or guest',('card and','vouchers'),'#fff')
 +arrow('M395 166V191')+arrow('M650 166V191')+arrow('M900 166V191')+arrow('M140 166V191')+arrow('M235 243H265V298H525V243H551')
 +band(20,325,1000,255,'Owner','#f7f8f4')+W(45,415,'Sign in',('password',),'#fff')
 +''.join(box(300,y,190,42,t,(),'#fdf6e4',16) for y,t in((370,'Menu'),(420,'Store'),(470,'Cats'),(520,'Pages')))
 +W(555,415,'Edit form',('words, price,','picture, show or hide'),'#fff')+box(805,360,190,82,'Preview',('the shop with your draft',),'#fff')+box(805,475,190,82,'Saved',('visitors see it now',),'#fff')
 +arrow('M235 463H296')+arrow('M490 463H551','open',520,453)+arrow('M745 440L801 408')+arrow('M745 487L801 515'))
# 3. what is stored
def table(x,y,w,t,rows,c):
    h=44+len(rows)*25+8
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="12" fill="#fff" stroke="{INK}" stroke-width="1.4"/><path d="M{x} {y+38}V{y+12}q0-12 12-12H{x+w-12}q12 0 12 12v26Z" fill="{c}" stroke="{INK}" stroke-width="1.4"/><text x="{x+16}" y="{y+26}" font-size="17" font-weight="600">{t}</text>'+''.join(f'<text x="{x+16}" y="{y+63+i*25}" font-size="15" font-weight="500">{a}</text><text x="{x+w-16}" y="{y+63+i*25}" text-anchor="end" font-size="14.5" fill="{SOFT}">{esc(b)}</text>' for i,(a,b) in enumerate(rows))
save('data',1040,440,'One content file holds the shop’s own texts and three ordered lists: dishes, goods and cats.',
 table(20,20,235,'Shop',(('season','by date or chosen'),('titles, texts','each page'),('photos','home, room'),('hours','days, times'),('address','and town'),('delivery','price, free from'),('story','years')),'#eaf4fc')
 +table(282,20,235,'Menu',(('name, text','words'),('section','7 choices'),('price','dollars'),('picture','drawing or photo'),('contains','amount, ingredient'),('steps','up to 8'),('loved','yes or no'),('show','yes or no')),'#f0f6ed')
 +table(544,20,235,'Store',(('name, text','words'),('price','dollars'),('picture','drawing or photo'),('choice','name, own price'),('second choice','no extra cost'),('details','label, text'),('show','yes or no')),'#fdeeed')
 +table(806,20,214,'Cats',(('name, job','words'),('breed, age','words'),('loves','words'),('notes','for visitors'),('picture','badge'),('photos','three, with words')),'#fdf6e4')
 +f'<path d="M20 340H1020" stroke="#d9d4ca"/><text x="20" y="372" font-size="15.5" font-weight="600">Kept only in the visitor’s browser</text><text x="20" y="398" font-size="15" fill="{SOFT}">Basket: item, choices, how many. Member card: name, email, favourite cat, used vouchers.</text><text x="20" y="424" font-size="15" fill="{SOFT}">Orders are not sent or stored, because this is a practice shop.</text>')
