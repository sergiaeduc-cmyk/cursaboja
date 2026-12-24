'use strict';
const http=require('node:http'),path=require('node:path'),fs=require('node:fs'),crypto=require('node:crypto'),E=require('./game.js');
const root=__dirname,rooms=new Map(),TTL=6*60*60*1000,MAX=120;
const token=()=>crypto.randomBytes(24).toString('hex');
const code=()=>Array.from(crypto.randomBytes(6),b=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b%32]).join('');
const json=(res,status,data)=>{const body=JSON.stringify(data);res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Content-Length':Buffer.byteLength(body),'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(body)};
function clean(){const now=Date.now();for(const [k,r] of rooms)if(now-r.touched>TTL)rooms.delete(k)}
function roomFor(q){const r=rooms.get(String(q.code||'').trim().toUpperCase());if(!r)throw Error('No trobo la sala. Comproveu el codi.');return r}
function auth(r,t){if(typeof t!=='string')throw Error('Sessió no vàlida.');if(t===r.host)return -1;const i=r.tokens.indexOf(t);if(i<0)throw Error('Sessió no vàlida. Torna a entrar.');return i}
function view(r,actor){return {ok:true,code:r.code,state:E.publicView(r.state,actor)}}
function dispatch(q){clean();if(!q||typeof q!=='object')throw Error('Petició no vàlida.');
 if(q.op==='create'){if(rooms.size>=MAX)throw Error('Hi ha massa sales actives. Torna-ho a provar.');let c;do{c=code()}while(rooms.has(c));const host=token(),r={code:c,host,tokens:[],state:E.newGame(),touched:Date.now()};rooms.set(c,r);return {...view(r,-1),token:host}}
 const r=roomFor(q);
 if(q.op==='join'){const i=E.addPlayer(r.state,q.name,true),t=token();r.tokens.push(t);r.state.rev++;r.touched=Date.now();return {...view(r,i),token:t}}
 const actor=auth(r,q.token);r.touched=Date.now();
 if(q.op==='state')return view(r,actor);
 if(q.op==='close'){if(actor!==-1)throw Error('Només la tele pot tancar la sala.');rooms.delete(r.code);return {ok:true}}
 if(q.op==='leave'){if(actor<0||r.state.phase!=='lobby')throw Error('Durant la cursa pots tornar a la mateixa plaça recarregant la pàgina.');r.state.players.splice(actor,1);r.tokens.splice(actor,1);r.state.rev++;return{ok:true}}
 if(q.op==='action'){
  if(!Number.isInteger(q.rev)||q.rev!==r.state.rev)return {...view(r,actor),stale:true};
  const action=String(q.action||''),data=q.data||{};
  if(action==='remove'&&actor===-1){const seat=Number(data.seat);E.act(r.state,actor,action,data);r.tokens.splice(seat,1)}
  else{E.act(r.state,actor,action,data);if(action==='add')r.tokens.push(null)}
  return view(r,actor)
 }
 throw Error('Acció no vàlida.')
}
const assets={'/':'index.html','/index.html':'index.html','/game.js':'game.js','/app.js':'app.js','/art.js':'art.js','/style.css':'style.css','/qr.js':'qr.js','/racevoice.js':'racevoice.js'};
const mime={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8'};
const server=http.createServer((req,res)=>{
 let url;try{url=new URL(req.url,'http://localhost')}catch{return json(res,400,{error:'URL no vàlida'})}
 if(req.method==='GET'){
  const name=assets[url.pathname];if(!name)return json(res,404,{error:'No trobat'});
  const p=path.join(root,name);if(!fs.existsSync(p))return json(res,404,{error:'No trobat'});
  const b=fs.readFileSync(p);res.writeHead(200,{'Content-Type':mime[path.extname(p)],'Content-Length':b.length,'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'});return res.end(b)
 }
 if(req.method!=='POST'||url.pathname!=='/api')return json(res,404,{error:'No trobat'});
 // Browser room traffic must be same-origin. A hosted proxy can set PUBLIC_ORIGIN for its public hostname.
 let ok=false;try{const origin=new URL(req.headers.origin||'');ok=origin.host===req.headers.host||origin.origin===process.env.PUBLIC_ORIGIN}catch{}
 if(!ok||!String(req.headers['content-type']||'').startsWith('application/json'))return json(res,403,{error:'Origen no autoritzat.'});
 const len=Number(req.headers['content-length']||0);if(len>16000)return json(res,413,{error:'Petició massa gran.'});
 let body='',n=0;req.on('data',c=>{n+=c.length;if(n>16000){json(res,413,{error:'Petició massa gran.'});req.destroy();return}body+=c});req.on('end',()=>{if(res.headersSent)return;try{json(res,200,dispatch(JSON.parse(body)))}catch(e){json(res,400,{error:e.message||'La petició no s’ha pogut completar.'})}})
});
if(require.main===module){const port=Number(process.env.PORT||8080);server.listen(port,'0.0.0.0',()=>console.log('Cursa Boja al port '+port))}
module.exports={server,dispatch,rooms};
