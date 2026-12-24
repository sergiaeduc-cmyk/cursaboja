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
