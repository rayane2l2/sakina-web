import { deadlineQuota, memoDeadlineWork } from "../domain/deadline-plan.js";
import { boundedQuranPlan, completionReview } from "../domain/quran-plan.js";
import { mergeReviewSteps } from "../domain/review-flow.js";
import { firstDayPlan, quranLessonPortion } from "../domain/daily-session.js";
import { circuitPlan, circuitOrder, maintenanceCycle, normalMaintenanceCycle } from "../domain/revision-circuits.js";
import { PAGE_REVIEW as reviewRules } from "../domain/revision-settings.js";
import { fitCircuitBudget, forecastReview, pageMinutes, returnStatus, revisionAdvice, reviewMinutes } from "../domain/revision-support.js";
import { circuitMatnPlan, milestonePlan, weeklyPractice } from "../domain/revision-practice.js";
import { eligibleMaintenancePages } from "../domain/recitation-validation.js";
import { pageCoverage } from "../domain/page-review.js";

// No browser state. Pass the catalogue, engine and budget at the application boundary.
export function planFor(p, date, {M,corpora,pageIndex,findUnit,reviewBudget}) {
  const resolveQuran = id => findUnit("quran", id);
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
// Finished surahs go straight into maintenance: there is no "recite to someone" gate any more.
function pendingSurahs() { return new Set(); }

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
  const budget = reviewMinutes(reviewBudget);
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
    }).revision, {corpus:"quran",chainMatn:false,resolve:resolveQuran,sections:corpora.quran.sections},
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
}
