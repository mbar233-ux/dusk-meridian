// Built from src/art-extras.ts by tools/ts/build.py. Edit the .ts, not this file.
// Dusk Meridian: map tiles (ink style), title / victory / defeat scenes and event cards.
// Loaded by a <script src="art-extras.js"> tag after the main game script, in both
// dusk-meridian.html and dusk-meridian-online.html. Every image is optional: if a file
// is missing the game keeps its old procedural look.
//   assets/scenes/<title|victory|defeat>.webp                       wide, 896x512
//   assets/events/<key>.webp                                       wide, 768x432 (key = CHOICES key, EVENTS key, or 'insight')
(function(){
'use strict';
if(typeof paintTile!=='function'||typeof openModal!=='function')return;
const DIR=(typeof ART_DIR==='string'?ART_DIR:'assets/');
const $id=id=>document.getElementById(id);

// ---------- styles ----------
const css=`
.dm-hero{grid-column:1/-1;position:relative;margin:-24px -24px 14px;height:clamp(150px,30vw,250px);border-radius:20px 20px 0 0;overflow:hidden;background:#d9d0e8}
.dm-hero img{width:100%;height:100%;object-fit:cover;display:block}
.dm-hero::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(252,250,255,0) 70%,var(--card,#fcfaff) 100%)}
.dm-evart{grid-column:1/-1;position:relative;margin:-24px -24px 12px;height:clamp(130px,26vw,240px);border-radius:20px 20px 0 0;overflow:hidden;background:#d9d0e8}
.dm-evart img{width:100%;height:100%;object-fit:cover;display:block}
.dm-evart::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(252,250,255,0) 75%,var(--card,#fcfaff) 100%)}
#modal.dm-scene{background:rgba(40,30,60,.35) var(--dm-scene) center/cover no-repeat;background-blend-mode:multiply}
#modal.dm-scene .sheet{box-shadow:0 24px 80px rgba(20,12,40,.45)}
.dm-evtoast{position:fixed;left:12px;bottom:12px;z-index:15;width:min(340px,calc(100vw - 24px));background:var(--card,#fcfaff);border:1px solid var(--line,#e0d8ee);border-radius:16px;overflow:hidden;box-shadow:0 14px 40px rgba(59,48,80,.3);cursor:pointer;animation:dmIn .35s ease-out}
.dm-evtoast .dm-timg{aspect-ratio:16/8;background:#d9d0e8}.dm-evtoast .dm-timg img{width:100%;height:100%;object-fit:cover;display:block}
.dm-evtoast .dm-tbody{padding:10px 14px 12px}.dm-evtoast b{font-family:var(--f-display,system-ui);font-size:17px;font-weight:600;display:block}
.dm-evtoast small{display:block;color:var(--muted,#7f7596);font-size:12.5px;line-height:1.45;margin-top:3px}
.dm-evtoast .dm-tk{font-size:10.5px;letter-spacing:.12em;text-transform:uppercase;font-weight:800;color:var(--muted,#7f7596)}
#sEv{cursor:pointer}
@keyframes dmIn{from{transform:translateY(14px);opacity:0}to{transform:none;opacity:1}}
@media (max-width:600px){.dm-hero,.dm-evart{margin:-16px -16px 12px}}
`;
const st=document.createElement('style');st.textContent=css;document.head.appendChild(st);

// ---------- helpers ----------
function img(src,cls){return`<div class="${cls}"><img src="${src}" alt="" draggable="false" onerror="this.parentNode.remove()"></div>`}
const evSrc=k=>`${DIR}events/${k}.webp`;
window.dmEventArt=k=>k?img(evSrc(k),'dm-evart'):'';
const probe={};function have(src,cb){if(src in probe){if(probe[src])cb();return}const im=new Image();im.onload=()=>{probe[src]=true;cb()};im.onerror=()=>{probe[src]=false};im.src=src}

// ---------- map tiles: cartographer's ink (2026-12-12, replaces the painted terrain textures) ----------
// flat terrain colour (TER[k].col), a soft darker edge where terrain changes, and small hand-drawn symbols
// in a darker shade of the same colour. Also draws the Starfall crater and ashfall.
const rgb=h=>{const n=parseInt(h.slice(1),16);return[n>>16,n>>8&255,n&255]};
const mix=(h,f,a=1)=>{const[r,g,b]=rgb(h);const m=v=>Math.max(0,Math.min(255,Math.round(f<0?v*(1+f):v+(255-v)*f)));return'rgba('+m(r)+','+m(g)+','+m(b)+','+a+')'};
window.paintTile=function(g,t){const K=idx(t.c,t.r),col=(TER[t.t]&&TER[t.t].col)||'#cccccc',{x,y}=center(t.c,t.r),R=n=>hash(t.c,t.r,n);const ink=mix(col,-.45,.85),lite=mix(col,.45,.9);
  g.save();cellPath(g,K);g.fillStyle=mix(col,.06+(R(1)-.5)*.06);g.fill();g.strokeStyle=g.fillStyle;g.lineWidth=1.4;g.stroke();g.clip();
  g.filter='blur(2.5px)';g.lineCap='round';for(const sg of CELLS[K].segs){if(sg.t<0)continue;const o=G.tiles[sg.t];if(o.t===t.t)continue;segPath(g,K,sg);g.strokeStyle=mix(col,-.25,.45);g.lineWidth=6;g.stroke()}g.filter='none';
  g.strokeStyle=ink;g.fillStyle=ink;g.lineWidth=1.1;g.lineCap='round';g.lineJoin='round';
  const spots=(n,s)=>{const a=[];for(let i=0;i<n;i++)a.push([x+(R(i+s)-.5)*34,y+(R(i+s+20)-.5)*30]);return a};
  switch(t.t){
  case'meadow':for(const[px,py]of spots(5,3)){g.beginPath();g.moveTo(px-3,py);g.quadraticCurveTo(px-2,py-3,px-1,py-4);g.moveTo(px,py);g.lineTo(px+.5,py-5);g.moveTo(px+3,py);g.quadraticCurveTo(px+2,py-3,px+2,py-4);g.stroke()}break;
  case'grove':for(const[px,py]of spots(5,3).sort((a,b)=>a[1]-b[1])){g.fillStyle=mix(col,-.12,1);g.beginPath();g.arc(px,py-3,5,0,7);g.fill();g.strokeStyle=ink;g.stroke();g.beginPath();g.moveTo(px,py+2);g.lineTo(px,py+5);g.stroke();g.fillStyle=mix(col,-.3,.7);g.beginPath();g.arc(px+1.5,py-2,3.2,-.3,2.2);g.fill()}break;
  case'ridge':for(let i=0;i<3;i++){const px=x+(R(i+3)-.5)*26,py=y-10+i*10+(R(i+7)-.5)*4,s=9+R(i+9)*5;g.beginPath();g.moveTo(px-s,py+4);g.quadraticCurveTo(px,py-s*.7,px+s,py+4);g.stroke();for(let j=1;j<5;j++){const a=px+s*(j/5-.1);g.beginPath();g.moveTo(a,py-s*.35+j*1.2);g.lineTo(a+2,py+3);g.stroke()}}break;
  case'peaks':for(const[dx,dy,s]of[[-7,4,12],[8,6,10]]){const px=x+dx,py=y+dy;g.fillStyle=lite;g.beginPath();g.moveTo(px-s,py+6);g.lineTo(px,py-s);g.lineTo(px+s,py+6);g.closePath();g.fill();g.fillStyle=mix(col,-.25,.9);g.beginPath();g.moveTo(px,py-s);g.lineTo(px+s,py+6);g.lineTo(px+1,py+6);g.closePath();g.fill();g.beginPath();g.moveTo(px-s,py+6);g.lineTo(px,py-s);g.lineTo(px+s,py+6);g.stroke()}break;
  case'fen':for(let i=0;i<3;i++){const px=x+(R(i+3)-.5)*30,py=y+(R(i+8)-.5)*24;g.beginPath();g.moveTo(px-7,py);g.lineTo(px-2,py);g.moveTo(px+1,py);g.lineTo(px+6,py);g.stroke()}for(const[px,py]of spots(3,40)){g.beginPath();g.moveTo(px,py+3);g.lineTo(px-2,py-4);g.moveTo(px,py+3);g.lineTo(px,py-6);g.moveTo(px,py+3);g.lineTo(px+2,py-4);g.stroke()}break;
  case'glass':for(const[px,py]of spots(3,3)){const s=4+R(px)*2;g.fillStyle=lite;g.beginPath();g.moveTo(px,py-s*1.6);g.lineTo(px+s*.6,py);g.lineTo(px,py+s*.5);g.lineTo(px-s*.6,py);g.closePath();g.fill();g.stroke();g.beginPath();g.moveTo(px,py-s*1.6);g.lineTo(px,py+s*.5);g.stroke()}break;
  case'sea':g.strokeStyle=mix(col,-.25,.55);for(let i=0;i<2;i++){const px=x+(R(i+3)-.5)*30,py=y+(R(i+5)-.5)*26;g.beginPath();g.arc(px-3,py,3,Math.PI*1.1,Math.PI*1.9);g.arc(px+3,py,3,Math.PI*1.1,Math.PI*1.9);g.stroke()}break;
  case'crater':g.strokeStyle=mix(col,.35,.8);for(let i=0;i<2;i++){const px=x+(R(i+3)-.5)*20,py=y+(R(i+5)-.5)*16,s=7+R(i+7)*4;g.beginPath();g.ellipse(px,py,s,s*.6,0,0,7);g.stroke();g.beginPath();g.ellipse(px,py+1,s*.6,s*.35,0,Math.PI*.1,Math.PI*.9);g.stroke()}break;
  case'ash':for(const[px,py]of spots(9,3)){g.beginPath();g.arc(px,py,.9,0,7);g.fill()}break}
  g.restore()};

// ---------- title / victory / defeat / event banners ----------
function sceneFor(kind){
  if(kind==='intro')return'title';
  if(kind==='end'&&G&&G.over){const o=G.over;const win=o.who!=null?o.who===0:!!o.win;return win?'victory':'defeat'}
  return null}
function decorate(kind){const sheet=$id('sheet'),modal=$id('modal');if(!sheet||!modal)return;
  modal.classList.remove('dm-scene');modal.style.removeProperty('--dm-scene');
  const sc=sceneFor(kind);
  if(sc){const src=`${DIR}scenes/${sc}.webp`;sheet.insertAdjacentHTML('afterbegin',img(src,'dm-hero'));
    have(src,()=>{if(modalKind===kind){modal.style.setProperty('--dm-scene',`url("${src}")`);modal.classList.add('dm-scene')}});return}
  if(kind==='choice'&&G&&G.players&&G.players[0].choice&&!sheet.querySelector('.dm-evart'))sheet.insertAdjacentHTML('afterbegin',dmEventArt(G.players[0].choice.k))}
const origOpen=openModal;
window.openModal=function(html,kind){const r=origOpen.apply(this,arguments);try{decorate(kind)}catch(e){}return r};
const origClose=closeModal;
window.closeModal=function(){const r=origClose.apply(this,arguments);const m=$id('modal');if(m){m.classList.remove('dm-scene');m.style.removeProperty('--dm-scene')}return r};
try{if(typeof modalKind!=='undefined'&&modalKind)decorate(modalKind)}catch(e){}

// ---------- twilight event cards ----------
let shown='';
function evToast(force){if(typeof G==='undefined'||!G||!G.event||typeof EVENTS==='undefined')return;const E=G.event,D=EVENTS[E.k];if(!D)return;
  const now=G.turn>=E.at;const key=E.k+'@'+E.at+(now?'n':'s');if(!force&&key===shown)return;shown=key;
  const old=document.querySelector('.dm-evtoast');if(old)old.remove();
  const el=document.createElement('div');el.className='dm-evtoast';el.title='Click to close';
  el.innerHTML=`${img(evSrc(E.k),'dm-timg')}<div class="dm-tbody"><span class="dm-tk">${now?'The sky turns':'Sky-watchers foresee'}</span><b>${D.n}${now?'':` in ${E.at-G.turn} turn${E.at-G.turn===1?'':'s'}`}</b><small>${D.d}</small></div>`;
  el.onclick=()=>el.remove();document.body.appendChild(el);setTimeout(()=>el.remove(),14000)}
setInterval(()=>{try{if(G&&!G.over&&$id('modal')&&$id('modal').hidden)evToast(false)}catch(e){}},700);
const chip=$id('sEv');if(chip)chip.addEventListener('click',()=>evToast(true));
})();
