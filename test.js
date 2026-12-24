'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
const E=require('./game.js'),S=require('./server.js');
function rng(seed){return()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}}
function fullRoll(g,seat,power,rand,duels=false){
 E.act(g,seat,'roll',{power},rand);let steps=0;while(g.pending){
  if(g.pending.view.stage==='route'){E.act(g,seat,'route',{path:duels&&rand()<.52?'risk':'safe'},rand);assert(++steps<12);continue}
  const moves=duels?E.rivalOptions(g,seat):[];
  if(moves.length&&rand()<.6){const m=moves[Math.floor(rand()*moves.length)];E.act(g,seat,'challenge',m,rand);assert.equal(g.pending.view.stage,'duel');E.act(g,m.target,'react',{decision:g.pending.view.duel.canBlock&&rand()<.5?'block':'accept'},rand)}
  else E.act(g,seat,'step',{},rand);assert(++steps<12)
 }
}
test('38 original powers, four distinct race tracks',()=>{assert.equal(E.RACERS.length,38);assert.equal(new Set(E.RACERS.map(r=>r.id)).size,38);assert.equal(E.TRACKS.length,4);for(const r of E.RACERS)assert(r.name&&r.power&&r.desc&&r.icon);});
test('full tournaments: 2–8, both draft and quick; all athletes used, scores correct',()=>{
 let total=0;
 for(let count=2;count<=8;count++)for(const type of ['draft','quick'])for(let seed=1;seed<=15;seed++){
  const rand=rng(seed*31+count),g=E.newGame();for(let i=0;i<count;i++)E.addPlayer(g,'Player '+i);
  E.act(g,-1,'start',{mode:type},rand);
  if(g.phase==='draft')while(g.phase==='draft')E.act(g,g.turn,'draft',{id:g.market[0]},rand);
  assert.equal(new Set(g.players.flatMap(p=>p.team)).size,4*count);
  for(let race=0;race<4;race++){
   for(let i=0;i<count;i++){const p=g.players[i];E.act(g,i,'choose',{id:p.team.find(id=>!p.used.includes(id))},rand)}
   assert.equal(g.phase,'race');let turns=0;
   while(g.phase==='race'){const p=g.players[g.turn],r=E.BY[p.racer],active=r.active&&!p.powerUsed&&rand()<.4;fullRoll(g,g.turn,active,rand,true);assert(++turns<600,'race must finish');assert(g.players.every(p=>Number.isInteger(p.pos)&&p.pos>=0&&p.pos<=31));assert.equal(new Set(g.finish).size,g.finish.length)}
   assert.equal(g.finish.length,Math.min(3,count));assert.equal(g.history.length,race+1);
   E.act(g,-1,'next',{},rand);
   assert.equal(g.phase,race===3?'gameOver':'choose');
   assert.equal(g.players.reduce((n,p)=>n+p.score,0),(race+1)*(count===2?10:12))
  }
  assert(g.players.every(p=>p.used.length===4&&new Set(p.used).size===4));total++;
 }
 console.log(total+' full tournaments finished')
});
test('power uses, turn ownership and draft exclusivity',()=>{
 const g=E.newGame();E.addPlayer(g,'A');E.addPlayer(g,'B');E.act(g,-1,'start',{mode:'draft'},()=>.9);
 const wrong=1-g.turn;assert.throws(()=>E.act(g,wrong,'draft',{id:g.market[0]}));const id=g.market[0];E.act(g,g.turn,'draft',{id});assert(!g.market.includes(id));
 g.phase='race';g.turn=0;g.players[0].racer='dragon';g.players[1].racer='ghost';g.finish=[];assert.throws(()=>E.act(g,1,'roll',{},()=>0));fullRoll(g,0,true,()=>0);assert(g.players[0].powerUsed);assert.equal(g.players[0].pos,7); // 1 +4 fire +2 boost
 fullRoll(g,1,false,()=>0);assert.throws(()=>E.act(g,0,'roll',{power:true},()=>0));fullRoll(g,0,false,()=>0)
});
test('Every unique racer can run a complete race and no non-finite position',()=>{
 for(const r of E.RACERS){let g=E.newGame();E.addPlayer(g,'A');E.addPlayer(g,'B');g.phase='race';g.turn=0;g.players[0].racer=r.id;g.players[1].racer='bounce';g.track=3;let rand=rng(42),loops=0;while(g.phase==='race'){let p=g.players[g.turn];fullRoll(g,g.turn,E.BY[p.racer].active&&!p.powerUsed,rand);assert(++loops<300);assert(g.players.every(x=>Number.isFinite(x.pos)&&x.pos>=0&&x.pos<=31))}assert.equal(g.finish.length,2)}
});
test('real HTTP: room code, join, both devices, secret choice, refresh, stale roll and origin protection',async()=>{
 await new Promise(resolve=>S.server.listen(0,'127.0.0.1',resolve));const port=S.server.address().port,origin='http://127.0.0.1:'+port;
 async function req(body,orig=origin){let r=await fetch(origin+'/api',{method:'POST',headers:{Origin:orig,'Content-Type':'application/json'},body:JSON.stringify(body)});return [r.status,await r.json()]}
 const call=async(body)=>{let [status,r]=await req(body);assert.equal(status,200,JSON.stringify(r));return r};
 try{
  let page=await fetch(origin);assert.equal(page.status,200);assert((await page.text()).includes('Cursa Boja!'));const artRes=await fetch(origin+'/art.js');assert.equal(artRes.status,200);assert((await artRes.text()).includes('function avatar'));let host=await call({op:'create'});assert.match(host.code,/^[A-Z2-9]{6}$/);
  let a=await call({op:'join',code:host.code,name:'Alfa'}),b=await call({op:'join',code:host.code,name:'Beta'});const hc={code:host.code,token:host.token},ac={code:host.code,token:a.token},bc={code:host.code,token:b.token};
  let view=await call({op:'state',...hc});assert.equal(view.state.players.length,2);assert.equal((await req({op:'state',code:host.code,token:'bad'}))[0],400);
  view=await call({op:'action',...hc,rev:view.state.rev,action:'start',data:{mode:'quick'}});assert.equal(view.state.phase,'choose');
  a=await call({op:'state',...ac});assert.equal(a.state.actor,0);let pick=a.state.players[0].team[0];await call({op:'action',...ac,rev:a.state.rev,action:'choose',data:{id:pick}});
  b=await call({op:'state',...bc});assert.equal(b.state.players[0].ready,true);assert.equal(b.state.players[0].choice,null);assert.equal((await call({op:'state',...ac})).state.players[0].choice,pick);
  await call({op:'action',...bc,rev:b.state.rev,action:'choose',data:{id:b.state.players[1].team[0]}});view=await call({op:'state',...hc});assert.equal(view.state.phase,'race');
  const current=view.state.turn===0?ac:bc,wrong=view.state.turn===0?bc:ac;let rev=view.state.rev;assert.equal((await req({op:'action',...wrong,rev,action:'roll',data:{}}))[0],400);
  const moved=await call({op:'action',...current,rev,action:'roll',data:{}});assert.equal(moved.state.rev,rev+1);const stale=await call({op:'action',...current,rev,action:'roll',data:{}});assert(stale.stale);assert.equal(stale.state.rev,rev+1);
  assert.equal((await req({op:'state',...hc},'https://unknown.example'))[0],403);assert.equal((await call({op:'state',...hc})).state.rev,rev+1);
  let progress=moved.state;assert(progress.pending);assert.equal(progress.players[progress.turn].pos,0);assert.equal(progress.pending.outcome,undefined);
  while(progress.pending){const oldTurn=progress.turn,oldRev=progress.rev;assert.equal((await req({op:'action',...wrong,rev:oldRev,action:'step',data:{}}))[0],400);
   const next=await call({op:'action',...current,rev:oldRev,action:progress.pending.stage==='route'?'route':'step',data:progress.pending.stage==='route'?{path:'safe'}:{}});progress=next.state;assert.equal(progress.rev,oldRev+1);const synced=(await call({op:'state',...hc})).state;assert.deepEqual(synced.pending,progress.pending);assert.deepEqual(synced.players.map(p=>p.pos),progress.players.map(p=>p.pos));if(progress.pending)assert.equal(progress.turn,oldTurn)}
  assert.notEqual(progress.turn,moved.state.turn);
  await call({op:'close',...hc});assert.equal((await req({op:'state',...ac}))[0],400)
 }finally{await new Promise(r=>S.server.close(r))}
});
test('local UI via actual application entry script: lobby, selection, races, restart',async()=>{
 const events={},storage=new Map(),inputs={},app={innerHTML:'',className:'',querySelectorAll:()=>[],addEventListener:(k,fn)=>events[k]=fn};
 const ctx=vm.createContext({document:{querySelector:s=>s==='#app'?app:inputs[s]||null,title:''},location:{protocol:'file:',search:'',origin:'null'},URLSearchParams,localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},console,setTimeout,clearTimeout,window:{matchMedia:()=>({matches:true})},globalThis:null,Math,Date});ctx.globalThis=ctx;ctx.window=ctx;ctx.matchMedia=()=>({matches:true});
 vm.runInContext(fs.readFileSync(__dirname+'/game.js','utf8'),ctx);vm.runInContext(fs.readFileSync(__dirname+'/art.js','utf8'),ctx);vm.runInContext(fs.readFileSync(__dirname+'/app.js','utf8'),ctx);
 async function click(action,data={}){await events.click({target:{closest:()=>({dataset:{action,...data},disabled:false})},preventDefault(){}})}
 assert(app.innerHTML.includes('CURSA'));assert(app.innerHTML.includes('racer-art'));await click('local');inputs['#playerName']={value:'Test A'};await click('add');inputs['#playerName'].value='Test B';await click('add');assert(app.innerHTML.includes('Test B'));await click('startQuick');
 let game=()=>JSON.parse(storage.get('cursa-boja-local-v1'));for(let race=0;race<4;race++){assert(app.innerHTML.includes('Qui s’atreveix'));for(let i=0;i<2;i++){let p=game().players[i];await click('choose',{seat:i,id:p.team.find(id=>!p.used.includes(id))})}assert(app.innerHTML.includes('board-shell'));assert(app.innerHTML.includes('world-art'));assert(app.innerHTML.includes('event-art'));assert(app.innerHTML.includes('dice-art'));assert.equal((app.innerHTML.match(/data-pos=/g)||[]).length,32);let loops=0;while(game().phase==='race'){await click('roll',{seat:game().turn});let steps=0;while(game().pending){if(game().pending.view.stage==='route'){assert(app.innerHTML.includes('BIFURCACIÓ'));await click('route',{seat:game().turn,path:'safe'})}else await click('step',{seat:game().turn});assert(++steps<9)}assert(++loops<500)}assert(app.innerHTML.includes('Podi de'));await click('next')}
 assert(app.innerHTML.includes('Classificació general'));assert.equal(game().phase,'gameOver');await click('restart');assert.equal(game().phase,'lobby');
 storage.set('cursa-boja-local-v1',JSON.stringify(duelFixture()));await click('resumeLocal');assert(app.innerHTML.includes('Intercanvia'));assert(app.innerHTML.includes('Empenta'));
 await click('challenge',{seat:0,target:1,kind:'swap'});assert(app.innerHTML.includes('DUEL DE PICARDIA'));assert(app.innerHTML.includes('Bloqueja i gasta'));
 await click('react',{seat:1,decision:'accept'});assert(app.innerHTML.includes('PICARDIA RESOLTA'));assert.equal(game().players[0].pos,9);await click('step',{seat:0});assert.equal(game().turn,1);
 const gift=routeFixture(0,'robot',19);let ds=[0,.9];E.act(gift,0,'roll',{},()=>ds.shift());E.act(gift,0,'step');storage.set('cursa-boja-local-v1',JSON.stringify(gift));await click('resumeLocal');assert(app.innerHTML.includes('Un regal misteriós!'));assert(app.innerHTML.includes('Obre el regal!'));await click('step',{seat:0});assert(app.innerHTML.includes('Avança 3 caselles'));assert(app.innerHTML.includes('gift-stage opened'));
 const fork=routeFixture();E.act(fork,0,'roll',{},()=>0);storage.set('cursa-boja-local-v1',JSON.stringify(fork));await click('resumeLocal');assert(app.innerHTML.includes('BIFURCACIÓ'));assert(app.innerHTML.includes('Trampolí tropical'));await click('route',{seat:0,path:'safe'});assert(app.innerHTML.includes('Camí segur'));assert(app.innerHTML.includes('move-target'));
 console.log('Complete local UI flow rendered, including duel, route choices and gift reveal.')
});

