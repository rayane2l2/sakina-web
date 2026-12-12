import { createDeadline, deadlineSummary, formatDeadline, memoDeadlineWork, requireDeadlineCapacity } from '../domain/deadline-plan.js';
import { corpusName } from '../domain/matn-corpus.js';
import {importRecent} from '../domain/prior-learning.js';
import {mountMushaf, updateMushafLearning} from './mushaf-view.js';
import {learningWords} from '../js/mushaf-learning.js';
const E=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function quranWholeVerseSizes(units,index,measure){const sizes=Object.fromEntries(units.map(u=>[u.id,0]));for(const page of index)for(const line of page.lines){const counts=new Map();for(const w of line.words){const id=`${w.s}:${w.a}`;counts.set(id,(counts.get(id)||0)+1);}for(const [id,n] of counts)if(id in sizes)sizes[id]+=n/line.words.length/(measure==='page'?page.lines.length:1);}return sizes;}
export function createProgramWizard({corpora,index,M,today,onSave,onBooks,onExit,refresh,resolve,onWord}){
 let d=null,step=0,picker=null,editing=null,verseDraft=null;
 const all=c=>corpora[c].sections.flatMap(s=>s.units),choice=(text,action,attrs='',detail='')=>`<button type="button" class="guide-choice" data-guide="${action}" ${attrs}><span><strong>${E(text)}</strong>${detail?`<small>${E(detail)}</small>`:''}</span><span aria-hidden="true">›</span></button>`;
 const yesNo=(key,yes,no)=>`<div class="guide-row guide-yes-no">${[[true,yes],[false,no]].map(([value,title])=>`<button type="button" class="guide-choice ${d[key]===value?'selected':''}" data-guide="${key==='partial'?'partial':'known'}" data-value="${value?'yes':'no'}" aria-pressed="${d[key]===value}"><strong>${E(title)}</strong><span aria-hidden="true">${d[key]===value?'✓':'○'}</span></button>`).join('')}</div>`;
 const label=id=>corpora.quran.sections.find(s=>s.id===String(id))?.name||'';
 function reset(program=null){editing=program;step=0;picker=null;verseDraft=null;d={corpus:program?.corpus||'quran',single:false,sections:program?.selectionRows?.map(r=>r.section)||[],mastered:[],recent:[],known:null,ranges:[{from:1,to:44}],partial:null,partialSurah:null,partialEnd:0,measure:program?.memo.measure||'ayah',pace:program?.memo.pace||2,name:program?.name||'',goalMode:program?.goal?'date':'regular',goalDate:program?.goal?.date||'',repeat:program?.memo.repeat||5,group:program?.memo.group||2};if(program)step=program.corpus==='quran'?5:3;}
 function steps(){
  if(d.corpus!=='quran')return ['type','text','known','rhythm','summary'];
  return d.single
   ? ['type','target','single-progress','rhythm','summary']
   : ['type','target','partial','recent','mastered','rhythm','summary'];
 }
 function chooseTarget(ids,single){
  if(Boolean(d.single)!==single || (single&&d.sections[0]!==ids[0])){
   Object.assign(d,{partial:null,partialSurah:null,partialEnd:0,recent:[],mastered:[]});
  }
  d.single=single;
  d.sections=ids;
  picker=null;
  step++;
 }
 function rangeUnits(){const units=all(d.corpus);return units.filter(u=>d.ranges.some(r=>u.n>=r.from&&u.n<=r.to));}
 function selected(){if(editing)return editing.memo.units.map(id=>resolve(d.corpus,id)).filter(Boolean);if(d.corpus!=='quran')return all(d.corpus);const sections=new Set([...d.sections,...d.mastered,...d.recent,...(d.partial?[d.partialSurah]:[])]);return corpora.quran.sections.filter(s=>sections.has(s.id)).flatMap(s=>s.units);}
 function bucket(key,title,detail){return `<h1>${title}</h1><p class="muted">${detail}</p>${choice(d[key].length?`${d[key].length} sourates sélectionnées`:'Choisir les sourates','picker',`data-key="${key}"`)}<div class="guide-chips">${d[key].map(id=>`<button type="button" data-guide="remove" data-key="${key}" data-id="${id}">${E(label(id))} ×</button>`).join('')}</div><p class="guide-note">${key==='mastered'?'Des rappels espacés pour entretenir les acquis.':'Des révisions rapprochées pour consolider.'}</p>`;}
 function pickerPage(){
  if(picker==='partialVerse')return `<h1>Jusqu’où connais-tu cette sourate ?</h1><p class="guide-mushaf-instruction">Touche le dernier verset que tu connais.</p><div id="reader-stage" class="reader-stage guide-mushaf"><label class="word-preview-toggle"><input type="checkbox" id="preview-words"> Écouter les mots</label><div id="printed-mushaf"></div></div><label>Dernier verset<input id="guide-verse-number" type="number" min="1" max="${partialSection().units.length}" inputmode="numeric" value="${verseDraft.end||''}"></label>`;
  if(picker==='range')return `<h1>Les passages déjà appris</h1>${rangeUnits().map(u=>`<section class="guide-range"><p class="guide-arabic" dir="rtl">${E(u.text)}</p><small>${E(corpora[d.corpus].unit)} ${u.n}</small></section>`).join('')}`;
  const single=picker==='partialSurah'||picker==='singleTarget';
  return `<h1>Choisir ${single?'une sourate':'les sourates'}</h1><input type="search" class="guide-search" data-guide-search placeholder="Rechercher une sourate" aria-label="Rechercher une sourate">${!single?`<div class="guide-row"><button type="button" class="btn secondary" data-guide="amma">Tout Juz ‘Amma</button><button type="button" class="btn text" data-guide="clear">Tout retirer</button></div>`:''}<div class="guide-list">${corpora.quran.sections.map(s=>single?choice(s.name,picker==='singleTarget'?'single-select':'partial-select',`data-id="${s.id}" data-search-name="${E((s.name+' '+(s.ar||'')+' '+s.id).toLowerCase())}"`,`${s.units.length} versets`):`<label data-search-name="${E(s.name.toLowerCase())}"><input type="checkbox" data-guide-check="${s.id}" ${d[picker].includes(s.id)?'checked':''}><span>${E(s.name)}<small>${s.units.length} versets</small></span></label>`).join('')}</div>`;}
 function partialSection(){return corpora.quran.sections.find(s=>s.id===verseDraft.sid);}
 function updateVerseDraft(value, syncInput=false){
  const units=partialSection().units;
  const end=Number.isInteger(value)&&value>=1&&value<=units.length?value:0;
  verseDraft={...verseDraft,end};
  updateMushafLearning(learningWords(units.slice(0,end),[],[]),false);
  const confirm=document.querySelector('[data-guide="confirm-verse"]');
  if(confirm){confirm.disabled=!end;confirm.textContent=end?'Confirmer jusqu’au verset '+end:'Confirmer le passage';}
  const field=document.querySelector('#guide-verse-number');
  if(syncInput&&field)field.value=end||'';
 }
 function mountPicker(){
  if(picker!=='partialVerse')return;
  const units=partialSection().units;
  void mountMushaf({
   units,onWord,selection:true,fullPage:true,
   pageNumbers:[...new Set(units.flatMap(u=>u.pages||[u.page]))],
   initialPage:units[verseDraft.end-1]?.pages?.[0]||units[verseDraft.end-1]?.page||units[0].pages?.[0]||units[0].page,
   learning:learningWords(units.slice(0,verseDraft.end),[],[]),
   onVerse:id=>updateVerseDraft(Number(id.split(':')[1]),true),
  });
 }
 function goalCount() {
  if (editing) {
   const {pending,learnedToday}=memoDeadlineWork(editing.memo,today());
   return pending.length+learnedToday;
  }
  const knownRanges=d.corpus==='quran'||!d.known?new Set():new Set(rangeUnits().map(u=>u.id));
  return selected().filter(u=>{
   if(d.corpus!=='quran')return !knownRanges.has(u.id);
   const id=u.id.split(':')[0];
   return !d.mastered.includes(id)&&!d.recent.includes(id)&&!(d.partial&&id===d.partialSurah&&u.n<=d.partialEnd);
  }).length;
 }
 function goalFor(count=goalCount()) {
  if(d.goalMode!=='date')return undefined;
  if(editing?.goal?.date===d.goalDate)return editing.goal;
  const goal=createDeadline(d.goalDate,today(),count);
  requireDeadlineCapacity(goal,100);
  return goal;
 }
 function timingChoices() {
  return '<div class="seg deadline-modes" aria-label="Planification">'+[['regular','Rythme régulier'],['date','Date d’objectif']].map(([value,label])=>
   `<button type="button" class="btn ${d.goalMode===value?'selected':''}" data-guide="goal-mode" data-value="${value}" aria-pressed="${d.goalMode===value}">${label}</button>`).join('')+'</div>';
 }
 function goalFields() {
  let detail='';
  if(d.goalDate)try {const goal=goalFor();detail=deadlineSummary(goal,goalCount(),corpora[d.corpus].unit,100);} catch(e){detail=e.message;}
  return `<label>Date de l’examen ou de l’objectif<input type="date" data-guide-field="goalDate" value="${E(d.goalDate)}"></label>${detail?`<p class="guide-note" role="status">${E(detail)}</p>`:''}`;
 }
 function body(){switch(steps()[step]){
 case 'type':{const hadiths=Object.values(corpora).filter(c=>c.unit==='hadith');return `<h1>Que veux-tu apprendre ?</h1>${choice('Le Coran','type','data-corpus="quran"','Sourates et versets')}${choice('Un matan','type','data-corpus="matn"','Un texte à mémoriser')}${hadiths.length?choice('Un recueil de hadiths','type',`data-corpus="${hadiths[0].id}"`,'Texte et audio'):''}${choice('Un livre','books','','Questions et réponses')}`;}
 case 'text':{const hadith=corpora[d.corpus].unit==='hadith';return `<h1>${hadith?'Quel recueil veux-tu apprendre ?':'Quel matan veux-tu apprendre ?'}</h1>${Object.values(corpora).filter(c=>c.id!=='quran'&&(c.unit==='hadith')===hadith).map(c=>choice(corpusName(c),'text',`data-corpus="${c.id}"`)).join('')}`;}
 case 'mastered':return bucket('mastered','Quelles sourates maîtrises-tu bien ?','Celles que tu récites sans hésiter.');
 case 'recent':return bucket('recent','Quelles sourates veux-tu consolider ?','Celles que tu as apprises récemment.');
 case 'target':return `<h1>Quelles sourates veux-tu apprendre ?</h1>${choice('Une seule sourate','picker','data-key="singleTarget"')}${choice('Juz ‘Amma','preset','data-preset="amma"')}${choice('Al-Mulk','preset','data-preset="67"')}${choice('Al-Kahf','preset','data-preset="18"')}${choice('Plusieurs sourates','picker','data-key="sections"')}${!d.single&&d.sections.length?`<p class="guide-note">${d.sections.map(label).map(E).join(' · ')}</p>`:''}`;
 case 'single-progress':return `<h1>${E(label(d.sections[0]))}</h1>${choice(d.partial?`Modifier · versets 1 à ${d.partialEnd}`:'J’ai déjà appris quelques versets','single-progress-picker')}${d.partial?`<button type="button" class="btn text" data-guide="single-progress-clear">Recommencer au premier verset</button>`:''}<p class="guide-note">${goalCount()?`On commencera au verset ${d.partialEnd+1}.`:'Tu as sélectionné toute la sourate.'}</p>`;
 case 'partial':return `<h1>As-tu déjà commencé une sourate ?</h1>${yesNo('partial','Oui','Non')}${d.partial?choice(d.partialSurah?label(d.partialSurah)+', versets 1 à '+d.partialEnd:'Choisir une sourate','picker','data-key="partialSurah"'):''}`;
 case 'known':{const total=all(d.corpus).at(-1).n,unit=corpora[d.corpus].unit;return `<h1>Tu en connais déjà une partie ?</h1>${yesNo('known','Oui','Non, je commence')}${d.known?d.ranges.map((r,i)=>`<section class="guide-range"><div class="two-fields"><label>Du ${unit}<input type="number" min="1" max="${total}" value="${r.from}" data-range="${i}" data-edge="from" inputmode="numeric"></label><label>Au ${unit}<input type="number" min="1" max="${total}" value="${r.to}" data-range="${i}" data-edge="to" inputmode="numeric"></label></div><p class="guide-arabic" dir="rtl">${E(all(d.corpus).find(u=>u.n===r.to)?.text||'')}</p><small>${unit} ${r.to}</small></section>`).join('')+`<button type="button" class="btn secondary block" data-guide="preview-range">Voir les passages sélectionnés</button><button type="button" class="btn secondary" data-guide="range-add">+ Une autre partie</button>`:'<p class="guide-note">On commencera au début du texte.</p>'}`;}
 case 'rhythm':{if(d.goalMode==='date')return `<h1>Quand veux-tu être prêt ?</h1>${timingChoices()}${goalFields()}`;const unit=corpora[d.corpus].unit,opts=d.measure==='page'?[[.25,'¼ de page'],[1/3,'⅓ de page'],[.5,'½ page'],[1,'1 page']]:d.measure==='line'?[[1,'1 ligne'],[3,'3 lignes'],[5,'5 lignes'],[10,'10 lignes']]:[[1,`1 ${unit}`],[2,`2 ${unit}${unit==='vers'?'':'s'}`],[4,`4 ${unit}${unit==='vers'?'':'s'}`]];return `<h1>Quel rythme te conviendrait ?</h1>${timingChoices()}${d.corpus==='quran'?`<div class="guide-measures">${[['ayah','Versets'],['page','Portion de page'],['line','Lignes']].map(([id,t])=>`<button type="button" class="${d.measure===id?'selected':''}" data-guide="measure" data-value="${id}">${t}</button>`).join('')}</div>`:''}${opts.map(([n,t])=>`<button type="button" class="guide-choice ${Math.abs(n-d.pace)<.001?'selected':''}" data-guide="pace" data-value="${n}"><strong>${t} par jour</strong><span>${Math.abs(n-d.pace)<.001?'✓':'○'}</span></button>`).join('')}<label>Ou choisis ta quantité<input type="number" min="${d.measure==='page'?.25:1}" max="100" step="${d.measure==='page'?.25:1}" value="${d.pace}" data-guide-field="pace" inputmode="decimal"></label><p class="guide-note">${d.corpus==='quran'?'Toujours des versets entiers. Si la limite tombe au milieu d’un verset, on va jusqu’à sa fin.':'Tout l’acquis sera récité chaque jour, avant la nouvelle portion.'}</p>`;}
 case 'summary':return `<span class="guide-ready">✓</span><h1>Ton programme est prêt.</h1><label>Nom du programme<input maxlength="60" data-guide-field="name" value="${E(d.name||(d.single?label(d.sections[0]):corpora[d.corpus].name))}"></label><div class="guide-note"><strong>${!editing&&d.corpus==='quran'?'Aujourd’hui, place à l’apprentissage.':'D’abord les révisions.'}</strong><p>${d.single?`Début au verset ${d.partialEnd+1} · ${goalCount()} à apprendre`:d.corpus==='quran'?`${d.mastered.length} sourates maîtrisées · ${d.recent.length} à consolider${d.partial?' · '+E(label(d.partialSurah))+', versets 1 à '+d.partialEnd:''}`:d.known?d.ranges.map(r=>`${corpora[d.corpus].unit} ${r.from} à ${r.to}`).join(' · '):'Puis ta première portion.'}</p><strong>${!editing&&d.corpus==='quran'?'Les révisions commenceront demain.':'Ensuite, la nouvelle portion.'}</strong><p>${d.goalMode==='date'?`Objectif le ${E(formatDeadline(d.goalDate))}`:`${d.pace===1/3?'⅓':d.pace} ${d.measure==='page'?'page':d.measure==='line'?'ligne(s)':corpora[d.corpus].unit+'(s)'} par jour.`}</p></div>`;
 }}
 function render(){if(!d)reset();const pages=steps(),last=step===pages.length-1;
 const content=picker?pickerPage():body(), headingEnd=content.indexOf('</h1>')+5;
 return `<section class="program-guide"><header><button class="btn text" data-guide="back">‹ Retour</button><span>${picker?'Sélection':`${step+1} sur ${pages.length}`}</span></header><div class="progress"><i style="width:${100*(step+1)/pages.length}%"></i></div><main>${content.slice(0,headingEnd)}<div class="guide-content ${picker==='partialVerse'?'guide-content-mushaf':''}">${content.slice(headingEnd)}</div></main><footer>${picker==='partialVerse'?`<button class="btn primary block" data-guide="confirm-verse" ${verseDraft.end?'':'disabled'}>${verseDraft.end?'Confirmer jusqu’au verset '+verseDraft.end:'Confirmer le passage'}</button>`:picker==='singleTarget'||picker==='partialSurah'?'':picker?`<button class="btn primary block" data-guide="picker-done">Valider ma sélection</button>`:!['type','text','target'].includes(pages[step])?`<button class="btn primary block" data-guide="${last?'save':'next'}">${last?(editing?'Enregistrer':'Lancer ma première séance'):'Continuer →'}</button>`:''}</footer></section>`;}
 function validate(){if(steps()[step]==='single-progress'&&!goalCount())throw Error('Tu connais déjà toute cette sourate. Choisis une sourate à apprendre ou raccourcis la sélection.');if(['rhythm','summary'].includes(steps()[step])&&d.goalMode==='date')goalFor();if((steps()[step]==='known'&&d.known===null)||(steps()[step]==='partial'&&d.partial===null))throw Error('Choisis Oui ou Non pour continuer.');if(d.known&&d.corpus!=='quran'){const total=all(d.corpus).at(-1).n;if(d.ranges.some(r=>!Number.isInteger(r.from)||!Number.isInteger(r.to)||r.from<1||r.to<r.from||r.to>total))throw Error('Vérifie les limites des passages déjà appris.');}if(steps()[step]==='target'&&!d.sections.length)throw Error('Choisis au moins une sourate à apprendre.');if(steps()[step]==='partial'&&d.partial){if(!d.partialSurah)throw Error('Choisis la sourate et le dernier verset que tu connais.');const max=corpora.quran.sections.find(s=>s.id===d.partialSurah).units.length;if(!Number.isInteger(d.partialEnd)||d.partialEnd<1||d.partialEnd>max)throw Error('Vérifie le dernier verset déjà appris.');}if(!(d.pace>0&&d.pace<=100))throw Error('Choisis une quantité comprise entre 1 et 100.');}
 function save(){validate();let units=selected();if(!units.length)throw Error('Choisis au moins une sourate.');let memo;if(editing){if(editing.memo.units.some(id=>id.startsWith('p'))&&d.measure!==editing.memo.measure)throw Error('Pour changer la mesure de cet ancien programme, crée un nouveau programme avec des versets entiers.');memo=d.measure===editing.memo.measure?editing.memo:M.setMeasure(editing.memo,d.measure,d.corpus==='quran'&&d.measure!=='ayah'?quranWholeVerseSizes(units,index,d.measure):null);memo=M.setPace(memo,d.pace);}else{memo=M.create({units:units.map(u=>u.id),learn:units.map(u=>u.id),measure:d.measure,sizes:d.corpus==='quran'&&d.measure!=='ayah'?quranWholeVerseSizes(units,index,d.measure):null,pace:d.pace,repeat:d.repeat,group:d.group});if(d.corpus==='quran'){const mastered=units.filter(u=>d.mastered.includes(u.id.split(':')[0])).map(u=>u.id);memo=M.markKnown(memo,mastered,today());const recent=units.filter(u=>d.recent.includes(u.id.split(':')[0])||(d.partial&&u.id.split(':')[0]===d.partialSurah&&u.n<=d.partialEnd)).map(u=>u.id);memo=importRecent(memo,recent,today(),M);}else if(d.known)memo=importRecent(memo,rangeUnits().map(u=>u.id),today(),M);}
 const selectionRows=corpora[d.corpus].sections.filter(s=>units.some(u=>u.id.split(':')[0]===s.id)).map(s=>({section:s.id,whole:true}));const program={...editing,...(!editing?{createdOn:today(),...(d.corpus==='quran'?{reviewStartsOn:M.addDays(today(),1)}:{})}:{}),id:editing?.id||crypto.randomUUID(),corpus:d.corpus,sid:units[0].id.split(':')[0],name:d.name.trim()||(d.single?label(d.sections[0]):corpora[d.corpus].name),selectionRows:editing?.selectionRows||selectionRows,memo};
 const {pending,learnedToday}=memoDeadlineWork(memo,today());
 const goal=goalFor(pending.length+learnedToday);
 if(goal)program.goal=goal;else delete program.goal;onSave(program,!editing);}
 function action(el){const a=el.dataset.guide;if(!a)return false;if(a==='back'){if(picker==='partialVerse'){picker=d.single?null:'partialSurah';verseDraft=null;}else if(picker)picker=null;else if(step>0)step--;else onExit();}if(a==='type'){d.corpus=el.dataset.corpus==='matn'?'ibn-ashir':el.dataset.corpus;d.measure='ayah';d.known=null;d.partial=null;step++;}if(a==='books'){onBooks();return true;}if(a==='text'){d.corpus=el.dataset.corpus;d.ranges=[{from:1,to:Math.min(44,all(d.corpus).at(-1).n)}];step++;}if(a==='next'){validate();if(steps()[step]==='target')chooseTarget(d.sections,d.sections.length===1);else step++;}if(a==='preview-range'){validate();picker='range';}if(a==='picker')picker=el.dataset.key;if(a==='picker-done'){
 if(picker==='sections'&&d.sections.length)chooseTarget(d.sections,d.sections.length===1);
 else picker=null;
}if(a==='single-select')chooseTarget([el.dataset.id],true);if(a==='single-progress-picker'){verseDraft={sid:d.sections[0],end:d.partialEnd};picker='partialVerse';}if(a==='single-progress-clear'){Object.assign(d,{partial:false,partialSurah:null,partialEnd:0});}if(a==='partial-select'){verseDraft={sid:el.dataset.id,end:d.partialSurah===el.dataset.id?d.partialEnd:0};picker='partialVerse';}if(a==='confirm-verse'&&verseDraft?.end){d={...d,partial:true,partialSurah:verseDraft.sid,partialEnd:verseDraft.end};picker=null;verseDraft=null;}if(a==='partial'){d.partial=el.dataset.value==='yes';if(d.partial&&!d.partialSurah)picker='partialSurah';}if(a==='known')d.known=el.dataset.value==='yes';if(a==='range-add')d.ranges.push({from:1,to:1});if(a==='remove')d[el.dataset.key]=d[el.dataset.key].filter(x=>x!==el.dataset.id);if(a==='amma')d[picker]=corpora.quran.sections.filter(s=>+s.id>=78).map(s=>s.id);if(a==='clear')d[picker]=[];if(a==='preset'){const preset=el.dataset.preset;chooseTarget(preset==='amma'?corpora.quran.sections.filter(s=>+s.id>=78&&!d.mastered.includes(s.id)&&!d.recent.includes(s.id)).map(s=>s.id):[preset],preset!=='amma');}if(a==='measure'){d.measure=el.dataset.value;d.pace=d.measure==='page'?1/3:d.measure==='line'?3:2;}if(a==='pace')d.pace=Number(el.dataset.value);if(a==='goal-mode')d.goalMode=el.dataset.value;if(a==='save'){save();return true;}refresh();return true;}
 function input(el){if(el.id==='guide-verse-number'){updateVerseDraft(Number(el.value));return true;}if(el.dataset.guideField){d[el.dataset.guideField]=['name','goalDate'].includes(el.dataset.guideField)?el.value:Number(el.value);return true;}if(el.dataset.range!==undefined){d.ranges[Number(el.dataset.range)][el.dataset.edge]=Number(el.value);return true;}if(el.hasAttribute('data-guide-search')){const query=el.value.toLowerCase();el.closest('.program-guide').querySelectorAll('[data-search-name]').forEach(row=>row.hidden=!row.dataset.searchName.includes(query));return true;}return false;}
 function change(el){if(el.id==='guide-verse-number')return true;if(el.dataset.guideCheck){const id=el.dataset.guideCheck;d[picker]=el.checked?[...new Set([...d[picker],id])]:d[picker].filter(x=>x!==id);if(picker==='mastered')d.recent=d.recent.filter(x=>x!==id);if(picker==='recent')d.mastered=d.mastered.filter(x=>x!==id);return true;}if(input(el)){refresh();return true;}return false;}
 return {reset,render,action,input,change,mountPicker};
}
