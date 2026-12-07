// Built from src/art-extras.ts by tools/ts/build.py. Edit the .ts, not this file.
// Dusk Meridian: painted map tiles, title / victory / defeat scenes and event cards.
// Loaded by a <script src="art-extras.js"> tag after the main game script, in both
// dusk-meridian.html and dusk-meridian-online.html. Every image is optional: if a file
// is missing the game keeps its old procedural look.
//   assets/terrain/<sea|meadow|grove|ridge|fen|glass|peaks>.webp  seamless, 512x512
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

// ---------- painted terrain ----------
const TEXK=['sea','meadow','grove','ridge','fen','glass','peaks'];const TEX={},PAT={};
const TEX_WORLD=170; // world units one texture repeat covers (a cell is ~52 wide)
TEXK.forEach(k=>{const im=new Image();im.onload=()=>{TEX[k]=im;delete PAT[k];try{terrainDirty=true;kick()}catch(e){}};im.src=`${DIR}terrain/${k}.webp`});
function pat(g,k){if(PAT[k]&&PAT[k].g===g)return PAT[k].p;const p=g.createPattern(TEX[k],'repeat');if(p&&p.setTransform)p.setTransform(new DOMMatrix().scale(TEX_WORLD/TEX[k].width));PAT[k]={g,p};return p}
const origPaint=paintTile;
window.paintTile=function(g,t){const im=TEX[t.t];if(!im)return origPaint(g,t);
  const K=idx(t.c,t.r),B=TER[t.t],{x,y}=center(t.c,t.r);
  g.save();cellPath(g,K);g.fillStyle=B.col;g.fill();g.strokeStyle=B.col;g.lineWidth=1.4;g.stroke();g.clip();
  // painted texture in world space, so a run of the same terrain reads as one continuous painting
  g.globalAlpha=.92;g.fillStyle=pat(g,t.t);g.fillRect(x-HS*1.5,y-HS*1.5,HS*3,HS*3);
  // pull each tile toward its terrain colour so the map stays readable at a glance
  g.globalAlpha=.28;g.globalCompositeOperation='color';g.fillStyle=B.col;g.fillRect(x-HS*1.5,y-HS*1.5,HS*3,HS*3);
  g.globalCompositeOperation='source-over';g.globalAlpha=1;
  const hg=g.createRadialGradient(x-10,y-14,2,x,y,HS*1.3);hg.addColorStop(0,'rgba(255,255,255,.16)');hg.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=hg;g.fillRect(x-HS*1.5,y-HS*1.5,HS*3,HS*3);
  const sh=g.createLinearGradient(x,y-HS,x,y+HS);sh.addColorStop(.5,'rgba(60,40,100,0)');sh.addColorStop(1,'rgba(60,40,100,.16)');g.fillStyle=sh;g.fillRect(x-HS*1.5,y-HS*1.5,HS*3,HS*3);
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