test('visual 2.0: all 38 hand-drawn SVGs, 4 original landscapes, 5 event icons, six die faces',()=>{
 const A=require('./art.js');
 assert.deepEqual([...A.ids].sort(),E.RACERS.map(r=>r.id).sort());
 const av=E.RACERS.map(r=>A.avatar(r.id));assert.equal(new Set(av).size,38);
 for(const svg of av){assert(svg.startsWith('<svg'));assert(svg.includes('racer-body'));assert(!svg.includes('undefined'));assert(svg.endsWith('</svg>'))}
 const worlds=E.TRACKS.map(t=>A.scenery(t.theme));assert.equal(new Set(worlds).size,4);for(const w of worlds)assert(w.includes('world-art')&&w.includes('viewBox="0 0 1000 340"'));
 for(const k of Object.keys(E.eventInfo))assert(A.event(k).includes('event-art'));assert.equal(new Set(Array.from({length:6},(_,i)=>A.die(i+1))).size,6);
 console.log('38 drawn athletes, four worlds, events, dice and board art checked.');
});

test('tabletop stages: active decision, die, movement, tile, pass, no hidden outcome or turn bypass',()=>{
 const g=E.newGame();E.addPlayer(g,'A');E.addPlayer(g,'B');g.phase='race';g.turn=0;g.players[0].racer='dragon';g.players[1].racer='ghost';
 E.act(g,0,'arm');assert(g.armed);assert(!g.players[0].powerUsed);E.act(g,0,'disarm');assert(!g.armed);E.act(g,0,'arm');
 E.act(g,0,'roll',{},()=>0);assert.equal(g.players[0].pos,0);assert.equal(g.turn,0);assert.equal(g.pending.view.die,1);assert.equal(g.pending.view.distance,5);
 assert.equal(E.publicView(g,1).pending.outcome,undefined);assert.equal(E.publicView(g,0).pending.stage,'move');assert.throws(()=>E.act(g,0,'roll'));assert.throws(()=>E.act(g,1,'step'));
 E.act(g,0,'step');assert.equal(g.players[0].pos,5);assert(g.players[0].powerUsed);assert.equal(g.pending.view.stage,'tile');assert.equal(g.turn,0);
 E.act(g,0,'step');assert.equal(g.players[0].pos,7);assert.equal(g.pending.view.stage,'pass');assert.equal(g.turn,0);
 E.act(g,0,'step');assert.equal(g.pending,null);assert.equal(g.turn,1);assert.equal(g.players[0].pos,7);
});
test('Boti reroll and surprise are revealed separately, collision waits for human',()=>{
 const g=E.newGame();E.addPlayer(g,'A');E.addPlayer(g,'B');g.phase='race';g.turn=0;g.players[0].racer='bounce';g.players[1].racer='kangaroo';g.players[0].pos=17;g.players[1].pos=22;
 let dice=[0,.4,.99];E.act(g,0,'roll',{},()=>dice.shift());assert.equal(g.pending.view.stage,'die');assert.equal(g.pending.view.die,1);assert.equal(g.players[0].pos,17);
 E.act(g,0,'step');assert.equal(g.pending.view.die,3);assert.equal(g.pending.view.stage,'move');E.act(g,0,'step');assert.equal(g.players[0].pos,20);assert.equal(g.pending.view.stage,'tile');
 E.act(g,0,'step');assert.equal(g.players[0].pos,23);assert.equal(g.pending.view.stage,'pass');E.act(g,0,'step');assert.equal(g.turn,1);
 g.players[1].pos=22;E.act(g,1,'roll',{},()=>0);if(g.pending.view.stage==='route')E.act(g,1,'route',{path:'safe'});E.act(g,1,'step');assert.equal(g.players[1].pos,23);assert.equal(g.pending.view.stage,'collision');E.act(g,1,'step');assert.equal(g.players[1].pos,25);assert.equal(g.pending.view.stage,'pass');
});

