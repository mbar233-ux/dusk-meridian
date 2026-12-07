// Built from src/dm-maps.ts by tools/ts/build.py. Edit the .ts, not this file.
// Dusk Meridian: map types ("Land" row in the setup screen).
// Loaded by <script src="dm-maps.js"> after the other dm-*.js files, in both dusk-meridian.html and the online build.
//
// G.opt.land: 'open' (the usual land, made by the main script's genMap) or 'bowl'.
// The Bowl: a ring of Cloudspine peaks stands around a rich, low middle where three of the five shards lie (the other two
// stand outside the ring, far west and far east). Six passes (Lilac Ridge or open meadow) cut through the ring. The crews
// start outside it, so the middle is where they meet. The Cantors' Vault opens in the ring itself, on the Meridian.
// Only the map maker changes: the map is stored in the saved game like any other, so save/load and online play carry it.
(function(){
'use strict';
if(typeof genMap!=='function')return;

// Tuned by eye and with tools/balance-sim (see the README there).
const B={R0:0.52,RW:0.085,gaps:6,gapW:0.24,shardIn:0.36,inner:3};

function bowlMap(seed,np=3){
  const rand=mulberry(seed^0x5b0e1);const n1=noise(rand,6),n2=noise(rand,3),n3=noise(rand,1.6),m1=noise(rand,5),m2=noise(rand,2.2);const tiles=[];
  const g0=rand()*Math.PI*2,gaps=[];for(let i=0;i<B.gaps;i++)gaps.push(g0+i*2*Math.PI/B.gaps+(rand()-.5)*.5);
  const angGap=a=>Math.min(...gaps.map(g=>{let d=Math.abs(((a-g)%(2*Math.PI)+3*Math.PI)%(2*Math.PI)-Math.PI);return d}));
  const nd=(c,r)=>{const x=c+0.5*(r&1),y=r*0.866;const nx=(x/W-0.5)*2,ny=(y/(H*0.866)-0.5)*2;return{nx,ny,d:Math.hypot(nx,ny),a:Math.atan2(ny,nx)}};
  for(let r=0;r<H;r++)for(let c=0;c<W;c++){const x=c+0.5*(r&1),y=r*0.866;const e=0.55*n1(x,y)+0.3*n2(x,y)+0.15*n3(x,y);
    const{nx,ny,d,a}=nd(c,r);const edge=Math.max(Math.abs(nx)*0.8,Math.abs(ny));let h=e-edge*edge*0.5+0.04;const m=0.65*m1(x,y)+0.35*m2(x,y);
    const ring=Math.exp(-Math.pow((d-B.R0)/B.RW,2)),gap=angGap(a)<B.gapW;
    if(d<B.R0-B.RW*0.6)h=Math.min(0.44,Math.max(0.24,0.22+0.22*e));           // the low, sheltered middle: always land, no high ground
    else if(ring>0.25)h=gap?Math.max(0.3,Math.min(0.5,h+0.08)):Math.max(h,0.3)+ring*0.42; // the ring: peaks, with passes of ridge or meadow
    let t;if(h<0.2)t='sea';else if(h>0.56)t='peaks';else if(h>0.46)t='ridge';else if(m<0.3)t='glass';else if(m>0.64&&h<0.36)t='fen';else if(m>0.52)t='grove';else t='meadow';
    // the middle is rich: fewer bare flats, more meadow and wood
    if(d<B.R0-B.RW&&t==='glass'&&rand()<.5)t='meadow';
    tiles.push({c,r,t,sp:null,ruin:false,owner:-1,city:-1})}
  const pass=t=>TER[t.t].m<99;
  for(const t of tiles){if(t.t==='peaks')continue;const inner=nd(t.c,t.r).d<B.R0-B.RW;if(rand()<(t.t==='sea'?0.06:inner?0.2:0.12))t.sp=t.t==='sea'?'f':t.t==='meadow'?(rand()<.6?'f':'o'):t.t==='grove'?(rand()<.5?'o':'f'):t.t==='ridge'?'o':'l'}
  const score=(c,r)=>{let s=0;for(const[nc,nr]of within(c,r,2)){const t=tiles[idx(nc,nr)],T_=TER[t.t];s+=T_.f*1.3+T_.o+T_.l*0.8+(t.sp?1:0)}return s};
  const out=t=>nd(t.c,t.r).d>B.R0+B.RW*1.2;
  const pick=(lo,hi,rlo,rhi)=>{let best=null,bs=-1;for(const t of tiles){if(t.c<lo||t.c>hi||t.r<rlo||t.r>rhi)continue;if(t.t!=='meadow'&&t.t!=='grove')continue;if(!out(t))continue;const s=score(t.c,t.r)+rand()*3;if(s>bs){bs=s;best=t}}return best};
  const f=x=>Math.round(x*W),g=y=>Math.round(y*H);const four=np>=4;
  const A=four?pick(f(.12),f(.4),1,g(.36)):pick(f(.35),f(.65),1,g(.3)),B_=pick(f(.6),f(.88),g(.64),H-2),C=pick(f(.12),f(.4),g(.64),H-2),D=four?pick(f(.6),f(.88),1,g(.36)):null;
  const ST0=four?[A,B_,C,D]:[A,B_,C];if(ST0.some(o=>!o))return null;
  for(let i=0;i<ST0.length;i++)for(let j=i+1;j<ST0.length;j++)if(dist(ST0[i].c,ST0[i].r,ST0[j].c,ST0[j].r)<8)return null;
  const ST=ST0;
  const seen=new Set([idx(A.c,A.r)]),q=[[A.c,A.r]];
  while(q.length){const[c,r]=q.shift();for(const[nc,nr]of nbrs(c,r)){const k=idx(nc,nr);if(!seen.has(k)&&pass(tiles[k])){seen.add(k);q.push([nc,nr])}}}
  if(ST.some(o=>!seen.has(idx(o.c,o.r))))return null;if(seen.size<W*H*0.4)return null;
  // every crew must be able to walk into the middle
  const mid=tiles.filter(t=>nd(t.c,t.r).d<B.R0-B.RW&&seen.has(idx(t.c,t.r)));if(mid.length<W*H*0.12)return null;
  // three shards lie in the middle, spread out; the other two stand outside the ring, far to the west and far to the east
  const shards=[];const put=t=>shards.push({c:t.c,r:t.r,holder:-1,prog:[0,0,0,0]});
  for(let s=0;s<B.inner;s++){const cands=mid.filter(t=>nd(t.c,t.r).d<B.shardIn&&!shards.some(o=>dist(o.c,o.r,t.c,t.r)<4));
    if(!cands.length)return null;put(cands[Math.floor(rand()*cands.length)])}
  for(const side of[-1,1].slice(0,5-B.inner)){const cands=tiles.filter(t=>seen.has(idx(t.c,t.r))&&pass(t)&&out(t)&&Math.sign(nd(t.c,t.r).nx)===side&&Math.abs(nd(t.c,t.r).nx)>0.55&&Math.abs(nd(t.c,t.r).ny)<0.5&&ST.every(o=>dist(t.c,t.r,o.c,o.r)>=3));
    if(!cands.length)return null;put(cands[Math.floor(rand()*cands.length)])}
  let placed=0,guard=0;while(placed<8&&guard++<500){const t=tiles[Math.floor(rand()*tiles.length)];if(!pass(t)||t.ruin||!seen.has(idx(t.c,t.r)))continue;
    if(ST.some(o=>dist(t.c,t.r,o.c,o.r)<4)||shards.some(s=>s.c===t.c&&s.r===t.r))continue;t.ruin=true;placed++}
  return{tiles,starts:ST,shards}}

// In the Bowl the Vault opens in the ring itself, up on the Meridian, not down among the shards
// (sims: a Vault in the middle of the Bowl was almost impossible for the crews to reach through the passes).
window.dmVaultSite=function(){if(!G||!G.opt||G.opt.land!=='bowl')return null;
  const nd=(c,r)=>{const x=c+0.5*(r&1),y=r*0.866;const nx=(x/W-0.5)*2,ny=(y/(H*0.866)-0.5)*2;return Math.hypot(nx,ny)};
  const cands=G.tiles.filter(t=>TER[t.t].m<99&&t.owner===-1&&!cityAt(t.c,t.r)&&!shardAt(t.c,t.r)&&Math.abs(t.c+0.5*(t.r&1)-W/2)<=3
    &&nd(t.c,t.r)>=B.R0-B.RW*1.5&&nd(t.c,t.r)<=B.R0+B.RW*2.5&&!G.cities.some(x=>dist(x.c,x.r,t.c,t.r)<4)&&!G.units.some((u     )=>dist(u.c,u.r,t.c,t.r)<=1)
    &&nbrs(t.c,t.r).filter(([c,r])=>passable(c,r)).length>=3);
  return cands.length?cands[Math.floor(Math.random()*cands.length)]:null};
const _genMap=genMap;
window.genMap=function(seed,np){if(typeof OPT==='object'&&OPT&&OPT.land==='bowl')return bowlMap(seed,np);return _genMap(seed,np)};

window.dmMaps={bowlMap,B};
})();
