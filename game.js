/* Cursa Boja — original family racing game. Shared, deterministic rules (server and offline). */
(function(root,factory){const game=factory();if(typeof module==='object')module.exports=game;else root.CursaBoja=game})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const TRACKS=[
 {name:'Neó Tropical',theme:'neon',icon:'🌴',length:31,events:{5:'boost',10:'mud',15:'boost',20:'surprise',26:'boost'},forks:[{pos:7,safe:'Passeig de les palmeres',risky:'Trampolí tropical',icon:'🏄',good:4,bad:2},{pos:23,safe:'Camí de la platja',risky:'Drecera de la cascada',icon:'💦',good:4,bad:2}]},
 {name:'El Volcà Trapella',theme:'volcano',icon:'🌋',length:31,events:{4:'mud',8:'boost',12:'surprise',17:'mud',22:'boost',27:'surprise'},forks:[{pos:7,safe:'Camí del basalt',risky:'Túnel de lava',icon:'🌋',good:5,bad:3},{pos:24,safe:'Passera de pedra',risky:'Geiser de foc',icon:'🔥',good:5,bad:3}]},
 {name:'Glacera Galàctica',theme:'ice',icon:'🧊',length:31,events:{3:'ice',7:'boost',11:'ice',16:'mud',21:'ice',25:'surprise',29:'boost'},forks:[{pos:8,safe:'Sender de neu',risky:'Tobogan de gel',icon:'🛷',good:3,bad:1},{pos:23,safe:'Pont de neu',risky:'Vora de l’allau',icon:'❄️',good:4,bad:2}]},
 {name:'La Lluna Boja',theme:'space',icon:'🪐',length:31,events:{4:'boost',9:'surprise',13:'mud',18:'portal',23:'surprise',28:'mud'},forks:[{pos:7,safe:'Passarel·la lunar',risky:'Portal inestable',icon:'🪐',good:5,bad:3},{pos:24,safe:'Òrbita estable',risky:'Salt gravitatori',icon:'🚀',good:4,bad:2}]}
];
function trackFor(st){const base=TRACKS[st.track];return {...base,events:st.trackLayouts?.[st.track]||base.events}}
function randomLayout(st,rng){
 const track=TRACKS[st.track],kinds=['boost','mud','surprise'];
 if(track.theme==='ice')kinds.push('ice');else if(track.theme==='space')kinds.push('portal');
 else if(rng()<.5)kinds.push(track.theme==='volcano'?'portal':'ice');
 const count=5+rand(rng,3),blocked=new Set(track.forks.map(f=>f.pos)),events={};
 // Stratify the board so hazards are not clustered at start or finish.
 const choices=[];for(let i=3;i<track.length-1;i++)if(!blocked.has(i))choices.push(i);
 const positions=[];for(let i=0;i<count;i++){const a=Math.floor(i*choices.length/count),b=Math.floor((i+1)*choices.length/count);positions.push(choices[a+rand(rng,b-a)])}
 const effects=shuffle(kinds,rng);while(effects.length<count)effects.push(kinds[rand(rng,kinds.length)]);
 const order=shuffle(effects,rng);positions.forEach((p,i)=>events[p]=order[i]);return events;
}
const eventInfo={boost:{icon:'⚡',name:'Turbo',text:'+2 caselles'},mud:{icon:'🌀',name:'Parany',text:'−2 caselles'},ice:{icon:'❄️',name:'Gel',text:'+1 casella'},surprise:{icon:'🎁',name:'Sorpresa',text:'Entre −1 i +3'},portal:{icon:'🪐',name:'Portal',text:'+3 caselles'}};
const entries=[
 ['rocket','Coetó','🚀','#ff755d','Turbo de llançament','Amb un 5 o un 6, avança 2 caselles extra.'],
 ['bounce','Boti','🏀','#ffae52','Rebot','Si surt 1 o 2, torna a tirar (es queda la segona tirada).'],
 ['turtle','Tortugueta Turbo','🐢','#7cce87','Sense presses','Mai avança menys de 3 caselles amb el dau.'],
 ['storm','Llampa','⚡','#f6d766','Descàrrega','Amb un 6, avança 3 caselles extra.'],
 ['ghost','Boo de Sucre','👻','#b7a4ff','Intangible','Els paranys i les sorpreses negatives no li afecten.'],
 ['kangaroo','Saltiró','🦘','#dc9a60','Saltar obstacles','Si aterra amb un altre corredor, salta 2 caselles (un cop per torn).'],
 ['magnet','Imant-Man','🧲','#fa666e','Atracció','Si hi ha un rival 1–3 caselles al davant, avança 2 més.'],
 ['slime','Bava','🟢','#9be85a','Empenta enganxosa','Si aterra amb algun rival, el primer retrocedeix una casella (un cop per torn).'],
 ['penguin','Pingu Gelat','🐧','#64caff','Mestre del gel','Les caselles de gel donen 3 caselles extra en lloc d’1.'],
 ['cheetah','Fletxa','🐆','#f1b64c','Ritme imparell','Amb un nombre imparell al dau, avança 1 més.'],
 ['clock','Cronobot','🤖','#a7bddd','Metronòmic','Cada segon torn propi, avança 2 caselles extra.'],
 ['yeti','Yeti Petit','🌨️','#9cdbef','Despertar','Si va últim en solitari o empatat, i no és a la sortida, guanya 2 caselles.'],
 ['pirate','Capità Patapum','🏴‍☠️','#f36575','Canó de confeti','Amb un 6, el rival més proper al davant retrocedeix 2 caselles.'],
 ['astro','Cosmonauta Cloc','👨‍🚀','#88baa6','Gravetat zero','Els portals li donen 5 caselles extra en lloc de 3.'],
 ['cat','Mèu Mèu','🐱','#fdbd8a','Tercera vida','Amb un 3, avança 3 caselles extra.'],
 ['ninja','Ninjo','🥷','#707bd8','Pas silenciós','Cada rival que sobrepassa amb el dau (sense comptar els empatats a l’arribada) dona +1, màxim +2.'],
 ['unicorn','Unicorn Espurna','🦄','#fc9de0','Purpurina','Si encara no ha arribat a la meitat, avança 1 més.'],
 ['dragon','Drac Bruf','🐲','#f68a4b','Foc turbo','Un cop per cursa, activa el foc abans de tirar: +4 caselles.','active'],
 ['frog','Granotxa','🐸','#8bdb74','Salt inesperat','Amb un 1, avança 5 caselles en lloc d’1.'],
 ['octopus','Pop-Pop','🐙','#b27cf7','Abraçada múltiple','Si té dos o més rivals a 2 caselles o menys, guanya 2 caselles.'],
 ['wizard','Magí','🧙','#ab82e7','Teletransport','Un cop per cursa, abans de tirar, salta +4 caselles.','active'],
 ['robot','Robòtic 404','🦾','#83a9da','Codi 3-4','Amb un 3 o un 4, avança 2 més.'],
 ['fox','Guineu Flash','🦊','#f49a50','Sortida en grup','Si comparteix casella després de la sortida (al principi del torn o quan hi arriba algú), avança 2 caselles. Una vegada per torn.'],
 ['snail','Cargol de Carreres','🐌','#92c78d','A poc a poc','Amb un 1 o un 2, avança 4 caselles.'],
 ['parrot','Loro Xerrameca','🦜','#f5c95d','Eco del dau','Amb un 1, copia l’última tirada si era superior.'],
 ['meteor','Meteorito','☄️','#fa8557','Impacte còsmic','Un cop per cursa, abans de tirar, activa +5 caselles i conserva un escut fins al següent parany o sorpresa negativa.','active'],
 ['chef','Xef Truita','👨‍🍳','#ffc68d','Doble ració','Amb un 2, avança 4 caselles extra.'],
 ['donut','Dònut Desbocat','🍩','#e8a4c9','Parell dolç','Amb un nombre parell al dau, avança 1 més.'],
 ['dancer','Ballaroc','🩰','#ed92bf','Pirueta','Si cau en un parany, l’esquiva i avança 1 més.'],
 ['drum','Tamborí','🥁','#efd277','Ritme contagiós','Si la tirada anterior ha estat un 6 (la del corredor que acabava de jugar), guanya 2 caselles.'],
 ['beaver','Castor Fuster','🦫','#cda383','Ponteig','Si travessa algun parany sense caure-hi, avança 2 més.'],
 ['detective','Detectiu Pista','🔎','#84c9d3','Pista secreta','Si el moviment el deixa sobre una casella de sorpresa, suma 2 després de l’efecte.'],
 ['mummy','Mòmia Molla','🧻','#d9cd9f','Embenat elàstic','Amb un 1, en mou 3 i el rival més proper al davant perd 1 casella.'],
 ['chameleon','Camaleó Kiko','🦎','#63d4b8','Canvi de color','Un cop per cursa, tria una tirada de 6 en lloc del dau.','active'],
 ['witch','Bruixa de Bossa','🧹','#b38acb','Encant turbo','Les caselles turbo li donen +4 en lloc de +2.'],
 ['skate','Skate Pau','🛹','#6bd7e3','Esprint baixada','Quan sobrepassa almenys un rival amb el dau, avança 2 més.'],
 ['oracle','Oracle Ovelleta','🐑','#dfd8ff','Profecia','Si el líder és almenys 6 caselles més endavant, avança 3 més.'],
 ['jelly','Gelatina DJ','🪩','#f8a5ff','Festa disco','Un cop per cursa, abans de tirar, activa +3 i el rival més proper enrere avança 1.','active']
];
const RACERS=entries.map(([id,name,icon,color,power,desc,mode])=>({id,name,icon,color,power,desc,active:mode==='active'}));
const BY=Object.fromEntries(RACERS.map(r=>[r.id,r]));
const colors=['#ff7063','#68d8f6','#ffce60','#b7a2ff','#66e4ad','#ff91d2','#fa9d54','#c0ee72'];
const rand=(rng,n)=>Math.min(n-1,Math.floor(rng()*n));const die=rng=>1+rand(rng,6);
function shuffle(a,rng){a=a.slice();for(let i=a.length-1;i>0;i--){const j=rand(rng,i+1);[a[i],a[j]]=[a[j],a[i]]}return a}
function assert(x,msg){if(!x)throw Error(msg)}
function newGame(){return {phase:'lobby',rev:0,rounds:4,players:[],race:0,turn:-1,track:0,market:[],deck:[],draftOrder:[],draftIndex:0,finish:[],last:null,log:[],history:[],pending:null,armed:false,diceMode:'virtual',raceTurns:0,worldEvents:[],trackLayouts:{},created:Date.now()}}
function validName(name){return String(name||'').trim().replace(/\s+/g,' ').slice(0,20)}
function addPlayer(st,name,remote=false){assert(st.phase==='lobby','La partida ja ha començat.');assert(st.players.length<8,'La sala és plena.');name=validName(name);assert(name.length>0,'Escriu un nom.');assert(!st.players.some(p=>p.name.toLocaleLowerCase()===name.toLocaleLowerCase()),'Aquest nom ja està ocupat.');const p={name,remote,team:[],used:[],choice:null,score:0,pos:0,racer:null,turns:0,powerUsed:false,meteorShield:false,trickUsed:false,routeSpent:[],color:colors[st.players.length]};st.players.push(p);return st.players.length-1}
function log(st,text){st.log=[text,...st.log].slice(0,8)}
function refill(st){while(st.market.length<6&&st.deck.length)st.market.push(st.deck.shift())}
function start(st,rng,mode){assert(st.phase==='lobby','Ja heu començat.');assert(st.players.length>=2,'Calen almenys dos jugadors.');const n=st.players.length;st.deck=shuffle(RACERS.map(r=>r.id),rng);st.market=[];st.race=0;st.track=0;st.history=[];st.finish=[];st.last=null;st.log=[];st.raceTurns=0;st.worldEvents=[];st.players.forEach(p=>{p.team=[];p.used=[];p.score=0;p.choice=null;p.racer=null;p.pos=0})
 if(mode==='quick'){for(let i=0;i<4;i++)for(const p of st.players)p.team.push(st.deck.shift());st.phase='choose';st.turn=-1;log(st,'Els equips sorpresa ja estan repartits! Trieu corredor.');return}
 let order=shuffle(st.players.map((_,i)=>i),rng);st.draftOrder=Array.from({length:4},(_,r)=>r%2?order.slice().reverse():order.slice()).flat();st.draftIndex=0;st.turn=st.draftOrder[0];refill(st);st.phase='draft';log(st,'Trieu quatre atletes amb poders diferents!');}
