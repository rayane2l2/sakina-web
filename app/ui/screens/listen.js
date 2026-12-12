import {playlist} from '../../domain/playlist.js';
import {listeningTracks,matnTracks,ranges} from '../../domain/mix.js';
import {MixAudio} from '../../adapters/mix-audio.js';
import {renderVerses} from './mix-verses.js';
const voices = {minshawi:'Minshawi',husary:'Husary',alafasy:'Alafasy'};
const paths = {
  play:'<path fill="currentColor" stroke="none" d="M6 4a1 1 0 011.5-.9l13 8a1 1 0 010 1.8l-13 8A1 1 0 016 20Z"/>',
  pause:'<path stroke-width="4.6" d="M8 5v14M16 5v14"/>',
  next:'<path d="M18 5v14"/><path fill="currentColor" d="M5 5v14l10-7Z"/>',
  prev:'<path d="M6 5v14"/><path fill="currentColor" d="M19 5v14L9 12Z"/>',
  save:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>',
  close:'<path d="m6 6 12 12M6 18 18 6"/>',
  arrow:'<path d="m6 9 6 6 6-6"/>',
  check:'<path d="m4 12 5 5L20 6"/>',
  wave:'<path d="M3 11v2m4.5-6v10M12 3v18m4.5-15v12M21 9v6"/>'
};
const glyph = id=>`<svg viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round">${paths[id]}</svg>`;
const control = (key,label,icon,extra='')=>`<button type="button" data-mix="${key}" aria-label="${label}" ${extra}>${glyph(icon)}</button>`;
const art = n=>`<i class="cover hue${n%5}" aria-hidden="true"></i>`;
const time = t=> Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
let data,host,api,player,voice,download,activeList=[],queue=[],cursor=0;
let tab='quran',mode='cover',expanded=false,frameKey='',lyricKey='';
const track=()=>player?.track;
const quran=t=>t.corpus==='quran';
const heading=t=>quran(t)?'Versets':t.unit==='hadith'?'Hadiths':t.unit==='vers'?'Vers':'Passages';
const span=t=>heading(t)+' '+ranges(t.units);
const subtitle=t=>(t.complete?'Intégrale · '+plural(t.units.length):span(t))+(t.missing?' · audio partiel':'');
const intro=()=>{
  const cut=track()?.recording?.cuts[player.index];
  return cut && player.local+cut.start<cut.lyric;
};
const unitCaption=()=> intro()?'Introduction': (quran(track())?'Verset':track().unit==='hadith'?'Hadith':track().unit==='vers'?'Vers':'Passage')+' '+track().units[player.index].n;
const esc=s=>data.esc(String(s));
const playing=()=>['playing','loading'].includes(player.phase);
export const mixActive=()=>!!track();
export function closeMix(reset=false){
  collapse();
  player?.stop();
  queue=[];
  host?.querySelector('.mix-player')?.remove();
  host?.classList.remove('has-player');
  if(reset){voice=undefined;download=null;tab='quran'}
}
function selection(){
  const {programmes,plan,resolve,name,corpora}=data;
  if(tab==='matn')return matnTracks(corpora,programmes,plan,true);
  const rows=playlist(programmes,plan,resolve);
  const tracks=listeningTracks(rows,programmes,corpora.quran.sections,resolve,name);
  // The first tab mixes the current portions of all active programmes.
  return [...tracks,...matnTracks(corpora,programmes,plan,false,true)];
}
function list(){
  activeList=selection();
  const count=activeList.length;
  const total=activeList.reduce((sum,t)=>sum+t.units.length,0);
  const book=tab==='matn';
  const picker=activeList.some(quran)?`<label>${glyph('wave')}<select aria-label="Récitateur">${Object.entries(voices).map(([id,label])=>`<option value="${id}" ${voice===id?'selected':''}>${label}</option>`).join('')}</select>${glyph('arrow')}</label>`:'';
  return `<header><h1>Écoute</h1>${picker}</header>
    <div class="mix-filters">${[['quran','Mon programme'],['matn','Moutoun']].map(([key,label])=>`<button data-mix="tab" data-key="${key}" aria-pressed="${tab===key}">${label}</button>`).join('')}</div>
    <div class="mix-hero">
      <i class="mix-sky" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></i>
      <span>${book?'LA COLLECTION':'TA PLAYLIST DU JOUR'}</span>
      <h2>${book?'Moutoun':'Pour toi'}</h2>
      <div>${count?count+' piste'+(count>1?'s':'')+(activeList.every(quran)?' · '+plural(total):''):'Aucun passage prévu pour le moment.'}</div>
      ${count?`<div class="mix-tools"><button data-mix="all">${glyph('play')}Tout écouter</button>
      ${!book?control('save','Télécharger cette sélection','save'):''}</div>`:''}
    </div>
    <div role="status" class="mix-status"></div>
    ${!count?data.button('Mes programmes','nav','primary block','data-view="programs"'):`<h2 class="mix-heading">${book?'Textes disponibles':'Tes pistes'} <small>${count}</small></h2>`}
    ${activeList.map((t,i)=>`<article class="mix-group"><div class="mix-row">
      <button data-mix="start" data-i="${i}">
      ${art(t.art)}
      <span><strong>${esc(t.title)}</strong><small>${subtitle(t)}</small></span>
      <i class="mix-indicator">${glyph('play')}</i></button>
      ${control('expand','Choisir un passage de '+esc(t.title),'arrow',`aria-expanded="false" aria-controls="group-${i}"`)}
    </div>
    <div class="mix-verses" id="group-${i}" hidden>${t.units.map((u,k)=>`<button data-mix="verse" data-row="${i}" data-i="${k}" aria-label="Reprendre au numéro ${u.n}">${u.n}</button>`).join('')}</div></article>`).join('')}`;
}
export function listenScreen(inputs){
  data=inputs;
  voice??=Object.hasOwn(voices,data.reciter)?data.reciter:'minshawi';
  return '<section id="mix">'+list()+'</section>';
}

