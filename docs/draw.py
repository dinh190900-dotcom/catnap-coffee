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

# 4. the database
def tab(x,y,w,t,rows,c):
    h=34+len(rows)*20+8
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="10" fill="#fff" stroke="{INK}" stroke-width="1.4"/><path d="M{x} {y+30}V{y+10}q0-10 10-10H{x+w-10}q10 0 10 10v20Z" fill="{c}" stroke="{INK}" stroke-width="1.4"/><text x="{x+12}" y="{y+21}" font-size="15" font-weight="600">{t}</text>'+''.join(f'<text x="{x+12}" y="{y+50+i*20}" font-size="13.5" fill="{SOFT}">{esc(r)}</text>' for i,r in enumerate(rows))
B,G,R,Y='#cfe6f7','#d9e8d3','#f8d9d6','#f6e7bd'
line=lambda d:f'<path d="{d}" fill="none" stroke="{INK}" stroke-width="1.6" marker-end="url(#a)"/>'
save('database',1100,1060,'Twenty-three tables in three groups: what the owner edits, members and orders, and running the shop. Arrows point to the table a row belongs to.',
 band(20,20,1060,480,'What the owner edits','#f5f9fc')
 +tab(40,70,220,'dishes',('id','name, text, section','price_cents','loved, visible, position','version, deleted_at'),G)+tab(40,265,220,'dish_ingredients',('dish, position','amount, name'),G)+tab(40,385,220,'dish_steps',('dish, position','text'),G)
 +tab(300,70,220,'products',('id','name, text, price_cents','choice_title, extra_title','visible, position','version, deleted_at'),R)+tab(300,265,220,'product_options',('product, choice or extra','name, price_cents'),R)+tab(300,385,220,'product_facts',('product, position','label, text'),R)
 +tab(560,70,220,'cats',('id','name, job, line','breed, age, loves','position','version, deleted_at'),Y)+tab(560,265,220,'cat_notes',('cat, position','text'),Y)+tab(560,385,220,'cat_photos',('cat, position 0 to 2','picture, text'),Y)
 +tab(840,70,220,'shop (one row)',('season','fee_cents, free_from_cents','two pictures','version'),B)+tab(840,222,220,'page_texts',('key, value',),B)+tab(840,300,220,'opening_hours, story',('position, words',),B)+tab(840,385,220,'images',('id = start of SHA-256','type, bytes'),B)
 +line('M150 265V216')+line('M410 265V216')+line('M670 265V216')
 +''.join(line(f'M{x} 427H{x-16}V150H{x-4}') for x in(40,300,560))
 +line('M780 427H836')+f'<text x="1060" y="484" text-anchor="end" font-size="13" fill="{SOFT}">Dishes, products, cats and shop point here too.</text>'
 +band(20,520,1060,320,'Members, vouchers and orders','#f7f9f4')
 +tab(40,570,200,'members',('id','email (one member each)','name','favourite_cat'),G)+tab(310,570,220,'orders',('id, member','request_id (no doubles)','name, address, phone','items − discount + delivery','= total_cents','status, created_at'),R)+tab(600,570,220,'order_items',('order, position','product','name, options, unit_cents','(copied on the day)','quantity 1 to 10'),R)+tab(880,570,180,'vouchers',('code','percent, amount','or delivery','min_cents','starts_on, ends_on'),Y)
 +tab(600,745,220,'voucher_uses',('one use for each','member and voucher'),Y)
 +line('M310 630H244')+line('M600 630H534')+line('M600 768H420V736')+line('M820 790H970V716')+line('M600 800H140V696')
 +band(20,860,1060,180,'Running the shop','#faf7ef')
 +tab(40,910,200,'admins',('id, name','password_hash'),Y)+tab(310,910,220,'sessions',('token_hash, admin','expires_at'),Y)+tab(600,910,220,'change_log',('admin, at, action','thing, before, after'),Y)+tab(880,910,180,'login_tries',('visitor','tries, until'),Y)
 +line('M310 950H244')+line('M600 975H565V1005H200V996'))
# 5. where it would run
save('deploy',1000,560,'The proposed free setup: Cloudflare serves the files, a small Worker handles changes, and D1 keeps the data. GitHub tests and sends each version.',
 band(20,20,220,400,'People','#f5f9fc')+band(290,20,690,400,'Cloudflare, free plan','#faf7ef')
 +box(40,90,180,90,'Visitor',('shop',),B)+box(40,270,180,90,'Owner',('admin, password',),B)
 +box(320,75,230,110,'Static files',('pages, fonts, two photos','free, no daily limit'),'#fff')+box(320,255,230,130,'Worker',('checks, sign-in, orders','100,000 requests a day','10 ms of work each'),'#fff')
 +box(700,240,230,160,'D1 database',('23 tables, pictures inside','500 MB','5 million rows read a day','go back up to 7 days'),'#fff')
 +arrow('M220 125H316','opens',268,115)+arrow('M220 160C275 160 268 285 316 285','menu, order',284,218,a='start')+arrow('M220 330H316','edits',268,350)+arrow('M550 320H696','',0,0,both=True)+f'<text x="623" y="310" text-anchor="middle" font-size="14.5">SQL</text>'
 +box(40,455,180,75,'GitHub',('code, main branch',),G)+box(320,455,230,75,'GitHub Actions',('all checks, then send',),G)+box(700,455,230,75,'Weekly copy',('a file kept off Cloudflare',),G)
 +arrow('M220 492H316')+arrow('M435 455V389','if checks pass',447,440,a='start')+arrow('M815 400V451','export',827,440,a='start'))