function draft(st,seat,id){assert(st.phase==='draft'&&seat===st.turn,'No és el teu torn de fitxatge.');assert(st.market.includes(id),'Aquest atleta ja no és disponible.');st.market.splice(st.market.indexOf(id),1);st.players[seat].team.push(id);log(st,st.players[seat].name+' ha fitxat '+BY[id].name+'!');refill(st);st.draftIndex++;if(st.draftIndex===st.draftOrder.length){st.phase='choose';st.turn=-1;log(st,'Equips llestos! Trieu el corredor de la primera cursa.')}else st.turn=st.draftOrder[st.draftIndex]}
function choose(st,seat,id,rng){assert(st.phase==='choose','Ara no es tria atleta.');const p=st.players[seat];assert(p.team.includes(id)&&!p.used.includes(id),'Aquest atleta no està disponible.');p.choice=id;if(st.players.every(q=>q.choice)){st.players.forEach(q=>{q.racer=q.choice;q.used.push(q.choice);q.choice=null;q.pos=0;q.turns=0;q.powerUsed=false;q.meteorShield=false;q.trickUsed=false;q.routeSpent=[]});st.finish=[];st.last=null;st.pending=null;st.armed=false;st.raceTurns=0;st.worldEvents=[];st.phase='race';st.turn=rand(rng,st.players.length);st.trackLayouts=st.trackLayouts||{};st.trackLayouts[st.track]=randomLayout(st,rng);log(st,trackFor(st).name+'! Comença '+st.players[st.turn].name+'.')}}
function isFinished(st,seat){return st.finish.includes(seat)}
function nearest(st,seat,dir){let p=st.players[seat],best=-1,bestDist=Infinity;st.players.forEach((q,i)=>{if(i===seat||isFinished(st,i))return;let dist=(q.pos-p.pos)*dir;if(dist>0&&dist<bestDist){best=i;bestDist=dist}});return best}
function podiumNeeded(st){return Math.min(3,st.players.length)}
// A contact is a real landing, not merely passing over a tile. Each contact
// power can fire once per turn, including landings caused by other powers.
function contactPowers(st,landed,used,notes){
 const limit=trackFor(st).length,players=st.players;
 const eligible=i=>!isFinished(st,i)&&players[i].pos>0&&players[i].pos<limit;
 const queue=[...new Set(landed)];
 while(queue.length){
  const i=queue.shift(),p=players[i];if(!eligible(i))continue;
  const rivals=players.map((q,j)=>j).filter(j=>j!==i&&eligible(j)&&players[j].pos===p.pos);
  if(!rivals.length)continue;
  // Snapshot the shared square first: a shove must not erase the fact that
  // a Fox was contacted. Resolve the arriving athlete, then each Fox.
  if(!used.has(i)&&['kangaroo','slime'].includes(p.racer)){
   used.add(i);
   if(p.racer==='kangaroo'){p.pos=Math.min(limit,p.pos+2);notes.push(p.name+' · '+BY.kangaroo.power+' +2');queue.push(i)}
   else{const j=rivals[0],q=players[j];q.pos=Math.max(0,q.pos-1);notes.push(p.name+' · '+q.name+' rellisca −1');queue.push(j)}
  }
  for(const j of [i,...rivals]){
   const q=players[j];if(q.racer!=='fox'||used.has(j))continue;
   used.add(j);q.pos=Math.min(limit,q.pos+2);notes.push(q.name+' · '+BY.fox.power+' +2');queue.push(j);
  }
 }
}
function scoreArrivals(st,seat){
 const limit=trackFor(st).length;
 const finishers=[seat,...st.players.map((_,i)=>i).filter(i=>i!==seat)].filter(i=>!isFinished(st,i)&&st.players[i].pos>=limit);
 for(const i of finishers){if(st.finish.length>=podiumNeeded(st))break;const q=st.players[i];st.finish.push(i);const rank=st.finish.length,pts=[6,4,2][rank-1]||0;q.score+=pts;log(st,'🏁 '+q.name+' arriba en '+rank+'.a posició! +'+pts+' punts.')}
 if(st.finish.length>=podiumNeeded(st)){
  if(st.phase!=='raceEnd')st.history.push({track:st.track,finish:st.finish.slice(),scores:st.players.map(q=>q.score),race:st.race});
  st.phase='raceEnd';st.turn=-1;return;
 }
 let nxt=seat;do{nxt=(nxt+1)%st.players.length}while(isFinished(st,nxt));st.turn=nxt;
}
// Every special-square landing uses the same athlete-specific effects.
function tileEffect(p,tile,rng,notes){
 const r=BY[p.racer];let effect=0;
 if(tile==='boost'){effect=r.id==='witch'?4:2;if(r.id==='witch')notes.push(r.power+': +4 en total')}
 if(tile==='mud'){
  effect=r.id==='ghost'?0:r.id==='dancer'?1:-2;
  if(r.id==='ghost')notes.push(r.power+': parany ignorat');
  if(r.id==='dancer')notes.push(r.power+': parany esquivat, +1');
  if(r.id==='meteor'&&p.meteorShield){effect=0;p.meteorShield=false;notes.push('Escut còsmic: parany esquivat')}
 }
 if(tile==='ice'){effect=r.id==='penguin'?3:1;if(r.id==='penguin')notes.push(r.power+': +3 en total')}
 if(tile==='portal'){effect=r.id==='astro'?5:3;if(r.id==='astro')notes.push(r.power+': +5 en total')}
 if(tile==='surprise'){
  effect=[-1,1,2,3][rand(rng,4)];
  if(effect<0&&r.id==='ghost'){effect=0;notes.push(r.power+': sorpresa negativa ignorada')}
  if(effect<0&&r.id==='meteor'&&p.meteorShield){effect=0;p.meteorShield=false;notes.push('Escut còsmic: sorpresa negativa esquivada')}
  if(r.id==='detective'){effect+=2;notes.push(r.power+' +2')}
 }
 return effect;
}
function roll(st,seat,usePower,rng,route=null){
 assert(st.phase==='race'&&st.turn===seat&&!isFinished(st,seat),'No és el teu torn de cursa.');
 const p=st.players[seat],r=BY[p.racer],track=trackFor(st);assert(r,'Atleta no vàlid.');
 if(usePower)assert(r.active&&!p.powerUsed,'Aquest poder ja no està disponible.');
 let first=usePower&&r.id==='chameleon'?6:die(rng),d=first,move=d,notes=[],before=p.pos,prev=st.last?.die||0,others=st.players.map((q,i)=>({i,pos:q.pos})).filter(q=>q.i!==seat&&!isFinished(st,q.i));
 const bonus=(n,why)=>{move+=n;notes.push(why+' +'+n)};
 let foxUsed=false;
 if(usePower){p.powerUsed=true;if(r.id==='chameleon'){d=6;move=6;notes.push('Canvi de color: 6!')}else if(r.id==='meteor'){bonus(5,'Impacte còsmic');p.meteorShield=true;notes.push('Escut còsmic preparat')}else if(r.id==='jelly'){bonus(3,'Festa disco');const i=nearest(st,seat,-1);if(i>=0){st.players[i].pos=Math.min(track.length-1,st.players[i].pos+1);notes.push(st.players[i].name+' també balla +1')}}else bonus(4,r.power)}
 p.turns++;
 switch(r.id){
  case 'rocket':if(d>=5)bonus(2,r.power);break;
  case 'bounce':if(d<=2){d=die(rng);move=d;notes.push('Rebot: nou dau '+d)}break;
  case 'turtle':if(d<3){move=3;notes.push('Sense presses: 3')}break;
  case 'storm':if(d===6)bonus(3,r.power);break;
  case 'magnet':if(others.some(q=>q.pos>before&&q.pos<=before+3))bonus(2,r.power);break;
  case 'cheetah':if(d%2)bonus(1,r.power);break;
  case 'clock':if(p.turns%2===0)bonus(2,r.power);break;
  case 'yeti':if(before>0&&others.length&&others.every(q=>q.pos>=before))bonus(2,r.power);break;
  case 'pirate':if(d===6){const i=nearest(st,seat,1);if(i>=0){st.players[i].pos=Math.max(0,st.players[i].pos-2);notes.push('Confeti! '+st.players[i].name+' −2')}}break;
  case 'cat':if(d===3)bonus(3,r.power);break;
  case 'ninja':{const n=Math.min(2,others.filter(q=>q.pos>before&&q.pos<before+move).length);if(n)bonus(n,r.power);break}
  case 'unicorn':if(before<track.length/2)bonus(1,r.power);break;
  case 'frog':if(d===1){move=5;notes.push('Salt! 5 caselles')}break;
  case 'octopus':if(others.filter(q=>Math.abs(q.pos-before)<=2).length>=2)bonus(2,r.power);break;
  case 'robot':if(d===3||d===4)bonus(2,r.power);break;
  case 'fox':if(before>0&&others.some(q=>q.pos===before)){bonus(2,r.power);foxUsed=true}break;
  case 'snail':if(d<=2){move=4;notes.push('Cargol turbo: 4')}break;
  case 'parrot':if(d===1&&prev>d){move=prev;notes.push('Eco: '+prev)}break;
  case 'chef':if(d===2)bonus(4,r.power);break;
  case 'donut':if(d%2===0)bonus(1,r.power);break;
  case 'drum':if(prev===6)bonus(2,r.power);break;
  case 'beaver':if(Object.entries(track.events).some(([pos,e])=>e==='mud'&&+pos>before&&+pos<before+move))bonus(2,r.power);break;
  case 'mummy':if(d===1){move=3;notes.push('Embenat elàstic: 3');const i=nearest(st,seat,1);if(i>=0){st.players[i].pos=Math.max(0,st.players[i].pos-1);notes.push(st.players[i].name+' −1')}}break;
  case 'skate':if(others.some(q=>q.pos>before&&q.pos<before+move))bonus(2,r.power);break;
  case 'oracle':if(others.some(q=>q.pos>=before+6))bonus(3,r.power);break;
 }
 if(route){p.routeSpent=[...new Set([...(p.routeSpent||[]),route.pos])];move=Math.max(0,move+route.effect);notes.push(route.name+': '+(route.effect>=0?'+':'')+route.effect)}
 let at=Math.min(track.length,before+move);const landing=at,preNotes=notes.slice(),prePositions=st.players.map(q=>q.pos);
 const contactUsed=new Set(foxUsed?[seat]:[]);
 p.pos=at;
 contactPowers(st,[seat,...others.filter(q=>q.pos!==st.players[q.i].pos).map(q=>q.i)],contactUsed,notes);
 at=p.pos;
 const collisionAt=at,collisionNotes=notes.slice(preNotes.length),collisionPositions=st.players.map(q=>q.pos);let tile=at!==before?track.events[at]:null,effect=0;
 const preTileShield=!!p.meteorShield,preTileContactUsed=[...contactUsed];
 const tileNotesStart=notes.length;
 effect=tileEffect(p,tile,rng,notes);
 if(tile){notes.push(eventInfo[tile].name+': '+(effect>0?'+':'')+effect);p.pos=Math.max(0,Math.min(track.length,at+effect))}
 const tileAt=p.pos,tilePositions=st.players.map(q=>q.pos),tileNotes=notes.slice(tileNotesStart);
 if(tile&&tileAt!==at)contactPowers(st,[seat],contactUsed,notes);
 at=p.pos;
 const postNotes=notes.slice(tileNotesStart+tileNotes.length);
 st.last={seat,first,die:d,before,after:at,notes,landing,preNotes,prePositions,collisionAt,collisionNotes,collisionPositions,tile:tile||null,effect,preTileShield,preTileContactUsed,tileAt,tilePositions,tileNotes,postNotes,contactUsed:[...contactUsed],at:Date.now()};
 log(st,p.name+' · '+r.name+' · 🎲 '+d+' · '+(at-before>=0?'+':'')+(at-before)+' caselles'+(notes.length?' · '+notes.join(' · '):''));
 scoreArrivals(st,seat);

}

