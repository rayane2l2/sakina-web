import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {
  quranReadingMode,
  quranTextSize,
  verseTokens,
  spokenVerseUnit,
  pageVerseUnits,
  verseReadingHTML,
  QuranWordAudio,
} from "../app/js/quran-reading.js";
import { readingView } from "../app/js/reader-view.js";
import * as audio from "../app/js/audio.js";
const verse = {
    id: "80:1",
    n: 1,
    text: "عَبَسَ وَتَوَلَّىٰ",
    page: 585,
    pages: [585],
  },
  sections = [{ id: "80", name: "Abasa", units: [verse] }];
const helpers = {
  button: (text, action, cls = "", attrs = "") =>
    `<button data-action="${action}" ${attrs}>${text}</button>`,
  esc: String,
  icon: () => "",
};
test("reading layout defaults to Mushaf; accessible text size is bounded", () => {
  assert.equal(quranReadingMode("unknown"), "mushaf");
  assert.equal(quranReadingMode("verses"), "verses");
  assert.equal(quranTextSize(), 40);
  assert.equal(quranTextSize(2), 28);
  assert.equal(quranTextSize(200), 56);
});
test("separate word buttons retain Quran text and ignore unspoken pause symbols in audio word positions", () => {
  const unit = { id: "2:1", text: "عَبَسَ ۚ وَتَوَلَّىٰ" };
  assert.deepEqual(
    verseTokens(unit).map((w) => w.position),
    [1, null, 2],
  );
  assert.equal(
    verseTokens(unit)
      .map((w) => w.text)
      .join(" "),
    unit.text,
  );
  assert.deepEqual(
    spokenVerseUnit(unit).wordRefs.map((w) => w.w),
    [1, 2],
  );
  const partial = {
    ...verse,
    wordRefs: [{ s: 80, a: 1, w: 2, text: "وَتَوَلَّىٰ" }],
  };
  assert.deepEqual(
    verseTokens(partial, verse).map((w) => w.position),
    [2],
  );
});
test("page reading includes full crossing ayahs, while review fragments keep their selected words", () => {
  const cross = { ...verse, pages: [584, 585] };
  assert.deepEqual(pageVerseUnits([{ units: [cross] }], 584), [cross]);
  assert.deepEqual(pageVerseUnits([{ units: [cross] }], 585), [cross]);
  const partial = {
    ...verse,
    text: "وَتَوَلَّىٰ",
    wordRefs: [{ s: 80, a: 1, w: 2, text: "وَتَوَلَّىٰ" }],
  };
  const html = verseReadingHTML(
    { units: [partial], sections, resolve: () => verse },
    String,
  );
  assert.match(html, /data-position="2"/);
  assert.doesNotMatch(html, /data-position="1"/);
});
test("verse layout keeps word and ayah playback simple, with sizing in the menu and no translations", () => {
  const html = verseReadingHTML(
    { units: [verse], sections, resolve: () => verse },
    String,
  );
  assert.match(html, /data-action="listen-reading-verse"/);
  assert.equal((html.match(/data-action="listen-word"/g) || []).length, 2);
  assert.doesNotMatch(html, /data-action="quran-font"/);
  assert.match(html, /lang="ar"/);
  assert.doesNotMatch(html, /translation|tafsir|hide-text|veiled/);
});
test("the dock keeps the same visibility controls in both Quran modes", () => {
  const model = {
    corpus: "quran",
    voice: { status: "idle" },
    playbackRate: 1,
    session: false,
    sheets: 1,
  };
  const verses = readingView(
    { ...model, verseMode: true, verseHTML: "<p>Text</p>" },
    helpers,
  );
  assert.match(verses, /Mushaf/);
  assert.match(verses, /Arabe \+ phonétique/);
  assert.match(verses.split("<footer")[1], /data-action="hide-text"/);
  assert.match(verses.split("<footer")[1], /data-action="reveal-next"[^>]*hidden/);
  const mushaf = readingView({ ...model, hidden: true }, helpers),
    toolbar = mushaf.split('class="reader-toolbar"')[1].split("<main")[0],
    dock = mushaf.split("<footer")[1];
  assert.doesNotMatch(toolbar, /hide-text|show-text|reveal-next/);
  assert.match(dock, /data-action="show-text"/);
  assert.match(dock, /class="dock-tools">[\s\S]*data-action="reveal-next"/);
});
test("Quran review keeps page rating in the options menu and reveal in the microphone bar", () => {
  const html = readingView({
    corpus: "quran", session: true, practiceKind: "review", phase: "recite",
    recognitionAllowed: true, hidden: true, voice: { status: "idle" },
    pageReview: { page: 588, index: 0, total: 1, verses: [] },
    stepIndex: 0, stepCount: 1, playbackRate: 1,
  }, helpers);
  const dock = html.split("<footer")[1].split("</footer>")[0];
  const options = html.split('<dialog id="reader-menu"')[1].split("</dialog>")[0];
  assert.match(dock, /data-action="microphone"[\s\S]*data-action="reveal-next"/);
  assert.doesNotMatch(dock, /open-ratings|Noter la page/);
  assert.match(options, /data-action="open-ratings"/);
});
test("word ranges load lazily, are reused per chapter, retry failed fetches and never invent a missing boundary", async () => {
  let calls = 0,
    fail = true;
  const ranges = new QuranWordAudio(async () => {
    calls++;
    if (fail) throw Error("offline");
    return {
      ok: true,
      json: async () => ({ verses: { "80:1": [[800, 1600], null] } }),
    };
  });
  await assert.rejects(ranges.range("80:1", 1), /offline/);
  fail = false;
  assert.deepEqual(await ranges.range("80:1", 1), { start: 0.8, end: 1.6 });
  assert.equal(await ranges.range("80:1", 2), null);
  assert.equal(calls, 2);
  assert.equal(await ranges.range("../../private", 1), null);
});
test("real Minshawi ranges cover every chapter and leave ambiguous words explicitly unavailable", () => {
  const q = JSON.parse(
    fs.readFileSync(new URL("../app/data/quran.json", import.meta.url), "utf8"),
  );
  let available = 0,
    missing = 0;
  for (const s of q.surahs) {
    const data = JSON.parse(
      fs.readFileSync(
        new URL(
          `../app/data/word-audio/minshawi/${String(s.n).padStart(3, "0")}.json`,
          import.meta.url,
        ),
        "utf8",
      ),
    );
    assert.equal(data.reciter, "minshawi");
    for (let i = 0; i < s.ayahs.length; i++) {
      const ranges = data.verses[`${s.n}:${i + 1}`];
      assert.equal(
        ranges.length,
        verseTokens({ text: s.ayahs[i].t }).filter((w) => w.position).length,
      );
      for (const r of ranges) {
        if (!r) {
          missing++;
          continue;
        }
        assert.ok(r[0] >= 0 && r[1] > r[0]);
        available++;
      }
    }
  }
  assert.ok(available > 77000);
  assert.ok(missing > 0 && missing < 200);
});
test("single-word audio seeks before playing, keeps pitch/speed, stops at the range and cancels cleanly during metadata loading", async () => {
  const players = [];
  globalThis.location = { href: "http://localhost/" };
  globalThis.caches = {
    open: async () => ({
      match: async () => new Response(new Blob(["audio"])),
    }),
  };
  globalThis.Audio = class {
    constructor() {
      this.currentTime = 0;
      this.duration = 30;
      this.readyState = 0;
      this.paused = true;
      players.push(this);
    }
    load() {}
    play() {
      this.paused = false;
      this.onplaying?.();
      return Promise.resolve();
    }
    pause() {
      this.paused = true;
      this.onpause?.();
    }
  };
  const wait = async (n) => {
    for (let i = 0; players.length < n && i < 100; i++)
      await new Promise((r) => setImmediate(r));
    assert.equal(players.length, n);
  };
  let steps = [];
  audio.setSpeed(0.7);
  const done = audio.play(
    "quran",
    [{ id: "80:1", audioRange: { start: 1, end: 2 } }],
    "minshawi",
    1,
    (u) => steps.push(u?.id || null),
  );
  await wait(1);
  const player = players[0];
  assert.equal(player.paused, true);
  player.onloadedmetadata();
  assert.equal(player.currentTime, 1);
  assert.equal(player.paused, true);
  player.onseeked();
  assert.equal(player.paused, false);
  assert.equal(player.preservesPitch, true);
  assert.equal(player.playbackRate, 0.7);
  audio.setSpeed(0.5);
  assert.equal(player.playbackRate, 0.5);
  player.currentTime = 2;
  player.ontimeupdate();
  await done;
  assert.equal(player.paused, true);
  assert.deepEqual(steps, ["80:1", null]);
  const cancelled = audio.play("quran", [
    { id: "80:1", audioRange: { start: 1, end: 2 } },
  ]);
  await wait(2);
  audio.stop();
  await assert.doesNotReject(cancelled);
  audio.setSpeed(1);
});
