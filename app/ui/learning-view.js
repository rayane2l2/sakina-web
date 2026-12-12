import {readingTabs,phoneticPendingHTML} from '../js/phonetic-view.js';
import { canRecite, canCompleteLesson } from "../domain/lesson-core.js";
import { listeningProgress } from "../js/listen-flow.js";
import { speedDialog, speedTrigger } from "./speed-control.js";

// Learning deliberately has its own small surface; review keeps its optional tools.
export function learningView(m, { button: b, icon, esc: e }) {
  const queue = listeningProgress(m.listened, m.listenGoal);
  const listening = m.phase === "listen",
    busy = ["loading", "listening", "finishing", "file"].includes(
      m.voice.status,
    );
  const ready = canRecite({
    listened: m.listened,
    goal: m.listenGoal,
    needsAudio: m.needsAudio,
  });
  const mastered = canCompleteLesson({
    listened: m.listened,
    goal: m.listenGoal,
    needsAudio: m.needsAudio,
    busy: busy || Boolean(m.playing),
  });
  const label = ({group:"Ensemble",link:"Liaison",test:"Test de mémoire"})[m.practiceKind] || "Nouveau";
  const heading = m.corpus==="quran" && m.rangeTitle ? m.rangeTitle : m.stepTitle;
  return `${studyHeader(m,b,e,{label,heading,progress:m.stepIndex+(listening ? .5 : 1)})}
 <main class="reader-stage learning-card ${m.matnPhonetic?'phonetic-reading':''} ${m.verseMode?'verse-reading-stage':''} ${m.mushaf ? "learning-mushaf" : ""}" id="reader-stage" ${m.mushaf ? 'tabindex="0" aria-label="Page du Coran"' : ""}>${m.matnPhonetic&&!m.phoneticAvailable ? phoneticPendingHTML() : m.verseMode ? m.verseHTML : m.mushaf ? '<div id="printed-mushaf"></div>' : `<div class="matn-page ${m.unitLabel === 'hadith' ? 'hadith-page' : ''} learning-page ${listening ? "lyric-mode" : ""}" dir="${m.matnPhonetic ? 'ltr' : 'rtl'}" lang="${m.matnPhonetic ? 'fr' : 'ar'}" ${m.unitLabel === 'hadith' ? 'tabindex="0" role="region" aria-label="Texte du hadith"' : ''}>${m.textHTML}</div>`}${m.mushaf && m.sheets > 1 ? `<span class="mushaf-page-position">${m.sheet + 1} / ${m.sheets}</span>` : ""}</main>
 ${!m.mushaf && !listening && m.sheets > 1 ? `<div class="learning-sheets">${b("‹", "sheet-previous", "text", `aria-label="Feuillet précédent" ${m.sheet === 0 ? "disabled" : ""}`)}<span>${m.sheet + 1} / ${m.sheets}</span>${b("›", "sheet-next", "text", `aria-label="Feuillet suivant" ${m.sheet >= m.sheets - 1 ? "disabled" : ""}`)}</div>` : ""}
 <footer class="learning-controls ${listening ? "listening-controls" : "reciting-controls"}">${
   listening
     ? `<div class="listen-bar ${m.hasAudio ? "" : "without-audio"}">
 ${m.hasAudio ? `${speedTrigger(m, b)}${b(m.audioRunning ? '<span class="stop-square"></span>' : icon("play"), m.audioRunning ? "stop-audio" : "lesson-listen", "learning-play", `aria-label="${m.audioRunning ? "Arrêter l’écoute" : "Écouter le passage"}"`)}${b(`<span class="listen-queue-label"><span id="listen-remaining" aria-live="polite" aria-label="${queue.remaining} écoutes restantes">${queue.remaining}</span> restantes</span><span class="listen-add" aria-hidden="true">+1</span>`, "add-listen", "listen-queue add-listen", `aria-label="Ajouter une écoute · ${queue.remaining} écoutes restantes"`)}` : '<span class="silent-study">Lecture</span>'}
 ${b("Réciter", "recite", "learning-next", 'aria-label="Passer à la récitation"')}
 </div>`
     : `<div class="learning-actions">${b(m.hidden ? "Voir le texte" : "Cacher le texte", m.hidden ? "show-text" : "hide-text", "learning-secondary")}${m.hasAudio ? b("Réécouter", "restart-step", "learning-secondary") : ""}</div>${b("Je maîtrise", "mastery-confirm", "learning-success", mastered ? "" : "disabled")}`
 }
 </footer>${speedDialog(m, b)}`;
}

// Learning, review and free reading share the same structure and tab sizes.
export function studyHeader(m,b,e,{label,heading,progress,eye="",menu=""}) {
  const quran=m.corpus==="quran";
  const tabs=readingTabs(quran ? m.readingMode||"mushaf" : m.matnPhonetic?"phonetic":"text",b,m.corpus);
  const count=m.stepCount||1;
  const pos=m.session ? `<span class="study-count">${m.stepIndex+1} / ${count}</span>` : "";
  return `<header class="study-top reader-head">
    <div class="study-row">${b("‹","close-reader","study-back",'aria-label="Retour"')}
      <div class="study-name"><span>${e(label)}</span><h1 dir="auto">${e(m.title)}</h1></div>${pos}${menu}
    </div>
    ${m.session ? `<div class="progress study-progress" role="progressbar" aria-label="Progression de la séance" aria-valuemin="0" aria-valuemax="${count}" aria-valuenow="${progress}"><i style="width:${100*progress/count}%"></i></div>` : ""}
    <div class="study-focus"><strong class="small">${e(heading)}</strong>${eye}</div>
    <div class="study-tabs" aria-label="${quran?'Mushaf et Phonétique':'Arabe et Phonétique'}">${tabs}</div>
  </header>`;
}
