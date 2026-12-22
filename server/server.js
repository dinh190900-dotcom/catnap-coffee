// Catnap Coffee: a small server with no packages to install. Node.js 18 or newer.
//   ADMIN_PASSWORD="a long password" node server/server.js
const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const {check,Bad}=require('./check');
const ROOT=path.join(__dirname,'..'),DATA=process.env.DATA_DIR||path.join(__dirname,'data'),PORT=+(process.env.PORT||3000),HOST=process.env.HOST||'127.0.0.1';
const FILE=path.join(DATA,'content.json'),UP=path.join(DATA,'uploads');
const MAX_JSON=2e6,MAX_IMAGE=4e6,HOURS=8;
let PASS=process.env.ADMIN_PASSWORD||'';
if(PASS&&PASS.length<10){console.error('ADMIN_PASSWORD needs at least 10 characters.');process.exit(1)}
if(!PASS){PASS=crypto.randomBytes(9).toString('base64url');console.log(`No ADMIN_PASSWORD was set. For this run, use: ${PASS}`)}

// ---- content: one JSON file, always replaced whole, with the last version kept beside it
fs.mkdirSync(UP,{recursive:true});
const load=f=>{try{const c=JSON.parse(fs.readFileSync(f,'utf8'));return{...check(c),rev:Number.isInteger(c.rev)?c.rev:1}}catch(e){if(e.code!=='ENOENT')console.error(`${f} cannot be used: ${e.message}`);return null}};
const LAST=FILE+'.previous';
let content=load(FILE);
if(!content){
 // never write over a damaged file: move it aside, then go back to the last good version
 const had=fs.existsSync(FILE)||fs.existsSync(LAST);if(fs.existsSync(FILE))fs.renameSync(FILE,`${FILE}.damaged-${Date.now()}`);
 content=load(LAST);if(content){content.rev+=1000;console.error('The last good version is in use again.')} // a jump, so a window opened before the damage cannot save over newer work
 else if(had){console.error(`No saved version can be read. Look in ${DATA}. To begin again with the first content, start with an empty folder.`);process.exit(1)}
 else content=load(path.join(__dirname,'default.json'));
 write(content);
}
function write(c){const tmp=FILE+'.new';fs.writeFileSync(tmp,JSON.stringify(c,null,1));if(fs.existsSync(FILE))fs.copyFileSync(FILE,LAST);fs.renameSync(tmp,FILE)}

// ---- sign-in: one owner, one password, a cookie that scripts cannot read
const sessions=new Map(),tries=new Map();
const hash=s=>crypto.createHash('sha256').update(String(s)).digest();
const cookie=q=>(/(?:^|; )catnap=([a-f0-9]{64})/.exec(q.headers.cookie||'')||[])[1];
// behind a host's proxy, every visitor seems to come from the proxy, so read what it adds (TRUST_PROXY=1)
const PROXY=process.env.TRUST_PROXY==='1',lastOf=v=>String(v||'').split(',').pop().trim();
const from=q=>PROXY&&lastOf(q.headers['x-forwarded-for'])||q.socket.remoteAddress,hostOf=q=>PROXY&&lastOf(q.headers['x-forwarded-host']).replace(/:(443|80)$/,'')||q.headers.host;
const signedIn=q=>{const t=cookie(q),end=t&&sessions.get(t);if(!end)return false;if(end<Date.now()){sessions.delete(t);return false}return true};
const setCookie=(t,age,q)=>`catnap=${t}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${age}${process.env.HTTPS==='1'?'; Secure':''}`;

const TYPES={html:'text/html; charset=utf-8',woff2:'font/woff2',webp:'image/webp',png:'image/png',jpg:'image/jpeg'};
const FILES=['cafe.webp','room.webp','bellefair.woff2','bvp-400.woff2','bvp-500.woff2','bvp-600.woff2'];
const SAFE={'X-Content-Type-Options':'nosniff','X-Frame-Options':'SAMEORIGIN','Referrer-Policy':'same-origin','Content-Security-Policy':"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'self'"};
const send=(r,code,body,head={})=>{r.writeHead(code,{...SAFE,...head});r.end(body)};
const json=(r,code,o,head={})=>send(r,code,JSON.stringify(o),{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',...head});
const file=(r,p,cache)=>fs.readFile(p,(e,b)=>e?json(r,404,{error:'Not found.'}):send(r,200,b,{'Content-Type':TYPES[p.split('.').pop()],'Cache-Control':cache}));
const body=(q,max)=>new Promise((ok,no)=>{const a=[];let n=0,over=false;q.on('data',d=>{n+=d.length;if(n>max){over=true;a.length=0}else if(!over)a.push(d)});q.on('end',()=>over?no(Object.assign(new Bad('That is too big.'),{code:413})):ok(Buffer.concat(a)));q.on('error',no)});
// put the saved content into a page, so visitors see it at once
const page=(r,name)=>{const t=fs.readFileSync(path.join(ROOT,name),'utf8'),d=JSON.stringify(content).replace(/</g,'\\u003c');send(r,200,t.replace(/<script id="content" type="application\/json">.*?<\/script>/s,()=>`<script id="content" type="application/json" data-live="1">${d}</script>`),{'Content-Type':TYPES.html,'Cache-Control':'no-store'})};
const kind=b=>b.length>12&&b.toString('latin1',0,4)==='RIFF'&&b.toString('latin1',8,12)==='WEBP'?'webp':b.length>8&&b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))?'png':b.length>3&&b[0]===255&&b[1]===216&&b[2]===255?'jpg':'';

