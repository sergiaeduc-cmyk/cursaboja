'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
const E=require('./game.js'),S=require('./server.js');
function fixture(track,{players=[11,22,4,22],prior=0,count=0,finished=[]}={}){
 const g=E.newGame();g.savesEnabled=false;g.forksEnabled=false;g.track=track;
 players.forEach((pos,i)=>{E.addPlayer(g,'R'+i);Object.assign(g.players[i],{racer:'ghost',pos})});
 g.phase='race';g.turn=0;g.finish=finished.slice();g.raceTurns=prior;g.worldEvents=count?[E.WORLD_EVENTS[E.TRACKS[track].theme][0].id]:[];
 return g;
}
function prepare(g){
 const seat=g.turn;E.act(g,seat,'roll',{},()=>0);
 let count=0;while(g.pending.view.stage!=='pass'){E.act(g,seat,g.pending.view.stage==='giftRead'?'giftApply':'step',{},()=>0);assert(++count<80)}
 return g;
}
function expected(g,card){
 const track=E.TRACKS[g.track],eligible=g.players.map((p,i)=>({i,pos:p.pos})).filter(q=>!g.finish.includes(q.i)&&!g.pending.outcome.finish.includes(q.i)&&q.pos<track.length);
 const front=Math.max(...eligible.map(q=>q.pos)),rear=Math.min(...eligible.map(q=>q.pos));
 return eligible.map(q=>{
 const d=card.pattern==='frontRear'&&q.pos===front&&front!==rear?card.front:q.pos===rear?card.rear:0;
 const to=Math.max(0,Math.min(track.length-1,q.pos+d));return {seat:q.i,from:q.pos,to,delta:to-q.pos};
 }).filter(x=>x.delta);
}
for(let track=0;track<E.TRACKS.length;track++){
 for(let pick=0;pick<2;pick++){
 const card=E.WORLD_EVENTS[E.TRACKS[track].theme][pick];
 test('Esdeveniment '+card.name+' · impacte exacte, anticipat i confirmat',()=>{
  const g=fixture(track,{prior:7});prepare(g);const original=g.players.map(p=>p.pos),scores=g.players.map(p=>p.score);
  const changes=expected(g,card);assert(changes.length);
  E.act(g,0,'step',{},()=>pick?.999:0);
  assert.equal(g.pending.view.stage,'worldEvent');assert.equal(g.pending.view.worldEvent.id,card.id);
  assert.deepEqual(g.pending.view.worldEvent.changes,changes);assert.deepEqual(g.players.map(p=>p.pos),original);
  assert.equal(E.publicView(g,1).pending.worldEvent.id,card.id);assert(!E.publicView(g,1).pending.outcome);
  assert.throws(()=>E.act(g,1,'step'));assert.throws(()=>E.act(g,0,'roll'));assert.throws(()=>E.act(g,0,'challenge',{kind:'push',target:1}));
  E.act(g,0,'step');assert(['worldEventResult','chainTile','extraCollision'].includes(g.pending.view.stage));
  for(const x of changes)assert.equal(g.players[x.seat].pos,x.to);
  assert.deepEqual(g.players.map(p=>p.score),scores);assert.deepEqual(g.worldEvents,[card.id]);assert.equal(g.raceTurns,8);
  assert.equal(g.turn,0);assert(g.log[0].includes(card.name));assert.equal(g.pending.view.worldResult.id,card.id);
  assert.throws(()=>E.act(g,1,'step'));let loops=0;while(g.pending){E.act(g,0,g.pending.view.stage==='giftRead'?'giftApply':'step',{},()=>0);assert(++loops<80)}assert.equal(g.pending,null);
  assert.equal(g.turn,1);assert.deepEqual(g.worldEvents,[card.id]);assert.equal(g.raceTurns,8);
 });
 }
}
test('Intervals of 2 and 4 completed turns per player, unique cards, no third event',()=>{
 let g=fixture(0,{prior:6});prepare(g);E.act(g,0,'step',{},()=>0);assert.equal(g.pending,null);assert.equal(g.raceTurns,7);assert.equal(g.worldEvents.length,0);
 g.turn=0;g.raceTurns=7;prepare(g);E.act(g,0,'step',{},()=>0);assert.equal(g.pending.view.worldEvent.id,'tornado');while(g.pending)E.act(g,0,g.pending.view.stage==='giftRead'?'giftApply':'step',{},()=>0);assert.equal(g.worldEvents.length,1);
 g.turn=0;g.raceTurns=15;prepare(g);E.act(g,0,'step',{},()=>0);assert.equal(g.pending.view.worldEvent.id,'tide');while(g.pending)E.act(g,0,g.pending.view.stage==='giftRead'?'giftApply':'step',{},()=>0);
 g.turn=0;g.raceTurns=40;prepare(g);E.act(g,0,'step',{},()=>0);assert.equal(g.pending,null);assert.deepEqual(g.worldEvents,['tornado','tide']);
});
test('Finishers protected, direct environmental acceleration capped before finish',()=>{
 const g=fixture(0,{players:[27,31,31,30],prior:7,finished:[1,2]});prepare(g);
 // active landed 28; the leading active opponent 30 and trailing current 28
 E.act(g,0,'step',{},()=>.99);assert.equal(g.pending.view.stage,'worldEvent');
 const list=g.pending.view.worldEvent.changes;assert.deepEqual(list,[{seat:0,from:28,to:30,delta:2}]);
 E.act(g,0,'step');assert.equal(g.players[0].pos,30);assert.deepEqual(g.players.slice(1,3).map(p=>p.pos),[31,31]);assert.equal(g.pending.view.stage,'worldEventResult');
 E.act(g,0,'step');assert.deepEqual(g.finish,[1,2]);
 const near=fixture(0,{players:[29,30],prior:3});prepare(near);
 // Both at 30 => capped acceleration would move none; event skipped and no podium.
 E.act(near,0,'step',{},()=>.99);assert(!near.pending);assert(!near.finish.length);
});
test('Tie rule is fair, completed podium skips an event, next race resets',()=>{
 const tie=fixture(0,{players:[5,6,6,6],prior:7});prepare(tie);E.act(tie,0,'step',{},()=>0);
 assert(tie.pending.view.worldEvent.allTied);assert(tie.pending.view.worldEvent.changes.every(x=>x.delta===1));E.act(tie,0,'step');assert(tie.players.every(p=>p.pos===7));E.act(tie,0,'step');
 const end=fixture(0,{players:[30,31,31,20],prior:7,finished:[1,2]});prepare(end);E.act(end,0,'step',{},()=>0);assert.equal(end.phase,'raceEnd');assert(!end.pending);assert(!end.worldEvents.length);
 end.worldEvents=['tornado'];end.raceTurns=15;E.act(end,-1,'next');assert.equal(end.raceTurns,0);assert.deepEqual(end.worldEvents,[]);
});
test('Real HTTP: identical environmental preview, spectator denied, result synchronized and stale rejected',async()=>{
 await new Promise(resolve=>S.server.listen(0,'127.0.0.1',resolve));const origin='http://127.0.0.1:'+S.server.address().port;
 const call=async(body,status=200)=>{const r=await fetch(origin+'/api',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(body)});assert.equal(r.status,status);return r.json()};
 try{
 const h=await call({op:'create'}),code=h.code,a=await call({op:'join',code,name:'A'}),b=await call({op:'join',code,name:'B'});
 const state=fixture(1,{players:[10,24],prior:3});prepare(state);S.rooms.get(code).state=state;
 const act=async(token,rev,action='step')=>call({op:'action',code,token,rev,action,data:{}});
 let av=await act(a.token,state.rev);assert.equal(av.state.pending.stage,'worldEvent');
 let bv=await call({op:'state',code,token:b.token}),tv=await call({op:'state',code,token:h.token});
 assert.deepEqual(av.state.pending.worldEvent,bv.state.pending.worldEvent);assert.deepEqual(av.state.pending,tv.state.pending);
 await call({op:'action',code,token:b.token,rev:bv.state.rev,action:'step',data:{}},400);
 const pre=av.state.rev;av=await act(a.token,pre);let loops=0;while(av.state.pending.stage!=='worldEventResult'){av=await act(a.token,av.state.rev,av.state.pending.stage==='giftRead'?'giftApply':'step');assert(++loops<80)}
 tv=await call({op:'state',code,token:h.token});assert.deepEqual(tv.state.players.map(p=>p.pos),av.state.players.map(p=>p.pos));assert.equal(tv.state.pending.worldResult.id,av.state.pending.worldResult.id);
 const stale=await act(a.token,pre);assert(stale.stale);assert.equal(stale.state.rev,av.state.rev);
 av=await act(a.token,av.state.rev);assert.equal(av.state.turn,1);assert.equal(av.state.pending,null);await call({op:'close',code,token:h.token});
 }finally{await new Promise(r=>S.server.close(r))}
});
test('Actual local app entry script: preview, explicit apply, visible result, then continue',async()=>{
 const events={},storage=new Map(),app={innerHTML:'',className:'',querySelectorAll:()=>[],addEventListener:(k,fn)=>events[k]=fn};
 const ctx=vm.createContext({document:{querySelector:s=>s==='#app'?app:null,title:''},location:{protocol:'file:',search:'',origin:'null'},URLSearchParams,localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},console,setTimeout,clearTimeout,Math,Date});ctx.globalThis=ctx;ctx.window=ctx;ctx.matchMedia=()=>({matches:true});
 vm.runInContext(fs.readFileSync(__dirname+'/game.js','utf8'),ctx);vm.runInContext(fs.readFileSync(__dirname+'/art.js','utf8'),ctx);vm.runInContext(fs.readFileSync(__dirname+'/app.js','utf8'),ctx);
 async function click(action,data={}){await events.click({target:{closest:()=>({dataset:{action,...data},disabled:false})},preventDefault(){}})}
 const g=fixture(1,{players:[10,24],prior:3});prepare(g);E.act(g,0,'step',{},()=>0);storage.set('cursa-boja-local-v1',JSON.stringify(g));
 await click('resumeLocal');assert(app.innerHTML.includes('ESDEVENIMENT IMPREVIST'));assert(app.innerHTML.includes('Un drac a la pista'));assert(app.innerHTML.includes('hazard-creature'));assert(app.innerHTML.includes('Resol l’esdeveniment'));
 await click('step',{seat:0});let loops=0;while(JSON.parse(storage.get('cursa-boja-local-v1')).pending.view.stage!=='worldEventResult'){await click(JSON.parse(storage.get('cursa-boja-local-v1')).pending.view.stage==='giftRead'?'giftApply':'step',{seat:0});assert(++loops<80)}assert(app.innerHTML.includes('ESDEVENIMENT RESOLT'));assert(app.innerHTML.includes('Continua la cursa'));
 await click('step',{seat:0});assert.equal(JSON.parse(storage.get('cursa-boja-local-v1')).turn,1);
});

