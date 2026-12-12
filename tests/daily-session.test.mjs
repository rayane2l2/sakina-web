import { previousScreen } from "../app/domain/navigation.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  orderedLessonSteps,
  lessonCheckpoint,
  reopenEarlyLesson,
  restoreLesson,
  remainingSurahVerses,
  quranLessonPortion,
} from "../app/domain/daily-session.js";
import {
  createPractice,
  practiceAnswer,
  swipeAnswer,
} from "../app/js/book-practice.js";
test("reviews precede new lessons and checkpoints restore without audio or mastery", () => {
  const program = { id: "p", corpus: "quran", memo: { log: [] } },
    reviews = [{ kind: "review", ids: ["1:1"] }],
    learning = [{ kind: "new", ids: ["1:2"] }];
  const steps = orderedLessonSteps(reviews, learning);
  assert.deepEqual(steps, [...reviews, ...learning]);
  const saved = JSON.parse(
    JSON.stringify(
      lessonCheckpoint(
        {
          program,
          steps,
          index: 1,
          targets: {},
          portionIds: ["1:2"],
          listened: 2,
          listenTarget: 7,
          phase: "listen",
        },
        { sheet: 0, hidden: false },
        "2026-11-09",
      ),
    ),
  );
  const restored = restoreLesson(saved, program, "2026-11-09");
  assert.equal(restored.listened, 2);
  assert.equal(restored.listenTarget, 7);
  assert.equal(restored.audioRunning, false);
  assert.equal(restoreLesson(saved, program, "2026-11-10"), null);
  assert.equal(
    restoreLesson(saved, { ...program, memo: { log: [{}] } }, "2026-11-09"),
    null,
  );
});
test("free practice repeats only misses and never changes FSRS state", () => {
  let p = createPractice(["a", "b", "a", "c"]);
  p = practiceAnswer(p, true);
  p = practiceAnswer(p, false);
  p = practiceAnswer(p, true);
  assert.deepEqual(p.queue, ["b"]);
  assert.equal(p.round, 2);
  assert.deepEqual(p.passed, ["a", "c"]);
  p = practiceAnswer(p, true);
  assert.deepEqual(p.queue, []);
  assert.equal(p.passed.length, 3);
  assert.equal(swipeAnswer(90, 8), "pass");
  assert.equal(swipeAnswer(-90, 8), "retry");
  assert.equal(swipeAnswer(80, 120), null);
  assert.equal(swipeAnswer(20, 0), null);
});

test("back at the home screen is finite and skips obsolete reading screens", () => {
  assert.equal(previousScreen([], "home"), "home");
  const h = ["home", "programs", "reader"];
  assert.equal(previousScreen(h, "reader"), "programs");
  assert.deepEqual(h, ["home"]);
});

test("the extra lesson stays inside the selected sourah and contains only its unfinished ending", () => {
  const units = Array.from({length: 6}, (_, i) => ({id: `114:${i + 1}`}));
  const surah = { id: 114, units };
  const memo = {
    queue: [...units.map(unit => unit.id), "113:1"],
    items: Object.fromEntries(units.slice(0, 4).map(unit => [unit.id, {}])),
  };
  assert.deepEqual(remainingSurahVerses(memo, [surah]), {surah, ids: ["114:5", "114:6"]});
  assert.equal(remainingSurahVerses({...memo, queue: memo.queue.slice(0, 5)}, [surah]), null);
  assert.equal(remainingSurahVerses({...memo, items: {}}, [surah]), null);
});

test("an optional ending can resume after the daily lesson was ended early", () => {
  const date = "2026-11-12";
  const program = {id: "p", corpus: "quran", endedEarlyOn: date, memo: {log: []}};
  const steps = [{kind: "new", ids: ["114:5"]}];
  const checkpoint = lessonCheckpoint({program, steps, index: 0, finishSurah: true}, {}, date);
  assert.equal(restoreLesson(checkpoint, program, date).finishSurah, true);
  assert.equal(restoreLesson({...checkpoint, finishSurah: false}, program, date), null);
});

test("reopening a stopped day resumes its saved page and keeps the committed progress", () => {
  const date = "2026-12-03";
  const program = {id: "p", corpus: "quran", endedEarlyOn: date, memo: {log: [{kind:"learn", n:6}]}};
  const steps = [
    {kind:"new", ids:["83:10"]},
    {kind:"review", ids:["83:11"], circuit:"liaison"},
  ];
  const checkpoint = lessonCheckpoint({
    program, steps, index:1, phase:"recite", pageReviewId:"review-1",
    ratedPages:[587], pageRetries:1,
  }, {sheet:1, hidden:true}, date);
  assert.equal(restoreLesson(checkpoint,program,date),null);
  const reopened = reopenEarlyLesson(program,date);
  const restored = restoreLesson(checkpoint,reopened,date);
  assert.equal(restored.current,steps[1]);
  assert.deepEqual(restored.ratedPages,[587]);
  assert.equal(restored.pageRetries,1);
  assert.equal(restored.program.memo,program.memo);
  assert.equal(program.endedEarlyOn,date);
  assert.equal(reopenEarlyLesson(program,"2026-12-04"),null);
  assert.equal(reopenEarlyLesson({...program,paused:true},date),null);
});

test("learning stops at the end of a started sourah and groups only complete short sourahs", () => {
  const chapters = ["103", "108", "112"].map(id => ({
    id, units: Array.from({length: id === "112" ? 4 : 3}, (_, i) => ({id: `${id}:${i + 1}`})),
  }));
  const [asr, kawthar, ikhlas] = chapters.map(chapter => chapter.units.map(unit => unit.id));
  assert.deepEqual(quranLessonPortion([...asr.slice(1), ...kawthar], chapters), asr.slice(1));
  assert.deepEqual(quranLessonPortion([...asr, ...kawthar, ...ikhlas.slice(0, 2)], chapters), [...asr, ...kawthar]);
  assert.deepEqual(quranLessonPortion([...asr, ...kawthar, ...ikhlas], chapters), [...asr, ...kawthar, ...ikhlas]);
  assert.deepEqual(quranLessonPortion([...asr.slice(0, 2), ...kawthar], chapters), asr.slice(0, 2));
});