async function api(q,r,p){
 const on=(q.method==='HEAD'?'GET':q.method)+' '+p;
 if(on==='GET /api/content')return json(r,200,content);
 if(on==='GET /api/me')return json(r,200,{signedIn:signedIn(q)});
 // everything below changes something, so it must come from our own pages
 if(!on.startsWith('GET ')){let o='';try{o=new URL(q.headers.origin).host}catch{}if(o!==hostOf(q))return json(r,403,{error:'This request came from another site.'})}
 if(on==='POST /api/login'){
  for(const[k,v]of tries)if(v.until<Date.now())tries.delete(k);
  const who=from(q),t=tries.get(who)||{n:0,until:0};
  if(t.n>=5)return json(r,429,{error:'Too many tries. Wait a minute, then try again.'});
  t.n++;t.until=Date.now()+60e3;tries.set(who,t);
  let b={};try{b=JSON.parse(await body(q,2000))||{}}catch{}
  if(typeof b.password!=='string'||!crypto.timingSafeEqual(hash(b.password),hash(PASS)))return json(r,401,{error:'That password is not right.'});
  tries.delete(who);for(const[k,end]of sessions)if(end<Date.now())sessions.delete(k);
  const s=crypto.randomBytes(32).toString('hex');sessions.set(s,Date.now()+HOURS*36e5);return json(r,200,{ok:true},{'Set-Cookie':setCookie(s,HOURS*3600)});
 }
 if(on==='POST /api/logout'){sessions.delete(cookie(q));return json(r,200,{ok:true},{'Set-Cookie':setCookie('',0)})}
 if(!['PUT /api/content','POST /api/images'].includes(on))return json(r,404,{error:'Not found.'});
 if(!signedIn(q))return json(r,401,{error:'Please sign in again.'});
 if(on==='POST /api/images'){
  const b=await body(q,MAX_IMAGE),k=kind(b);if(!k)throw new Bad('Use a JPG, PNG or WebP picture.');
  const name=crypto.createHash('sha256').update(b).digest('hex').slice(0,32)+'.'+k;fs.writeFileSync(path.join(UP,name),b);return json(r,201,{image:'uploads/'+name});
 }
 let c;const raw=await body(q,MAX_JSON);try{c=JSON.parse(raw)}catch{throw new Bad('The content could not be read.')}
 const clean=check(c); // no waiting between this line and write(), so two saves cannot mix
 if(c.rev!==content.rev)return json(r,409,{error:'Someone saved another change first. Reload the page to see it.'});
 const next={...clean,rev:content.rev+1};write(next);content=next;return json(r,200,content);
}

const server=http.createServer(async(q,r)=>{
 try{
  const p=q.url.split(/[?#]/)[0];
  if(p.startsWith('/api/'))return await api(q,r,p);
  if(q.method!=='GET'&&q.method!=='HEAD')return json(r,405,{error:'Not allowed.'});
  if(p==='/'||p==='/index.html')return page(r,'index.html');
  if(p==='/admin'||p==='/admin.html')return page(r,'admin.html');
  if(FILES.includes(p.slice(1)))return file(r,path.join(ROOT,p.slice(1)),'public, max-age=86400');
  if(/^\/uploads\/[a-f0-9]{32}\.(webp|png|jpg)$/.test(p))return file(r,path.join(UP,path.basename(p)),'public, max-age=31536000, immutable');
  return json(r,404,{error:'Not found.'});
 }catch(e){
  if(r.headersSent)return r.end();
  if(e instanceof Bad)return json(r,e.code||400,{error:e.message});
  console.error(e);json(r,500,{error:'Something went wrong on the server. Nothing was changed.'});
 }
});
server.listen(PORT,HOST,()=>console.log(`Shop:  http://localhost:${server.address().port}/\nAdmin: http://localhost:${server.address().port}/admin`));
