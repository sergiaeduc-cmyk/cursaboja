'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
const E=require('./game.js'),V=require('./racevoice.js');
function fixture(){const g=E.newGame();E.addPlayer(g,'A');E.addPlayer(g,'B');g.phase='race';g.track=0;g.turn=0;g.forksEnabled=false;g.diceMode='physical';Object.assign(g.players[0],{racer:'yeti',pos:6});Object.assign(g.players[1],{racer:'ghost',pos:9});return g}
test('Flaix only uses existing MP3 recordings, generic and appropriate race commentary',()=>{
 const all=Object.values(V.clips).flat();assert(all.length>=20);assert(all.every(x=>x.audio.startsWith('data:audio/mpeg;base64,')&&!/Sofa Party|great answer|quiz/i.test(x.text)));
 for(const x of all){const b=Buffer.from(x.audio.split(',')[1],'base64');assert(b.length>1000);assert(b.subarray(0,3).toString()==='ID3'||b[0]===255)}
});
test('Actual local engine mutation produces one voice cue only after a power activation',()=>{
 const g=fixture();let before=V.take(g);assert.equal(V.select(before,before),null);
 E.act(g,0,'roll',{value:2});let now=V.take(g);assert.equal(V.select(before,now),null);assert.equal(now.v.stage,'power');
 before=now;E.act(g,0,'step');now=V.take(g);const q=V.select(before,now);assert.equal(q.kind,'power');assert.match(q.caption,/A activa Despertar/);assert.equal(V.select(now,now),null);assert.equal(g.players[0].pos,6);
});
test('Lead changes, tied finals, podium, gift and duel comments match actual state',()=>{
 const g=fixture();let a=V.take(g);g.players[0].pos=11;let b=V.take(g);assert.equal(V.select(a,b).kind,'lead');
 a=b;g.pending={view:{seat:0,stage:'pass',duelResult:{decision:'accept',note:'A empeny B −2 caselles!'}}};b=V.take(g);assert.equal(V.select(a,b).kind,'surprise');assert.equal(V.select(b,b),null);
 a=b;g.pending.view.giftResult={delta:-1,effect:-1,target:1,at:400};b=V.take(g);assert.equal(V.select(a,b).kind,'setback');assert.match(V.select(a,b).caption,/B · -1/);
 a=b;g.phase='raceEnd';g.finish=[0,1];b=V.take(g);assert.equal(V.select(a,b).kind,'finish');
 a=b;g.phase='gameOver';g.players[0].score=8;g.players[1].score=8;b=V.take(g);assert.equal(V.select(a,b).kind,'tie');
 g.players[0].score=9;b=V.take(g);assert.equal(V.select(a,b).kind,'champion');assert.match(V.select(a,b).caption,/A guanya/);
});
test('Mute/host gate is respected, playing existing clip only via HTMLAudio',()=>{
 const old=global.Audio,played=[],captions=[];global.Audio=class{constructor(src){this.src=src;this.events={};}addEventListener(k,f){this.events[k]=f}play(){played.push(this.src);return Promise.resolve()}pause(){}};let enable=false;
 try{const p=V.makePlayer({show:x=>captions.push(x),canPlay:()=>enable});p.offer({kind:'welcome',caption:'Test',priority:4});assert.equal(played.length,0);enable=true;p.offer({kind:'welcome',caption:'Test',priority:4});assert.equal(played.length,1);assert(V.clips.welcome.some(x=>x.audio===played[0]));assert.equal(captions[0].caption,'Test');p.stop();assert.equal(captions.at(-1),null)}finally{global.Audio=old}
});
test('Actual app host-only controls and captions stay separate from the board; loaded audio never needs upload',async()=>{
 const events={},storage=new Map(),app={innerHTML:'',className:'',querySelectorAll:()=>[],addEventListener:(k,fn)=>events[k]=fn};
 const ctx=vm.createContext({document:{querySelector:s=>s==='#app'?app:null,title:''},location:{protocol:'file:',search:'',origin:'null'},URLSearchParams,localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},console,setTimeout,clearTimeout,Math,Date});ctx.globalThis=ctx;ctx.window=ctx;ctx.matchMedia=()=>({matches:true});for(const name of ['game.js','art.js','racevoice.js','app.js'])vm.runInContext(fs.readFileSync(__dirname+'/'+name,'utf8'),ctx);
 const g=fixture();storage.set('cursa-boja-local-v1',JSON.stringify(g));async function click(action,data={}){await events.click({target:{closest:()=>({dataset:{action,...data},disabled:false})},preventDefault(){}})}
 await click('resumeLocal');assert(app.innerHTML.includes('Configuració d’àudio'));assert(app.innerHTML.includes('id="flaix-caption"'));await click('audio');assert(app.innerHTML.includes('id="music-file"'));assert(app.innerHTML.includes('no es puja a la sala'));await click('voiceToggle');assert.equal(storage.get('cursa-boja-voice-v1'),'off');await click('audioClose');assert(!app.innerHTML.includes('id="music-file"'));
 const html=fs.readFileSync(__dirname+'/index.html','utf8');assert(html.includes('racevoice.js'));assert(fs.readFileSync(__dirname+'/server.js','utf8').includes("'/racevoice.js':'racevoice.js'"));
});

