import { deadlineQuota, formatDeadline, memoDeadlineWork } from './deadline-plan.js';
import { corpusName } from './matn-corpus.js';
import {boundedQuranPlan,completeQuranRotation,registerLongCompletion,seedLongSurahs,completionReview,QURAN_PLAN_VERSION} from './quran-plan.js';
import {matnTextHTML, matnUnitTextHTML, versePartsHTML} from './matn-format.js';
import {phoneticCorpus,phoneticUnit,unitPhonetic} from './transliteration.js';
import {createProgramWizard} from './program-wizard.js';
import { createOfflineStore } from "./offline-cache.js";
import { readingPlace } from "./review-continuation.js";
import { recitationReveal } from "./recitation-tracker.js";
import { wordVoice } from "./quran-audio-sync.js";
import {
  quranReadingMode,
  quranTextSize,
  pageVerseUnits,
  verseTokens,
  spokenVerseUnit,
  verseReadingHTML,
  verseBookPosition,
  mountVerseBook,
  QuranWordAudio,
} from "./quran-reading.js";
import { matnSequence, fullMatnAudio, matnLyrics, matnLibraryHTML } from "./matn-reading.js";
import {
  mergeReviewSteps,
  regroupRemainingReviews,
  reviewRecitationUnits,
  reviewRangeLabel,
} from "./review-flow.js";
import {
  reminderSettings,
  validateReminders,
  localDay,
} from "./reminders-core.js";
import { nativeReminders, createReminderService } from "./reminders-service.js";
import { remindersView } from "./reminders-view.js";
import { bindQuranPages, nextQuranPage } from "./quran-page-gesture.js";
import {
  programmeGroups,
  dailyCandidates,
  questionSummary,
} from "./programme-ux.js";
import {
  lessonMemory,
  rememberLesson,
  forgetLesson,
} from "./session-memory.js";
import { previousScreen } from "./navigation.js";
import {
  readSelectionFields,
  selectedProgramUnits,
  selectionFields,
} from "./program-selection.js";
import {
  firstDayPlan,
  orderedLessonSteps,
  lessonCheckpoint,
  reopenEarlyLesson,
  restoreLesson,
  confirmedLessonUnits,
  remainingSurahVerses,
  extraLessonUnits,
  quranLessonPortion,
} from "./daily-session.js";
import { createBooksUI } from "./books-ui.js";
import {
  applyKnowledgeRows,
  knowledgeGroups,
  defaultKnownRange,
  readKnownRanges,
  validateKnowledgeRows,
  priorLearningFields,
} from "./prior-learning.js";
import { brand } from "./brand.js";
import { bindSpeedControls, openSpeed } from "./speed-control.js";
import { hasUnitAudio } from "./matn-corpus.js";
import { ErrorStreak, SpeechAttempts } from "./recitation-feedback.js";
import { normalizeModel, modelLabel, modelPicker } from "./model-choice.js";
import { unitsFromAyah, wordKey } from "./page-core.js";
import { learningWords, playbackPage } from "./mushaf-learning.js";
import {
  listeningProgress,
  addListeningRound,
  followUnit,
} from "./listen-flow.js";
import { macroPlan, completeMacroReview } from "./macro-plan.js";
import { readingView } from "./reader-view.js";
import { circuitPlan, circuitOrder, maintenanceCycle, normalMaintenanceCycle } from "./revision-circuits.js";
import { PAGE_REVIEW as reviewRules } from "./revision-settings.js";
import { fitCircuitBudget, forecastReview, pageMinutes, returnStatus, revisionAdvice, reviewMinutes } from "./revision-support.js";
import { circuitMatnPlan, milestonePlan, rateMatnPortion, solidityGrid, weeklyPractice } from "./revision-practice.js";
import { eligibleMaintenancePages } from "./recitation-validation.js";
import { pageCoverage, migratePageState, addLearnedPages, commitPageReviews, PAGE_RATINGS, seedProgrammeReview, startReviewCircuits, masteryRating } from "./page-review.js";
import {
  learningTargets,
  listeningGoal,
  canRecite,
  canCompleteLesson,
  recognitionAvailable,
  textSheets,
} from "./lesson-core.js";
import {
  mountMushaf,
  redrawMushaf,
  centerMushafVerse,
  updateMushaf,
  updateMushafLearning,
  updateMushafPlayback,
} from "./mushaf-view.js";
import {
  StableMistakes,
  unlockSound,
  mistakeSound,
  setSound,
} from "./sounds.js";
import {
  loadData,
  corpora,
  phonetics,
  section,
  findUnit,
  sectionLabel,
  pageSizes,
  pageIndex,
  pageUnits,
  quranMacroIndex,
  tajweedData,
} from "./data.js";
import { load, save, day, validateBackup } from "./storage.js";
import { wordsStatus } from "./alignment.js";
import { PLAYBACK_SPEEDS, speedLabel } from "./playback-speed.js";
import { AlignmentClient } from "./alignment-client.js";
import { wordHidden } from "./word-display.js";
import { Recognition } from "./recognition.js";
import * as audio from "./audio.js";
import {
  starsFor,
  updateDailyGoal,
  goalProgress,
  updateStreak,
  currentStreak,
  knownAyahs,
  pageStates,
  quranMap,
  badges,
  memoStatus,
  mapSections,
} from "./gamification.js";
import { statsRow, dailyGoalHTML, quranMapHTML, drawGoalPath } from "./today-view.js";
let freeReadingSaveTimer;
let retryFrontierKey = null;
const mistakes = new StableMistakes(),
  retryMistakes = new StableMistakes(),
  errorStreak = new ErrorStreak(),
  speechAttempts = new SpeechAttempts();
const alignment = new AlignmentClient();
const M = window.MEMO,
  root = document.querySelector("#app");
const esc = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const icons = {
  home: '<path d="M3.5 10.5 12 3l8.5 7.5v8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/><path d="M9 20.5v-6a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v6"/>',
  book: '<path d="M12 5C9 3 5 3 2 4v15c4-1 7 0 10 2 3-2 6-3 10-2V4c-3-1-7-1-10 1zm0 0v16"/>',
  layers: '<path d="m12 3 10 6-10 6L2 9zm-9 11 9 5 9-5M3 18l9 5 9-5"/>',
  settings:
    '<path d="M4 5h16M4 12h16M4 19h16"/><circle cx="8" cy="5" r="2"/><circle cx="16" cy="12" r="2"/><circle cx="9" cy="19" r="2"/>',
  mic: '<rect x="8" y="2" width="8" height="13" rx="4"/><path d="M5 10v2a7 7 0 0 0 14 0v-2m-7 9v3m-4 0h8"/>',
  play: '<path d="m8 4 13 8-13 8z"/>',
  arrow: '<path d="M4 12h16m-6-6 6 6-6 6"/>',
  check: '<path d="m5 12 4 4L20 5"/>',
  map: '<path d="M3 6.5 9 4l6 2.5L21 4v13.5L15 20l-6-2.5L3 20zM9 4v13.5m6-11V20"/>',
  lamp: '<path d="M10 2.5h4M8 5h8l1.2 3H6.8zM7 8h10v10a2.5 2.5 0 0 1-2.5 2.5h-5A2.5 2.5 0 0 1 7 18z"/><path d="M12 11.5c1.4 1.6 2 2.7 2 3.6a2 2 0 1 1-4 0c0-.9.6-2 2-3.6z"/>',
  star: '<path d="m12 3 2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8z"/>',
  download: '<path d="M12 4v11m-4.5-4.5L12 15l4.5-4.5M5 19.5h14"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
};
const icon = (name, cls = "") =>
  `<svg class="icon ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name] || icons.book}</svg>`;
let db = load(),
  view = "home",
  finishSurahProgramId = null,
  libraryCorpus = "quran",
  search = "",
  reader = {
    corpus: "quran",
    sid: "1",
    page: 1,
    index: 0,
    hidden: false,
    reveal: false,
  },
  session = null,
  mapTab = "quran",
  recognition = new Recognition(db.settings.recognitionModel),
  voice = { status: "idle", text: "", final: false, result: null },
  playing = null,
  playingWord = null,
  playingPrintedWord = null,
  repeatNow = 0,
  installPrompt = null,
  offlineBusy = false,
  offlineReady = false,
  offlineDownloaded = 0,
  offlineReused = 0,
  offlineCount = 0,
  offlineTotal = 0;
const wordAudio = new QuranWordAudio();
audio.setSpeed(db.settings.playbackRate);
let reminders = null,
  reminderTimer = null,
  reminderBooted = false;
function queueReminders() {
  if (!reminderBooted || !reminders) return;
  clearTimeout(reminderTimer);
  reminderTimer = setTimeout(() => reminders.sync().catch(() => {}), 500);
}
const stateSave = () => {
  try {
    save(db);
    queueReminders();
  } catch {
    toast("Stockage plein : exporte une sauvegarde avant de continuer.");
  }
};
const books = createBooksUI({
  state: () => db,
  save: stateSave,
  toast: (text) => toast(text),
  open: () => {
    view = "books";
  },
  active: () => view === "books",
  currentView: () => view,
  returnTo: (target) => {
    view = target;
    render();
  },
  render: () => render(),
  beforeStudy: async () => {
    stopPlayback();
    await resetVoice();
    session = null;
  },
});
books.bind(root);
let toastTimer;
function toast(text) {
  const el = document.querySelector("#toast");
  el.textContent = text;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 4500);
}
const button = (label, action, cls = "", data = "") =>
  `<button class="btn ${cls}" data-action="${action}" ${data}>${label}</button>`;
const title = (label) =>
  `<header class="page-title"><h1>${label}</h1></header>`;
const masthead = () =>
  `<header class="masthead">${view !== "home" ? button("‹", "back", "app-back", 'aria-label="Retour au menu précédent"') : ""}${brand()}${offlineBadge()}${button(icon("settings"), "nav", "settings-link", 'data-view="settings" aria-label="Mon espace"')}</header>`;
// Small download icon with a circular progress ring, instead of the old "Préparation hors connexion" card.
const RING = 2 * Math.PI * 19;
const BADGE_VIEWS = ["home", "map", "library", "programs", "settings"];
const offlineShare = () => (offlineTotal ? Math.min(1, offlineCount / offlineTotal) : 0);
const offlineLabel = () =>
  offlineReady ? "Disponible hors connexion"
    : offlineBusy ? `Préparation hors connexion · ${Math.round(100 * offlineShare())} %`
      : "Préparer le mode hors connexion";
function offlineBadge() {
  const state = offlineReady ? "ready" : offlineBusy ? "busy" : "idle";
  const offset = (RING * (1 - (offlineReady ? 1 : offlineShare()))).toFixed(1);
  return `<button type="button" id="offline-badge" class="offline-badge ${state}" data-action="${offlineReady ? "offline-info" : "offline"}" aria-label="${offlineLabel()}" title="${offlineLabel()}">
    <svg class="offline-ring" viewBox="0 0 44 44" aria-hidden="true"><circle class="ring-bg" cx="22" cy="22" r="19"/><circle class="ring-fg" cx="22" cy="22" r="19" stroke-dasharray="${RING.toFixed(1)}" stroke-dashoffset="${offset}" transform="rotate(-90 22 22)"/></svg>
    ${icon(offlineReady ? "check" : "download")}</button>`;
}
function updateOfflineBadge() {
  const badge = document.querySelector("#offline-badge");
  if (!badge) return;
  badge.querySelector(".ring-fg")?.setAttribute("stroke-dashoffset", (RING * (1 - offlineShare())).toFixed(1));
  badge.setAttribute("aria-label", offlineLabel());
  badge.title = offlineLabel();
}
const planCache = new WeakMap();
function prog(p) {
  const date = day();
  if (p.endedEarlyOn === date) return programmePlan(p, date);
  const cached = planCache.get(p);
  if (cached?.date === date && cached.memo === p.memo && cached.pageState === p.pageState) return cached.value;
  const value = programmePlan(p, date);
  planCache.set(p, { date, value, memo:p.memo, pageState:p.pageState });
  return value;
}
function programmePlan(p, date) {
  if (p.endedEarlyOn === date) return { fresh: [], recent: [], revision: [] };
  const plan = firstDayPlan(p.corpus === "quran"
    ? quranCircuitPlan(p, date)
    : circuitMatnPlan(p,date,M,id=>findUnit(p.corpus,id)), p, date);
  let proposed = plan.fresh;
  if (p.goal) {
    const { pending, learnedToday } = memoDeadlineWork(p.memo, date);
    const quota = deadlineQuota(p.goal, date, pending.length, learnedToday);
    if (quota !== null) proposed = pending.slice(0, quota);
  }
  if (p.corpus !== "quran") return { ...plan, fresh: proposed };
  const fresh = p.finishedSurahLessonOn === date
    ? [] : quranLessonPortion(proposed, corpora.quran.sections);
  return { ...plan, fresh, endsAtSurahBoundary: fresh.length > 0 && fresh.length < proposed.length };
}
// Finished surahs go straight into maintenance: there is no "recite to someone" gate any more.
const pendingSurahs = () => new Set();

function quranCircuitPlan(programme, date) {
  const fresh = M.nextNew(programme.memo, date);
  if (programme.reviewStartsOn && date < programme.reviewStartsOn)
    return {fresh, recent:[], revision:[]};
  const coverage = pageCoverage(Object.keys(programme.memo.items), pageIndex, resolveQuran);
  const pending = pendingSurahs(programme);
  const eligibleWhole = id => !pending.has(id);
  const maintenance = eligibleMaintenancePages(coverage, pending, resolveQuran);
  const state = programme.pageState || {};
  const minutes = pageMinutes(state);
  const budget = reviewMinutes(db.settings.reviewMinutes);
  const returning = returnStatus(programme,date);
  const milestone = milestonePlan(programme,corpora.quran.sections,date,eligibleWhole);
  const normalCycle = normalMaintenanceCycle(maintenance.length);
  const maxCycle = maintenanceCycle(maintenance.length);
  const longerCycle = maxCycle > normalCycle ? maxCycle : null;
  const cycle = programme.milestones?.khatm && milestone?.key === "khatm" ? reviewRules.khatmCycle :
    programme.lightenRotation && longerCycle ? longerCycle : normalCycle;
  const circuits = circuitPlan(state, coverage, date, maintenance, cycle);
  const pageWeight = ({page,words}) => words.length / Math.max(1,pageIndex[page-1].lines.reduce((sum,line)=>sum+line.words.length,0));
  const limited = fitCircuitBudget(circuits,state,returning,date,minutes,budget,pageWeight);
  const scheduled = circuitOrder(limited, []).map(page => ({...page,cycle}));
  const advice = revisionAdvice(programme,date,limited.estimate,budget,new Set(maintenance.map(p=>p.page)));
  const planUnits = programme.memo.units;
  const pacePages = programme.memo.measure === "page" ? programme.memo.pace :
    (pageCoverage(planUnits,pageIndex,resolveQuran).length * programme.memo.pace / Math.max(1,planUnits.length));
  const forecast = forecastReview(pacePages,budget,minutes,pageIndex.length);
  let exerciseBudget = limited.remaining;
  const extras = returning ? [] : weeklyPractice(programme,maintenance,pageIndex,resolveQuran,date).filter(step => {
    const cost = step.exerciseKind === "random" ? reviewRules.randomMinutes : reviewRules.junctionSeconds / 60;
    if (exerciseBudget < cost) return false;
    exerciseBudget -= cost;
    return true;
  });
  const milestoneStep = milestone?.ids?.length && programme.milestones?.[milestone.key] && !returning &&
    programme.lastMilestoneOn !== date ? [{ids:milestone.ids,kind:"review",test:true,
      label:milestone.title,exerciseKind:"milestone",afterLearning:true}] : [];
  const completion = !returning && limited.remaining >= minutes
    ? completionReview(programme.memo, corpora.quran.sections, resolveQuran, eligibleWhole) : null;
  const monthly = completion || (!returning && limited.remaining >= minutes ? mergeReviewSteps(
    boundedQuranPlan(programme.memo, date, M, {
      sections:corpora.quran.sections, resolve:resolveQuran, onlyWhole:true, eligibleWhole,
    }).revision, reviewOptions(programme),
  )[0] : null);
  const monthlyCoverage = monthly ? pageCoverage(monthly.ids,pageIndex,resolveQuran) : [];
  const monthlyFits = monthlyCoverage.reduce((sum,p) => sum + minutes*pageWeight(p),0) <= limited.remaining;
  const monthlyReview = monthlyFits ? monthly : null;
  const monthlyWords = monthlyReview ? new Set(monthlyCoverage.flatMap(p => p.words)) : null;
  const pages = monthlyWords ? scheduled.filter(p => !p.circuit.startsWith("entretien") || !p.words.every(word => monthlyWords.has(word))) : scheduled;
  const reviewDuration = pages.reduce((sum,p) => sum + minutes * pageWeight(p) * p.repetitions,0)
    + (monthlyReview ? monthlyCoverage.reduce((sum,p) => sum + minutes * pageWeight(p),0) : 0)
    + (milestoneStep.length ? pageCoverage(milestoneStep[0].ids,pageIndex,resolveQuran)
        .reduce((sum,p) => sum + minutes * pageWeight(p),0) : 0)
    + limited.remaining - exerciseBudget;
  return {fresh, reviewDuration, recent:pages.filter(p => !p.circuit.startsWith("entretien")),
    revision:[...pages.filter(p => p.circuit.startsWith("entretien")), ...(monthlyReview ? [{...monthlyReview, afterLearning:true}] : []), ...milestoneStep, ...extras],
    advice, returning, forecast, estimate:limited.estimate, budget, minutes, milestone, longerCycle, optionalWhole: monthly && !monthlyFits ? monthly : null};
}

const totalRevision = (p) => {
  const x = prog(p);
  return x.recent.length + x.revision.length;
};
function progress(p) {
  const f = M.forecast(p.memo, day());
  let learned = f.learned,
    total = f.total,
    label = corpora[p.corpus].unit + (p.corpus === "quran" ? "s" : "");
  if (p.memo.measure === "page") {
    const weight = (id) => p.memo.sizes?.[id] ?? 1;
    total = p.memo.units.reduce((n, id) => n + weight(id), 0);
    learned = p.memo.units
      .filter((id) => p.memo.items[id])
      .reduce((n, id) => n + weight(id), 0);
    label = "pages";
  }
  const number = (v) =>
    p.memo.measure === "page" ? Number(v.toFixed(2)).toLocaleString("fr") : v;
  return `<div class="progress" role="progressbar" aria-label="Progression de ${esc(p.name)}" aria-valuenow="${learned}" aria-valuemin="0" aria-valuemax="${total}"><i style="width:${(100 * learned) / Math.max(0.0001, total)}%"></i></div><div class="spread small muted"><span>${number(learned)} / ${number(total)} ${label}</span><span>${Math.round((100 * learned) / Math.max(0.0001, total))} %</span></div>`;
}
function nav() {
  return `<nav class="nav" aria-label="Navigation principale">${[
    ["home", "home", "Aujourd’hui"],
    ["map", "map", "Ma carte"],
    ["library", "book", "Bibliothèque"],
    ["programs", "layers", "Programmes"],
  ]
    .map(
      ([id, i, label]) =>
        `<button data-action="nav" data-view="${id}" ${(view === id || (view === "new" && id === "programs") || (view === "books" && books.navigationTab() === id)) ? 'aria-current="page"' : ""}>${icon(i)}<span>${label}</span></button>`,
    )
    .join("")}</nav>`;
}
let screenHistory = [],
  lastScreen = "home",
  lastMotionKey = "";