function duelFixture(){
 const g=E.newGame();E.addPlayer(g,'A');E.addPlayer(g,'B');E.addPlayer(g,'C');g.phase='race';g.turn=0;
 Object.assign(g.players[0],{racer:'ghost',pos:6});Object.assign(g.players[1],{racer:'detective',pos:9});Object.assign(g.players[2],{racer:'cat',pos:20});
 E.act(g,0,'roll',{},()=>0);if(g.pending.view.stage==='route')E.act(g,0,'route',{path:'safe'});E.act(g,0,'step');assert.equal(g.players[0].pos,7);assert.equal(g.pending.view.stage,'pass');return g;
}
test('picardia: close-target swap, accepted push, block, once per race, no travel before reaction',()=>{
 let g=duelFixture(),opts=E.rivalOptions(g,0);assert.deepEqual(opts.map(x=>[x.kind,x.target]),[['push',1],['swap',1]]);
 assert.throws(()=>E.act(g,0,'challenge',{kind:'push',target:2}));assert.throws(()=>E.act(g,1,'challenge',{kind:'swap',target:0}));
 E.act(g,0,'challenge',{kind:'swap',target:1});assert.equal(g.pending.view.stage,'duel');assert.deepEqual(g.players.map(p=>p.pos),[7,9,20]);assert(g.players[0].trickUsed);assert(!g.players[1].trickUsed);
 assert.throws(()=>E.act(g,0,'step'));assert.throws(()=>E.act(g,0,'react',{decision:'accept'}));assert.throws(()=>E.act(g,2,'react',{decision:'block'}));
 E.act(g,1,'react',{decision:'accept'});assert.deepEqual(g.players.map(p=>p.pos),[9,7,20]);assert(!g.players[1].trickUsed);assert.equal(g.pending.view.stage,'pass');assert.equal(E.rivalOptions(g,0).length,0);
 E.act(g,0,'step');assert.deepEqual(g.players.map(p=>p.pos),[9,7,20]);assert.equal(g.turn,1);assert(g.players[0].trickUsed);
 g=duelFixture();E.act(g,0,'challenge',{kind:'push',target:1});E.act(g,1,'react',{decision:'block'});assert.deepEqual(g.players.map(p=>p.pos),[7,9,20]);assert(g.players[0].trickUsed&&g.players[1].trickUsed);E.act(g,0,'step');assert(g.players[1].trickUsed);
 g=duelFixture();g.players[1].trickUsed=true;g.pending.outcome.players[1].trickUsed=true;E.act(g,0,'challenge',{kind:'push',target:1});assert.equal(g.pending.view.duel.canBlock,false);assert.throws(()=>E.act(g,1,'react',{decision:'block'}));E.act(g,1,'react',{decision:'accept'});assert.equal(g.players[1].pos,7);E.act(g,0,'step');assert.equal(g.players[1].pos,7);
});
test('picardia: new race resets token, finished players cannot be attacked',()=>{
 let g=duelFixture();g.finish.push(1);assert.equal(E.rivalOptions(g,0).length,0);
 g.phase='choose';g.finish=[];g.pending=null;g.players.forEach((p,i)=>{p.team=['ghost','detective','cat'].slice(i,i+1);p.used=[];p.trickUsed=true});for(let i=0;i<3;i++)E.act(g,i,'choose',{id:g.players[i].team[0]},()=>0);assert(g.players.every(p=>!p.trickUsed))
});
test('real HTTP: only the targeted phone can block or accept, TV synchronizes the duel',async()=>{
 await new Promise(resolve=>S.server.listen(0,'127.0.0.1',resolve));const origin='http://127.0.0.1:'+S.server.address().port;
 const call=async(body,status=200)=>{const r=await fetch(origin+'/api',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(body)});assert.equal(r.status,status);return r.json()};
 try{
 const h=await call({op:'create'}),code=h.code,a=await call({op:'join',code,name:'A'}),b=await call({op:'join',code,name:'B'}),cc=await call({op:'join',code,name:'C'});
 const state=duelFixture();S.rooms.get(code).state=state;
 const hc={code,token:h.token},ac={code,token:a.token},bc={code,token:b.token},xc={code,token:cc.token};
 const v=await call({op:'action',...ac,rev:state.rev,action:'challenge',data:{kind:'swap',target:1}});
 assert.equal(v.state.pending.stage,'duel');assert.equal(v.state.pending.outcome,undefined);assert.equal(v.state.players[0].pos,7);
 const bv=await call({op:'state',...bc});assert.equal(bv.state.pending.duel.target,1);assert.equal(bv.state.pending.duel.canBlock,true);
 await call({op:'action',...ac,rev:bv.state.rev,action:'react',data:{decision:'accept'}},400);
 await call({op:'action',...xc,rev:bv.state.rev,action:'react',data:{decision:'block'}},400);
 const resp=await call({op:'action',...bc,rev:bv.state.rev,action:'react',data:{decision:'block'}});
 const hv=await call({op:'state',...hc});assert.equal(hv.state.pending.stage,'pass');assert.equal(hv.state.pending.duelResult.decision,'block');assert.deepEqual(hv.state.players.map(q=>q.pos),[7,9,20]);assert(hv.state.players[0].trickUsed&&hv.state.players[1].trickUsed);
 const stale=await call({op:'action',...bc,rev:bv.state.rev,action:'react',data:{decision:'block'}});assert(stale.stale);assert.equal(stale.state.rev,resp.state.rev);
 await call({op:'action',...ac,rev:resp.state.rev,action:'step',data:{}});await call({op:'close',...hc});
 }finally{await new Promise(r=>S.server.close(r))}
});