test('2.9 existing sound effects are independent, match events once and respect mute',()=>{
 const g=fixture();let a=V.take(g);E.act(g,0,'roll',{value:2});let b=V.take(g);assert.equal(V.selectFx(a,b),'round');assert.equal(V.selectFx(b,b),null);
 a=b;E.act(g,0,'step');b=V.take(g);assert.equal(V.selectFx(a,b),'correct');
 const old=global.Audio,played=[];global.Audio=class{constructor(src){this.src=src;}addEventListener(){}play(){played.push(this.src);return Promise.resolve()}pause(){}};let enable=false;
 try{const fx=V.makeEffects({canPlay:()=>enable});fx.play('opening');assert.equal(played.length,0);enable=true;fx.play('opening');assert.equal(played.length,1);assert.equal(played[0],V.effects.opening);fx.stop()}finally{global.Audio=old}
 assert(Object.values(V.effects).every(a=>a.startsWith('data:audio/mpeg;base64,')));
});
test('2.9 actual UI: wrapped gift, negative revealed, save six, separate apply without movement',async()=>{
 const events={},storage=new Map(),app={innerHTML:'',className:'',querySelectorAll:()=>[],addEventListener:(k,fn)=>events[k]=fn};
 const ctx=vm.createContext({document:{querySelector:s=>s==='#app'?app:null,title:''},location:{protocol:'file:',search:'',origin:'null'},URLSearchParams,localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},console,setTimeout,clearTimeout,Math,Date});ctx.globalThis=ctx;ctx.window=ctx;ctx.matchMedia=()=>({matches:true});for(const name of ['game.js','art.js','racevoice.js','app.js'])vm.runInContext(fs.readFileSync(__dirname+'/'+name,'utf8'),ctx);
 const g=fixture();g.players[0].racer='astro';g.players[0].pos=17;g.players[1].pos=25;g.trackLayouts={0:{20:'surprise',8:'mud',26:'boost'}};const dice=[.01];E.act(g,0,'roll',{value:3},()=>dice.shift()??0);E.act(g,0,'step');storage.set('cursa-boja-local-v1',JSON.stringify(g));const read=()=>JSON.parse(storage.get('cursa-boja-local-v1'));
 async function click(action,data={}){await events.click({target:{closest:()=>({dataset:{action,...data},disabled:false})},preventDefault(){}})}
 await click('resumeLocal');assert(app.innerHTML.includes('Obre el regal!'));assert(!app.innerHTML.includes('Aplica el regal'));assert(!app.innerHTML.includes('Retrocedeix 1 casella'));assert.equal(read().players[0].pos,20);
 await click('step',{seat:0});assert(app.innerHTML.includes('REGAL OBERT · Encara no aplicat'));assert(app.innerHTML.includes('Retrocedeix 1 casella'));assert(app.innerHTML.includes('Tirada de salvació'));assert(!app.innerHTML.includes('Aplica el regal'));assert.equal(read().players[0].pos,20);
 await click('saveRoll',{seat:0,value:6});assert(app.innerHTML.includes('SALVAT!'));assert(app.innerHTML.includes('Aplica el regal'));assert.equal(read().players[0].pos,20);
 await click('giftApply',{seat:0});assert.equal(read().players[0].pos,20);assert.equal(read().pending.view.giftResult.delta,0);
 await click('audio');assert(app.innerHTML.includes('Efectes activats'));await click('fxToggle');assert.equal(storage.get('cursa-boja-fx-v1'),'off');await click('audioClose');assert(!app.innerHTML.includes('id="music-file"'));
});
test('2.9 affected mobile player sees its own save input, while the active rival waits',async()=>{
 const g=fixture();g.players[0].remote=true;g.players[1].remote=true;g.pending={view:{seat:0,stage:'saveRoll',save:{target:1,source:'world',name:'Tempesta',delta:-2,physical:true},at:Date.now(),travel:0}};
 async function render(actor){
  const events={},storage=new Map([['cursa-boja-session-v1',JSON.stringify({code:'ABC123',token:'phone'})]]);
  const app={innerHTML:'',className:'',querySelectorAll:()=>[],addEventListener:(k,fn)=>events[k]=fn};
  const ctx=vm.createContext({document:{querySelector:s=>s==='#app'?app:null,title:''},location:{protocol:'https:',search:'',origin:'https://test.example'},URLSearchParams,AbortSignal,fetch:async()=>({ok:true,json:async()=>({state:E.publicView(g,actor)})}),localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},console,setTimeout:()=>null,clearTimeout,Math,Date});ctx.globalThis=ctx;ctx.window=ctx;ctx.matchMedia=()=>({matches:true});for(const name of ['game.js','art.js','racevoice.js','app.js'])vm.runInContext(fs.readFileSync(__dirname+'/'+name,'utf8'),ctx);for(let i=0;i<5;i++)await new Promise(r=>setImmediate(r));return app.innerHTML;
 }
 const victim=await render(1),active=await render(0);
 assert(victim.includes('data-action="saveRoll"'));assert(victim.includes('data-seat="1"'));assert(victim.includes('Boo de Sucre'));assert(!victim.includes('Yeti Petit'));assert(!victim.includes('board-shell'));
 assert(active.includes('Esperem la seva tirada'));assert(!active.includes('data-action="saveRoll"'));assert(active.includes('Yeti Petit'));
});
