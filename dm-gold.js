// Built from src/dm-gold.ts by tools/ts/build.py. Edit the .ts, not this file.
// Dusk Meridian: the fifth crew, the Gilded Cantors (gold, AI only).
// Loaded by <script src="dm-gold.js"> after dm-starfall.js, in both dusk-meridian.html and dusk-meridian-online.html.
// Like dm-rules.js it wraps the main script's global functions.
//
// Lore: the Cantors, Kessa's elders, foresaw the Stillness and hid from it. They have waited in the Gilded Vault under
// the Meridian ever since. At the start of turn 21 (after turn 20), in every world, the Vault opens on a random spot of
// open land in the middle of the map (under the Meridian) and the Cantors come up as an extra AI crew. They never take a seat:
// not in the crew picker, not online. They are at war with everyone, hunt shards, and if their choir finishes, everyone
// else loses. A crew that takes one of their hearths, or holds a shard pact with them, learns the Secret of the
// Stillness: +30 lumen, +30 lore, and its units attune shards a turn faster.
//
// Engine: the Cantors are crew index GOLDC (4) in the main script. When they emerge they take the next free player slot
// (2, 3 or 4) and G.order[slot]=GOLDC; applyOrder() then puts the GOLDB data below into that slot. The wild herds moved to
// owner 5 (save version 6). State: G.x.gold {at,c,r,name}; G.players[slot].gold=true; Q.secret {t,how} on any crew that
// learned the secret; ct.gilt on hearths the Cantors have held. All of it lives in the saved game, so save/load and online
// play carry it. Online, only the host runs the emergence; guests get it with the state.
(function(){
'use strict';
if(typeof tickEvent!=='function'||typeof applyOrder!=='function'||typeof GOLDC!=='number')return;
const $id=id=>document.getElementById(id);

// ---------- the crew ----------
const LEAD=[
  {n:'Cantor-Regent Aurelane',t:'Who Sang the First Note',ag:'stillkeeper',ab:'unison',an:'Unison',ad:'Attuning a shard takes 1 turn less, and each shard they hold gives +2 more lumen.'},
  {n:'Gilt-Marshal Sabeth',t:'Sword of the Sealed Vault',ag:'warlord',ab:'gilded',an:'Gilded Ranks',ad:'Cantor troops strike 15% harder and hold 15% firmer.'},
  {n:'The Unsung Oriel',t:'Who Remembers the Turning',ag:'scholar',ab:'recall',an:'Recall',ad:'Every rooted hearth gets +1 lumen.'}];
// Tuned with tools/balance-sim (v25): see the README there.
const START={turn:21,raze:1,band:4,maxH:4,pop:6,second:3,units:['warden','warden','lancer','lancer','outrider','wayfarer'],lum:40,lore:20,cards:2,f:1,o:2};
GOLDB={PCOL:'#d9a62e',PINK:'#7a5608',FN:'Gilded Cantors',
  NAMES:['The Gilded Vault','Aurum Stair','Stillbell','Cantorhold','Hymnfall','Meridian Gate','Gloriet','Brassmere','Vesperine','Goldwell','The Last Note','Halcyon','Quietus','Sealed Choir'],
  FACTION:{k:'gold',trait:'Keepers of the Song',d:'They know where every shard lies, and each shard they hold gives them +2 more lumen. AI only: they never take a seat. If their choir finishes, every other crew loses.',innate:[],
    blurb:'They were the elders of Kessa long before the ark came down. They knew the shards would stop the world, and told nobody. They hid in the Gilded Vault under the Meridian while it stopped, and came up only when they could win.',leaders:LEAD},
  AIP:{army:8,warTurn:40,milBase:6,shardLim:16}};

AGENDAS.stillkeeper={n:'Keeper of the Stillness',d:'Distrusts anyone who gathers shards, and warms to those who leave the song alone.',
  op:q=>{const a=G.shards.filter(s=>s.holder===0).length;return a>=2?[-2,'you gather the shards']:a===1?[-1,'you hold a shard']:[1,'you leave the shards alone']}};
if(window.dmRules&&dmRules.PERKS)Object.assign(dmRules.PERKS,{
  unison:[{shard:1,t:'+1 more lumen for every shard you hold.'},{def:.1,t:'Your units hold 10% firmer.'}],
  gilded:[{atk:.1,t:'Your units strike 10% harder.'},{def:.1,t:'Your units hold a further 10% firmer.'}],
  recall:[{lore:.25,t:'Lore comes 25% faster.'},{hl:1,t:'+1 lumen in every rooted hearth.'}]});
// Fallback portraits (the painted ones are assets/leaders/gold-<n>.webp).
if(typeof PORTRAITS==='object')PORTRAITS.gold=[
  {skin:'#efd2b8',hair:'#e9d9a8',robe:'#d9a62e',trim:'#fff1c2',eyes:'closed',hair_:'veil',held:'shard'},
  {skin:'#c99a7a',hair:'#8d8a86',robe:'#b8892a',trim:'#f3d58a',eyes:'stern',hair_:'helm'},
  {skin:'#e6c3a6',hair:'#f2efe6',robe:'#c79a3c',trim:'#fde9b8',age:1,eyes:'calm',hair_:'bun',beard:'#f2efe6',held:'book'}];

const isGold=p=>!!(G&&G.players[p]&&G.players[p].gold);
const goldId=()=>G?G.players.findIndex((Q       )=>Q&&Q.gold):-1;
const info=()=>G&&G.x&&G.x.gold;
const knows=p=>!!(G&&G.players[p]&&G.players[p].secret);
const human=p=>!!(G.players[p]&&!G.players[p].ai);
window.dmAttune=p=>(isGold(p)&&ab(p,'unison')?1:0)+(knows(p)?1:0);

// ---------- emergence ----------
// The Vault lies under the Meridian: the middle columns of the map (the heart of the Evergreen Lane), so it opens as far
// from the west starts as from the east ones (sims: off-centre vaults cost the crews on that side about a third of their
// wins). Along it, prefer open, calm spots about equally far from every crew, with some randomness.
function pickSite(){
  const calm=(c,r)=>{for(let k=0;k<=10;k+=5)if(harsh(zoneAt(c,r,G.turn+k,1)))return false;return true};
  const crews=[];for(let p=0;p<NPl();p++)if(alive(p))crews.push((G.cities.filter(x=>x.owner===p)                 ).concat(G.units.filter((u     )=>u.owner===p)));
  const near=(t,list)=>{let d=99;for(const o of list)d=Math.min(d,dist(o.c,o.r,t.c,t.r));return d};
  for(const far of[6,5,4,3]){
    const cands=G.tiles.filter(t=>TER[t.t].m<99&&t.owner===-1&&!cityAt(t.c,t.r)&&!shardAt(t.c,t.r)&&!G.cities.some(x=>dist(x.c,x.r,t.c,t.r)<far)
      &&!G.units.some((u     )=>dist(u.c,u.r,t.c,t.r)<=1)&&nbrs(t.c,t.r).filter(([c,r])=>passable(c,r)).length>=4&&calm(t.c,t.r));
    const lane=cands.filter(t=>Math.abs(t.c+0.5*(t.r&1)-W/2)<=1.5);if(!lane.length&&far>3)continue;const pool=lane.length?lane:cands;if(!pool.length)continue;
    const sc=pool.map(t=>{const ds=crews.map(l=>near(t,l));const m=ds.reduce((a,b)=>a+b,0)/Math.max(1,ds.length);const v=ds.reduce((a,b)=>a+(b-m)*(b-m),0)/Math.max(1,ds.length);return{t,s:Math.sqrt(v)+Math.random()*1.5}});
    sc.sort((a,b)=>a.s-b.s);const top=sc.slice(0,Math.max(1,Math.ceil(sc.length*.3)));
    return top[Math.floor(Math.random()*top.length)].t}
  return null}
function emerge(){
  const slot=G.players.length;if(slot>NFAC)return false;
  const site=(typeof window.dmVaultSite==='function'&&window.dmVaultSite())||pickSite();if(!site)return false; // dm-maps.js picks it on some map types
  const o=fullOrder(G.order).slice();if(slot<o.length){const moved=o[slot];o[slot]=GOLDC;o.push(moved)}else o.push(GOLDC);
  G.order=o;applyOrder(o);
  const Q=mkPlayer(slot,FN[slot]);Q.gold=true;Q.ai=true;G.players.push(Q);
  for(const sh of G.shards){while(sh.prog.length<G.players.length)sh.prog.push(0)}
  // what they bring up out of the Vault
  const x=window.dmRules?dmRules.X(slot):null;if(x){for(const k of['charts','resonance'])if(!x.tech.includes(k))x.tech.push(k);x.lore+=START.lore}
  Q.lum=START.lum;for(let i=0;i<START.cards;i++){const d=drawCards(slot);if(!d.length)break;Q.draft=d;pickCard(slot,aiPick(d))}Q.draft=null;
  const{c,r}=site;
  const ct={id:G.nid++,owner:slot,name:NAMES[slot][0],c,r,pop:START.pop,food:0,prod:15,build:null,b:['stockade','granary','lanternhouse'],hp:20,cap:true,founded:G.turn,
    rooted:true,rootedAt:G.turn-ROOTI(slot),moves:0,path:[],warned:false,target:null,gilt:true};
  ct.hp=cityMaxHp(ct);Q.ni=1;G.cities.push(ct);
  // a second, smaller hearth a few tiles off: the Vault's old gatehouse
  if(START.second){const ring=within(c,r,4).filter(([a,b])=>dist(a,b,c,r)>=3&&TER[T(a,b).t].m<99&&T(a,b).owner===-1&&!cityAt(a,b)&&!shardAt(a,b)&&!unitAt(a,b)&&!G.cities.some(x=>dist(x.c,x.r,a,b)<3)&&!harsh(zoneAt(a,b,G.turn,1)));
    if(ring.length){const[a,b]=ring[Math.floor(Math.random()*ring.length)];const c2={id:G.nid++,owner:slot,name:NAMES[slot][1],c:a,r:b,pop:START.second,food:0,prod:5,build:null,b:['granary'],hp:20,cap:false,founded:G.turn,
      rooted:true,rootedAt:G.turn,moves:0,path:[],warned:false,target:null,gilt:true};c2.hp=cityMaxHp(c2);Q.ni=2;G.cities.push(c2);addUnit(slot,'warden',a,b).fort=true}}
  const spots=[[c,r]].concat(nbrs(c,r).filter(([a,b])=>passable(a,b)&&!unitAt(a,b)&&!cityAt(a,b)));
  START.units.forEach((ty,i)=>{const s=spots[i];if(!s)return;const u=addUnit(slot,ty,s[0],s[1]);if(i===0)u.fort=true});
  // they know where every shard lies; everyone sees the light over the Vault
  for(const s of G.shards)for(const[a,b]of within(s.c,s.r,1))Q.exp[idx(a,b)]=1;
  for(const[a,b]of within(c,r,4))Q.exp[idx(a,b)]=1;
  for(const P of G.players)if(P!==Q)for(const[a,b]of within(c,r,1))P.exp[idx(a,b)]=1;
  if(!G.x)G.x={wx:[]};G.x.gold={at:G.turn,c,r,name:ct.name};
  updTerritory();for(let p=0;p<NPl();p++)updVis(p);
  for(const P of G.players)if(P!==Q&&P.seen&&!P.vis[idx(c,r)])P.seen[ct.id]={c,r,name:ct.name,owner:slot,pop:ct.pop,rooted:true,t:G.turn};
  log('A door of gold has opened under the Meridian. The Gilded Cantors have come up out of their Vault. They say they know why the world stopped.','all','alert');
  terrainDirty=true;climDirty=true;try{kick()}catch(e){}
  return true}

function reveal(p,how){const Q=G.players[p];if(!Q||Q.gold||Q.secret)return;Q.secret={t:G.turn,how};Q.lum=(Q.lum||0)+30;
  const x=window.dmRules?dmRules.X(p):null;if(x)x.lore+=30;
  log(h=>p===h?'You have learned the Secret of the Stillness: +30 lumen, +30 lore, and your units attune shards a turn faster.':`The ${FN[p]} have learned the Secret of the Stillness.`,'all','alert')}
function checkSecret(){const g=goldId();
  for(const ct of G.cities.slice()){if(isGold(ct.owner)){ct.gilt=true;continue}if(!ct.gilt||!G.players[ct.owner])continue;const p=ct.owner;
    if(!knows(p))reveal(p,`took ${ct.name}`);
    // A Cantor hearth is bound to their song: taken by anyone else, it falls silent and crumbles, leaving salvage.
    // (sims: when taken hearths could be kept, the warlike crews fed on them and the Nomads and the Compact fell behind)
    if(START.raze){const home=G.cities.filter(x=>x.owner===p&&x!==ct&&x.rooted).sort((a,b)=>b.pop-a.pop)[0];const loot=10+5*ct.pop;if(home)home.prod+=loot;G.players[p].lum+=loot;
      breakRoutes(ct,'fell silent');G.cities.splice(G.cities.indexOf(ct),1);for(const Q of G.players)if(Q.seen)delete Q.seen[ct.id];updTerritory();
      log(h=>`${ct.name} falls silent: a Cantor hearth crumbles once its song is broken. ${p===h?`You salvage ${loot} lumen${home?` and ${loot} ore for ${home.name}`:''}.`:`The ${FN[p]} took the salvage.`}`,'all',undefined,[idx(ct.c,ct.r)])}}
  if(g<0)return;for(let h=0;h<NPl();h++){if(h===g||!human(h))continue;const d=G.dip&&G.dip[dkey(h,g)];if(d&&d.s==='pact')reveal(h,'pact')}}

// The Vault opens at the very start of turn 21, right after the turn counter moves on (host only).
const _tickEvent=tickEvent;
window.tickEvent=function(){_tickEvent();try{if(!info()&&G.turn>=START.turn)emerge();if(info())checkSecret()}catch(e){console.warn(e)}};

// ---------- what makes them different ----------
const _shardLum=shardLum;
window.shardLum=function(p){let v=_shardLum(p);if(isGold(p))v+=(ab(p,'unison')?4:2)*G.shards.filter(s=>s.holder===p).length;return v};
const _cityYield=cityYield;
window.cityYield=function(ct     ){const y=_cityYield(ct);if(ct.rooted&&isGold(ct.owner)){const f=START.f;y.f+=f;y.net+=f;y.o+=START.o;if(ab(ct.owner,'recall'))y.l+=1}return y};
const _defStrength=defStrength;
let ATK=null;
window.defStrength=function(d,ct     ){let v=_defStrength(d,ct);if(d&&isGold(d.owner)&&ab(d.owner,'gilded'))v*=1.15;if(ATK)v/=1.15;return v};
// Gilded Ranks: a Cantor attacker strikes 15% harder (applied, like dm-rules does, by easing the defender's strength).
const _attack=attack;
window.attack=function(a,c,r){const was=ATK;ATK=a&&isGold(a.owner)&&ab(a.owner,'gilded')&&!(unitAt(c,r)&&unitAt(c,r).owner===a.owner)?a:null;try{return _attack.apply(this,arguments)}finally{ATK=was}};
// They keep to the Meridian: the AI only raises or moves Cantor hearths within a few columns of the middle of the map, and
// at most START.maxH of them (sims: Cantor hearths spreading over the empty west fed the western crews and cost the east
// starts a third of their wins).
const nearMeridian=(c,r)=>Math.abs(c+0.5*(r&1)-W/2)<=START.band;
const _siteScore=siteScore;
window.siteScore=function(p,c,r,turn,self){if(isGold(p)&&!nearMeridian(c,r))return-1;return _siteScore.apply(this,arguments)};
const _aiBuild=aiBuild;
window.aiBuild=function(ct     ){const k=_aiBuild(ct);if(k!=='wayfarer'||!isGold(ct.owner))return k;const p=ct.owner;
  if(G.cities.filter(x=>x.owner===p).length+G.units.filter((u     )=>u.owner===p&&u.type==='wayfarer').length<START.maxH)return k;const opts=buildOptions(ct);
  const gw=opts.filter(x=>BLD[x]&&BLD[x].kind==='ground');return gw.length?gw[Math.floor(Math.random()*gw.length)]:opts.includes('lancer')?'lancer':'warden'};
// They are slow to trust anyone.
const _mood=mood;
window.mood=function(q){let m=_mood(q);if(isGold(q))m-=0.2;return m};

// ---------- music: the Cantors' hymn while their cards are open and on the turn they come up ----------
const _musicKey=musicKey;
window.musicKey=function(){const k=_musicKey();try{const g=info();if(k&&g&&(modalKind==='gold'||(G.turn<=g.at+1&&G.turn>=g.at)))return'gold-'+(G.turn>=STILL_TURN?'stillness':'dawn')}catch(e){}return k};
const hymn=()=>{try{musicTick()}catch(e){}};

// ---------- cards ----------
const seenKey=(k,t)=>`${G.seed}:${k}:${t}:${MP&&MP.on?MP.slot:0}`;
function seen(k,t){try{return(localStorage.getItem('dm-gold-seen')||'').split('|').includes(seenKey(k,t))}catch(e){return false}}
function markSeen(k,t){try{const v=(localStorage.getItem('dm-gold-seen')||'').split('|').filter(Boolean).slice(-20);v.push(seenKey(k,t));localStorage.setItem('dm-gold-seen',v.join('|'))}catch(e){}}
const art=k=>typeof window.dmEventArt==='function'?(window.dmEventArt(k)||''):'';
function leaderLine(){const g=goldId();if(g<0)return'';const L=FACTION[g].leaders[G.players[g].leader||0];const A=AGENDAS[L.ag];
  return`<div style="display:flex;gap:10px;align-items:center;margin:8px 0">${typeof portraitSVG==='function'?`<div style="width:64px;height:64px;flex:none;border-radius:10px;overflow:hidden">${portraitSVG('gold',G.players[g].leader||0)}</div>`:''}
  <div><b>${esc(L.n)}</b>, ${esc(L.t)}<br><span class="sub">${esc(L.an)}: ${esc(L.ad)} · Agenda: ${esc(A.n)}. ${esc(A.d)}</span></div></div>`}
function emergeHTML(){const g=info();
  return`${art('cantors')}<div><span class="kind k-Gift" style="background:${GOLDB.PCOL};color:#3b2a05">Turn ${g.at}</span><h2 style="margin-top:6px">The Gilded Cantors</h2>
  <p>A door of gold has opened in the land under the Meridian. Out of it, in slow procession, come the Gilded Cantors: a people nobody has seen since the world stopped. They carry a great bell, and they have already raised their hearth over the door: ${esc(g.name)}. They say they know why Kessa stands still. They are not saying more.</p>
  ${leaderLine()}
  <ul style="margin:0 0 6px 18px;padding:0"><li>They are a fifth crew, played by the dusk itself. They are at war with every crew until someone makes peace.</li>
  <li>They know where every shard lies, and they want them all. If their choir finishes, every other crew loses.</li>
  <li>Take one of their hearths, or hold a shard pact with them, and you learn the Secret of the Stillness.</li></ul></div>
  <div class="row"><button class="btn primary" data-x="goldgo">See the Vault</button><button class="btn" data-x="closem">Close</button></div>`}
const SECRET=[
  'Long before the ark came down, the Cantors were the elders of Kessa. They kept the Long Count: the slow reckoning of the five shards, which wake and sing together once in a great age. When all five sing, Kessa stops turning.',
  'When the ark landed, the count was nearly done. The elders knew what was coming, and they told the newcomers nothing. They carried their records into the Gilded Vault under the Meridian, sealed the door, and waited out the first long night while the world stopped above them.',
  'The shards\' song is not over. Whoever makes the shards sing together again, and holds the song long enough, can tell Kessa what to become. The Cantors stayed below while the crews spread out, found the shards and fought over them. They came up when they judged they could win. They mean to be the ones who sing.'];
function secretHTML(){const me=G.players[0].secret;
  return`${art('secret')}<div><span class="kind k-Gift" style="background:${GOLDB.PCOL};color:#3b2a05">The Secret of the Stillness</span><h2 style="margin-top:6px">Why the world stopped</h2>
  ${SECRET.map(s=>`<p>${s}</p>`).join('')}
  ${me?`<div class="note">You learned this on turn ${me.t}${me.how==='pact'?' from the Cantors themselves, under your shard pact':me.how?`, when you ${esc(me.how)}`:''}. +30 lumen, +30 lore, and your units now attune shards a turn faster.</div>`:''}</div>
  <div class="row"><button class="btn primary" data-x="closem">Close</button></div>`}
function focusAt(c,r){const p=center(c,r),z=ui.cam.z;ui.cam.x=p.x-vw/2/z;ui.cam.y=p.y-vh/2/z;clampCam();kick()}
let rise=null,pending=false;
function showEmerge(force){const g=info();if(!g||QUIET||G.players[0].ai)return;
  if(force){openModal(emergeHTML(),'gold');hymn();return}
  markSeen('rise',g.at);pending=true;closeModal();if(G.players[0].exp[idx(g.c,g.r)])focusAt(g.c,g.r);rise={t0:performance.now()};try{sfx('chime')}catch(e){}kick();
  setTimeout(()=>{pending=false;openModal(emergeHTML(),'gold');hymn()},2400)}
function showSecret(){if(QUIET||G.players[0].ai)return;openModal(secretHTML(),'gold');hymn()}
setInterval(()=>{try{if(!G||pending||G.over)return;const m=$id('modal');const free=!m||m.hidden||modalKind==='choice'||modalKind==='draft';if(!free)return;
  const g=info();if(g&&!seen('rise',g.at)&&G.turn<=g.at+2&&!G.players[0].gold){showEmerge(false);return}
  const me=G.players[0].secret;if(me&&!seen('secret',me.t)){markSeen('secret',me.t);showSecret()}}catch(e){}},600);
// After a card, bring back any hard choice or insight draft it pushed aside, and the crew's own music.
const resume=()=>setTimeout(()=>{try{hymn();if(!G||G.over||modalKind!=null)return;if(G.players[0].choice&&openChoice())return;if(G.players[0].draft)openDraft()}catch(e){}},400);
document.addEventListener('click',(e    )=>{if(modalKind==='gold'&&e.target.closest('[data-x="closem"]'))resume();
  const b=e.target.closest('[data-x="goldgo"],[data-x="goldread"],[data-x="goldsecret"]');if(!b)return;const g=info();if(!g)return;
  if(b.dataset.x==='goldgo'){closeModal();focusAt(g.c,g.r);resume()}else if(b.dataset.x==='goldread')showEmerge(true);else showSecret()},true);

// ---------- the light over the Vault ----------
const _draw=draw;
window.draw=function(){_draw();try{const g=info();if(!g)return;drawVault(g)}catch(e){}};
function drawVault(g){const P=G.players[0];if(!P.exp[idx(g.c,g.r)])return;const z=ui.cam.z,now=performance.now(),p=center(g.c,g.r);
  ctx.setTransform(dpr*z,0,0,dpr*z,-ui.cam.x*z*dpr,-ui.cam.y*z*dpr);
  const ct=cityAt(g.c,g.r),held=ct&&isGold(ct.owner);
  if(held){const pulse=.55+.25*Math.sin(now/700);const gg=ctx.createRadialGradient(p.x,p.y,0,p.x,p.y,HS*1.4);
    gg.addColorStop(0,`rgba(255,226,140,${pulse*.55})`);gg.addColorStop(1,'rgba(255,210,110,0)');ctx.fillStyle=gg;ctx.beginPath();ctx.arc(p.x,p.y,HS*1.4,0,7);ctx.fill();if(G.turn<=g.at+2)kick()}
  if(rise){const t=(now-rise.t0)/1000;
    if(t<2.4){const a=t<.6?t/.6:Math.max(0,1-(t-.6)/1.8);const w=HS*(.5+t*.3);const top=p.y-HS*16;
      const col=ctx.createLinearGradient(p.x,top,p.x,p.y);col.addColorStop(0,'rgba(255,236,170,0)');col.addColorStop(1,`rgba(255,226,140,${.85*a})`);
      ctx.fillStyle=col;ctx.beginPath();ctx.moveTo(p.x-w*.35,top);ctx.lineTo(p.x+w*.35,top);ctx.lineTo(p.x+w,p.y);ctx.lineTo(p.x-w,p.y);ctx.closePath();ctx.fill();
      ctx.strokeStyle=`rgba(255,230,160,${a*.8})`;ctx.lineWidth=4;ctx.beginPath();ctx.arc(p.x,p.y,HS*(.4+t*1.6),0,7);ctx.stroke();kick()}
    else rise=null}}

// ---------- overview: a note once they have come up ----------
const _overview=overview;
window.overview=function(){let h=_overview();try{const g=info();if(!g)return h;const gi=goldId();const me=G.players[0];if(me.gold)return h;
  h+=`<div class="note"><b>The Gilded Cantors</b> came up out of their Vault on turn ${g.at}.${gi>=0&&alive(gi)?' They want every shard; if their choir finishes, every other crew loses.':' They have been scattered.'}
  ${me.secret?' You know the Secret of the Stillness: your units attune shards a turn faster.':' Take one of their hearths, or hold a shard pact with them, to learn the Secret of the Stillness.'}
  <div style="margin-top:6px;display:flex;gap:6px;flex-wrap:wrap"><button class="btn" style="padding:3px 10px" data-x="goldread">About the Cantors</button>${me.secret?'<button class="btn" style="padding:3px 10px" data-x="goldsecret">Read the Secret</button>':''}</div></div>`}catch(e){}return h};

window.dmGold={emerge,reveal,pickSite,START,goldId,isGold};
})();