let stageSize = { width: 350, height: 350 };
function simpleLearning() {
  return Boolean(session && session.current.kind === "new");
}
function printedLearning() {
  return simpleLearning() && currentCorpus() === "quran";
}
function learningAppearance() {
  if (!printedLearning()) return null;
  const memo = session.program.memo;
  let appearance = session.pageAppearance;
  if (
    !appearance ||
    appearance.memo !== memo ||
    appearance.step !== session.index
  ) {
    const known = Object.keys(memo.items)
      .map((id) => findUnit("quran", id))
      .filter(Boolean);
    const ids = [
      ...new Set(
        session.steps
          .slice(0, session.index + 1)
          .filter((s) => s.kind === "new")
          .flatMap((s) => s.ids),
      ),
    ];
    const introduced = ids
      .map((id) => session.targets?.[id] || findUnit("quran", id))
      .filter(Boolean);
    appearance = {
      memo,
      step: session.index,
      state: learningWords(known, introduced, currentUnits()),
    };
    session.pageAppearance = appearance;
  }
  return {
    ...appearance.state,
    activeWord: session.audioRunning ? playingPrintedWord : null,
    activeAyah:
      session.phase === "listen" && session.audioRunning
        ? playing || reader.followId || currentUnits()[0].id
        : null,
  };
}
const resolveQuran = id => findUnit("quran", id);
const migrateReview = p => startReviewCircuits(migratePageState(p, pageIndex, resolveQuran, day()), day());
const reviewCoverage = new WeakMap();
function junctionContext(step, programme) {
  if (programme.corpus !== "quran" || (step.circuit !== "liaison" && !step.circuit?.startsWith("entretien"))) return null;
  const first = step.reviewPages[0];
  const word = pageIndex[first.page-2]?.lines.at(-1)?.words.at(-1);
  if (!word) return null;
  const id = `${word.s}:${word.a}`;
  if (first.ayahs.includes(id) || !programme.memo.items[id] || pendingSurahs(programme).has(String(word.s))) return null;
  return resolveQuran(id)?.text;
}
function reviewPages() {
  const step = session?.current;
  if (step?.kind !== "review" || step.exerciseKind) return [];
  if (step.reviewPages) return step.reviewPages;
  if (session.corpus !== "quran") return [];
  if (!reviewCoverage.has(step))
    reviewCoverage.set(step, pageCoverage(step.ids, pageIndex, resolveQuran));
  return reviewCoverage.get(step);
}
function currentPageReview() {
  const pages = reviewPages();
  if (!pages.length) return null;
  const index = pages.findIndex(({page}) => !session.ratedPages?.includes(page));
  return index < 0 ? null : {...pages[index], index, total: pages.length};
}

function readerSheets() {
  const units = displayUnits();
  const corpus = currentCorpus();
  if (simpleLearning() && corpus !== "quran" && session.phase === "listen")
    return [{ units: [followUnit(units, reader.followId) || units[0]] }];
  if (corpora[corpus].unit === "hadith") return [{ units }];
  if (simpleLearning() && corpus !== "quran") {
    return textSheets(
      isHidden() ? units.map((u) => ({ ...u, text: "…" })) : units,
      stageSize.width,
      stageSize.height,
    ).map((units) => ({ units }));
  }
  if (currentCorpus() === "quran")
    return [...new Set(units.flatMap((u) => u.pages || [u.page]))].map(
      (page) => ({
        page,
        units: units.filter((u) => (u.pages || [u.page]).includes(page)),
      }),
    );
  return textSheets(units, stageSize.width, stageSize.height).map((units) => ({
    units,
  }));
}
let layoutObserver, jumpInVerseBook;
const systemAppearance = matchMedia("(prefers-color-scheme: dark)");
function applyAppearance() {
  const preference = db.settings.appearance;
  const dark = preference === "dark" || (preference !== "light" && systemAppearance.matches);
  const mode = dark ? "dark" : "light";
  if (document.documentElement.dataset.theme === mode) return;
  document.documentElement.dataset.theme = mode;
  document.querySelector('meta[name="theme-color"]').content = dark ? "#101621" : "#ffffff";
  redrawMushaf();
}
systemAppearance.addEventListener("change", applyAppearance);

