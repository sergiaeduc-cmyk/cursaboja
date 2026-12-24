'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const E=require('./game.js');
function fixture(id,{pos=6,track=0,others=[{pos:22,racer:'ghost'}],turns=0,prev=0,finished=[]}={}){
 const g=E.newGame();g.savesEnabled=false;g.forksEnabled=false;E.addPlayer(g,'A');
 for(let i=0;i<others.length;i++)E.addPlayer(g,'R'+(i+1));
 g.phase='race';g.turn=0;g.track=track;g.finish=finished.slice();
 Object.assign(g.players[0],{racer:id,pos,turns});
 others.forEach((v,i)=>Object.assign(g.players[i+1],{racer:'ghost',...v}));
 if(prev)g.last={seat:g.players.length-1,die:prev};
 return g;
}
function sequence(...dice){let i=0;return()=>{assert(i<dice.length,'Unexpected random draw');return dice[i++]}}
const D=n=>(n-.5)/6, SUR=n=>[(.5/4),(1.5/4),(2.5/4),(3.5/4)][n];
function play(g,d,{active=false,extra=[],chainRand=0}={}){
 const old=g.players.map(p=>p.pos),seat=g.turn;
 E.act(g,seat,'roll',{power:active},sequence(D(d),...extra));
 assert.deepEqual(g.players.map(p=>p.pos),old,'Positions remain unchanged until staged actions');
 assert(!E.publicView(g,seat).pending.outcome,'Private result remains hidden');
 let loops=0;const stages=[];
 while(g.pending){stages.push(g.pending.view.stage);E.act(g,seat,g.pending.view.stage==='giftRead'?'giftApply':'step',{},()=>chainRand);assert(++loops<80)}
 return {g,stages,pos:g.players[seat].pos,notes:g.last.notes.join(' · ')};
}
function posCase(id,pos,d,expected,opts={},playOpts={},note){
 const g=fixture(id,{pos,...opts});const result=play(g,d,playOpts);
 assert.equal(result.pos,expected,id+' '+result.notes);
 if(note)assert.match(result.notes,note);
 return result;
}
const checks=[
 ['rocket',()=>{posCase('rocket',6,5,13,{}, {}, /Turbo de llançament/);posCase('rocket',6,2,8)}],
 ['bounce',()=>{let x=posCase('bounce',6,1,9,{}, {extra:[D(3)]},/Rebot/);assert.equal(x.stages[0],'die');posCase('bounce',6,3,9)}],
 ['turtle',()=>{posCase('turtle',6,1,9,{}, {},/Sense presses/);posCase('turtle',6,5,11)}],
 ['storm',()=>{posCase('storm',6,6,17,{}, {},/Descàrrega/);posCase('storm',6,5,11)}], // 6+9=15, turbo +2
 ['ghost',()=>{posCase('ghost',7,3,10,{}, {},/Intangible/);posCase('ghost',17,3,20,{}, {extra:[SUR(0)]},/Intangible/);posCase('ghost',17,3,23,{}, {extra:[SUR(3)]})}],
 ['kangaroo',()=>{let x=posCase('kangaroo',6,2,8,{others:[{pos:8}]},{},/Saltar obstacles/);assert(x.stages.includes('collision'));posCase('kangaroo',6,2,8,{others:[{pos:9}]})}], // lands 8, jumps to mud 10, falls to 8, corrected below
 ['magnet',()=>{posCase('magnet',6,1,9,{others:[{pos:8}]},{},/Atracció/);posCase('magnet',6,1,7,{others:[{pos:10}]})}],
 ['slime',()=>{const x=posCase('slime',6,2,8,{others:[{pos:8}]},{},/rellisca/);assert.equal(x.g.players[1].pos,7);assert(x.stages.includes('collision'));const y=posCase('slime',6,2,8,{others:[{pos:9}]});assert.equal(y.g.players[1].pos,9)}],
 ['penguin',()=>{posCase('penguin',0,3,6,{track:2},{},/Mestre del gel/);posCase('penguin',3,2,5,{track:2})}],
 ['cheetah',()=>{posCase('cheetah',6,1,8,{}, {},/Ritme imparell/);posCase('cheetah',6,2,8)}],
 ['clock',()=>{posCase('clock',6,1,9,{turns:1},{},/Metronòmic/);posCase('clock',6,1,7,{turns:0})}],
 ['yeti',()=>{posCase('yeti',6,1,9,{others:[{pos:6}]},{},/Despertar/);posCase('yeti',6,1,7,{others:[{pos:5}]});posCase('yeti',0,1,1,{others:[{pos:0}]})}],
 ['pirate',()=>{const x=posCase('pirate',6,6,12,{others:[{pos:9},{pos:11}]},{},/Confeti/);assert.equal(x.g.players[1].pos,7);assert.equal(x.g.players[2].pos,11);const y=posCase('pirate',6,5,11,{others:[{pos:9}]});assert.equal(y.g.players[1].pos,9)}],
 ['astro',()=>{posCase('astro',15,3,22,{track:3},{chainRand:0},/Gravetat zero/);posCase('astro',15,2,17,{track:3})}],
 ['cat',()=>{posCase('cat',6,3,12,{}, {},/Tercera vida/);posCase('cat',6,2,8)}],
 ['ninja',()=>{posCase('ninja',6,3,11,{others:[{pos:7},{pos:8},{pos:9}]},{},/Pas silenciós \+2/);posCase('ninja',6,1,7,{others:[{pos:7}]})}],
 ['unicorn',()=>{posCase('unicorn',6,1,8,{}, {},/Purpurina/);posCase('unicorn',16,1,17)}],
 ['dragon',()=>{let x=posCase('dragon',6,1,11,{}, {active:true},/Foc turbo/);assert(x.g.players[0].powerUsed);posCase('dragon',6,1,7)}],
 ['frog',()=>{posCase('frog',6,1,11,{}, {},/Salt!/);posCase('frog',6,2,8)}],
 ['octopus',()=>{posCase('octopus',6,1,9,{others:[{pos:4},{pos:8}]},{},/Abraçada múltiple/);posCase('octopus',6,1,7,{others:[{pos:4},{pos:9}]})}],
 ['wizard',()=>{posCase('wizard',6,1,11,{}, {active:true},/Teletransport/);posCase('wizard',6,1,7)}],
 ['robot',()=>{posCase('robot',6,3,11,{}, {},/Codi 3-4/);posCase('robot',6,1,7)}],
 ['fox',()=>{
  let x=posCase('fox',6,1,9,{others:[{pos:6}]},{},/Sortida en grup/);
  let y=posCase('fox',6,2,8,{others:[{pos:8}]},{},/Sortida en grup/); // 8+2=10, mud -2
  assert(y.stages.includes('collision'));posCase('fox',6,1,7,{others:[{pos:9}]});posCase('fox',0,1,1,{others:[{pos:0}]});
  const g=fixture('ghost',{pos:6,others:[{pos:8,racer:'fox'}]});let z=play(g,2);assert.equal(g.players[1].pos,8);assert.match(z.notes,/R1.*Sortida en grup/);
  const event=fixture('ghost',{pos:3,others:[{pos:7,racer:'fox'}]});play(event,2);assert.equal(event.players[1].pos,9);
 }],
 ['snail',()=>{posCase('snail',7,2,11,{}, {},/Cargol turbo/);posCase('snail',6,3,9)}],
 ['parrot',()=>{posCase('parrot',6,1,11,{prev:5},{},/Eco/);posCase('parrot',6,1,7,{prev:1})}],
 ['meteor',()=>{
  let x=posCase('meteor',0,1,6,{}, {active:true},/Escut còsmic/);assert(x.g.players[0].meteorShield);
  const g=x.g;g.turn=0;g.players[0].pos=7;E.act(g,0,'roll',{},sequence(D(3)));E.act(g,0,'step');assert.equal(g.pending.view.stage,'tile');assert(g.players[0].meteorShield);E.act(g,0,'step');assert.equal(g.players[0].pos,10);assert.equal(g.players[0].meteorShield,false);E.act(g,0,'step');assert.match(g.last.notes.join(' '),/parany esquivat/);
  g.turn=0;g.players[0].pos=7;play(g,3);assert.equal(g.players[0].pos,8);
  let y=fixture('meteor',{pos:17});y.players[0].meteorShield=true;play(y,3,{extra:[SUR(0)]});assert.equal(y.players[0].pos,20);assert(!y.players[0].meteorShield);
  let z=fixture('meteor',{pos:17});z.players[0].meteorShield=true;play(z,3,{extra:[SUR(3)]});assert.equal(z.players[0].pos,23);assert(z.players[0].meteorShield);
 }],
 ['chef',()=>{posCase('chef',6,2,12,{}, {},/Doble ració/);posCase('chef',6,1,7)}],
 ['donut',()=>{posCase('donut',6,2,9,{}, {},/Parell dolç/);posCase('donut',6,1,7)}],
 ['dancer',()=>{posCase('dancer',7,3,11,{}, {},/Pirueta/);posCase('dancer',6,1,7)}],
 ['drum',()=>{posCase('drum',6,1,9,{prev:6},{},/Ritme contagiós/);posCase('drum',6,1,7,{prev:5})}],
 ['beaver',()=>{posCase('beaver',8,3,13,{}, {},/Ponteig/);posCase('beaver',8,2,8)}],
 ['detective',()=>{posCase('detective',17,3,25,{}, {extra:[SUR(3)]},/Pista secreta/);posCase('detective',17,3,21,{}, {extra:[SUR(0)]},/Pista secreta/);posCase('detective',6,1,7)}],
 ['mummy',()=>{const x=posCase('mummy',6,1,9,{others:[{pos:8},{pos:9}]},{},/Embenat elàstic/);assert.deepEqual(x.g.players.slice(1).map(p=>p.pos),[7,9]);posCase('mummy',6,2,8)}],
 ['chameleon',()=>{let g=fixture('chameleon',{pos:6});E.act(g,0,'roll',{power:true},()=>{throw Error('Fixed die must not consume RNG')});assert.equal(g.pending.view.die,6);assert(g.pending.view.fixed);while(g.pending)E.act(g,0,'step');assert.equal(g.players[0].pos,12);assert(g.players[0].powerUsed);posCase('chameleon',6,1,7)}],
 ['witch',()=>{posCase('witch',3,2,9,{}, {},/Encant turbo/);posCase('witch',6,1,7)}],
 ['skate',()=>{posCase('skate',6,3,11,{others:[{pos:8}]},{},/Esprint baixada/);posCase('skate',6,2,8,{others:[{pos:8}]})}],
 ['oracle',()=>{posCase('oracle',6,2,11,{others:[{pos:12}]},{},/Profecia/);posCase('oracle',6,2,8,{others:[{pos:11}]})}],
 ['jelly',()=>{let x=posCase('jelly',6,2,11,{others:[{pos:4},{pos:3}]},{active:true},/Festa disco/);assert.deepEqual(x.g.players.slice(1).map(p=>p.pos),[7,3]);posCase('jelly',6,1,7)}]
];
assert.equal(checks.length,38);
assert.deepEqual(checks.map(([id])=>id).sort(),E.RACERS.map(r=>r.id).sort());
for(const [id,check] of checks)test('Poder · '+E.BY[id].name,check);
test('Casella Turbo +2, Parany −2, Gel +1, Portal +3, Sorpresa variants',()=>{
 posCase('ghost',3,2,7);
 posCase('rocket',7,3,8);
 posCase('ghost',1,2,4,{track:2});
 posCase('ghost',15,3,21,{track:3});
 for(const [i,n] of [-1,1,2,3].entries())posCase('rocket',17,3,20+n,{}, {extra:[SUR(i)]});
});
test('Guineu finishes on rival turn and receives immediate podium placement',()=>{
 const g=fixture('ghost',{pos:27,others:[{racer:'fox',pos:29}]});
 const x=play(g,2);assert.equal(g.players[1].pos,31);assert.deepEqual(g.finish,[1]);assert.equal(g.players[1].score,6);assert(g.last.notes.some(n=>n.includes('Sortida en grup')));
});
test('Active power cannot be reused, and shield resets when next race begins',()=>{
 for(const r of E.RACERS.filter(r=>r.active)){const g=fixture(r.id,{pos:6});play(g,2,{active:true});g.turn=0;assert.throws(()=>E.act(g,0,'roll',{power:true},()=>0));}
 const g=fixture('meteor');g.players[0].meteorShield=true;g.phase='raceEnd';E.act(g,-1,'next');assert(!g.players[0].meteorShield);
});
test('Contact after turbo, mud and gifts visibly resolves as a separate step for each landing power',()=>{
 for(const id of ['fox','kangaroo','slime']){
  for(const [pos,d,landing,tileAt,extra] of [[3,2,5,7,[]],[7,3,10,8,[]],[17,3,20,23,[SUR(3)]]]){
   const g=fixture(id,{pos,others:[{pos:tileAt}]});E.act(g,0,'roll',{},sequence(D(d),...extra));
   E.act(g,0,'step');assert.equal(g.players[0].pos,landing);assert.equal(g.pending.view.stage,'tile');
   E.act(g,0,'step');if(g.pending.view.stage==='giftRead')E.act(g,0,'giftApply');assert.equal(g.players[0].pos,tileAt);assert.equal(g.pending.view.stage,'postCollision');
   assert.match(g.pending.view.collision,id==='fox'?/Sortida en grup/:id==='kangaroo'?/Saltar obstacles/:/rellisca/);
   E.act(g,0,'step');assert.equal(g.pending.view.stage,'pass');
   assert.equal(g.players[0].pos,tileAt+(id==='slime'?0:2));assert.equal(g.players[1].pos,tileAt-(id==='slime'?1:0));
   E.act(g,0,'step');assert(!g.pending);
  }
 }
});
test('Both contacted Fox and arriving Kangaroo fire, and no contact power repeats the same turn',()=>{
 const g=fixture('kangaroo',{pos:6,others:[{pos:8,racer:'fox'},{pos:10,racer:'ghost'}]});
 const result=play(g,2);assert.equal(g.players[1].pos,8);assert.equal(g.players[0].pos,8);
 assert.equal(result.notes.match(/Saltar obstacles/g).length,1);assert.equal(result.notes.match(/Sortida en grup/g).length,1);
});
test('Forced movement by rival powers can trigger Fox',()=>{
 const m=fixture('mummy',{pos:6,others:[{pos:7,racer:'fox'},{pos:6,racer:'ghost'}]});
 // Mummy vacates 6 on its movement; stationary third rival preserves contact.
 play(m,1);assert.equal(m.players[1].pos,8);assert.match(m.last.notes.join(' '),/Sortida en grup/);
});
test('Picardia push onto a Fox visibly triggers its power and preserves once-per-turn',()=>{
 const g=fixture('ghost',{pos:6,others:[{pos:8,racer:'ghost'},{pos:6,racer:'fox'}]});
 E.act(g,0,'roll',{},sequence(D(1)));E.act(g,0,'step');
 assert.equal(g.pending.view.stage,'pass');E.act(g,0,'challenge',{kind:'push',target:1});E.act(g,1,'react',{decision:'accept'});
 assert.equal(g.players[1].pos,6);assert.equal(g.pending.view.stage,'extraCollision');
 E.act(g,0,'step');assert.equal(g.players[2].pos,8);assert.equal(g.pending.view.stage,'pass');
 E.act(g,0,'step');assert(!g.pending);
});
test('Weather landing on a Fox visibly triggers its power',()=>{
 const g=fixture('ghost',{pos:4,others:[{pos:9,racer:'fox'},{pos:11,racer:'ghost'}]});g.raceTurns=5;
 // ghost lands on turbo 5 and moves to 7; tide advances trailing ghost to 9.
 E.act(g,0,'roll',{},sequence(D(1)));while(g.pending.view.stage!=='pass')E.act(g,0,'step');
 E.act(g,0,'step',{},()=>.99);assert.equal(g.pending.view.stage,'worldEvent');
 E.act(g,0,'step');assert.equal(g.pending.view.stage,'extraCollision');assert.equal(g.players[1].pos,9);
 E.act(g,0,'step');assert.equal(g.players[1].pos,11);assert.equal(g.pending.view.stage,'worldEventResult');
 E.act(g,0,'step');assert.equal(g.players[1].pos,11);assert(!g.pending);
});