function routeFixture(track=0,racer='ghost',pos=null){
 const g=E.newGame();E.addPlayer(g,'A');E.addPlayer(g,'B');g.phase='race';g.turn=0;g.track=track;
 const f=E.TRACKS[track].forks[0];Object.assign(g.players[0],{racer,pos:pos??f.pos-1});Object.assign(g.players[1],{racer:'ghost',pos:0});return g;
}
test('all eight junctions: safe and risky paths preserve original die, positive and negative outcomes, one decision each',()=>{
 for(let track=0;track<4;track++)for(const f of E.TRACKS[track].forks){
  for(const [path,risk,expected] of [['safe',0,0],['risk',.9,f.good],['risk',0,-f.bad]]){
   const g=routeFixture(track,'ghost',f.pos-1);E.act(g,0,'roll',{},()=>.2);assert.equal(g.pending.view.stage,'route');assert.equal(g.pending.view.route.pos,f.pos);assert.equal(g.pending.view.die,2);assert.equal(g.players[0].pos,f.pos-1);
   assert.equal(E.publicView(g,1).pending.outcome,undefined);assert.equal(E.publicView(g,1).pending.draws,undefined);assert.throws(()=>E.act(g,1,'route',{path}));assert.throws(()=>E.act(g,0,'step'));assert.throws(()=>E.act(g,0,'route',{path:'invalid'}));
   E.act(g,0,'route',{path},()=>risk);assert.equal(g.pending.view.die,2);assert.equal(g.pending.view.routeResult.effect,expected);assert.equal(g.pending.view.distance,Math.min(31-(f.pos-1),Math.max(0,2+expected)));assert.throws(()=>E.act(g,0,'route',{path:'safe'}));
   E.act(g,0,'step');assert(g.players[0].routeSpent.includes(f.pos));while(g.pending)E.act(g,0,'step');assert.notEqual(g.turn,0);
  }
 }
});
test('route replays Boti second die and changes actual special-tile landing',()=>{
 let g=routeFixture(0,'bounce',6),vals=[0,.4];E.act(g,0,'roll',{},()=>vals.shift());assert.equal(g.pending.view.stage,'die');E.act(g,0,'step');assert.equal(g.pending.view.stage,'route');assert.equal(g.pending.view.die,3);
 E.act(g,0,'route',{path:'risk'},()=>0);assert.equal(g.pending.view.die,3);assert.equal(g.pending.view.distance,1);E.act(g,0,'step');assert.equal(g.players[0].pos,7);
 while(g.pending)E.act(g,0,'step');
 g=routeFixture(0,'ghost',6);E.act(g,0,'roll',{},()=>0);assert.equal(g.pending.view.stage,'route');E.act(g,0,'route',{path:'safe'},()=>{throw Error('safe path must not draw a new risk die')});assert.equal(g.pending.view.distance,1);
});
test('surprise remains wrapped until manual opening, reports actual result and retains turn',()=>{
 for(const [rand,delta] of [[.1,-1],[.3,1],[.6,2],[.9,3]]){
  let g=routeFixture(0,'robot',19),vals=[0,rand];E.act(g,0,'roll',{},()=>vals.shift());E.act(g,0,'step');assert.equal(g.pending.view.stage,'tile');assert.equal(g.pending.view.tile,'surprise');assert.equal(g.pending.view.giftResult,undefined);assert.equal(g.players[0].pos,20);
  E.act(g,0,'step');assert.equal(g.pending.view.giftResult.delta,delta);assert.equal(g.players[0].pos,20+delta);assert.equal(g.pending.view.stage,'pass');assert.equal(g.turn,0);E.act(g,0,'step');assert.equal(g.turn,1)
 }
});
test('live HTTP stages: route decision authenticated and hidden, then gift opening synchronized',async()=>{
 await new Promise(resolve=>S.server.listen(0,'127.0.0.1',resolve));const origin='http://127.0.0.1:'+S.server.address().port;
 const call=async(body,status=200)=>{const r=await fetch(origin+'/api',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(body)});assert.equal(r.status,status);return r.json()};
 try{
  const h=await call({op:'create'}),code=h.code,a=await call({op:'join',code,name:'Alfa'}),b=await call({op:'join',code,name:'Beta'});
  const hc={code,token:h.token},ac={code,token:a.token},bc={code,token:b.token};
  const g=routeFixture();E.act(g,0,'roll',{},()=>0);S.rooms.get(code).state=g;
  const before=await call({op:'state',...ac});assert.equal(before.state.pending.stage,'route');assert.equal(before.state.pending.draws,undefined);assert.equal(before.state.pending.outcome,undefined);
  await call({op:'action',...bc,rev:before.state.rev,action:'route',data:{path:'risk'}},400);
  const selected=await call({op:'action',...ac,rev:before.state.rev,action:'route',data:{path:'safe'}});assert.equal(selected.state.pending.stage,'move');assert.equal(selected.state.pending.die,1);const synced=await call({op:'state',...hc});assert.equal(synced.state.pending.routeResult.path,'safe');assert.deepEqual(synced.state.players.map(p=>p.pos),[6,0]);
  const duplicate=await call({op:'action',...ac,rev:before.state.rev,action:'route',data:{path:'risk'}});assert(duplicate.stale);
  const gift=routeFixture(0,'robot',19),ds=[0,.9];E.act(gift,0,'roll',{},()=>ds.shift());E.act(gift,0,'step');S.rooms.get(code).state=gift;
  const hidden=await call({op:'state',...ac});assert.equal(hidden.state.pending.tile,'surprise');assert.equal(hidden.state.pending.giftResult,undefined);
  const opened=await call({op:'action',...ac,rev:hidden.state.rev,action:'step',data:{}});assert.equal(opened.state.pending.giftResult.delta,3);const screened=await call({op:'state',...hc});assert.equal(screened.state.pending.giftResult.delta,3);assert.equal(screened.state.players[0].pos,23);assert.equal(screened.state.turn,0);await call({op:'close',...hc});
 }finally{await new Promise(r=>S.server.close(r))}
});
