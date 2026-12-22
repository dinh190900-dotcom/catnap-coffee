// Checks content sent by the admin page and returns a clean copy.
// Anything not listed here is dropped, so the file on disk always has a known shape.
const SECTIONS=['coffee','tea','food','winter','spring','summer','autumn'],SEASONS=['auto','christmas','winter','spring','summer','autumn'];
class Bad extends Error{}
const text=(v,name,max=200,need=true)=>{if(typeof v!=='string')v='';v=v.replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g,'').trim();if(need&&!v.replace(/[\s\u200b-\u200f\u2060\ufeff]/g,''))throw new Bad(`${name} is empty.`);if(v.length>max)throw new Bad(`${name} is too long. Use up to ${max} characters.`);return v};
const num=(v,name,min,max)=>{if(typeof v!=='number'||!Number.isFinite(v)||v<min||v>max)throw new Bad(`${name} must be between ${min} and ${max}.`);return Math.round(v*100)/100};
const list=(v,name,min,max,f)=>{if(!Array.isArray(v))v=[];if(v.length<min)throw new Bad(`${name} needs at least ${min}.`);if(v.length>max)throw new Bad(`${name} can have up to ${max}.`);return v.map(f)};
const one=(v,name,all)=>{if(!all.includes(v))throw new Bad(`${name} is not one of the choices.`);return v};
const image=(v,name)=>{if(!v)return'';if(typeof v!=='string'||!/^uploads\/[a-f0-9]{32}\.(webp|png|jpg)$/.test(v))throw new Bad(`${name} is not an uploaded picture.`);return v};
const key=(v,name)=>{if(typeof v!=='string'||!/^[A-Za-z][A-Za-z0-9-]{0,40}$/.test(v)||v in{})throw new Bad(`${name} has a wrong id.`);return v};
const pair=(v,name,need=true)=>{const p=Array.isArray(v)?v:[];return[text(p[0],name,80,need),text(p[1],name,300)]};
const unique=(a,name)=>{if(new Set(a.map(x=>x.id)).size!==a.length)throw new Bad(`Two ${name} have the same id.`);return a};
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};

function check(c){
 c=obj(c);const s=obj(c.shop);
 const shop={season:one(s.season,'Season',SEASONS)};
 for(const[k,n,max]of[['heroTitle','Home title',50],['heroText','Home text',160],['goodsTitle','Store title',80],['goodsText','Store text on the home page',200],['visitTitle','Visit title',80],['visitText','Visit text',200],['address','Address',120],['town','Town',60],['catRules','Rules for the cats',400],['menuTitle','Menu title',80],['menuText','Menu text',160],['aboutTitle','About title',80],['aboutText','About text',300],['crewText','Text above the cats',200]])shop[k]=text(s[k],n,max);
 for(const k of['hero','room']){shop[k+'Image']=image(s[k+'Image'],'Photo');shop[k+'Alt']=text(s[k+'Alt'],'Photo description',300)}
 shop.fee=num(s.fee,'Delivery price',0,9999);shop.freeFrom=num(s.freeFrom,'Free delivery amount',0,9999);
 shop.hours=list(s.hours,'Opening hours',1,7,v=>pair(v,'Opening hours'));shop.story=list(s.story,'The story',1,8,v=>pair(v,'The story'));
 const menu=unique(list(c.menu,'The menu',1,120,v=>{v=obj(v);const n=text(v.name,'Name',60);return{id:key(v.id,n),name:n,text:text(v.text,n+': short text',80),section:one(v.section,n+': section',SECTIONS),price:num(v.price,n+': price',.01,9999),art:key(v.art,n),image:image(v.image,n+': picture'),loved:v.loved===true,show:v.show!==false,contains:list(v.contains,n+': what’s in it',1,12,x=>pair(x,n+': what’s in it',false)),steps:list(v.steps,n+': steps',0,8,x=>text(x,n+': step',300))}}),'dishes');
 const goods=unique(list(c.goods,'The store',1,60,v=>{v=obj(v);const n=text(v.name,'Name',60),o=obj(v.choice),e=obj(v.extra);
  const items=list(o.items,n+': choices',0,8,x=>[text(Array.isArray(x)?x[0]:'',n+': choice',40),num(Array.isArray(x)?x[1]:0,n+': choice price',.01,9999)]),more=list(e.items,n+': second choice',0,8,x=>text(x,n+': second choice',40));
  for(const a of[items.map(x=>x[0]),more])if(new Set(a).size!==a.length)throw new Bad(`${n}: two choices have the same name.`);
  if(more.length&&!items.length)throw new Bad(`${n}: fill in the first choice before the second.`);
  return{id:key(v.id,n),name:n,text:text(v.text,n+': short text',80),price:num(v.price,n+': price',.01,9999),art:key(v.art,n),image:image(v.image,n+': picture'),show:v.show!==false,facts:list(v.facts,n+': details',0,8,x=>pair(x,n+': details')),choice:{title:text(o.title,n+': name of the choice',30,items.length>0),items},extra:{title:text(e.title,n+': name of the second choice',30,more.length>0),items:more}}}),'products');
 const cats=unique(list(c.cats,'The cats',1,24,v=>{v=obj(v);const n=text(v.name,'Name',30);return{id:key(v.id,n),name:n,job:text(v.job,n+': job',40),line:text(v.line,n+': short text',80),breed:text(v.breed,n+': breed',60),age:text(v.age,n+': age',30),loves:text(v.loves,n+': loves',120),notes:list(v.notes,n+': notes for visitors',1,6,x=>text(x,n+': note',200)),art:key(v.art,n),image:image(v.image,n+': picture'),photos:list(v.photos,n+': photos',3,3,x=>{x=obj(x);return{image:image(x.image,n+': photo'),text:text(x.text,n+': words under the photo',40,false)}})}}),'cats');
 return{v:1,shop,menu,goods,cats};
}
module.exports={check,Bad};
