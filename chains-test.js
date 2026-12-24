'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
const E=require('./game.js'),S=require('./server.js');
function fixture(track,players,prior=0){
 const g=E.newGame();g.savesEnabled=false;g.forksEnabled=false;g.track=track;
 players.forEach(([pos,racer],i)=>{E.addPlayer(g,'R'+i);Object.assign(g.players[i],{racer,pos})});
 g.phase='race';g.turn=0;g.raceTurns=prior;return g;
}
const D=n=>(n-.5)/6;
function roll(g,n,extra=0){let first=true;E.act(g,0,'roll',{},()=>{if(first){first=false;return D(n)}return extra})}
function step(g,rng=()=>0){E.act(g,0,g.pending.view.stage==='giftRead'?'giftApply':'step',{},rng)}
function until(g,stage,rand=()=>0){let loops=0;while(g.pending&&g.pending.view.stage!==stage){step(g,rand);assert(++loops<80)}assert(g.pending&&g.pending.view.stage===stage)}
function finish(g,rand=()=>0){let loops=0;while(g.pending){step(g,rand);assert(++loops<80)}return loops}
test('World tide advances runner to Turbo, previews before explicit apply and does not skip turn',()=>{
 const g=fixture(0,[[2,'ghost'],[20,'cat']],3);roll(g,1);until(g,'pass');step(g,()=>.99);
 assert.equal(g.pending.view.worldEvent.id,'tide');step(g);
 assert.equal(g.players[0].pos,5);assert.equal(g.pending.view.stage,'chainTile');assert.equal(g.pending.view.tileTarget,0);assert.equal(g.pending.view.tile,'boost');
 const before=g.rev;assert.throws(()=>E.act(g,1,'step'));assert.equal(g.rev,before);step(g);
 assert.equal(g.players[0].pos,7);assert.equal(g.turn,0);assert.equal(g.pending.view.stage,'worldEventResult');finish(g);assert.equal(g.turn,1);
});
test('World adverse landing on a rival mud triggers their own Meteor shield, not active player powers',()=>{
 const g=fixture(0,[[2,'cat'],[12,'meteor']],3);g.players[1].meteorShield=true;roll(g,1);until(g,'pass');step(g,()=>0);step(g);
 assert.equal(g.players[1].pos,10);assert.equal(g.pending.view.tileTarget,1);assert.equal(g.pending.view.tile,'mud');assert(g.players[1].meteorShield);
 step(g);assert.equal(g.players[1].pos,10);assert(!g.players[1].meteorShield);assert.match(g.pending.outcome.last.notes.join(' '),/Escut còsmic/);finish(g);
});
test('Picardia push onto Turbo resolves targeted Witch special effect +4',()=>{
 const g=fixture(0,[[5,'ghost'],[7,'witch']]);roll(g,1);until(g,'pass');
 E.act(g,0,'challenge',{kind:'push',target:1});E.act(g,1,'react',{decision:'accept'});
 assert.equal(g.players[1].pos,5);assert.equal(g.pending.view.stage,'chainTile');assert.equal(g.pending.view.tileTarget,1);step(g);assert.equal(g.players[1].pos,9);
 assert.match(g.pending.outcome.last.notes.join(' '),/Encant turbo/);finish(g);
});
test('Portal boost onto surprise explicitly opens; second chained landing onto mud applies, no double activation',()=>{
 // Astronaut portal +5 lands on gift at 23. Detective variant reaches mud from gift 23 with +5.
 const astro=fixture(3,[[15,'astro'],[30,'ghost']]);roll(astro,3);until(astro,'tile');step(astro);
 assert.equal(astro.players[0].pos,23);assert.equal(astro.pending.view.stage,'chainTile');assert.equal(astro.pending.view.tile,'surprise');assert.equal(astro.pending.view.giftResult,undefined);
 step(astro,()=>.99);assert.equal(astro.players[0].pos,23);assert.equal(astro.pending.view.stage,'giftRead');step(astro);assert.equal(astro.players[0].pos,26);assert.equal(astro.pending.view.giftResult.delta,3);finish(astro);
 const d=fixture(3,[[20,'detective'],[30,'ghost']]);roll(d,3,.99);until(d,'tile');step(d);assert.equal(d.players[0].pos,23);step(d);
 assert.equal(d.players[0].pos,28);assert.equal(d.pending.view.tile,'mud');step(d);assert.equal(d.players[0].pos,26);finish(d);
});
test('Visited square may be activated again by a different racer, but not same racer in same turn',()=>{
 // Contact-induced Fox jump to mud returns Fox to same contact square, power only once.
 const g=fixture(0,[[6,'kangaroo'],[8,'fox'],[10,'ghost']]);roll(g,2);finish(g);
 assert.equal(g.players[0].pos,8);assert.equal(g.players[1].pos,8);
 assert.equal(g.last.notes.filter(n=>n.includes('Sortida en grup')).length,1);assert.equal(g.last.notes.filter(n=>n.includes('Parany:')).length,2);
});
test('Bounded cycle: surprise sends Detective onto mud; moving back onto previously activated square never repeats',()=>{
 // Space surprise at 23; Detective +5 reaches mud 28 ->26. Use ice track:
 // Gel 11 does not cycle; instead a test-only track pair 10 (mud) <-> 8 (boost).
 const t=E.TRACKS[0];t.events[8]='boost';try{
 const g=fixture(0,[[7,'cat'],[29,'ghost']]);roll(g,1);until(g,'tile');step(g);
 assert.equal(g.players[0].pos,10);assert.equal(g.pending.view.stage,'chainTile');step(g);
 assert.equal(g.players[0].pos,8);assert.equal(g.pending.view.stage,'pass');assert.equal(g.pending.chainSeen.filter(k=>k.startsWith('0:')).length,2);finish(g);
 }finally{delete t.events[8]}
});
test('All physical dice and secondary risk inputs remain valid; risk landing effect resolves explicitly',()=>{
 const g=fixture(0,[[4,'ghost'],[20,'cat']]);g.forksEnabled=true;g.diceMode='physical';
 E.act(g,0,'roll',{value:3},()=>0);assert.equal(g.pending.view.stage,'route');E.act(g,0,'route',{path:'risk'});assert.equal(g.pending.view.stage,'routeRoll');E.act(g,0,'riskRoll',{value:1},()=>0);
 step(g);assert.equal(g.players[0].pos,5);assert.equal(g.pending.view.stage,'tile');step(g);assert.equal(g.players[0].pos,7);finish(g);
});
test('Phone UI: own card and stage choices only; no board, mini track, opponent scorestrip or log',async()=>{
 async function render(g,actor){
  const events={},storage=new Map([['cursa-boja-session-v1',JSON.stringify({code:'ABC123',token:'phone'})]]);
  const app={innerHTML:'',className:'',querySelectorAll:()=>[],addEventListener:(k,fn)=>events[k]=fn};
  const ctx=vm.createContext({document:{querySelector:s=>s==='#app'?app:null,title:''},location:{protocol:'https:',search:'',origin:'https://test.example'},URLSearchParams,AbortSignal,fetch:async()=>({ok:true,json:async()=>({state:E.publicView(g,actor)})}),localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},console,setTimeout:()=>null,clearTimeout,Math,Date});ctx.globalThis=ctx;ctx.window=ctx;ctx.matchMedia=()=>({matches:true});
  for(const name of ['game.js','art.js','app.js'])vm.runInContext(fs.readFileSync(__dirname+'/'+name,'utf8'),ctx);
  for(let i=0;i<5;i++)await new Promise(resolve=>setImmediate(resolve));
  return app.innerHTML;
 }
 const g=fixture(0,[[4,'ghost'],[22,'cat']]);let html=await render(g,0);assert(html.includes('Boo de Sucre'));assert(html.includes('Tira el dau'));assert(!html.includes('Mèu Mèu'));
 html=await render(g,1);assert(html.includes('Mèu Mèu'));assert(!html.includes('Boo de Sucre'));assert(html.includes('Espera el teu torn'));
 roll(g,1);html=await render(g,0);assert(html.includes('Mou 1 casella'));assert(!html.includes('tactile-track'));
 step(g);html=await render(g,0);assert(html.includes('Aplica Turbo'));
 for(const actor of [0,1]){html=await render(g,actor);for(const removed of ['board-shell','tactile-track','scorestrip','Què ha passat?','class="log"'])assert(!html.includes(removed),removed)}
 const tv=await render(g,-1);assert(tv.includes('board-shell'));assert((tv.match(/data-pos=/g)||[]).length===32);assert(tv.includes('scorestrip'));
});

