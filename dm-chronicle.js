// Built from src/dm-chronicle.ts by tools/ts/build.py. Edit the .ts, not this file.
// Dusk Meridian v27: the Chronicle. Records every crew's growth turn by turn, their battles and the turning points of a
// world, and shows them on the end screen (and from the overview mid-game). Only the host (or a solo game) records; guests
// read the same G.chron from the host's state, so everyone sees the same chronicle.
// Everything is keyed by crew (0 Compact, 1 Synod, 2 Nomad, 3 Delver, 4 Cantors), never by seat, because seats are
// swapped around in online play (swapSlots) while a crew stays itself.
(function(){
'use strict';
const STATS=[['score','Score'],['hearths','Hearths'],['pop','People'],['army','Army'],['shards','Shards'],['lumen','Lumen']];
const SI={score:4,hearths:0,pop:1,army:2,shards:3,lumen:5};
const crew=p=>p==null||p<0||p>=G.players.length?null:G.order[p];
const cName=c=>c===GOLDC&&GOLDB?GOLDB.FN:BASE.FN[c];
const cCol=c=>c===GOLDC&&GOLDB?GOLDB.PCOL:BASE.PCOL[c];
const cInk=c=>c===GOLDC&&GOLDB?GOLDB.PINK:BASE.PINK[c];
const host=()=>!(typeof MP!=='undefined'&&MP.role==='client');
function init(){const C          ={v:1,t0:G.turn,s:{},ev:[],b:{},own:{},alive:{},dip:{},held:{},choir:{},secret:{},lead:null,cand:null,cn:0,star:0,gold:0};G.chron=C;
  for(const ct of G.cities){const c=crew(ct.owner);if(c!=null)C.own[ct.id]=c}
  for(const Q of G.players)C.alive[crew(Q.id)]=alive(Q.id)?1:0;
  if(G.x&&G.x.sky)C.star=G.x.sky.at||G.turn;if(G.x&&G.x.gold)C.gold=G.x.gold.at||G.turn;return C}
const B=c=>{const C=G.chron;return C.b[c]||(C.b[c]={f:0,k:0,l:0,h:0,hl:0})};
const ev=(k,c,n ,t )=>{G.chron.ev.push({t:t||G.turn,k,c,n});if(G.chron.ev.length>400)G.chron.ev.splice(0,G.chron.ev.length-400)};
// One row per crew per turn: [hearths, people, army, shards held, score, lumen].
function rec(){if(!G||!G.players||!host())return;const C=G.chron||init();const t=G.turn;
  for(const Q of G.players){const c=crew(Q.id);if(c==null)continue;
    const row=[0,0,0,0,score(Q.id),Math.round(Q.lum||0)];
    for(const ct of G.cities)if(ct.owner===Q.id){row[0]++;row[1]+=ct.pop}
    for(const u of G.units)if(u.owner===Q.id&&!UT[u.type].civ)row[2]++;
    row[3]=G.shards.filter(s=>s.holder===Q.id).length;
    const S=C.s[c]||(C.s[c]={t0:t,r:[]});const i=t-S.t0;
    if(i>=0){while(S.r.length<i)S.r.push(S.r.length?S.r[S.r.length-1]:row);S.r[i]=row;S.r.length=i+1}
    const al=alive(Q.id)?1:0;if(C.alive[c]===1&&!al)ev('fall',[c]);if(C.alive[c]==null&&al&&t>C.t0&&c!==GOLDC)ev('rise',[c]);C.alive[c]=al;
    const held=row[3];if(held>(C.held[c]||0))ev('shard',[c],held);C.held[c]=held;
    const ch=Q.choir||0;if(ch>0&&!(C.choir[c]>0))ev('choir',[c]);else if(!ch&&C.choir[c]>=3)ev('choirx',[c]);C.choir[c]=ch;
    if(Q.secret&&!C.secret[c]){C.secret[c]=1;ev('secret',[c])}}
  // hearths that changed hands
  const own={},caps={};C.caps=C.caps||{};for(const ct of G.cities){const c=crew(ct.owner);if(c==null)continue;own[ct.id]=c;if(ct.cap)caps[ct.id]=1;const was=C.own[ct.id];if(was!=null&&was!==c)ev('take',[c,was],ct.name+(C.caps[ct.id]?'*':''))}C.own=own;C.caps=caps;
  // diplomacy between crews
  const dip={};for(const k in G.dip||{}){const[a,b]=k.split('-').map(Number);const ca=crew(a),cb=crew(b);if(ca==null||cb==null)continue;const kk=Math.min(ca,cb)+'-'+Math.max(ca,cb);dip[kk]=G.dip[k].s}
  for(const kk in dip){const was=C.dip[kk]||'war',now=dip[kk];if(was!==now){const cc=kk.split('-').map(Number);ev(now==='war'?'war':now,cc)}}C.dip=dip;
  if(G.x&&G.x.sky&&!C.star){C.star=G.x.sky.at||t;ev('star',[],null,C.star)}
  // the late game (dm-late.js): the Second Hymn, and leaders who pass the torch
  {const h=G.x&&G.x.hymn;if(h&&!C.hymn){C.hymn=1;ev('hymn',[GOLDC],null,h.at)}if(h&&h.end!=null&&!C.hymnx){C.hymnx=1;ev('hymnx',h.by!=null&&h.by>=0&&crew(h.by)!=null?[crew(h.by)]:[],null,h.end)}
   C.elder=C.elder||{};for(const Q of G.players){const c=crew(Q.id);if(c!=null&&Q.elder&&!C.elder[c]){C.elder[c]=1;ev('elder',[c],Q.elder.n,Q.elder.t)}}}
  if(G.x&&G.x.gold&&!C.gold){C.gold=G.x.gold.at||t;ev('gold',[GOLDC],null,C.gold)}
  // who leads on score (has to hold it three turns to count)
  if(t>=15){let best=null,bs=-1;for(const Q of G.players){if(!alive(Q.id))continue;const s=score(Q.id);if(s>bs){bs=s;best=crew(Q.id)}}
    if(best!=null&&best!==C.lead){if(C.cand===best)C.cn++;else{C.cand=best;C.cn=1}if(C.cn>=3){C.lead=best;ev('lead',[best],null,t-2)}}else{C.cand=null;C.cn=0}}}
// ---- hooks ----
const oNew=newGame;window.newGame=function(){const r=oNew.apply(this,arguments);try{if(G){delete G.chron;if(host())rec()}}catch(e){console.warn('chronicle',e)}return r};
const oEnd=endTurn;window.endTurn=function(){const r=oEnd.apply(this,arguments);try{if(G&&!G.over)rec()}catch(e){console.warn('chronicle',e)}return r};
const oShow=showEnd;window.showEnd=function(){try{if(G&&G.over&&host()&&!(G.chron&&G.chron.done)){rec();if(G.chron){G.chron.done=1;G.chron.over=Object.assign({},G.over,{who:crew(G.over.who)})}if(typeof MP!=='undefined'&&MP.role==='host'&&typeof mpDirty==='function')mpDirty()}}catch(e){console.warn('chronicle',e)}return oShow.apply(this,arguments)};
const oAtk=attack;window.attack=function(a,c,r){let pre=null;try{if(G&&host()){if(!G.chron)init();const d=unitAt(c,r),ct=cityAt(c,r);
    const tgt=d?d.owner:ct?ct.owner:-1;pre={a,d,ct,ac:crew(a.owner),dc:tgt===WILD?null:crew(tgt),cown:ct&&ct.owner}}}catch(e){}
  const res=oAtk.apply(this,arguments);
  try{if(pre&&G.chron){const{a,d,ct,ac,dc}=pre;if(ac==null)return res;const C=G.chron;
    if(dc!=null&&!(Object.values(C.b)         ).some(x=>x.f>0))ev('first',[ac,dc]);
    B(ac).f++;const aDead=!G.units.includes(a);
    if(d){const dDead=!G.units.includes(d);if(dDead){B(ac).k++;if(dc!=null)B(dc).l++}if(aDead){B(ac).l++;if(dc!=null)B(dc).k++}}
    else if(ct){if(aDead){B(ac).l++;if(dc!=null)B(dc).k++}if(!G.cities.includes(ct)||ct.owner!==pre.cown){B(ac).h++;if(dc!=null)B(dc).hl++}}}}catch(e){}
  return res};
// ---- view ----
let metric='score';
const esc2=s=>String(s).replace(/[&<>"]/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[ch]));
function nm(c,me,cap){if(c===me)return cap?'You':'you';return'the '+cName(c)}
function cap1(s){return s.charAt(0).toUpperCase()+s.slice(1)}
function evText(e,me){return evText0(e,me).replace(/^(<b[^>]*>)([a-z])/,(m,a,b)=>a+b.toUpperCase())}
function evText0(e,me){const[a,b]=e.c||[];const A=c=>`<b style="color:${cInk(c)}">${esc2(nm(c,me,false))}</b>`;const pl=c=>c===me?'':'s';
  switch(e.k){
    case'take':{const capt=/\*$/.test(e.n||''),n=esc2((e.n||'').replace(/\*$/,''));return capt?`${A(a)} took ${n}, the home hearth of ${A(b)}.`:`${A(a)} took ${n} from ${A(b)}.`}
    case'fall':return a===me?'Your crew was scattered.':`${A(a)} were scattered.`;
    case'rise':return`${A(a)} entered the world.`;
    case'shard':return`${A(a)} attuned a shard (${e.n} held).`;
    case'choir':return a===me?'Your choir began.':`${A(a)} began a choir.`;
    case'choirx':return a===me?'Your choir was broken.':`The choir of ${A(a)} was broken.`;
    case'secret':return`${A(a)} learned the Secret of the Stillness.`;
    case'truce':return`${A(a)} and ${A(b)} agreed a truce.`;
    case'pact':return`${A(a)} and ${A(b)} sealed a shard pact.`;
    case'war':return`${A(a)} and ${A(b)} went back to war.`;
    case'first':return`First blood: ${A(a)} attacked ${A(b)}.`;
    case'lead':return a===me?'You took the lead.':`${A(a)} took the lead.`;
    case'star':return'A star fell out of the still sky.';
    case'gold':return'The Gilded Cantors came up out of their Vault.';
    case'hymn':return'The Gilded Cantors began the Second Hymn.';
    case'hymnx':return a!=null?(a===me?'You took the Bell and broke the Second Hymn.':`${A(a)} took the Bell and broke the Second Hymn.`):'The Second Hymn fell silent.';
    case'elder':return a===me?`${esc2(e.n||'Your leader')} passed the torch and became your Elder.`:`${esc2(e.n||'A leader')} of ${A(a)} passed the torch.`}
  return''}
const PRI={hymn:9,hymnx:9,elder:4,star:9,gold:9,fall:8,secret:7,first:7,choir:6,choirx:5,lead:5,rise:4,pact:4,truce:3,war:3,take:2,shard:1};
function keyMoments(C){const ev=C.ev.slice();const seen={};const out=[];
  for(const e of ev){let p=PRI[e.k]||0;if(e.k==='take'&&/\*$/.test(e.n||''))p=6;if(e.k==='take'){const k=e.c.join('>');if(!seen[k]){seen[k]=1;p=Math.max(p,3)}}
    if(e.k==='shard'&&e.n>=2)p=2;out.push({e,p})}
  const pick=out.sort((x,y)=>y.p-x.p||x.e.t-y.e.t).slice(0,14).map(x=>x.e);return pick.sort((x,y)=>x.t-y.t)}
function chart(C,me){const W0=760,H0=230,L=40,R=12,T=14,Bm=26;const crews=Object.keys(C.s).map(Number);if(!crews.length)return'';
  const i=SI[metric];let t1=0,t0=1e9,mx=1;for(const c of crews){const S=C.s[c];t0=Math.min(t0,S.t0);t1=Math.max(t1,S.t0+S.r.length-1);for(const r of S.r)mx=Math.max(mx,r[i])}
  if(t1<=t0)t1=t0+1;const nice=v=>{const p=Math.pow(10,Math.floor(Math.log10(v)));const m=v/p;return(m<=1?1:m<=2?2:m<=5?5:10)*p};const top=mx<=8?Math.max(4,Math.ceil(mx)):nice(mx);const nt=mx<=8?top:4;
  const X=t=>L+(t-t0)/(t1-t0)*(W0-L-R),Y=v=>T+(1-v/top)*(H0-T-Bm);let g='';
  for(let k=0;k<=nt;k++){const v=top*k/nt,y=Y(v);g+=`<line x1="${L}" x2="${W0-R}" y1="${y}" y2="${y}" stroke="#e6def0" stroke-width="1"/><text x="${L-6}" y="${y+4}" text-anchor="end" font-size="11" fill="#8a80a0">${Math.round(v)}</text>`}
  const step=(t1-t0)>100?25:(t1-t0)>40?10:5;for(let t=Math.ceil(t0/step)*step;t<=t1;t+=step)g+=`<text x="${X(t)}" y="${H0-8}" text-anchor="middle" font-size="11" fill="#8a80a0">${t}</text>`;
  const mark=(t,label,col)=>{if(!t||t<t0||t>t1)return'';const x=X(t);return`<line x1="${x}" x2="${x}" y1="${T}" y2="${H0-Bm}" stroke="${col}" stroke-width="1.5" stroke-dasharray="4 4" opacity=".8"/><text x="${x>W0-90?x-4:x+4}" text-anchor="${x>W0-90?'end':'start'}" y="${T+10}" font-size="11" fill="${col}">${label}</text>`};
  g+=mark(C.star,'Starfall','#b0607a')+mark(C.gold,'Cantors','#a07a1a');
  const order=crews.slice().sort((a,b)=>((a===me)       )-((b===me)       ));
  for(const c of order){const S=C.s[c];const pts=S.r.map((r,k)=>`${X(S.t0+k).toFixed(1)},${Y(r[i]).toFixed(1)}`).join(' ');
    g+=`<polyline points="${pts}" fill="none" stroke="${cCol(c)}" stroke-width="${c===me?3.4:2.3}" stroke-linejoin="round" stroke-linecap="round" opacity="${c===me?1:.85}"/>`;
    const last=S.r[S.r.length-1];if(last)g+=`<circle cx="${X(S.t0+S.r.length-1)}" cy="${Y(last[i])}" r="3.5" fill="${cCol(c)}"/>`}
  return`<svg viewBox="0 0 ${W0} ${H0}" width="100%" role="img" aria-label="${STATS.find(s=>s[0]===metric)[1]} of each crew over the turns" style="display:block;background:#fbf8ff;border:1px solid var(--line);border-radius:14px">${g}</svg>`}
function body(){const C=G&&G.chron;if(!C||!Object.keys(C.s).length)return'<p class="sub">The chronicle starts recording on the next turn.</p>';const me=G.order[0];
  const crews=Object.keys(C.s).map(Number);const lastOf=c=>{const r=C.s[c].r;return r[r.length-1]||[0,0,0,0,0,0]};
  const rank=crews.slice().sort((a,b)=>(C.alive[b]||0)-(C.alive[a]||0)||lastOf(b)[4]-lastOf(a)[4]);
  if(C.over&&C.over.who!=null&&rank.includes(C.over.who)){rank.splice(rank.indexOf(C.over.who),1);rank.unshift(C.over.who)}
  const peak=(c,i)=>Math.max(...C.s[c].r.map(r=>r[i]));
  const legend=rank.map(c=>`<span style="display:inline-flex;align-items:center;gap:6px;margin-right:14px;font-size:13px"><i style="width:14px;height:4px;border-radius:2px;background:${cCol(c)};display:inline-block"></i>${esc2(cName(c))}${c===me?' (you)':''}</span>`).join('');
  const tabs=STATS.map(([k,l])=>`<button class="btn" data-chm="${k}" style="padding:4px 12px;font-size:12.5px;${k===metric?'background:var(--ink);color:#fff;border-color:var(--ink)':''}">${l}</button>`).join('');
  const th='style="text-align:right;padding:5px 8px;font-weight:700;color:var(--muted);font-size:12px"',td='style="text-align:right;padding:5px 8px"';
  const rows=rank.map((c,n)=>{const b=C.b[c]||{f:0,k:0,l:0,h:0,hl:0};return`<tr style="border-top:1px solid var(--line)"><td style="padding:5px 8px;white-space:nowrap"><b style="color:${cInk(c)}">${n+1}. ${esc2(cName(c))}</b>${c===me?' <span class="sub">(you)</span>':''}${C.alive[c]?'':' <span class="sub">scattered</span>'}</td><td ${td}>${lastOf(c)[4]}</td><td ${td}>${peak(c,0)}</td><td ${td}>${peak(c,1)}</td><td ${td}>${b.f}</td><td ${td}>${b.k}</td><td ${td}>${b.l}</td><td ${td}>${b.h}</td><td ${td}>${b.hl}</td></tr>`}).join('');
  const km=keyMoments(C);const li=e=>`<li style="margin:3px 0"><span class="sub" style="display:inline-block;min-width:58px">Turn ${e.t}</span>${evText(e,me)}</li>`;
  const all=C.ev.slice().sort((a,b)=>a.t-b.t);
  return`<div class="dm-chron" style="margin-top:14px;text-align:left">
<h2>The chronicle</h2>${C.t0>2?`<p class="sub">${G.x&&G.x.thaw&&G.x.thaw.from===C.t0?`Recorded from turn ${C.t0}, when the Last Thaw began.`:`Recorded from turn ${C.t0}, when this world was first played with the chronicle.`}</p>`:''}
<div style="display:flex;flex-wrap:wrap;gap:6px;margin:8px 0">${tabs}</div><div id="dmChronChart">${chart(C,me)}</div><div style="margin:8px 0 4px">${legend}</div>
<h3 style="font-family:var(--f-display);margin:16px 0 4px">Crews and battles</h3><div style="overflow-x:auto"><table style="border-collapse:collapse;width:100%;font-size:13.5px"><thead><tr><th style="text-align:left;padding:5px 8px;color:var(--muted);font-size:12px">Crew</th><th ${th}>Score</th><th ${th}>Most hearths</th><th ${th}>Most people</th><th ${th}>Attacks</th><th ${th}>Units beaten</th><th ${th}>Units lost</th><th ${th}>Hearths taken</th><th ${th}>Hearths lost</th></tr></thead><tbody>${rows}</tbody></table></div>
<h3 style="font-family:var(--f-display);margin:16px 0 4px">Turning points</h3>${km.length?`<ul style="list-style:none;padding:0;margin:0;line-height:1.5">${km.map(li).join('')}</ul>`:'<p class="sub">A quiet world so far.</p>'}
${all.length>km.length?`<details style="margin-top:8px"><summary class="sub" style="cursor:pointer">Every moment (${all.length})</summary><ul style="list-style:none;padding:0;margin:6px 0 0;line-height:1.5;max-height:260px;overflow:auto">${all.map(li).join('')}</ul></details>`:''}</div>`}
window.dmChron={rec,body,
  open(){openModal(`<h1>Chronicle</h1><p class="sub">Turn ${G.turn}. How every crew has grown so far, and the moments that shaped this world.</p>${body()}<div class="row" style="margin-top:14px"><button class="btn primary" data-x="closem">Back to the game</button></div>`,'chron')}};
document.addEventListener('click',(e    )=>{const m=e.target.closest('[data-chm]');if(m&&G&&G.chron){metric=m.dataset.chm;const box=document.getElementById('dmChronChart');if(box)box.innerHTML=chart(G.chron,G.order[0]);
    for(const b of document.querySelectorAll             ('[data-chm]')){const on=b.dataset.chm===metric;b.style.background=on?'var(--ink)':'';b.style.color=on?'#fff':'';b.style.borderColor=on?'var(--ink)':''}return}
  const o=e.target.closest('[data-x="chron"]');if(o&&G)window.dmChron.open()});
})();
