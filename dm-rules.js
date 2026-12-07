// Built from src/dm-rules.ts by tools/ts/build.py. Edit the .ts, not this file.
// Dusk Meridian: the Lore tree, hard choices for every crew, deeper diplomacy, leader ranks, seasons and weather.
// Loaded by <script src="dm-rules.js"> right after the main game script, in both dusk-meridian.html and
// dusk-meridian-online.html. It works by wrapping the main script's global functions, so the main file stays as it was.
// All new state lives in the saved game: G.x (weather) and G.players[p].x (lore, studies, leader renown), plus a few
// extra fields on the existing G.dip records (ally, deal, pactAt). Online play: the host runs every rule; guests send
// {a:'x',...} commands like any other order.
(function(){
'use strict';
if(typeof endPhase!=='function'||typeof CHOICES!=='object')return;
const $id=id=>document.getElementById(id);
const rint=n=>Math.floor(Math.random()*n);
const ROMAN=['','I','II','III','IV'];

// ================= State =================
function X(p){const P=G&&G.players[p];if(!P)return null;
  if(!P.x){P.x={lore:0,res:null,tech:[],xp:0,rank:1,betray:0,surprise:null};
    // Games saved before the Lore tree existed: keep every groundwork they already have.
    if(G.turn>1)for(const ct of G.cities)if(ct.owner===p)for(const b of ct.b)if(LOCK[b])grant(P.x,LOCK[b]);
    // The Gloamroot Delvers came up out of the deep already knowing how to dig in.
    if(fk(p)==='delver')grant(P.x,'delving')}
  return P.x}
function grant(x,k){if(x.tech.includes(k))return;for(const r of TECH[k].req)grant(x,r);x.tech.push(k)}
const kn=(p,k)=>{const P=G&&G.players[p];return!!(P&&P.x&&P.x.tech.includes(k))};
function gx(){if(!G.x)G.x={wx:[]};if(!G.x.wx)G.x.wx=[];return G.x}
const human=p=>{const P=G.players[p];return!!P&&!P.ai};
const tell=(p,msg,cls )=>{if(human(p))pushLog(G.players[p],msg,cls)};
const LN=p=>{const L=leaderOf(p);return L?L.n:`The ${FN[p]}`};

// ================= Lore tree =================
const TECH={
  stone:{n:'Fitted Stone',br:0,t:1,req:[],un:['drillyard','pier'],d:'Unlocks the Drill Yard and the Lantern Pier.'},
  delving:{n:'Deep Delving',br:0,t:2,req:['stone'],un:['delve'],d:'Unlocks Thermal Delves, to dig in against frost and scorch.'},
  temper:{n:'Tempered Edges',br:0,t:3,req:['delving'],un:[],d:'Your units strike 15% harder and hold 10% firmer.'},
  measures:{n:'Weights and Measures',br:1,t:1,req:[],un:['market'],d:'Unlocks the Market Ring. Your trade deals pay +1 more each turn.'},
  envoys:{n:'Envoy Rites',br:1,t:2,req:['measures'],un:[],d:'Every rival leader thinks better of you (+1), and you can ask a shard-pact partner for a full alliance.'},
  roadsong:{n:'Road Songs',br:1,t:3,req:['envoys'],un:['serai'],d:'Unlocks the Caravanserai. Every open trade road gives +1 more lumen.'},
  furrow:{n:'Furrow Lore',br:2,t:1,req:[],un:['terraces','herbs'],d:'Unlocks Terrace Farms and the Herb Garden.'},
  almanac:{n:'The Almanac',br:2,t:2,req:['furrow'],un:[],d:'Your land shrugs off hard seasons and bad weather: no food or ore lost to them.'},
  rootsong:{n:'Rootsong',br:2,t:3,req:['almanac','delving'],un:['hall'],d:'Unlocks the Hall of Roots.'},
  charts:{n:'Star Charts',br:3,t:1,req:[],un:['observatory'],d:'Unlocks the Sky Observatory. Your first hearth gathers +1 lore.'},
  resonance:{n:'Shard Resonance',br:3,t:2,req:['charts'],un:['spire'],d:'Unlocks the Shard Spire. +1 lumen for every shard you hold.'},
  longcount:{n:'The Long Count',br:3,t:3,req:['resonance','almanac'],un:[],d:'+1 lumen and +1 lore in every rooted hearth.'},
};
const BRANCH=['Craft','Trade','Land','Sky'];
const LOCK={};for(const k in TECH)for(const b of TECH[k].un)LOCK[b]=k;
const techCost=(p,k)=>Math.round([0,20,70,220][TECH[k].t]*(1+0.15*((X(p)||{tech:[]}).tech.length)));
const canStudy=(p,k)=>!kn(p,k)&&TECH[k].req.every(r=>kn(p,r));
function loreOf(ct     ){const p=ct.owner;if(!ct.rooted||!G.players[p])return 0;let l=1+Math.floor(ct.pop/3)+(fk(p)==='compact'?1:0);
  if(ct.b.includes('observatory'))l+=2;if(ct.b.includes('hall'))l+=2;if(ct.call==='lore')l+=2;if(ct.cap&&kn(p,'charts'))l+=1;if(kn(p,'longcount'))l+=1;
  for(const bf of G.buffs||[])if(bf.ct===ct.id&&bf.k==='lore'&&bf.until>=G.turn)l+=bf.v;return Math.max(0,l)}
function loreRate(p){let v=0;for(const ct of G.cities)if(ct.owner===p)v+=loreOf(ct);return Math.round(v*(1+perkVal(p,'lore')))}
const addLore=(p,v)=>{const x=X(p);if(x)x.lore=Math.max(0,x.lore+v)};
function learn(p,k){const x=X(p);if(!x||x.tech.includes(k))return;x.tech.push(k);addXP(p,4);
  if(human(p)){tell(p,`Lore learned: ${TECH[k].n}. ${TECH[k].d}`);if(p===0&&!QUIET)sfx('chime')}}
const AI_TECH={
  synod:['stone','furrow','delving','temper','charts','measures','almanac','resonance','rootsong','envoys','longcount','roadsong'],
  compact:['furrow','charts','measures','stone','almanac','resonance','envoys','rootsong','delving','longcount','roadsong','temper'],
  nomad:['measures','furrow','charts','envoys','roadsong','stone','resonance','almanac','delving','longcount','temper','rootsong'],
  delver:['furrow','almanac','rootsong','temper','charts','measures','resonance','longcount','envoys','roadsong','stone','delving']};
function aiResearch(p){const list=AI_TECH[fk(p)]||Object.keys(TECH);return list.find(k=>canStudy(p,k))||null}
function study(p,k){const x=X(p);if(!x||!TECH[k]||!canStudy(p,k))return false;x.res=k;
  const c=techCost(p,k);if(x.lore>=c){x.lore-=c;learn(p,k);x.res=null}return true}

// ================= Leader ranks =================
// Leaders earn renown from deeds. Rank II at 60 renown, rank III at 200, rank IV at 300; each rank adds a perk on top of the leader's ability.
const RANK_AT=[0,0,60,200,300]; // rank IV and its perks: dm-late.js
const PERKS={
  memory:[{lore:.25,t:'Lore comes 25% faster.'},{hl:1,t:'+1 lumen in every rooted hearth.'}],
  steady:[{gwO:1,t:'+1 ore in every hearth with 3 or more groundworks.'},{gwF:1,gwL:1,t:'Those hearths also get +1 food and +1 lumen.'}],
  lanternroad:[{deal:1,t:'Trade deals pay +1 more each turn.'},{op:1,t:'Every rival leader thinks better of you (+1).'}],
  drill:[{atk:.1,t:'Your units strike 10% harder.'},{atk:.1,t:'Your units strike 20% harder in all.'}],
  tithe:[{shard:1,t:'+1 more lumen for every shard you hold.'},{shard:1,t:'+2 more lumen for every shard you hold, in all.'}],
  forward:[{hf:1,t:'+1 food in every rooted hearth.'},{ho:1,t:'+1 ore in every rooted hearth too.'}],
  wind:[{sight:1,t:'+1 sight for every unit and hearth.'},{fast:1,t:'Outriders and Gliders get +1 move.'}],
  kin:[{roadO:1,t:'+1 ore for every open trade road.'},{roadL:1,t:'+1 lumen for every open trade road too.'}],
  frostlore:[{harshF:1,t:'Hearths on frozen or scorched land keep +1 food.'},{def:.2,t:'Your units hold 20% firmer.'}],
  seam:[{ho:1,t:'+1 ore in every rooted hearth.'},{harshF:1,t:'Hearths on frozen or scorched land keep +1 food.'}],
  glowmoss:[{lore:.25,t:'Lore comes 25% faster.'},{hl:1,t:'+1 lumen in every rooted hearth.'}],
  gates:[{def:.1,t:'Your units hold 10% firmer.'},{def:.15,t:'Your units hold 25% firmer in all.'}],
};
function perkVal(p,k){const L=leaderOf(p),x=G.players[p]&&G.players[p].x;if(!L||!x||!PERKS[L.ab])return 0;let v=0;for(let i=0;i<x.rank-1;i++)v+=PERKS[L.ab][i][k]||0;return v}
function addXP(p,v){const x=X(p);if(!x||p===WILD)return;x.xp+=v;const r=x.xp>=RANK_AT[4]&&PERKS[(leaderOf(p)||{}).ab]&&PERKS[leaderOf(p).ab].length>=3?4:x.xp>=RANK_AT[3]?3:x.xp>=RANK_AT[2]?2:1;
  while(x.rank<r){x.rank++;const L=leaderOf(p),pk=L&&PERKS[L.ab]&&PERKS[L.ab][x.rank-2];
    if(human(p)){tell(p,`${LN(p)} rises to rank ${ROMAN[x.rank]}. ${pk?pk.t:''}`,'alert');if(p===0&&!QUIET)sfx('shard')}
    else log(h=>`${LN(p)} of the ${FN[p]} rises to rank ${ROMAN[x.rank]}.`,'all')}}

// ================= Seasons and weather =================
// Kessa no longer turns, but it still circles its sun, so the year keeps its seasons: 4 seasons of 6 turns.
const SEASONS=[
  {n:'Thaw',i:'❄︎→',d:'Meltwater floods the fens: Lantern Fen costs 1 more move.'},
  {n:'Bloom',i:'✿',d:'Mossmeadow and Puffwood give +1 food.'},
  {n:'Ember',i:'☀︎',d:'Dry heat: Rosequartz Flats give +1 lumen, and rich Mossmeadow gives 1 less food.'},
  {n:'Hush',i:'❄︎',d:'The cold months: the Glimmer Sea gives 1 less food, and Lilac Ridge costs 1 more move.'}];
const SEASON_LEN=6;
const seasonAt=t=>Math.floor((((t-1)%(SEASON_LEN*4))+SEASON_LEN*4)%(SEASON_LEN*4)/SEASON_LEN);
const seasonLeft=t=>SEASON_LEN-((t-1)%SEASON_LEN);
const WX={
  rain:{n:'Rain',d:'+1 food on land that grows food.',s:[0,1],col:'rgba(90,140,220,.16)'},
  storm:{n:'Shard storm',d:'-1 ore on worked land, and units caught in it start their turn with 1 less move.',s:[0,1,2,3],col:'rgba(90,70,130,.2)'},
  heat:{n:'Heatwave',d:'-1 food on land that grows food.',s:[2],col:'rgba(240,140,70,.16)'},
  snow:{n:'Snowfall',d:'-1 food on land that grows food, and units caught in it start their turn with 1 less move.',s:[3],col:'rgba(235,242,255,.45)'},
};
function wxAt(c,r,turn ){if(!G||!G.x||!G.x.wx||(turn!=null&&turn!==G.turn))return null;for(const w of G.x.wx)if(dist(c,r,w.c,w.r)<=w.rad)return w;return null}
// Seasonal movement costs read straight from the turn, so host and guests always agree.
{const baseM={};for(const k in TER)baseM[k]=TER[k].m;
  const extra={fen:0,ridge:3};for(const k in extra)Object.defineProperty(TER[k],'m',{get(){return baseM[k]+(G&&seasonAt(G.turn)===extra[k]?1:0)},enumerable:true,configurable:true})}
function tickWeather(){const g=gx();g.wx=g.wx.filter(w=>w.until>=G.turn);
  for(const w of g.wx){for(let i=0;i<6;i++){const[dc,dr]=DIRS[w.r&1][w.dir];const nc=w.c+dc,nr=w.r+dr;if(inb(nc,nr)){w.c=nc;w.r=nr;break}w.dir=rint(6)}if(Math.random()<.25)w.dir=rint(6)}
  if(G.turn>=4&&g.wx.length<2&&Math.random()<0.22){const s=seasonAt(G.turn);const ks=Object.keys(WX).filter(k=>WX[k].s.includes(s));const k=ks[rint(ks.length)];
    const land=G.tiles.filter(t=>passable(t.c,t.r));const t=land[rint(land.length)];if(!t)return;
    const w={k,c:t.c,r:t.r,rad:2,until:G.turn+3+rint(3),dir:rint(6)};g.wx.push(w);
    for(const Q of G.players){if(Q.ai)continue;const ct=G.cities.find(x=>x.owner===Q.id&&dist(x.c,x.r,w.c,w.r)<=4);if(ct)tell(Q.id,`${WX[k].n} is gathering near ${ct.name}. ${WX[k].d}`)}}}

// ================= More hard choices =================
// Same shape as the main game's CHOICES, so the event-art banner (assets/events/<key>.webp) finds them by key.
// Extra fields: when() gates the event, w() weights it, pick(ct) filters the hearth, need 'qa' means an AI-led rival.
const S=()=>seasonAt(G.turn);
const lum=v=>{const P=G.players[0];P.lum=Math.max(0,P.lum+v)};
const biggest=()=>G.cities.filter(c=>c.owner===0&&c.rooted).sort((a,b)=>b.pop-a.pop)[0];
Object.assign(CHOICES,{
  plague:{t:'The grey cough',need:'ct',pick:c=>c.pop>=3,d:c=>`A dry grey cough is spreading through ${c.ct.name}. The healers are frightened, and the lamps burn late.`,
    o:[{l:'Quarantine the hearth',d:'-3 ore and -2 food here for 8 turns, but the cough goes no further.',f:c=>{addBuff(c.ct,'o',-3,8);addBuff(c.ct,'f',-2,8)}},
       {l:'Pray at the lamps',d:'-10 lumen. Half the time the cough fades by itself. Otherwise the hearth loses 2 size.',f:c=>{lum(-10);if(Math.random()<.5)log(`The cough fades from ${c.ct.name}. The lamps were enough.`);else{c.ct.pop=Math.max(1,c.ct.pop-2);updTerritory();log(`The cough runs through ${c.ct.name}. It shrinks to size ${c.ct.pop}.`,0,'alert')}}}]},
  drought:{t:'The wells run low',need:'ct',when:()=>S()===2,w:()=>3,d:c=>`The Ember season has dried the wells of ${c.ct.name} to a trickle.`,
    o:[{l:'Ration the water',d:'-2 food here for 8 turns.',f:c=>addBuff(c.ct,'f',-2,8)},
       {l:'Dig deep wells',d:'-25 ore of stock here, then +1 food here for 20 turns.',f:c=>{c.ct.prod=Math.max(0,c.ct.prod-25);addBuff(c.ct,'f',1,20)}}]},
  festival:{t:'The festival of lanterns',need:'',d:c=>`Your people ask to hold the old festival of lanterns, the way it was kept on the ark before the Stillness.`,
    o:[{l:'Light every lamp',d:'-20 lumen. Every rooted hearth gets +1 food and +1 lore for 10 turns.',f:c=>{lum(-20);for(const h of G.cities)if(h.owner===0&&h.rooted){addBuff(h,'f',1,10);addBuff(h,'lore',1,10)}}},
       {l:'Keep them at work',d:'+15 ore in your largest hearth.',f:c=>{const h=biggest();if(h)h.prod+=15}}]},
  rebellion:{t:'Unrest in the far quarters',need:'ct',pick:c=>c.pop>=4,d:c=>`The far quarters of ${c.ct.name} say they work for hearths they never see. Crowds gather at the lamp-hall.`,
    o:[{l:'Hear their grievances',d:'-25 lumen. A council is formed: +2 lore here for 15 turns.',f:c=>{lum(-25);addBuff(c.ct,'lore',2,15)}},
       {l:'Send the wardens',d:'The unrest ends, but the hearth loses 1 size and -2 ore here for 6 turns.',f:c=>{c.ct.pop=Math.max(1,c.ct.pop-1);addBuff(c.ct,'o',-2,6);updTerritory()}},
       {l:'Let them leave',d:'The hearth loses 2 size, and the leavers become a band of Wayfarers of yours next door.',f:c=>{c.ct.pop=Math.max(1,c.ct.pop-2);updTerritory();const s=spawnSpot(c.ct);if(s){const u=addUnit(0,'wayfarer',s[0],s[1]);u.moves=0}}}]},
  storm:{t:'A shard storm',need:'ct',d:c=>`Glittering shard dust howls in over ${c.ct.name}. It cuts like sand and sings like glass.`,
    o:[{l:'Shelter in the halls',d:'-15 ore of stock here, but nothing is harmed.',f:c=>{c.ct.prod=Math.max(0,c.ct.prod-15)}},
       {l:'Keep the fires lit',d:'Work goes on, but every unit of yours within 2 tiles loses 3 health.',f:c=>{for(const u of G.units)if(u.owner===0&&dist(u.c,u.r,c.ct.c,c.ct.r)<=2)u.hp=Math.max(1,u.hp-3)}}]},
  fire:{t:'Fire in the stores',need:'ct',pick:c=>c.b.some(b=>BLD[b].kind==='ground'),when:()=>S()!==3,w:()=>S()===2?2:1,d:c=>`A spark from the forges has caught in the stores of ${c.ct.name}.`,
    o:[{l:'Save the buildings',d:'Every groundwork stands, but the hearth loses 1 size fighting the fire.',f:c=>{c.ct.pop=Math.max(1,c.ct.pop-1);updTerritory()}},
       {l:'Save the people',d:'Everyone gets out, but one groundwork burns down.',f:c=>{const g=c.ct.b.filter(b=>BLD[b].kind==='ground');if(g.length){const b=g[rint(g.length)];c.ct.b.splice(c.ct.b.indexOf(b),1);log(`The ${BLD[b].n} of ${c.ct.name} burned down.`,0,'alert')}}}]},
  refugees:{t:'Strangers at the gate',need:'ctq',d:c=>`A column of families who left the ${FN[c.q]} asks to settle at ${c.ct.name}.`,
    o:[{l:'Shelter them',d:`+2 size here. Their old leader thinks worse of you for 20 turns.`,f:c=>{c.ct.pop+=2;updTerritory();if(G.players[c.q].ai){const d=dipRec(c.q);d.fav=-1;d.favUntil=G.turn+20}}},
       {l:'Send them home',d:'+10 lumen as thanks. Their old leader thinks better of you for 20 turns.',f:c=>{lum(10);if(G.players[c.q].ai){const d=dipRec(c.q);d.fav=1;d.favUntil=G.turn+20}}}]},
  discovery:{t:'A sealed ark cache',need:'ct',d:c=>`Diggers near ${c.ct.name} break into a sealed cache from the ark: logs, star tables and good alloy.`,
    o:[{l:'Study the logs',d:'+30 lore toward the Lore tree.',f:c=>addLore(0,30)},
       {l:'Strip the alloy',d:'+30 ore of stock here.',f:c=>{c.ct.prod+=30}}]},
  omen:{t:'A double shadow',need:'',d:c=>`For one long hour every lamp in your hearths casts two shadows. Nobody can say why.`,
    o:[{l:'Heed the seers',d:'+20 lore, but every rooted hearth gets -1 food for 5 turns while the seers fast.',f:c=>{addLore(0,20);for(const h of G.cities)if(h.owner===0&&h.rooted)addBuff(h,'f',-1,5)}},
       {l:'Calm the people',d:'-10 lumen. Your leader gains renown for keeping order (+6).',f:c=>{lum(-10);addXP(0,6)}}]},
  harvest:{t:'A great harvest',need:'ct',when:()=>S()===1,w:()=>3,d:c=>`The Bloom season has been kind. The fields of ${c.ct.name} are heavy with grain.`,
    o:[{l:'Fill the granaries',d:'The food store here fills: the hearth will grow next turn.',f:c=>{c.ct.food=Math.max(c.ct.food,growNeed(c.ct.pop,0)-1)}},
       {l:'Sell the surplus',d:'+25 lumen.',f:c=>lum(25)}]},
  raiders:{t:'Raiders in the hills',need:'ct',d:c=>`Masked raiders who answer to no crew are stealing from the fields of ${c.ct.name}.`,
    o:[{l:'Pay them off',d:'-20 lumen.',f:c=>lum(-20)},
       {l:'Fight them',d:'Half the time you drive them off and take their loot: +20 ore here. Otherwise the hearth loses 8 integrity and 1 size.',f:c=>{if(Math.random()<.5){c.ct.prod+=20;log(`The raiders are driven off from ${c.ct.name}. +20 ore of loot.`);addXP(0,2)}else{c.ct.hp=Math.max(1,c.ct.hp-8);c.ct.pop=Math.max(1,c.ct.pop-1);updTerritory();log(`The raiders burn the edge of ${c.ct.name} before they flee.`,0,'alert')}}}]},
  cavein:{t:'The deep tunnels give way',need:'ct',pick:c=>c.b.includes('delve'),w:()=>fk(0)==='delver'?2:1,d:c=>`A warm tunnel under ${c.ct.name} has given way. Behind the fallen stone the diggers can feel a draught from somewhere deeper.`,
    o:[{l:'Shore up the tunnels',d:'-20 ore of stock here. Nobody goes further.',f:c=>{c.ct.prod=Math.max(0,c.ct.prod-20)}},
       {l:'Dig on toward the draught',d:'Half the time you find an old ark vault: +35 lore. Otherwise the roof comes down and the hearth loses 1 size.',f:c=>{if(Math.random()<.5){addLore(0,35);log(`Beyond the fall under ${c.ct.name} the diggers find an ark vault. +35 lore.`)}else{c.ct.pop=Math.max(1,c.ct.pop-1);updTerritory();log(`The roof comes down under ${c.ct.name}. It shrinks to size ${c.ct.pop}.`,0,'alert')}}}]},
  glowcave:{t:'A glowmoss cavern',need:'ct',w:()=>(fk(0)==='delver'?2:0.5)*(S()===3?2:1),d:c=>`Diggers under ${c.ct.name} break into a still cavern whose walls are lit by soft green glowmoss. It is warm down there, even now.`,
    o:[{l:'Farm the glowmoss',d:'+1 food here for 25 turns.',f:c=>addBuff(c.ct,'f',1,25)},
       {l:'Make it a quiet shrine',d:'+2 lore here for 15 turns, and your leader gains renown (+4).',f:c=>{addBuff(c.ct,'lore',2,15);addXP(0,4)}}]},
  embassy:{t:'An envoy arrives',need:'qa',d:c=>`${LN(c.q)} of the ${FN[c.q]} sends an envoy with gifts, and a great many questions.`,
    o:[{l:'Feast the envoy',d:'-15 lumen. They think better of you for 30 turns, and if you are at war they offer a truce.',f:c=>{lum(-15);const d=dipRec(c.q);d.fav=2;d.favUntil=G.turn+30;if(d.s==='war'){d.offer={by:c.q,act:'truce',t:G.turn};log(`The ${FN[c.q]} offer a truce. Answer from the overview within 3 turns.`)}}},
       {l:'Learn their secrets',d:'+20 lore. They think worse of you for 20 turns.',f:c=>{addLore(0,20);const d=dipRec(c.q);d.fav=-1;d.favUntil=G.turn+20}}]},
});
// AI rivals face the same choices. Their pick for each event (index), else random.
const AI_OPT={cavein:0,glowcave:0,pilgrims:0,vein:1,moths:0,smiths:1,melt:0,comet:0,plague:0,drought:1,festival:1,rebellion:1,storm:0,fire:1,discovery:0,omen:1,harvest:0,raiders:1};
window.rollChoice=function(){const P=G.players[0];if(!P||P.choice||G.turn<10||G.turn<(P.choiceNext||14)||Math.random()>0.3)return;
  const pool=[];for(const k in CHOICES){if(k===P.lastChoice)continue;const C=CHOICES[k];if(P.ai&&/q/.test(C.need||''))continue;if(C.when&&!C.when())continue;const w=C.w?C.w():1;if(w>0)pool.push([k,w])}
  for(let i=0;i<8&&pool.length;i++){let s=Math.random()*pool.reduce((a,x)=>a+x[1],0),k=pool[0][0];for(const[kk,w]of pool){s-=w;if(s<=0){k=kk;break}}
    const C=CHOICES[k],nd=C.need||'',c           ={k};
    if(nd.includes('ct')){const hs=G.cities.filter(x=>x.owner===0&&x.rooted&&(!C.pick||C.pick(x)));if(!hs.length)continue;c.ct=hs[rint(hs.length)].id}
    if(nd.includes('q')){const qs=G.players.slice(1).map((Q       )=>Q.id).filter(q=>alive(q)&&(nd!=='qa'||G.players[q].ai));if(!qs.length)continue;c.q=qs[rint(qs.length)]}
    P.choice=c;P.lastChoice=k;P.choiceNext=G.turn+10+rint(8);return}};
const _resolveChoice=resolveChoice;
window.resolveChoice=function(i){const had=!!G.players[0].choice;_resolveChoice(i);if(had&&!G.players[0].choice)addXP(0,3)};
function aiEvent(){const P=G.players[0];rollChoice();if(!P.choice)return;const c=choiceCtx(),C=CHOICES[c.k];P.choice=null;
  if(!C||(/ct/.test(C.need||'')&&(!c.ct||c.ct.owner!==0)))return;const i=AI_OPT[c.k]!=null?AI_OPT[c.k]:rint(C.o.length);try{C.o[Math.min(i,C.o.length-1)].f(c)}catch(e){console.warn(e)}addXP(0,3)}

// ================= Diplomacy: alliances, trade deals, betrayal =================
const DEAL_LEN=15;
const DEALS={LO:{n:'lumen for ore',give:'lumen',get:'ore'},OL:{n:'ore for lumen',give:'ore',get:'lumen'}};
const allied=(a,b)=>{const d=G.dip&&G.dip[dkey(a,b)];return!!(d&&d.s==='pact'&&d.ally)};
const capOf=p=>G.cities.filter(c=>c.owner===p&&c.rooted).sort((a,b)=>b.pop-a.pop||b.prod-a.prod)[0];
function dealRate(payer,partner,ai){return 2+(ai&&opinionSafe(partner)>=1?1:0)+(ai?0:1)+(kn(payer,'measures')?1:0)+perkVal(payer,'deal')}
function opinionSafe(q){try{return opinion(q).v}catch(e){return 0}}
// Each turn every deal moves 3 of one good from the payer to the partner, and `rate` of the other good back.
function tickDeals(){for(const key in G.dip||{}){const d=G.dip[key];if(!d||!d.deal)continue;const[a,b]=key.split('-').map(Number);const pay=d.deal.payer,oth=pay===a?b:a;
  const end=why=>{d.deal=null;tell(a,`Your trade deal with the ${FN[b]} has ended: ${why}.`);tell(b,`Your trade deal with the ${FN[a]} has ended: ${why}.`)};
  if(d.s==='war'){d.deal=null;continue}if(!alive(pay)||!alive(oth)){d.deal=null;continue}if(G.turn>d.deal.until){end('its term is over');continue}
  const P=G.players[pay],Q=G.players[oth],pc=capOf(pay),qc=capOf(oth);if(!pc||!qc)continue;const rate=d.deal.rate;
  if(d.deal.k==='LO'){if(P.lum<3){end('there was no lumen to send');continue}P.lum-=3;Q.lum+=3;const g=Math.min(rate,Math.max(0,qc.prod));qc.prod-=g;pc.prod+=Q.ai?rate:g}
  else{if(pc.prod<3){end('there was no ore to send');continue}pc.prod-=3;qc.prod+=3;const g=Math.min(rate,Q.lum);Q.lum-=g;P.lum+=Q.ai?rate:g}}}
function betrayChance(q,d){if(G.turn-(d.since||0)<5)return 0;let b=0;const op=opinionSafe(q);if(op<=-2)b+=.05;else if(op<=-1)b+=.02;
  const L=leaderOf(q);if(armyPow(q)>armyPow(0)*1.6+4)b+=L&&(L.ag==='warlord'||L.ag==='expansionist')?.04:.015;
  if(G.players[0].choir)b+=.3;if(d.ally)b*=.4;if(d.deal)b*=.7;return b}
function aiBetray(q,d){const was=d.ally?'alliance':d.s==='pact'?'shard pact':'truce';d.s='war';d.ally=false;d.deal=null;d.offer=null;d.cool=G.turn+10;
  const x=X(q);x.surprise={q:0,until:G.turn+1};log(`${LN(q)} of the ${FN[q]} betrays your ${was} and strikes! Their troops fight 50% harder this turn and next.`,0,'alert')}
const OFFER_NM={truce:'a truce',pact:'a shard pact',ally:'an alliance',dealLO:`a trade deal (they send ore, you send lumen)`,dealOL:`a trade deal (they send lumen, you send ore)`};
// AI rivals think about each human player once a turn (run from that player's seat).
function aiDiplo(){for(let q=1;q<NPl();q++){const Q=G.players[q];if(!Q.ai||!alive(q))continue;const d=dipRec(q);
  if(d.s!=='war'&&Math.random()<betrayChance(q,d)){aiBetray(q,d);continue}
  if(d.offer)continue;const op=opinionSafe(q),m=mood(q);let act=null;
  if(d.s==='war'&&G.turn>=15&&G.turn>=(d.cool||0)&&m>0.5&&Math.random()<0.05)act='truce';
  else if(d.s==='truce'&&G.turn-(d.since||0)>=10&&op>=1&&Math.random()<0.06)act='pact';
  else if(d.s==='pact'&&!d.ally&&op>=2&&G.turn-(d.pactAt||d.since||0)>=8&&Math.random()<0.06)act='ally';
  else if(d.s!=='war'&&!d.deal&&Math.random()<0.04)act=Math.random()<.5?'dealLO':'dealOL';
  if(act){d.offer={by:q,act,t:G.turn};log(`${LN(q)} of the ${FN[q]} offers you ${OFFER_NM[act]}. Answer from the overview within 3 turns.`,0,'alert')}}}
function startDeal(d,payer,partner,k,ai){d.deal={payer,k,rate:dealRate(payer,partner,ai),until:G.turn+DEAL_LEN};return d.deal}
function makeTreaty(q,act,d){const Q=FN[q];
  if(act==='truce'){d.s='truce';d.until=G.turn+TRUCE_LEN;d.since=G.turn;log(`A truce with the ${Q} until turn ${d.until}.`)}
  else if(act==='pact'){d.s='pact';d.pactAt=G.turn;log(`A shard pact with the ${Q}! Peace holds and each side earns +2 lumen per shard the other holds.`)}
  else if(act==='ally'){d.s='pact';d.ally=true;d.allyAt=G.turn;log(`An alliance with the ${Q}! You share sight of everything your troops and hearths see, and they will stand with you.`)}
  else if(DEALS[act.slice(4)]){const k=act.slice(4);const dl=startDeal(d,0,q,k,G.players[q].ai);log(`Trade deal with the ${Q}: each turn you send 3 ${DEALS[k].give} and get ${dl.rate} ${DEALS[k].get}, until turn ${dl.until}.`)}
  addXP(0,2);if(!QUIET)sfx('chime')}
const _diplo=diplo;
window.diplo=function(act,q){if(!G.players[q]||!alive(q))return;const d=dipRec(q),Q=G.players[q],P=G.players[0];
  // Answering an offer they made.
  if(act==='decline'){if(d.offer&&d.offer.by===q){d.offer=null;log(`You turned down the ${FN[q]} offer.`);if(!Q.ai)pushLog(Q,`The ${FN[0]} turned down your offer.`)}refresh();save();return}
  if(Q.ai&&d.offer&&d.offer.by===q&&d.offer.act===act){d.offer=null;makeTreaty(q,act,d);refresh();save();return}
  const mine=act==='ally'||act==='betray'||act==='endDeal'||act.startsWith('deal');
  if(!mine){const before=d.s,wasAlly=d.ally;_diplo(act,q);const nd=dipRec(q);
    if(before!=='pact'&&nd.s==='pact')nd.pactAt=G.turn;
    if(before!=='war'&&nd.s==='war'){nd.deal=null;nd.ally=false;if(act==='break'&&before==='pact'){X(0).betray++;if(wasAlly){nd.grudge=(nd.grudge||0)+1;X(0).surprise={q,until:G.turn+1}}}}
    else if(nd.s!==before)addXP(0,2);return}
  const no=msg=>{d.cool=G.turn+4;log(msg);sfx('error')};
  if(act==='betray'){if(!d.ally)return;d.s='war';d.ally=false;d.deal=null;d.offer=null;d.grudge=(d.grudge||0)+2;d.cool=G.turn+15;const x=X(0);x.betray++;x.surprise={q,until:G.turn+1};
    log(`You betray the alliance with the ${FN[q]}. Your troops strike 50% harder at them this turn and next, but every leader will remember it.`,0,'alert');
    if(!Q.ai)pushLog(Q,`The ${FN[0]} betrayed your alliance! Their troops fight 50% harder this turn and next.`,'alert');refresh();save();return}
  if(act==='endDeal'){if(!d.deal)return;d.deal=null;log(`You ended the trade deal with the ${FN[q]}.`);if(!Q.ai)pushLog(Q,`The ${FN[0]} ended your trade deal.`);refresh();save();return}
  if(act==='ally'){if(d.s!=='pact'||d.ally)return;if(!kn(0,'envoys')){toast('Learn Envoy Rites in the Lore tree to propose an alliance.');return}
    const wait=8-(G.turn-(d.pactAt||d.since||0));if(wait>0){toast(`The shard pact must hold ${wait} more turns first.`);return}}
  if(act.startsWith('deal')){if(d.s==='war'||d.deal||!DEALS[act.slice(4)])return;const k=act.slice(4);
    if(k==='LO'&&P.lum<3){toast('You need lumen to send.');return}if(k==='OL'&&!(capOf(0)&&capOf(0).prod>=3)){toast('Your largest rooted hearth needs ore in stock to send.');return}}
  if(!Q.ai){// Another player: make or accept a standing offer.
    if(d.offer&&d.offer.by===q&&d.offer.act===act){d.offer=null;
      if(act==='ally'){d.ally=true;d.allyAt=G.turn;log(`You accepted the ${FN[q]} alliance.`);pushLog(Q,`The ${FN[0]} accepted your alliance. You now share sight.`)}
      else{const k=act.slice(4);const dl=startDeal(d,q,0,k,false);log(`You accepted the ${FN[q]} trade deal: you send ${dl.rate} ${DEALS[k].get} and get 3 ${DEALS[k].give} each turn, until turn ${dl.until}.`);pushLog(Q,`The ${FN[0]} accepted your trade deal, until turn ${dl.until}.`)}
      addXP(0,2);sfx('chime')}
    else if(!(d.offer&&d.offer.by===0&&d.offer.act===act)){d.offer={by:0,act,t:G.turn};log(`You offered the ${FN[q]} ${OFFER_NM[act].replace('they send','you get').replace('you send','they get')}. The offer stands for 3 turns.`);
      pushLog(Q,`The ${FN[0]} offer you ${act==='ally'?'an alliance':act==='dealLO'?'a trade deal: they send 3 lumen a turn for your ore':'a trade deal: they send 3 ore a turn for your lumen'}. Accept it from the overview within 3 turns.`,'alert')}
    refresh();save();return}
  if(G.turn<(d.cool||0)){toast(`The ${FN[q]} will not hear another envoy until turn ${d.cool}.`);return}
  const m=mood(q),op=opinionSafe(q);
  if(act==='ally'){if(op>=1&&Math.random()<m-0.15)makeTreaty(q,'ally',d);else no(`The ${FN[q]} are not ready to fight beside you.`)}
  else{const k=act.slice(4);const short=k==='LO'?G.players[q].lum<0:false;if(!short&&Math.random()<m+0.25)makeTreaty(q,act,d);else no(`The ${FN[q]} decline the trade deal.`)}
  refresh();save()};
const _mood=mood;window.mood=function(q){let m=_mood(q);const d=dipRec(q);if(d.ally)m+=0.2;if(d.deal)m+=0.1;return m};
const _opinion=opinion;
window.opinion=function(q){const o=_opinion(q);const P=G.players[q];if(!P||P.leader==null||!G.players[0])return o;const d=dipRec(q);let v=o.v;const why=o.why?[o.why]:[];const x0=G.players[0].x;
  if(x0&&x0.betray){v-=Math.min(2,x0.betray);why.push('you betray your friends')}
  if(d.ally){v+=1;why.push('you are allies')}if(d.deal){v+=1;why.push('you keep a trade deal')}
  if(kn(0,'envoys')){v+=1;why.push('your envoys are courteous')}const pv=perkVal(0,'op');if(pv){v+=pv;why.push('your leader is well loved')}
  return{v:Math.max(-3,Math.min(3,v)),why:why.join(', ')}};

// ================= Combat, sight, yields, score =================
let CUR=null;
function atkMult(a,tOwner){if(!a||!G.players[a.owner]||a.owner===WILD)return 1;let m=1+perkVal(a.owner,'atk')+(kn(a.owner,'temper')?.15:0);const s=G.players[a.owner].x&&G.players[a.owner].x.surprise;if(s&&s.q===tOwner&&s.until>=G.turn)m*=1.5;return m}
const _attack=attack;
window.attack=function(a,c,r){const dU=unitAt(c,r),tc=cityAt(c,r),tOwner=dU?dU.owner:tc?tc.owner:-1;CUR=a;try{_attack(a,c,r)}finally{CUR=null}
  if(a.owner!==WILD&&G.players[a.owner]&&G.units.includes(a)){if(dU&&!G.units.includes(dU))addXP(a.owner,1);if(tc&&G.cities.includes(tc)&&tc.owner===a.owner&&tOwner!==a.owner)addXP(a.owner,4)}};
const _odds=odds;window.odds=function(a,c,r){CUR=a;try{return _odds(a,c,r)}finally{CUR=null}};
const _defStrength=defStrength;
window.defStrength=function(d,ct     ){let v=_defStrength(d,ct);if(d.owner!==WILD&&G.players[d.owner])v*=1+perkVal(d.owner,'def')+(kn(d.owner,'temper')?.1:0);if(CUR)v/=atkMult(CUR,d.owner);return v};
const _cityStrength=cityStrength;window.cityStrength=function(ct     ){const v=_cityStrength(ct);return CUR?v/atkMult(CUR,ct.owner):v};
const _updVis=updVis;
window.updVis=function(p){_updVis(p);const P=G&&G.players[p];if(!P)return;
  const mark=(c,r,R)=>{for(const[nc,nr]of within(c,r,R)){const k=idx(nc,nr);P.vis[k]=1;P.exp[k]=1}};
  if(perkVal(p,'sight')){for(const u of G.units)if(u.owner===p)mark(u.c,u.r,UT[u.type].sight+1);for(const ct of G.cities)if(ct.owner===p)mark(ct.c,ct.r,3)}
  for(let q=0;q<NPl();q++)if(q!==p&&allied(p,q)){for(const u of G.units)if(u.owner===q)mark(u.c,u.r,2);for(const ct of G.cities)if(ct.owner===q)mark(ct.c,ct.r,2)}};
const _tileYield=tileYield;
window.tileYield=function(t,p,turn){if(turn==null)turn=G.turn;const y=_tileYield(t,p,turn);const s=seasonAt(turn),alm=p>=0&&kn(p,'almanac');
  if(s===1&&(t.t==='meadow'||t.t==='grove')&&y.f>=1)y.f++;
  if(s===2){if(t.t==='glass')y.l++;if(!alm&&t.t==='meadow'&&y.f>=2)y.f--}
  if(s===3&&!alm&&t.t==='sea'&&y.f>=1)y.f--;
  const w=wxAt(t.c,t.r,turn);if(w){if(w.k==='rain'&&y.f>=1)y.f++;else if(!alm&&(w.k==='heat'||w.k==='snow')&&y.f>=1)y.f--;else if(!alm&&w.k==='storm'&&y.o>=1)y.o--}
  return y};
const _cityYield=cityYield;
window.cityYield=function(ct     ){const y=_cityYield(ct);const p=ct.owner;if(!ct.rooted||!G.players[p])return y;let f=0,o=0,l=0;
  if(ct.b.filter(b=>BLD[b]&&BLD[b].kind==='ground').length>=3){o+=perkVal(p,'gwO');f+=perkVal(p,'gwF');l+=perkVal(p,'gwL')}
  f+=perkVal(p,'hf');o+=perkVal(p,'ho');l+=perkVal(p,'hl');if(kn(p,'longcount'))l+=1;
  const ro=perkVal(p,'roadO'),rl=perkVal(p,'roadL')+(kn(p,'roadsong')?1:0);if(ro||rl){const n=routesOf(ct).filter(rt=>routeState(rt)==='open').length;o+=n*ro;l+=n*rl}
  if(perkVal(p,'harshF')&&harsh(zoneAt(ct.c,ct.r,G.turn)))f+=perkVal(p,'harshF');
  y.f+=f;y.o+=o;y.l+=l;y.net+=f;return y};
const _shardLum=shardLum;window.shardLum=function(p){const n=G.shards.filter(s=>s.holder===p).length;return _shardLum(p)+n*(perkVal(p,'shard')+(kn(p,'resonance')?1:0))};
const _score=score;window.score=function(p){const P=G.players[p];return _score(p)+(P&&P.x?P.x.tech.length*2+(P.x.rank-1)*5:0)};
const _buildOptions=buildOptions;window.buildOptions=function(ct     ,all){return _buildOptions(ct,all).filter(k=>!LOCK[k]||kn(ct.owner,LOCK[k]))};
const _foundCity=foundCity;window.foundCity=function(u     ){const p=u.owner;const ct=_foundCity(u);if(ct)addXP(p,3);return ct};
const _complete=complete;window.complete=function(ct     ,it){const ok=_complete(ct,it);if(ok&&BLD[it])addXP(ct.owner,1);return ok};
const _pickCard=pickCard;window.pickCard=function(p,k){const had=G.players[p].cards.length;_pickCard(p,k);if(G.players[p].cards.length>had)addXP(p,2)};

// ================= Turn flow =================
const _endPhase=endPhase;
window.endPhase=function(p){const before=G.shards.map(s=>s.holder);_endPhase(p);const P=G.players[p];if(!P)return;
  try{G.shards.forEach((s,i)=>{if(s.holder===p&&before[i]!==p)addXP(p,5)});const x=X(p);let g=loreRate(p);if(P.ai)g=Math.round(g*DIFF[G.opt.diff]);x.lore+=g;
    if(P.ai&&!x.res)x.res=aiResearch(p);
    if(x.res&&canStudy(p,x.res)){const c=techCost(p,x.res);if(x.lore>=c){x.lore-=c;const k=x.res;x.res=null;learn(p,k);if(P.ai)x.res=aiResearch(p)}}
    else if(x.res)x.res=null;
    if(!P.ai&&!x.res&&!x.nagT&&Object.keys(TECH).some(k=>canStudy(p,k)&&x.lore>=techCost(p,k))){x.nagT=G.turn;tell(p,'You have lore to spend. Open the Lore tree (L) and choose what to study.')}
    if(x.res)x.nagT=0}catch(e){console.warn(e)}};
// Runs once per turn, right after the turn counter moves on.
const _tickEvent=tickEvent;
window.tickEvent=function(){_tickEvent();try{
  const s=seasonAt(G.turn);if(G.turn>1&&s!==seasonAt(G.turn-1))log(`${SEASONS[s].n} begins. ${SEASONS[s].d}`,'all');
  tickWeather();tickDeals();
  for(const Q of G.players)if(Q.x&&Q.x.surprise&&Q.x.surprise.until<G.turn)Q.x.surprise=null;
  const humans=G.players.filter((Q       )=>!Q.ai).map((Q       )=>Q.id);for(const h of humans)asSlot(h,aiDiplo);
  for(const Q of G.players.slice())if(Q.ai&&alive(Q.id))asSlot(Q.id,aiEvent);
  }catch(e){console.warn(e)}};
const _endTurn=endTurn;
window.endTurn=function(){const t0=G&&G.turn;_endTurn();if(!G||G.turn===t0||MP.role==='client')return;
  for(const u of G.units){const w=wxAt(u.c,u.r);if(w&&(w.k==='storm'||w.k==='snow'))u.moves=Math.max(1,u.moves-1);if((u.type==='outrider'||u.type==='glider')&&perkVal(u.owner,'fast'))u.moves++}
  save();if(!G.players[0].ai)refresh()};
// Swapping seats online: keep player numbers inside the new state pointing at the right crews.
const _swapSlots=swapSlots;
window.swapSlots=function(a,b){_swapSlots(a,b);if(a===b||!G)return;const f=p=>p===a?b:p===b?a:p;
  for(const k in G.dip||{}){const d=G.dip[k];if(d&&d.deal)d.deal.payer=f(d.deal.payer)}
  for(const Q of G.players)if(Q.x&&Q.x.surprise)Q.x.surprise.q=f(Q.x.surprise.q)};

// ================= Orders =================
const _runCmd=runCmd;
window.runCmd=function(m){if(m.a!=='x')return _runCmd(m);const x=X(0);if(!x)return;
  if(m.k==='study'){if(study(0,m.tk)){if(!QUIET)sfx('select');if(modalKind==='lore')openLore();refresh();save()}}};
const _act=act;
// The main act() skips orders that leave units, hearths and treaties unchanged; Lore-tree orders change other state, so send them directly.
window.act=function(m){if(m.a!=='x')return _act(m);if(!G||G.over)return;if(!MP.live){runCmd(m);return}
  m.t=G.turn;m.sel=ui.sel;m.city=ui.city;m.confirm=ui.confirm;runCmd(m);
  if(MP.role==='client'){m.n=++MP.seq;MP.pending.push(m);mpWrite('dmseats/'+MP.pid,seatDoc)}else mpDirty()};

// ================= Screens =================
const css=`
.dm-tree{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin-top:14px}
.dm-col h4{margin:0 0 6px;font-size:10.5px;letter-spacing:.14em;text-transform:uppercase;color:var(--muted);font-weight:800}
.dm-node{display:flex;flex-direction:column;gap:4px;width:100%;text-align:left;background:var(--card2);border:1px solid var(--line);border-radius:14px;padding:10px 11px;margin-bottom:10px;min-height:118px;position:relative}
.dm-node b{font-family:var(--f-display);font-size:15.5px;font-weight:600;line-height:1.15}
.dm-node small{font-size:12px;line-height:1.45;color:#5a4f70}
.dm-node .dm-c{font-size:11px;font-weight:800;color:var(--lum);letter-spacing:.04em}
.dm-node.av{background:#fff;cursor:pointer}.dm-node.av:hover{border-color:#c7bce0;box-shadow:0 6px 16px rgba(59,48,80,.12)}
.dm-node.kn{background:#eef8ef;border-color:#b9dcc0}.dm-node.kn .dm-c{color:var(--good)}
.dm-node.on{border:2px solid var(--lum);background:#f2f6ff}
.dm-node.lk{opacity:.55}
.dm-node .dm-t{position:absolute;right:9px;top:8px;font-size:10px;font-weight:800;color:var(--muted)}
.dm-bar{height:7px;border-radius:4px;background:#e4ddf0;overflow:hidden;margin-top:6px;max-width:320px}.dm-bar i{display:block;height:100%;background:linear-gradient(90deg,#9cc0f2,var(--lum))}
.dm-xp i{background:linear-gradient(90deg,#f3c58a,#d9725a)}
.dm-box{padding:9px 11px;border-radius:12px;background:var(--card2);border:1px solid var(--line);font-size:12.5px;line-height:1.5}
.dm-box b.h{font-family:var(--f-display);font-size:14.5px;font-weight:600}
.dm-whisper{color:var(--bad);font-size:12px;font-weight:700}
#bLore.glow{border-color:var(--lum);color:var(--lum);box-shadow:0 0 0 3px rgba(75,127,204,.15)}
@media (max-width:760px){.dm-tree{grid-template-columns:repeat(2,minmax(0,1fr))}.dm-node{min-height:0}}`;
document.head.insertAdjacentHTML('beforeend',`<style>${css}</style>`);
{const bi=$id('bIns');if(bi&&!$id('bLore'))bi.insertAdjacentHTML('beforebegin','<button class="btn" id="bLore">Lore<kbd>L</kbd></button>');
  const st=$id('sTurn');if(st&&!$id('sSeason'))st.parentElement.insertAdjacentHTML('afterend','<div class="stat" title=""><b id="sSeason">Thaw</b><span id="sSeasonL">Season</span></div>');
  const bl=$id('bLore');if(bl)bl.onclick=()=>openLore()}
function techNode(k){const T_=TECH[k],x=X(0),known=kn(0,k),av=canStudy(0,k),on=x.res===k;const c=techCost(0,k);
  const cls=known?'kn':on?'on av':av?'av':'lk';const req=T_.req.filter(r=>!kn(0,r)).map(r=>TECH[r].n);
  const st=known?'Learned':on?`Studying · ${Math.min(x.lore,c)}/${c} lore`:av?(x.lore>=c?`${c} lore · learn now`:`${c} lore`):`Needs ${req.join(' and ')}`;
  return`<button class="dm-node ${cls}" ${av?`data-dmx="study" data-t="${k}"`:'disabled'}><span class="dm-t">${ROMAN[T_.t]}</span><b>${T_.n}</b><small>${T_.d}</small><span class="dm-c">${st}</span></button>`}
function openLore(){if(QUIET||!G)return;const x=X(0),rate=loreRate(0);const r=x.res&&TECH[x.res];const c=r?techCost(0,x.res):0;
  const art=typeof window.dmEventArt==='function'?(window.dmEventArt('insight')||''):'';
  openModal(`${art}<div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap"><div><h2>Lore tree</h2><div class="sub">${x.lore} lore stored · +${rate} per turn${r?` · studying ${r.n} (${Math.max(0,c-x.lore)} to go${rate?`, about ${Math.max(1,Math.ceil((c-x.lore)/rate))} turns`:''})`:' · choose something to study'}</div>${r?`<div class="dm-bar"><i style="width:${Math.min(100,x.lore/c*100)}%"></i></div>`:''}</div><button class="btn" data-x="closem">Close<kbd>Esc</kbd></button></div>
  <p class="note">Every rooted hearth gathers lore each turn: 1, plus 1 for every 3 people, plus more from Sky Observatories, Halls of Roots and Scholars. Pick a study; it is learned as soon as enough lore is stored. Learning unlocks groundworks and lasting gifts. Insights (I) are separate: random gifts from the ark's memory, paid for with lumen.</p>
  <div class="dm-tree">${BRANCH.map((b,i)=>`<div class="dm-col"><h4>${b}</h4>${Object.keys(TECH).filter(k=>TECH[k].br===i).sort((a,b2)=>TECH[a].t-TECH[b2].t).map(techNode).join('')}</div>`).join('')}</div>`,'lore')}
document.addEventListener('click',(e    )=>{const b=e.target.closest('[data-dmx]');if(!b||b.disabled||!G)return;if(b.dataset.dmx==='study')act({a:'x',k:'study',tk:b.dataset.t});if(b.dataset.dmx==='lore')openLore()});
document.addEventListener('keydown',(e    )=>{if(!G||e.ctrlKey||e.metaKey||e.altKey)return;if(e.target&&e.target.closest&&e.target.closest('input,textarea,select'))return;
  if(e.key.toLowerCase()==='l'&&$id('modal').hidden){openLore()}});
const _openModal=openModal;
window.openModal=function(html,kind){if(typeof html==='string'){
    if(kind==='ins')html=html.replace('There is no research tree. Each time','These are separate from the Lore tree (L). Each time');
    if(kind==='intro')html=html.replace('<p>No research tree. Lumen fills a meter, then the ark\'s memory offers 3 random insights. You keep one, so no two games grow the same way.</p>','<p>Lore from your hearths grows the Lore tree, which unlocks groundworks. Lumen fills a meter, then the ark\'s memory offers 3 random insights; you keep one, so no two games grow the same way.</p>')}
  return _openModal(html,kind)};
function rankHTML(p){const L=leaderOf(p),x=X(p);if(!L||!x)return'';const ps=PERKS[L.ab]||[];const next=RANK_AT[x.rank+1];
  return`<div class="dm-box"><b class="h">${L.n} · rank ${ROMAN[x.rank]}</b> <span class="sub">${x.xp} renown</span>${next?`<div class="dm-bar dm-xp"><i style="width:${Math.min(100,(x.xp-RANK_AT[x.rank])/(next-RANK_AT[x.rank])*100)}%"></i></div>`:''}
  ${ps.map((pk,i)=>`<div style="margin-top:3px;${x.rank>=i+2?'':'opacity:.6'}"><b>Rank ${ROMAN[i+2]}${x.rank>=i+2?' ✓':` at ${RANK_AT[i+2]}`}:</b> ${pk.t}</div>`).join('')}
  <div class="sub" style="margin-top:3px">Renown comes from deeds: learning lore, raising hearths, building, winning battles, attuning shards, treaties and hard choices.</div></div>`}
function seasonHTML(){const s=seasonAt(G.turn),S_=SEASONS[s];const g=gx();const mine=G.cities.filter(c=>c.owner===0);
  const near=g.wx.map(w=>{const ct=mine.find(c=>dist(c.c,c.r,w.c,w.r)<=w.rad+1);return ct?`<div><b>${WX[w.k].n}</b> over ${esc(ct.name)} until turn ${w.until}: ${WX[w.k].d}</div>`:''}).filter(Boolean).join('');
  return`<div class="dm-box"><b class="h">${S_.n}</b> <span class="sub">${seasonLeft(G.turn)} turn${seasonLeft(G.turn)===1?'':'s'} left, then ${SEASONS[(s+1)%4].n}</span><div>${S_.d}</div>${near}${kn(0,'almanac')?'<div class="sub">The Almanac shields your land from food and ore lost to seasons and weather.</div>':''}</div>`}
const _overview=overview;
window.overview=function(){let h=_overview();try{const x=X(0);const r=x.res&&TECH[x.res];
  const lore=`<div class="dm-box"><b class="h">Lore</b> <span class="sub">${x.lore} stored · +${loreRate(0)} a turn · ${x.tech.length} of ${Object.keys(TECH).length} learned</span><div>${r?`Studying <b>${r.n}</b>: ${Math.min(x.lore,techCost(0,x.res))}/${techCost(0,x.res)}`:'Nothing being studied.'} <button class="btn" style="padding:3px 10px;font-size:12px" data-dmx="lore">Lore tree</button></div></div>`;
  const add=`<div style="display:flex;flex-direction:column;gap:8px">${rankHTML(0)}${lore}${seasonHTML()}</div>`;
  const i=h.indexOf('<div class="climate z-dusk">');h=i>=0?h.slice(0,i)+add+h.slice(i):h+add}catch(e){console.warn(e)}return h};
const _dipHTML=dipHTML;
window.dipHTML=function(q){let h=_dipHTML(q);if(!h||!alive(q))return h;try{const d=dipRec(q),Q=G.players[q];
  const b=(a,l,dis )=>`<button class="btn" style="padding:4px 10px;font-size:12px" data-dip="${a}:${q}" ${dis?'disabled':''}>${l}</button>`;const bits=[];
  if(d.offer&&d.offer.by===q&&Q.ai)bits.push(`<span style="font-weight:700;font-size:12.5px">They offer ${OFFER_NM[d.offer.act]||d.offer.act}.</span>${b(d.offer.act,'Accept')}${b('decline','Decline')}`);
  else if(d.offer&&d.offer.by===q&&!Q.ai&&(d.offer.act==='ally'||d.offer.act.startsWith('deal')))bits.push(`${b(d.offer.act,d.offer.act==='ally'?'Accept their alliance':'Accept their trade deal')}${b('decline','Decline')}`);
  if(d.s==='pact'){if(d.ally)bits.push(`<span class="tag" style="color:var(--good)">Allies</span>${b('betray','Betray the alliance')}`);
    else{const off=d.offer&&d.offer.by===0&&d.offer.act==='ally';bits.push(b('ally',off?'Alliance offered':kn(0,'envoys')?'Propose alliance':'Alliance (needs Envoy Rites)',off||!kn(0,'envoys')))}}
  if(d.s!=='war'){if(d.deal){const k=d.deal.k,me=d.deal.payer===0;bits.push(`<span class="sub">Deal until turn ${d.deal.until}: ${me?`you send 3 ${DEALS[k].give}, get ${d.deal.rate} ${DEALS[k].get}`:`you send ${d.deal.rate} ${DEALS[k].get}, get 3 ${DEALS[k].give}`} a turn</span>${b('endDeal','End deal')}`)}
    else{const off=d.offer&&d.offer.by===0;bits.push(b('dealLO',off&&d.offer.act==='dealLO'?'Deal offered':'Deal: 3 lumen/turn → ore',off&&d.offer.act==='dealLO'));bits.push(b('dealOL',off&&d.offer.act==='dealOL'?'Deal offered':'Deal: 3 ore/turn → lumen',off&&d.offer.act==='dealOL'))}}
  if(Q.ai&&d.s!=='war'&&betrayChance(q,d)>=0.03)bits.push('<span class="dm-whisper">Your envoys hear whispers of betrayal.</span>');
  const rk=Q.x&&Q.x.rank>1?`<span class="tag">Leader rank ${ROMAN[Q.x.rank]}</span>`:'';
  if(bits.length||rk)h+=`<div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-top:4px">${rk}${bits.join('')}</div>`}catch(e){console.warn(e)}return h};
const _cityPanel=cityPanel;
window.cityPanel=function(ct     ){let h=_cityPanel(ct);try{if(ct.owner!==0||!ct.rooted)return h;
  const locked=Object.keys(LOCK).filter(b=>!kn(0,LOCK[b])&&!ct.b.includes(b)).map(b=>`${BLD[b].n} (${TECH[LOCK[b]].n})`);
  h+=`<div class="note">This hearth gathers <b>${loreOf(ct)} lore</b> a turn.${locked.length?` Still to unlock in the <a href="#" data-dmx="lore">Lore tree</a>: ${locked.join(', ')}.`:''}</div>`}catch(e){console.warn(e)}return h};
const _climateHTML=climateHTML;
window.climateHTML=function(c,r){let h=_climateHTML(c,r);try{const w=wxAt(c,r);const s=SEASONS[seasonAt(G.turn)];h+=`<div class="note"><b>${s.n}:</b> ${s.d}${w?` <b>${WX[w.k].n}</b> here until turn ${w.until}: ${WX[w.k].d}`:''}</div>`}catch(e){}return h};
const _refresh=refresh;
window.refresh=function(){_refresh();if(!G||QUIET)return;try{const s=seasonAt(G.turn),el=$id('sSeason'),lb=$id('sSeasonL');
  if(el){el.textContent=SEASONS[s].n;lb.textContent=`Season · ${seasonLeft(G.turn)} left`;el.parentElement.title=SEASONS[s].d}
  const x=X(0),bl=$id('bLore');if(bl){const ready=!x.res&&Object.keys(TECH).some(k=>canStudy(0,k));bl.classList.toggle('glow',ready);bl.innerHTML=`${ready?'Lore: choose':'Lore'}<kbd>L</kbd>`}}catch(e){console.warn(e)}};
// Weather on the map: a soft wash over the affected tiles, with falling rain or snow, dust for storms, shimmer for heat.
const _draw=draw;
window.draw=function(){_draw();try{drawWx()}catch(e){}};
function drawWx(){const g=G&&G.x;if(!g||!g.wx||!g.wx.length)return;const z=ui.cam.z,P=G.players[0],now=performance.now();
  ctx.setTransform(dpr*z,0,0,dpr*z,-ui.cam.x*z*dpr,-ui.cam.y*z*dpr);
  for(const w of g.wx){const tiles=within(w.c,w.r,w.rad).filter(([c,r])=>P.exp[idx(c,r)]);if(!tiles.length)continue;
    ctx.fillStyle=WX[w.k].col;ctx.beginPath();for(const[c,r]of tiles){const p=center(c,r);ctx.moveTo(p.x+HS,p.y);ctx.arc(p.x,p.y,HS,0,7)}ctx.fill();
    for(const[c,r]of tiles){const p=center(c,r);for(let i=0;i<3;i++){const hx=hash(c*3+i,r,71+i),hy=hash(c,r*3+i,83+i);const k=(now/(w.k==='snow'?2600:w.k==='rain'?700:1800)+hy)%1;const x=p.x+(hx-.5)*HS*1.4,y=p.y-HS*.6+k*HS*1.2;
      if(w.k==='rain'){ctx.strokeStyle='rgba(70,110,200,.55)';ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-2,y+6);ctx.stroke()}
      else if(w.k==='snow'){ctx.fillStyle='rgba(255,255,255,.95)';ctx.beginPath();ctx.arc(x+Math.sin(now/600+hx*9)*2,y,1.6,0,7);ctx.fill()}
      else if(w.k==='storm'){ctx.fillStyle='rgba(120,95,170,.55)';ctx.beginPath();ctx.arc(p.x+(hx-.5)*HS*1.4+Math.sin(now/300+hy*7)*4,p.y+(hy-.5)*HS,1.4,0,7);ctx.fill()}
      else{ctx.strokeStyle='rgba(230,120,60,.35)';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x-5,p.y+(hy-.5)*HS);ctx.quadraticCurveTo(x,p.y+(hy-.5)*HS-3+Math.sin(now/400+hx*5)*2,x+5,p.y+(hy-.5)*HS);ctx.stroke()}}}
    if(P.exp[idx(w.c,w.r)]){const p=center(w.c,w.r);ctx.font='700 11px "Nunito",system-ui,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineWidth=3;ctx.strokeStyle='rgba(255,255,255,.9)';ctx.strokeText(WX[w.k].n,p.x,p.y-HS*.95);ctx.fillStyle='#4a3d63';ctx.fillText(WX[w.k].n,p.x,p.y-HS*.95)}}}

// For tests and other scripts.
window.dmRules={TECH,PERKS,SEASONS,WX,X,loreRate,techCost,study,seasonAt,wxAt,addXP,perkVal,allied,aiResearch,openLore,betrayChance};
try{if(G&&!QUIET)refresh()}catch(e){}
})();
