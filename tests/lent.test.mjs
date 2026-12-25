// Entre dans la gare avec quatre délais réseau, comme sur une vraie connexion. À lancer après `npm run build`.
import { spawn } from 'node:child_process'; import { chromium } from 'playwright-core';
const srv = spawn('node',['dist/server/index.js'],{env:{...process.env,PORT:'2594',KRIKAS_ESSAI:'1'},stdio:['ignore','pipe','inherit']}); await new Promise(r=>srv.stdout.on('data',r));
const b = await chromium.launch({executablePath:process.env.CHROME??'/usr/bin/google-chrome',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const clic=(p,t)=>p.evaluate(t=>{const x=[...document.querySelectorAll('button')].filter(b=>(b.innerText+(b.getAttribute('aria-label')??'')).includes(t)).at(-1); if(!x) throw new Error('absent '+t); x.click();},t);
let ko=0; for (const d of [0,80,250,900]) { const c=await b.newContext({viewport:{width:1366,height:608}}), p=await c.newPage(); p.on('pageerror',e=>console.log('ERR',e.message));
  await p.routeWebSocket(/.*/, ws=>{ const s=ws.connectToServer(); ws.onMessage(m=>setTimeout(()=>s.send(m),d)); s.onMessage(m=>setTimeout(()=>ws.send(m),d)); });
  await p.goto('http://localhost:2594/#debug'); await p.waitForSelector('.logo'); await p.evaluate(()=>{__s.set({settings:{...__s.get().settings,gfx:'eco'}});__g.quality()}); const vu=async(q)=>{ const ok=await p.waitForFunction(()=>__s.get().hud?.gare&&__s.get().hud?.me?.gare,null,{timeout:9000}).then(()=>1,()=>0); if(!ok) ko++; console.log(`délai ${d} ms, ${q} : ${ok?'gbakas là':'RIEN'}`); };
  await clic(p,'Entre amis'); await clic(p,'Créer'); await p.waitForSelector('.gare',{timeout:20000}); await vu('salon créé');
  await clic(p,'Mon perso'); await p.waitForTimeout(d*2+300); await clic(p,'C’est bon'); await vu('retour de Mon perso'); await clic(p,'Quitter le salon'); await p.waitForTimeout(400); await clic(p,'Jouer en ligne'); await p.waitForSelector('.gare',{timeout:20000}); await vu('partie rapide'); await c.close(); }
await b.close(); srv.kill(); console.log(ko?`${ko} échecs`:'tout arrive'); process.exit(ko?1:0);
