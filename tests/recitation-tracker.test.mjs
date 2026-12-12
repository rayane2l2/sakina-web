import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {RecitationTracker, recitationReveal} from "../app/domain/recitation-tracker.js";

const read = (file) => JSON.parse(readFileSync(new URL(file, import.meta.url), "utf8"));
const pages = read("../app/data/page-index.json");
const phonemes = read("../app/data/phonemes.json").verses;
const wordsFor = pages => pages.flatMap(page => page.lines.flatMap(line =>
  line.words.map(word => ({...word, page:page.n}))));
const sound = word => phonemes[`${word.s}:${word.a}`]?.aya_phonemes_list[word.w-1] || "";
const beginning = (refs, surah, ayah) => refs.findIndex(word => word.s === surah && word.a === ayah);
const phrase = (refs, from, length = 14) => refs.slice(from, from + length).map(sound).join("");
const trackerFor = refs => new RecitationTracker(refs.map(word => word.text), refs.map(sound));

test("free recitation locates a distant verse from the complete printed reference", () => {
  const refs = wordsFor(pages), tracker = trackerFor(refs);
  const start = beginning(refs, 80, 17);
  assert.equal(tracker.compare("", {epoch:1}).locating, true);
  const result = tracker.compare(phrase(refs,start), {epoch:1});
  assert.equal(result.start,start);
  assert.equal(refs[result.frontier].page,585);
  assert.equal(tracker.matches.get(start-1),undefined);
  const elsewhere = beginning(refs,6,115);
  const resumed = tracker.compare(phrase(refs,elsewhere), {epoch:2});
  assert.equal(resumed.start,elsewhere);
  assert.equal(tracker.matches.get(start),"heard");
});

test("a five-page liaison follows the microphone without an alignment size cutoff", () => {
  const refs = wordsFor(pages.slice(581,586)), tracker = trackerFor(refs);
  const audio = refs.map(sound);
  assert.ok(audio.join("").length > 2500);
  const visited = new Set();
  for (let i=18;i<refs.length+18;i+=18) {
    const result = tracker.compare(audio.slice(0,i).join(""), {epoch:1});
    assert.equal(result.locating,false);
    assert.ok(result.frontier >= 0);
    visited.add(refs[result.frontier].page);
  }
  assert.deepEqual([...visited],[582,583,584,585,586]);
  assert.equal([...tracker.matches.values()].filter(status => status === "check").length,0);
});

test("a restricted review accepts an internal start and ignores a verse outside its scope", () => {
  const refs = wordsFor(pages.slice(581,586)), tracker = trackerFor(refs);
  const other = wordsFor(pages.slice(0,2));
  assert.equal(tracker.compare(phrase(other,0), {epoch:1}).locating,true);
  assert.equal(tracker.matches.size,0);
  const start = beginning(refs,80,17);
  assert.equal(tracker.compare(phrase(refs,start), {epoch:2}).start,start);
  assert.equal(tracker.matches.get(start-1),undefined);
});

test("identical openings remain undecided until the words that distinguish them", () => {
  const reference = ["abcdefgh","ijklmnop","qrstuvwxyz","abcdefgh","ijklmnop","zyxwvutsrq"];
  const tracker = new RecitationTracker(reference,reference);
  assert.equal(tracker.compare("abcdefghijklmnop", {epoch:1}).locating,true);
  assert.equal(tracker.compare("abcdefghijklmnopzyxwvutsrq", {epoch:1}).start,3);
});

test("the reveal button follows the spoken position and skips already revealed verses", () => {
  const refs = wordsFor(pages.slice(581,586));
  const reference = refs.map(sound);
  const start = beginning(refs,80,17), next = beginning(refs,80,18);
  assert.equal(recitationReveal(refs,reference,start,null).id,"80:17");
  assert.equal(recitationReveal(refs,reference,next-1,null).id,"80:18");
  assert.equal(recitationReveal(refs,reference,next-1,start).id,"80:17");
  assert.equal(recitationReveal(refs,reference,start,null,["80:17"]).id,"80:18");
  assert.equal(recitationReveal(refs,reference,refs.length-1,null),null);
});
