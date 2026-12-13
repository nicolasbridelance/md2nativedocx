// node cdp.mjs <port> <file.js | -e code>  : evaluates an async body in the pane page
import { readFileSync } from 'node:fs';
const [port, a, b] = process.argv.slice(2);
const code = a === '-e' ? b : readFileSync(a, 'utf8');
const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
const t = list.find((x) => x.type==='page' && x.url.includes('/word/pane.html')) ?? list.find((x)=>x.url.includes('pane.html'));
if (!t) { console.log('no pane', list.map((x)=>x.type+' '+x.url)); process.exit(1); }
const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r)=>ws.onopen=r);
let id=0; const p=new Map(); ws.onmessage=(e)=>{const m=JSON.parse(e.data); if(p.has(m.id)){p.get(m.id)(m);p.delete(m.id)}};
const send=(method,params={})=>new Promise((r)=>{p.set(++id,r);ws.send(JSON.stringify({id,method,params}))});
setTimeout(()=>{console.log('TIMEOUT');process.exit(2)},90000);
const r=await send('Runtime.evaluate',{expression:`(async()=>{${code}\n})()`,awaitPromise:true,returnByValue:true,userGesture:true});
if(r.result?.exceptionDetails) console.log('EXC', JSON.stringify(r.result.exceptionDetails.exception?.description ?? r.result.exceptionDetails));
else console.log(typeof r.result.result.value==='string'?r.result.result.value:JSON.stringify(r.result.result.value,null,1));
process.exit(0);