test('Each negative weather recipient must roll once, tied leaders may independently save, then positive effect applies',()=>{
 const g=fixture(0,{players:[5,20,20,9],prior:7});g.savesEnabled=true;prepare(g);
 E.act(g,0,'step',{},()=>0);assert.equal(g.pending.view.stage,'worldEvent');const before=g.players.map(p=>p.pos);
 E.act(g,0,'step');assert.equal(g.pending.view.stage,'saveRoll');assert.equal(g.pending.view.save.target,1);assert.equal(g.pending.view.save.source,'world');
 assert.throws(()=>E.act(g,0,'step'));assert.throws(()=>E.act(g,3,'saveRoll'));E.act(g,1,'saveRoll',{},()=>.99);assert.equal(g.pending.view.save.target,2);assert.deepEqual(g.players.map(p=>p.pos),before);
 E.act(g,2,'saveRoll',{},()=>.7);assert.equal(g.pending.view.stage,'worldEvent');assert.deepEqual(g.players.map(p=>p.pos),before);assert.equal(g.pending.view.saveResults.length,2);
 E.act(g,0,'step');assert.deepEqual(g.players.map(p=>p.pos),[before[0]+1,before[1],before[2]-2,before[3]]);
 assert.equal(g.pending.view.worldResult.changes.find(x=>x.seat===1).delta,0);assert.throws(()=>E.act(g,0,'saveRoll'));
});