// A physical-board-style turn: resolve the same rules in stages and keep the
// next step on the active player's command. The private plan never leaves the server.
function assertTurn(st,seat){assert(st.phase==='race'&&st.turn===seat&&!isFinished(st,seat),'No és el teu torn de cursa.')}
function arm(st,seat,on){assertTurn(st,seat);assert(!st.pending,'El dau ja està tirat.');const p=st.players[seat];assert(BY[p.racer].active&&!p.powerUsed,'Aquest poder ja no està disponible.');st.armed=on}
function findFork(st,seat,t){
 if(st.forksEnabled===false)return null; // isolated classic-mode power fixtures, optional older save
 const p=st.players[seat];const used=p.routeSpent||[];
 return (trackFor(st).forks||[]).find(f=>!used.includes(f.pos)&&t.before<=f.pos&&t.landing>=f.pos&&t.landing>t.before)||null;
}
function physicalMode(st){return st.diceMode==='physical'}
function checkedDie(value){assert(Number.isInteger(value)&&value>=1&&value<=6,'Introdueix el resultat real del dau (1–6).');return value}
function rawDie(n){return (n-.5)/6}
function buildRoll(st,seat,active,rng,manual=[]){
 const outcome=JSON.parse(JSON.stringify(st));outcome.pending=null;outcome.armed=false;const draws=[];let i=0;
 roll(outcome,seat,active,()=>{const x=i<manual.length?rawDie(manual[i++]):rng();draws.push(x);return x});
 return {outcome,draws,fork:findFork(st,seat,outcome.last)};
}
function moveView(pending,seat,active,flags={}){
 const t=pending.outcome.last,fork=pending.fork;
 // Active powers are already expressly armed before rolling; Boti has an
 // explicit second throw. Every other triggered die power is confirmed first.
 const r=BY[pending.outcome.players[seat].racer],distance=t.landing-t.before;
 const power=!r.active&&r.id!=='bounce'&&t.preNotes.length?{
   name:r.power,description:r.desc,notes:t.preNotes.slice(),baseDie:t.die,
   baseDistance:Math.min(t.die,trackFor(pending.outcome).length-t.before),
   distance,bonus:distance-Math.min(t.die,trackFor(pending.outcome).length-t.before)
 }:null;
 return {stage:power?'power':fork?'route':'move',seat,die:t.die,active,rolling:false,at:Date.now(),...(power?{power,distance:null,notes:[]}:fork?{route:fork}:{distance,notes:t.preNotes.slice()}),...flags};
}
function begin(st,seat,usePower,rng,value){
 assertTurn(st,seat);assert(!st.pending,'Acaba aquesta tirada abans de tornar a tirar.');
 const p=st.players[seat],active=!!(st.armed||usePower);if(active)assert(BY[p.racer].active&&!p.powerUsed,'Aquest poder ja no està disponible.');
 const physical=physicalMode(st),fixed=active&&p.racer==='chameleon';
 if(!physical||fixed)assert(value===undefined||value===null,'Aquest dau el resol el joc.');
 const manual=physical&&!fixed?[checkedDie(value)]:[];
 if(physical&&p.racer==='bounce'&&manual[0]<=2){
  // The actual second throw must be entered independently. No outcome is
  // calculated or exposed until the player reports that second physical die.
  st.pending={view:{stage:'die',seat,die:manual[0],reroll:true,active,rolling:false,physical:true,at:Date.now()},physicalFirst:manual[0]};return;
 }
 const pending=buildRoll(st,seat,active,rng,manual),t=pending.outcome.last,reroll=p.racer==='bounce'&&t.first<=2;
 let view=moveView(pending,seat,active,{rolling:!physical&&!fixed,fixed,physical});
 if(reroll)view={stage:'die',seat,die:t.first,reroll,active,rolling:true,physical:false,at:Date.now()};
 st.pending={...pending,view};
}
function physicalReroll(st,seat,value,rng){
 assertTurn(st,seat);const p=st.pending,v=p?.view;assert(physicalMode(st)&&v?.stage==='die'&&p.physicalFirst,'No hi ha cap segona tirada física pendent.');
 const second=checkedDie(value),next=buildRoll(st,seat,v.active,rng,[p.physicalFirst,second]);
 next.view=moveView(next,seat,v.active,{physical:true,rerolled:true});st.pending=next;
}
function applyRoute(st,seat,path,riskDie,rng){
 const pending=st.pending,v=pending.view,f=pending.fork;
 const delta=path==='risk'?(riskDie>=4?f.good:-f.bad):0,name=path==='risk'?f.risky:f.safe;
 const route={pos:f.pos,effect:delta,name};const outcome=JSON.parse(JSON.stringify(st));outcome.pending=null;outcome.armed=false;
 let i=0;roll(outcome,seat,v.active,()=>i<pending.draws.length?pending.draws[i++]:rng(),route);
 const t=outcome.last;pending.outcome=outcome;pending.fork=null;v.stage='move';v.route=null;v.rolling=path==='risk'&&!physicalMode(st);v.fixed=false;v.die=t.die;v.distance=t.landing-t.before;v.notes=t.preNotes.slice();v.routeResult={path,name,die:riskDie,effect:delta};v.at=Date.now();
}
function chooseRoute(st,seat,path,rng){
 assertTurn(st,seat);const pending=st.pending,v=pending?.view,f=pending?.fork;assert(v?.stage==='route'&&f,'Ara no hi ha cap bifurcació.');
 assert(path==='safe'||path==='risk','Tria un dels dos camins.');
 // The risky path is chosen first, then its die is a distinct action.
 if(path==='risk'){v.stage='routeRoll';v.rolling=false;v.fixed=false;v.at=Date.now();return}
 applyRoute(st,seat,'safe',null,rng);
}
function riskRoll(st,seat,value,rng){
 assertTurn(st,seat);assert(st.pending?.view?.stage==='routeRoll'&&st.pending.fork,'No hi ha cap dau de drecera pendent.');
 const physical=physicalMode(st);
 if(!physical)assert(value===undefined||value===null,'El dau de la drecera virtual el resol el joc.');
 const result=physical?checkedDie(value):die(rng);applyRoute(st,seat,'risk',result,rng);
}