function render() {
  applyAppearance();
  const motionKey = view + ":" + (session ? session.program.id + ":" + session.index + ":" + session.phase : "");
  const previousHadith = motionKey === lastMotionKey ? root.querySelector(".hadith-page") : null;
  const hadithTop = previousHadith?.scrollTop;
  const previousMatnScroll=root.querySelector(".matn-library-scroll");if(previousMatnScroll&&!session)reader.matnScroll=previousMatnScroll.scrollTop;
  const previousMushaf=root.querySelector("#printed-mushaf"),mushafTop=previousMushaf?.parentElement.scrollTop,mushafPage=previousMushaf?.dataset.currentPage;
  const verseScroll = root.querySelector('.quran-verse-scroll');
  const oldBookPosition = verseBookPosition(verseScroll);
  const verseTop = verseScroll?.scrollTop || 0;
  const verseKey = verseScroll?.querySelector('[data-verse-key]')?.dataset.verseKey;
  const formScroll = [
    ...root.querySelectorAll(
      ".selection-choices,.qa-choice-list",
    ),
  ].map((el) => ({ selector: "." + el.classList[0], top: el.scrollTop }));
  if (view === "home") screenHistory.length = 0;
  else if (view !== lastScreen) screenHistory.push(lastScreen);
  lastScreen = view;
  if (session && view === "reader") {
    rememberLesson(db, lessonCheckpoint(session, reader, day()));
    stateSave();
  }
  const oldProgress = new Map(
    [...root.querySelectorAll(".progress")].map((el, i) => [
      el.getAttribute("aria-label") || String(i),
      el.querySelector("i")?.style.width,
    ]),
  );
  if (view === "reader" && !session) {
    const place = readingPlace(reader, currentCorpus()),
      old = db.freeReading;
    if (
      !old ||
      ["corpus", "sid", "index", "page", "anchorId"].some(
        (k) => old[k] !== place[k],
      )
    ) {
      db.freeReading = place;
      stateSave();
    }
  }
  const bookStudy = view === "books" && books.isStudying();
  const wizardOpen = view === "new" || (view === "books" && books.isCreating());
  document.body.classList.toggle("wizard-open", wizardOpen);
  document.body.classList.toggle("book-study-open", bookStudy);
  const speedOpen = document.querySelector("#speed-menu")?.open,
    speedFocused = document.activeElement?.id === "playback-speed";
  document.body.classList.toggle("reader-open", view === "reader");
  document.body.classList.toggle(
    "learning-open",
    view === "reader" && simpleLearning(),
  );
  document.body.classList.toggle(
    "mushaf-learning",
    view === "reader" && printedLearning(),
  );
  layoutObserver?.disconnect();
  root.innerHTML = `<div class="shell ${view === "reader" ? (currentCorpus() === "quran" && !simpleLearning() ? "reading quran-reader" : "reading") : bookStudy ? "book-study" : wizardOpen ? "wizard-shell" : `app-screen view-${view}`}">${view !== "reader" && !bookStudy && !wizardOpen ? masthead() : ""}${view === "home" ? home() : view === "finish-surah" ? finishSurahPage() : view === "library" ? library() : view === "map" ? mapView() : view === "programs" ? programs() : view === "new" ? newProgram() : view === "books" ? books.render() : view === "reader" ? readerView() : settings()}</div>${view !== "reader" && !bookStudy && !wizardOpen ? nav() : ""}`;
  if (view === "new") guide().mountPicker();
  const nextVerseScroll = root.querySelector('.quran-verse-scroll');
  if (nextVerseScroll && !session) {
    jumpInVerseBook = mountVerseBook(nextVerseScroll, {
      sections: corpora.quran.sections,
      resolve: (id) => findUnit('quran', id),
      anchorId: reader.anchorId,
      page: reader.page,
      restore: oldBookPosition,
      tajweed: tajweedData,
      playback: () => ({ wordPlaying: playingWord, printedPlaying: playingPrintedWord }),
      onVerse: updateBookReadingPlace,
      afterScroll: refreshRecitationWords,
    }, esc);
  } else if (verseKey && nextVerseScroll?.querySelector('[data-verse-key]')?.dataset.verseKey === verseKey) {
    nextVerseScroll.scrollTop = verseTop;
  }
  if (nextVerseScroll) refreshRecitationWords();
  formScroll.forEach(({ selector, top }) => {
    const el = root.querySelector(selector);
    if (el) el.scrollTop = top;
  });
  const matnDocument=root.querySelector('.matn-library-scroll');if(matnDocument){matnDocument.scrollTop=reader.matnScroll||0;if(reader.followMatnOnReturn||reader.matnScroll==null){const id=section(currentCorpus(),reader.sid)?.units[reader.index]?.id,target=matnDocument.querySelector(`[data-matn-unit="${CSS.escape(id||'')}"]`);if(target)matnDocument.scrollTop+=target.getBoundingClientRect().top-matnDocument.getBoundingClientRect().top-12;reader.followMatnOnReturn=false;}}
  if (view === "books") books.afterRender();
  if (view === "home") drawGoalPath(root);
  if (view === "reader" && micUsed() && recognitionAvailable(currentCorpus(), session?.current)) void recognition.prewarm();
  const hadith = root.querySelector(".hadith-page");
  if (hadith && previousHadith?.lang === hadith.lang) hadith.scrollTop = hadithTop;
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
    if (lastMotionKey !== motionKey)
      root.querySelector(".shell")?.animate(
        [
          { opacity: 0.75, transform: "translateY(4px)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: 150, easing: "ease-out" },
      );
    root.querySelectorAll(".progress").forEach((el, i) => {
      const bar = el.querySelector("i"),
        from =
          oldProgress.get(el.getAttribute("aria-label") || String(i)) || "0%";
      if (bar && from !== bar.style.width)
        bar.animate([{ width: from }, { width: bar.style.width }], {
          duration: 260,
          easing: "ease-out",
        });
    });
  }
  lastMotionKey = motionKey;
  if (speedOpen) {
    openSpeed();
    if (speedFocused) document.querySelector("#playback-speed")?.focus();
  }
  if (view === "reader") {
    const stage = document.querySelector("#reader-stage");
    let mountedWidth;
    const mount = () => {
      if (view !== "reader" || !stage.isConnected) return;
      const next = { width: stage.clientWidth, height: stage.clientHeight },
        changed =
          Math.abs(next.width - stageSize.width) > 5 ||
          Math.abs(next.height - stageSize.height) > 5;
      stageSize = next;
      if (currentCorpus() !== "quran") {
        if (corpora[currentCorpus()].unit === "hadith" && session) return;
        if (changed) {
          const sheets = readerSheets();
          reader.sheet = Math.min(reader.sheet || 0, sheets.length - 1);
          render();
        } else fitMatn();
        return;
      }
      if (verseMode() || mountedWidth === next.width) return;
      mountedWidth = next.width;
      const sheets = readerSheets(),
        sheet = sheets[Math.min(reader.sheet || 0, sheets.length - 1)];
      mountMushaf({
        units: session ? currentUnits() : corpora.quran.sections.flatMap(s=>s.units),
        hidden: isHidden(),
        fullPage: true,
        revealRecognized: revealRecognizedWords(),
        learning: learningAppearance(),
        playing,
        playingWord: playingPrintedWord,
        pageNumbers: session ? sheets.map(s=>s.page) : Array.from({length:604},(_,i)=>i+1),
        initialPage: sheet.page,
        scrollTop: Number(mushafPage)===sheet.page ? mushafTop : null,
        onPage: (page)=>{const host=root.querySelector("#printed-mushaf");if(host)host.dataset.currentPage=page;if(session){const index=sheets.findIndex(s=>s.page===page);if(index>=0)reader.sheet=index;updateReviewLocation(page);}else{if(!voiceBusy()){reader.page=page;const unit=pageUnits.find(u=>u.page===page);if(unit?.wordRefs[0])reader.sid=String(unit.wordRefs[0].s);if(db.freeReading?.page!==page){db.freeReading=readingPlace(reader,"quran");clearTimeout(freeReadingSaveTimer);freeReadingSaveTimer=setTimeout(stateSave,200);}}const title=root.querySelector(".reader-head h1"),subtitle=root.querySelector(".reader-head .small");if(title)title.textContent=section("quran",reader.sid).name;if(subtitle)subtitle.textContent=`Page ${page} · lecture libre`;const position=root.querySelector(".quran-page-position");if(position)position.textContent=`${page} / 604`;}},
        statuses: cues(),
        revealedAyahs: reader.revealedAyahs || [],
        onVerse: (id) => {
          if (voiceBusy()) return;
          if (!session) {
            reader.anchorId = id;
            reader.sid = id.split(":")[0];
          }
          listen([findUnit("quran", id)]);
        },
      });
      const ref = activeRecitationScope?.refs[voice.frontier];
      if (ref && voiceBusy())
        centerMushafVerse(`${ref.s}:${ref.a}`, activeRecitationScope.pages[voice.frontier], ref.w);
    };
    requestAnimationFrame(mount);
    layoutObserver = new ResizeObserver(() => requestAnimationFrame(mount));
    layoutObserver.observe(stage);
  }
}
function fitMatn() {
  const lyrics = document.querySelector(".matn-lyrics");
  if (lyrics) {
    const current = lyrics.querySelector(".matn-lyric-current"),
      available = Math.max(80, lyrics.clientHeight - 150);
    current.style.maxHeight = available + "px";
    let size = 28;
    current.style.fontSize = size + "px";
    const floor = lyrics.classList.contains("phonetic-matn") ? 15 : 18;
    while (size > floor && current.scrollHeight > available) {
      size--;
      current.style.fontSize = size + "px";
    }
    return;
  }
  const page = document.querySelector(".matn-page");
  if (!page || page.classList.contains("hadith-page")) return;
  const track = page.querySelector(".lyric-track");
  let size = 30;
  page.style.fontSize = size + "px";
  const floor = page.closest(".phonetic-reading") ? 15 : track ? 22 : 17;
  while (
    size > floor &&
    (track
      ? track.scrollHeight > page.clientHeight
      : page.scrollHeight > page.clientHeight + 1)
  ) {
    size--;
    page.style.fontSize = size + "px";
  }
}
function matnPhonetic(){return currentCorpus()!=='quran'&&db.settings.matnReadingMode==='phonetic';}
function verseMode() {
  return (
    currentCorpus() === "quran" &&
    quranReadingMode(db.settings.quranReadingMode) === "verses"
  );
}
function updateBookReadingPlace(unit, page = null) {
  if (!unit || session || (voiceBusy() && !page)) return;
  if (reader.anchorId === unit.id && (!page || reader.page === page)) return;
  const [sid, n] = unit.id.split(':');
  reader.sid = sid;
  reader.index = Number(n) - 1;
  reader.anchorId = unit.id;
  if (page) reader.page = page;
  else if (!(unit.pages || [unit.page]).includes(reader.page)) reader.page = unit.page;
  db.freeReading = readingPlace(reader, 'quran');
  clearTimeout(freeReadingSaveTimer);
  freeReadingSaveTimer = setTimeout(stateSave, 200);
  const title = root.querySelector('.reader-head h1');
  const subtitle = root.querySelector('.reader-head .small');
  const position = root.querySelector('.quran-page-position');
  if (title) title.textContent = section('quran', sid).name;
  if (subtitle) subtitle.textContent = `Page ${reader.page} · lecture libre`;
  if (position) position.textContent = `${reader.page} / 604`;
}
function isHidden() {
  return Boolean(reader.hidden && !reader.reveal && (!verseMode() || !simpleLearning()));
}
function lessonOptions() {
  return {
    listened: session?.listened || 0,
    goal: listeningGoal(session?.program.memo.repeat),
    needsAudio: Boolean(
      session &&
        !session.current.test &&
        session.current.kind !== "review" &&
        currentUnits().every((u) => hasUnitAudio(currentCorpus(), u)),
    ),
  };
}
function freshLabel(p) {
  const x = prog(p);
  if (!x.fresh.length) return "Rien de nouveau aujourd’hui";
  if (p.memo.measure === "page") {
    const sizes = p.memo.sizes || {},
      amount = x.fresh.reduce((n, id) => n + (sizes[id] || 0), 0),
      label =
        Math.abs(amount - 0.5) < 0.04
          ? "½ page"
          : Math.abs(amount - 1 / 3) < 0.04
            ? "⅓ de page"
            : Math.abs(amount - 0.25) < 0.04
              ? "¼ de page"
              : `${Number(amount.toFixed(2)).toLocaleString("fr")} page${amount > 1 ? "s" : ""}`;
    return label + " à apprendre";
  }
  return `${x.fresh.length} ${corpora[p.corpus].unit}${x.fresh.length > 1 && corpora[p.corpus].unit!=="vers" ? "s" : ""} à apprendre`;
}
function reviewOptions(p) {
  return {
    corpus: p.corpus,
    chainMatn: p.corpus !== "quran",
    resolve: (id) => findUnit(p.corpus, id),
    sections: corpora[p.corpus].sections,
  };
}
const CIRCUIT_LABELS = {
  ancrage:"Ancrage", reparation:"Réparation", liaison:"Liaison", "return-test":"Reprise · passage prioritaire",
  entretien:"Entretien", "entretien-early":"Entretien",
};
function plannedReviews(p) {
  const x = prog(p);
  if (p.corpus === "quran" || x.state) {
    const steps = [];
    for (const item of [...x.recent, ...x.revision]) {
      if (!item.circuit) {
        steps.push(item);
        continue;
      }
      const previous = steps.at(-1);
      if (item.circuit === "liaison" && previous?.circuit === "liaison" &&
          previous.reviewPages.at(-1).page + 1 === item.page) {
        steps[steps.length - 1] = {...previous,
          ids:[...new Set([...previous.ids, ...item.units])], reviewPages:[...previous.reviewPages,item]};
      } else {
        steps.push({kind:"review", test:true, ids:item.units, circuit:item.circuit,
          label:CIRCUIT_LABELS[item.circuit], reviewPages:[item]});
      }
    }
    return steps;
  }
  const steps = mergeReviewSteps(
    [...x.recent, ...x.revision],
    reviewOptions(p),
  );
  return steps.map((step) => ({
        ...step,
        dailyMatn: true,
        label: "Révision quotidienne · tout l’acquis",
      }));
}
function dailyTimeLabel(p) {
  if (p.corpus !== "quran" || p.memo.measure !== "line") return "";
  const plan = prog(p);
  const learning = plan.fresh.length ? Math.ceil(p.memo.pace * reviewRules.learningMinutesPerLine) : 0;
  const review = Math.ceil(plan.reviewDuration || 0);
  const parts = [learning && `${learning} min d’apprentissage`, review && `≈ ${review} min de révision`].filter(Boolean);
  return parts.length ? `<p class="small muted">≈ ${learning + review} min au total · ${parts.join(" + ")}</p>` : "";
}

function dailySummary(p){if(p.endedEarlyOn===day())return 'Séance terminée pour aujourd’hui.';const x=prog(p),parts=[];if(plannedReviews(p).length)parts.push('Révisions du jour');if(x.fresh.length)parts.push(freshLabel(p));return parts.join(' · ')||'Ta séance t’attend.';}
function reviewSummary(p) {
  const groups = plannedReviews(p);
  if (p.corpus !== "quran" && groups.length) {
    const count = new Set(groups.flatMap((s) => s.ids)).size,
      noun = corpora[p.corpus].unit;
    return `Réciter tout l’acquis · ${count} ${noun}${count > 1 && noun !== "vers" ? "s" : ""}`;
  }
  return groups.length
    ? groups
        .map((step) =>
          reviewRangeLabel(
            step.ids.map((id) => findUnit(p.corpus, id)),
            reviewOptions(p),
          ),
        )
        .join(" ; ")
    : "Révisions à jour";
}
function readingResume() {
  const place = db.freeReading || db.last,
    c = corpora[place?.corpus],
    ch = c?.sections.find((ch) => String(ch.id) === String(place.sid));
  if (!ch) return null;
  const index = Math.max(
    0,
    Math.min(ch.units.length - 1, Number(place.index) || 0),
  );
  return {
    ...place,
    index,
    chapter: ch.name,
    label:
      place.corpus === "quran"
        ? `${ch.name} · page ${place.page || ch.units[index].page}`
        : `${corpusName(c)} · ${ch.name}`,
  };
}
function readingResumeButton() {
  const resume = readingResume();
  return resume
    ? button(
        `<span>Continuer la lecture<small>${esc(resume.label)}</small></span>`,
        "resume-reading",
        "reading-resume block",
      )
    : "";
}
function savedProgramLesson(program, checkpoint = lessonMemory(db, program.id)) {
  if (program.corpus === "quran" && checkpoint?.quranPlanVersion !== QURAN_PLAN_VERSION)
    return null;
  return restoreLesson(checkpoint, program, day());
}
function hasDailyWork(program) {
  const { fresh, recent, revision } = prog(program);
  return Boolean(fresh.length || recent.length || revision.length || savedProgramLesson(program));
}
function canContinueToday(program) {
  return !program.paused && !program.archived && program.endedEarlyOn !== day() && !hasDailyWork(program)
    && program.memo.queue.some(id => !program.memo.items[id]);
}
function finishSurahOffer(program) {
  if (program.corpus !== "quran" || program.paused || program.archived || program.endedEarlyOn === day() || prog(program).fresh.length)
    return null;
  if (savedProgramLesson(program)) return null;
  return remainingSurahVerses(program.memo, corpora.quran.sections);
}
function finishSurahPage() {
  const program = db.programs.find(p => p.id === finishSurahProgramId);
  const offer = program && finishSurahOffer(program);
  const later = button("Plus tard", "nav", "secondary block", 'data-view="home"');
  if (!offer) return `${title("Séance terminée")}${later}`;
  const count = offer.ids.length;
  return `${title("Terminer la sourate ?")}
    <section class="card today-card">
      <h2>${esc(offer.surah.name)}</h2>
      <p>Il te reste ${count} verset${count > 1 ? "s" : ""} pour terminer cette sourate.</p>
      ${button(count === 1 ? "Apprendre le dernier verset" : "Apprendre les derniers versets", "start-surah-ending", "primary block", `data-id="${esc(program.id)}"`)}
    </section>${later}`;
}
function openFinishSurah(program) {
  finishSurahProgramId = program.id;
  view = "finish-surah";
  render();
  window.scrollTo(0, 0);
}
function home() {
  const memorisation = db.programs.map((p) => {
    const checkpoint = lessonMemory(db, p.id),
      resume = Boolean(savedProgramLesson(p, checkpoint)),
      x = prog(p);
    return {
      kind: "memo",
      id: p.id,
      name: p.name,
      paused: p.paused,
      archived: p.archived,
      review: totalRevision(p),
      fresh: x.fresh.length,
      resume,
      resumeAt: resume ? checkpoint.savedAt || 0 : 0,
      programme: p,
    };
  });
  const allItems = [...memorisation, ...books.dailyItems()],
    candidates = dailyCandidates(allItems),
    first = candidates[0],
    play = syncPlay(allItems);
  const main = first
    ? `<section class="card today-card"><span class="tag">MA SÉANCE · ${first.kind === "book" ? "QUESTIONS-RÉPONSES" : esc(corpusName(corpora[first.programme.corpus]))}</span><h2>${esc(first.name)}</h2><p class="small muted">${first.kind === "book" ? questionSummary(first.review, first.fresh, first.waitingUntil) : `${esc(dailySummary(first.programme))}`}</p>${first.kind === "memo" ? dailyTimeLabel(first.programme) : ""}<button class="btn primary block" ${actionAttrs(first)}>${first.resume ? "Reprendre ma séance" : "Commencer ma séance"} ${icon("arrow")}</button></section>`
    : `<section class="card today-card"><h2>${db.programs.length || books.hasPrograms() ? "C’est tout pour aujourd’hui." : "Que veux-tu faire ?"}</h2>${db.programs.length || books.hasPrograms() ? button("Mes programmes", "nav", "secondary block", 'data-view="programs"') : `<div class="first-choices">${button("Lire le Coran", "read-quran", "primary block")}${button("Apprendre et réviser", "nav", "secondary block", 'data-view="programs"')}</div>`}</section>`;
  const bonus = db.programs.flatMap(program => {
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
  const hasProgrammes = Boolean(db.programs.length || books.hasPrograms());
  const today = play.progress.total
    ? dailyGoalHTML({ progress: play.progress, items: goalItems(play, allItems, candidates), streak: play.streak }, esc, icon)
    : first || !bonus ? main : "";
  const others = play.progress.total ? [] : candidates.slice(1);
  return `${homeHello(hasProgrammes, play)}${hasProgrammes ? statsRow(play, icon) : ""}${today}${play.progress.total ? "" : bonus}<div class="daily-other">${others
    .map(
      (p) =>
        `<button class="review-row" ${actionAttrs(p)}>${icon("book")}<span>${esc(p.name)}</span>${icon("arrow")}</button>`,
    )
    .join("")}</div>`;
}
function homeHello(hasProgrammes, play) {
  const hour = new Date().getHours(),
    hello = hour < 5 ? "Bonne nuit" : hour < 12 ? "Bonjour" : hour < 18 ? "Bon après-midi" : "Bonsoir";
  const line = !hasProgrammes
    ? "Prends un instant, il est pour toi."
    : play.progress.complete
      ? "Bravo, ta journée est faite."
      : "Ta séance t’attend.";
  return `<header class="home-hello"><p>${hello}</p><h1>${line}</h1></header>`;
}
const choiceTile = (label, hint, glyph, action, tone, data = "") =>
  `<button class="choice-tile tone-${tone}" data-action="${action}" ${data}><span class="choice-icon">${icon(glyph)}</span><span class="choice-text"><b>${label}</b><small>${hint}</small></span>${icon("arrow")}</button>`;
const actionAttrs = (p) =>
  p.kind === "book"
    ? `data-book-action="start" data-id="${esc(p.id)}"`
    : `data-action="start" data-id="${esc(p.id)}"`;
const itemKey = (p) => `${p.kind}:${p.id}`;
// Work that can be done now; a book card that only comes back later does not count.
const hasWorkNow = (p) => !p.paused && !p.archived && Boolean(p.review || p.fresh || p.resume);
// A session ended early ("Terminer pour aujourd’hui") is not a reached goal.
const stoppedToday = (p) => p.kind === "memo" && p.programme.endedEarlyOn === day();

// Daily goal, lantern and stars. Persists only the goal snapshot and the streak.
function syncPlay(allItems) {
  const date = day(),
    active = allItems.filter((p) => !p.paused && !p.archived),
    pending = active.filter((p) => hasWorkNow(p) || stoppedToday(p)),
    // Work finished elsewhere (reader, matn, book) still belongs to today's goal.
    touched = (p) => (p.kind === "memo" ? p.programme.lastStudyOn === date : p.studiedToday),
    withWork = pending.map(itemKey),
    plannedNow = active.filter((p) => pending.includes(p) || touched(p)).map(itemKey);
  const goal = updateDailyGoal(db.dailyGoal, date, plannedNow);
  const progress = goalProgress(goal, withWork, active.map(itemKey));
  const rest = progress.total === 0 && active.length > 0;
  const streak = updateStreak(db.streak, date, { complete: progress.complete, rest });
  if (goal !== db.dailyGoal || streak !== db.streak) {
    const litBefore = db.streak?.last === date && db.streak?.restOn !== date;
    const lit = progress.complete && streak.last === date && !litBefore;
    db = { ...db, dailyGoal: goal, streak };
    stateSave();
    if (lit) setTimeout(() => toast(`Objectif du jour atteint ! Ta lanterne brille depuis ${streak.count} jour${streak.count > 1 ? "s" : ""}.`), 300);
  }
  return {
    progress,
    streak: currentStreak(streak, date),
    starsToday: starsFor(db.programs, date),
    starsTotal: starsFor(db.programs),
  };
}

function goalItems(play, allItems, candidates) {
  const byKey = new Map(allItems.map((p) => [itemKey(p), p]));
  const current = candidates.find(hasWorkNow);
  return play.progress.items.map(({ key, done }) => {
    const p = byKey.get(key),
      book = p.kind === "book",
      stopped = !done && stoppedToday(p);
    return {
      name: p.name,
      done,
      stopped,
      current: current && itemKey(current) === key,
      resume: p.resume,
      tag: book ? "Questions-réponses" : corpusName(corpora[p.programme.corpus]),
      summary: done ? "Séance du jour terminée" : stopped ? "Séance arrêtée · progression enregistrée" : book ? questionSummary(p.review, p.fresh, p.waitingUntil) : dailySummary(p.programme),
      icon: book || p.programme.corpus === "quran" ? "book" : "layers",
      attrs: stopped ? `data-action="resume-today" data-id="${esc(p.id)}"` : actionAttrs(p),
      // Every finished programme can go further today: more lessons, the end of a surah, or free book practice.
      extra: !done ? null : book
        ? { label: "Continuer aujourd’hui", attrs: `data-book-action="practice" data-id="${esc(p.id)}"` }
        : extraAction(p.programme),
    };
  });
}

// Optional extra work once today's session is done, shown on the goal node itself.
function extraAction(program) {
  const offer = finishSurahOffer(program);
  if (offer) return { label: `Terminer ${offer.surah.name}`, attrs: `data-action="offer-surah-ending" data-id="${esc(program.id)}"` };
  if (canContinueToday(program)) return { label: "Continuer aujourd’hui", attrs: `data-action="start-extra-lesson" data-id="${esc(program.id)}"` };
  return null;
}

// "Ma carte": one map for the whole Quran, then one per matn programme and per book programme.
function mapView() {
  const quran = db.programs.filter((p) => p.corpus === "quran" && !p.archived);
  const map = quranMap(corpora.quran.sections, knownAyahs(quran, resolveQuran), pageStates(quran));
  const matns = db.programs.filter((p) => p.corpus !== "quran" && !p.archived && corpora[p.corpus]).map(matnMap);
  const others = [...matns, ...books.mapPrograms()];
  const tab = others.some((m) => m.id === mapTab) ? mapTab : "quran";
  return quranMapHTML({ map, others, tab, earned: badges(map, db.streak), hasQuran: quran.length > 0 }, esc, icon);
}

// A matn programme's passages in text order, cut by chapter, each coloured by its spacing.
function matnMap(p) {
  const items = p.memo?.items || {},
    scope = new Set([...(p.memo?.queue || []), ...Object.keys(items)]);
  const cells = corpora[p.corpus].sections.flatMap((section) =>
    section.units
      .filter((u) => scope.has(u.id))
      .map((u) => ({ n: u.n, text: String(u.text || "").slice(0, 80), chapter: section.name, sid: section.id, status: memoStatus(items[u.id]) })),
  );
  return { id: p.id, corpus: p.corpus, name: p.name, title: corpusName(corpora[p.corpus]), ...mapSections(cells, (c) => c.chapter) };
}

function revisionDetails(programme) {
  if (programme.corpus !== "quran") return "";
  const plan = prog(programme);
  const forecast = plan.forecast && `À ce rythme, l’estimation dépasse ton budget vers le juz ${plan.forecast.juz} (${plan.forecast.minutes} min/jour).`;
  const milestone = plan.milestone;
  const attrs = `data-id="${esc(programme.id)}"`;
  return `${plan.advice ? `<p class="revision-advice" data-level="${plan.advice.color}">${esc(plan.advice.advice)} <small>≈ ${plan.estimate} min de révision · budget ${plan.budget} min</small></p>` : ""}
    ${plan.estimate > plan.budget && plan.longerCycle && !programme.lightenRotation ? button(`Étaler l’entretien sur ${plan.longerCycle} jours`,"lighten-rotation","secondary block",attrs) : ""}
    ${forecast ? `<p class="small muted">${esc(forecast)}</p>` : ""}
    ${milestone ? `<p class="small"><strong>${esc(milestone.title)}</strong><br>${esc(milestone.detail)}</p>
      ${programme.milestones?.[milestone.key] ? "" : button("Activer cette consolidation","enable-milestone","secondary block",attrs)}` : ""}
    ${plan.advice?.color !== "green" && programme.memo.log.some(e=>e.kind==="learn") ? '<p class="small muted">Si tu peux, relis ta leçon ce soir avant de dormir.</p>' : ""}
    ${plan.optionalWhole ? button("Réciter la sourate entière en plus","optional-whole-review","secondary block",attrs) : ""}
    ${button("Carte de solidité","open-solidity","text",attrs)}
    <dialog class="reader-menu solidity-dialog" id="solidity-${esc(programme.id)}">
      <header class="spread solidity-header"><h2>Carte de solidité</h2>${button("×","close-solidity","icon-btn",'aria-label="Fermer"')}</header>
      <div class="solidity-content">
        <p class="small">Pages de ${esc(programme.name)}</p>
        <div class="solidity-legend">${[["","À apprendre"],["ancrage","Ancrage"],["liaison","Liaison"],["entretien","Entretien"],["reparation","Réparation"]].map(([state,label]) =>
          `<span><i class="solidity-cell ${state}" aria-hidden="true"></i>${label}</span>`).join("")}</div>
        ${solidityGrid(programme,esc,pageIndex.length,pageCoverage(programme.memo.units,pageIndex,resolveQuran).map(p=>p.page))}
      </div>
    </dialog>
    <details class="similar-verse-tools"><summary>Versets similaires</summary>
      <form class="similar-verse-form form-card">
        <input type="hidden" name="programme" value="${esc(programme.id)}">
        <div class="two-fields"><label>Premier verset<input name="first" placeholder="80:1" required></label><label>Second verset<input name="second" placeholder="81:1" required></label></div>
        <button type="submit" class="btn secondary">Associer les versets</button>
      </form>
    </details>`;
}

function programCard(p) {
  const stopped = !p.paused && !p.archived && p.endedEarlyOn === day();
  const extra = canContinueToday(p);
  const canStart = !p.archived && hasDailyWork(p);
  const start = stopped
    ? button("Reprendre aujourd’hui " + icon("arrow"), "resume-today", "primary compact", `data-id="${esc(p.id)}"`)
    : extra
    ? button("Continuer aujourd’hui " + icon("arrow"), "start-extra-lesson", "primary compact", `data-id="${esc(p.id)}"`)
    : canStart ? button("Continuer " + icon("arrow"), "start", "primary compact", `data-id="${esc(p.id)}"`) : "";
  return `<article class="card program"><span class="tag">${esc(corpusName(corpora[p.corpus]))}${p.archived ? " · Archivé" : p.paused ? " · En pause" : ""}</span><h3>${esc(p.name)}</h3>${progress(p)}<div class="program-meta"><span>${esc(dailySummary(p))}</span>${p.goal ? `<span>Objectif le ${esc(formatDeadline(p.goal.date))}</span>` : ""}</div><div class="spread">${start}${button("Gérer", "edit", "text", `data-id="${esc(p.id)}"`)}</div>${dailyTimeLabel(p)}${revisionDetails(p)}</article>`;
}
function library() {
  const isMatn = libraryCorpus !== "quran" && libraryCorpus !== "books";
  const category = isMatn ? "matns" : libraryCorpus;
  const corpus = isMatn ? corpora[libraryCorpus] : null;
  const categories = [["quran", "Coran"], ["matns", "Moutoun"], ["books", "Livres"]];
  const picker = categories.map(([id, label]) =>
    button(label, "corpus", category === id ? "selected" : "", `data-corpus="${id}" aria-pressed="${category === id}"`),
  ).join("");
  const detail = corpus ? `<div class="library-title-row">${button("‹ Moutoun", "corpus", "text", 'data-corpus="matns"')}<h2>${esc(corpus.name)}</h2>${corpus.shortTitleAr || corpus.titleAr ? `<p class="small muted library-work-subtitle"><bdi lang="ar" dir="rtl">${esc(corpus.shortTitleAr || corpus.titleAr)}</bdi></p>` : ""}</div>
    ${button("Écouter en entier", "listen-entire", "secondary block", `data-corpus="${corpus.id}"`)}` : "";
  const page = category === "quran" ? `<div class="page-jump"><label for="page-number">Mushaf · 604 pages</label><div><input type="number" id="page-number" min="1" max="604" value="${reader.page || 1}" aria-label="Numéro de page">${button("Ouvrir la page", "jump-page", "secondary compact")}</div></div>` : "";
  return `${title("Bibliothèque")}${readingResumeButton()}<div class="seg library-categories" role="group" aria-label="Catégories de la bibliothèque">${picker}</div>
    <label class="search">${icon("book")}<input id="search" type="search" placeholder="Rechercher une sourate, un matan, un livre…" value="${esc(search)}"></label>
    ${detail}${corpus?.reviewStatus === "needs_review" ? '<p class="small muted">Texte importé · relecture à terminer.</p>' : ""}${page}<div id="section-list">${libraryResults()}</div>`;
}
function libraryResults() {
  if (!search.trim()) {
    if (libraryCorpus === "books") return books.libraryList();
    if (libraryCorpus === "matns") {
      return Object.values(corpora).filter(c => c.id !== "quran").map(c =>
        `<button type="button" class="section-row library-matn-row" data-action="corpus" data-corpus="${esc(c.id)}">
          <span class="surah-number">${icon("book")}</span><span><b>${esc(c.name)}</b><small class="ar" lang="ar" dir="rtl">${esc(c.shortTitleAr || c.titleAr || "")}</small></span><span aria-hidden="true">›</span>
        </button>`,
      ).join("");
    }
    return sectionRows(corpora[libraryCorpus]);
  }
  const results = Object.values(corpora).map(c => {
    const rows = sectionRows(c, true);
    return rows ? `<h2 class="section-title">${esc(corpusName(c))}</h2>${rows}` : "";
  }).join("") + books.searchResults(search);
  return results || '<p class="muted">Aucun résultat.</p>';
}
function sectionRows(c, empty = false) {
  const normalized = (s) =>
    s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  return (
    c.sections
      .filter((s) =>
        normalized(corpusName(c) + " " + s.name + " " + s.ar + " " + s.id).includes(
          normalized(search),
        ),
      )
      .map(
        (s) =>
          `<button class="section-row" data-action="open-section" data-corpus="${c.id}" data-sid="${s.id}"><span class="surah-number">${s.id}</span><span><b>${esc(s.name)}</b>${c.unit === "hadith" ? "" : `<small>${c.id === "quran" ? `${s.units.length} versets · page ${s.units[0].page}` : `${c.unit === "vers" ? "Vers" : "Passages"} ${s.first}–${s.last} · ${s.units.length} ${c.unit}${c.unit === "passage" && s.units.length > 1 ? "s" : ""}`}</small>`}</span><span class="ar section-ar">${esc(s.ar)}</span></button>`,
      )
      .join("") || (empty ? "" : '<p class="muted">Aucun passage trouvé.</p>')
  );
}
function programs() {
  const g = programmeGroups(db.programs);
  return `${title("Programmes")}<div class="section-head">${button("Créer un programme", "new", "primary block")}</div>${g.active.map(programCard).join("")}${g.paused.length ? `<details class="programme-fold"><summary>En pause · ${g.paused.length}</summary>${g.paused.map(programCard).join("")}</details>` : ""}${g.archived.length ? `<details class="programme-fold"><summary>Archivés · ${g.archived.length}</summary>${g.archived.map(programCard).join("")}</details>` : ""}${books.programCards()}`;
}

let draft = {
    corpus: "quran",
    sid: "114",
    endSid: "114",
    pace: 2,
    measure: "ayah",
    name: "",
    first: 1,
    last: 6,
    group: 2,
    repeat: 5,
  },
  editing = null;
function draftUnits() {
  if (editing) {
    const p = db.programs.find((p) => p.id === editing);
    return p.memo.units.map((id) => findUnit(p.corpus, id)).filter(Boolean);
  }
  const c = corpora[draft.corpus],
    s = section(draft.corpus, draft.sid),
    end = section(draft.corpus, draft.endSid || draft.sid);
  if (draft.selectionRows)
    return draft.selectionRows.length
      ? selectedProgramUnits(c.sections, draft.selectionRows, {
          pages:
            draft.corpus === "quran" && draft.measure === "page"
              ? pageUnits
              : null,
        })
      : [];
  if (draft.corpus === "quran" && draft.measure === "page") {
    const first = Number(draft.pageFirst || s.units[0].page),
      last = Number(draft.pageLast || end.units.at(-1).page);
    return pageUnits.filter((u) => u.page >= first && u.page <= last);
  }
  return c.sections
    .slice(c.sections.indexOf(s), c.sections.indexOf(end) + 1)
    .flatMap((ch) =>
      ch.units.slice(
        ch === s ? Number(draft.first || 1) - 1 : 0,
        ch === end ? Number(draft.last || end.units.length) : undefined,
      ),
    );
}
function currentPriorGroups() {
  return knowledgeGroups(
    draftUnits(),
    draft.corpus,
    corpora[draft.corpus].sections,
  );
}
function applyPrior(p, form) {
  if (!form.knownRecent) return p;
  return {
    ...p,
    memo: applyKnowledgeRows(
      p.memo,
      draft.knownRanges || [],
      p.corpus,
      corpora[p.corpus].sections,
      (id) => findUnit(p.corpus, id),
      day(),
      M,
    ),
  };
}
let programWizard;
function guide(){return programWizard??=createProgramWizard({corpora,index:pageIndex,M,resolve:findUnit,today:day,refresh:render,onExit:()=>{view="programs";render();},onBooks:()=>books.chooseForProgram(),onSave:(p,start)=>{p=start?startReviewCircuits(seedProgrammeReview(p,pageIndex,resolveQuran,day()),day()):migrateReview(p);if(start&&p.corpus==="quran")p.memo=seedLongSurahs(p.memo,corpora.quran.sections,id=>findUnit("quran",id),day());if(db.programs.some(x=>x.id===p.id)){const previous=db.programs.find(x=>x.id===p.id);if(JSON.stringify(previous.goal)!==JSON.stringify(p.goal))forgetLesson(db,p.id);db.programs=db.programs.map(x=>x.id===p.id?p:x);}else db.programs.push(p);stateSave();editing=null;if(start)void startProgram(p.id).catch(e=>toast(e.message));else{view="programs";render();}toast("Programme enregistré.");}});}
function newProgram() {
  return guide().render()+(editing?`<div class="qa-manage-actions">${button("Mettre en pause / réactiver","pause-program","secondary",`data-id="${editing}"`)}${button("Archiver","archive-program","secondary",`data-id="${editing}"`)}${button("Supprimer ce programme","delete-program","danger",`data-id="${editing}"`)}</div>`:"");
}
function legacyNewProgram() {
  if (!editing) draft.selectionRows ??= [{ section: draft.sid, whole: true }];
  const c = corpora[draft.corpus],
    s = section(draft.corpus, draft.sid),
    end = section(draft.corpus, draft.endSid || draft.sid);
  return `${title(editing ? "Modifier le programme" : "Nouveau programme")}${!editing ? '<button type="button" class="btn secondary block" data-book-action="create">Programme de questions-réponses</button>' : ""}<form id="program-form" class="card form-card"><label>Nom du programme<input name="name" maxlength="60" value="${esc(draft.name)}" placeholder="Ex. Mon Juz ‘Amma"></label>${
    !editing
      ? `<label>Texte<select name="corpus">${Object.values(corpora)
          .map(
            (x) =>
              `<option value="${x.id}" ${x.id === draft.corpus ? "selected" : ""}>${esc(corpusName(x))}</option>`,
          )
          .join("")}</select></label>${selectionFields(c.sections, draft, esc)}`
      : ""
  }<label>Rythme quotidien<select name="measure"><option value="ayah">En ${c.unit.endsWith("s") ? c.unit : c.unit + "s"}</option>${draft.corpus === "quran" ? `<option value="page" ${draft.measure === "page" ? "selected" : ""}>En portions de page</option>` : ""}</select></label>${draft.measure === "page" && !editing ? '<p class="small muted">Les versets choisis sont répartis selon la portion de page quotidienne.</p>' : ""}<label>Quantité par jour${draft.measure === "page" ? `<select name="pace">${M.PAGE_PACES.map((x, i) => `<option value="${x}" ${x === Number(draft.pace) ? "selected" : ""}>${["¼ de page", "⅓ de page", "½ page", "⅔ de page", "1 page", "1 page ½", "2 pages", "3 pages"][i]}</option>`).join("")}</select>` : `<input name="pace" type="number" min="1" max="100" value="${draft.pace}" required>`}</label><div class="two-fields"><label>Écoutes par défaut<input name="repeat" type="number" min="1" max="20" value="${draft.repeat}"></label><label>Groupe de ${draft.measure === "page" ? "lignes" : c.unit.endsWith("s") ? c.unit : c.unit + "s"}<input name="group" type="number" min="1" max="10" value="${draft.group}"></label></div>${priorLearningFields(draftUnits(), draft.corpus, draft, esc, c.sections)}<button class="btn primary block" type="submit">${editing ? "Enregistrer" : "Créer mon programme"}</button></form>${button("Retour", "nav", "text", 'data-view="programs"')}${editing ? `<div class="qa-manage-actions">${button(db.programs.find((p) => p.id === editing)?.paused ? "Réactiver" : "Mettre en pause", "pause-program", "secondary", `data-id="${editing}"`)}${button("Archiver", "archive-program", "secondary", `data-id="${editing}"`)}${button("Supprimer ce programme", "delete-program", "danger", `data-id="${editing}"`)}</div>` : ""}`;
}
function currentUnits() {
  if (session) {
    const units = session.current.ids.map((id) =>
      session.current.kind === "review"
        ? findUnit(session.corpus, id)
        : session.targets?.[id] || findUnit(session.corpus, id),
    );
    if (session.corpus !== "quran" || session.current.kind !== "review") return units;
    if (!session.current.reviewPages) return reviewRecitationUnits(units);
    const locations = new Map(session.current.reviewPages.flatMap(page =>
      page.words.map(key => [key, page.page])));
    return reviewRecitationUnits(units.map(unit => {
      const wordRefs = unit.wordRefs.filter(word => locations.has(wordKey(word)));
      const pages = [...new Set(wordRefs.map(word => locations.get(wordKey(word))))];
      return {...unit, wordRefs, page:pages[0], pages};
    }).filter(unit => unit.wordRefs.length));
  }
  if (reader.corpus === "quran" && verseMode()) {
    const units = pageVerseUnits(corpora.quran.sections, reader.page),
      anchor = units.findIndex((u) => u.id === reader.anchorId);
    return units.slice(Math.max(0, anchor)).map(spokenVerseUnit);
  }
  if (reader.corpus === "quran")
    return unitsFromAyah(
      pageUnits.filter((u) => u.page === reader.page),
      reader.anchorId,
    );
  return [section(reader.corpus, reader.sid).units[reader.index]];
}
function displayUnits() {
  if (!session && reader.corpus === "quran")
    return pageUnits.filter((u) => u.page === reader.page);
  return currentUnits();
}
function currentCorpus() {
  return session?.corpus || reader.corpus;
}
function unitName(unit) {
  return unit[0].toUpperCase() + unit.slice(1);
}
function confirmedUnits(lesson) {
  return confirmedLessonUnits(lesson, id => findUnit(lesson.corpus, id));
}
function lessonExitSummary(lesson) {
  const ids = confirmedUnits(lesson);
  if (!ids.length) return "Tu pourras reprendre les passages restants aujourd’hui ou un autre jour.";
  const count = ids.length;
  const unit = corpora[lesson.corpus].unit;
  const label = unit + (count > 1 && unit !== "vers" ? "s" : "");
  if (lesson.corpus === "quran" && ids.some(id => id.startsWith("p")))
    return "Les passages maîtrisés seront enregistrés. Tu pourras reprendre aujourd’hui ou un autre jour.";
  return `${count} ${label} ${count > 1 ? "seront enregistrés" : "sera enregistré"}. Tu pourras reprendre aujourd’hui ou un autre jour.`;
}
function readerView() {
  const corpus = currentCorpus(),
    units = currentUnits(),
    s = section(corpus, !session ? reader.sid : units[0].id.split(":")[0]),
    sheets = readerSheets();
  const pageReview = currentPageReview();
  reader.sheet = Math.max(0, Math.min(reader.sheet || 0, sheets.length - 1));
  const hidden = isHidden(),
    sheet = sheets[reader.sheet];
  return readingView(
    {
      corpus,
      readingMode: quranReadingMode(db.settings.quranReadingMode),
      matnPhonetic: matnPhonetic(),
      phoneticAvailable: corpus!=="quran"&&units.every(u=>Boolean(unitPhonetic(corpus,u))),
      verseMode: verseMode(),
      quranTextSize: quranTextSize(db.settings.quranTextSize),
      verseHTML:
        corpus === "quran" && verseMode()
          ? verseReadingHTML(
              {
                units: session ? units : [],
                sections: corpora.quran.sections,
                resolve: (id) => findUnit("quran", id),
                size: db.settings.quranTextSize,
                wordPlaying: playingWord,
                printedPlaying: playingPrintedWord,
                tajweed: tajweedData,
              },
              esc,
            )
          : "",
      swipeHint: false,
      title: session?.current.dailyMatn ? corpusName(corpora[corpus]) : s.name,
      subtitle: session?.current.dailyMatn
        ? "Tout l’acquis · récitation quotidienne"
        : corpus === "quran"
          ? `Page ${sheet.page} · ${session ? (session.current.kind === "review" ? "révision" : "portion du jour") : "lecture libre"}`
          : `${unitName(corpora[corpus].unit)} ${units[0].n}${units.length > 1 ? "–" + units.at(-1).n : ""} · ${s.name}`,
      session: Boolean(session),
      pageReview: pageReview && {
        ...pageReview,
        matn:corpus !== "quran",
        unitName:corpora[corpus].unit,
        unitNumber:units[0].n,
        retries: session?.pageRetries || 0,
        verses: pageReview.ayahs.map(id => ({
          id,
          text: corpus === "quran" ? resolveQuran(id)?.wordRefs.filter(w => pageReview.words.includes(wordKey(w))).map(w => w.text).join(" ") || "" : findUnit(corpus,id)?.text || "",
        })),
      },
      repairTargets: pageReview?.circuit === "reparation" && corpus === "quran"
        ? (session.program.pageState[pageReview.page]?.weakPoints || []).filter(id => pageReview.ayahs.includes(id)) : [],
      junctionContext: session ? junctionContext(session.current,session.program) : null,
      exerciseKind:session?.current.exerciseKind,
      comparison:session?.current.exerciseKind === "similar" ? units.map(u=>u.text) : null,
      exercisePrompt:session?.current.exerciseKind === "random" ? units[0].text.split(/\s+/).slice(0,3).join(" ") : "",
      exitSummary: session ? lessonExitSummary(session) : "",
      mushaf: printedLearning(),
      matnLyrics: !session && corpus !== "quran",
      lyricsHTML:
        !session && corpus !== "quran"
          ? (playing?matnLyrics:matnLibraryHTML)(
              matnPhonetic()?phoneticCorpus(corpora[corpus]):corpora[corpus],
              {
                phonetic:matnPhonetic(),
                sid: reader.sid,
                index: reader.index,
                hidden,
                playing,
                revealed: reader.revealedAyahs || [],
              },
              esc,
            )
          : "",
      recognitionAllowed: recognitionAvailable(corpus, session?.current),
      stepTitle: session?.current.dailyMatn
        ? `Récite ${units.length > 1 ? "les" : "le"} ${corpora[corpus].unit}${units.length > 1 && corpora[corpus].unit !== "vers" ? "s" : ""} ${units[0].n}${units.length > 1 ? " à " + units.at(-1).n : ""}`
        : session?.current.kind === "review"
          ? [((session.current.circuit || session.current.exerciseKind) && session.current.label), reviewRangeLabel(units, reviewOptions(session.program))].filter(Boolean).join(" · ")
          : session?.current.label,
      practiceKind: session?.current.practiceKind || session?.current.kind,
      stepIndex: session?.index || 0,
      stepCount: session?.steps.length || 0,
      phase: session?.phase,
      listened: session?.listened || 0,
      listenGoal:
        session?.listenTarget ?? listeningGoal(session?.program.memo.repeat),
      audioRunning: Boolean(session?.audioRunning),
      needsAudio: lessonOptions().needsAudio,
      hasAudio: units.every((u) => hasUnitAudio(corpus, u)),
      hidden,
      playing,
      audioLoading:freeAudioLoading,
      unitLabel:corpora[corpus].unit,
      repeatNow,
      playbackRate: db.settings.playbackRate,
      recognitionModel: db.settings.recognitionModel,
      voice,
      voiceLabel: voiceLabel(),
      voiceHint: voiceHint(),
      sheet: reader.sheet,
      sheets: sheets.length,
      textHTML:
        simpleLearning() && !printedLearning()
          ? session.phase === "listen"
            ? `<div class="lyric-track">${sheet.units.map((u) => learningText(u, hidden)).join("")}</div>`
            : sheet.units.map((u) => learningText(u, hidden)).join("")
          : corpus === "quran"
            ? ""
            : sheet.units.map((u) => verseHTML(corpus, u, hidden)).join(""),
      first:
        corpus === "quran"
          ? reader.page <= 1
          : reader.index === 0 && Number(reader.sid) === 1,
      last:
        corpus === "quran"
          ? reader.page >= 604
          : reader.index >= s.units.length - 1 &&
            Number(reader.sid) >= corpora[corpus].sections.length,
      position:
        corpus === "quran"
          ? `${reader.page} / 604`
          : `${unitName(corpora[corpus].unit)} ${units[0].n} / ${corpora[corpus].sections.at(-1).last}`,
    },
    { button, icon, esc },
  );
}
function learningText(u, hidden) {
  if (matnPhonetic()) u = phoneticUnit(currentCorpus(), u);
  const text = hidden
    ? '<span class="learning-veil" aria-label="Texte caché"></span>'
    : u.attribution ? matnUnitTextHTML(u, esc, true)
    : u.parts && u.text === u.parts.join(" ")
      ? versePartsHTML(u.parts,esc,u.phonetic)
      : matnTextHTML(u.text,esc,u.phonetic);
  return `<div class="learning-unit"><p>${text}</p></div>`;
}
function verseHTML(corpus, u, hidden) {
  if (matnPhonetic() || u.attribution) {
    const reading = matnPhonetic() ? phoneticUnit(corpus, u) : u;
    const text = matnUnitTextHTML(reading, esc, true);
    return `<div class="verse ${hidden ? 'matn-hidden' : ''}" data-verse="${esc(u.id)}"><p lang="${reading.phonetic ? 'fr' : 'ar'}" dir="${reading.phonetic ? 'ltr' : 'rtl'}">${text}</p></div>`;
  }
  if(corpus!=="quran"&&u.parts?.length===2)return `<div class="verse ${hidden?'matn-hidden':''}" data-verse="${esc(u.id)}"><p>${versePartsHTML(u.parts,esc)}</p></div>`;
  const ref = phonetics[u.id],
    active = voice.text;
  let words = u.text
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => ({ word, status: "waiting" }));
  if (corpus === "quran" && active) {
    const offset = currentUnits()
      .slice(
        0,
        currentUnits().findIndex((x) => x.id === u.id),
      )
      .reduce((n, x) => n + x.text.split(/\s+/).length, 0);
    if (voice.result)
      words = voice.result.words.slice(offset, offset + words.length);
    else if (corpus === "quran" && ref && currentUnits().length === 1)
      words = wordsStatus(
        words.map((w) => w.word),
        ref.aya_phonemes_list,
        voice.text,
        voice.final,
      ).words;
  }
  return `<div class="verse ${playing === u.id ? "playing" : ""}" data-verse="${u.id}"><p>${words.map((w, i) => `<span data-word="${i}" class="word ${w.status} ${wordHidden(hidden, u.wordRefs ? `${u.wordRefs[i].s}:${u.wordRefs[i].a}` : u.id, reader.revealedAyahs, w.status, recognitionAvailable(corpus, session?.current)) ? "veiled" : ""}">${esc(w.word)}</span>`).join(" ")}</p></div>`;
}
function voiceLabel() {
  return (
    modelLabel(db.settings.recognitionModel) +
    " · " +
    {
      idle: recognition.loaded ? "Moteur prêt" : "Sur cet appareil",
      loading: "Chargement du modèle…",
      listening: "Micro actif",
      finishing: "Analyse de la fin…",
      done: "Récitation terminée",
      file: "Analyse du fichier…",
      error: "Essai interrompu",
    }[voice.status]
  );
}
function voiceHint() {
  if (voice.status === "listening" && voice.locating)
    return session ? "Récite quelques mots du passage à réviser." : "Récite quelques mots pour retrouver ton verset.";
  return voice.status === "listening"
    ? "Je t’écoute. Récite, puis touche le carré pour terminer."
    : voice.status === "loading"
      ? "Préparation du modèle local. Le premier chargement peut prendre un moment."
      : voice.status === "finishing" || voice.status === "file"
        ? "Le modèle écoute et compare les sons…"
        : "Touche le micro, attends « Micro actif », puis commence à réciter.";
}
function feedbackHTML() {
  if (voice.error)
    return `<p class="error" role="alert">${esc(voice.error)}</p>`;
  if (!voice.text)
    return voice.final
      ? '<p class="muted">Aucun son reconnu. Réessaie dans un endroit calme.</p>'
      : "";
  return `<div class="legend"><span><i class="green"></i> ✓ Repéré · trait plein</span><span><i class="amber"></i> × À vérifier · zigzag</span></div><p class="small muted">${voice.final ? "Compare les repères avec ta récitation." : "Le suivi se précise au fil de la récitation."}</p>`;
}
function reminderItems(at = new Date()) {
  const date = localDay(at);
  const memo = db.programs.map((p) => {
    const x = programmePlan(p, date);
    const ids = [...x.recent, ...x.revision].flatMap((b) => b.ids || b.units || []),
      id = ids[0] || x.fresh[0];
    const name =
      p.corpus === "quran" && id
        ? section(p.corpus, id.split(":")[0])?.name
        : null;
    return {
      key: "memo:" + p.id,
      kind: "memo",
      name: p.name,
      topic: name ? "sourate " + name : corpora[p.corpus]?.name || p.name,
      review: ids.length,
      fresh: x.fresh.length,
      paused: p.paused,
      archived: p.archived,
    };
  });
  return [...memo, ...books.reminderItems(at)];
}
function reminderSnapshot() {
  return {
    settings: db.settings.reminders,
    itemsAt: reminderItems,
    lastSeen: db.settings.reminderLastSeen || Date.now(),
  };
}
function reminderPanel() {
  return remindersView(
    {
      settings: db.settings.reminders,
      items: reminderItems().filter((i) => !i.paused && !i.archived),
      status: reminders?.status || { native: false },
    },
    esc,
  );
}
function settings() {
  const selected = db.settings.appearance || "system";
  const options = [["system", "Automatique"], ["light", "Clair"], ["dark", "Sombre"]];
  const appearance = `<section class="card form-card"><h2>Apparence</h2><label>Thème<select id="appearance">${options.map(([value, label]) =>
    `<option value="${value}" ${selected === value ? "selected" : ""}>${label}</option>`,
  ).join("")}</select></label></section>`;
  return `${title("Mon espace")}${appearance}<form id="revision-budget" class="card form-card"><h2>Temps de révision</h2><label>Minutes par jour<input type="number" name="minutes" min="5" max="240" required value="${reviewMinutes(db.settings.reviewMinutes)}"></label><button class="btn secondary" type="submit">Enregistrer</button></form>${reminderPanel()}<section class="card"><span class="tag">HORS CONNEXION</span><h2>Hors connexion</h2>${button("Préparer l’accès hors connexion", "offline", "primary block", offlineBusy ? "disabled" : "")}<p id="offline-progress" class="small muted"></p><p class="small muted">Pour le Coran, télécharge les audios des passages souhaités depuis la lecture.</p></section><section class="card form-card">${modelPicker(db.settings.recognitionModel)}<p class="small muted">Le modèle 3.1 fonctionne sur cet appareil.</p><h2>Audio</h2><label>Récitateur<select id="reciter">${[
    ["minshawi", "Minshawi · murattal"],
    ["husary", "Husary · murattal"],
    ["alafasy", "Mishary Alafasy"],
  ]
    .map(
      ([id, name]) =>
        `<option value="${id}" ${db.settings.reciter === id ? "selected" : ""}>${name}</option>`,
    )
    .join(
      "",
    )}</select></label><label>Voix des mots<select id="word-voice"><option value="quran-com" ${wordVoice(db.settings.wordVoice) === "quran-com" ? "selected" : ""}>Mots détachés · Quran.com</option><option value="minshawi" ${wordVoice(db.settings.wordVoice) === "minshawi" ? "selected" : ""}>Minshawi · extraits</option></select></label><label class="sound-choice"><input type="checkbox" id="mistake-sound" ${db.settings.mistakeSound !== false ? "checked" : ""}> Son discret pour les écarts stables</label><label>Répétitions en lecture libre<input type="number" id="repeat" min="1" max="20" value="${db.settings.repeat}"></label></section><section class="card"><h2>Sauvegarde</h2><div class="row">${button("Exporter", "export", "secondary")}<label class="btn secondary file-label">Importer<input type="file" id="backup-file" accept="application/json" hidden></label></div>${button("Installer Sakina.me", "install", "text block")}<p class="small muted">Sur iPhone : Safari → Partager → Sur l’écran d’accueil.</p></section><details class="card"><summary>À propos du suivi vocal</summary><p class="small muted">Sakina.me · version 1.34.0</p><p>Zipformer Quran v3.1 · Quran Lab, via ReciteQuran et le moteur local sherpa-onnx. Reconnaissance des phonèmes en Hafs. Retours expérimentaux, sans validation automatique du tajwid.</p><p>Application personnelle et gratuite. Aucune publicité, aucun compte, aucun envoi d’audio.</p><a href="vendor/LICENSE-ReciteQuran.txt">Conditions ReciteQuran</a> · <a href="THIRD_PARTY_NOTICES.txt">Sources et licences</a></details>`;
}
async function resetVoice() {
  errorStreak.reset();
  retryMistakes.reset();
  mistakes.reset();
  alignment.reset();
  activeRecitationScope = null;
  await recognition.stop(false);
  if (voice.status === "error") {
    recognition.dispose();
    recognition = new Recognition(db.settings.recognitionModel);
    attachRecognition();
  }
  voice = { status: "idle", text: "", final: false };
}
const emptyCues = new Map();
let freeRecitationScope, activeRecitationScope, recitationSilence;

function voiceBusy() {
  return ["loading", "listening", "finishing", "file"].includes(voice.status);
}
function cues() {
  return voice.cues || emptyCues;
}
function revealRecognizedWords() {
  return recognitionAvailable(currentCorpus(), session?.current) && !reader.maskRecognized;
}

function makeRecitationScope(refs, pages) {
  return {
    refs, pages,
    payload: {
      words: refs.map(word => word.text),
      reference: refs.map(word =>
        phonetics[`${word.s}:${word.a}`]?.aya_phonemes_list[word.w - 1] || ""),
    },
  };
}

function prepareRecitation() {
  reader.maskRecognized = false;
  recitationSilence = null;
  if (session) {
    const pageByWord = new Map();
    for (const {page} of readerSheets())
      for (const line of pageIndex[page - 1].lines)
        for (const word of line.words) pageByWord.set(wordKey(word), page);
    const refs = currentUnits().flatMap(unit => unit.wordRefs || []);
    activeRecitationScope = makeRecitationScope(refs, refs.map(word => pageByWord.get(wordKey(word))));
    return;
  }
  if (!freeRecitationScope) {
    const refs = [], pages = [];
    for (const page of pageIndex)
      for (const line of page.lines)
        for (const word of line.words) {
          refs.push(word);
          pages.push(page.n);
        }
    freeRecitationScope = makeRecitationScope(refs, pages);
  }
  // Each new recording starts with fresh feedback, even in the same scope.
  activeRecitationScope = {...freeRecitationScope, payload:{...freeRecitationScope.payload}};
}

function updateReviewLocation(page) {
  const label = root.querySelector(".reader-head .small");
  if (label) label.textContent = `Page ${page} · révision`;
}
function followRecitation(scope, index) {
  const ref = scope.refs[index], page = scope.pages[index];
  if (!ref || !page) return;
  const id = `${ref.s}:${ref.a}`;
  const focus = `${page}/${id}:${ref.w}`;
  if (focus === voice.focus) return;
  voice.focus = focus;
  if (session) {
    const sheet = readerSheets().findIndex(item => item.page === page);
    if (sheet >= 0) reader.sheet = sheet;
    updateReviewLocation(page);
  } else updateBookReadingPlace(findUnit("quran", id), page);
  if (verseMode()) {
    const scroller = root.querySelector(".quran-verse-scroll");
    if (!session) jumpInVerseBook?.(id);
    followQuranVerse(scroller, id, wordKey(ref));
  } else centerMushafVerse(id, page, ref.w);
}

function updateRecitationMask() {
  updateMushaf(cues(), isHidden(), reader.revealedAyahs, revealRecognizedWords());
  refreshRecitationWords();
  updateVisibilityControls();
}
function refreshRecitationWords() {
  const scroller = root.querySelector(".quran-verse-scroll");
  if (!scroller) return;
  const hidden = isHidden();
  scroller.classList.toggle("recitation-veiled", hidden);
  const states = cues(), reveal = revealRecognizedWords();
  const revealed = new Set(reader.revealedAyahs);
  for (const el of scroller.querySelectorAll(".quran-word")) {
    const {id, position, coordinate} = el.dataset;
    const positions = coordinate === "printed" ? [position]
      : wordAudio.printedFor(id, Number(position)) || [position];
    const values = positions.map(word => states.get(`${id}:${word}`) || "waiting");
    const status = values.includes("check") ? "check"
      : values.every(value => value === "heard") ? "heard" : "waiting";
    el.classList.toggle("is-heard", status === "heard");
    el.classList.toggle("is-check", status === "check");
    el.classList.toggle("recitation-hidden", hidden && !revealed.has(id)
      && !(reveal && status !== "waiting"));
  }
}
function updateVisibilityControls() {
  const toggle = root.querySelector(".reader-visibility");
  if (!toggle) return;
  const hidden = isHidden();
  toggle.dataset.action = hidden ? "show-text" : "hide-text";
  toggle.textContent = hidden ? "Afficher" : "Cacher";
  toggle.setAttribute("aria-label", hidden ? "Afficher le texte" : "Cacher le texte");
  const reveal = root.querySelector('[data-action="reveal-next"]');
  if (reveal) reveal.hidden = !hidden;
}
function ensureMode() {
  if (!recognitionAvailable(currentCorpus(), session?.current))
    throw Error(
      "La reconnaissance est proposée uniquement en révision et en lecture libre du Coran.",
    );
}
// Word colours are repainted at most once per frame, from the latest comparison only.
let voicePaint = null;
function paintVoice(job) {
  const idle = !voicePaint;
  voicePaint = job;
  if (!idle) return;
  requestAnimationFrame(() => {
    const run = voicePaint;
    voicePaint = null;
    run?.();
  });
}

// Someone who already used the microphone gets the model warmed up before tapping it.
const MIC_USED = "sakina.mic-used";
function micUsed() {
  try {
    return localStorage.getItem(MIC_USED) === "1";
  } catch {
    return false;
  }
}
function rememberMicUse() {
  try {
    localStorage.setItem(MIC_USED, "1");
  } catch {
    // Private mode: the model simply loads on the first tap, as before.
  }
}

function attachRecognition() {
  recognition.addEventListener("result", ({ detail: r }) => {
    const scope = activeRecitationScope;
    if (view !== "reader" || !scope) return;
    const heard = r.text || r.tokens?.join("") || "";
    if (!r.final && heard === voice.text) return;
    voice.text = heard;
    const epoch = recognition.generation;
    alignment.compare(
      {recitation:true, scope:scope.payload, heard, epoch, settled:r.final},
      (result) => paintVoice(() => {
        if (scope !== activeRecitationScope || epoch !== recognition.generation) return;
        voice.locating = result.locating;
        if (r.final) {
          voice.final = true;
          voice.status = "done";
        }
        const next = new Map(result.matches.map(([index,status]) => [wordKey(scope.refs[index]),status]));
        const old = cues();
        if (next.size !== old.size || [...next].some(([key,status]) => old.get(key) !== status))
          voice.cues = next;
        if (result.frontier !== null) {
          const advanced = result.frontier !== voice.frontier;
          if (advanced) reader.maskRecognized = false;
          if (advanced || !voice.focus) followRecitation(scope, result.frontier);
          voice.frontier = result.frontier;
        }
        if (!result.locating) voice.check = result.check;
        if (result.check !== null && result.check !== undefined) {
          const key = wordKey(scope.refs[result.check]);
          if (retryFrontierKey !== key) {
            retryMistakes.reset();
            retryFrontierKey = key;
          }
          if (speechAttempts.hasEvidence(heard) &&
              retryMistakes.inspect([{word:key,status:"check"}], performance.now(), r.final)) {
            const strong = errorStreak.inspect(key, "check", speechAttempts.id, heard);
            mistakeSound(strong);
            if (strong) navigator.vibrate?.([180,80,180]);
          }
        } else {
          retryMistakes.reset();
          errorStreak.reset();
        }
        updateRecitationMask();
        updateVoiceDOM();
      }),
      (error) => {
        voice.error = error;
        if (r.final) voice.status = "error";
        updateVoiceDOM();
      },
    );
  });
  recognition.addEventListener("error", ({ detail }) => {
    voice.error = detail;
    voice.status = "error";
    recognition.stop(false);
    updateVoiceDOM();
  });
  recognition.addEventListener("level", ({ detail }) => {
    const now = performance.now();
    if (speechAttempts.level(detail, now, voice.text)) retryMistakes.reset();
    if (detail < .012) recitationSilence ??= now;
    else {
      if (recitationSilence !== null && now - recitationSilence >= 2600 && voice.text) {
        alignment.reset();
        recognition.resetSegment();
        voice.text = "";
        voice.locating = true;
        voice.focus = null;
      }
      recitationSilence = null;
    }
    const el = document.querySelector("#mic-level");
    if (el) el.style.width = Math.min(100, detail * 700) + "%";
  });
  recognition.addEventListener("limit", () => {
    voice.status = "finishing";
    updateVoiceDOM();
  });
}
function updateVoiceDOM() {
  root
    .querySelectorAll(".quran-verse-block")
    .forEach((el) =>
      el.classList.toggle("is-playing", el.dataset.verseKey === playing),
    );
  root
    .querySelectorAll(".quran-word")
    .forEach((el) =>
      el.classList.toggle(
        "is-speaking",
        (el.dataset.coordinate === "printed"
          ? playingPrintedWord
          : playingWord) === `${el.dataset.id}:${el.dataset.position}`,
      ),
    );
  const lyric = root.querySelector(".matn-lyrics");
  lyric
    ?.querySelector(".matn-lyric-current")
    ?.classList.toggle(
      "is-playing",
      Boolean(playing && lyric.dataset.focus === playing),
    );
  updateMushafPlayback(playing, playingPrintedWord);
  const play = document.querySelector(
    '[data-action="listen"], [data-action="lesson-listen"], [data-action="stop-audio"]',
  );
  if (play) {
    const running = Boolean(playing || session?.audioRunning || freeAudioLoading);
    play.dataset.action = running
      ? "stop-audio"
      : simpleLearning()
        ? "lesson-listen"
        : "listen";
    play.setAttribute(
      "aria-label",
      running ? "Arrêter l’écoute" : "Écouter le passage",
    );
    play.innerHTML = running
      ? '<span class="stop-square"></span>'
      : icon("play");
  }
  const set = (q, value) => {
    const el = document.querySelector(q);
    if (el) el.textContent = value;
  };
  if (root.querySelector(".recitation-status")) {
    set("#engine-status", {
      idle: freeAudioLoading ? "Chargement de l’audio…" : playing ? "Écoute en cours" : "",
      loading: "Tarteel · démarrage…",
      listening: voice.locating ? "Tarteel · recherche du verset" : "Tarteel · micro actif",
      finishing: "Tarteel · analyse de la fin…",
      done: voice.cues?.size ? "Récitation terminée" : "Aucun verset repéré",
      file: "Analyse du fichier…",
      error: "",
    }[voice.status] || "");
  } else set("#engine-status", voiceLabel());
  set("#voice-hint", voiceHint());
  set("#phoneme-output", voice.text);
  const feedback = document.querySelector("#voice-feedback");
  if (feedback) feedback.innerHTML = root.querySelector(".recitation-status") && !voice.error ? "" : feedbackHTML();
  const mic = document.querySelector(".mic");
  const rating = root.querySelector('[data-action="open-ratings"]');
  if (rating) rating.disabled = voiceBusy() || Boolean(playing);
  const mastery = document.querySelector('[data-action="mastery-confirm"]');
  if (mastery)
    mastery.disabled = !canCompleteLesson({
      ...lessonOptions(),
      busy:
        Boolean(playing) ||
        ["loading", "listening", "finishing", "file"].includes(voice.status),
    });
  if (mic) {
    if (mic.dataset.status === voice.status) return;
    mic.dataset.status = voice.status;
    mic.classList.toggle("recording", voice.status === "listening");
    mic.disabled = ["loading", "finishing", "file"].includes(voice.status);
    mic.innerHTML =
      voice.status === "listening"
        ? '<span class="stop-square"></span>'
        : icon("mic");
    mic.setAttribute(
      "aria-label",
      voice.status === "listening"
        ? "Arrêter la récitation"
        : "Vérifier avec le micro (facultatif)",
    );
  }
}
attachRecognition();
async function openReader(corpus, sid, index = 0) {
  const returnView = view === "reader" ? reader.returnView : view;
  stopPlayback();
  await resetVoice();
  session = null;
  reader = {
    returnView,
    corpus,
    sid,
    index,
    page:
      corpus === "quran" ? section(corpus, sid).units[index]?.page || 1 : null,
    anchorId: corpus === "quran" ? section(corpus, sid).units[index]?.id : null,
    hidden: false,
    reveal: false,
  };
  view = "reader";
  db.last = { corpus, sid, index };
  stateSave();
  render();
  window.scrollTo(0, 0);
}
async function startProgram(id, mode = "daily") {
  const enrolled = db.programs.find((p) => p.id === id);
  const reopening = mode === "resume-today";
  const p = reopening ? reopenEarlyLesson(enrolled, day()) : enrolled;
  if (!p) return;
  if (reopening) mode = "daily";
  const checkpoint = lessonMemory(db, p.id);
  const restored = savedProgramLesson(p, checkpoint);
  if (restored) {
    stopPlayback();
    await resetVoice();
    if (reopening) db = {...db, programs: db.programs.map(program => program.id === id ? p : program)};
    session = restored.ratedPages?.length || restored.steps.some(step => step.circuit || step.afterLearning || step.exerciseKind) ? restored : regroupRemainingReviews(restored, reviewOptions(p));
    session.returnView = view === "reader" ? "home" : view;
    session.reviewStartedAt = Date.now();
    reader.hidden = checkpoint.hidden;
    reader.reveal = checkpoint.reveal;
    reader.sheet = checkpoint.sheet;
    const nextReview = currentPageReview();
    if (nextReview) {
      const sheet = readerSheets().findIndex(entry => entry.page === nextReview.page);
      if (sheet >= 0) reader.sheet = sheet;
    }
    reader.revealedAyahs = checkpoint.revealedAyahs || [];
    reader.followId = checkpoint.followId || null;
    view = "reader";
    db.lastDaily = { type: "memorisation", id };
    stateSave();
    render();
    if (verseMode() && nextReview) scrollToPageReview(nextReview);
    return;
  }
  if (!reopening && mode === "daily" && canContinueToday(p)) mode = "extra";
  const ending = mode === "ending" ? finishSurahOffer(p) : null;
  const extra = mode === "extra" && canContinueToday(p);
  const dailyPlan = mode === "daily" ? prog(p) : null;
  const optionalWhole = mode === "whole-review" ? prog(p).optionalWhole : null;
  const proposed = extra ? extraLessonUnits(p, day(), M) : [];
  const additional = p.corpus === "quran" ? quranLessonPortion(proposed, corpora.quran.sections) : proposed;
  const fresh = ending?.ids || dailyPlan?.fresh || additional;
  const includeReviews = Boolean(dailyPlan);
  const finishSurah = Boolean(ending);
  const extraLesson = Boolean(extra);
  const steps = [],
    targets = learningTargets(
      p.corpus,
      fresh.map((id) => findUnit(p.corpus, id)),
    ),
    byId = Object.fromEntries(targets.map((u) => [u.id, u]));
  for (const step of targets.length
    ? M.learningSteps(
        targets.map((u) => u.id),
        p.memo.group,
      )
    : []) {
    const first = byId[step.ids[0]].n,
      last = byId[step.ids.at(-1)].n,
      label = {
        single: `${unitName(corpora[p.corpus].unit)} ${first}`,
        group: `Ensemble · ${first}–${last}`,
        link: `Relier · ${first}–${last}`,
        test: "Toute la portion de mémoire",
      }[step.kind];
    steps.push({
      ...step,
      practiceKind: step.kind,
      kind: "new",
      label,
      test: step.kind === "test",
    });
  }
  if (includeReviews) {
    const reviews = plannedReviews(p);
    const after = reviews.filter(step => step.afterLearning || step.circuit?.startsWith("entretien"));
    const before = reviews.filter(step => !after.includes(step));
    steps.splice(0, steps.length, ...orderedLessonSteps(before, steps), ...after);
  }
  if (optionalWhole) steps.push(optionalWhole);
  if (!steps.length) {
    toast(reopening ? "Il ne reste rien dans ta séance du jour." : "Ta séance est terminée pour aujourd’hui.");
    return;
  }
  stopPlayback();
  await resetVoice();
  if (reopening) db = {...db, programs: db.programs.map(program => program.id === id ? p : program)};
  const returning = dailyPlan?.returning;
  if (returning && p.returnStartedOn !== returning.start) p.returnStartedOn = returning.start;
  session = {
    program: p,
    returnView: view === "reader" || finishSurah ? "home" : view,
    reviewStartedAt:Date.now(),
    corpus: p.corpus,
    targets: byId,
    portionIds: fresh,
    finishSurah,
    extraLesson,
    endsAtSurahBoundary: Boolean(dailyPlan?.endsAtSurahBoundary),
    steps,
    index: 0,
    current: steps[0],
    listened: 0,
    listenTarget: listeningGoal(p.memo.repeat),
    audioRunning: false,
    phase: steps[0].kind === "review" || steps[0].test ? "recite" : "listen",
  };
  db.lastDaily = { type: "memorisation", id };
  reader.reveal = false;
  reader.hidden = session.phase === "recite";
  reader.revealedAyahs = [];
  reader.sheet = 0;
  view = "reader";
  render();
  if (session.phase === "listen" && lessonOptions().needsAudio) await listen();
}
let freeAudioLoading=false;
let listenRun = 0;
function stopPlayback() {
  freeAudioLoading=false;
  listenRun++;
  audio.stop();
  if (session) session.audioRunning = false;
  playing = null;
  playingWord = null;
  playingPrintedWord = null;
  repeatNow = 0;
  updateMushafPlayback(null, null);
  centerMushafVerse(null);
}
async function listen(units = currentUnits(), extra = false, options = {}) {
  if (session?.current.kind === "review") session.reviewAudioUsed = true;
  if(!session)freeAudioLoading=true;
  const token = ++listenRun,
    lesson = session,
    step = session?.current,
    returnToRecite = session?.phase === "recite";
  if (session && !options.readingOnly) {
    session.listenTarget ??= listeningGoal(session.program.memo.repeat);
    if (extra || session.listenTarget <= session.listened)
      session.listenTarget = session.listened + 1;
    session.audioRunning = true;
    session.phase = "listen";
    reader.followId = units[0]?.id;
    reader.reveal = true;
    reader.hidden = false;
    reader.revealedAyahs = [];
  }
  const completePortion =
    session &&
    !options.readingOnly &&
    units.length === currentUnits().length &&
    units.every((u, i) => u.id === currentUnits()[i].id);
  const startListened = session?.listened || 0;
  const repeats =
    options.repeats ??
    (session
      ? () => Math.max(0, lesson.listenTarget - startListened)
      : db.settings.repeat);
  playingWord = options.word ? `${units[0].id}:${options.word}` : null;
  await resetVoice();
  voice.status = "idle";
  render();
  const reciter = options.reciter || db.settings.reciter;
  if (currentCorpus() === "quran" && !options.word)
    await wordAudio.prepare(units, reciter).catch(() => {});
  if (token !== listenRun) return;
  try {
    const wholeTrack=options.whole&&corpora[currentCorpus()].continuousAudio;
    const playAudio=wholeTrack?(corpus,items,reciter,...args)=>audio.playContinuous(corpus,items,wholeTrack,reciter,...args):audio.play;
    await playAudio(
      currentCorpus(),
      units,
      reciter,
      repeats,
      (u, rep) => {
        freeAudioLoading=false;
        playing = u?.id || null;
        if (!u) {
          playingWord = null;
          playingPrintedWord = null;
        } else if (options.word) {
          playingWord = options.wordCursor?.canonical
            ? `${u.id}:${options.wordCursor.canonical}`
            : null;
          playingPrintedWord =
            u.printedWordKey ||
            (options.wordCursor?.printed
              ? `${u.id}:${options.wordCursor.printed}`
              : null);
        } else {
          playingWord = null;
          playingPrintedWord = null;
        }
        repeatNow = rep;
        if (u && simpleLearning()) followLearningAudio(u.id);
        else if (u && options.whole) {
          const chapter = corpora[currentCorpus()].sections.find((ch) =>
            ch.units.some((v) => v.id === u.id),
          );
          if (chapter) {
            reader.sid = chapter.id;
            reader.index = chapter.units.findIndex((v) => v.id === u.id);
            reader.sheet = 0;
            render();
          }
        }
        if (!u && session === lesson && session) session.audioRunning = false;
        if(!u&&!session&&currentCorpus()!=="quran"){reader.followMatnOnReturn=true;render();}
        document
          .querySelectorAll(".verse")
          .forEach((el) =>
            el.classList.toggle("playing", el.dataset.verse === playing),
          );
        const e = document.querySelector("#listen-status");
        if (e)
          e.textContent = u
            ? `Écoute ${rep} · ${corpora[currentCorpus()].unit} ${u.n}`
            : "Écoute terminée.";
        updateVoiceDOM();
        if (u && !options.word && currentCorpus() === "quran") followQuranAudio(u);
        else if (!u) centerMushafVerse(null);
      },
      () => {
        if (completePortion && session === lesson && session.current === step) {
          session.listened++;
          updateLessonControls();
        }
      },
      (u, time, duration) => {
        if (currentCorpus() === "quran" && !options.word) {
          const position = wordAudio.cursor(u.id, time, reciter),
            canonical = position.canonical
              ? `${u.id}:${position.canonical}`
              : null,
            printed = position.printed ? `${u.id}:${position.printed}` : null;
          if (canonical !== playingWord || printed !== playingPrintedWord) {
            playingWord = canonical;
            playingPrintedWord = printed;
            if (printedLearning())
              updateMushafLearning(learningAppearance(), isHidden());
            updateVoiceDOM();
          }
        }
        if (currentCorpus() === "quran" && !options.word) followQuranAudio(u, time, duration);
        else followLearningTime(u.id, time, duration);
      },
    );
    if (
      session &&
      token === listenRun &&
      session === lesson &&
      session.current === step
    ) {
      session.audioRunning = false;
      if (returnToRecite) {
        session.phase = "recite";
        reader.hidden = true;
        reader.reveal = false;
      }
      render();
    }
  } catch (e) {
    if (token === listenRun && session === lesson) {
      freeAudioLoading=false;
      if (session) session.audioRunning = false;
      render();
      toast(e.message);
    }
  }
}
function updateLessonControls() {
  if (!session) return;
  rememberLesson(db, lessonCheckpoint(session, reader, day()));
  stateSave();
  const state = listeningProgress(session.listened, session.listenTarget),
    dots = document.querySelector("#lesson-dots");
  if (dots) {
    dots.setAttribute(
      "aria-label",
      `${state.completed} écoutes terminées sur ${state.target}`,
    );
    while (dots.children.length < state.dots.length)
      dots.append(document.createElement("i"));
    while (dots.children.length > state.dots.length)
      dots.lastElementChild.remove();
    state.dots.forEach((done, i) =>
      dots.children[i].classList.toggle("done", done),
    );
  }
  const remaining = document.querySelector("#listen-remaining");
  if (remaining) {
    remaining.textContent = String(state.remaining);
    remaining.setAttribute(
      "aria-label",
      `${state.remaining} écoutes restantes`,
    );
  }
  const add = document.querySelector('[data-action="add-listen"]');
  if (add)
    add.setAttribute(
      "aria-label",
      `Ajouter une écoute · ${state.remaining} écoutes restantes`,
    );
}
function followLearningAudio(id) {
  if (!simpleLearning() || session.phase !== "listen") return;
  const unit = followUnit(currentUnits(), id);
  if (!unit) return;
  const changed = reader.followId !== unit.id;
  reader.followId = unit.id;
  if (printedLearning()) {
    updateMushafLearning(learningAppearance(), isHidden());
    return;
  }
  const page = document.querySelector(".learning-page");
  if (!page || (!changed && page.classList.contains("hadith-page"))) return;
  reader.sheet = 0;
  page.innerHTML = `<div class="lyric-track">${learningText(unit, isHidden())}</div>`;
  page.scrollTop = 0;
  fitMatn();
  if (changed && !matchMedia("(prefers-reduced-motion: reduce)").matches)
    page.querySelector(".lyric-track").animate(
      [
        { transform: "translateY(6px)", opacity: 0.25 },
        { transform: "translateY(0)", opacity: 1 },
      ],
      { duration: 180, easing: "cubic-bezier(.2,.7,.2,1)" },
    );
}
function followQuranAudio(unit, time = 0, duration = 0) {
  if (verseMode()) {
    followQuranVerse(root.querySelector(".quran-verse-scroll"), unit.id);
    return;
  }
  const position = Number(playingPrintedWord?.split(":").at(-1));
  const pages = unit.pages || [unit.page];
  const page = pages.length === 1 ? pages[0] : pages.find(n => Number.isFinite(position) &&
    pageIndex[n - 1]?.lines.some(line => line.words.some(word => `${word.s}:${word.a}:${word.w}` === playingPrintedWord)))
    || playbackPage(unit, pageIndex, time, duration);
  centerMushafVerse(unit.id, page, position);
}
function followQuranVerse(scroller, id, ref = null) {
  const card = scroller?.querySelector(`[data-verse-key="${CSS.escape(id)}"]`);
  if (!card) return;
  const bounds = scroller.getBoundingClientRect();
  const word = ref && card.querySelector(`.quran-word[data-position="${ref.split(":").at(-1)}"]`);
  const rect = card.getBoundingClientRect();
  const target = word && rect.height > bounds.height ? word.getBoundingClientRect() : rect;
  const key = `${id}:${Math.round(target.top - rect.top)}`;
  if (scroller.dataset.followedAyah === key) return;
  scroller.dataset.followedAyah = key;
  const top = scroller.scrollTop + target.top - bounds.top + (Math.min(target.height, bounds.height) - bounds.height) / 2;
  scroller.scrollTo({ top, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
}

function followLearningTime(id, time, duration) {
  if (
    !simpleLearning() ||
    session.phase !== "listen" ||
    playing !== id ||
    !Number.isFinite(duration) ||
    duration <= 0
  )
    return;
  const page = document.querySelector(".learning-page.lyric-mode:not(.hadith-page)"),
    track = page?.querySelector(".lyric-track");
  if (!track) return;
  const overflow = Math.max(0, track.scrollHeight - page.clientHeight),
    progress = Math.min(1, Math.max(0, (time / duration - 0.12) / 0.76));
  if (overflow)
    page.scrollTo({
      top: overflow * progress,
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
}

async function advanceMastered() {
  const p = session.program,
    step = session.current;
  p.lastStudyOn = day();
  planCache.delete(p);
  if (step.exerciseKind === "milestone") p.lastMilestoneOn = day();
  if (step.exerciseKind === "random" && session.exerciseMissed) {
    const id = step.ids[0], coverage = pageCoverage([id],pageIndex,resolveQuran);
    const result = commitPageReviews(p,coverage.map(page=>({...page,rating:"mistake",verses:[id],circuit:"weekly"})),day(),crypto.randomUUID());
    p.pageState = result.pageState;
  }
  session.exerciseMissed = false;
  if (step.exerciseKind && ["junction","random","similar"].includes(step.exerciseKind) &&
      !session.steps.slice(session.index+1).some(next => ["junction","random","similar"].includes(next.exerciseKind))) p.lastWeeklyOn = day();
  if (step.kind === "review" && !step.exerciseKind) {
    p.memo = M.review(p.memo, step.ids, "good", day());
    if (p.corpus === "quran")
      for (const rotation of step.macroRotations || [step.macroRotation]) {
        p.memo = completeMacroReview(p.memo, rotation, day());
        p.memo = completeQuranRotation(p.memo,rotation,day());
      }
  }
  if (step.kind === "new" && step.test && session.endsAtSurahBoundary)
    p.finishedSurahLessonOn = day();
  if (step.kind === "new" && step.test) {
    const before = p.memo;
    const remaining = session.portionIds.filter(id => !before.items[id]);
    if (remaining.length) p.memo = M.learn(before, remaining, day());
    if (p.corpus === "quran") {
      p.pageState = addLearnedPages(p, session.portionIds, pageIndex, resolveQuran, day()).pageState;
      p.memo = registerLongCompletion(before, p.memo, corpora.quran.sections, resolveQuran, day());
      const previousLesson = before.log.filter(e => e.kind === "learn" && e.date < day()).at(-1);
      const previous = previousLesson?.ids?.at(-1);
      const next = session.portionIds[0];
      if (previous && next && !previous.startsWith("p") && !next.startsWith("p")) {
        const [sid,n] = previous.split(":");
        if (next === `${sid}:${Number(n)+1}`)
          session.steps = [...session.steps.slice(0,session.index+1),
            {ids:[previous,next],kind:"review",test:true,exerciseKind:"new-junction",label:"Relier les deux leçons"},
            ...session.steps.slice(session.index+1)];
      }
    }
  }
  stateSave();
  session.index++;
  if (session.index >= session.steps.length) {
    forgetLesson(db, p.id);
    stateSave();
    const wasEnding = session.finishSurah;
    session = null;
    if (!wasEnding && finishSurahOffer(p)) {
      openFinishSurah(p);
      return;
    }
    view = "home";
    render();
    toast(wasEnding ? "Sourate terminée. Les révisions sont prévues." : "Séance terminée. Les révisions sont prévues.");
    return;
  }
  session.current = session.steps[session.index];
  session.pageReviewId = null;
  session.ratedPages = [];
  session.reviewStartedAt = Date.now();
  session.reviewAudioUsed = false;
  session.pageRetries = 0;
  session.listened = 0;
  session.listenTarget = listeningGoal(p.memo.repeat);
  session.audioRunning = false;
  session.phase = session.current.test ? "recite" : "listen";
  reader.hidden = session.phase === "recite";
  reader.reveal = false;
  reader.revealedAyahs = [];
  reader.sheet = 0;
  render();
  if (session.phase === "listen" && lessonOptions().needsAudio) await listen();
}
let ratingInProgress = false;
async function recordPageRating(rating, source = "seul") {
  const lesson = session, coverage = currentPageReview();
  if (!coverage || !Object.hasOwn(PAGE_RATINGS, rating) || ratingInProgress) return;
  ratingInProgress = true;
  const verses = Array.from(root.querySelectorAll("#page-review-verses input:checked"), el => el.value);
  const selectedPage = root.querySelector("#page-review-verses")?.dataset.page;
  try {
    stopPlayback();
    if (voiceBusy() || session !== lesson) return;
    const eventId = lesson.pageReviewId || crypto.randomUUID();
    const date = day();
    const note = {date,eventId,source,circuit:lesson.current.circuit,rating,
      verses:Number(selectedPage) === coverage.page ? verses : []};
    const wordCount = lesson.corpus === "quran" ? pageIndex[coverage.page-1].lines.reduce((sum,line)=>sum+line.words.length,0) : 0;
    const elapsed = (Date.now() - (lesson.reviewStartedAt || Date.now())) / 60000;
    const measured = source === "seul" && !lesson.reviewAudioUsed && elapsed >= .12 && elapsed <= 20 && wordCount
      ? elapsed * wordCount / (coverage.words.length * (coverage.repetitions || 1)) : 0;
    const updated = {...(lesson.corpus === "quran"
      ? commitPageReviews(lesson.program,[{...coverage,...note,minutesPerPage:measured,
        budgetCost:wordCount ? pageMinutes(lesson.program.pageState)*coverage.words.length/wordCount*(coverage.repetitions||1) : 0}],date,eventId)
      : rateMatnPortion(lesson.program,circuitMatnPlan(lesson.program,date,M,id=>findUnit(lesson.corpus,id)).state[coverage.page],coverage,note)),lastStudyOn:date};
    const ratedPages = [...(lesson.ratedPages || []), coverage.page];
    const nextPage = reviewPages().find(({page}) => !ratedPages.includes(page));
    const nextSheet = nextPage ? Math.max(0, readerSheets().findIndex(sheet => sheet.page === nextPage.page)) : reader.sheet;
    const nextLesson = {...lesson, program: updated, pageReviewId: eventId, ratedPages,reviewStartedAt:Date.now(),reviewAudioUsed:false,pageRetries:0};
    const nextDb = {...db, programs: db.programs.map(p => p.id === updated.id ? updated : p)};
    rememberLesson(nextDb, lessonCheckpoint(nextLesson, {...reader, sheet: nextSheet}, day()));
    save(nextDb);
    db = nextDb;
    session = nextLesson;
    reader.sheet = nextSheet;
    if (nextPage) {
      render();
      if (verseMode()) scrollToPageReview(nextPage);
    } else {
      await resetVoice();
      await advanceMastered();
    }
  } finally {
    ratingInProgress = false;
  }
}
function scrollToPageReview(coverage) {
  if (!coverage) return;
  const target = verseMode()
    ? root.querySelector(`[data-verse-key="${CSS.escape(coverage.ayahs[0])}"]`)
    : root.querySelector(`.printed-page[data-page="${coverage.page}"]`);
  const scroller = verseMode() ? root.querySelector(".quran-verse-scroll") : root.querySelector("#reader-stage");
  if (target && scroller)
    scroller.scrollTop += target.getBoundingClientRect().top - scroller.getBoundingClientRect().top;
}
async function action(el) {
  if(el.dataset.guide){guide().action(el);return;}
  const a = el.dataset.action;
  if (view === "reader" && voiceBusy() && ["listen", "listen-word", "listen-reading-verse", "restart-step"].includes(a)) {
    toast("Arrête le micro pour lancer l’écoute.");
    return;
  }
  if (a === "confirm-surah-check" || a === "skip-surah-check") {
    const programme = db.programs.find(p => p.id === el.dataset.id && p.corpus === "quran");
    const surah = programme && surahChecks(programme).find(s => s.id === el.dataset.surah);
    if (!surah) return;
    const corrected = a === "confirm-surah-check";
    if (!corrected && !confirm(`Ajouter ${surah.name} à l’entretien ? Tu pourras toujours la faire corriger plus tard.`)) return;
    const updated = markSurahCheck(programme, surah.id, corrected ? "corrected" : "continue-alone", day());
    const next = {...db, programs:db.programs.map(p => p === programme ? updated : p)};
    save(next);
    db = next;
    render();
    return;
  }
  if (a === "page-mastered") {
    if (!session) return;
    await recordPageRating(masteryRating({ retries: session.pageRetries, audioUsed: session.reviewAudioUsed }), "seul");
    return;
  }
  if (a === "page-retry") {
    if (!session) return;
    stopPlayback();
    await resetVoice();
    session.pageRetries = (session.pageRetries || 0) + 1;
    render();
    if (session.corpus === "quran") scrollToPageReview(currentPageReview());
    toast("On reprend depuis le début. Réécoute si besoin, puis récite à nouveau.");
    return;
  }
  if (a === "rate-page") {
    await recordPageRating(el.dataset.rating, root.querySelector("#page-review-source")?.value || "seul");
    return;
  }
  if (a === "exercise-missed" && session?.current.exerciseKind === "random") {
    stopPlayback();
    await resetVoice();
    session.exerciseMissed = true;
    await advanceMastered();
    return;
  }
  if (a === "prayer-review") {
    await recordPageRating("clean","priere");
    return;
  }
  if (a === "open-solidity") {
    root.querySelector("#solidity-" + CSS.escape(el.dataset.id))?.showModal();
    return;
  }
  if (a === "close-solidity") {
    el.closest("dialog")?.close();
    return;
  }
  if (a === "lighten-rotation") {
    db = {...db,programs:db.programs.map(p => p.id === el.dataset.id ? {...p,lightenRotation:true} : p)};
    stateSave();
    render();
    return;
  }
  if (a === "optional-whole-review") {
    await startProgram(el.dataset.id,"whole-review");
    return;
  }
  if (a === "enable-milestone") {
    const p = db.programs.find(p => p.id === el.dataset.id);
    const milestone = p && prog(p).milestone;
    if (milestone) {
      db = {...db,programs:db.programs.map(item => item === p ? {...p,milestones:{...p.milestones,[milestone.key]:day()}} : item)};
      stateSave();
      render();
    }
    return;
  }
  if (a === "mark-page-verses") {
    const dialog = root.querySelector("#page-review-verses");
    if (dialog && !dialog.dataset.prefilled) {
      const words = currentUnits().flatMap(unit => unit.wordRefs || []);
      const flagged = new Set(words.filter((_,i) => cues().get(wordKey(words[i])) === "check").map(w => `${w.s}:${w.a}`));
      for (const box of dialog.querySelectorAll("input[type=checkbox]")) if (flagged.has(box.value)) box.checked = true;
      dialog.dataset.prefilled = "1";
    }
    dialog?.showModal();
    return;
  }
  if (a === "open-ratings") {
    root.querySelector("#reader-menu")?.close();
    root.querySelector("#page-ratings")?.showModal();
    return;
  }
  if (a === "close-ratings") {
    root.querySelector("#page-ratings")?.close();
    root.querySelector('[data-action="reader-menu"]')?.focus();
    return;
  }
  if (a === "close-page-verses") {
    root.querySelector("#page-review-verses")?.close();
    return;
  }
  if (a === "show-page-to-rate") {
    if (session?.corpus === "quran") {
      root.querySelector("#page-ratings")?.close();
      scrollToPageReview(currentPageReview());
    }
    return;
  }
  if (a === "reminder-test") {
    await reminders.test();
    toast("Rappel de test prévu dans 5 secondes.");
    return;
  }
  if(a==="matn-reading-mode"){db.settings.matnReadingMode=el.dataset.mode==="phonetic"?"phonetic":"text";stateSave();render();return;}
  if (a === "quran-reading-mode") {
    stopPlayback();
    db.settings.quranReadingMode = quranReadingMode(el.dataset.mode);
    stateSave();
    render();
    if (voice.frontier !== undefined && activeRecitationScope) {
      voice.focus = null;
      if (verseMode()) followRecitation(activeRecitationScope, voice.frontier);
    }
    return;
  }
  if (a === "quran-font") {
    db.settings.quranTextSize = quranTextSize(
      quranTextSize(db.settings.quranTextSize) + Number(el.dataset.delta),
    );
    stateSave();
    render();
    return;
  }
  if (a === "listen-reading-verse") {
    const unit = findUnit("quran", el.dataset.id);
    if (!unit) return;
    await listen([unit], false, { repeats: 1, readingOnly: true });
    return;
  }
  if (a === "listen-word") {
    const id = el.dataset.id,
      position = Number(el.dataset.position),
      unit = findUnit("quran", id);
    if (!unit) return;
    stopPlayback();
    updateVoiceDOM();
    const request = listenRun;
    el.disabled = true;
    try {
      const coordinate = el.dataset.coordinate || "canonical",
        cursor = await wordAudio.positions(id, position, coordinate);
      let units = [];
      if (wordVoice(db.settings.wordVoice) === "quran-com")
        units = (await wordAudio.recordings(id, position, coordinate)).map(
          (r) => ({
            ...unit,
            wordAudioURL: r.url,
            playbackIdentity: r.url,
            printedWordKey: r.printedKey,
          }),
        );
      else {
        const selected = coordinate === "printed" ? cursor.canonical : position,
          range = selected ? await wordAudio.range(id, selected) : null;
        if (range) units = [{ ...unit, audioRange: range }];
      }
      if (request !== listenRun || view !== "reader" || !verseMode()) return;
      if (!units.length) {
        toast(
          "Cet audio du mot n’est pas disponible. Tu peux écouter le verset entier.",
        );
        return;
      }
      await listen(units, false, {
        reciter: "minshawi",
        repeats: 1,
        word: position,
        wordCursor: cursor,
        readingOnly: true,
      });
    } finally {
      if (el.isConnected) el.disabled = false;
    }
    return;
  }
  if (a === "read-quran") {
    books.leave();
    stopPlayback();
    await resetVoice();
    session = null;
    libraryCorpus = "quran";
    view = "library";
    render();
    return;
  }
  if (a === "resume-reading") {
    const place = readingResume();
    if (!place) return;
    await openReader(place.corpus, place.sid, place.index);
    if (place.corpus === "quran") {
      reader.page = Math.max(
        1,
        Math.min(604, Number(place.page) || reader.page),
      );
      reader.anchorId = place.anchorId || reader.anchorId;
      render();
    }
    return;
  }
  if (a === "back") {
    if (view === "home") return;
    if (view === "books" && books.isNested()) {
      books.back();
      return;
    }
    books.leave();
    stopPlayback();
    await resetVoice();
    if (session) rememberLesson(db, lessonCheckpoint(session, reader, day()));
    stateSave();
    session = null;
    view = previousScreen(screenHistory, lastScreen);
    lastScreen = view;
    render();
    window.scrollTo(0, 0);
    return;
  }
  if (
    a === "selection-amma" ||
    a === "selection-all" ||
    a === "selection-clear"
  ) {
    const f = root.querySelector("#program-form");
    draft = { ...draft, ...Object.fromEntries(new FormData(f)) };
    draft.selectionRows =
      a === "selection-clear"
        ? []
        : corpora[draft.corpus].sections
            .filter((s) => a === "selection-all" || Number(s.id) >= 78)
            .map((s) => ({ section: s.id, whole: true }));
    draft.knownRanges = [];
    draft.knownRecent = false;
    render();
    return;
  }
  if (a === "pause-program" || a === "archive-program") {
    const p = db.programs.find((p) => p.id === el.dataset.id);
    if (p) {
      p.paused = a === "pause-program" ? !p.paused : true;
      p.archived = a === "archive-program";
      stateSave();
      view = "programs";
      toast(
        p.archived
          ? "Programme archivé."
          : p.paused
            ? "Programme mis en pause."
            : "Programme réactivé.",
      );
      render();
    }
    return;
  }
  if (a === "known-add" || a === "known-remove") {
    const form = document.querySelector("#program-form"),
      values = Object.fromEntries(new FormData(form));
    draft = {
      ...draft,
      ...values,
      knownRecent: form.elements.knownRecent.checked,
    };
    const groups = currentPriorGroups();
    draft.knownRanges = readKnownRanges(values, draft, groups);
    if (a === "known-add") {
      const used = new Set(draft.knownRanges.map((r) => r.section)),
        group = groups.find((g) => !used.has(g.id)) || groups[0];
      if (group) draft.knownRanges.push(defaultKnownRange(group));
    } else {
      draft.knownRanges.splice(Number(el.dataset.index), 1);
      if (!draft.knownRanges.length) draft.knownRecent = false;
    }
    render();
    return;
  }

  if (
    [
      "nav",
      "close-reader",
      "recite",
      "restart-step",
      "stop-audio",
      "mastery-confirm",
      "next",
      "previous",
    ].includes(a)
  )
    listenRun++;
  if (a === "reader-menu") {
    document.querySelector("#reader-menu").showModal();
    return;
  }
  if (a === "reader-guide") {
    root.querySelector('#reader-menu')?.close();
    root.querySelector('#reader-guide')?.showModal();
    return;
  }
  if (a === "close-reader-guide") {
    root.querySelector('#reader-guide')?.close();
    root.querySelector('[data-action="reader-menu"]')?.focus();
    return;
  }
  if (a === "close-menu") {
    document.querySelector("#reader-menu").close();
    return;
  }
  if (a === "sheet-next" || a === "sheet-previous") {
    reader.sheet = Math.max(
      0,
      Math.min(
        readerSheets().length - 1,
        (reader.sheet || 0) + (a === "sheet-next" ? 1 : -1),
      ),
    );
    render();
    return;
  }
  if (a === "nav") {
    if (session) rememberLesson(db, lessonCheckpoint(session, reader, day()));
    stateSave();
    books.leave();
    stopPlayback();
    await resetVoice();
    view = el.dataset.view;
    session = null;
    render();
    window.scrollTo(0, 0);
  }
  if (a === "map-tab") {
    mapTab = el.dataset.tab || "quran";
    render();
    window.scrollTo(0, 0);
    return;
  }
  if (a === "library-corpus") {
    libraryCorpus = el.dataset.corpus;
    search = "";
    view = "library";
    render();
  }
  if (a === "corpus") {
    libraryCorpus = el.dataset.corpus;
    search = "";
    render();
  }
  if (a === "jump-page") {
    const n = Number(document.querySelector("#page-number").value);
    if (!Number.isInteger(n) || n < 1 || n > 604) {
      toast("Choisis une page de 1 à 604.");
      return;
    }
    const sid = String(pageIndex[n - 1].lines[0].words[0].s);
    await openReader("quran", sid);
    reader.page = n;
    reader.anchorId = null;
    render();
  }
  if (a === "open-section") await openReader(el.dataset.corpus, el.dataset.sid);
  if (a === "new") {
    guide().reset();
    editing = null;
    draft = {
      corpus: "quran",
      sid: "114",
      endSid: "114",
      pace: 2,
      measure: "ayah",
      name: "",
      first: 1,
      last: 6,
      group: 2,
      repeat: 5,
    };
    view = "new";
    render();
  }
  if (a === "start-first") {
    if (db.programs.length) await startProgram(db.programs[0].id);
    else {
      view = "new";
      render();
    }
  }
  if (a === "offer-surah-ending") {
    const program = db.programs.find(p => p.id === el.dataset.id);
    if (program && finishSurahOffer(program)) openFinishSurah(program);
    return;
  }
  if (a === "start-surah-ending") {
    await startProgram(el.dataset.id, "ending");
    return;
  }
  if (a === "start-extra-lesson") {
    const program = db.programs.find(p => p.id === el.dataset.id);
    if (program && finishSurahOffer(program)) openFinishSurah(program);
    else await startProgram(el.dataset.id, "extra");
    return;
  }
  if (a === "start") await startProgram(el.dataset.id);
  if (a === "resume-today") await startProgram(el.dataset.id, "resume-today");
  if (a === "edit") {
    const p = db.programs.find((p) => p.id === el.dataset.id);
    editing = p.id;
    guide().reset(p);
    draft = {
      corpus: p.corpus,
      sid: p.sid,
      name: p.name,
      pace: p.memo.pace,
      measure: p.memo.measure,
      group: p.memo.group,
      repeat: p.memo.repeat,
      knownRecent: false,
    };
    view = "new";
    render();
  }
  if (a === "delete-program") {
    if (
      confirm(
        "Supprimer ce programme et sa progression ? Pense à exporter une sauvegarde.",
      )
    ) {
      db.programs = db.programs.filter((p) => p.id !== el.dataset.id);
      forgetLesson(db, el.dataset.id);
      stateSave();
      view = "programs";
      render();
    }
  }
  if (a === "close-reader" && session) {
    const lesson = session;
    stopPlayback();
    await resetVoice();
    if (session !== lesson || view !== "reader") return;
    render();
    root.querySelector("#lesson-exit").showModal();
    return;
  }
  if (a === "stay-lesson") {
    root.querySelector("#lesson-exit").close();
    return;
  }
  if (a === "close-reader" || a === "pause-lesson" || a === "finish-lesson-early") {
    const lesson = session;
    if (a !== "close-reader" && !lesson) return;
    const returnView = lesson?.returnView === "new" ? "programs" : lesson?.returnView || reader.returnView || "home";
    if (a === "finish-lesson-early") {
      const date = day(), p = lesson.program;
      const ids = confirmedUnits(lesson);
      let memo = p.memo;
      if (ids.length) {
        memo = M.learn(memo, ids, date);
        if (p.corpus === "quran")
          memo = registerLongCompletion(p.memo, memo, corpora.quran.sections, id => findUnit("quran", id), date);
      }
      const updated = { ...addLearnedPages(p, ids, pageIndex, resolveQuran, date), memo, endedEarlyOn: date, ...(ids.length ? {lastStudyOn:date} : {}) };
      const next = { ...db, programs: db.programs.map(program => program.id === p.id ? updated : program) };
      rememberLesson(next, lessonCheckpoint({...lesson, program: updated}, reader, date));
      try {
        save(next);
      } catch {
        toast("Sauvegarde impossible. La séance reste ouverte.");
        return;
      }
      db = next;
      queueReminders();
    } else if (lesson) {
      rememberLesson(db, lessonCheckpoint(lesson, reader, day()));
    }
    if (a !== "finish-lesson-early") stateSave();
    session = null;
    stopPlayback();
    await resetVoice();
    view = returnView;
    render();
    if (a === "finish-lesson-early") toast("Séance arrêtée. Ta progression est enregistrée.");
    return;
  }
  if (a === "next" || a === "previous") {
    const delta = a === "next" ? 1 : -1;
    if (reader.corpus === "quran") {
      stopPlayback();
      await resetVoice();
      reader.page = Math.max(1, Math.min(604, reader.page + delta));
      reader.anchorId = null;
      reader.revealedAyahs = [];
      reader.sid = String(pageIndex[reader.page - 1].lines[0].words[0].s);
      reader.reveal = false;
      render();
      window.scrollTo(0, 0);
    } else {
      const s = section(reader.corpus, reader.sid),
        index = reader.index + delta;
      if (index >= 0 && index < s.units.length)
        await openReader(reader.corpus, reader.sid, index);
      else {
        const sid = String(Number(reader.sid) + delta),
          next = section(reader.corpus, sid);
        await openReader(
          reader.corpus,
          sid,
          delta > 0 ? 0 : next.units.length - 1,
        );
      }
    }
  }
  if (a === "show-text" || a === "hide-text") {
    reader.hidden = a === "hide-text";
    reader.reveal = !reader.hidden;
    if (reader.hidden) {
      reader.revealedAyahs = [];
      reader.maskRecognized = true;
    }
    if (currentCorpus() === "quran" && !simpleLearning()) updateRecitationMask();
    else render();
    return;
  }
  if (a === "reveal-next") {
    const scope = activeRecitationScope;
    const revealed = reader.revealedAyahs || [];
    const hasPosition = Number.isInteger(voice.frontier) || Number.isInteger(voice.check);
    const target = scope && hasPosition
      ? recitationReveal(scope.refs, scope.payload.reference, voice.frontier, voice.check, revealed)
      : null;
    let next = target?.id;
    if (!hasPosition) {
      const visiblePage = session ? readerSheets()[reader.sheet]?.page : reader.page;
      next = displayUnits()
        .filter(unit => (unit.pages || [unit.page]).includes(visiblePage))
        .flatMap(unit => unit.wordRefs || [])
        .find(word => !revealed.includes(`${word.s}:${word.a}`));
      if (next) next = `${next.s}:${next.a}`;
    }
    if (next) {
      reader.revealedAyahs = [...revealed, next];
      if (target) followRecitation(scope, target.index);
    } else toast("Tu es à la fin du passage.");
    updateRecitationMask();
    return;
  }
  if (a === "reveal") {
    reader.reveal = !reader.reveal;
    render();
  }
  if (a === "add-listen") {
    if (!session) return;
    session.listenTarget = addListeningRound(
      session.listened,
      session.listenTarget,
    );
    updateLessonControls();
    if (!session.audioRunning) await listen();
    return;
  }
  if (a === "lesson-listen") await listen();
  if(a==='matn-select'){const corpus=el.dataset.corpus,target=matnSequence(corpora[corpus]).find(x=>x.unit.id===el.dataset.id);if(target){reader.sid=target.sid;reader.index=target.index;stateSave();render();}return;}
  if (a === "matn-focus") {
    const corpus = el.dataset.corpus,
      sequence = matnSequence(corpora[corpus]),
      target = sequence.find((x) => x.unit.id === el.dataset.id);
    if (!target) return;
    const wasPlaying = Boolean(playing);
    await openReader(corpus, target.sid, target.index);
    if (wasPlaying)
      await listen(
        sequence
          .slice(sequence.indexOf(target))
          .filter((x) => x.unit.audio)
          .map((x) => x.unit),
        false,
        { whole: true },
      );
    return;
  }
  if (a === "listen-entire") {
    const corpus = el.dataset.corpus || currentCorpus();
    if (corpus === "quran") return;
    const c = corpora[corpus],
      all = c.sections.flatMap((ch) => ch.units),
      units = fullMatnAudio(c).map((x) => x.unit);
    if (!units.length) {
      toast("Aucun audio disponible pour ce texte.");
      return;
    }
    const first = c.sections.find((ch) =>
      ch.units.some((u) => u.id === units[0].id),
    );
    await openReader(
      corpus,
      first.id,
      first.units.findIndex((u) => u.id === units[0].id),
    );
    if (units.length < all.length)
      toast(
        `${units.length} passages disponibles sur ${all.length}. Les passages sans audio sont ignorés.`,
      );
    await listen(units, false, { whole: true });
    return;
  }
  if (a === "listen" && !session && currentCorpus() !== "quran") {
    const sequence = matnSequence(corpora[currentCorpus()]),
      from = sequence.findIndex(
        (x) => String(x.sid) === String(reader.sid) && x.index === reader.index,
      ),
      units = sequence
        .slice(Math.max(0, from))
        .filter((x) => x.unit.audio)
        .map((x) => x.unit);
    await listen(units, false, { whole: true });
    return;
  }
  if(a==="listen-current"){await listen([currentUnits()[0]]);return;}
  if (a === "listen") await listen(undefined, true);
  if (a === "listen-verse")
    await listen([findUnit(currentCorpus(), el.dataset.id)]);
  if (a === "stop-audio") {
    if(!session&&currentCorpus()!=="quran")reader.followMatnOnReturn=true;
    stopPlayback();
    playing = null;
    render();
  }
  if (a === "recite") {
    if (!session) return;
    stopPlayback();
    session.listenTarget = session.listened;
    await resetVoice();
    session.phase = "recite";
    reader.hidden = true;
    reader.reveal = false;
    reader.revealedAyahs = [];
    render();
  }
  if (a === "restart-step") {
    if (session) await listen(undefined, true);
  }
  if (a === "mastery-confirm") {
    if (
      !session ||
      !canCompleteLesson({
        ...lessonOptions(),
        busy:
          Boolean(playing) ||
          ["loading", "listening", "finishing", "file"].includes(voice.status),
      })
    )
      return;
    stopPlayback();
    await resetVoice();
    await advanceMastered();
  }
  if (a === "microphone") {
    stopPlayback();
    playing = null;
    if (voice.status === "error") await resetVoice();
    ensureMode();
    if (voice.status === "listening") {
      voice.status = "finishing";
      updateVoiceDOM();
      await recognition.stop();
      return;
    }
    if (voiceBusy()) return;
    void unlockSound().catch(() => {});
    setSound(db.settings.mistakeSound !== false);
    prepareRecitation();
    alignment.reset();
    speechAttempts.begin();
    retryMistakes.reset();
    voice = { status: "loading", text: "", final: false, locating: true };
    updateRecitationMask();
    updateVoiceDOM();
    try {
      if (verseMode())
        void wordAudio.prepare(currentUnits(), "minshawi").then(refreshRecitationWords).catch(() => {});
      if (!await recognition.start({maxDuration:600000})) return;
      voice.status = "listening";
      rememberMicUse();
      updateVoiceDOM();
    } catch (e) {
      voice.status = "error";
      voice.error =
        e.name === "NotAllowedError"
          ? "Le microphone n’est pas autorisé. Active-le dans les réglages du navigateur."
          : e.message;
      updateVoiceDOM();
    }
  }
  if (a === "download-words") {
    el.disabled = true;
    try {
      const selected = session
          ? currentUnits()
          : pageVerseUnits(corpora.quran.sections, reader.page),
        requests = [];
      for (const u of selected)
        for (const token of verseTokens(u, findUnit("quran", u.id)).filter(
          (w) => w.position,
        )) {
          const coordinate =
            u !== findUnit("quran", u.id) && u.wordRefs?.length
              ? "printed"
              : "canonical";
          for (const r of await wordAudio.recordings(
            u.id,
            token.position,
            coordinate,
          ))
            requests.push({
              ...findUnit("quran", u.id),
              wordAudioURL: r.url,
              playbackIdentity: r.url,
            });
        }
      await audio.download(
        "quran",
        requests,
        "minshawi",
        (i, n) => (el.textContent = `${i} / ${n} mots`),
      );
      toast("Les mots de ce passage sont disponibles hors connexion.");
    } finally {
      if (el.isConnected) {
        el.disabled = false;
        el.textContent = "Télécharger les mots de ce passage";
      }
    }
    return;
  }
  if (a === "download-audio") {
    const c = currentCorpus();
    el.disabled = true;
    try {
      await audio.download(
        c,
        currentUnits(),
        db.settings.reciter,
        (i, n) => (el.textContent = `${i} / ${n} audios`),
      );
      toast("Audios disponibles hors connexion.");
    } finally {
      el.disabled = false;
      el.textContent = "Télécharger les audios";
    }
  }
  if (a === "offline-info") {
    toast("Sakina est prête hors connexion. Pour le Coran, télécharge les audios depuis la lecture.");
    return;
  }
  if (a === "offline") await prepareOffline(el);
  if (a === "export") {
    const blob = URL.createObjectURL(
        new Blob([JSON.stringify(db, null, 2)], { type: "application/json" }),
      ),
      a = document.createElement("a");
    a.href = blob;
    a.download = `sakina-${day()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(blob), 1000);
  }
  if (a === "install") {
    if (installPrompt) {
      await installPrompt.prompt();
      installPrompt = null;
    } else
      toast(
        "Sur iPhone : Safari → Partager → Sur l’écran d’accueil. Sur Android : menu → Installer l’application.",
      );
  }
}
let offlineStorePromise;
async function offlineStore() {
  if (!offlineStorePromise)
    offlineStorePromise = (async () => {
      const response = await fetch("offline-manifest.json", {
        cache: "no-cache",
      });
      if (!response.ok)
        throw Error("L’inventaire hors connexion est indisponible.");
      return createOfflineStore({
        manifest: await response.json(),
        baseURL: location.href,
        shellCache: "sakina-recite-v46",
      });
    })().catch((error) => {
      offlineStorePromise = null;
      throw error;
    });
  return offlineStorePromise;
}
async function checkOffline() {
  try {
    offlineReady = await (await offlineStore()).ready();
  } catch {
    offlineReady = false;
  }
  if (BADGE_VIEWS.includes(view)) render();
  return offlineReady;
}
async function prepareOffline(el) {
  if (offlineBusy || !("caches" in globalThis)) return;
  offlineBusy = true;
  if (el) el.disabled = true;
  if (BADGE_VIEWS.includes(view)) render();
  try {
    if ("serviceWorker" in navigator)
      await Promise.race([
        navigator.serviceWorker.ready,
        new Promise((resolve) => setTimeout(resolve, 10000)),
      ]);
    await (
      await offlineStore()
    ).prepare(({ checked, total, downloaded, reused }) => {
      offlineCount = checked;
      offlineTotal = total;
      offlineDownloaded = downloaded;
      offlineReused = reused;
      const progress = document.querySelector("#offline-progress");
      if (progress)
        progress.textContent = `${downloaded} téléchargés · ${reused} conservés`;
      updateOfflineBadge();
    });
    offlineReady = true;
    await navigator.storage?.persist?.().catch(() => {});
    toast("Sakina est prête hors connexion.");
  } catch (error) {
    toast(
      error.message +
        " La préparation reprendra sans effacer les fichiers conservés.",
    );
  } finally {
    offlineBusy = false;
    if (el?.isConnected) el.disabled = false;
    if (BADGE_VIEWS.includes(view)) render();
  }
}
// The goal trail is measured from the layout, so redraw it when the layout changes.
window.addEventListener("resize", () => { if (view === "home") drawGoalPath(root); });
document.fonts?.ready.then(() => { if (view === "home") drawGoalPath(root); });
window.addEventListener("online", () => {
  if (!offlineReady && !offlineBusy) void prepareOffline();
});
root.addEventListener("click", (e) => {
  const rule=e.target.closest("[data-tajweed]");if(rule?.title)toast(rule.title);
  const el = e.target.closest("[data-action],[data-guide]");
  if (el && !el.disabled) action(el).catch((error) => toast(error.message));
});
bindQuranPages(root, {
  enabled: () =>
    false, // Mushaf navigation is vertical; swipe page turning is retired.
  onError: toast,
  onTurn: async (delta) => {
    const move = nextQuranPage(
      {
        page: reader.page,
        sheet: reader.sheet || 0,
        sheets: readerSheets().length,
        session: Boolean(session),
      },
      delta,
    );
    if (!move.changed) return false;
    if (session) {
      stopPlayback();
      reader.sheet = move.sheet;
      db.settings.quranSwipeSeen = true;
      stateSave();
      render();
    } else {
      await action({ dataset: { action: delta > 0 ? "next" : "previous" } });
      db.settings.quranSwipeSeen = true;
      stateSave();
      render();
    }
    const stage = root.querySelector("#reader-stage");
    if (stage && !matchMedia("(prefers-reduced-motion: reduce)").matches)
      stage.animate(
        [
          { opacity: 0.65, transform: `translateX(${delta > 0 ? -12 : 12}px)` },
          { opacity: 1, transform: "none" },
        ],
        { duration: 170, easing: "ease-out" },
      );
    return true;
  },
});
bindSpeedControls(root, {
  getRate: () => db.settings.playbackRate,
  onRate: (rate) => {
    db.settings.playbackRate = audio.setSpeed(rate);
    books.setSpeed(rate);
    stateSave();
  },
});
let matnScrollFrame;
root.addEventListener('scroll',event=>{const scroller=event.target;if(!scroller.classList?.contains('matn-library-scroll')||session||playing)return;cancelAnimationFrame(matnScrollFrame);matnScrollFrame=requestAnimationFrame(()=>{const top=scroller.getBoundingClientRect().top+32,target=[...scroller.querySelectorAll('[data-matn-unit]')].find(el=>el.getBoundingClientRect().bottom>top);if(!target)return;const entry=matnSequence(corpora[currentCorpus()]).find(x=>x.unit.id===target.dataset.matnUnit);if(!entry)return;reader.matnScroll=scroller.scrollTop;reader.sid=entry.sid;reader.index=entry.index;scroller.querySelector('[aria-pressed="true"]')?.setAttribute('aria-pressed','false');target.setAttribute('aria-pressed','true');});},true);
root.addEventListener("input", (e) => {
  if(view==="new"&&guide().input(e.target))return;
  if (e.target.id === "search") {
    search = e.target.value;
    document.querySelector("#section-list").innerHTML = libraryResults();
  }
});
root.addEventListener("input", (e) => {
  const el = e.target;
  if (!el.matches("[data-select-from],[data-select-to]") || !el.validity.valid)
    return;
  draft.selectionRows = readSelectionFields(
    el.form,
    corpora[draft.corpus].sections,
  );
  const summary = root.querySelector(".selection-summary");
  if (summary)
    summary.innerHTML = draft.selectionRows
      .map(
        (r) =>
          `<span>${esc(section(draft.corpus, r.section).name)}${r.whole ? "" : ` · ${corpora[draft.corpus].unit}s ${r.from}–${r.to}`}</span>`,
      )
      .join("");
});
root.addEventListener("change", async (e) => {
  const el = e.target;
  try {
    if(view==="new"&&guide().change(el))return;
    if (el.id === "appearance") {
      db.settings.appearance = el.value;
      applyAppearance();
      stateSave();
      return;
    }
    if (el.closest("#program-form")) {
      if (
        el.hasAttribute("data-select-section") ||
        el.hasAttribute("data-select-whole") ||
        el.hasAttribute("data-select-from") ||
        el.hasAttribute("data-select-to")
      ) {
        const f = el.form;
        draft = {
          ...draft,
          ...Object.fromEntries(new FormData(f)),
          selectionRows: readSelectionFields(f, corpora[draft.corpus].sections),
        };
        draft.knownRanges = (draft.knownRanges || []).filter((r) =>
          draft.selectionRows.some((s) => s.section === r.section),
        );
        render();
        return;
      }
      if (!editing)
        draft.selectionRows = readSelectionFields(
          el.form,
          corpora[draft.corpus].sections,
        );
      draft = {
        ...draft,
        ...Object.fromEntries(new FormData(el.form)),
        knownRecent: el.form.elements.knownRecent?.checked || false,
      };
      if (el.name === "corpus") {
        draft.sid = draft.corpus === "quran" ? "114" : "1";
        draft.endSid = draft.sid;
        draft.first = 1;
        draft.last = section(draft.corpus, draft.sid).units.length;
        draft.measure = "ayah";
        draft.knownRanges = [];
        draft.knownRecent = false;
        draft.selectionRows = [{ section: draft.sid, whole: true }];
        if (corpora[draft.corpus].type === "prose") {
          draft.pace = 1;
          draft.group = 1;
        }
      }
      if (el.name === "sid") {
        draft.endSid = draft.sid;
        draft.first = 1;
        draft.last = section(draft.corpus, draft.sid).units.length;
      }
      if (el.name === "endSid") {
        draft.last = section(draft.corpus, draft.endSid).units.length;
      }
      if (el.name === "measure") draft.pace = el.value === "page" ? 0.5 : 2;
      draft.knownRanges = readKnownRanges(
        Object.fromEntries(new FormData(el.form)),
        draft,
        currentPriorGroups(),
      );
      if (draft.knownRecent && !draft.knownRanges.length)
        draft.knownRecent = false;
      render();
    }
    if (el.id === "recognition-model") {
      await resetVoice();
      recognition.dispose();
      db.settings.recognitionModel = normalizeModel(el.value);
      recognition = new Recognition(db.settings.recognitionModel);
      attachRecognition();
      stateSave();
      render();
      toast(modelLabel(db.settings.recognitionModel) + " sélectionné.");
    }
    if (el.id === "mistake-sound") {
      db.settings.mistakeSound = el.checked;
      setSound(el.checked);
      stateSave();
    }
    if (el.id === "word-voice") {
      db.settings.wordVoice = wordVoice(el.value);
      stateSave();
    }
    if (el.id === "quran-text-size") {
      db.settings.quranTextSize = quranTextSize(el.value);
      stateSave();
      root
        .querySelector(".quran-verse-scroll")
        ?.style.setProperty(
          "--quran-text-size",
          db.settings.quranTextSize + "px",
        );
    }
    if (el.id === "reciter") {
      db.settings.reciter = el.value;
      stateSave();
    }
    if (el.id === "repeat") {
      db.settings.repeat = Math.min(20, Math.max(1, Number(el.value) || 3));
      stateSave();
    }
    if (el.id === "audio-file" && el.files[0]) {
      stopPlayback();
      alignment.reset();
      if (voice.status === "error") await resetVoice();
      ensureMode();
      mistakes.reset();
      speechAttempts.begin();
      retryMistakes.reset();
      await unlockSound();
      setSound(db.settings.mistakeSound !== false);
      prepareRecitation();
      voice = { status: "file", text: "", final: false, locating: true };
      updateVoiceDOM();
      await recognition.file(el.files[0]);
    }
    if (el.id === "backup-file" && el.files[0]) {
      const next = validateBackup(JSON.parse(await el.files[0].text()));
      if (confirm("Remplacer les programmes actuels par cette sauvegarde ?")) {
        await books.persist(next.bookStudy);
        db = {...next, programs: next.programs.map(migrateReview)};
        await books.init();
        db.settings = {
          reciter: "minshawi",
          repeat: 1,
          ...db.settings,
          playbackRate: audio.setSpeed(db.settings?.playbackRate),
        };
        await resetVoice();
        recognition.dispose();
        db.settings.recognitionModel = normalizeModel(
          db.settings.recognitionModel,
        );
        recognition = new Recognition(db.settings.recognitionModel);
        attachRecognition();
        stateSave();
        render();
        toast("Sauvegarde importée.");
      }
    }
  } catch (error) {
    voice.error = error.message;
    if (view === "reader") {
      voice.status = "error";
      updateVoiceDOM();
    }
    toast(error.message);
  }
});
root.addEventListener("submit", async (e) => {
  if (e.target.id === "revision-budget") {
    e.preventDefault();
    db.settings.reviewMinutes = reviewMinutes(new FormData(e.target).get("minutes"));
    db.programs.forEach(p => planCache.delete(p));
    stateSave();
    render();
    return;
  }
  if (e.target.matches(".similar-verse-form")) {
    e.preventDefault();
    const data = new FormData(e.target);
    const ids = ["first","second"].map(key => String(data.get(key)).trim());
    const p = db.programs.find(p => p.id === data.get("programme") && p.corpus === "quran");
    if (!p || ids[0] === ids[1] || !ids.every(id => resolveQuran(id) && p.memo.items[id])) {
      toast("Choisis deux versets différents déjà appris, au format 80:1.");
      return;
    }
    const pairs = p.similarVerses || [];
    if (!pairs.some(pair => ids.every(id => pair.includes(id))))
      db = {...db,programs:db.programs.map(item=>item===p ? {...p,similarVerses:[...pairs,ids]} : item)};
    stateSave();
    render();
    return;
  }
  if (e.target.id === "reminders-form") {
    e.preventDefault();
    const form = e.target,
      submit = form.querySelector('[type="submit"]');
    submit.disabled = true;
    try {
      const data = new FormData(form),
        next = validateReminders({
          enabled: data.has("enabled"),
          times: [0, 1, 2].map((n) => data.get("time" + n)).filter(Boolean),
          days: data.getAll("days").map(Number),
          programmes: data.getAll("programmes"),
          playful: data.has("playful"),
        });
      if (
        next.enabled &&
        reminders.status.native &&
        !(await reminders.permission())
      ) {
        toast(
          "Notifications refusées. Autorise Sakina.me dans les réglages Android.",
        );
        render();
        return;
      }
      db.settings.reminders = next;
      stateSave();
      await reminders.sync();
      render();
      toast(next.enabled ? "Rappels enregistrés." : "Rappels désactivés.");
    } catch (error) {
      toast(error.message);
    } finally {
      if (submit.isConnected) submit.disabled = false;
    }
    return;
  }
  if (e.target.id !== "program-form") return;
  e.preventDefault();
  try {
    if (!editing)
      draft.selectionRows = readSelectionFields(
        e.target,
        corpora[draft.corpus].sections,
      );
    const form = Object.fromEntries(new FormData(e.target)),
      c = corpora[draft.corpus],
      s = section(draft.corpus, draft.sid);
    if (form.knownRecent) {
      const groups = currentPriorGroups();
      draft.knownRanges = readKnownRanges(form, draft, groups);
      validateKnowledgeRows(draft.knownRanges, groups);
    }
    if (editing) {
      const p = db.programs.find((p) => p.id === editing);
      p.name = form.name.trim() || p.name;
      p.memo = M.setMeasure(
        p.memo,
        form.measure,
        form.measure === "page"
          ? pageSizes(p.memo.units.map((id) => findUnit("quran", id)))
          : null,
      );
      p.memo = M.setPace(p.memo, form.pace);
      p.memo = M.setRepeat(p.memo, form.repeat);
      p.memo = M.setGroup(p.memo, form.group);
    } else {
      draft.selectionRows ??= [{ section: draft.sid, whole: true }];
      const units = selectedProgramUnits(c.sections, draft.selectionRows, {
        pages:
          draft.corpus === "quran" && form.measure === "page"
            ? pageUnits
            : null,
      });
      const ids = units.map((u) => u.id);
      db.programs.push({
        id: crypto.randomUUID(),
        name:
          form.name.trim() ||
          (draft.selectionRows.length === 1
            ? section(draft.corpus, draft.selectionRows[0].section).name
            : corpora[draft.corpus].name),
        corpus: draft.corpus,
        sid: draft.selectionRows?.[0]?.section || draft.sid,
        selectionRows: draft.selectionRows,
        memo: M.create({
          units: ids,
          learn: ids,
          pace: form.pace,
          measure: form.measure,
          sizes: form.measure === "page" ? pageSizes(units) : null,
          group: form.group,
          repeat: form.repeat,
        }),
      });
    }
    const target = editing
      ? db.programs.find((p) => p.id === editing)
      : db.programs.at(-1);
    const updated = applyPrior(target, form);
    db.programs = db.programs.map((p) => (p.id === target.id ? migrateReview(updated) : p));
    stateSave();
    editing = null;
    view = "programs";
    render();
    toast("Programme enregistré.");
  } catch (error) {
    toast(error.message);
  }
});
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  installPrompt = e;
});
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && reminderBooted) {
    db.settings.reminderLastSeen = Date.now();
    stateSave();
    reminders.sync().catch(() => {});
  }
  if (document.hidden) {
    if (session) rememberLesson(db, lessonCheckpoint(session, reader, day()));
    stateSave();
    stopPlayback();
    if (recognition.active) {
      recognition.stop(false);
      voice.status = "idle";
      voice.error = "Micro arrêté pendant la mise en arrière-plan.";
      updateVoiceDOM();
    }
  }
});
try {
  await loadData();
  db = {...db, programs: db.programs.map(migrateReview)};
  await books.init();
  db.settings.reminders = reminderSettings(db.settings.reminders);
  db.settings.reminderLastSeen = Date.now();
  reminders = createReminderService({
    plugin: await nativeReminders(),
    snapshot: reminderSnapshot,
    onOpen: async (key) => {
      try {
        stopPlayback();
        await resetVoice();
        books.leave();
        session = null;
        if (key?.startsWith("book:")) await books.openProgram(key.slice(5));
        else {
          view = "programs";
          render();
        }
      } catch (error) {
        toast(error.message);
      }
    },
  });
  reminderBooted = true;
  stateSave();
  await reminders.init().catch(() => {});
  render();
  void checkOffline().then(() => {
    if (!offlineReady && navigator.onLine) void prepareOffline();
  });
} catch (error) {
  root.innerHTML = `<div class="boot"><h1>La bibliothèque n’a pas pu s’ouvrir.</h1><p>${esc(error.message)}</p><button onclick="location.reload()">Réessayer</button></div>`;
}