test('Yeti: explicit confirmation exposes named power, then moves separately, without granting mutation or a second die',()=>{
 const g=fixture('yeti',{pos:6,others:[{pos:10}]});E.act(g,0,'roll',{},sequence(D(2)));
 const initial=E.publicView(g,0).pending;assert.equal(initial.stage,'power');assert.equal(initial.power.name,'Despertar');assert.equal(initial.power.baseDie,2);
 assert.equal(initial.power.baseDistance,2);assert.equal(initial.power.distance,4);assert.equal(initial.power.bonus,2);assert.equal(g.players[0].pos,6);
 assert.throws(()=>E.act(g,1,'step'));assert.throws(()=>E.act(g,0,'roll'));assert.throws(()=>E.act(g,0,'route',{path:'risk'}));
 E.act(g,0,'step',{},sequence());assert.equal(g.pending.view.stage,'move');assert.equal(g.pending.view.distance,4);assert.equal(g.pending.view.powerResult.name,'Despertar');assert.equal(g.players[0].pos,6);
 E.act(g,0,'step');assert.equal(g.players[0].pos,10);assert.equal(g.pending.view.stage,'tile');assert.equal(g.pending.view.powerResult.name,'Despertar');
});
test('Triggered power precedes fork; safe or risky choice cannot double the bonus',()=>{
 for(const route of ['safe','risk']){
  const g=fixture('rocket',{pos:1});g.forksEnabled=true;g.diceMode='physical';E.act(g,0,'roll',{value:5},sequence());
  const v=g.pending.view;assert.equal(v.stage,'power');assert.equal(v.power.name,'Turbo de llançament');assert.equal(v.power.distance,7);
  E.act(g,0,'step',{},sequence());assert.equal(v.stage,'route');assert.equal(g.players[0].pos,1);
  E.act(g,0,'route',{path:route},sequence());if(route==='risk')E.act(g,0,'riskRoll',{value:1},sequence());
  assert.equal(v.stage,'move');assert.equal(v.distance,route==='safe'?7:5);E.act(g,0,'step');assert.equal(g.players[0].pos,route==='safe'?8:6);
 }
});
test('No bonus does not add a stage, and a non-movement power explicitly waits for confirmation',()=>{
 const no=fixture('rocket');E.act(no,0,'roll',{},sequence(D(1)));assert.equal(no.pending.view.stage,'move');
 const pirate=fixture('pirate',{pos:6,others:[{pos:9}]});E.act(pirate,0,'roll',{},sequence(D(6)));
 assert.equal(pirate.pending.view.stage,'power');assert.equal(pirate.pending.view.power.bonus,0);assert.equal(pirate.players[1].pos,9);
 E.act(pirate,0,'step',{},sequence());assert.equal(pirate.pending.view.stage,'move');assert.equal(pirate.players[1].pos,9);E.act(pirate,0,'step');assert.equal(pirate.players[1].pos,7);
});
test('Contact and tile stages advertise named powers and preserve hidden surprises',()=>{
 const g=fixture('ghost',{pos:6,others:[{pos:7,racer:'fox'}]});E.act(g,0,'roll',{},sequence(D(1)));E.act(g,0,'step');
 assert.equal(g.pending.view.stage,'collision');assert.equal(g.pending.view.effectPowers[0].name,'Sortida en grup');assert.equal(g.pending.view.effectPowers[0].seat,1);assert.equal(g.players[1].pos,7);
 E.act(g,0,'step');assert.equal(g.players[1].pos,9);
 const w=fixture('witch',{pos:4});E.act(w,0,'roll',{},sequence(D(1)));E.act(w,0,'step');assert.equal(w.pending.view.stage,'tile');assert.equal(w.pending.view.effectPowers[0].name,'Encant turbo');assert.equal(w.players[0].pos,5);
 const hidden=fixture('ghost',{pos:17});E.act(hidden,0,'roll',{},sequence(D(3),SUR(0)));E.act(hidden,0,'step');assert.equal(hidden.pending.view.stage,'tile');assert.deepEqual(hidden.pending.view.effectPowers,[]);assert.equal(hidden.pending.view.giftResult,undefined);
});