// Weather deck: environmental incidents are separate from landing squares,
// racer powers and Picardia. They cannot score/chain effects or consume powers.
const WORLD_EVENTS={
 neon:[
  {id:'tornado',icon:'🌪️',name:'Tornado tropical!',desc:'Una bufada gegant frena els líders 2 caselles i empeny els darrers 1.',visual:'tornado',pattern:'frontRear',front:-2,rear:1},
  {id:'tide',icon:'🌊',name:'Onada de sobte!',desc:'Una onada escombra la platja: els corredors de darrere suren 2 caselles endavant.',visual:'tide',pattern:'rear',rear:2}
 ],
 volcano:[
  {id:'dragon',icon:'🐉',name:'Un drac a la pista!',desc:'El drac tanca el pas als líders: retrocedeixen 2 caselles mentre la cua avança 1.',visual:'dragon',pattern:'frontRear',front:-2,rear:1},
  {id:'eruption',icon:'🌋',name:'Erupció trapella!',desc:'Una onada de calor impulsa els darrers 2 caselles fins a zona segura.',visual:'eruption',pattern:'rear',rear:2}
 ],
 ice:[
  {id:'avalanche',icon:'❄️',name:'Allau gegant!',desc:'La neu arrossega els líders 2 caselles enrere i els darrers es llisquen 1 endavant.',visual:'avalanche',pattern:'frontRear',front:-2,rear:1},
  {id:'blizzard',icon:'🌬️',name:'Vent del nord!',desc:'Una ratxa de vent empeny els darrers 2 caselles sobre el gel.',visual:'blizzard',pattern:'rear',rear:2}
 ],
 space:[
  {id:'meteorShower',icon:'☄️',name:'Pluja de meteorits!',desc:'Els líders esquiven un meteorit i retrocedeixen 2; els darrers guanyen 1 casella.',visual:'meteor',pattern:'frontRear',front:-2,rear:1},
  {id:'antigravity',icon:'🛸',name:'Onada antigravetat!',desc:'Una nau genera antigravetat i els darrers planegen 2 caselles endavant.',visual:'antigravity',pattern:'rear',rear:2}
 ]
};
function queueWorldEvent(st,pending,rng){
 const v=pending.view,o=pending.outcome;
 if(v.worldCounted)return false;
 v.worldCounted=true;st.raceTurns=(st.raceTurns||0)+1;o.raceTurns=st.raceTurns;
 st.worldEvents=st.worldEvents||[];o.worldEvents=st.worldEvents.slice();
 // Four to sixteen turns, depending on field size; no event interrupts unfinished
 // normal actions or a completed podium. Each incident is selected once.
 const count=st.worldEvents.length,n=st.players.length;
 if(count>=2||st.raceTurns<(count===0?2*n:4*n)||o.phase==='raceEnd')return false;
 const track=trackFor(st),eligible=st.players.map((q,i)=>({i,pos:q.pos})).filter(q=>!isFinished(st,q.i)&&!o.finish.includes(q.i)&&q.pos<track.length);
 if(eligible.length<2)return false;
 const available=(WORLD_EVENTS[track.theme]||[]).filter(card=>!st.worldEvents.includes(card.id));
 if(!available.length)return false;
 const card=available[rand(rng,available.length)],front=Math.max(...eligible.map(q=>q.pos)),rear=Math.min(...eligible.map(q=>q.pos));
 // Tied leaders and trailers receive identical treatment. When everyone ties,
 // only the helping part applies. No incident can push a racer into the finish.
 const changes=eligible.map(q=>{
  let delta=0;if(card.pattern==='frontRear'&&front!==rear&&q.pos===front)delta=card.front;
  else if(q.pos===rear)delta=card.rear;
  const to=Math.max(0,Math.min(track.length-1,q.pos+delta));return {seat:q.i,from:q.pos,to,delta:to-q.pos};
 }).filter(x=>x.delta!==0);
 if(!changes.length)return false;
 v.stage='worldEvent';v.worldEvent={id:card.id,icon:card.icon,name:card.name,desc:card.desc,visual:card.visual,changes,allTied:front===rear};v.travel=0;v.rolling=false;v.at=Date.now();return true;
}
// Record actual moves, not passed squares. A later contact displacement can
// change the resting square; resolve it after contact. The same runner/square
// may activate only once in the entire current turn (including world/duel).
function rememberLandings(pending,indices){
 pending.chainCandidates=[...new Set([...(pending.chainCandidates||[]),...indices])];
}
function markTile(pending,seat,pos){
 pending.chainSeen=[...new Set([...(pending.chainSeen||[]),seat+':'+pos])];
}
function queueChainTile(st,pending,nextStage){
 const v=pending.view,o=pending.outcome,track=trackFor(st),seen=new Set(pending.chainSeen||[]);
 const ordered=(pending.chainCandidates||[]).slice().sort((a,b)=>(a-v.seat+st.players.length)%st.players.length-(b-v.seat+st.players.length)%st.players.length);
 const target=ordered.find(i=>{
  const q=st.players[i];return q&&q.pos>0&&q.pos<track.length&&!isFinished(st,i)&&!o.finish.includes(i)&&track.events[q.pos]&&!seen.has(i+':'+q.pos);
 });
 if(target===undefined){pending.chainCandidates=[];return false}
 pending.chainCandidates=(pending.chainCandidates||[]).filter(i=>i!==target);
 const pos=st.players[target].pos,tile=track.events[pos];pending.chainTile={target,pos,tile,nextStage};
 v.stage='chainTile';v.tile=tile;v.tileTarget=target;v.tilePos=pos;v.podiumComplete=false;v.rolling=false;return true;
}
// Opening a gift only reveals its frozen outcome. The separate apply action
// commits movement and any shield consumption; duplicate opens cannot apply.
function openGift(st,pending,rng,chain=false){
 const v=pending.view,o=pending.outcome,t=o.last;
 const target=chain?pending.chainTile.target:v.seat,pos=st.players[target].pos;
 let effect,delta,notes,shield;
 if(chain){
  const copy={...o.players[target]};notes=[];
  effect=tileEffect(copy,'surprise',rng,notes);
  delta=Math.max(0,Math.min(trackFor(st).length,pos+effect))-pos;
  shield=!!copy.meteorShield;
  notes.push(st.players[target].name+' · '+eventInfo.surprise.name+': '+(effect>0?'+':'')+effect);
 }else{
  effect=t.effect;delta=(t.tileAt??t.after)-pos;
  notes=t.tileNotes.slice();shield=!!o.players[target].meteorShield;
 }
 pending.giftPlan={chain,target,pos,effect,delta,notes:notes.slice(),shield};
 v.stage='giftRead';v.giftResult=null;v.giftPreview={target,effect,delta,notes:notes.slice(),at:Date.now()};
 v.travel=0;v.rolling=false;v.at=Date.now();
 if(offerSave(st,target,'gift',eventInfo.surprise.name,delta))v.stage='saveRoll';
}
function applyChainTile(st,pending,rng,moveTo,gift=null){
 const v=pending.view,o=pending.outcome,t=pending.chainTile;
 assert(t&&st.players[t.target].pos===t.pos,'Aquesta casella ja no està ocupada.');
 const {target,pos,tile,nextStage}=t,q=o.players[target],notes=[];
 markTile(pending,target,pos);const effect=gift?gift.effect:tileEffect(q,tile,rng,notes),limit=trackFor(st).length;
 if(gift){q.meteorShield=gift.shield;notes.push(...gift.notes.slice(0,-1))}
 q.pos=Math.max(0,Math.min(limit,pos+effect));
 const summary=st.players[target].name+' · '+eventInfo[tile].name+': '+(effect>0?'+':'')+effect;
 notes.push(summary);o.last.notes.push(...notes);o.last.after=o.players[v.seat].pos;
 st.players[target].meteorShield=!!q.meteorShield;
 moveTo(o.players[v.seat].pos,o.players.map(p=>p.pos),notes);
 log(o,summary);log(st,summary);scoreArrivals(o,v.seat);
 if(tile==='surprise')v.giftResult={delta:q.pos-pos,effect,at:Date.now(),target};
 else v.giftResult=null;
 v.stage=nextStage;v.tile=null;v.tileTarget=null;v.tilePos=null;v.notes=notes.slice();v.podiumComplete=o.phase==='raceEnd';pending.chainTile=null;v.at=Date.now();
 if(q.pos!==pos)queueExtraContacts(st,pending,[target],nextStage);
 // A contact may itself create another special landing. Do not preview it
 // until the current movement/contact has visibly resolved.
 if(v.stage===nextStage)queueChainTile(st,pending,nextStage);
}

