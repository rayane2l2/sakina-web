import { phones, StreamingAlignment, wordsStatus } from "../js/alignment.js";

const seedSize = 8;
const maxOpening = 96;
const swing = 3;
const verseId = word => `${word.s}:${word.a}`;

export function recitationReveal(refs, reference, frontier, check, revealed = []) {
  if (!Number.isInteger(frontier) && !Number.isInteger(check)) return null;
  let index = check ?? frontier + 1;
  const visible = new Set(revealed);
  while (index < refs.length) {
    const id = verseId(refs[index]);
    if (reference[index] && !visible.has(id)) return {id, index};
    index++;
  }
  return null;
}

// Index word onsets once per scope. Audio can begin on any eligible word,
// including a word on a different page from the one currently being viewed.
export class RecitationTracker {
  constructor(words, reference) {
    this.words = words;
    this.reference = reference.map(word => phones(word).join(""));
    this.offsets = [0];
    for (const word of this.reference)
      this.offsets.push(this.offsets.at(-1) + word.length);
    this.text = this.reference.join("");
    this.seeds = new Map();
    this.wordAt = new Map();
    this.matches = new Map();
    for (let i = 0; i < this.reference.length; i++) {
      if (!this.reference[i].length) continue;
      const offset = this.offsets[i];
      this.wordAt.set(offset, i);
      const seed = this.text.slice(offset, offset + seedSize);
      if (seed.length !== seedSize) continue;
      if (!this.seeds.has(seed)) this.seeds.set(seed, []);
      this.seeds.get(seed).push(offset);
    }
  }

  locate(opening) {
    if (opening.length < 12) return null;
    const votes = new Map();
    for (let shift = 0; shift <= opening.length - seedSize; shift++) {
      for (const hit of this.seeds.get(opening.slice(shift, shift + seedSize)) || []) {
        for (let delta = -swing; delta <= swing; delta++) {
          const word = this.wordAt.get(hit - shift + delta);
          if (word !== undefined) votes.set(word, (votes.get(word) || 0) + 1);
        }
      }
    }
    const candidates = [...votes].sort((a, b) => b[1] - a[1]);
    if (candidates.length > 96 && candidates[0][1] === candidates[96][1]) return null;
    const ranked = [];
    for (const [word] of candidates.slice(0, 96)) {
      const offset = this.offsets[word];
      const result = new StreamingAlignment(
        this.text.slice(offset, offset + opening.length + 10),
      ).compare(opening);
      if (result.covered < opening.length * .7) continue;
      ranked.push({ word, score: result.edits.filter(edit => edit.kind !== "same").length });
    }
    ranked.sort((a, b) => a.score - b.score);
    const [best, other] = ranked;
    if (!best || best.score > opening.length * .22 ||
        (other && other.score - best.score < 2)) return null;
    return best.word;
  }

  compare(heard, { epoch, settled }) {
    if (this.epoch !== epoch || !this.segment) {
      this.epoch = epoch;
      this.segment = {};
    }
    const segment = this.segment;
    const text = phones(heard).join("");
    const opening = text.slice(0, maxOpening);
    if (segment.start === undefined && opening !== segment.opening) {
      segment.opening = opening;
      const start = this.locate(opening);
      if (start !== null) {
        segment.start = start;
        segment.matcher = new StreamingAlignment(this.text.slice(this.offsets[start], this.offsets[start] + 14000), 72);
      }
    }
    if (segment.start === undefined) return { locating: true, frontier: null };
    const start = segment.start;
    const result = segment.matcher.compare(text);
    let end = start;
    const limit = this.offsets[start] + result.covered;
    while (end < this.words.length && this.offsets[end] <= limit) end++;
    const words = wordsStatus(this.words.slice(start, end), this.reference.slice(start, end),
      text, false, settled, { compare: () => result }).words;
    const count = Math.max(words.length, segment.previous?.length || 0);
    for (let i = 0; i < count; i++) {
      const status = words[i]?.status || "waiting";
      if (status === (segment.previous?.[i]?.status || "waiting")) continue;
      const index = start + i;
      if (!segment.baseline) segment.baseline = new Map();
      if (!segment.baseline.has(index)) segment.baseline.set(index, this.matches.get(index) || "waiting");
      const effective = status === "waiting" ? segment.baseline.get(index) : status;
      if (effective === "waiting") this.matches.delete(index);
      else this.matches.set(index, effective);
    }
    segment.previous = words;
    const last = words.findLastIndex(word => word.status === "heard");
    const checked = words.findLastIndex(word => word.status !== "waiting");
    return {
      locating: false, start,
      frontier: last < 0 ? null : start + last,
      check: checked < 0 || words[checked].status !== "check" ? null : start + checked,
    };
  }
}