test('Opened Meteorito gift previews shield protection without consuming shield until apply',()=>{
 const g=fixture('meteor',{pos:19});g.players[0].meteorShield=true;
 E.act(g,0,'roll',{},sequence(D(1),SUR(0)));E.act(g,0,'step');assert.equal(g.players[0].pos,20);
 assert.equal(E.publicView(g,1).pending.giftPreview,undefined);assert.throws(()=>E.act(g,0,'giftApply'));
 const before=g.players.map(p=>({pos:p.pos,score:p.score,shield:p.meteorShield}));
 E.act(g,0,'step',{},sequence());const v=E.publicView(g,1).pending;
 assert.equal(v.stage,'giftRead');assert.equal(v.giftPreview.effect,0);assert.equal(v.giftPreview.delta,0);assert.equal(v.giftPreview.target,0);assert.match(v.giftPreview.notes.join(' '),/Escut còsmic/);assert.equal(v.giftResult,null);
 assert.deepEqual(g.players.map(p=>({pos:p.pos,score:p.score,shield:p.meteorShield})),before);assert.equal(g.turn,0);
 const rev=g.rev;assert.throws(()=>E.act(g,0,'step'));assert.throws(()=>E.act(g,1,'giftApply'));assert.throws(()=>E.act(g,0,'roll'));assert.equal(g.rev,rev);
 E.act(g,0,'giftApply',{},sequence());assert.equal(g.players[0].pos,20);assert(!g.players[0].meteorShield);assert.equal(g.pending.view.giftPreview,null);assert.equal(g.pending.view.giftResult.delta,0);
 assert.throws(()=>E.act(g,0,'giftApply'));assert.equal(g.turn,0);E.act(g,0,'step');assert.equal(g.turn,1);
});
test('Detective gift preview equals final actual bonus, with no second random draw',()=>{
 const g=fixture('detective',{pos:19});E.act(g,0,'roll',{},sequence(D(1),SUR(3)));E.act(g,0,'step');
 E.act(g,0,'step',{},sequence());const p=g.pending.view.giftPreview;assert.equal(p.effect,5);assert.equal(p.delta,5);assert.match(p.notes.join(' '),/Pista secreta/);assert.equal(g.players[0].pos,20);
 E.act(g,0,'giftApply',{},sequence());assert.equal(g.players[0].pos,25);assert.equal(g.pending.view.giftResult.delta,p.delta);
});