// Forced movement also creates contact. Preview it as a separate visible step.
function queueExtraContacts(st,pending,landed,nextStage){
 const o=pending.outcome,v=pending.view,notes=[],used=new Set(o.last.contactUsed||[]);
 const projected=JSON.parse(JSON.stringify(o));contactPowers(projected,landed,used,notes);
 if(!notes.length)return;
 o.last.contactUsed=[...used];o.last.notes.push(...notes);o.players.forEach((q,i)=>q.pos=projected.players[i].pos);o.last.after=o.players[v.seat].pos;
 scoreArrivals(o,v.seat);
 pending.extraContact={positions:o.players.map(q=>q.pos),notes,nextStage};
 v.stage='extraCollision';v.collision=notes.join(' · ');v.podiumComplete=false;v.at=Date.now();
}
function applyWorldEvent(st,pending){
 const v=pending.view,o=pending.outcome,ev=v.worldEvent;
 assert(ev&&v.stage==='worldEvent'&&!st.worldEvents.includes(ev.id),'Aquest esdeveniment ja està resolt.');
 const seat=v.seat,before=st.players[seat].pos;
 for(const x of ev.changes){assert(st.players[x.seat].pos===x.from&&!isFinished(st,x.seat)&&!o.finish.includes(x.seat),'La pista ha canviat.');st.players[x.seat].pos=x.to;o.players[x.seat].pos=x.to}
 const note=ev.icon+' '+ev.name+' '+ev.changes.map(x=>st.players[x.seat].name+' '+(x.delta>0?'+':'')+x.delta).join(' · ');
 st.worldEvents.push(ev.id);o.worldEvents=st.worldEvents.slice();o.last.after=st.players[seat].pos;o.last.notes=[...o.last.notes,note];log(o,note);log(st,note);
 st.last={seat,first:o.last.first,die:o.last.die,before,after:st.players[seat].pos,notes:[note],at:Date.now()};
 v.stage='worldEventResult';v.notes=[note];v.worldResult={...ev,at:st.last.at};v.worldEvent=null;v.travel=Math.max(...ev.changes.map(x=>Math.abs(x.delta)));v.at=st.last.at;
 rememberLandings(pending,ev.changes.filter(x=>x.delta!==0).map(x=>x.seat));
 queueExtraContacts(st,pending,ev.changes.filter(x=>x.delta!==0).map(x=>x.seat),'worldEventResult');
 if(v.stage==='worldEventResult')queueChainTile(st,pending,'worldEventResult');
}

