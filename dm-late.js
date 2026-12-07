// Built from src/dm-late.ts by tools/ts/build.py. Edit the .ts, not this file.
// Dusk Meridian: the late game. The Second Hymn, leader rank IV and Elders, and the Last Thaw start.
// Loaded by <script src="dm-late.js"> after dm-maps.js, in both dusk-meridian.html and the online build.
// Like dm-rules.js and dm-gold.js it wraps the main script's global functions.
//
// 1. The Second Hymn (the "Second Stillness"). Some time after turn 95 the Gilded Cantors begin a hymn at their Bell hearth
//    (their first hearth). HARD RULE from Alin: it is a surprise. Nothing hints at it before it starts: no log, tooltip,
//    setup text or card, and nothing about it is stored in the game before it begins (the start is rolled with Math.random on
//    the turn it happens, host only). Once it starts everyone is told. If it reaches its last verse the world stops for good:
//    the Cantors win and every other crew loses. It ends when the Bell hearth falls (or the Cantors are gone). Whoever takes
//    the Bell sings the Last Verse: lumen, renown and score. Verses: +1 a turn, +1 while the Cantors hold 2 or more shards,
//    -1 while the other crews hold 3 or more singing shards between them.
//    State: G.x.hymn {at,bell,c,r,name,v,need,end,by,how}. ct.bell on the Bell hearth. Q.verse = turn the Last Verse was sung.
// 2. Leader rank IV at 300 renown (the rank itself is in dm-rules.js; the rank IV perks are added here), and Elders: a
//    leader of rank III or more can pass the torch to another leader of the crew. The old leader stays on as Elder: their
//    ability keeps working (main script ab()), and the new leader starts at rank II. Once per game. Q.elder {li,ab,n,an,t}.
// 3. The Last Thaw (G.opt.start==='thaw'): the world starts at turn 100 with every crew already grown (3 hearths, groundworks,
//    lore, rank III leaders, the Cantors already up), and ends after turn 140. G.x.thaw {from,end}.
(function(){
'use strict';
if(typeof tickEvent!=='function'||!window.dmGold||!window.dmRules)return;
const $id=id=>document.getElementById(id);
const R=window.dmRules,GD=window.dmGold;
const goldId=()=>GD.goldId();
const isGold=p=>GD.isGold(p);

// ================= Tuning (tools/balance-sim, see the README there) =================
const HY={from:96,to:110,chance:1/6,need:32,guard:0,thawFrom:6,thawTo:14,verseLum:40,verseXP:30,verseScore:20,host:1000,reach:30,mood:.3,siege:.45,siegeR:3,singers:.6,walls:.5,crack:.75,aiTruce:1,bowl:6,siegeStop:2};
const THAW={from:100,len:40,pops:[7,5,4],gw:[5,3,2],lum:60,lore:25,xp:200,gold:{pops:[8,5,3],gw:[4,3,2],units:['lancer','bulwark','warden'],xp:200}};
const RANK4=300;

// ================= 1. The Second Hymn =================
const hy=()=>G&&G.x&&G.x.hymn;
const singingNow=()=>{const h=hy();return!!(h&&h.end==null)};
const bellCity=()=>{const h=hy();return h?G.cities.find(c=>c.id===h.bell):null};
function verseRate(){const g=goldId();const gs=g>=0?G.shards.filter(s=>s.holder===g).length:0;
  const against=G.shards.filter(s=>s.holder>=0&&s.holder!==g&&s.holder!==WILD&&singing(s)).length;
  let v=1;const why=['+1 each turn'];if(gs>=2){v++;why.push(`+1: the Cantors hold ${gs} shards`)}if(against>=3){v--;why.push(`-1: ${against} shards sing against them`)}
  const ct=bellCity();if(ct&&HY.siegeStop&&G.units.some((u     )=>u.owner!==ct.owner&&u.owner!==WILD&&!UT[u.type].civ&&dist(u.c,u.r,ct.c,ct.r)<=HY.siegeStop)){v=0;why.length=0;why.push(`troops within ${HY.siegeStop} tiles of the Bell drown out the singers`)}
  return{v:Math.max(0,v),why}}
function begin(){const g=goldId();if(g<0||!alive(g))return false;
  const mine=G.cities.filter(c=>c.owner===g&&c.rooted);if(!mine.length)return false;
  const ct=mine.find(c=>c.cap)||mine.slice().sort((a,b)=>b.pop-a.pop)[0];
  ct.bell=true;ct.hp=cityMaxHp(ct);
  const spots=nbrs(ct.c,ct.r).filter(([a,b])=>passable(a,b)&&!unitAt(a,b)&&!cityAt(a,b)&&!shardAt(a,b));
  for(let i=0;i<HY.guard&&i<spots.length;i++){const u=addUnit(g,'warden',spots[i][0],spots[i][1]);u.fort=true}
  clearBell(ct);
  G.x.hymn={at:G.turn,bell:ct.id,c:ct.c,r:ct.r,name:ct.name,v:0,need:HY.need+(G.opt&&G.opt.land==='bowl'?HY.bowl:0),end:null,by:null,how:null};
  for(const P of G.players)if(!P.gold)for(const[a,b]of within(ct.c,ct.r,1))P.exp[idx(a,b)]=1;
  for(const P of G.players)if(P.seen&&!P.gold&&!P.vis[idx(ct.c,ct.r)])P.seen[ct.id]={c:ct.c,r:ct.r,name:ct.name,owner:g,pop:ct.pop,rooted:true,t:G.turn};
  log(`The Gilded Cantors have begun the Second Hymn at ${ct.name}. If it reaches its last verse, Kessa will stop for good and every crew will lose. Take ${ct.name} to silence it.`,'all','alert');
  climDirty=true;try{kick()}catch(e){}return true}
function silence(by,how){const h=hy();if(!h||h.end!=null)return;h.end=G.turn;h.by=by;h.how=how;const g=goldId();
  if(by!=null&&by>=0&&G.players[by]&&!G.players[by].gold&&by!==WILD){const Q=G.players[by];Q.verse=G.turn;Q.lum=(Q.lum||0)+HY.verseLum;R.addXP(by,HY.verseXP);
    log(hh=>by===hh?`You took ${h.name} and sang the Last Verse yourselves: the Second Hymn is broken. +${HY.verseLum} lumen, +${HY.verseXP} renown and +${HY.verseScore} score.`:`The ${FN[by]} took ${h.name} and broke the Second Hymn.`,'all','alert')}
  else log(`The Second Hymn falls silent: ${how==='gone'?'the Gilded Cantors are gone':'the Bell has stopped'}.`,'all','alert');
  if(g>=0)for(const ct of G.cities)if(ct.owner===g&&ct.id!==h.bell)ct.pop=Math.max(1,ct.pop-2);
  climDirty=true}
// The singers fill the Bell hearth: no troops can stand in it while the Hymn is sung. Any that are there step outside.
function clearBell(ct      ){ct=ct||bellCity();if(!ct)return;const u=unitAt(ct.c,ct.r);if(!u||u.owner!==ct.owner)return;
  const out=nbrs(ct.c,ct.r).filter(([a,b])=>passable(a,b)&&!unitAt(a,b)&&!cityAt(a,b)).concat(within(ct.c,ct.r,2).filter(([a,b])=>passable(a,b)&&!unitAt(a,b)&&!cityAt(a,b)));
  if(out.length){u.c=out[0][0];u.r=out[0][1];u.fort=true;u.path=[]}else G.units.splice(G.units.indexOf(u),1)}
// The Bell cracks as the Hymn goes on: its integrity can be at most maxHp*(1-crack*verses/need), so the last verses are the time to strike.
const bellCap=(ct     ,h)=>Math.max(4,Math.round(cityMaxHp(ct)*(1-HY.crack*h.v/h.need)));
// Before the Hymn: roll for its start (only from HY.from on; nothing is stored until it begins).
function maybeBegin(){if(G.over)return;const th=G.x&&G.x.thaw;const lo=th?th.from+HY.thawFrom:HY.from,hi=th?th.from+HY.thawTo:HY.to;
  if(G.turn<lo)return;if(G.turn<hi&&Math.random()>=HY.chance)return;begin()}
function tickHymn(){const h=hy();if(!h||h.end!=null)return;const g=goldId();const ct=bellCity();
  if(ct&&ct.owner!==g){silence(ct.owner,'took');return}
  if(g<0||!alive(g)){silence(null,'gone');return}
  if(!ct){silence(null,'stopped');return}
  const r=verseRate();h.v=Math.min(h.need,h.v+r.v);clearBell(ct);ct.hp=Math.min(ct.hp,bellCap(ct,h));
  const left=h.need-h.v;
  if(left<=0){G.over={how:'stillness',who:g};log('The Second Hymn has reached its last verse. Kessa is still, for good.','all','alert');return}
  if(left===5||left===2)log(`The Second Hymn at ${h.name}: ${left} verses left.`,'all','alert')}
// The Bell is checked before the main tick, so a taken Bell counts before dm-gold.js makes it crumble.
const _tickEvent=tickEvent;
window.tickEvent=function(){try{if(singingNow())tickHymn()}catch(e){console.warn(e)}_tickEvent();try{if(G.x&&!hy())maybeBegin();rankUp()}catch(e){console.warn(e)}};
const _aiTurn=aiTurn;
window.aiTurn=function(p){const r=_aiTurn.apply(this,arguments);try{if(singingNow()&&isGold(p))clearBell()}catch(e){}return r};
// The Bell hearth stays where it is while it sings.
const _aiHearth=aiHearth;
window.aiHearth=function(ct     ){if(ct.bell&&singingNow()&&ct.rooted)return;return _aiHearth(ct)};
const _uproot=uproot;
window.uproot=function(ct     ){if(ct&&ct.bell&&singingNow()){if(ct.owner===0&&!QUIET)toast('The Bell cannot move while the Hymn is sung.');return}return _uproot.apply(this,arguments)};
// The other crews' AI sends part of its army against the Bell while the Hymn is sung.
const _aiMil=aiMil;
window.aiMil=function(u     ,jobs){const h=hy();
  if(h&&h.end==null&&!isGold(u.owner)&&u.owner!==WILD&&G.players[u.owner]&&G.players[u.owner].ai&&!UT[u.type].civ&&UT[u.type].atk>0&&u.type!=='outrider'&&u.job==null&&u.hp>4&&u.id%HY.host!==0){
    const ct=bellCity();const here=cityAt(u.c,u.r);
    if(ct&&!(here&&here.owner===u.owner)&&dist(u.c,u.r,ct.c,ct.r)<=HY.reach){
      if(hymnStrike(u,ct))return;if(aiTryAttack(u,1.05))return;if(dist(u.c,u.r,ct.c,ct.r)===1){u.fort=true;return}
      // march on the Bell, or on the nearest of its guards if the way to it is shut
      const tg=([ct]                 ).concat(G.units.filter(o=>o.owner===ct.owner&&dist(o.c,o.r,ct.c,ct.r)<=HY.siegeR)).sort((a,b)=>dist(u.c,u.r,a.c,a.r)-dist(u.c,u.r,b.c,b.r));
      for(const t of tg.slice(0,3))if(goTo(u,t.c,t.r,true)){if(!hymnStrike(u,ct))aiTryAttack(u,1.05);return}
      // ...or on any open ground close to it
      const near=within(ct.c,ct.r,HY.siegeR).filter(([a,b])=>passable(a,b)&&!unitAt(a,b)&&!cityAt(a,b)).sort((p,q)=>dist(u.c,u.r,p[0],p[1])-dist(u.c,u.r,q[0],q[1]));
      for(const[a,b]of near.slice(0,5))if(goTo(u,a,b,false)){if(!hymnStrike(u,ct))aiTryAttack(u,1.05);return}}}
  return _aiMil(u,jobs)};
// While they sing, the Cantors around the Bell hold less firm, and the Bell's walls shake with the hymn.
const nearBell=(c,r)=>{const h=hy();return!!(h&&h.end==null&&dist(c,r,h.c,h.r)<=2)};
const _defStrength=defStrength;
window.defStrength=function(d,ct     ){let v=_defStrength.apply(this,arguments);try{if(d&&isGold(d.owner)&&nearBell(d.c,d.r))v*=HY.singers}catch(e){}return v};
const _cityStrength=cityStrength;
window.cityStrength=function(ct     ){let v=_cityStrength.apply(this,arguments);try{if(ct&&ct.bell&&singingNow())v*=HY.walls}catch(e){}return v};
// ...and they do not rest: Cantor units around the Bell don't heal while the Hymn is sung.
const _endTurn=endTurn;
window.endTurn=function(){let keep=null;try{if(singingNow()){keep=new Map();for(const u of G.units)if(isGold(u.owner)&&nearBell(u.c,u.r))keep.set(u,u.hp)}}catch(e){}
  const r=_endTurn.apply(this,arguments);if(keep)for(const[u,hp]of keep)if(u.hp>hp)u.hp=hp;return r};
// Near the Bell the AI presses the siege against the Cantors even at poor odds (the Hymn will not wait), the Bell first.
function hymnStrike(u     ,ct     ){if(u.moves<=0||dist(u.c,u.r,ct.c,ct.r)>HY.siegeR)return false;let best=null,bo=0;
  for(const[c,r]of nbrs(u.c,u.r)){const d=unitAt(c,r),x=cityAt(c,r);if(!(x===ct||(d&&d.owner===ct.owner)))continue;if(!hostile(u.owner,ct.owner))continue;
    let o=odds(u,c,r);if(x===ct&&!d)o*=2;if(o>bo){bo=o;best=[c,r]}}
  if(best&&bo>=HY.siege){attack(u,best[0],best[1]);return true}return false}
// The AI crews call a hymn truce among themselves while the Hymn is sung (crews with a human at the helm keep their own treaties).
const _rel=rel;
window.rel=function(a,b){const r=_rel(a,b);try{if(r==='war'&&HY.aiTruce&&singingNow()&&a!==WILD&&b!==WILD&&G.players[a]&&G.players[b]&&G.players[a].ai&&G.players[b].ai&&!G.players[a].gold&&!G.players[b].gold)return'truce'}catch(e){}return r};
// Rival leaders are readier to make a truce with you while the Hymn is sung.
const _mood=mood;
window.mood=function(q){let m=_mood(q);if(singingNow()&&!isGold(q))m+=HY.mood;return m};
const _score=score;
window.score=function(p){const P=G.players[p];return _score(p)+(P&&P.verse?HY.verseScore:0)};

// ================= 2. Leader rank IV and Elders =================
const P4={
  memory:{lore:.25,hl:1,t:'Lore comes a further 25% faster, and +1 more lumen in every rooted hearth.'},
  steady:{gwO:1,gwF:1,t:'Hearths with 3 or more groundworks get a further +1 ore and +1 food.'},
  lanternroad:{roadO:1,roadL:1,t:'+1 ore and +1 lumen for every open trade road.'},
  drill:{atk:.1,def:.1,t:'Your units strike a further 10% harder and hold 10% firmer.'},
  tithe:{shard:2,t:'+2 more lumen for every shard you hold (+4 in all).'},
  forward:{hf:1,atk:.1,t:'+1 more food in every rooted hearth, and your units strike 10% harder.'},
  wind:{hl:1,def:.15,t:'+1 lumen in every rooted hearth, and your units hold 15% firmer.'},
  kin:{roadO:1,roadL:1,t:'A further +1 ore and +1 lumen for every open trade road.'},
  frostlore:{harshF:1,hl:1,t:'Hearths on frozen or scorched land keep a further +1 food, and every rooted hearth gets +1 lumen.'},
  seam:{ho:1,def:.1,t:'+1 more ore in every rooted hearth, and your units hold 10% firmer.'},
  glowmoss:{lore:.25,harshF:1,t:'Lore comes a further 25% faster, and hearths on frozen or scorched land keep +1 food.'},
  gates:{def:.1,atk:.1,t:'Your units hold a further 10% firmer and strike 10% harder.'},
  unison:{shard:1,t:'+1 more lumen for every shard you hold.'},
  gilded:{atk:.1,t:'Your units strike a further 10% harder.'},
  recall:{hl:1,t:'+1 more lumen in every rooted hearth.'}};
for(const k in P4)if(R.PERKS[k]&&R.PERKS[k].length===2)R.PERKS[k].push(P4[k]);
function canRetire(p){const P=G.players[p];const x=P&&P.x;return!!(P&&x&&!P.gold&&!P.elder&&x.rank>=3&&FACTION[p])}
function retire(p,li){const P=G.players[p];if(!canRetire(p)||li===P.leader||!(li>=0&&li<3))return false;const L=leaderOf(p);const x=R.X(p);
  P.elder={li:P.leader,ab:L.ab,n:L.n,an:L.an,t:G.turn};P.leader=li;x.xp=60;x.rank=2;const N=leaderOf(p);
  log(h=>p===h?`${L.n} passes the torch to ${N.n} and stays on as Elder: ${L.an} keeps working. ${N.n} starts at rank II.`:`${L.n} of the ${FN[p]} has stepped down. ${N.n} leads them now.`,'all','alert');return true}
// AI: a crew passes the torch once its leader reaches rank III some of the time (decided once, tuned with the sims).
const AI={retire:1/3};
const _endPhase=endPhase;
window.endPhase=function(p){const r=_endPhase.apply(this,arguments);try{const P=G.players[p];if(P&&P.ai&&canRetire(p)&&P.x.rdec==null){P.x.rdec=Math.random()<AI.retire?1:0;if(P.x.rdec){const opts=[0,1,2].filter(i=>i!==P.leader);retire(p,opts[Math.floor(Math.random()*opts.length)])}}}catch(e){console.warn(e)}return r};
const _runCmd=runCmd;
window.runCmd=function(m){if(m&&m.a==='x'&&m.k==='retire'){if(retire(0,+m.li)){if(!QUIET)sfx('shard');if(modalKind==='torch')closeModal();refresh();save()}return}return _runCmd(m)};
// Rank IV also counts when renown was given without a deed (the Last Thaw, old saves).
function rankUp(){for(const P of G.players){const x=P&&P.x;if(x&&x.rank===3&&x.xp>=RANK4)R.addXP(P.id,0)}}

// ================= 3. The Last Thaw =================
const _applyOpt=applyOpt;
window.applyOpt=function(o){_applyOpt(o);try{TURN_LIMIT=o&&o.start==='thaw'?THAW.from+THAW.len:150}catch(e){}};
function freeNear(c,r){return within(c,r,2).filter(([a,b])=>!(a===c&&b===r)&&passable(a,b)&&!unitAt(a,b)&&!shardAt(a,b)&&!cityAt(a,b))}
function setupThaw(){
  const T0=THAW.from;G.turn=T0;if(!G.x)G.x={wx:[]};G.x.thaw={from:T0,end:T0+THAW.len};
  const np=NPl(),caps=[];
  for(let p=0;p<np;p++){const w=G.units.find((u     )=>u.owner===p&&u.type==='wayfarer');G.units=G.units.filter((u     )=>u.owner!==p||u===w);if(w)caps[p]=foundCity(w)}
  const LIST=['workshop','granary','pier','lanternhouse','forge','kiln','herbs','market','terraces','pump','stockade','drillyard','loom','observatory'];
  for(let p=0;p<np;p++){const x=R.X(p);for(const k of['stone','measures','furrow','charts'])if(!x.tech.includes(k))x.tech.push(k);x.lore=THAW.lore;x.xp=THAW.xp;x.rank=3;x.rdec=null}
  for(let k=1;k<3;k++)for(let p=0;p<np;p++){const cap=caps[p];if(!cap)continue;
    const b=bestSite(p,cap.c,cap.r,6,G.turn+6,null,null);if(!b)continue;const w=addUnit(p,'wayfarer',b.at[0],b.at[1]);foundCity(w)}
  for(let p=0;p<np;p++){const P=G.players[p];const mine=G.cities.filter(c=>c.owner===p).sort((a,b)=>(b.cap?1:0)-(a.cap?1:0));
    mine.forEach((ct     ,i)=>{ct.pop=THAW.pops[i]||3;ct.rootedAt=T0-30;ct.founded=T0-40;ct.prod=10;
      for(let n=0;n<(THAW.gw[i]||1);n++){const opts=buildOptions(ct);const b=LIST.find(k=>opts.includes(k)&&!ct.b.includes(k));if(!b)break;ct.b.push(b)}
      ct.hp=cityMaxHp(ct);const g=addUnit(p,'warden',ct.c,ct.r);g.fort=true});
    const cap=mine[0];if(cap){const opts=buildOptions(cap);const ty=opts.includes('lancer')?'lancer':'warden';const sp=freeNear(cap.c,cap.r);
      [ty,ty,'outrider'].forEach((t,i)=>{if(sp[i])addUnit(p,t,sp[i][0],sp[i][1])})}
    P.lum=THAW.lum;const ai=P.ai||window.dmSimAll;const n=ai?3:2;for(let i=0;i<n;i++){const d=drawCards(p);if(!d.length)break;P.draft=d;pickCard(p,aiPick(d))}P.draft=ai?null:drawCards(p);
    for(const ct of mine)for(const[a,b]of within(ct.c,ct.r,5))P.exp[idx(a,b)]=1;
    for(const s of G.shards)for(const[a,b]of within(s.c,s.r,1))P.exp[idx(a,b)]=1;
    for(const o of caps)if(o&&o.owner!==p)for(const[a,b]of within(o.c,o.r,1))P.exp[idx(a,b)]=1;
    P.knowsCap=true;P.log=[]}
  updTerritory();
  try{GD.emerge()}catch(e){console.warn(e)}
  // In a late world the Cantors have been up for a long while too: a grown crew of three hearths.
  try{const g=goldId();if(g>=0){const TG=THAW.gold;const vault=G.cities.find(c=>c.owner===g&&c.cap);
    if(vault){const b=bestSite(g,vault.c,vault.r,5,G.turn+6,null,null);if(b)foundCity(addUnit(g,'wayfarer',b.at[0],b.at[1]))}
    G.cities.filter(c=>c.owner===g).sort((a,b)=>(b.cap?1:0)-(a.cap?1:0)).forEach((ct     ,i)=>{ct.pop=TG.pops[i]||3;ct.gilt=true;ct.rootedAt=T0-30;
      for(let n=0;n<(TG.gw[i]||1);n++){const opts=buildOptions(ct);const k=LIST.find(k=>opts.includes(k)&&!ct.b.includes(k));if(!k)break;ct.b.push(k)}ct.hp=cityMaxHp(ct)});
    if(vault){const sp=freeNear(vault.c,vault.r);TG.units.forEach((t,i)=>{if(sp[i])addUnit(g,t,sp[i][0],sp[i][1])})}
    const x=R.X(g);if(x){x.xp=TG.xp;x.rank=3;x.rdec=0}updTerritory()}}catch(e){console.warn(e)}
  for(let p=0;p<NPl();p++){updVis(p);const P=G.players[p];for(const o of G.cities)if(o.owner!==p&&o.cap&&P.seen&&!P.vis[idx(o.c,o.r)])P.seen[o.id]={c:o.c,r:o.r,name:o.name,owner:o.owner,pop:o.pop,rooted:true,t:G.turn}}
  for(const P of G.players)if(!P.ai)pushLog(P,`The Last Thaw: turn ${T0} of the Stillness. Your crew has grown into three hearths. This tale ends after turn ${G.x.thaw.end}: sing the choir, outlast every crew, or have the best score by then.`,'alert');
  // the chronicle starts at the Last Thaw, not at turn 1
  try{if(window.dmChron){delete G.chron;dmChron.rec()}}catch(e){}
  terrainDirty=true;climDirty=true}
const _newGame=newGame;
window.newGame=function(){const r=_newGame.apply(this,arguments);try{if(G&&G.opt&&G.opt.start==='thaw'&&G.turn===1)setupThaw()}catch(e){console.warn(e)}return r};

// ================= end of the game =================
const _showEnd=showEnd;
window.showEnd=function(){_showEnd.apply(this,arguments);try{const o=G.over;if(!o||QUIET||G.players[0].ai)return;const p=$id('sheet')&&$id('sheet').querySelector('p');if(!p)return;
  if(o.how==='stillness')p.innerHTML=`The Gilded Cantors sang the Second Hymn to its last verse. The shards fell silent one by one, the dusk band froze where it stood, and Kessa is still now for good. Down in their Vault the Cantors will wait out the endless night, as they waited out the first one. No crew outlasts the Stillness.`;
  else if(o.how==='score'&&G.x&&G.x.thaw)p.innerHTML=typeof scoreStory==='function'?'The Last Thaw is over. '+scoreStory(o,G.x.thaw.end):`The Last Thaw is over: turn ${G.x.thaw.end} has passed. Final scores: ${G.players.map((Q       )=>`${Q.id?FN[Q.id]:'you'} ${score(Q.id)}`).join(', ')}.`}catch(e){}};

// ================= screens =================
const art=k=>typeof window.dmEventArt==='function'?(window.dmEventArt(k)||''):'';
const seenKey=(k,t)=>`${G.seed}:${k}:${t}:${MP&&MP.on?MP.slot:0}`;
function seen(k,t){try{return(localStorage.getItem('dm-late-seen')||'').split('|').includes(seenKey(k,t))}catch(e){return false}}
function markSeen(k,t){try{const v=(localStorage.getItem('dm-late-seen')||'').split('|').filter(Boolean).slice(-30);v.push(seenKey(k,t));localStorage.setItem('dm-late-seen',v.join('|'))}catch(e){}}
function focusAt(c,r){const p=center(c,r),z=ui.cam.z;ui.cam.x=p.x-vw/2/z;ui.cam.y=p.y-vh/2/z;clampCam();kick()}
function hymnHTML(){const h=hy();const r=verseRate();
  return`${art('hymn')}<div><span class="kind k-Gift" style="background:#d9a62e;color:#3b2a05">Turn ${h.at}</span><h2 style="margin-top:6px">The Second Hymn</h2>
  <p>At ${esc(h.name)} the great bell of the Gilded Cantors has begun to ring, and the Cantors have taken up a hymn older than the ark: the Second Hymn, which can make the Stillness last forever. If the Cantors cannot sing the shards for themselves, nobody will. The dusk band shivers. The shards hum in answer.</p>
  <p>If the hymn reaches its last verse, Kessa will stop for good, and every crew will lose.</p>
  <ul style="margin:0 0 6px 18px;padding:0"><li>It has ${h.need} verses. ${h.v} sung so far, ${r.v} a turn now (${r.why.join(', ')}).</li>
  <li>Take ${esc(h.name)} to silence it. Whoever takes it sings the Last Verse: +${HY.verseLum} lumen, +${HY.verseXP} renown and +${HY.verseScore} score.</li>
  <li>While any crew's troops stand within ${HY.siegeStop} tiles of the Bell, the singers falter and it gains no verse at all.</li>
  <li>The singers fill the Bell hearth: no troops can guard inside it, and its walls crack as the hymn goes on.</li>
  <li>Shards slow it: while the crews hold 3 or more singing shards between them, it gains one verse less each turn.</li>
  <li>The other leaders are readier for a truce while the hymn is sung.</li></ul></div>
  <div class="row"><button class="btn primary" data-x="hymngo">Show the Bell</button><button class="btn" data-x="closem">Close</button></div>`}
function quietHTML(){const h=hy();const by=h.by;const me=by===0;
  return`${art('silence')}<div><span class="kind k-Gift" style="background:#d9a62e;color:#3b2a05">Turn ${h.end}</span><h2 style="margin-top:6px">The Hymn is broken</h2>
  <p>${by!=null&&by>=0?(me?`Your crew broke into ${esc(h.name)} and sang the Last Verse over the Bell yourselves. The hymn falters, and the dusk band breathes again.`:`The ${esc(FN[by])} broke into ${esc(h.name)} and silenced the Bell. The hymn falters, and the dusk band breathes again.`):'The Second Hymn has fallen silent. The dusk band breathes again.'}</p>
  ${me?`<div class="note">+${HY.verseLum} lumen, +${HY.verseXP} renown and +${HY.verseScore} score.</div>`:''}</div>
  <div class="row"><button class="btn primary" data-x="closem">Close</button></div>`}
const tune=()=>{try{musicTick()}catch(e){}};
const resume=()=>setTimeout(()=>{try{tune();if(!G||G.over||modalKind!=null)return;if(G.players[0].choice&&openChoice())return;if(G.players[0].draft)openDraft()}catch(e){}},400);
let pending=false;
setInterval(()=>{try{if(!G||pending||G.over||QUIET||G.players[0].ai)return;const m=$id('modal');const free=!m||m.hidden||modalKind==='choice'||modalKind==='draft';if(!free)return;
  const h=hy();if(!h||G.players[0].gold)return;
  if(!seen('hymn',h.at)&&G.turn<=h.at+2){markSeen('hymn',h.at);pending=true;closeModal();if(G.players[0].exp[idx(h.c,h.r)])focusAt(h.c,h.r);try{sfx('alert')}catch(e){}
    setTimeout(()=>{pending=false;openModal(hymnHTML(),'hymn');tune()},1400);return}
  if(h.end!=null&&!seen('quiet',h.end)&&G.turn<=h.end+2){markSeen('quiet',h.end);openModal(quietHTML(),'hymn');tune()}}catch(e){}},700);
function torchHTML(){const P=G.players[0],F=FACTION[0];const L=leaderOf(0);
  return`<div><span class="kind k-Gift">Pass the torch</span><h2 style="margin-top:6px">Choose who leads next</h2>
  <p>${esc(L.n)} can step down and stay on as your Elder: <b>${esc(L.an)}</b> keeps working for the rest of the game. The new leader starts at rank II and climbs from there, and ${esc(L.n)}'s rank perks go with them. You can do this once.</p></div>
  <div class="cards">${F.leaders.map((N,i)=>i===P.leader?'':`<button class="cardpick" data-x="torch" data-li="${i}"><div style="display:flex;gap:10px;align-items:center">${typeof portraitSVG==='function'?`<div style="width:56px;height:56px;flex:none;border-radius:10px;overflow:hidden">${portraitSVG(F.k,i)}</div>`:''}<div><b>${esc(N.n)}</b><br><span class="sub">${esc(N.t)}</span></div></div>
  <span class="sub"><b>${esc(N.an)}:</b> ${esc(N.ad)}</span><span class="sub">Rank II: ${esc((R.PERKS[N.ab]||[])[0]?R.PERKS[N.ab][0].t:'')}</span></button>`).join('')}</div>
  <div class="row"><button class="btn" data-x="closem">Not yet</button></div>`}
document.addEventListener('click',(e    )=>{if(modalKind==='hymn'&&e.target.closest('[data-x="closem"]'))resume();
  const b=e.target.closest('[data-x="hymngo"],[data-x="hymnread"],[data-x="torchopen"],[data-x="torch"]');if(!b||!G)return;const h=hy();
  if(b.dataset.x==='hymngo'&&h){closeModal();focusAt(h.c,h.r);resume()}
  else if(b.dataset.x==='hymnread'&&h){openModal(hymnHTML(),'hymn');tune()}
  else if(b.dataset.x==='torchopen'&&canRetire(0))openModal(torchHTML(),'torch');
  else if(b.dataset.x==='torch')act({a:'x',k:'retire',li:+b.dataset.li})},true);
// Music: the Cantors' hymn while the Second Hymn is sung.
const _musicKey=musicKey;
window.musicKey=function(){const k=_musicKey();try{if(k&&singingNow()&&!G.over)return'hymn'}catch(e){}return k};

const _overview=overview;
window.overview=function(){let h=_overview();try{const me=G.players[0];const H=hy();
  if(H&&!me.gold){const r=verseRate();
    h+=H.end==null?`<div class="note" style="border-color:#d9a62e"><b>The Second Hymn</b> is sung at ${esc(H.name)}: ${H.v} of ${H.need} verses, ${r.v} a turn (${r.why.join(', ')}). If it finishes, every crew loses. Take ${esc(H.name)} to silence it.
      <div style="margin-top:6px;display:flex;gap:6px;flex-wrap:wrap"><button class="btn" style="padding:3px 10px" data-x="hymngo">Show the Bell</button><button class="btn" style="padding:3px 10px" data-x="hymnread">About the Hymn</button></div></div>`
    :`<div class="note"><b>The Second Hymn</b> was broken on turn ${H.end}${H.by!=null&&H.by>=0?` by ${H.by===0?'you':`the ${esc(FN[H.by])}`}`:''}.</div>`}
  if(G.x&&G.x.thaw)h+=`<div class="note"><b>The Last Thaw</b> ends after turn ${G.x.thaw.end} (${Math.max(0,G.x.thaw.end-G.turn+1)} turns left).</div>`;
  if(me.elder)h+=`<div class="note"><b>Elder ${esc(me.elder.n)}</b> stepped down on turn ${me.elder.t} and still advises: ${esc(me.elder.an)} keeps working.</div>`;
  else if(canRetire(0))h+=`<div class="note">${esc(leaderOf(0).n)} could pass the torch: step down as Elder, keep ${esc(leaderOf(0).an)} working, and let another leader of your crew rise. <div style="margin-top:6px"><button class="btn" style="padding:3px 10px" data-x="torchopen">Pass the torch</button></div></div>`}catch(e){}return h};

// ================= the Bell on the map =================
const _draw=draw;
window.draw=function(){_draw();try{const h=hy();if(h&&h.end==null)drawBell(h)}catch(e){}};
function drawBell(h){const P=G.players[0];if(!P.exp[idx(h.c,h.r)])return;const z=ui.cam.z,now=performance.now(),p=center(h.c,h.r);
  ctx.setTransform(dpr*z,0,0,dpr*z,-ui.cam.x*z*dpr,-ui.cam.y*z*dpr);
  for(let i=0;i<3;i++){const t=((now/2400)+i/3)%1;ctx.strokeStyle=`rgba(217,166,46,${(1-t)*.7})`;ctx.lineWidth=3;ctx.beginPath();ctx.arc(p.x,p.y,HS*(.6+t*2.4),0,7);ctx.stroke()}
  const s=`Second Hymn ${h.v}/${h.need}`;ctx.font='800 12px "Nunito",system-ui,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineWidth=3.5;ctx.strokeStyle='rgba(255,255,255,.95)';ctx.strokeText(s,p.x,p.y-HS*1.25);ctx.fillStyle='#7a5608';ctx.fillText(s,p.x,p.y-HS*1.25);
  kick()}

window.dmLate={HY,THAW,RANK4,AI,begin,silence,verseRate,retire,canRetire,setupThaw,tickHymn,rankUp};
})();
