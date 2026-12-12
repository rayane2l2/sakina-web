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
function enter(root,changed,previous,view) {
  if(view==='reader'||view==='mix')quiet();
  const preview=root.querySelector('[data-preview]');
  if(preview) preview.onclick=()=>celebrate(root);
  if(reduced()||!Element.prototype.animate)return;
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