function stage(st,seat,rng=Math.random,applyGift=false){
 assertTurn(st,seat);const pending=st.pending;assert(pending&&pending.view.seat===seat,'Tira primer el dau.');
 const v=pending.view;assert(!(v.stage==='die'&&physicalMode(st)),'Introdueix el segon resultat del dau físic.');const o=pending.outcome,t=o.last,p=st.players[seat],r=BY[p.racer],bump=()=>{v.at=Date.now()};
 assert(applyGift?v.stage==='giftRead':v.stage!=='giftRead',applyGift?'No hi ha cap regal obert pendent.':'Llegeix el regal i prem Aplica el regal.');
 let gift=null;if(applyGift){gift=pending.giftPlan;assert(gift&&st.players[gift.target].pos===gift.pos,'Aquest regal ja no està pendent.');v.giftPreview=null;v.save=null;pending.giftPlan=null;v.stage=gift.chain?'chainTile':'tile';}
 const showMove=()=>{v.stage=pending.fork?'route':'move';v.die=t.die;v.power=null;if(pending.fork){v.route=pending.fork;v.distance=null;v.notes=[]}else{v.distance=t.landing-t.before;v.notes=t.preNotes.slice()}bump()};
 const moveTo=(pos,positions,notes)=>{
   const before=p.pos,oldPositions=st.players.map(q=>q.pos);
   st.players.forEach((q,i)=>{if(i!==seat)q.pos=positions[i]});p.pos=pos;
   rememberLandings(pending,st.players.map((q,i)=>q.pos!==oldPositions[i]?i:-1).filter(i=>i>=0));
   st.last={seat,first:t.first,die:t.die,before,after:pos,notes,at:Date.now()};
   v.travel=Math.max(...st.players.map((q,i)=>Math.abs(q.pos-oldPositions[i])));
 };
 if(v.stage==='die'){showMove();v.rolling=true;return}
 if(v.stage==='reroll'){showMove();return}
 if(v.stage==='power'){v.powerResult={...v.power,at:Date.now()};showMove();v.rolling=false;return}
 if(v.stage==='move'){
   v.rolling=false;p.routeSpent=(o.players[seat].routeSpent||[]).slice();p.powerUsed=o.players[seat].powerUsed;p.meteorShield=t.preTileShield??!!p.meteorShield;p.turns=o.players[seat].turns;
   moveTo(t.landing,t.prePositions,t.preNotes);v.stage=t.collisionNotes.length?'collision':t.tile?'tile':'pass';
   v.tile=v.stage==='tile'?t.tile:null;v.collision=v.stage==='collision'?t.collisionNotes.join(' · '):null;v.notes=t.preNotes.slice();v.distance=null;v.podiumComplete=v.stage==='pass'&&o.phase==='raceEnd';bump();if(v.stage==='pass')queueChainTile(st,pending,'pass');return
 }
 if(v.stage==='collision'){
   moveTo(t.collisionAt,t.collisionPositions,t.collisionNotes);v.stage=t.tile?'tile':'pass';v.tile=t.tile||null;v.notes=t.collisionNotes.slice();v.podiumComplete=v.stage==='pass'&&o.phase==='raceEnd';bump();if(v.stage==='pass')queueChainTile(st,pending,'pass');return
 }
 if(v.stage==='tile'){
   if(t.tile==='surprise'&&!gift){openGift(st,pending,rng);return}
   const giftBefore=p.pos;markTile(pending,seat,giftBefore);p.meteorShield=!!o.players[seat].meteorShield;
   moveTo(t.tileAt??t.after,t.tilePositions||o.players.map(q=>q.pos),t.tileNotes||t.notes.slice(t.preNotes.length+t.collisionNotes.length));
   if(t.tile==='surprise')v.giftResult={delta:p.pos-giftBefore,effect:t.effect,at:Date.now(),target:seat};
   v.stage=t.postNotes?.length?'postCollision':'pass';v.collision=t.postNotes?.join(' · ')||null;v.notes=st.last.notes.slice();v.tile=null;v.podiumComplete=v.stage==='pass'&&o.phase==='raceEnd';bump();if(v.stage==='pass')queueChainTile(st,pending,'pass');return
 }
 if(v.stage==='postCollision'){
   moveTo(t.after,o.players.map(q=>q.pos),t.postNotes);v.stage='pass';v.notes=t.postNotes.slice();v.collision=null;v.podiumComplete=o.phase==='raceEnd';bump();queueChainTile(st,pending,'pass');return
 }
 if(v.stage==='extraCollision'){
   const extra=pending.extraContact;moveTo(extra.positions[seat],extra.positions,extra.notes);v.stage=extra.nextStage;v.notes=extra.notes.slice();v.collision=null;v.podiumComplete=o.phase==='raceEnd';pending.extraContact=null;bump();queueChainTile(st,pending,v.stage);return
 }
 if(v.stage==='chainTile'){if(v.tile==='surprise'&&!gift){openGift(st,pending,rng,true);return}const saved=pending.savedChainMud;pending.savedChainMud=null;applyChainTile(st,pending,rng,moveTo,gift||saved);return}
 if(v.stage==='worldEvent'){if(startWorldSaves(st))return;applyWorldEvent(st,pending);return}
 if(v.stage==='pass'||v.stage==='worldEventResult'){
   if(queueChainTile(st,pending,v.stage))return;
   if(v.stage==='pass'&&queueWorldEvent(st,pending,rng))return;
   // Scores, podium and next turn are awarded only after the player finishes.
   const rev=st.rev;o.last.at=st.last?.at||o.last.at;Object.assign(st,o,{rev,pending:null,armed:false});return
 }
 throw Error('Pas de torn no vàlid.');
}


