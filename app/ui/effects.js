// Only the interface makes sound. The planner never waits for an animation.
const preference = matchMedia('(prefers-reduced-motion: reduce)');
let context;
let settings = {};
const reduced = () => preference.matches || settings.reduceMotion;
function configure(next) {
  settings = next;
  document.documentElement.toggleAttribute('data-calm', Boolean(reduced()));
}
preference.addEventListener('change', () => configure(settings));

function quiet() {
  context?.close().catch(()=>{});
  context = undefined;
}
function chime(notes) {
  if (!window.AudioContext || settings.chimes === false || document.hidden ||
      document.querySelector('.recording,.reading,#mix')) return;
  try {
    context ??= new AudioContext();
    context.resume().catch(()=>{});
    notes.forEach((frequency,i)=>{
      const tone=context.createOscillator(), gain=context.createGain(), t=context.currentTime+i*.095;
      tone.frequency.value=frequency;
      gain.gain.setValueAtTime(0,t);
      gain.gain.linearRampToValueAtTime(.0012*(settings.chimeVolume ?? 45),t+.015);
      gain.gain.exponentialRampToValueAtTime(.0001,t+.35);
      tone.connect(gain).connect(context.destination);
      tone.start(t); tone.stop(t+.37);
    });
  } catch { quiet(); }
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)quiet()});