test('Negative gift: mandatory difficult save, six cancels exact penalty, failed rolls retain penalty, one apply',()=>{
 for(const [physical,d,saved] of [[false,6,true],[false,5,false],[true,6,true],[true,1,false]]){
  const g=fixture('ghost',{pos:19});g.players[0].racer='rocket';g.savesEnabled=true;g.diceMode=physical?'physical':'virtual';
  E.act(g,0,'roll',physical?{value:1}:{},physical?sequence(SUR(0)):sequence(D(1),SUR(0)));E.act(g,0,'step');assert.equal(g.players[0].pos,20);
  E.act(g,0,'step',{},sequence());const v=g.pending.view;assert.equal(v.stage,'saveRoll');assert.equal(v.giftPreview.delta,-1);assert.equal(v.save.target,0);assert.equal(v.save.source,'gift');
  assert.throws(()=>E.act(g,0,'giftApply'));assert.throws(()=>E.act(g,0,'step'));assert.throws(()=>E.act(g,1,'saveRoll'));
  E.act(g,0,'saveRoll',physical?{value:d}:{},physical?sequence():sequence(D(d)));assert.equal(v.stage,'giftRead');assert.equal(v.saveResult.saved,saved);assert.equal(v.giftPreview.delta,saved?0:-1);assert.equal(g.players[0].pos,20);
  assert.throws(()=>E.act(g,0,'saveRoll'));E.act(g,0,'giftApply',{},sequence());assert.equal(g.players[0].pos,saved?20:19);assert.equal(v.giftResult.delta,saved?0:-1);assert.equal(g.turn,0);assert.throws(()=>E.act(g,0,'giftApply'));
 }
});
test('Mud save is offered only for genuine penalty; natural 6 cancels and prevents planned contact after mud',()=>{
 for(const d of [5,6]){
  const g=fixture('kangaroo',{pos:7,others:[{pos:8}]});g.savesEnabled=true;
  E.act(g,0,'roll',{},sequence(D(3)));E.act(g,0,'step');assert.equal(g.players[0].pos,10);assert.equal(g.pending.view.stage,'saveRoll');assert.equal(g.pending.view.save.delta,-2);
  assert.throws(()=>E.act(g,0,'step'));E.act(g,0,'saveRoll',{},sequence(D(d)));assert.equal(g.pending.view.stage,'tile');assert.equal(g.players[0].pos,10);
  E.act(g,0,'step');assert.equal(g.players[0].pos,d===6?10:8);assert.equal(g.pending.view.stage,d===6?'pass':'postCollision');
  if(d===5)E.act(g,0,'step');assert.equal(g.players[0].pos,10);assert.equal(g.pending.view.stage,'pass');E.act(g,0,'step');assert.equal(g.turn,1);
 }
 const g=fixture('ghost',{pos:7});g.savesEnabled=true;E.act(g,0,'roll',{},sequence(D(3)));E.act(g,0,'step');assert.equal(g.pending.view.stage,'tile');assert.equal(g.pending.view.save,undefined);
});
