// Runs the checks, three at a time. Exits with 1 if any of them fails.
const {spawn}=require('child_process'),path=require('path');
const names={multi:'Shopping, from menu to order',member:'Sign in, vouchers, clear all',about:'Cat profiles and joining',season:'Seasonal drinks on five dates',server:'Server: sign-in, saving, bad data, pictures',found:'Bugs found by testers stay fixed',admin:'Owner edits the shop in the admin page',bits:'Background drawings stay off the text',db:'Database design: same content back, wrong data refused'};
const one=n=>new Promise(done=>{let out='';const c=spawn(process.execPath,[path.join(__dirname,n+'.js')]);c.stdout.on('data',d=>out+=d);c.stderr.on('data',d=>out+=d);
 c.on('close',code=>{const bad=out.split('\n').filter(l=>/FAIL|ERR|STOP|CON |Error/.test(l)),ok=!code&&!bad.length&&!!out.trim();console.log((ok?'pass  ':'FAIL  ')+names[n]);if(!ok)console.log(bad.join('\n')||out||'no output');done(ok)})});
const left=Object.keys(names),results=[],worker=async()=>{while(left.length)results.push(await one(left.shift()))};
Promise.all([worker(),worker(),worker()]).then(()=>process.exit(results.every(Boolean)?0:1));
