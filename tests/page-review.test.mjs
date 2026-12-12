import test from "node:test";
import assert from "node:assert/strict";
import { pageCoverage, migratePageState, ratePage, commitPageReviews, portionReviewRatings } from "../app/domain/page-review.js";

import { lessonCheckpoint, restoreLesson } from "../app/domain/daily-session.js";

const w = (a, n) => ({s: 6, a, w: n});
const index = [
  {n: 1, lines: [{words: [w(1, 1), w(2, 1)]}]},
  {n: 2, lines: [{words: [w(2, 2), w(3, 1)]}]},
];
const units = {
  "6:2": {wordRefs: [w(2, 1), w(2, 2)]},
  "p2:1": {wordRefs: [w(2, 2), w(3, 1)]},
};
const resolve = id => units[id];
const day = "2026-11-13";
const programme = {corpus:"quran", memo:{items:{"6:2":{first:"2026-11-02"}}, cycle:7, log:[]}};

test("one portion validation rates every page once with a shared event and apportions the time", () => {
  const pages = pageCoverage(["6:2"], index, resolve);
  const note = {rating:"clean", source:"seul"};
  const ratings = portionReviewRatings(pages, note, index, 5, 4);
  assert.deepEqual(ratings.map(r => [r.page,r.budgetCost,r.minutesPerPage]),[[1,2.5,4],[2,2.5,4]]);
  const rated = commitPageReviews(programme, ratings, day, "single-tap");
  assert.deepEqual(Object.keys(rated.pageState),["1","2"]);
  assert.equal(commitPageReviews(rated, ratings, day, "single-tap"),rated);
});

test("migration keeps legacy state and indexes words on their physical pages", () => {
  const p = migratePageState(programme, index, resolve, day);
  assert.equal(p.memo, programme.memo);
  assert.equal(programme.pageState, undefined);
  assert.equal(p.pageState[1].state, "entretien");
  assert.equal(p.pageState[1].stability, 10);
  assert.equal(p.pageState[1].difficulty, .3);
  assert.equal(p.pageState[1].learnedOn, "2026-11-02");
  assert.equal(p.pageState[1].due, "2026-11-14");
  assert.equal(p.pageState[2].due, "2026-11-17");
  assert.equal(migratePageState(p, index, resolve, "2026-12-01"), p);
  assert.deepEqual(pageCoverage(["6:2", "p2:1"], index, resolve).map(p => [p.page, p.words.length]), [[1,1],[2,2]]);
});

test("ratings apply configured stability, preserve originals and retain recurrent local mistakes", () => {
  const initial = migratePageState(programme, index, resolve, day).pageState[1];
  const options = {date:day, ayahs:["6:2"], eventId:"one"};
  assert.equal(ratePage(initial, {...options, rating:"clean"}).stability, 25);
  assert.equal(ratePage({...initial,difficulty:.9}, {...options,rating:"clean"}).stability, 20);
  assert.equal(ratePage(initial, {...options,rating:"hesitant"}).stability, 13);
  const mistake = ratePage(initial, {...options,rating:"mistake",verses:["6:2","6:3","6:2"]});
  assert.equal(mistake.state, "reparation");
  assert.equal(mistake.stability, 4);
  assert.deepEqual(mistake.recitations[0].mistakes, ["6:2"]);
  assert.equal(ratePage(mistake, {...options,rating:"mistake"}), mistake);
  const second = ratePage(mistake, {...options,eventId:"two",rating:"mistake",verses:["6:2"]});
  assert.deepEqual(second.weakPoints, ["6:2"]);
  const blocked = ratePage(second, {...options,eventId:"three",rating:"blocked"});
  assert.equal(blocked.state, "liaison");
  assert.equal(blocked.stability, 1);
  assert.equal(initial.recitations.length, 0);
});

test("committing ratings keeps their exact reviewed coverage and is idempotent", () => {
  const p = migratePageState(programme, index, resolve, day);
  const reviews = pageCoverage(["6:2"], index, resolve).map(page => ({...page,rating:"clean",verses:[]}));
  const next = commitPageReviews(p, reviews, day, "session:0");
  assert.equal(next.pageState[1].recitations[0].words.length, 1);
  assert.equal(next.pageState[2].recitations[0].words.length, 1);
  assert.equal(commitPageReviews(next, reviews, day, "session:0"), next);
  assert.equal(next.memo, p.memo);
});

test("the exact step and its saved page ratings survive a session round trip", () => {
  const program = migratePageState(programme, index, resolve, day);
  const step = {kind:"review", ids:["6:2"]};
  const session = {program, steps:[step], index:0, phase:"recite", pageReviewId:"event", ratedPages:[1]};
  const checkpoint = JSON.parse(JSON.stringify(lessonCheckpoint(session, {sheet:1}, day)));
  const restored = restoreLesson(checkpoint, program, day);
  assert.deepEqual(restored.current, step);
  assert.deepEqual(restored.ratedPages, [1]);
  assert.equal(restored.pageReviewId, "event");
  assert.equal(checkpoint.sheet, 1);
});