export function effectSettings(prefs) {
  return `<section class="card form-card effects"><h2>Animations et sons</h2>
  <label><input type="checkbox" data-effect="chimes" ${prefs.chimes!==false?'checked':''}> Sons de réussite</label>
  <label>Volume des effets<input type="range" min="0" max="100" data-effect="chimeVolume" value="${Number(prefs.chimeVolume??45)}"></label>
  <label><input type="checkbox" data-effect="reduceMotion" ${prefs.reduceMotion?'checked':''}> Réduire les animations</label>
  <button type="button" class="btn secondary" data-preview>Essayer la célébration</button></section>`;
}
function change(input,prefs) {
  const key=input.dataset.effect;
  if (!['chimes','chimeVolume','reduceMotion'].includes(key)) return;
  prefs[key]=input.type==='range'?input.valueAsNumber:input.checked;
  configure(prefs);
  quiet();
  if(key==='reduceMotion' && reduced()) {
    document.querySelectorAll('#app *, .sakina-spark').forEach(el=>el.getAnimations?.().forEach(a=>a.cancel()));
  }
  if (key!=='reduceMotion') chime([523,659]);
}
function celebrate(root) {
  if(!root.querySelector('.view-home,.effects'))return;
  root.querySelector('.celebration')?.remove();
  const banner=document.createElement('div');
  banner.className='celebration';
  banner.setAttribute('role','status');
  banner.innerHTML='<img src="ui/lantern.svg" alt=""><strong>'+ (root.querySelector('.effects')?'Aperçu de la lanterne':'Objectif atteint !')+'</strong>';
  root.append(banner);
  if(!reduced()){
    for(let i=0;i<16;i++){
      const spark=document.createElement('i'), angle=i*Math.PI/8;
      banner.append(spark);
      spark.animate([{opacity:0},{opacity:1,offset:.25},{opacity:0,transform:'translate('+(135*Math.cos(angle))+'px,'+(115*Math.sin(angle))+'px) scale(.4)'}],{duration:780+i%3*120,easing:'ease-out'});
    }
  }
  chime([523,659,784,1046]);
  setTimeout(()=>banner.remove(),1650);
}
// Motion is decorative. Never delay input or keep a screen alive to finish a transition.
const spring='cubic-bezier(.19,1.44,.35,1)';
let observer, lastStep, lastTab, lastActive;
function pop(el,delay=0){
  el?.animate([{scale:'.72',rotate:'-9deg'},{scale:'1.16',rotate:'5deg',offset:.58},{scale:'1',rotate:'0deg'}],
    {duration:390,delay,easing:'ease-out'});
}
function cascade(elements){
  let index=0;
  for(const node of elements){
    node.animate([{opacity:.25,translate:'0 15px',scale:'.966'},{opacity:1,translate:'0 0',scale:'1'}],
      {duration:380,delay:Math.min(index++,6)*36,fill:'backwards',easing:'cubic-bezier(.2,.85,.29,1.14)'});
  }
}
function revealRows(root){
  observer?.disconnect();
  if(!window.IntersectionObserver)return;
  observer=new IntersectionObserver(entries=>{
    const visible=entries.filter(e=>e.isIntersecting);
    visible.forEach(({target})=>{
      observer.unobserve(target);
      if(target.classList.contains('surah-tile'))target.classList.add('tile-arrived');
    });
    if(!reduced())cascade(visible.map(e=>e.target));
  },{threshold:.08});
  root.querySelectorAll('.section-row,.surah-tile,.mix-group,.badge-grid > *, .qa-choice-list > button')
    .forEach(row=>observer.observe(row));
}
function bursts(button){
  const r=button.getBoundingClientRect();
  if(!r.width)return;
  const layer=button.closest('dialog')||document.body;
  const origin=layer===document.body?{left:0,top:0}:layer.getBoundingClientRect();
  for(let i=0;i<7;i++){
    const star=document.createElement('i');
    star.className='sakina-spark';
    star.setAttribute('aria-hidden','true');
    star.style.left=(r.left-origin.left+r.width/2)+'px';
    star.style.top=(r.top-origin.top+r.height/2)+'px';
    star.style.background=['#ffbf2c','#8f75ff','#1ccf9a','#59bfff'][i%4];
    layer.append(star);
    const a=(i/7)*Math.PI*2;
    const x=Math.cos(a)*(Math.min(96,r.width*.45)+22),y=Math.sin(a)*(r.height*.55+22);
    const anim=star.animate([{opacity:0,transform:'scale(.2)'},{opacity:1,offset:.27},
      {opacity:0,transform:'translate('+x+'px,'+y+'px) rotate(120deg) scale(.4)'}],
      {duration:480+i*14,easing:'cubic-bezier(.14,.68,.24,1)'});
    anim.onfinish=anim.oncancel=()=>star.remove();
  }
}
document.addEventListener('click',event=>{
  const b=event.target.closest?.('#app button:not(:disabled)');
  if(!b||reduced()||!b.animate)return;
  if(b.matches('.btn.primary,.goal-orb,.goal-go,[data-mix=all],[data-mix=save],.guide-choice,.nav button,.reader-hud .portion-validate'))bursts(b);
  if(b.matches('.reveal-tool'))pop(b.querySelector('svg'));
  if(!b.closest('.mix-lines,.quran-verse-scroll,.reading'))pop(b.querySelector('.icon,.surah-number,.mix-indicator'));
},true);
function enter(root,changed,previous,view) {
  observer?.disconnect();
  if(view==='reader'||view==='mix')quiet();
  const preview=root.querySelector('[data-preview]');
  if(preview) preview.onclick=()=>celebrate(root);
  if(reduced()||!Element.prototype.animate)return;
  const step=root.querySelector('.program-guide h1,.book-study h1,.wizard-shell h1')?.textContent;
  const tab=root.querySelector('.seg [aria-pressed=true],.map-tab.selected')?.textContent;
  const active=root.querySelector('.nav [aria-current]');
  if(changed || step!==lastStep || tab!==lastTab){
    if(view!=='reader'){
      if(changed)pop(root.querySelector('.app-brand img'));
      if(step && step!==lastStep){
        const content=root.querySelector('.guide-content:not(.guide-content-mushaf)');
        content?.animate([{opacity:.45,translate:'12px 0'},{opacity:1,translate:'0 0'}],{duration:260,easing:'ease-out'});
      }
      revealRows(root);
      cascade(root.querySelectorAll('.goal-label,.stat-chip,.guide-choice,.page-jump,.map-tabs,.map-legend-line,.view-mix header,.mix-filters,.mix-heading'));
      pop(root.querySelector('.goal-ring,.welcome .start,.program-guide footer .primary,.mix-heading small'),90);
    }
    if(active && lastActive!=null && lastActive!==active.dataset.view){
      const old=[...root.querySelectorAll('.nav button')].find(b=>b.dataset.view===lastActive);
      if(old){
        const dx=old.getBoundingClientRect().left-active.getBoundingClientRect().left;
        active.animate([{translate:Math.sign(dx)*10+'px 0',scale:'.82'},{translate:'0 0',scale:'1'}],{duration:360,easing:spring});
      }
    }
    if(view==='reader')pop(root.querySelector('.reader-hud-bottom .primary,.reader-hud .portion-validate'));
  }
  lastActive=active?.dataset.view;
  lastStep=step;lastTab=tab;
  if(changed && view!=='reader'){
    const cards=root.querySelectorAll('.app-screen > :is(.card,.home-hello,.page-title,.seg,.search,.mix-link),.program-guide main');
    [...cards].slice(0,6).forEach((card,i)=>card.animate(
      [{opacity:.2,transform:'translateY(10px)'},{opacity:1,transform:'none'}],
      {duration:240,delay:i*32,fill:'backwards',easing:'cubic-bezier(.16,1,.3,1)'}));
    root.querySelector('.nav [aria-current] .icon')?.animate(
      [{transform:'scale(.85)'},{transform:'scale(1.14)'},{transform:'none'}],{duration:270});
  }
  root.querySelectorAll('.progress').forEach((el,i)=>{
    const bar=el.querySelector('i'), from=previous.get(el.getAttribute('aria-label')||String(i)) || '0%';
    if(bar && from!==bar.style.width)bar.animate([{width:from},{width:bar.style.width}],{duration:350,easing:'ease-out'});
  });
}
export const effects={enter,change,celebrate,configure,quiet,success:()=>chime([523,784])};
