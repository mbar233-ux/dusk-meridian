// Built from src/dm-starfall.ts by tools/ts/build.py. Edit the .ts, not this file.
// Dusk Meridian: the "Proper" world mode and the Starfall.
// Loaded by <script src="dm-starfall.js"> after dm-rules.js and art-extras.js, in both dusk-meridian.html and
// dusk-meridian-online.html. Like dm-rules.js it wraps the main script's global functions.
//
// In a Proper world (G.opt.mode==='proper') a star falls at the start of turn 10 on a uniformly random tile.
// Nothing before that moment hints at it: the impact site is only rolled when it lands, nothing is stored ahead of
// time, and no text shown before turn 10 mentions it.
//   Local:  craters (r<=1), ashfall (r=2), shifted land (r=3), flattened groves (r=4); units and hearths nearby are hurt.
//   Global: a dust veil for 12 turns (-1 food, -1 lumen in every hearth; -2 food near the crater; dug-in hearths and
//           the Nomads are spared the food loss), starmetal for the crews nearest the crater, and a lasting change for
//           each crew (see CREW below).
// State: G.x.sky {c,r,at,until,news[]} and G.players[p].sky {perO,perL,capO,capL,dust,lines[]}. Both live in the saved
// game, so save/load and online play carry them. Online, only the host runs the strike; guests get it with the state.
(function(){
'use strict';
if(typeof tickEvent!=='function'||typeof TER!=='object')return;
const DIR=(typeof ART_DIR==='string'?ART_DIR:'assets/');
const $id=id=>document.getElementById(id);
const STRIKE_TURN=10, VEIL=12;

// ---------- new land ----------
TER.crater={n:'Starfall Crater',f:0,o:3,l:2,m:2,d:1.25,col:'#6f5a80'};
TER.ash={n:'Ashfall',f:0,o:1,l:1,m:1,d:1,col:'#d2c8cc'};
const SHIFT={sea:'fen',peaks:'ridge',grove:'meadow',fen:'meadow',meadow:'ash'};

const proper=()=>!!(G&&G.opt&&G.opt.mode==='proper');
const sky=()=>G&&G.x&&G.x.sky;
const veilOn=(t=G.turn)=>{const s=sky();return!!s&&t>=s.at&&t<=s.until};

// What the Starfall does to each crew for the rest of the game.
const CREW={
  compact:{perL:1,now:'Half your stored lumen and lore is lost as the archives shake.',d:'Every hearth gains +1 lumen for the rest of the game: the Ark Keepers read the fallen star.'},
  synod:{perO:1,perL:-1,d:'Every hearth gains +1 ore and loses 1 lumen for the rest of the game: sky-iron feeds the forges, but the priests stare into the fire.'},
  nomad:{noDust:true,d:'The dust veil takes no food from your hearths: the Frostborn already know how to live in the dark.'},
  delver:{dugL:1,now:'The deep shook: every hearth loses a quarter of its integrity and half its stored ore.',d:'Every dug-in hearth gains +1 lumen for the rest of the game: the tremors opened new glowmoss caves.'},
};

// ---------- the strike ----------
function strike(){
  if(!G.x)G.x={wx:[]};
  const k=Math.floor(Math.random()*G.tiles.length),C=G.tiles[k],c0=C.c,r0=C.r;
  const S={c:c0,r:r0,at:G.turn,until:G.turn+VEIL-1,news:[]};G.x.sky=S;
  const was=TER[C.t].n;
  // land
  for(const[c,r]of within(c0,r0,4)){const t=T(c,r),d=dist(c0,r0,c,r);
    if(d<=1){t.t='crater';t.sp=d===1&&Math.random()<.5?(Math.random()<.5?'o':'l'):null;t.ruin=false}
    else if(d===2){t.t='ash';t.sp=null;t.ruin=false}
    else if(d===3){const n=SHIFT[t.t];if(n&&(n!=='ash'||Math.random()<.5))t.t=n;if(t.sp&&Math.random()<.5)t.sp=null;t.ruin=false}
    else if(t.t==='grove'&&Math.random()<.5)t.t='meadow'}
  // units
  let lostU=0;
  for(const u of G.units.slice()){const d=dist(c0,r0,u.c,u.r);
    if(d<=1){G.units.splice(G.units.indexOf(u),1);lostU++;if(G.players[u.owner]&&!G.players[u.owner].ai)pushLog(G.players[u.owner],`Your ${UT[u.type].n} vanished in the Starfall.`,'alert')}
    else if(d<=3)u.hp=Math.max(1,u.hp-6)}
  // hearths
  for(const ct of G.cities){const d=dist(c0,r0,ct.c,ct.r);if(d>3)continue;const before=ct.pop;
    if(d<=1){ct.pop=Math.max(1,Math.ceil(ct.pop/3));const gone=ct.b.filter(b=>BLD[b]&&BLD[b].kind==='ground');ct.b=ct.b.filter(b=>!gone.includes(b));ct.hp=1;ct.food=0;ct.prod=0;
      S.news.push(`${ct.name} (${FN[ct.owner]}) took the blast: size ${before} to ${ct.pop}${gone.length?`, ${gone.length} groundwork${gone.length>1?'s':''} flattened`:''}.`)}
    else{ct.pop=Math.max(1,ct.pop-1);const gw=ct.b.filter(b=>BLD[b]&&BLD[b].kind==='ground');let lost='';if(gw.length){const b=gw[Math.floor(Math.random()*gw.length)];ct.b.splice(ct.b.indexOf(b),1);lost=`, lost its ${BLD[b].n}`}ct.hp=Math.max(1,Math.floor(ct.hp/2));
      S.news.push(`${ct.name} (${FN[ct.owner]}) was shaken${ct.pop<before?`: size ${before} to ${ct.pop}`:''}${lost}.`)}
    breakRoutes(ct,'was torn up by the Starfall')}
  if(lostU)S.news.push(`${lostU} unit${lostU>1?'s':''} standing near the impact ${lostU>1?'were':'was'} lost.`);
  if(G.shards.some(s=>dist(c0,r0,s.c,s.r)<=2))S.news.push('A singing shard still stands in the ash, unbroken.');
  S.news.unshift(`It struck ${was==='Glimmer Sea'?'the Glimmer Sea and raised new land from it':'the '+was}. The land within 2 tiles is now crater and ashfall, and the land around it has changed.`);
  // every crew
  for(let p=0;p<NPl();p++){const Q=G.players[p];if(!alive(p))continue;const key=fk(p),R=CREW[key]||{};
    let d=99;for(const o of (G.cities                 ).concat(G.units))if(o.owner===p)d=Math.min(d,dist(c0,r0,o.c,o.r));
    const tier=d<=6?2:d<=12?1:0;
    Q.sky={perO:R.perO||0,perL:R.perL||0,dugO:R.dugO||0,dugL:R.dugL||0,capO:tier>=1?1:0,capL:tier===2?1:0,dust:R.noDust?0:tier===2?2:1,lines:[]};
    const L=Q.sky.lines;
    L.push(`Dust veil until turn ${S.until}: every hearth loses ${Q.sky.dust?Q.sky.dust+' food and ':''}1 lumen a turn${Q.sky.dust?'. Dug-in hearths keep their food':''}.`);
    if(tier)L.push(`Starmetal: your first hearth gains +1 ore${Q.sky.capL?' and +1 lumen':''} for the rest of the game (the crater is ${d} tiles from your nearest hearth or unit).`);
    else L.push(`The crater fell far from you (${d<99?d+' tiles':'out of reach'}), so no starmetal reaches you.`);
    if(R.now)L.push(R.now);if(R.d)L.push(R.d);
    if(key==='compact'){Q.lum=Math.floor((Q.lum||0)/2);if(Q.x)Q.x.lore=Math.floor((Q.x.lore||0)/2)}
    if(key==='delver')for(const ct of G.cities)if(ct.owner===p){ct.hp=Math.max(1,Math.round(ct.hp*.75));ct.prod=Math.floor(ct.prod/2)}
    // everyone saw it fall
    for(const[c,r]of within(c0,r0,3))Q.exp[idx(c,r)]=1}
  updTerritory();for(let p=0;p<NPl();p++)updVis(p);
  log('A star fell out of the still sky and struck Kessa. A dust veil spreads over the whole world.','all','alert',null);
  for(const n of S.news)log(n,'all');
  terrainDirty=true;climDirty=true;kick()}

// The strike happens at the very start of turn 10, right after the turn counter moves on (host only).
const _tickEvent=tickEvent;
window.tickEvent=function(){_tickEvent();try{if(proper()&&G.turn===STRIKE_TURN&&!sky())strike()}catch(e){console.warn(e)}};

// ---------- yields ----------
const _cityYield=cityYield;
window.cityYield=function(ct     ){const y=_cityYield(ct);const Q=G&&G.players[ct.owner];if(!ct.rooted||!Q||!Q.sky)return y;const s=Q.sky;let f=0,o=s.perO+(dugIn(ct)?s.dugO:0),l=s.perL+(dugIn(ct)?(s.dugL||0):0);
  if(ct.cap){o+=s.capO;l+=s.capL}
  if(veilOn()){l-=1;if(!dugIn(ct))f-=s.dust}
  y.f+=f;y.o=Math.max(0,y.o+o);y.l=Math.max(0,y.l+l);y.net+=f;return y};

// ---------- painted crater and ash ----------
const TEX={},PAT={};const TEX_WORLD=170;
['crater','ash'].forEach(k=>{const im=new Image();im.onload=()=>{TEX[k]=im;delete PAT[k];try{terrainDirty=true;kick()}catch(e){}};im.src=`${DIR}terrain/${k}.webp`});
function pat(g,k){if(PAT[k]&&PAT[k].g===g)return PAT[k].p;const p=g.createPattern(TEX[k],'repeat');if(p&&p.setTransform)p.setTransform(new DOMMatrix().scale(TEX_WORLD/TEX[k].width));PAT[k]={g,p};return p}
const _paintTile=paintTile;
window.paintTile=function(g,t){if(t.t!=='crater'&&t.t!=='ash')return _paintTile(g,t);
  const K=idx(t.c,t.r),B=TER[t.t],{x,y}=center(t.c,t.r),R=n=>hash(t.c,t.r,n);
  g.save();cellPath(g,K);g.fillStyle=B.col;g.fill();g.strokeStyle=B.col;g.lineWidth=1.4;g.stroke();g.clip();
  if(TEX[t.t]){g.globalAlpha=.92;g.fillStyle=pat(g,t.t);g.fillRect(x-HS*1.5,y-HS*1.5,HS*3,HS*3);
    g.globalAlpha=t.t==='crater'?.5:.4;g.globalCompositeOperation='color';g.fillStyle=B.col;g.fillRect(x-HS*1.5,y-HS*1.5,HS*3,HS*3);g.globalCompositeOperation='source-over';g.globalAlpha=1}
  else if(t.t==='crater'){for(let i=0;i<3;i++){const ox=(R(i)-.5)*26,oy=(R(i+3)-.5)*20,s=6+R(i+6)*6;g.fillStyle='#6d5a7a';g.beginPath();g.ellipse(x+ox,y+oy,s,s*.6,0,0,7);g.fill();g.strokeStyle='#b7a6c2';g.lineWidth=1.4;g.beginPath();g.ellipse(x+ox,y+oy-1,s,s*.6,0,Math.PI*1.05,Math.PI*1.95);g.stroke()}}
  else{g.fillStyle='rgba(110,95,110,.35)';for(let i=0;i<10;i++){g.beginPath();g.arc(x+(R(i)-.5)*40,y+(R(i+11)-.5)*34,1+R(i+22)*1.6,0,7);g.fill()}}
  if(t.t==='crater'){g.globalAlpha=1;g.fillStyle='rgba(50,30,60,.28)';g.fillRect(x-HS*1.5,y-HS*1.5,HS*3,HS*3)}else{g.fillStyle='rgba(255,250,245,.22)';g.fillRect(x-HS*1.5,y-HS*1.5,HS*3,HS*3)}
  const sh=g.createLinearGradient(x,y-HS,x,y+HS);sh.addColorStop(.5,'rgba(60,40,100,0)');sh.addColorStop(1,'rgba(60,40,100,.18)');g.fillStyle=sh;g.fillRect(x-HS*1.5,y-HS*1.5,HS*3,HS*3);
  g.restore()};

// ---------- drawing: the fall, the glowing core, the dust veil ----------
let anim=null,sig='';
const _draw=draw;
window.draw=function(){const s=sky();const k=s?`${G.seed}:${s.at}:${s.c},${s.r}`:'';if(k!==sig){sig=k;terrainDirty=true}
  _draw();if(!s)return;try{drawSky(s)}catch(e){}};
function drawSky(s){const z=ui.cam.z,P=G.players[0],now=performance.now();const p=center(s.c,s.r);
  ctx.setTransform(dpr*z,0,0,dpr*z,-ui.cam.x*z*dpr,-ui.cam.y*z*dpr);
  if(P.exp[idx(s.c,s.r)]&&G.turn<=s.until+6){const pulse=.8+.2*Math.sin(now/500);const gg=ctx.createRadialGradient(p.x,p.y,0,p.x,p.y,HS*1.1);
    gg.addColorStop(0,`rgba(255,214,150,${pulse})`);gg.addColorStop(.45,`rgba(240,130,90,${pulse*.45})`);gg.addColorStop(1,'rgba(240,130,90,0)');ctx.fillStyle=gg;ctx.beginPath();ctx.arc(p.x,p.y,HS*1.1,0,7);ctx.fill()}
  if(veilOn()){ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle='rgba(120,98,104,.13)';ctx.fillRect(0,0,vw,vh);ctx.setTransform(dpr*z,0,0,dpr*z,-ui.cam.x*z*dpr,-ui.cam.y*z*dpr);
}
  if(anim){const t=(now-anim.t0)/1000;
    if(t<1){const sx=p.x+HS*14,sy=p.y-HS*12;const k=t*t,hx=sx+(p.x-sx)*k,hy=sy+(p.y-sy)*k;const tl=ctx.createLinearGradient(sx+(p.x-sx)*Math.max(0,k-.25),sy+(p.y-sy)*Math.max(0,k-.25),hx,hy);
      tl.addColorStop(0,'rgba(255,240,210,0)');tl.addColorStop(1,'rgba(255,240,210,.95)');ctx.strokeStyle=tl;ctx.lineWidth=7;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(sx+(p.x-sx)*Math.max(0,k-.25),sy+(p.y-sy)*Math.max(0,k-.25));ctx.lineTo(hx,hy);ctx.stroke();
      ctx.fillStyle='#fff6e0';ctx.beginPath();ctx.arc(hx,hy,6,0,7);ctx.fill()}
    else if(t<3.2){const u=t-1;ctx.strokeStyle=`rgba(255,226,180,${Math.max(0,1-u/2.2)})`;ctx.lineWidth=6;ctx.beginPath();ctx.arc(p.x,p.y,HS*(.5+u*2.6),0,7);ctx.stroke();
      ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle=`rgba(255,248,235,${Math.max(0,.85-u*1.3)})`;ctx.fillRect(0,0,vw,vh)}
    if(t<3.4)kick();else anim=null}}

// ---------- the card: shown once, to each player, on the turn it lands ----------
const seenKey=s=>`${G.seed}:${s.at}:${MP&&MP.on?MP.slot:0}`;
function seen(s){try{return(localStorage.getItem('dm-sky-seen')||'').split('|').includes(seenKey(s))}catch(e){return false}}
function markSeen(s){try{const v=(localStorage.getItem('dm-sky-seen')||'').split('|').filter(Boolean).slice(-20);v.push(seenKey(s));localStorage.setItem('dm-sky-seen',v.join('|'))}catch(e){}}
function cardHTML(s){const Q=G.players[0],me=Q.sky;const art=typeof window.dmEventArt==='function'?(window.dmEventArt('starfall')||''):'';
  return`${art}<div><span class="kind k-Gift">Turn ${s.at}</span><h2 style="margin-top:6px">The Starfall</h2><p>Without any warning, a star fell out of the still sky and struck Kessa. ${esc(s.news[0])}</p>
  ${s.news.length>1?`<ul style="margin:0 0 8px 18px;padding:0">${s.news.slice(1).map(n=>`<li>${esc(n)}</li>`).join('')}</ul>`:''}
  ${me?`<h3 style="margin:10px 0 4px">What it means for the ${esc(FN[0])}</h3><ul style="margin:0 0 4px 18px;padding:0">${me.lines.map(n=>`<li>${esc(n)}</li>`).join('')}</ul>`:''}
  <div class="sub" style="margin-top:6px">Every crew was changed in its own way. You can read this again in the overview.</div></div>
  <div class="row"><button class="btn primary" data-x="skygo">See the crater</button><button class="btn" data-x="closem">Close</button></div>`}
let pending=false;
function showStrike(force){const s=sky();if(!s||QUIET||G.players[0].ai)return;if(!force&&(seen(s)||G.turn>s.at+2))return;if(!force)markSeen(s);
  if(force){openModal(cardHTML(s),'sky');return}
  pending=true;closeModal();focusAt(s.c,s.r);anim={t0:performance.now()};try{sfx('defeat')}catch(e){}kick();
  setTimeout(()=>{pending=false;try{sfx('alert')}catch(e){}openModal(cardHTML(s),'sky')},3300)}
function focusAt(c,r){const p=center(c,r),z=ui.cam.z;ui.cam.x=p.x-vw/2/z;ui.cam.y=p.y-vh/2/z;clampCam();kick()}
setInterval(()=>{try{if(G&&!pending){const m=$id('modal');const s=sky();if(s&&!seen(s)&&G.turn<=s.at+2&&(!m||m.hidden||modalKind==='choice'||modalKind==='draft'))showStrike(false)}}catch(e){}},500);
// After the card, bring back any hard choice or insight draft it pushed aside.
const resume=()=>setTimeout(()=>{try{if(!G||G.over||modalKind!=null)return;if(G.players[0].choice&&openChoice())return;if(G.players[0].draft)openDraft()}catch(e){}},400);
document.addEventListener('click',(e    )=>{if(modalKind==='sky'&&e.target.closest('[data-x="closem"]'))resume();
  const b=e.target.closest('[data-x="skygo"],[data-x="skyread"]');if(!b)return;const s=sky();if(!s)return;
  if(b.dataset.x==='skygo'){closeModal();focusAt(s.c,s.r);resume()}else showStrike(true)},true);

// ---------- overview and tile notes (only once it has happened) ----------
const _overview=overview;
window.overview=function(){let h=_overview();try{const s=sky(),me=G.players[0].sky;if(!s)return h;
  h+=`<div class="note"><b>The Starfall</b> (turn ${s.at})${veilOn()?` · dust veil until turn ${s.until}`:''}${me?`<ul style="margin:4px 0 0 16px;padding:0">${me.lines.map(n=>`<li>${esc(n)}</li>`).join('')}</ul>`:''}<button class="btn" style="margin-top:6px;padding:3px 10px" data-x="skyread">Read the Starfall report</button></div>`}catch(e){}return h};
const _climateHTML=climateHTML;
window.climateHTML=function(c,r){let h=_climateHTML(c,r);try{const s=sky();if(!s)return h;const t=T(c,r);
  if(t.t==='crater')h+='<div class="note"><b>Starfall Crater:</b> scorched rock thick with starmetal. No food, but rich in ore and lumen.</div>';
  else if(t.t==='ash')h+='<div class="note"><b>Ashfall:</b> land buried under the Starfall\'s ash. No food grows yet.</div>';
  if(veilOn())h+=`<div class="note"><b>Dust veil</b> until turn ${s.until}: hearths lose food and lumen while it hangs over the world.</div>`}catch(e){}return h};

window.dmStarfall={strike,CREW,veilOn};
})();