// Each racer has one Picardia token per race, spent either offensively or as
// a reaction. Attacks are local to the track, never affect finishers or score,
// and resolve separately from ordinary movement and landing effects.
const rivalLabels={push:'Empenta trapella',swap:'Canvi de lloc'};
function rivalOptions(st,seat){
 const v=st.pending?.view||st.pending,p=st.players[seat],len=trackFor(st).length;
 if(st.phase!=='race'||st.turn!==seat||v?.stage!=='pass'||v.podiumComplete||!p||p.trickUsed||p.pos>=len)return [];
 return st.players.flatMap((q,i)=>{
  if(i===seat||isFinished(st,i)||q.pos>=len)return [];
  const d=q.pos-p.pos,list=[];
  if(q.pos>0&&Math.abs(d)<=1)list.push({kind:'push',target:i,delta:Math.min(2,q.pos)});
  if(d===1)list.push({kind:'swap',target:i,delta:d});
  return list;
 })
}
function challenge(st,seat,kind,target){
 assertTurn(st,seat);assert(Number.isInteger(target)&&rivalOptions(st,seat).some(x=>x.kind===kind&&x.target===target),'Aquesta picardia no està disponible.');
 const pending=st.pending,v=pending.view,p=st.players[seat],q=st.players[target];
 p.trickUsed=true;pending.outcome.players[seat].trickUsed=true;
 v.stage='duel';v.duel={attacker:seat,target,kind,canBlock:!q.trickUsed};v.travel=0;v.at=Date.now();
 // With no token left a rival cannot block; resolution remains explicit
 // so neither the TV nor phone advances before the affected player is ready.
}
function react(st,seat,decision){
 const pending=st.pending,v=pending?.view,d=v?.duel;
 assert(st.phase==='race'&&v?.stage==='duel'&&d&&d.target===seat&&st.turn===d.attacker,'Només pot reaccionar el corredor afectat.');
 assert(decision==='accept'||decision==='block','Tria acceptar o defensar-te.');
 const a=st.players[d.attacker],q=st.players[seat],beforeA=a.pos,beforeQ=q.pos,o=pending.outcome;
 if(decision==='block'){assert(!q.trickUsed,'Ja has gastat la teva picardia.');q.trickUsed=true;o.players[seat].trickUsed=true}
 else if(d.kind==='swap'){[a.pos,q.pos]=[q.pos,a.pos]}
 else if(d.kind==='push')q.pos=Math.max(0,q.pos-2);
 const note=decision==='block'?q.name+' ha bloquejat la picardia de '+a.name+'!':d.kind==='swap'?a.name+' i '+q.name+' intercanvien posicions!':a.name+' empeny '+q.name+' −'+(beforeQ-q.pos)+' caselles!';
 o.players[d.attacker].pos=a.pos;o.players[seat].pos=q.pos;
 o.last.after=a.pos;o.last.notes=[...o.last.notes,note];log(o,'⚔️ '+note);
 const who=d.kind==='push'&&decision==='accept'?seat:d.attacker;
 st.last={seat:who,first:o.last.first,die:o.last.die,before:who===seat?beforeQ:beforeA,after:st.players[who].pos,notes:[note],at:Date.now()};
 log(st,'⚔️ '+note);
 v.stage='pass';v.notes=[note];v.duelResult={...d,decision,note};v.duel=null;v.travel=Math.max(Math.abs(a.pos-beforeA),Math.abs(q.pos-beforeQ));v.at=Date.now();
 if(decision==='accept'){const landed=[...(a.pos!==beforeA?[d.attacker]:[]),...(q.pos!==beforeQ?[seat]:[])];rememberLandings(pending,landed);queueExtraContacts(st,pending,landed,'pass');if(v.stage==='pass')queueChainTile(st,pending,'pass')}
}
function next(st){assert(st.phase==='raceEnd','La cursa encara no ha acabat.');if(st.race+1>=st.rounds){st.phase='gameOver';st.turn=-1;log(st,'Les quatre curses s’han acabat!');return}st.race++;st.track=st.race%TRACKS.length;st.phase='choose';st.last=null;st.pending=null;st.armed=false;st.raceTurns=0;st.worldEvents=[];st.players.forEach(p=>{p.choice=null;p.pos=0;p.racer=null;p.powerUsed=false;p.meteorShield=false;p.trickUsed=false;p.routeSpent=[];p.turns=0});st.finish=[];log(st,'Nova pista! Trieu un atleta que encara no hagi corregut.')}
// The contact and special-square stages already require their own explicit
// action. Name the power involved without exposing a hidden gift outcome.
function offerSave(st,target,source,name,delta){
 const v=st.pending.view;
 if(st.savesEnabled===false||delta>=0)return false;
 v.save={target,source,name,delta,physical:physicalMode(st)};return true;
}
function maybeMudSave(st){
 const p=st.pending,v=p?.view;if(!v||st.savesEnabled===false||!['tile','chainTile'].includes(v.stage)||v.tile!=='mud')return;
 const target=v.tileTarget??v.seat,player=st.players[target],key=target+':'+player.pos;
 if(p.savedTiles?.includes(key)||['ghost','dancer'].includes(player.racer)||player.racer==='meteor'&&player.meteorShield)return;
 if(offerSave(st,target,'mud',eventInfo.mud.name,-Math.min(2,player.pos))){p.saveResume=v.stage;v.stage='saveRoll';v.at=Date.now()}
}
function rebuildSavedPrimary(st,pending,note){
 const o=pending.outcome,t=o.last,seat=pending.view.seat;
 o.players.forEach((q,i)=>{q.pos=st.players[i].pos;q.score=st.players[i].score});
 o.finish=st.finish.slice();o.history=JSON.parse(JSON.stringify(st.history));o.phase=st.phase;o.turn=st.turn;o.log=st.log.slice();
 t.effect=0;t.tileAt=st.players[seat].pos;t.tilePositions=o.players.map(q=>q.pos);
 t.tileNotes=[note,eventInfo[t.tile].name+': 0'];t.postNotes=[];t.contactUsed=(t.preTileContactUsed||[]).slice();
 t.notes=[...t.preNotes,...t.collisionNotes,...t.tileNotes];t.after=t.tileAt;
 log(o,o.players[seat].name+' · '+BY[o.players[seat].racer].name+' · 🎲 '+t.die+' · '+t.notes.join(' · '));
 scoreArrivals(o,seat);
}
function startWorldSaves(st){
 const p=st.pending,v=p.view;if(st.savesEnabled===false||p.worldSavesDone)return false;
 const next=v.worldEvent.changes.find(x=>x.delta<0&&!p.worldSaves?.includes(x.seat));
 if(!next){p.worldSavesDone=true;return false}
 offerSave(st,next.seat,'world',v.worldEvent.name,next.delta);v.stage='saveRoll';p.saveResume='worldEvent';v.at=Date.now();v.travel=0;return true;
}
function resolveSave(st,seat,value,rng){
 const p=st.pending,v=p?.view,s=v?.save;
 assert(st.phase==='race'&&v?.seat===st.turn&&s&&(seat===st.turn||seat===s.target),'Només pot salvar-se el corredor afectat o controlar-la el jugador del torn.');
 assert(s&&(v.stage==='saveRoll'||v.stage==='giftRead'&&s.source==='gift'),'No hi ha cap tirada de salvació pendent.');
 const physical=physicalMode(st);if(!physical)assert(value===undefined||value===null,'El dau virtual el resol el joc.');
 const result=physical?checkedDie(value):die(rng),saved=result===6,note=st.players[s.target].name+(saved?' es salva amb un 6!':' no supera la salvació ('+result+').');
 v.saveResult={...s,die:result,saved,at:Date.now(),note};v.saveResults=[...(v.saveResults||[]),v.saveResult];v.save=null;v.at=Date.now();v.travel=0;log(st,note);log(p.outcome,note);
 if(s.source==='gift'){
  v.stage='giftRead';if(saved){
   const gift=p.giftPlan;gift.effect=0;gift.delta=0;gift.notes=[note,eventInfo.surprise.name+': 0'];
   if(!gift.chain)rebuildSavedPrimary(st,p,note);
   v.giftPreview={...v.giftPreview,originalEffect:v.giftPreview.effect,originalDelta:v.giftPreview.delta,effect:0,delta:0,notes:gift.notes.slice()};
  }
  return;
 }
 if(s.source==='mud'){
  const key=s.target+':'+st.players[s.target].pos;p.savedTiles=[...(p.savedTiles||[]),key];
  if(saved){if(p.saveResume==='tile')rebuildSavedPrimary(st,p,note);else p.savedChainMud={effect:0,shield:!!st.players[s.target].meteorShield,notes:[note,'Parany: 0']}}
  v.stage=p.saveResume;return;
 }
 if(s.source==='world'){
  p.worldSaves=[...(p.worldSaves||[]),s.target];
  if(saved){const x=v.worldEvent.changes.find(x=>x.seat===s.target);x.delta=0;x.to=x.from}
  v.stage='worldEvent';startWorldSaves(st);
 }
}
function nameEffectPowers(st){
 const v=st.pending?.view;if(!v)return;
 v.effectPowers=[];
 const add=(seat,notes=[])=>{const r=BY[st.players[seat].racer];v.effectPowers.push({seat,name:r.power,description:r.desc,notes})};
 if(['collision','postCollision','extraCollision'].includes(v.stage)){
  const notes=v.collision?.split(' · ')||[];
  st.players.forEach((p,i)=>{
   const r=BY[p.racer];if(!r||!['fox','kangaroo','slime'].includes(r.id))return;
   if(v.collision?.includes(p.name+' · '+r.power)||r.id==='slime'&&notes.some((n,k)=>n===p.name&&notes[k+1]?.includes('rellisca')))add(i);
  });
 }
 if(['tile','chainTile'].includes(v.stage)){
  const seat=v.tileTarget??v.seat,p=st.players[seat],r=p?.racer,tile=v.tile;
  if((tile==='boost'&&r==='witch')||(tile==='ice'&&r==='penguin')||(tile==='portal'&&r==='astro')||(tile==='mud'&&['ghost','dancer'].includes(r))||(tile==='surprise'&&r==='detective'))add(seat);
  if(tile==='mud'&&r==='meteor'&&p.meteorShield)v.effectPowers.push({seat,name:'Escut còsmic',description:'Protecció contra aquest parany.',notes:[]});
 }
}

