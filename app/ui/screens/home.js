import {button} from '../components/base.js';
import {statsRow,dailyGoalHTML} from '../today-view.js';
import {welcome} from './welcome.js';
import {corpusName} from '../../domain/matn-corpus.js';

export function homeScreen({
  programs,hasBooks,first,candidates,play,items,icon,esc,corpora,
  questionSummary,dailySummary,dailyTimeLabel,actionAttrs,
  finishSurahOffer,canContinueToday
}) {
  if(!programs.length && !hasBooks)return welcome(greeting(),icon);
  const main = first
    ? `<section class="card today-card"><span class="tag">MA SÉANCE · ${first.kind === "book" ? "QUESTIONS-RÉPONSES" : esc(corpusName(corpora[first.programme.corpus]))}</span><h2>${esc(first.name)}</h2><p class="small muted">${first.kind === "book" ? questionSummary(first.review, first.fresh, first.waitingUntil) : `${esc(dailySummary(first.programme))}`}</p>${first.kind === "memo" ? dailyTimeLabel(first.programme) : ""}<button class="btn primary block" ${actionAttrs(first)}>${first.resume ? "Reprendre ma séance" : "Commencer ma séance"} ${icon("arrow")}</button></section>`
    : `<section class="card today-card"><h2>C’est tout pour aujourd’hui.</h2>
      ${button("Mes programmes","nav","secondary block",'data-view="programs"')}</section>`;
  const bonus = programs.flatMap(program => {
    const offer = finishSurahOffer(program);
    if (!offer) {
      if (!canContinueToday(program)) return [];
      return [`<section class="card"><h2>${esc(program.name)}</h2><p>Séance du jour terminée.</p>
        ${button("Continuer aujourd’hui", "start-extra-lesson", "secondary block", `data-id="${esc(program.id)}"`)}</section>`];
    }
    const count = offer.ids.length;
    return [`<section class="card"><h2>Terminer ${esc(offer.surah.name)}</h2>
      <p>${count} verset${count > 1 ? "s" : ""} à apprendre</p>
      ${button("Voir les derniers versets", "offer-surah-ending", "secondary block", `data-id="${esc(program.id)}"`)}</section>`];
  }).join("");

  const today = play.progress.total
    ? dailyGoalHTML({ progress: play.progress, items: items, streak: play.streak }, esc, icon)
    : first || !bonus ? main : "";
  const others = play.progress.total ? [] : candidates.slice(1);
  return `${homeHello(play)}${statsRow(play, icon)}${today}${play.progress.total ? "" : bonus}<div class="daily-other">${others
    .map(
      (p) =>
        `<button class="review-row" ${actionAttrs(p)}>${icon("book")}<span>${esc(p.name)}</span>${icon("arrow")}</button>`,
    )
    .join("")}</div>`;
}
function greeting() {
  const hour = new Date().getHours(),
    hello = hour < 5 ? "Bonne nuit" : hour < 12 ? "Bonjour" : hour < 18 ? "Bon après-midi" : "Bonsoir";
  return hello;
}
function homeHello(play) {
  const hello=greeting();
  const line = play.progress.complete
      ? "Bravo, ta journée est faite."
      : "Ta séance t’attend.";
  return `<header class="home-hello"><p>${hello}</p><h1>${line}</h1></header>`;
}
