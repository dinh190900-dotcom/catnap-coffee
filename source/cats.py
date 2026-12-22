# cat profiles: three drawn "photos" each, facts and notes for visitors
import re
def make(g,bodies):
    head,st,I,tb,td,gb,gd,cw,berry=[g[k] for k in('head','st','I','tb','td','gb','gd','cw','berry')]
    face_=lambda c,m='#fff6e9':f'<ellipse cx="0" cy="11" rx="10" ry="7.500" fill="{m}"/>'
    str_=lambda d:st('M-6-13v7M0-14v8M6-13v7',d,2.400)
    patch=f'<path d="M-24-24H-3Q-4-2-22 4Z" fill="#6b5c50"/><path d="M24-24H4Q4-3 24 3Z" fill="{gb}"/>'
    # coat, stripe, belly, ear, face marks
    COAT=dict(Miso=(tb,td,'#efe6d8','#e3b9a6',str_(td)+st('M-20 3l6 1M20 3l-6 1',td,2.400)+face_(tb,'#efe6d8')),Peach=(gb,gd,'#fff6e9','#f6cdb0',str_(gd)+face_(gb)),Clover=(cw,None,cw,'#f3c6b8',patch),
      Ash=('#aeb6ba',None,'#dfe3e4','#d9b9b0',face_(0,'#dfe3e4')),Sugar=('#fdf9f2',None,'#fdf9f2','#f6cdb0',''),Bean=('#a98468','#8d6a50','#e9d8c4','#c99f8a',str_('#8d6a50')+face_(0,'#e9d8c4')))
    n=[40]
    def h(name,x,y,k,a=0):
        n[0]+=1;c=COAT[name];return f'<g transform="translate({x} {y}) scale({k})">{head(0,0,a,c[0],c[3],c[4],n[0])}</g>'
    def sit(name):
        c,d,b,_,_=COAT[name];n[0]+=1;i=n[0];body='M58 188C46 150 66 106 100 106 134 106 154 150 142 188Z'
        m=f'<ellipse cx="100" cy="150" rx="21" ry="34" fill="{b}"/>'
        if d:m+=st('M56 140q12 1 17 8M52 160q13 1 18 7M144 140q-12 1-17 8M148 160q-13 1-18 7',d,4)
        if name=='Clover':m=f'<path d="M50 190C46 130 80 100 96 112 92 140 84 170 78 190Z" fill="#6b5c50"/><path d="M112 104C150 110 150 150 142 164 124 166 110 140 112 104Z" fill="{gb}"/>'
        tc='#6b5c50' if name=='Clover' else c;t='M136 180C166 186 176 166 166 146'
        return f'<path d="{t}" fill="none" stroke="{I}" stroke-width="15" stroke-linecap="round"/><path d="{t}" fill="none" stroke="{tc}" stroke-width="12.400" stroke-linecap="round"/><clipPath id="b{i}"><path d="{body}"/></clipPath><path d="{body}" fill="{c}"/><g clip-path="url(#b{i})">{m}</g><path d="{body}" fill="none" stroke="{I}" stroke-width="1.500"/>'+''.join(f'<path d="M{x-13} 189q0-14 13-14t13 14Z" fill="{b}" stroke="{I}" stroke-width="1.400" stroke-linejoin="round"/><path d="M{x-4} 187v-4M{x+4} 187v-4" stroke="{I}" stroke-linecap="round"/>' for x in(84,116))+h(name,100,84,1.750)
    lie=lambda name:re.sub(r'<svg class="cat"[^>]*>','<svg x="14" y="93" width="172" height="81.300" viewBox="0 0 220 104">',bodies[name])
    plank='<path d="M0 149.300H200V166H0Z" fill="#dbb286"/><path d="M0 162H200V166H0Z" fill="#b98654"/>'
    cup=lambda x,y,c:f'<path d="M{x} {y}h26v16q0 8-8 8h-10q-8 0-8-8Z" fill="{c}" stroke="{I}" stroke-width="1.200"/><path d="M{x+26} {y+4}q10 0 8 8-2 6-9 5" fill="none" stroke="{I}" stroke-width="1.500"/>'
    bell=lambda x,y,k=1:f'<g transform="translate({x} {y}) scale({k})" stroke="{I}" stroke-width="1.200"><path d="M-15 0C-15-18 15-18 15 0Z" fill="#e9c46a"/><rect x="-18" y="0" width="36" height="5" rx="2" fill="#a87546"/><circle cx="0" cy="-15" r="3" fill="#e9c46a"/></g>'
    box=lambda x,y,k=1:f'<g transform="translate({x} {y}) scale({k})" stroke="{I}" stroke-width="1.300" stroke-linejoin="round"><path d="M-20-24H20V0H-20Z" fill="#dcb482"/><path d="M-20-24L-14-32H14L20-24Z" fill="#e8c79b"/><path d="M-4-32h8V0h-8Z" fill="#f0dab6" stroke="none"/></g>'
    WALL=dict(
     Miso='<rect width="200" height="200" fill="#f6eedf"/>'+f'<rect x="26" y="14" width="148" height="136" fill="#cfe3ee" stroke="{I}" stroke-width="1.200"/><path d="M100 14V150M26 78H174" stroke="#fff" stroke-width="7"/><path d="M46 30l-3 9M70 48l-3 9M126 34l-3 9M154 52l-3 9M52 92l-3 9M148 94l-3 9M84 28l-3 9" stroke="#8fb4cb" stroke-width="2" stroke-linecap="round"/>'+plank+'<path d="M0 166H200V200H0Z" fill="#ece1cd"/>',
     Peach='<rect width="200" height="200" fill="#fbe9c4"/><path d="M30 0H110L190 200H70Z" fill="#fff6da"/>'+f'<rect x="8" y="148" width="184" height="38" rx="18" fill="#e9a29d" stroke="{I}" stroke-width="1.300"/><path d="M22 160q78 10 156 0" fill="none" stroke="#cf7f79"/>',
     Clover='<rect width="200" height="200" fill="#e3ecdf"/>'+f'<rect x="28" y="22" width="80" height="44" rx="5" fill="#fffdf8" stroke="{I}" stroke-width="1.200"/><path d="M42 38h52M52 50h32" stroke="#a89a88" stroke-width="2.500" stroke-linecap="round"/>'+bell(158,142)+plank+'<path d="M0 166H200V200H0Z" fill="#c9d8c2"/>',
     Ash='<rect width="200" height="200" fill="#dfe9f1"/>',
     Sugar='<rect width="200" height="200" fill="#4a5d76"/><circle cx="148" cy="42" r="19" fill="#fbf0c9"/><circle cx="140" cy="37" r="16" fill="#4a5d76"/>'+''.join(f'<circle cx="{x}" cy="{y}" r="1.700" fill="#fbf0c9"/>' for x,y in((30,30),(62,54),(92,24),(118,72),(24,80),(176,84),(74,86)))+f'<path d="M0 150Q100 140 200 150V200H0Z" fill="#b5cfe2" stroke="{I}" stroke-width="1.200"/><path d="M0 170q100-10 200 0M0 186q100-10 200 0" stroke="#8fb0c9" fill="none"/>',
     Bean='<rect width="200" height="200" fill="#f3e2cf"/><path d="M20 62H180V70H20Z" fill="#c4935f"/>'+cup(34,38,'#f8f2e4')+cup(84,38,'#a9c6da')+cup(134,38,'#e9b1ad')+plank+'<path d="M0 166H200V200H0Z" fill="#e6cfb4"/>')
    front=dict(Ash=f'<path d="M22 138H178V196H22Z" fill="#dcb482" stroke="{I}" stroke-width="1.400"/><path d="M22 138L8 156 22 162ZM178 138L192 156 178 162Z" fill="#e8c79b" stroke="{I}" stroke-width="1.200" stroke-linejoin="round"/><path d="M90 138h20v58h-20Z" fill="#f0dab6"/>')
    SIT=dict(Miso=('#dcebd5',f'<path d="M200 44Q170 40 150 52" fill="none" stroke="#8a6a4a" stroke-width="4" stroke-linecap="round"/><path d="M152 46q-2-16 14-16 10 0 12 10l7 2-7 4q-3 10-13 9-8 0-13-9Z" fill="#8fb0c9" stroke="{I}" stroke-width="1.200" stroke-linejoin="round" transform="rotate(180 166 42) scale(1 -1) translate(0 -84)"/><circle cx="160" cy="37" r="1.700" fill="{I}"/>'),
     Peach=('#fdeeed',f'<path d="M20 172q18-16 34 0-16 16-34 0Z" fill="#8fb0c9" stroke="{I}" stroke-width="1.200"/><path d="M20 172L8 163v18Z" fill="#8fb0c9" stroke="{I}" stroke-width="1.200" stroke-linejoin="round"/><circle cx="45" cy="169" r="1.700" fill="{I}"/><path d="M30 164v16M37 163v18" stroke="#6f93ae"/>'),
     Clover=('#fdf6e4',bell(34,182,1.250)),Ash=('#f0f6ed',box(32,188,1.050)),
     Sugar=('#eaf4fc',f'<path d="M22 188L38 128" stroke="#a87546" stroke-width="3" stroke-linecap="round"/><path d="M38 128C24 120 26 98 40 92 52 104 50 120 38 128Z" fill="#e98783" stroke="{I}" stroke-width="1.200"/><path d="M38 128Q38 110 40 98" stroke="{I}" fill="none"/>'),
     Bean=('#f0f6ed',f'<path d="M18 146H48L45 188H21Z" fill="#fffaf1" stroke="{I}" stroke-width="1.300"/><path d="M18 146H48L47 156H19Z" fill="#dbe8ee"/><path d="M18 146H48L45 188H21Z" fill="none" stroke="{I}" stroke-width="1.300"/>'))
    CLOSE=dict(Miso='#e7d9c0',Peach='#fbe0b8',Clover='#dfeada',Ash='#d5e2ec',Sugar='#f6d9d6',Bean='#ead5bd')
    fr=lambda x,cls='':f'<svg viewBox="0 0 200 200" class="{cls}" aria-hidden="true"><clipPath id="f{x[0]}"><rect width="200" height="200"/></clipPath><g clip-path="url(#f{x[0]})">{x[1]}</g></svg>'
    def three(name):
        n[0]+=1;a=(n[0],WALL[name]+lie(name)+front.get(name,''))
        n[0]+=1;b=(n[0],f'<rect width="200" height="200" fill="{SIT[name][0]}"/><path d="M0 188H200V200H0Z" fill="#dbb286"/>'+SIT[name][1]+sit(name))
        n[0]+=1;c=(n[0],f'<rect width="200" height="200" fill="{CLOSE[name]}"/><path d="M36 200C36 150 164 150 164 200Z" fill="{COAT[name][0]}" stroke="{I}" stroke-width="1.600"/>'+h(name,100,112,4.100,-3))
        return fr(a),fr(b,'awake'),fr(c,'awake')
    INFO=dict(
     Miso=('Shorthair tabby','9 years',['Birds, rain and the warm end of the sill'],['on the sill','sees a bird','the serious face'],['Come from the front. A touch from behind makes him jump.','Leave the window closed, please.']),
     Peach=('European Shorthair, ginger','6 years',['Sun, chin rubs and the felt fish'],['a normal Tuesday','with the fish','just woke up'],['Chin and cheeks are fine. The tummy is not.','He may take your chair when you stand up.']),
     Clover=('Shorthair calico','7 years',['The bell on the counter, paper bags'],['front desk','waiting for the bell','she heard a bag'],['She hears little on her left side. Let her see your hand first.','If her tail flicks, give her a minute.']),
     Ash=('British Shorthair','5 years',['Boxes, and smaller boxes'],['checking a delivery','box approved','not impressed'],['He does not like being picked up.','Keep bags zipped, or he will be in yours.']),
     Sugar=('Khao Manee, from Thailand','4 years',['Quiet corners and the red feather'],['night shift','the feather','very shy'],['Please turn off your flash.','She is shy. Sit down and let her come to you.']),
     Bean=('Burmese mix','3 years',['Your milk, all of it'],['near the mugs','not his glass','asking nicely'],['Keep a hand over your cup.','Please don’t feed him. Milk upsets his stomach.']))
    tiny={k:f'<svg viewBox="-24 -25 48 44" aria-hidden="true">{h(k,0,0,1)}</svg>' for k in COAT}
    return {k:dict(b=v[0],a=v[1],l=v[2][0],c=v[3],n=v[4],p=three(k)) for k,v in INFO.items()},tiny