test('Gift after portal samples once on opening; no mutation before explicit apply and no duplicate activation',()=>{
 const g=fixture(3,[[15,'astro'],[30,'ghost']]);roll(g,3);until(g,'tile');step(g);
 assert.equal(g.pending.view.stage,'chainTile');assert.equal(g.players[0].pos,23);
 assert.equal(E.publicView(g,1).pending.giftPreview,undefined);
 let draws=0;E.act(g,0,'step',{},()=>{draws++;return .99});
 assert.equal(draws,1);const p=E.publicView(g,0).pending.giftPreview;assert.equal(p.delta,3);assert.equal(p.target,0);assert.equal(g.players[0].pos,23);
 assert.throws(()=>E.act(g,0,'step'));assert.throws(()=>E.act(g,1,'giftApply'));assert.equal(g.players[0].pos,23);
 E.act(g,0,'giftApply',{},()=>{throw Error('Gift must not redraw')});assert.equal(g.players[0].pos,26);assert.equal(g.pending.view.giftResult.effect,p.effect);assert.throws(()=>E.act(g,0,'giftApply'));finish(g);
});

test('Chain gift save after world movement: target stays put through reading and rolling, cancelled gift applies exactly once',()=>{
 const g=fixture(0,[[2,'rocket'],[22,'cat']],3);g.savesEnabled=true;
 // Tide moves the trailing active racer rather than leader; use fixture
 // with a surprise placed at its post-tide square to exercise the same queue.
 const prior=E.TRACKS[0].events[5];E.TRACKS[0].events[5]='surprise';
 try{
 roll(g,1);until(g,'pass');step(g,()=>.99);assert.equal(g.pending.view.worldEvent.id,'tide');step(g);
 assert.equal(g.players[0].pos,5);assert.equal(g.pending.view.stage,'chainTile');assert.equal(g.pending.view.tile,'surprise');E.act(g,0,'step',{},()=>0);
 assert.equal(g.pending.view.stage,'saveRoll');assert.equal(g.pending.view.giftPreview.delta,-1);assert.equal(g.players[0].pos,5);
 E.act(g,0,'saveRoll',{},()=>.99);assert.equal(g.pending.view.stage,'giftRead');assert.equal(g.pending.view.giftPreview.delta,0);assert.equal(g.players[0].pos,5);
 E.act(g,0,'giftApply',{},()=>{throw Error('No reroll')});assert.equal(g.players[0].pos,5);assert.equal(g.pending.view.giftResult.delta,0);finish(g);
 }finally{E.TRACKS[0].events[5]=prior}
});
test('Chained parany save after portal landing applies the cancelled effect without returning to source',()=>{
 const g=fixture(3,[[15,'astro'],[30,'ghost']]);g.savesEnabled=true;
 const prior=E.TRACKS[3].events[23];E.TRACKS[3].events[23]='mud';try{
 roll(g,3);until(g,'tile');step(g);assert.equal(g.players[0].pos,23);assert.equal(g.pending.view.stage,'saveRoll');assert.equal(g.pending.view.save.source,'mud');
 E.act(g,0,'saveRoll',{},()=>.99);assert.equal(g.pending.view.stage,'chainTile');step(g);assert.equal(g.players[0].pos,23);assert.equal(g.pending.view.stage,'pass');finish(g);
 }finally{E.TRACKS[3].events[23]=prior}
});