function act(st,actor,action,data={},rng=Math.random){const host=actor===-1;let seat=host?Number(data.seat):actor;
 const checkSeat=()=>assert(Number.isInteger(seat)&&seat>=0&&seat<st.players.length,'Jugador no vàlid.');
 if(action==='add'){assert(host,'Només la tele pot afegir jugadors locals.');addPlayer(st,data.name,false)}
 else if(action==='remove'){assert(host&&st.phase==='lobby','No es pot treure un jugador ara.');checkSeat();assert(!st.players[seat].remote,'El jugador connectat ha de sortir del seu mòbil.');st.players.splice(seat,1);/* only remove local seats before join order may shift; server tracks stable seats separately */}
 else if(action==='diceMode'){assert(host&&st.phase==='lobby','Només es pot triar el tipus de dau abans de començar.');assert(data.mode==='virtual'||data.mode==='physical','Tria un dau virtual o físic.');st.diceMode=data.mode}
 else if(action==='start'){assert(host,'Només la tele pot començar.');start(st,rng,data.mode==='draft'?'draft':'quick')}
 else if(action==='draft'){checkSeat();draft(st,seat,data.id)}
 else if(action==='choose'){checkSeat();choose(st,seat,data.id,rng)}
 else if(action==='arm'){checkSeat();arm(st,seat,true)}
 else if(action==='disarm'){checkSeat();arm(st,seat,false)}
 else if(action==='roll'){checkSeat();begin(st,seat,!!data.power,rng,data.value)}
 else if(action==='rerollPhysical'){checkSeat();physicalReroll(st,seat,data.value,rng)}
 else if(action==='riskRoll'){checkSeat();riskRoll(st,seat,data.value,rng)}
 else if(action==='step'){checkSeat();stage(st,seat,rng)}
 else if(action==='giftApply'){checkSeat();stage(st,seat,rng,true)}
 else if(action==='saveRoll'){checkSeat();resolveSave(st,seat,data.value,rng)}
 else if(action==='route'){checkSeat();chooseRoute(st,seat,String(data.path||''),rng)}
 else if(action==='challenge'){checkSeat();challenge(st,seat,String(data.kind||''),Number(data.target))}
 else if(action==='react'){checkSeat();react(st,seat,String(data.decision||''))}
 else if(action==='next'){assert(host,'La tele continua el concurs.');next(st)}
 else if(action==='restart'){assert(host&&st.phase==='gameOver','La partida encara no ha acabat.');const people=st.players.map(p=>({name:p.name,remote:p.remote}));Object.assign(st,newGame(),{rev:st.rev,diceMode:st.diceMode||'virtual'});people.forEach(p=>addPlayer(st,p.name,p.remote))}
 else throw Error('Acció no vàlida.');
 maybeMudSave(st);nameEffectPowers(st);st.rev++;return st
}
function publicView(st,actor){const v=JSON.parse(JSON.stringify(st));delete v.deck;delete v.draftOrder;if(v.pending)v.pending=v.pending.view;v.players=v.players.map((p,i)=>({...p,ready:!!p.choice,choice:actor===i?p.choice:null}));v.actor=actor;return v}
return{TRACKS,trackFor,RACERS,BY,eventInfo,WORLD_EVENTS,newGame,addPlayer,act,publicView,shuffle,die,rivalOptions,rivalLabels};
});