function highlight(){
  host.querySelectorAll('[data-mix=start]').forEach(b=>{
    const t=activeList[+b.dataset.i],on=!!t&&track()?.key===t.key;
    b.classList.toggle('now',on);
    b.classList.toggle('pulsing',on&&player.phase==='playing');
    const indicator=b.querySelector('.mix-indicator');
    if(indicator.dataset.active!==String(on)){
      indicator.dataset.active=String(on);
      indicator.innerHTML=on?'<i class="mix-eq" aria-hidden="true"><i></i><i></i><i></i><i></i></i>':glyph('play');
    }
  });
  host.querySelectorAll('.mix-verses .now').forEach(b=>b.classList.remove('now'));
  if(track()){
    const row=activeList.findIndex(t=>t.key===track().key);
    const index=activeList[row]?.units.findIndex(u=>u.id===track().units[player.index]?.id);
    host.querySelector(`[data-row="${row}"][data-i="${index}"]`)?.classList.add('now');
  }
}
const scrub=()=>'<div class="mix-seek"><time></time><input type="range" aria-label="Position dans la piste" min="0" max="10000"><time></time></div>';
function controls(){
  return control('prev','Piste précédente','prev',cursor===0?'disabled':'')+
    control('toggle',playing()?'Pause':'Lecture',playing()?'pause':'play')+
    control('next','Piste suivante','next',cursor===queue.length-1?'disabled':'');
}
function bind(el){
  el.onclick=handle;
  const slider=el.querySelector('input[type=range]');
  if(!slider)return;
  slider.oninput=()=>{
    slider.dataset.preview='1';
    slider.previousElementSibling.textContent=time(slider.valueAsNumber*player.clock.total/10000);
  };
  slider.onchange=()=>{
    delete slider.dataset.preview;
    if(player.clock)player.seek(slider.valueAsNumber*player.clock.total/10000);
  };
  slider.onpointercancel=()=>delete slider.dataset.preview;
}
function progress(){
  const t=track();
  if(!t)return;
  for(const line of host.querySelectorAll('.mix-seek')){
    const slider=line.querySelector('input');
    if(slider.dataset.preview)continue;
    const total=player.clock?.total||0;
    slider.disabled=!total;
    slider.value=total?10000*player.position/total:0;
    line.firstElementChild.textContent=total?time(player.position):'–:––';
    line.lastElementChild.textContent=total?time(total):player.measureFailed?'Indisponible':'Calcul…';
    slider.setAttribute('aria-valuetext',line.firstElementChild.textContent+' sur '+line.lastElementChild.textContent);
  }
}
function renderPlayer(force=false){
  const t=track();
  if(!t)return;
  const key=[t.key,player.index,player.phase,intro(),voice,expanded,mode].join(':');
  if(key!==frameKey||force){
    frameKey=key;
    highlight();
    const status={paused:unitCaption()+' · Pause',loading:'Chargement…',finished:'Terminé',error:'Échec · réessayer'}[player.phase]||unitCaption();
    let bar=host.querySelector('.mix-player');
    if(!bar){
      bar=document.createElement('section');bar.className='mix-player';bar.setAttribute('aria-label','Lecteur audio');
      host.append(bar);host.classList.add('has-player');
    }
    bar.classList.toggle('pulsing',player.phase==='playing');
    const same=bar.dataset.key===t.key;
    if(!same){
      bar.dataset.key=t.key;
      bar.innerHTML=`<div class="mix-row"><button class="mix-now" data-mix="open" aria-label="Agrandir le lecteur">${art(t.art)}<span><strong>${esc(t.title)}</strong><small></small></span></button><div class="transport"></div>${control('close','Fermer le lecteur','close')}</div>${scrub()}`;
      bind(bar);
    }
    bar.querySelector('small').textContent=status;
    bar.querySelector('.transport').innerHTML=controls();
    if(expanded)renderFull(t,status);
  }
  progress();
  if(expanded&&mode==='text')follow(t);
}
function collapse(){
  expanded=false;lyricKey='';frameKey='';
  const d=host?.querySelector('.mix-full');
  if(d){d.close();d.remove()}
  document.body.classList.remove('mix-expanded');
}
function renderFull(t,status){
  let d=host.querySelector('.mix-full');
  if(!d){
    d=document.createElement('dialog');d.className='mix-full';
    d.setAttribute('aria-label','Lecture en cours');
    d.oncancel=e=>{e.preventDefault();collapse()};
    host.append(d);document.body.classList.add('mix-expanded');d.showModal();
  }
  const key=t.key+mode;
  if(d.dataset.key!==key){
    d.dataset.key=key;lyricKey='';
    d.innerHTML=`<div class="deck">
    <header>${control('shrink','Réduire le lecteur','arrow')}<span>LECTURE EN COURS</span>${control('close','Arrêter la lecture','close')}</header>
    <div class="view-picker"><button data-mix="cover" aria-pressed="${mode==='cover'}">Pochette</button><button data-mix="text" aria-pressed="${mode==='text'}">${quran(t)?'Versets':'Texte'}</button></div>
    <div class="deck-stage">${mode==='cover'?art(t.art):`<div class="mix-lines ${quran(t)?'mix-ayat':''}" lang="ar" dir="rtl">${t.units.map((u,k)=>`<button data-mix="line" data-i="${k}">${esc(u.text)}</button>`).join('')}</div>`}</div>
    <div class="deck-meta"><strong>${esc(t.title)}</strong><small>${quran(t)?voices[voice]+' · ':''}${subtitle(t)}</small><span></span></div>
    ${scrub()}<div class="transport"></div></div>`;
    bind(d);
    const lines=d.querySelector('.mix-ayat');
    if(lines)void renderVerses(lines,t.units,()=>{
      if(lines.isConnected)centerLine(lines,true);
    });
  }
  d.classList.toggle('pulsing',player.phase==='playing');
  d.querySelector('.deck-meta span').textContent=status;
  d.querySelector('.transport').innerHTML=controls();
}
function centerLine(lines,instant=false){
  const row=lines.querySelector('.now');
  if(!row)return;
  const top=row.offsetTop-Math.max(0,(lines.clientHeight-row.offsetHeight)/2);
  const skip=instant||Math.abs(top-lines.scrollTop)>lines.clientHeight||document.documentElement.hasAttribute('data-calm');
  lines.scrollTo({top,behavior:skip?'instant':'smooth'});
}
function follow(t){
  const unit=t.units[player.index];
  if(intro()){
    if(lyricKey!=='intro'){
      const lines=host.querySelector('.mix-lines');
      lines.querySelector('.now')?.classList.remove('now');
      lines.scrollTop=0;
      lyricKey='intro';
    }
    return;
  }
  if(lyricKey===unit.id)return;
  lyricKey=unit.id;
  const lines=host.querySelector('.mix-lines');
  lines.querySelector('.now')?.classList.remove('now');
  lines.children[player.index].classList.add('now');
  centerLine(lines);
}
function start(items,i,unit=0){
  if(!items[i])return;
  queue=items;cursor=i;
  frameKey='';lyricKey='';
  player.start(items[i],voice,unit);
}
function downloadState(){
  const b=host.querySelector('[data-mix=save]');
  if(!b)return;
  b.disabled=!!download?.busy;
  const matches=download?.voice===voice && download.selection===selectionKey();
  b.innerHTML=glyph(matches&&download.done?'check':'save');
  host.querySelector('.mix-status').textContent=matches||download?.busy?download.message:'';
}
const selectionKey=()=>activeList.map(t=>t.key+'@'+ranges(t.units)).join('|');
async function cache(){
  if(download?.busy)return;
  const state=download={voice,selection:selectionKey(),busy:true,message:'Préparation…'};
  downloadState();
  try{
    for(const t of activeList){
      await api.download(t.corpus,t.recording?[{audio:t.recording.file}]:t.units,state.voice,(i,n)=>{
        state.message=t.title+' · '+i+' / '+n;downloadState();
      });
    }
    state.done=true;state.message='Disponible hors connexion';
  }catch{state.message='Téléchargement interrompu. Réessaie avec une connexion.'}
  finally{state.busy=false;downloadState()}
}
function handle(event){
  const b=event.target.closest('[data-mix]');
  if(!b)return;
  const i=Number(b.dataset.i);
  const word=event.target.closest('.mix-ayat [data-position]');
  if(word && playWord && b.dataset.mix==='line'){
    if(playing())player.toggle();
    return playWord(track().units[i].id,Number(word.dataset.position));
  }
  stopWord?.();
  switch(b.dataset.mix){
    case 'tab':
      tab=b.dataset.key;host.querySelector('#mix').innerHTML=list();wireList();
      if(!document.documentElement.hasAttribute('data-calm'))host.querySelectorAll('.mix-group').forEach((row,n)=>{
        if(n<7)row.animate?.([{translate:'0 12px',opacity:.2},{translate:'0 0',opacity:1}],{duration:320,delay:n*38,fill:'backwards'});
      });break;
    case 'expand':{
      const panel=document.getElementById(b.getAttribute('aria-controls'));
      panel.hidden=!panel.hidden;b.setAttribute('aria-expanded',String(!panel.hidden));break;
    }
    case 'start':expanded=true;return start(activeList,i);
    case 'verse':expanded=true;return start(activeList,Number(b.dataset.row),i);
    case 'line':{
      const cut=track().recording?.cuts[i];
      return player.jump(i,cut?cut.lyric-cut.start:0);
    }
    case 'all':return start(activeList,0);
    case 'prev':return start(queue,cursor-1);
    case 'next':return start(queue,cursor+1);
    case 'save':return cache();
    case 'close':closeMix();highlight();break;
    case 'toggle':player.toggle();break;
    case 'open':expanded=true;renderPlayer(true);break;
    case 'shrink':collapse();break;
    case 'cover':case 'text':mode=b.dataset.mix;renderPlayer(true);break;
  }
}
function wireList(){
  const mix=host.querySelector('#mix');
  if(!mix)return;
  mix.onclick=handle;
  const select=mix.querySelector('select');
  if(select)select.onchange=e=>{
    voice=e.target.value;
    if(track()&&quran(track()))player.start(track(),voice,player.index,!playing());
    downloadState();
  };
  highlight();downloadState();
}
let playWord,stopWord;
export function mountMix(root,audio,pronounce,cancel){
  playWord=pronounce;stopWord=cancel;
  host=root;api=audio;
  player??=new MixAudio(()=>renderPlayer(),()=>{if(cursor+1<queue.length)start(queue,cursor+1)});
  wireList();
  renderPlayer(true);
}
const plural=n=>n+' verset'+(n!==1?'s':'');
