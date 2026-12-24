'use strict';
(()=>{
const E=window.CursaBoja,$=document.querySelector('#app'),online=location.protocol!=='file:',sessionKey='cursa-boja-session-v1',localKey='cursa-boja-local-v1';
let state=null,mode='home',conn=null,error='',busy=false,timer=null,modal=false,lastRev=-1,currentScreen='',inputName='',inputCode='',lastVisualKey='',lastEffectKey='',visualNew=false,unlockTimer=null,moveDeltas=new Map();
const e=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const c=x=>/^#[0-9a-f]{6}$/i.test(x||'')?x:'#b7a4ff',dice=['','⚀','⚁','⚂','⚃','⚄','⚅'];
const btn=(a,t,style='',attrs='')=>`<button class="btn ${style}" data-action="${a}" ${attrs}>${t}</button>`;
const player=i=>state?.players?.[i],racer=id=>E.BY[id],host=()=>mode==='local'||mode==='host',me=()=>mode==='phone'?state?.actor:-1;
const turnStep=()=>state?.pending?.view||state?.pending,physical=()=>state?.diceMode==='physical',liveTrack=()=>E.trackFor?E.trackFor(state):E.TRACKS[state.track];
const ROLL_MS=1950;
const Art=window.RaceArt,portrait=id=>Art?.avatar(id)||racer(id)?.icon||'🏁';
function getStorage(k){try{return localStorage.getItem(k)}catch{return null}}
const Voice=window.CursaVoice;
let voiceEnabled=getStorage('cursa-boja-voice-v1')!=='off',fxEnabled=getStorage('cursa-boja-fx-v1')!=='off',fxVolume=.4,voicePrev=null,voiceCaption=null,voiceBlocked=false,audioModal=false,musicAudio=null,musicUrl=null,musicName='',musicVolume=.16,musicPlaying=false;
function captionUpdate(info){
 voiceCaption=info;
 const el=document.querySelector('#flaix-caption');
 if(el){el.hidden=!info;el.textContent=info?'🎙️ FLAIX · '+info.caption+' — '+info.text:''}
 if(musicAudio)musicAudio.volume=info?musicVolume*.34:musicVolume;
}
const fxPlayer=Voice?.makeEffects?.({canPlay:()=>host()&&fxEnabled,volume:()=>voiceCaption?fxVolume*.6:fxVolume,onBlocked:()=>{voiceBlocked=true}});
const voicePlayer=Voice?.makePlayer({show:captionUpdate,canPlay:()=>host()&&voiceEnabled,onBlocked:()=>{voiceBlocked=true}});
function voiceOffer(ev){if(host()&&voiceEnabled&&ev)voicePlayer?.offer(ev)}
function voiceStop(){voicePlayer?.stop();fxPlayer?.stop();voicePrev=null;voiceCaption=null}
function captionHtml(){return host()?'<div id="flaix-caption" role="status" aria-live="polite" '+(voiceCaption?'':'hidden')+'>'+e(voiceCaption?'🎙️ FLAIX · '+voiceCaption.caption+' — '+voiceCaption.text:'')+'</div>':''}
function audioSettings(){
 return '<div class="modal audio-modal"><section class="panel"><div class="row"><h2 class="grow">🎙️ Àudio de la cursa</h2>'+btn('audioClose','✕','ghost smallbtn')+'</div><p>En Flaix original reacciona a les jugades reals: poders, canvis de líder, sorpreses, empentes i final.</p><div class="row">'+btn('voiceToggle',voiceEnabled?'🔊 Veu activada':'🔇 Veu silenciada','secondary grow','aria-pressed="'+voiceEnabled+'"')+btn('voiceTest','Prova la veu','pink grow')+'</div><div class="row audio-fx-row">'+btn('fxToggle',fxEnabled?'💥 Efectes activats':'🔇 Efectes silenciats','secondary grow','aria-pressed="'+fxEnabled+'"')+btn('fxTest','Prova un efecte','pink grow')+'</div><label class="fx-slider">Volum dels efectes <input id="fx-volume" type="range" min="0" max="0.8" step="0.01" value="'+fxVolume+'" aria-label="Volum dels efectes"></label><p class="small">'+(voiceBlocked?'Si la veu no sona, toca «Prova la veu» per donar permís al navegador.':'Només sona a la pantalla de la tele; els comandaments són silenciosos.')+'</p><hr><h3>🎵 Música de fons</h3><p class="muted">Pots triar un fitxer d’àudio teu per escoltar-lo en bucle. Es queda en aquest dispositiu, no es puja a la sala.</p><label for="music-file" class="music-file-label">'+e(musicName||'Tria la teva música')+'</label><input id="music-file" type="file" accept="audio/*" aria-label="Tria música de fons del dispositiu"><div class="row">'+btn('musicToggle',musicPlaying?'⏸ Pausa música':'▶ Reprodueix','secondary grow',musicAudio?'':'disabled')+'<label>Volum <input id="music-volume" type="range" min="0" max="0.5" step="0.01" value="'+musicVolume+'" aria-label="Volum de la música"></label></div><p class="small">La música baixa de volum quan parla en Flaix. No hi ha cap pista nova incorporada encara.</p>'+btn('audioClose','Fet','big block')+'</section></div>';
}
async function loadMusic(file){
 if(!host()||!file)return;
 if(musicAudio)musicAudio.pause();if(musicUrl)URL.revokeObjectURL(musicUrl);
 try{musicUrl=URL.createObjectURL(file);musicAudio=new Audio(musicUrl);musicAudio.loop=true;musicAudio.volume=voiceCaption?musicVolume*.34:musicVolume;musicName=file.name;await musicAudio.play();musicPlaying=true}catch{musicPlaying=false}render(true);
}
function stopMusic(){if(musicAudio){musicAudio.pause();musicPlaying=false}if(musicUrl){URL.revokeObjectURL(musicUrl);musicUrl=null;musicAudio=null;musicName=''}}
function saveInputs(){if(document.querySelector('#playerName'))inputName=document.querySelector('#playerName').value;if(document.querySelector('#roomInput'))inputCode=document.querySelector('#roomInput').value}
function persist(){try{if(mode==='local'&&state)localStorage.setItem(localKey,JSON.stringify(state));else if(conn)localStorage.setItem(sessionKey,JSON.stringify(conn))}catch{}}
async function request(q){const resp=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',body:JSON.stringify(q),signal:AbortSignal.timeout(10000)});const result=await resp.json();if(!resp.ok||result.error)throw Error(result.error||'No s’ha pogut connectar.');return result}
function stopPoll(){if(timer){clearTimeout(timer);timer=null}}
async function poll(){if(!conn||mode==='local'||mode==='home')return;try{const result=await request({op:'state',...conn});if(!state||result.state.rev>state.rev){state=result.state;render()}if(error.startsWith('Connexió')){error='';render(true)}}catch(err){if(!busy){error='Connexió en pausa. Tornant-ho a provar…';render();}}finally{if(conn&&mode!=='home')timer=setTimeout(poll,700)}}
function activate(result,nextMode){conn={code:result.code,token:result.token};mode=nextMode;state=result.state;error='';persist();timer=setTimeout(poll,750);render(true)}
async function action(op,data={}){
 if(busy)return;busy=true;saveInputs();error='';
 try{if(mode==='local'){E.act(state,-1,op,data);state.actor=-1;persist()}else{const result=await request({op:'action',...conn,rev:state.rev,action:op,data});if(!state||result.state.rev>=state.rev)state=result.state;if(result.stale)error='La partida s’ha actualitzat. Torna a provar si cal.'}if(op==='add'){inputName='';const field=document.querySelector('#playerName');if(field)field.value=''}}catch(err){error=err.message}finally{busy=false;render(true)}}
function leave(){voiceStop();stopMusic();audioModal=false;stopPoll();mode='home';conn=null;state=null;error='';try{localStorage.removeItem(sessionKey)}catch{}render(true)}
function newLocal(){voiceStop();stopPoll();mode='local';state=E.newGame();state.actor=-1;conn=null;error='';persist();render(true)}
function mascot(id,style='',attrs='',staticCard=false){const r=racer(id);if(!r)return '';const tag=staticCard?'div':'button';return `<${tag} class="racer ${style}" style="--c:${c(r.color)}" ${attrs}><span class="portrait">${portrait(r.id)}</span>${r.active?'<span class="badge">1× PODER</span>':''}<strong>${e(r.name)}</strong><span class="powername">${e(r.power)}</span><span class="desc">${e(r.desc)}</span></${tag}>`}
function mini(id){const r=racer(id);if(!r)return '';return `<span class="mini" style="--c:${c(r.color)}"><i>${portrait(r.id)}</i> ${e(r.name)}</span>`}
function teams(){return `<div class="draft-foot">${state.players.map((p,i)=>`<div class="team-card ${state.turn===i?'active':''}" style="--c:${c(p.color)}"><h3>${e(p.name)} · ${p.team.length}/4</h3><div class="team-strip">${p.team.map(mini).join('')||'<span class="small">Encara no té atletes</span>'}</div></div>`).join('')}</div>`}
function rules(){return `<div class="modal"><section class="panel"><div class="row"><h2 class="grow">🏁 Com s’hi juga?</h2>${btn('rulesClose','✕','ghost smallbtn')}</div><ol class="rules"><li>Jugueu entre 2 i 8, amb mòbils o una sola pantalla.</li><li>Feu equips de quatre atletes: repartits a l’atzar o fitxats per torns.</li><li>Abans de cada cursa, trieu un atleta que encara no hagi corregut.</li><li>Quan sigui el teu torn, tira el dau. El poder i la casella on caus poden ajudar-te o complicar-te la cursa. Els poders d’un sol ús es poden activar abans de tirar.</li><li>Els tres primers (o els dos si només hi ha dos jugadors) guanyen 6, 4 i 2 punts. La cursa s’atura quan el podi és complet.</li><li>Després de quatre curses, guanya qui té més punts. Si hi ha empat, compartiu la copa!</li></ol><p class="muted">A la sala, trieu dau virtual o dau físic. Si feu servir un dau físic, tireu-lo a casa i introduïu-ne el resultat (també per al rebot de Boti i les dreceres). En cada torn tireu el dau. Si s’activa un poder, el jugador el confirma amb el botó del poder abans de moure la fitxa. Després confirmeu el moviment, les trobades i les caselles especials i passeu el torn. Cada corredor té una fitxa de picardia per cursa: pot empènyer un rival a la mateixa casella o a una casella contigua, o intercanviar la posició amb el rival situat a la casella següent. El rival pot gastar la seva fitxa per impedir-ho o acceptar i conservar-la. Tota arribada real a una casella especial — també per una picardia, un poder o un esdeveniment — activa el seu efecte. Cada corredor només activa cada casella especial una vegada per torn, per evitar bucles. Els regals s’obren, es llegeixen i s’apliquen separadament. Contra un efecte negatiu de regal, parany o esdeveniment, un 6 a la tirada de salvació evita la penalització. Les caselles especials canvien de posició i tipus a cada cursa. En arribar o travessar una bifurcació amb el moviment principal, trieu el camí segur (sense canvis) o una drecera de risc: feu una segona tirada: un dau de 4–6 us impulsa, d’1–3 us frena. Només una decisió per bifurcació i corredor. Tots els atletes, pistes i poders són originals de Cursa Boja. Versió 2.9 · Regals, salvacions i circuits sorpresa.</p>${btn('rulesClose','Entesos!','big')}</section></div>`}
function bar(){return `<header class="bar"><div class="brand"><span class="flag">🏁</span><em>CURSA</em> BOJA!</div><div class="row">${mode!=='home'?'<span class="chip">'+(mode==='local'?'Una pantalla':mode==='phone'?'Comandament':'Televisió')+'</span>':''}${conn?'<span class="code">'+e(conn.code)+'</span>':''}${host()?btn('audio',voiceEnabled?'🎙️ Flaix':'🔇 Àudio','ghost smallbtn','aria-label="Configuració d’àudio"'):''}${btn('rules','? Regles','ghost smallbtn')}${mode!=='home'?btn('exit',mode==='phone'?'Sortir':'Inici','ghost smallbtn'):''}</div></header>`}
function errorHTML(){return error?`<div class="error" role="status">${e(error)}</div>`:''}
function homeScreen(){let j=new URLSearchParams(location.search).get('join')||inputCode;return `<section class="hero"><div><span class="chip">Curses impossibles · 2–8 persones</span><h1>CURSA<b>BOJA!</b></h1><p>Un equip de corredors estrambòtics. Quatre pistes plenes de trampes. Poders que ho poden capgirar tot.</p></div><div class="hero-art"><span style="--c:#ffad6e">${portrait("rocket")}</span><span style="--c:#90dc9b">${portrait("frog")}</span><span style="--c:#b9a2ff">${portrait("dragon")}</span><span style="--c:#f6d766">${portrait("storm")}</span></div></section><div class="homegrid"><section class="panel"><h2>📺 La tele és la pista!</h2><p class="muted">Crea la sala i que cadascú controli el seu atleta des del mòbil. També podeu jugar tots amb un ordinador.</p>${online?btn('create','Crea una sala multijugador','big'):''}${btn('local',online?'Juga amb una sola pantalla':'Juga amb una sola pantalla (sense internet)',online?'secondary block':'big')}${online?'':'<p class="small">Per connectar mòbils, posa en marxa el servidor del joc.</p>'}${getStorage(localKey)?btn('resumeLocal','Reprèn la partida local','ghost block'):''}</section><section class="panel"><h2>📱 Tens el codi?</h2><p class="muted">Escriu el codi de la tele i el teu nom. Aquest mòbil serà el teu comandament.</p>${online?`<form id="joinForm"><label for="roomInput" class="small">Codi de sala</label><input id="roomInput" maxlength="6" autocomplete="off" autocapitalize="characters" placeholder="ABC123" value="${e(j)}" required><label for="playerName" class="small">Nom del jugador</label><input id="playerName" maxlength="20" placeholder="El teu nom" value="${e(inputName)}" required>${btn('join','Entra a la cursa','green block')}</form>`:'<div class="waiting"><span class="emoji">🏎️</span><p>Els comandaments funcionen quan el joc és al servidor web.</p></div>'}</section></div><p class="footer-note">Versió 2.9 · Regals, salvacions i circuits sorpresa · Personatges i regles originals · Sense instal·lar cap app.</p>`}
function qr(){if(!conn||!window.RaceQR)return '';try{let q=new RaceQR(0,0);q.addData(location.origin+'/?join='+conn.code);q.make();let n=q.modules.length+8,paths=[];for(let y=0;y<q.modules.length;y++)for(let x=0;x<q.modules.length;x++)if(q.modules[y][x])paths.push('M'+(x+4)+' '+(y+4)+'h1v1h-1z');return '<svg role="img" aria-label="QR per entrar a la sala" viewBox="0 0 '+n+' '+n+'" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="white"/><path fill="#14213a" d="'+paths.join('')+'"/></svg>'}catch{return ''}}
function diceSettings(){
 return '<section class="dice-settings"><h3>🎲 Com voleu tirar el dau?</h3><div class="dice-settings-row">'+btn('diceMode','🎲 Dau virtual','secondary '+(!physical()?'selected-dice':''),'data-mode="virtual" aria-pressed="'+(!physical())+'"')+btn('diceMode','🤲 Dau físic','secondary '+(physical()?'selected-dice':''),'data-mode="physical" aria-pressed="'+physical()+'"')+'</div><p class="small">'+(physical()?'Tireu el vostre dau de veritat i indiqueu el resultat del 1 al 6.':'El joc tira el dau 3D i mostra la cara que ha sortit.')+'</p></section>';
}
function lobby(){if(mode==='phone'){let p=player(me());return `<section class="panel waiting"><span class="emoji">🏁</span><h1 class="section-title">Hola, ${e(p?.name)}!</h1><p>Ja ets dins la sala <b>${e(conn.code)}</b>. Espera que la tele comenci la partida.</p><span class="chip">${physical()?'🤲 Dau físic':'🎲 Dau virtual'}</span><div class="people">${state.players.map((p,i)=>`<div class="person" style="--c:${c(p.color)}"><i></i><strong>${e(p.name)}${i===me()?' · TU':''}</strong></div>`).join('')}</div></section>`}
 return `<div class="lobbygrid"><section class="panel"><span class="chip">${mode==='local'?'Mode local':'Codi de la sala'}</span><h2 class="section-title">${mode==='local'?'Una sola pantalla':'Obriu els mòbils!'}</h2>${conn?`<p class="room-big">${e(conn.code)}</p><div class="qrbox">${qr()||'📱'}</div><p class="muted">Escaneja el QR o escriu el codi a la pàgina del joc.</p>${btn('copy','Copia l’enllaç','secondary block')}`:'<p class="muted">No necessiteu cap mòbil. Afegiu els noms i compartiu les decisions a la tele.</p>'}</section><section class="panel"><h2>👥 Qui corre avui? <span class="chip">${state.players.length}/8</span></h2><form id="addForm" class="form"><input id="playerName" maxlength="20" placeholder="Nom d’un jugador local" value="${e(inputName)}"><button class="btn secondary" data-action="add" ${state.players.length>=8?'disabled':''}>Afegeix</button></form><div class="people">${state.players.map((p,i)=>`<div class="person" style="--c:${c(p.color)}"><i></i><div class="grow"><strong>${e(p.name)}</strong><small>${p.remote?'📱 Mòbil':'📺 Tele'}</small></div>${!p.remote?`<button class="remove" data-action="remove" data-seat="${i}" aria-label="Treure ${e(p.name)}">×</button>`:''}</div>`).join('')||'<div class="muted">Encara no hi ha jugadors.</div>'}</div>${diceSettings()}<div class="row">${btn('startQuick','🎲 Equips sorpresa','big grow',state.players.length<2?'disabled':'')}${btn('startDraft','🧠 Fitxa els atletes','secondary big grow',state.players.length<2?'disabled':'')}</div><p class="small">La partida ràpida reparteix quatre atletes a cada jugador; la de fitxatges permet escollir-los per torns.</p></section></div>`}
function draftScreen(){let p=player(state.turn),mine=host()||me()===state.turn;return `<section class="panel"><span class="chip">Fitxatges · ${state.draftIndex+1} / ${state.players.length*4}</span><h1 class="section-title">${mine?(host()?e(p.name)+', tria atleta!':'Et toca triar!'):'Torn de '+e(p.name)}</h1><p class="muted">Cada persona en necessita quatre. Pensa quin poder et pot salvar en una cursa.</p>${mine?`<div class="market">${state.market.map(id=>mascot(id,'',`data-action="draft" data-seat="${state.turn}" data-id="${id}"`)).join('')}</div>`:`<div class="waiting"><span class="emoji">🤔</span><p>Està triant un atleta. Et tocarà aviat.</p></div>`}${teams()}</section>`}
function chooseScreen(){const t=liveTrack();if(mode==='phone'){let p=player(me());return `<section class="panel"><span class="chip">Cursa ${state.race+1} / 4 · ${t.icon} ${e(t.name)}</span><h1 class="section-title">${p.ready?'Atleta triat!':'Tria el teu corredor'}</h1><p class="muted">Cada atleta només corre una vegada. ${p.ready?'Pots canviar-lo fins que tothom hagi triat.':''}</p><div class="roster">${p.team.map(id=>mascot(id,p.choice===id?'selected':p.used.includes(id)?'used':'',p.used.includes(id)?'disabled':`data-action="choose" data-seat="${me()}" data-id="${id}"`)).join('')}</div><p class="muted">${state.players.filter(q=>q.ready).length}/${state.players.length} a punt</p></section>`}
 return `<section class="panel"><span class="chip">Cursa ${state.race+1} / 4 · ${t.icon} ${e(t.name)}</span><h1 class="section-title">Qui s’atreveix amb aquesta pista?</h1><p class="muted">Tothom tria un atleta que encara no ha corregut. Els mòbils poden escollir en privat i la tele pot triar quan jugueu localment.</p><div class="chooser">${state.players.map((p,i)=>`<div class="team-card" style="--c:${c(p.color)}"><h3>${e(p.name)} ${(p.ready||p.choice)?'· ✅ a punt':''}</h3>${(p.ready||p.choice)?'<p class="small">Atleta triat. Esperant els altres.</p>':`<div class="roster">${p.team.filter(id=>!p.used.includes(id)).map(id=>mascot(id,'',`data-action="choose" data-seat="${i}" data-id="${id}"`)).join('')}</div>`}</div>`).join('')}</div></section>`}
function tokenHTML(p,i){const r=racer(p.racer);if(!r)return '';const label=p.name.trim().slice(0,2).toUpperCase();return `<span title="${e(p.name)} · ${e(r.name)}" data-seat="${i}" data-position="${p.pos}" class="token ${state.turn===i?'current':''} ${visualNew&&state.last?.seat===i?'moved':''}" style="--pc:${c(p.color)};--rc:${c(r.color)}">${portrait(r.id)}<small>${e(label)}</small></span>`}
function board(t){const width=8,cells=Array.from({length:t.length+1},(_,i)=>i);
 let layout=[];for(let row=0;row<Math.ceil(cells.length/width);row++){let chunk=cells.slice(row*width,(row+1)*width);if(row%2)chunk.reverse();layout.push(...chunk)}
 const v=turnStep(),tgt=v?.stage==='move'&&(!v.rolling||v.fixed||Date.now()-v.at>=ROLL_MS||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)?player(state.turn).pos+v.distance:null;
 const subtitle={neon:"Platja dels turbos",volcano:"Perill: lava a la pista",ice:"Correu sobre el gel",space:"Portals a l’horitzó"}[t.theme],last=state.last;
 return `<section class="board-shell visual2 ${e(t.theme)}"><div class="scenery-banner">${Art?.scenery(t.theme)||''}<div class="scenery-sign"><span>${t.icon} CIRCUIT ${state.race+1}</span><b>${e(subtitle||t.name)}</b></div></div><div class="track">${layout.map(n=>{const event=t.events[n],fork=(t.forks||[]).find(f=>f.pos===n),tile=event?E.eventInfo[event]:null,dir=n===t.length?'end':n%width===width-1?'down':Math.floor(n/width)%2?'left':'right',deltas=moveDeltas.get(n)||[],hit=visualNew&&deltas.length&&last?.notes?.length;
 return `<div data-pos="${n}" class="cell ${event?'event-'+event:''} ${n===0?'start':n===t.length?'finish':''} ${hit?'power-hit':''} ${tgt===n?'move-target':''} ${fork?'fork-cell':''} ${v?.stage==='route'&&v.route?.pos===n?'fork-active':''}" title="${fork?e('Bifurcació '+n+': '+fork.safe+' o '+fork.risky):tile?e(tile.name+': '+tile.text):'Casella '+n}"><span class="num">${n===0?'INICI':n===t.length?'META':n}</span>${tile?'<span class="tile-icon">'+(Art?.event(event)||tile.icon)+'</span>':''}${fork?'<span class="fork-tile-icon">⤵<b>TRIA</b></span>':''}<span class="cell-link ${dir}" aria-hidden="true"></span><span class="arrow">${dir==="end"?'🏁':dir==="down"?'↓':dir==="left"?'←':'→'}</span><div class="tokens">${state.players.map((p,i)=>p.pos===n?tokenHTML(p,i):'').join('')}</div>${tgt===n?'<button type="button" class="target-tile" data-action="step" data-seat="'+state.turn+'" aria-label="Mou la fitxa a la casella '+n+'"><span>👣 AQUÍ</span></button>':''}${hit?`<span class="power-pop" aria-hidden="true"><i>✦</i><b>${deltas.map(d=>(d>=0?'+':'')+d).join(' · ')}</b><i>✧</i></span>`:''}</div>`}).join('')}</div><div class="legend">${[...new Set(Object.values(t.events))].map(k=>'<span>'+(Art?.event(k)||E.eventInfo[k].icon)+' '+E.eventInfo[k].name+' '+e(E.eventInfo[k].text)+'</span>').join('')}${t.forks?.length?'<span class="fork-legend">⤵ Bifurcació: camí segur o drecera</span>':''}</div></section>`}
function scorestrip(){return `<div class="scorestrip">${state.players.map((p,i)=>`<div class="score ${state.turn===i?'now':''}" style="--c:${c(p.color)}"><span class="avatar">${p.racer?portrait(p.racer):'🏁'}</span><div class="grow"><strong>${e(p.name)}${state.finish.includes(i)?' · 🏁':''}</strong><b>${p.score} pts</b><div class="scoreline">${p.pos} / ${liveTrack().length} caselles</div><span class="trick-badge ${p.trickUsed?"spent":""}" title="${p.trickUsed?"Picardia gastada":"Picardia disponible"}">${p.trickUsed?"◇ Picardia gastada":"◆ Picardia disponible"}</span>${p.meteorShield?'<span class="trick-badge">🛡️ Escut còsmic</span>':''}</div></div>`).join('')}</div>`}
function duelPanel(d){
 const a=player(d.attacker),q=player(d.target),isTarget=me()===d.target,canAct=host()||isTarget;
 const action=d.kind==='push'?'💥 Empenta trapella':'🔀 Canvi de lloc',effect=d.kind==='push'?'Retrocedeix '+Math.min(2,q.pos)+' '+(Math.min(2,q.pos)===1?'casella.':'caselles.'):'Intercanvien les seves posicions.';
 const seat='data-seat="'+d.target+'"';
 return '<section class="panel duel-panel"><span class="chip">⚔️ DUEL DE PICARDIA</span><h2 class="section-title">'+action+'!</h2><div class="duel-faces"><div style="--c:'+c(a.color)+'">'+portrait(a.racer)+'<strong>'+e(a.name)+'</strong><span>Ataca</span></div><b class="duel-vs">VS</b><div style="--c:'+c(q.color)+'">'+portrait(q.racer)+'<strong>'+e(q.name)+'</strong><span>Reacciona</span></div></div><p class="duel-effect">'+e(effect)+'</p><h3>'+e(q.name)+', què fas?</h3>'+(canAct?'<div class="duel-actions">'+(d.canBlock?btn('react','🛡️ Bloqueja i gasta la picardia','pink big block',seat+' data-decision="block"'):'<p class="muted">Ja no tens fitxa de picardia.</p>')+btn('react',d.canBlock?'🎭 Accepta i conserva la picardia':'👏 Accepta el resultat','secondary block',seat+' data-decision="accept"')+'</div>':'<div class="waiting"><p>Esperem la decisió de '+e(q.name)+'. El torn queda pausat.</p></div>')+'</section>';
}
function rivalMenu(moves,seat){
 if(!moves.length)return '';
 const targets=[...new Set(moves.map(m=>m.target))];
 return '<div class="rival-menu"><h3>◆ Et queda una picardia!</h3><p class="small">Un rival és a tocar! Fes una jugada ara o guarda la picardia per defensar-te.</p>'+targets.map(i=>{let q=player(i);return '<div class="rival-choice"><div class="rival-id" style="--c:'+c(q.color)+'">'+portrait(q.racer)+'<span><b>'+e(q.name)+'</b><small>Casella '+q.pos+' · '+(q.trickUsed?'sense defensa':'pot bloquejar')+'</small></span></div><div class="rival-buttons">'+moves.filter(m=>m.target===i).map(m=>btn('challenge',m.kind==='push'?'💥 Empenta −'+m.delta:'🔀 Intercanvia','secondary smallbtn','data-seat="'+seat+'" data-target="'+i+'" data-kind="'+m.kind+'"')).join('')+'</div></div>'}).join('')+'</div>';
}
const signed=n=>n>0?'+'+n:n<0?'−'+Math.abs(n):'0';
function forkMenu(f,seat,disabled=''){
 if(!f)return '';
 return '<div class="fork-menu"><span class="chip">⤵ BIFURCACIÓ · CASELLA '+f.pos+'</span><div class="fork-diagram" aria-hidden="true"><i></i><div class="fork-lanes"><span>🟢</span><span>'+e(f.icon)+'</span></div><i></i></div><div class="fork-choices">'+btn('route','<b>🟢 '+e(f.safe)+'</b><small>Mantens el moviment del dau i el poder</small>','safe-route block',seat+' data-path="safe" '+disabled)+btn('route','<b>'+e(f.icon)+' '+e(f.risky)+'</b><small>Dau 4–6: +'+f.good+' · Dau 1–3: −'+f.bad+'</small>','risk-route block',seat+' data-path="risk" '+disabled)+'</div><p class="small">La drecera pot fer-te guanyar o perdre caselles. Tria tu!</p></div>';
}
function forkResult(r){
 return '<div class="fork-result '+(r.path==='risk'?'risky':'safe')+'"><b>'+e(r.name)+'</b><span>'+(r.path==='risk'?'Dau de la drecera: '+r.die+' · '+signed(r.effect)+' caselles':'Camí segur: moviment normal')+'</span></div>';
}
function giftVisual(result,reading=false){
 const open=!!result,delta=result?.delta??0,good=delta>0,icon=good?'✨':delta<0?'🌀':'🛡️',label=delta>0?'Avança '+delta+' '+(delta===1?'casella':'caselles'):delta<0?'Retrocedeix '+(-delta)+' '+(delta===-1?'casella':'caselles'):'Et quedes a la mateixa casella';
 return '<div class="gift-stage '+(reading?'reading ':'')+(open?'opened '+(Date.now()-result.at<1400?'opening':''):'wrapped')+'"><div class="gift-sparkles" aria-hidden="true">'+Array.from({length:10},(_,i)=>'<i style="--i:'+i+';--a:'+i*36+'deg"></i>').join('')+'</div><div class="gift-object" aria-hidden="true"><div class="gift-lid"><i></i><i></i></div><div class="gift-box"></div><div class="gift-loot">'+(open?icon+'<b>'+signed(delta)+'</b>':'?')+'</div></div><strong>'+(open?e(label):'Un regal misteriós!')+'</strong><span>'+(open?(reading?'REGAL OBERT · Encara no aplicat':'Sorpresa resolta'):'Què hi haurà a dins?')+'</span></div>';
}
function saveResultVisual(r){
 if(!r)return '';
 return '<div class="save-result '+(r.saved?'saved':'failed')+'" role="status"><span>🎲 '+e(r.die)+'</span><div><b>'+e(player(r.target)?.name||'Corredor')+' · '+(r.saved?'SALVAT!':'NO S’HA SALVAT')+'</b><small>'+e(r.note||(r.saved?'Ha esquivat l’efecte negatiu.':'El resultat negatiu es manté.'))+'</small></div></div>';
}
function dieInput(action,seat,label,disabled=''){
 return '<div class="physical-entry"><strong>🤲 '+e(label)+'</strong><span>Tria el número que us ha sortit:</span><div class="physical-faces">'+[1,2,3,4,5,6].map(n=>btn(action,Art.die(n), 'physical-face',seat+' data-value="'+n+'" aria-label="He tret '+n+'" '+disabled)).join('')+'</div><small>El joc no decideix el resultat del vostre dau físic.</small></div>';
}
function diceCube(value,rolling){
 const n=Number.isInteger(value)&&value>=1&&value<=6?value:1;
 const a={1:[0,0],2:[-90,0],3:[0,-90],4:[0,90],5:[90,0],6:[0,180]}[n];
 return '<span class="cube-viewport '+(rolling?'tumbling':'settled')+'" role="img" aria-label="'+(rolling?'Dau virtual rodant':value?'Dau '+n:'Dau preparat')+'" style="--rx:'+a[0]+'deg;--ry:'+a[1]+'deg"><span class="cube-shadow"></span><span class="dice-cube" aria-hidden="true">'+[1,2,3,4,5,6].map(i=>'<span class="cube-face f'+i+'">'+Art.die(i)+'</span>').join('')+'</span></span>';
}
// The entire table sees the same hazard and real movement. Only the active
// racer or the television may advance the event; no one makes a second roll.
function worldEventPanel(v){
 const resolved=v.stage==='worldEventResult',ev=resolved?v.worldResult:v.worldEvent;if(!ev)return '';
 const canAct=host()||me()===state.turn,reduce=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
 const locked=resolved&&!reduce&&(Date.now()-v.at<Math.min(4500,280+(v.travel||0)*350)||(v.giftResult&&Date.now()-v.giftResult.at<1400));
 const seat='data-seat="'+state.turn+'"',visual=String(ev.visual||'').replace(/[^a-z]/g,'');
 const dragon=visual==='dragon'?'<div class="hazard-creature">'+portrait('dragon')+'</div>':'<div class="hazard-icon">'+e(ev.icon)+'</div>';
 const particles=Array.from({length:12},(_,i)=>'<i style="--i:'+i+';--x:'+(9+i*19%86)+'%;--y:'+(8+i*23%82)+'%;--rot:'+(i*32-90)+'deg"></i>').join('');
 const chainResult=resolved&&(v.notes||[]).length&&v.notes.some(n=>!String(n).includes(ev.name))?'<div class="power-banner"><span class="power-spark">✦</span><div><b>EFECTE DE LA CASELLA</b><strong>'+e(v.notes.join(' · '))+'</strong></div></div>':'';
 const gift=resolved&&v.giftResult?giftVisual(v.giftResult):'',saveFeedback=(v.saveResults||[]).filter(r=>r.source==='world').map(saveResultVisual).join('');
 const changes=ev.changes.map(x=>'<div class="hazard-change '+(x.delta>0?'plus':'minus')+'"><span class="hazard-racer" style="--c:'+c(player(x.seat).color)+'">'+portrait(player(x.seat).racer)+'</span><span class="hazard-target"><b>'+e(player(x.seat).name)+'</b><small>'+x.from+' → '+x.to+' caselles</small></span><strong>'+signed(x.delta)+'</strong></div>').join('');
 return '<section class="panel world-event-panel '+(resolved?'hazard-result':'hazard-preview')+'"><span class="chip">'+(resolved?'✨ ESDEVENIMENT RESOLT':'⚠️ ESDEVENIMENT IMPREVIST')+'</span><h2 class="section-title">'+e(ev.name)+'</h2><div class="hazard-art hazard-'+visual+'" aria-hidden="true"><div class="hazard-particles">'+particles+'</div><div class="hazard-stage">'+dragon+'</div></div><p class="hazard-description">'+e(ev.desc)+(ev.allTied?' Tothom estava empatat: només s’aplica l’impuls.':'')+'</p><div class="hazard-changes" aria-live="polite">'+changes+'</div>'+gift+chainResult+saveFeedback+'<p class="small">Si el moviment et deixa en una casella especial, encara caldrà resoldre-la.</p>'+(canAct?btn('step',resolved?(locked?'✨ Les fitxes es mouen…':'➡️ Continua la cursa'):(state.savesEnabled!==false&&ev.changes.some(x=>x.delta<0)&&!v.saveResults?.some(r=>r.source==='world')?'🎲 Salvacions de l’esdeveniment':'💥 Resol l’esdeveniment'),resolved?'big block':'pink big block',seat+(locked?' disabled aria-disabled="true"':'')):'<p class="muted">Esperem que '+e(player(state.turn).name)+' '+(resolved?'continuï la cursa':'resolgui l’esdeveniment')+'.</p>')+'</section>';
}
function powerCard(power,ready=false){
 const name=power?.name||'Poder especial',notes=Array.isArray(power?.notes)&&power.notes.length?power.notes.join(' · '):power?.description||'';
 const bonus=Number.isFinite(power?.bonus)?power.bonus:null,total=Number.isFinite(power?.distance)?power.distance:null;
 return '<div class="power-moment '+(ready?'power-confirmed':'power-ready')+'" role="status"><span class="power-orb" aria-hidden="true">✦</span><div><small>'+(ready?'PODER ACTIVAT':'PODER DISPONIBLE')+'</small><strong>'+e(name)+'</strong><span>'+e(notes)+'</span>'+(total!==null&&bonus!==0?'<div class="power-math"><b>'+e(power.baseDistance??power.baseDie??0)+'</b><i>+</i><b>'+e(bonus??0)+'</b><i>=</i><b>'+e(total)+' caselles</b></div>':'')+'</div></div>';
}
function turnPanel(mine){
 const p=player(state.turn),r=racer(p.racer),l=state.last,v=turnStep(),die=v?.die,riskDie=v?.routeResult?.path==='risk'&&v.stage==='move'?v.routeResult.die:null,seat='data-seat="'+state.turn+'"';
 const reduce=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
 const rolling=!reduce&&v?.rolling&&!v.fixed&&Date.now()-v.at<ROLL_MS,travel=!reduce&&v&&!v.rolling&&((v.travel>0&&Date.now()-v.at<Math.min(4500,280+v.travel*350))||(v.giftResult&&Date.now()-v.giftResult.at<1400));
 const powerPause=!reduce&&v?.powerResult&&Date.now()-v.powerResult.at<850,giftOpening=!reduce&&v?.giftPreview&&Date.now()-v.giftPreview.at<1200,savePause=!reduce&&v?.saveResult&&Date.now()-v.saveResult.at<(physical()?650:ROLL_MS),saveRolling=savePause&&!physical(),locked=rolling||travel||powerPause||giftOpening||savePause;
 if(v?.stage==='duel')return duelPanel(v.duel);
 if(v?.stage==='worldEvent'||v?.stage==='worldEventResult')return worldEventPanel(v);
 const timings=locked?'disabled aria-disabled="true"':'';
 const stages=['🎲 Dau','✦ Poder','👣 Mou','✨ Efectes','➡️ Torn'],stageIdx=!v?0:v.stage==='die'?0:v.stage==='power'?1:['move','route','routeRoll'].includes(v.stage)?2:['collision','postCollision','extraCollision','tile','chainTile','giftRead','saveRoll'].includes(v.stage)?3:4;
 let title='',desc='',controls='',effects='';
 if(!v){
  title=state.armed?'Poder preparat!':physical()?'Tira el dau físic':'Tria i tira el dau';
  desc=state.armed?'Has decidit activar '+r.power+'. Ara fes la tirada.':'Pensa el teu moviment. Ningú més pot tirar fins que acabis.';
  controls=physical()&&!(state.armed&&r.id==='chameleon')?dieInput('roll',seat,'Tireu el dau de casa'):btn('roll',state.armed&&r.id==='chameleon'?'🎲 Fixa el dau a 6':'🎲 Tira el dau','big',seat);
  if(r.active&&!p.powerUsed)controls+=state.armed?btn('disarm','↩ Guarda el poder per més tard','secondary block',seat):btn('arm','✨ Activa '+e(r.power),'pink block',seat);
  if(r.active&&p.powerUsed)controls+='<div class="small">Poder utilitzat en aquesta cursa.</div>';
 }else if(v.stage==='die'){
  title='Has tret un '+die+'!';desc='El Rebot de Boti et permet tornar a tirar. La segona tirada és definitiva.';
  controls=physical()?dieInput('rerollPhysical',seat,'Segona tirada de Boti'):btn('step','🎲 Torna a tirar','big',seat+' '+timings);
 }else if(v.stage==='power'){
  const power=v.power||{name:r.power,notes:v.notes||[],baseDie:die,distance:v.distance};
  title='Poder disponible!';desc='El dau és '+die+'. Activa '+power.name+' abans de moure el corredor.';
  effects=powerCard(power);controls=btn('step','✨ Activa '+e(power.name),'pink big power-action',seat+' '+timings);
 }else if(v.stage==='route'){
  title='Has arribat a una bifurcació!';desc='El dau és '+die+'. Tria quin camí vols seguir abans de moure el corredor.';controls=forkMenu(v.route,seat,timings);
 }else if(v.stage==='routeRoll'){
  title='🎲 Segona tirada: '+e(v.route.risky);desc='Tira un altre dau per saber si la drecera et fa guanyar o perdre caselles. El dau principal continua sent '+die+'.';
  controls=physical()?dieInput('riskRoll',seat,'Tireu el dau de la drecera'):btn('riskRoll','🎲 Tira el dau de la drecera','pink big',seat);
 }else if(v.stage==='move'){
  title=riskDie?'Dau de la drecera: '+riskDie:'Dau: '+die;desc=v.routeResult?'Ja has triat el camí. Ara mou la fitxa '+v.distance+' '+(v.distance===1?'casella':'caselles')+'.':'Ara et toca moure la fitxa '+v.distance+' '+(v.distance===1?'casella':'caselles')+'.';
  if(v.powerResult)effects=powerCard(v.powerResult,true);
  controls=btn('step','👣 Mou '+v.distance+' '+(v.distance===1?'casella':'caselles'),'big',seat+' '+timings);
 }else if(['collision','postCollision','extraCollision'].includes(v.stage)){
  title='Trobada a la pista!';desc=v.collision||'Has arribat a una casella amb un rival.';
  const activations=v.effectPowers||[];
  if(activations.length)effects=activations.map(p=>powerCard({...p,name:player(p.seat).name+' · '+p.name})).join('');
  controls=btn('step',activations.length===1?'✨ Activa '+e(activations[0].name):activations.length?'✨ Activa els poders':'✨ Resol la trobada','pink block power-action',seat+' '+timings);
 }else if(v.stage==='giftRead'){
  const gift=v.giftPreview,who=player(gift?.target??state.turn);
  title='🎁 Regal obert';desc=who===p?'Llegeix què hi ha dins del regal. La fitxa encara no s’ha mogut.':who.name+' ha obert el regal. Llegiu l’efecte abans d’aplicar-lo.';
  effects=giftVisual(gift,true)+(gift?.notes?.length?'<div class="power-banner gift-reading-note"><span class="power-spark">✦</span><div><b>LLEGEIX EL REGAL</b><strong>'+e(gift.notes.join(' · '))+'</strong></div></div>':'');
  if(v.saveResult?.source==='gift')effects=saveResultVisual(v.saveResult)+effects;
  controls=btn('giftApply','✨ Aplica el regal','pink big block',seat+' '+timings);
 }else if(v.stage==='saveRoll'){
  const save=v.save,who=player(save?.target??state.turn),d=save?.delta??0;
  title='🛡️ Tirada de salvació';desc=who.name+' pot evitar '+(d<0?Math.abs(d)+' casella'+(Math.abs(d)===1?'':'es')+' enrere':'l’efecte negatiu')+'. Només un 6 salva!';
  effects=(v.giftPreview?giftVisual(v.giftPreview,true):'')+'<div class="save-card"><span class="chip">PERILL · '+e(save?.name||'Efecte negatiu')+'</span><strong>🛡️ '+e(who.name)+'</strong><p>Si treus un 6, esquives el cop. De l’1 al 5, s’aplica el resultat negatiu.</p></div>'+(v.saveResult?saveResultVisual(v.saveResult):'');
  controls=physical()?dieInput('saveRoll',seat,'Tirada de salvació · '+who.name,timings):btn('saveRoll','🎲 Tira per salvar-te','pink big block',seat+' '+timings);
 }else if(v.stage==='tile'||v.stage==='chainTile'){
  const t=E.eventInfo[v.tile],other=v.stage==='chainTile'?player(v.tileTarget):p;title=t.icon+' '+t.name+'!';desc=(other===p?'Has caigut':other.name+' ha caigut')+' en una casella especial '+(v.tilePos??other.pos)+': '+t.text+'. Resol-ne l’efecte abans de passar el torn.';
  const activations=v.effectPowers||[],savedMud=v.tile==='mud'&&v.saveResult?.source==='mud'&&v.saveResult?.target===(v.tileTarget??state.turn)&&v.saveResult?.saved;
  if(savedMud){title='🛡️ Parany esquivat!';desc=other.name+' ha tret un 6. Confirmeu el parany evitat: no retrocedeix cap casella.'}
  if(activations.length)effects=activations.map(p=>powerCard({...p,name:player(p.seat).name+' · '+p.name})).join('');
  controls=btn('step',savedMud?'🛡️ Confirma la salvació':v.tile==='surprise'?'🎁 Obre el regal!':activations.length?'✨ Activa '+e(activations[0].name)+' · '+e(t.name):'✨ Aplica '+e(t.name),'pink big',seat+' '+timings);
  if(v.tile==='surprise')effects=giftVisual(null)+(effects||'');
 }else{
  title=p.pos>=liveTrack().length?'🏁 Has arribat a la meta!':'Tirada completada!';
  desc='Acabes a la casella '+p.pos+'. Quan estigueu a punt, passa el torn al següent corredor.';
  controls=(locked?'':rivalMenu(E.rivalOptions(state,state.turn),state.turn))+btn('step',p.pos>=liveTrack().length?'🏁 Confirma l’arribada':'➡️ Acaba el torn','big',seat+' '+timings);
 }
 if(v?.giftResult&&!['giftRead','saveRoll'].includes(v.stage)&&(v.stage!=='chainTile'||Date.now()-v.giftResult.at<1400))effects=giftVisual(v.giftResult)+(v.notes?.length?'<div class="power-banner"><span class="power-spark">✦</span><div><b>EFECTE DEL REGAL</b><strong>'+e(v.notes.join(' · '))+'</strong></div></div>':'')+(effects||'');
 if(v?.routeResult&&v.stage==='move')effects=forkResult(v.routeResult)+(effects||'');
 if(v?.duelResult&&!['collision','postCollision','extraCollision','tile','chainTile','giftRead','saveRoll'].includes(v.stage)){
 const extraNotes=(v.notes||[]).filter(n=>n!==v.duelResult.note);
 effects='<div class="duel-result '+(v.duelResult.decision==='block'?'blocked':'')+'"><b>'+(v.duelResult.decision==='block'?'🛡️ PICARDIA BLOQUEJADA':'💥 PICARDIA RESOLTA')+'</b><span>'+e(v.duelResult.note)+'</span></div>'+(extraNotes.length&&!effects?'<div class="power-banner"><span class="power-spark">✦</span><div><b>EFECTE ENCADENAT</b><strong>'+e(extraNotes.join(' · '))+'</strong></div></div>':'')+(effects||'');
 }
 if(v?.saveResult&&['tile','chainTile'].includes(v.stage)&&v.saveResult.source==='mud')effects=saveResultVisual(v.saveResult)+(effects||'');
 if(v&&!effects&&v.notes?.length&&v.stage!=='move')effects='<div class="power-banner"><span class="power-spark">✦</span><div><b>EFECTE APLICAT</b><strong>'+e(v.notes.join(' · '))+'</strong></div></div>';

 let face=diceCube(v?.stage==='saveRoll'?(v.saveResult?.die??null):v?.saveResult&&['giftRead','tile','chainTile'].includes(v.stage)?v.saveResult.die:riskDie||die,rolling||saveRolling);
 return '<section class="panel turnpanel tabletop-panel"><div><span class="chip">'+(host()?'🎲 Torn de':mine?'🎲 El teu torn':'Ara corre')+'</span><div class="turnname">'+e(p.name)+'</div><span class="dice-mode-tag">'+(physical()?'🤲 Dau físic':'🎲 Dau virtual')+'</span></div>'+mascot(r.id,'','',true)+'<div class="turn-steps">'+stages.map((s,i)=>'<span class="'+(i===stageIdx?'on':i<stageIdx?'done':'')+'">'+s+'</span>').join('')+'</div><div class="die-display"><span class="die '+(rolling?'throwing':'')+'">'+face+'</span><div class="die-message"><b>'+e(rolling?'El dau està rodant…':title)+'</b><br>'+e(rolling?'Espera el resultat!':travel?'La fitxa es mou casella a casella…':giftOpening?'Obrint el regal…':savePause?(saveRolling?'El dau de salvació roda…':'Resultat de la salvació…'):powerPause?'El poder s’està activant…':desc)+'</div></div>'+(rolling?'':effects)+(mine?'<div>'+(rolling?btn('step','🎲 Rodant…','big',seat+' disabled'):controls)+'</div>':'<p class="muted">Espera el teu torn. Mira la tele!</p>')+'</section>';
}
function phoneOwnCard(){
 const p=player(me()),r=p&&racer(p.racer);if(!p||!r)return '';
 return '<div class="phone-own-card"><div class="row"><strong class="grow">'+e(p.name)+'</strong><span class="chip">'+p.score+' punts · Casella '+p.pos+'</span></div>'+mascot(r.id,'','',true)+'</div>';
}
function phoneEventController(v){
 const resolved=v.stage==='worldEventResult',ev=resolved?v.worldResult:v.worldEvent,canAct=me()===state.turn;
 const reduce=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,locked=resolved&&!reduce&&(Date.now()-v.at<Math.min(4500,280+(v.travel||0)*350)||(v.giftResult&&Date.now()-v.giftResult.at<1400));
 const own=ev.changes.find(x=>x.seat===me()),seat='data-seat="'+state.turn+'"';
 return '<section class="panel phone-special"><span class="chip">'+(resolved?'✨ Esdeveniment resolt':'⚠️ Esdeveniment imprevist')+'</span><h2>'+e(ev.icon+' '+ev.name)+'</h2><p>'+e(own?(resolved?'El teu corredor: ':'El teu corredor es mourà: ')+signed(own.delta)+' caselles': 'Mira la tele per veure què passa a la pista!')+'</p>'+(canAct?btn('step',resolved?(locked?'✨ Les fitxes es mouen…':'➡️ Continua la cursa'):(state.savesEnabled!==false&&ev.changes.some(x=>x.delta<0)&&!v.saveResults?.some(r=>r.source==='world')?'🎲 Salvacions de l’esdeveniment':'💥 Resol l’esdeveniment'),resolved?'big block':'pink big block',seat+(locked?' disabled aria-disabled="true"':'')):'<p class="muted">Esperem el jugador que té el torn.</p>')+'</section>';
}
function phoneDuelController(d){
 const canAct=me()===d.target,a=player(d.attacker),q=player(d.target),seat='data-seat="'+d.target+'"';
 const name=d.kind==='push'?'💥 Empenta trapella':'🔀 Canvi de lloc';
 return '<section class="panel phone-special"><span class="chip">⚔️ Duel de picardia</span><h2>'+name+'</h2><p>'+e(canAct?a.name+' et desafia.':a.name+' desafia '+q.name+'. Mira la tele!')+'</p>'+(canAct?'<div class="duel-actions">'+(d.canBlock?btn('react','🛡️ Bloqueja i gasta la picardia','pink big block',seat+' data-decision="block"'):'<p class="muted">Ja no tens fitxa de picardia.</p>')+btn('react',d.canBlock?'🎭 Accepta i conserva la picardia':'👏 Accepta el resultat','secondary block',seat+' data-decision="accept"')+'</div>':'<p class="muted">Esperem la decisió de '+e(q.name)+'.</p>')+'</section>';
}
function phoneRaceController(t,mine){
 const v=turnStep(),header='<div class="phone-race-header"><span class="chip">'+t.icon+' Cursa '+(state.race+1)+'/4</span><strong>'+e(t.name)+'</strong></div>';
 if(v?.stage==='saveRoll'&&v.save?.target!==state.turn&&player(v.save?.target)?.remote){
   const target=v.save.target===me(),who=player(v.save.target),reduce=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
   const locked=!reduce&&(v.travel>0&&Date.now()-v.at<Math.min(4500,280+v.travel*350)||v.giftPreview&&Date.now()-v.giftPreview.at<1200||v.saveResult&&Date.now()-v.saveResult.at<(physical()?650:ROLL_MS));
   const timings=locked?'disabled aria-disabled="true"':'',seat='data-seat="'+v.save.target+'"';
   return header+phoneOwnCard()+'<section class="panel phone-special"><h2>🛡️ Tirada de salvació</h2><p>'+e(target?'Pots evitar '+v.save.name+' amb un 6.':who.name+' pot evitar '+v.save.name+'. Esperem la seva tirada.')+'</p>'+(target?(v.giftPreview?giftVisual(v.giftPreview,true):'')+(physical()?dieInput('saveRoll',seat,'Tirada de salvació',timings):btn('saveRoll','🎲 Tira per salvar-te','pink big block',seat+' '+timings)):'')+'</section>';
 }
 if(v?.stage==='duel')return header+phoneOwnCard()+phoneDuelController(v.duel);
 if(['worldEvent','worldEventResult'].includes(v?.stage))return header+phoneOwnCard()+phoneEventController(v);
 if(mine)return header+turnPanel(true);
 const target=(v?.stage==='chainTile'&&v.tileTarget===me())||(v?.stage==='saveRoll'&&v.save?.target===me())||(v?.stage==='giftRead'&&v.giftPreview?.target===me()),waiting=target?'El teu corredor ha rebut un efecte. Mira la tele!':'Ara és el torn de '+e(player(state.turn).name)+'. Mira la tele!';
 return header+phoneOwnCard()+'<section class="panel phone-special"><h2>Espera el teu torn</h2><p>'+waiting+'</p></section>';
}
function raceScreen(){let t=liveTrack(),mine=host()||state.turn===me();
 if(mode==='phone')return phoneRaceController(t,mine);
 const podium=state.finish.map((i,j)=>'<span class="race-medal">'+['🥇','🥈','🥉'][j]+' '+e(player(i).name)+'</span>').join('');
 const last=state.log?.[0]||'';
 return `<div class="race-header" title="${e(last)}"><div class="race-heading"><span class="chip">CURSA ${state.race+1} / 4</span><h1 class="section-title">${t.icon} ${e(t.name)}</h1></div><div class="race-medals">${podium||'<span class="chip">🏁 '+state.finish.length+' / '+Math.min(3,state.players.length)+' a meta</span>'}</div></div><div class="race-layout"><div class="race-board-column">${board(t)}${scorestrip()}</div>${turnPanel(true)}</div>`}

function ranks(){let sorted=state.players.map((p,i)=>({...p,i})).sort((a,b)=>b.score-a.score);return sorted.map(p=>`<div class="rank-row" style="--c:${c(p.color)}"><span class="rank">${1+sorted.filter(q=>q.score>p.score).length===1?'🏆':1+sorted.filter(q=>q.score>p.score).length}</span><strong class="grow">${e(p.name)}</strong><span class="pts">${p.score} pts</span></div>`).join('')}
function endScreen(){let last=state.phase==='gameOver',t=liveTrack(),max=Math.max(...state.players.map(p=>p.score)),winners=state.players.filter(p=>p.score===max).map(p=>p.name);
 return `<section class="panel center"><span class="chip">${last?'Gran final':'Cursa '+(state.race+1)+' completada'}</span><h1 class="section-title">${last?'🏆 '+(winners.length>1?'Copa compartida!':'Victòria de '+e(winners[0])+'!'):'🏁 Podi de '+e(t.name)}</h1>${!last?`<div class="medals">${state.finish.map((i,j)=>{let p=player(i),r=racer(p.racer);return `<div class="medal" style="--c:${c(p.color)}"><span class="medal-icon">${['🥇','🥈','🥉'][j]}</span><span class="portrait">${r?portrait(r.id):'🏁'}</span><strong>${e(p.name)}</strong><span class="points">+${[6,4,2][j]} pts</span></div>`}).join('')}</div>`:''}<h2>Classificació general</h2>${ranks()}${host()?last?btn('restart','🔁 Nova competició','big'):btn('next',state.race===3?'🏆 Veure la gran final':'➡️ Següent cursa','big'):'<p class="muted">Mira la tele per continuar.</p>'}</section>`}
// Use a single animation plane above every cell, so no tile can cover a pawn.
// Each movement segment includes an actual airborne apex, followed by a landing
// on the next square; lateral and vertical serpentine turns use the same path.
function hopFrames(points,arc){
 const n=points.length-1,origin=points[0],tf=(x,y,sx=1,sy=1)=>'translate('+(x-origin.x)+'px,'+(y-origin.y)+'px) scale('+sx+','+sy+')';
 if(n<1)return [{offset:0,transform:tf(origin.x,origin.y)},{offset:1,transform:tf(origin.x,origin.y)}];
 const frames=[{offset:0,transform:tf(origin.x,origin.y),easing:'ease-out'}];
 for(let i=0;i<n;i++){
  const a=points[i],b=points[i+1];
  frames.push({offset:(i+.45)/n,transform:tf(a.x+(b.x-a.x)*.45,a.y+(b.y-a.y)*.45-arc,1.04,1.06),easing:'ease-in'});
  frames.push({offset:(i+.88)/n,transform:tf(b.x-(b.x-a.x)*.04,b.y-(b.y-a.y)*.04-2,1.07,.95),easing:'ease-out'});
  frames.push({offset:(i+1)/n,transform:tf(b.x,b.y),easing:'ease-out'});
 }
 return frames;
}
window.CursaBojaMotion={hopFrames};
function animateTokens(prev,v){
 const shell=$.querySelector?.('.board-shell.visual2');if(!shell||!document.createElement)return;
 const layer=document.createElement('div');layer.className='token-flight-layer';layer.setAttribute('aria-hidden','true');shell.appendChild(layer);
 const bounds=layer.getBoundingClientRect(),center=r=>({x:r.left+r.width/2-bounds.left,y:r.top+r.height/2-bounds.top});
 for(const el of Array.from($.querySelectorAll?.('.token[data-seat]')||[])){
  const old=prev.get(el.dataset.seat),dest=Number(el.dataset.position);if(!old||old.pos===dest||!Number.isFinite(old.pos)||!Number.isFinite(dest))continue;
  const now=el.getBoundingClientRect(),origin=center(old.rect),end=center(now),count=Math.abs(dest-old.pos),sign=Math.sign(dest-old.pos);
  const points=[origin];let cellHeight=now.height;
  for(let step=1;step<count;step++){
   const cell=$.querySelector?.('.cell[data-pos="'+(old.pos+sign*step)+'"]');
   if(cell){const r=cell.getBoundingClientRect();cellHeight=r.height;points.push(center(r))}
  }
  points.push(end);
  const arc=Math.max(14,Math.min(32,cellHeight*.42)),size=Math.max(old.rect.width,now.width),height=Math.max(old.rect.height,now.height);
  if(!size||!height||points.length<2)continue;
  const clone=el.cloneNode(true);clone.removeAttribute('data-seat');clone.removeAttribute('data-position');clone.removeAttribute('title');clone.classList.remove('moved','current','in-motion');clone.classList.add('flight-piece');
  Object.assign(clone.style,{left:(origin.x-size/2)+'px',top:(origin.y-height/2)+'px',width:size+'px',height:height+'px'});layer.appendChild(clone);
  el.classList.remove('moved');el.classList.add('flight-hidden');
  const duration=Math.min(4500,280+count*350);
  // Respect the same movement lock shown on phones and TV. A remote frame can
  // arrive a few hundred milliseconds late; it still displays every hop.
  const remaining=v?.travel?Math.max(180,v.at+Math.min(4500,280+v.travel*350)-Date.now()-35):duration;
  const anim=clone.animate?.(hopFrames(points,arc),{duration:Math.min(duration,remaining),easing:'linear',fill:'forwards'});
  const land=()=>{
   clone.remove();el.classList.remove('flight-hidden');if(!layer.isConnected)return;
   const spark=document.createElement('span');spark.className='landing-spark';Object.assign(spark.style,{left:end.x+'px',top:end.y+'px'});spark.innerHTML='<i></i><i></i><i></i><i></i>';layer.appendChild(spark);
   setTimeout(()=>{spark.remove();if(!layer.children.length)layer.remove()},420)
  };
  if(anim?.finished)anim.finished.catch(()=>{}).finally(land);else land();
 }
 if(!layer.children.length)layer.remove();
}
function raceEffect(prev,v){
 if(!host()||!v||!document.createElement)return;
 const shell=$.querySelector?.('.board-shell.visual2');if(!shell)return;
 let kind='',seat=-1,from=null,name='',key='',stamp=v.at||0;
 if(v.duelResult){
  const d=v.duelResult;kind=d.decision==='block'?'block':d.kind==='push'?'push':'swap';seat=d.target;name=kind==='push'?'EMPENTA!':kind==='swap'?'CANVI DE LLOC!':'BLOQUEJAT!';
  key=[state.race,'duel',d.attacker,d.target,d.kind,d.decision].join('|');from=prev.get(String(seat))?.pos;
 }else if(v.powerResult&&Date.now()-(v.powerResult.at||0)<1800){
  const power=v.powerResult;kind='power';seat=v.seat;name=power.name||'PODER!';stamp=power.at||stamp;key=[state.race,'power',v.seat,stamp,power.name].join('|');
 }else if(visualNew&&state.last?.notes?.some(n=>/Saltar obstacles|Sortida en grup|rellisca|Pirueta|Escut còsmic|Intangible|Mestre del gel|Encant turbo|Gravetat zero|Pista secreta/.test(n))){
  kind='power';const moved=state.players.findIndex((p,i)=>prev.get(String(i))?.pos!==undefined&&prev.get(String(i)).pos!==p.pos&&i!==state.turn);
  seat=moved>=0?moved:state.last.seat;name='PODER!';stamp=state.last.at;key=[state.race,'contact',seat,stamp].join('|');
 }
 if(!kind||!key||key===lastEffectKey)return;
 lastEffectKey=key;
 if(Date.now()-stamp>2200)return;
 const q=player(seat),cell=$.querySelector?.('.cell[data-pos="'+(from??q?.pos)+'"]');if(!cell)return;
 const cr=cell.getBoundingClientRect(),br=shell.getBoundingClientRect(),fx=document.createElement('div');fx.className='race-impact impact-'+kind;fx.setAttribute('aria-hidden','true');
 fx.style.left=(cr.left+cr.width/2-br.left)+'px';fx.style.top=(cr.top+cr.height/2-br.top)+'px';
 fx.innerHTML='<span class="impact-ring"></span><span class="impact-ring second"></span>'+Array.from({length:10},(_,i)=>'<i class="impact-particle" style="--angle:'+i*36+'deg;--delay:'+(i%3)*45+'ms"></i>').join('')+'<b>'+e(name)+'</b>';
 shell.appendChild(fx);setTimeout(()=>fx.remove(),1500);
}
function render(force=false){
 if(!force&&state&&state.rev===lastRev&&currentScreen===mode+state.phase&&error==='')return;
 const prev=new Map(Array.from($.querySelectorAll?.('.token[data-seat]')||[]).map(el=>[el.dataset.seat,{rect:el.getBoundingClientRect(),pos:Number(el.dataset.position)}]));
 saveInputs();lastRev=state?.rev??-1;currentScreen=mode+(state?.phase||'');
 const visualKey=state?.phase==='race'&&state.last?[state.race,state.last.seat,state.last.at,state.last.after].join('|'):'';
 visualNew=!!visualKey&&visualKey!==lastVisualKey;moveDeltas=new Map();if(visualNew)state.players.forEach((p,i)=>{const old=prev.get(String(i));if(old&&p.pos!==old.pos){const list=moveDeltas.get(p.pos)||[];list.push(p.pos-old.pos);moveDeltas.set(p.pos,list)}});if(visualKey)lastVisualKey=visualKey;else if(state?.phase!=='race'){lastVisualKey='';lastEffectKey=''}
 $.className='app visual2-app'+(mode==='phone'?' mobile':'')+(state?.phase==='race'&&host()?' race-mode':'');let content=mode==='home'||!state?homeScreen():state.phase==='lobby'?lobby():state.phase==='draft'?draftScreen():state.phase==='choose'?chooseScreen():state.phase==='race'?raceScreen():endScreen();
 $.innerHTML=bar()+errorHTML()+content+captionHtml()+(modal?rules():'')+(audioModal?audioSettings():'');
 if(host()&&Voice&&state){const now=Voice.take(state),fx=Voice.selectFx?.(voicePrev,now),ev=Voice.select(voicePrev,now);voicePrev=now;if(ev)voiceOffer(ev);if(fx)fxPlayer?.play(fx)}else voicePrev=null;if(unlockTimer)clearTimeout(unlockTimer);const v=turnStep();if(state?.phase==='race'&&v){const delay=v.rolling&&!v.fixed?ROLL_MS:Math.max(v.travel?Math.min(4500,280+v.travel*350):0,v.giftResult&&Date.now()-v.giftResult.at<1400?Math.max(0,1400-(v.at-v.giftResult.at)):0,v.powerResult&&Date.now()-v.powerResult.at<850?Math.max(0,850-(v.at-v.powerResult.at)):0,v.giftPreview&&Date.now()-v.giftPreview.at<1200?Math.max(0,1200-(v.at-v.giftPreview.at)):0,v.saveResult&&Date.now()-v.saveResult.at<(physical()?650:ROLL_MS)?Math.max(0,(physical()?650:ROLL_MS)-(v.at-v.saveResult.at)):0);let left=v.at+delay-Date.now();if(left>10&&!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)unlockTimer=setTimeout(()=>render(true),left+50)}document.title='Cursa Boja! · '+(conn?'Sala '+conn.code:'Curses impossibles');
 if(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches||state?.phase!=="race")return;
 if(visualNew)animateTokens(prev,v);raceEffect(prev,v);
}
$.addEventListener('change',ev=>{if(ev.target?.id==='music-file')loadMusic(ev.target.files?.[0]);});
$.addEventListener('input',ev=>{if(ev.target?.id==='fx-volume'){fxVolume=Math.max(0,Math.min(.8,Number(ev.target.value)||0))}if(ev.target?.id==='music-volume'){musicVolume=Math.max(0,Math.min(.5,Number(ev.target.value)||0));if(musicAudio)musicAudio.volume=voiceCaption?musicVolume*.34:musicVolume}});
$.addEventListener('submit',async ev=>{ev.preventDefault();const act=ev.target.id==='joinForm'?'join':ev.target.id==='addForm'?'add':null;if(act)await handle(act,{})});
$.addEventListener('click',async ev=>{let b=ev.target.closest('button[data-action]');if(!b||b.disabled)return;ev.preventDefault();await handle(b.dataset.action,b.dataset)});
async function handle(a,d){
 if(busy)return;saveInputs();error='';
 if(a==='rules'){audioModal=false;modal=true;render(true);return}if(a==='rulesClose'){modal=false;render(true);return}
 if(a==='audio'){if(!host())return;modal=false;audioModal=true;render(true);return}
 if(a==='audioClose'){audioModal=false;render(true);return}
 if(a==='voiceToggle'){if(!host())return;voiceEnabled=!voiceEnabled;try{localStorage.setItem('cursa-boja-voice-v1',voiceEnabled?'on':'off')}catch{}if(!voiceEnabled)voicePlayer?.stop();else{voiceBlocked=false;voiceOffer({kind:'welcome',caption:'En Flaix és a punt!',priority:4})}render(true);return}
 if(a==='voiceTest'){if(!host())return;voiceEnabled=true;voiceBlocked=false;try{localStorage.setItem('cursa-boja-voice-v1','on')}catch{}voicePlayer?.stop();voiceOffer({kind:'welcome',caption:'En Flaix és a punt!',priority:4});render(true);return}
 if(a==='fxToggle'){if(!host())return;fxEnabled=!fxEnabled;try{localStorage.setItem('cursa-boja-fx-v1',fxEnabled?'on':'off')}catch{}if(!fxEnabled)fxPlayer?.stop();else fxPlayer?.play('correct');render(true);return}
 if(a==='fxTest'){if(!host())return;fxEnabled=true;try{localStorage.setItem('cursa-boja-fx-v1','on')}catch{}fxPlayer?.play('opening');render(true);return}
 if(a==='musicToggle'){if(!host()||!musicAudio)return;if(musicPlaying){musicAudio.pause();musicPlaying=false}else{try{await musicAudio.play();musicPlaying=true}catch{musicPlaying=false}}render(true);return}
 if(a==='local'){newLocal();return}
 if(a==='resumeLocal'){try{state=JSON.parse(getStorage(localKey));if(!state||!Array.isArray(state.players))throw Error();mode='local';conn=null;state.actor=-1;render(true)}catch{newLocal()}return}
 if(a==='copy'){try{await navigator.clipboard.writeText(location.origin+'/?join='+conn.code);error='Enllaç copiat!'}catch{error='Codi: '+conn.code}render(true);return}
 if(a==='exit'){if(mode==='host'){if(!confirm('Tancar la sala per a tothom?'))return;try{await request({op:'close',...conn})}catch{}}else if(mode==='phone'){if(state.phase==='lobby'){try{await request({op:'leave',...conn})}catch{}}else{error='Durant la cursa, mantén aquesta pantalla oberta. Pots recarregar-la per reconnectar-te.';render(true);return}}else if(mode==='local')persist();leave();return}
 if(a==='create'||a==='join'){
  busy=true;try{let result;if(a==='create')result=await request({op:'create'});else{let code=String(inputCode).trim().toUpperCase();if(!/^[A-Z2-9]{6}$/.test(code)||!String(inputName).trim())throw Error('Escriu un codi de sis caràcters i el teu nom.');result=await request({op:'join',code,name:inputName})}activate(result,a==='create'?'host':'phone')}catch(err){error=err.message;render(true)}finally{busy=false}return
 }
 let payload={seat:Number(d.seat),id:d.id};if(d.value!==undefined)payload.value=Number(d.value);
 if(a==='diceMode')return action('diceMode',{mode:d.mode});
 if(['rerollPhysical','riskRoll','saveRoll','giftApply'].includes(a))return action(a,payload);
 if(a==='route')return action('route',{...payload,path:d.path});
 if(a==='challenge')return action('challenge',{...payload,target:Number(d.target),kind:d.kind});
 if(a==='react')return action('react',{...payload,decision:d.decision});
 if(a==='add'){if(!inputName.trim()){error='Escriu un nom.';render(true);return}return action('add',{name:inputName})}
 if(a==='remove')return action('remove',payload);
 if(a==='startQuick'||a==='startDraft'){if(host()&&voiceEnabled){voiceBlocked=false;voiceOffer({kind:'welcome',caption:'Benvinguts a Cursa Boja!',priority:4})}return action('start',{mode:a==='startQuick'?'quick':'draft'})}
 if(['roll','arm','disarm','step'].includes(a))return action(a,payload);
 if(['next','restart','draft','choose'].includes(a))return action(a,payload)
}
(async()=>{
 if(online){try{const previous=JSON.parse(getStorage(sessionKey)||'null'),join=new URLSearchParams(location.search).get('join');if(previous&&(!join||previous.code===join.toUpperCase())){const result=await request({op:'state',...previous});conn=previous;mode=result.state.actor<0?'host':'phone';state=result.state;render(true);timer=setTimeout(poll,700);return}}catch{}}
 render(true)
})()
})();
