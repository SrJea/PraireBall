import * as K from './crates.js';
import { loadCareer, saveCareer, fmtMoney } from './career.js';
import { el, loadSettings, saveSettings } from './ui.js';
import { drawEquipmentPreview, cueTexture } from './equipment-art.js';
import { crateArt } from './crate-art.js';
import { data } from './data.js';
import * as Sound from './audio.js';
const $=id=>document.getElementById(id),kindNames={ball:'Bolas',cue:'Taco',table:'Tapete'};
let hooks={},filter='all',family='all',ownedOnly=false,revealTimer=null,finishReveal=null,returnFocus=null;
const reducedMotion=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
function preview(item,big=false) {
  if(item.kind==='table') {
    const s=data.skins.find(s=>s.id===item.skin)||{cloth:'#506558',rail:'#2a261f'},th=el('span','crate-cloth'+(big?' big':''));
    th.style.setProperty('--cloth',s.cloth);th.style.setProperty('--wood',s.rail);return th;
  }
  const c=el('canvas',big?'big':''),dpr=Math.min(devicePixelRatio||1,2.5);
  c.width=Math.round((big?480:240)*dpr);c.height=Math.round((big?170:85)*dpr);
  c.setAttribute('aria-hidden','true');drawEquipmentPreview(c,item.kind,item.skin);return c;
}
function cueDetail(item) {
  const c=el('canvas','cue-detail'),dpr=Math.min(devicePixelRatio||1,2.5);
  c.width=Math.round(440*dpr);c.height=Math.round(52*dpr);c.setAttribute('aria-hidden','true');
  c.getContext('2d').drawImage(cueTexture(item.skin),18,0,710,48,0,0,c.width,c.height);return c;
}
function isEquipped(item) {const s=loadSettings();return (item.kind==='cue'?s.cueSkin:item.kind==='ball'?s.ballSkin:s.skin)===item.skin;}
export function refreshBadge() {const n=K.crateCount(),b=$('crate-badge');b.textContent=n?String(n):'';b.hidden=!n;}
function renderCrates() {
  const counts=K.loadCrates(),row=$('crate-row');row.textContent='';$('crate-total').textContent=`${K.crateCount()} por abrir`;
  for(const [i,t] of K.CRATE_TYPES.entries()) {
    const info=K.CRATES[t],card=el('article','crate-card'+(counts[t]?'':' empty'));card.style.setProperty('--cc',info.color);
    const top=el('div','crate-card-top');top.append(el('span','crate-edition',`ESTUCHE / 0${i+1}`),el('span','crate-n',`× ${counts[t]}`));
    const odds=el('details','crate-odds');odds.append(el('summary','','Ver probabilidades'));
    for(const [rarity,chance] of Object.entries(info.odds)){const line=el('div');line.append(el('span','',K.RARITIES[rarity].name),el('b','',`${Math.round(chance*100)}%`));odds.append(line);}
    odds.append(el('small','','Si una rareza está completa, se elige la más cercana con piezas pendientes.'));
    const btn=el('button','crate-open-button',counts[t]?'Abrir caja':'Sin cajas');btn.type='button';btn.disabled=!counts[t];btn.dataset.crate=t;
    btn.setAttribute('aria-label',`Abrir ${info.name.toLowerCase()}`);btn.onclick=()=>openOne(t);
    card.append(top,crateArt(t),el('h3','',info.name.replace('Caja de ','')),el('p','crate-card-note',['Un pequeño descubrimiento','Una pieza fuera de lo común','El brillo de lo extraordinario'][i]),btn,odds);row.append(card);
  }refreshBadge();
}
function renderCollection() {
  const owned=new Set(K.ownedCrateItems().map(i=>i.id));$('crate-progress').textContent=`${owned.size} / ${K.CRATE_ITEMS.length} conseguidos`;
  $('crate-meter').max=K.CRATE_ITEMS.length;$('crate-meter').value=owned.size;
  const filters=$('crate-filters');filters.textContent='';
  for(const [id,title] of [['all','Todo'],['cue','Tacos'],['ball','Bolas'],['table','Tapetes']]) {
    const b=el('button','',title);b.type='button';b.setAttribute('aria-pressed',String(filter===id));
    b.onclick=()=>{filter=id;renderCollection();$('crate-filters').querySelector('[aria-pressed="true"]').focus();};filters.append(b);
  }
  const list=K.CRATE_ITEMS.filter(i=>(filter==='all'||i.kind===filter)&&(family==='all'||i.family===family)&&(!ownedOnly||owned.has(i.id)));
  const grid=$('crate-items');grid.textContent='';$('crate-empty').hidden=!!list.length;
  for(const item of list) {
    const has=owned.has(item.id),r=K.RARITIES[item.rarity],cell=el('button','crate-item'+(has?'':' locked'));cell.type='button';cell.style.setProperty('--rc',r.color);cell.dataset.item=item.id;
    const top=el('span','crate-item-top');top.append(el('span','',kindNames[item.kind]),el('span','',has?(isEquipped(item)?'Equipado':'Conseguido'):'Por descubrir'));
    cell.append(top,preview(item),el('b','',item.name),el('span','crate-item-rarity',r.name));cell.onclick=()=>inspect(item,has);grid.append(cell);
  }
}
function render(){renderCrates();renderCollection();}
function equip(item){const s=loadSettings();if(item.kind==='ball')s.ballSkin=item.skin;else if(item.kind==='cue')s.cueSkin=item.skin;else s.skin=item.skin;saveSettings(s);hooks.onEquip?.(s);}
function showOverlay(title) {returnFocus=document.activeElement;$('crate-result-title').textContent=title;$('crate-open').hidden=false;$('crate-actions').hidden=true;$('crate-equip').hidden=true;$('crate-skip').hidden=true;}
function closeReveal(){clearTimeout(revealTimer);finishReveal=null;$('crate-open').hidden=true;render();const item=returnFocus?.dataset?.item;const focus=item?Array.from($('crate-items').children).find(n=>n.dataset.item===item):returnFocus;if(focus?.isConnected&&!focus.disabled)focus.focus();else $('crates-close').focus();}
function revealItem(item,owned,newPrize=false) {
  const card=el('div','crate-reveal'),r=K.RARITIES[item.rarity];card.style.setProperty('--rc',r.color);
  card.append(el('span','crate-rar',`${kindNames[item.kind]} / ${r.name}`),preview(item,true),el('h3','',item.name));
  if(item.kind==='cue')card.append(cueDetail(item));
  card.append(el('p','',newPrize?'Ya forma parte de tu colección.':owned?'Disponible para equipar en tus partidas.':'Se consigue abriendo cajas de premio.'));
  $('crate-stage').replaceChildren(card);$('crate-skip').hidden=true;$('crate-actions').hidden=false;$('crate-equip').hidden=!owned;
  $('crate-equip').textContent=isEquipped(item)?'Equipado':'Equipar';$('crate-equip').disabled=isEquipped(item);
  $('crate-equip').onclick=()=>{equip(item);closeReveal();};$('crate-ok').focus();
}
function inspect(item,owned){showOverlay(owned?'Tu colección':'Vista previa');revealItem(item,owned);}
function openOne(type) {
  if(!$('crate-open').hidden)return;
  const res=K.openCrate(type);if(!res)return;
  // El premio y la compensación se guardan antes de animar, incluso si se cierra la página.
  let refundText='Ya tienes todos los objetos';
  if(!res.item){const st=loadCareer();if(st){st.money+=res.refund;saveCareer(st);refundText=`+${fmtMoney(res.refund)} para la carrera`;}}
  showOverlay('Abriendo tu caja');const art=crateArt(type);art.classList.add('crate-opening');$('crate-stage').replaceChildren(art);$('crate-skip').hidden=false;$('crate-skip').focus();Sound.soundChime?.(0);
  finishReveal=()=>{if(!finishReveal)return;clearTimeout(revealTimer);finishReveal=null;$('crate-result-title').textContent=res.item?'Nueva pieza':'Colección completa';
    if(res.item){revealItem(res.item,true,true);if(['epic','legendary'].includes(res.item.rarity))Sound.soundApplause?.();}
    else{const card=el('div','crate-reveal');card.append(el('h3','',refundText));$('crate-stage').replaceChildren(card);$('crate-actions').hidden=false;$('crate-skip').hidden=true;$('crate-ok').focus();}render();};
  revealTimer=setTimeout(()=>finishReveal?.(),reducedMotion()?0:1100);
}
let toastTimer;
function crateToast(type,reason){const t=$('crate-toast');t.replaceChildren(crateArt(type),el('b','',K.CRATES[type].name),el('span','why',reason));t.hidden=false;t.classList.remove('in');void t.offsetWidth;t.classList.add('in');clearTimeout(toastTimer);toastTimer=setTimeout(()=>{t.hidden=true;},4200);if(!$('crates').hidden)render();else refreshBadge();}
function trap(e) {
  const overlay=!$('crate-open').hidden?$('crate-open'):!$('crates').hidden?$('crates'):null;if(!overlay)return;
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();if(overlay.id==='crate-open'){if(finishReveal)finishReveal();else closeReveal();}else closeCrates();return;}
  if(e.key==='Tab'){const nodes=[...overlay.querySelectorAll('button:not(:disabled),select,input,summary')].filter(n=>n.getClientRects().length),first=nodes[0],last=nodes.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}}
}
function closeCrates(){$('crates').hidden=true;$('btn-crates').focus();}
export function initCrates(h={}) {
  hooks=h;K.onCrate(crateToast);
  $('btn-crates').querySelector('.chest').replaceChildren(crateArt('gold'));
  const select=$('crate-family');for(const name of new Set(K.CRATE_ITEMS.map(i=>i.family).filter(Boolean))){const o=el('option','',name);o.value=name;select.append(o);}
  select.onchange=()=>{family=select.value;renderCollection();};$('crate-owned').onchange=e=>{ownedOnly=e.target.checked;renderCollection();};
  $('btn-crates').onclick=()=>{render();$('crates').hidden=false;$('crates-close').focus();};$('crates-close').onclick=closeCrates;
  $('crates').addEventListener('click',e=>{if(e.target.id==='crates')closeCrates();});$('crate-ok').onclick=closeReveal;$('crate-skip').onclick=()=>finishReveal?.();
  document.addEventListener('keydown',trap,true);refreshBadge();
}
export function quickWin({online=false}={}){if(online)K.addCrate('bronze','Victoria online');else if(Math.random()<.3)K.addCrate('bronze','Victoria contra la CPU');}
