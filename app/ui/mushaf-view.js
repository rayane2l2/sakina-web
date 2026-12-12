import { wordKey } from "../domain/page-core.js";
import { wordHidden, wordBand, printedHit } from "../domain/word-display.js";
import { learningWordState } from "../js/mushaf-learning.js";
let enginePromise,
  revision = 0,
  current = null;
const cache = new Map();
const pendingPages = new Map();
export async function getPage(n) {
  if (cache.has(n)) return cache.get(n);
  if (pendingPages.has(n)) return pendingPages.get(n);
  const task = loadPage(n);
  pendingPages.set(n, task);
  try {
    return await task;
  } finally {
    pendingPages.delete(n);
  }
}
async function loadPage(n) {
  enginePromise ??= fetch("vendor/qvp_ffi.wasm")
    .then((r) => {
      if (!r.ok) throw Error("Moteur du mushaf indisponible");
      return r.arrayBuffer();
    })
    .then((bytes) => window.QVP.QvpEngine.init(bytes))
    .catch((error) => {
      enginePromise = null;
      throw error;
    });
  const engine = await enginePromise,
    response = await fetch(`data/pages/${String(n).padStart(3, "0")}.qvp`);
  if (!response.ok) throw Error("Page du mushaf indisponible");
  const page = engine.loadPage(new Uint8Array(await response.arrayBuffer()));
  cache.set(n, page);
  // A handful of pages, not the entire mushaf, stays in WASM memory.
  if (cache.size > 6) {
    const key = [...cache.keys()].find(key => key !== n &&
      !current?.canvases.some(entry => entry.page === cache.get(key)));
    if (key !== undefined) {
      cache.get(key).free();
      cache.delete(key);
    }
  }
  return page;
}
export async function mountMushaf({units,hidden=false,fullPage=false,pageNumbers,onVerse,onWord,statuses=[],revealedAyahs=[],revealRecognized=false,learning=null,playing=null,playingWord=null,initialPage=null,scrollTop=null,onPage=null,selection=false,highlightVerse=false}) {
 const host=document.querySelector('#printed-mushaf');if(!host)return;
 current?.observer?.disconnect();current?.pageObserver?.disconnect();const token=++revision;
 const config=current={units,hidden,fullPage,onVerse,statuses,revealedAyahs,revealRecognized,learning,playing,playingWord,highlightVerse,canvases:[]};
 host.classList.add('continuous-mushaf');host.replaceChildren();const stage=host.closest('#reader-stage');config.stage=stage;
 const keys=new Set(),ayahs=new Set(units.map(u=>u.id));units.forEach(u=>u.wordRefs?.forEach(w=>keys.add(wordKey(w))));
 for(const n of pageNumbers){const paper=document.createElement('section');paper.className='printed-page';paper.dataset.page=n;paper.innerHTML=`<div class="printed-caption">Page ${n}</div><div class="page-placeholder">Ouverture de la page…</div>`;host.append(paper);}
 if(scrollTop!=null)stage.scrollTop=scrollTop;else if(initialPage){const paper=host.querySelector(`[data-page="${initialPage}"]`);if(paper)stage.scrollTop+=paper.getBoundingClientRect().top-stage.getBoundingClientRect().top-stage.clientTop;}
 const mountPage=async paper=>{if(paper.dataset.loading||paper.querySelector('canvas'))return;paper.dataset.loading='true';try{const page=await getPage(Number(paper.dataset.page));if(token!==revision||!paper.isConnected||paper.dataset.visible!=='true')return;
 const chosen=learning&&!selection?page.words:page.words.filter(w=>keys.has(`${w.surah}:${w.ayah}:${w.word}`)||(!keys.size&&ayahs.has(`${w.surah}:${w.ayah}`)));
 const from=0,to=page.height,canvas=document.createElement('canvas');canvas.className='page-canvas';canvas.setAttribute('role','img');canvas.setAttribute('aria-label',`Mushaf, page ${page.page}`);canvas.dataset.page=page.page;canvas.dataset.pageWordCount=page.words.length;canvas.style.aspectRatio=`${page.width} / ${page.height}`;
 const width=Math.max(1,host.clientWidth-4),dpr=Math.min(devicePixelRatio||1,2),scale=width/page.width;canvas.width=Math.round(width*dpr);canvas.height=Math.round(page.height*scale*dpr);paper.querySelector('.page-placeholder')?.remove();paper.append(canvas);
 const allowedSurahs=new Set(units.flatMap(u=>(u.wordRefs||[]).map(w=>w.s))),allowedAyahs=new Set(units.flatMap(u=>(u.wordRefs||[]).map(w=>`${w.s}:${w.a}`))),excludedDecorations=new Set();for(const d of page.decorations)if(d.surah&&(!allowedSurahs.has(d.surah)||(d.ayah&&!allowedAyahs.has(`${d.surah}:${d.ayah}`))))for(let i=d.firstPath;i<d.firstPath+d.nPaths;i++)excludedDecorations.add(i);
 const entry={page,canvas,chosen,from,to,excludedDecorations,keys:new Set(chosen.map(w=>w.index)),dpr,scale,paths:page.buildPaths()};config.canvases.push(entry);
 canvas.addEventListener('click',e=>{
   if(token!==revision || !canvas.isConnected)return;
   const rect=canvas.getBoundingClientRect();
   const hit=printedHit(page,chosen,(e.clientX-rect.left)*page.width/rect.width,(e.clientY-rect.top)*page.height/rect.height);
   if(!hit)return;
   if(hit.position && onWord && (!selection || host.closest('#reader-stage')?.querySelector('#preview-words:checked'))){
     onWord(hit.id,hit.position);
   }else if(selection || !learning)onVerse?.(hit.id);
 });redrawMushaf();
 if(config.focus?.page===page.page) centerMushafVerse(config.focus.id, page.page, config.focus.position);
 }catch(e){if(token===revision&&paper.isConnected){paper.querySelector('.page-placeholder').innerHTML='<button type="button" class="btn secondary">Réessayer</button>';paper.querySelector('button').onclick=()=>{delete paper.dataset.loading;void mountPage(paper);};console.error(e);}}finally{delete paper.dataset.loading;}};
 const observer=new IntersectionObserver(entries=>{for(const entry of entries){const paper=entry.target;if(entry.isIntersecting){paper.dataset.visible='true';void mountPage(paper);}else{paper.dataset.visible='false';const canvas=paper.querySelector('canvas');if(canvas){config.canvases=config.canvases.filter(e=>e.canvas!==canvas);canvas.remove();paper.insertAdjacentHTML('beforeend','<div class="page-placeholder">Ouverture de la page…</div>');}}}},{root:stage,rootMargin:'650px 0px'});config.observer=observer;
 const pageObserver=new IntersectionObserver(()=>{
   if(token!==revision || !stage.isConnected || !onPage)return;
   const frame=stage.getBoundingClientRect();
   // A threshold callback only includes changed pages, not the most visible one.
   const visible=[...host.querySelectorAll('.printed-page[data-visible="true"]')].map(paper=>{
     const rect=paper.getBoundingClientRect();
     return {n:Number(paper.dataset.page),height:Math.min(frame.bottom,rect.bottom)-Math.max(frame.top,rect.top)};
   }).sort((a,b)=>b.height-a.height)[0];
   if(visible?.height>0 && visible.n!==config.visiblePage){
     config.visiblePage=visible.n;
     onPage(visible.n);
   }
 },{root:stage,threshold:[.25,.5,.75]});config.pageObserver=pageObserver;
 host.querySelectorAll('.printed-page').forEach(p=>{observer.observe(p);pageObserver.observe(p);});
}

export function centerMushafVerse(id, page, position) {
  if (!current?.stage?.isConnected) return;
  if (!id) {
    current.focus = null;
    current.focusKey = null;
    return;
  }
  const stage = current.stage;
  const previous = current.focus;
  current.focus = { id, page, position };
  const entry = current.canvases.find(entry => entry.page.page === page);
  if (!entry) {
    if (previous?.page === page) return;
    const paper = stage.querySelector(`.printed-page[data-page="${page}"]`);
    if (paper) stage.scrollTop += paper.getBoundingClientRect().top - stage.getBoundingClientRect().top;
    return;
  }
  const words = entry.chosen.filter(word => `${word.surah}:${word.ayah}` === id);
  if (!words.length) return;
  const first = words[0], last = words.at(-1);
  const active = last.lineIndex - first.lineIndex > 2
    ? words.find(word => word.word === position) : null;
  const focusKey = `${page}:${id}:${active?.lineIndex ?? ""}`;
  if (current.focusKey === focusKey) return;
  current.focusKey = focusKey;
  const y = active ? entry.page.lines[active.lineIndex].centre
    : (entry.page.lines[first.lineIndex].centre + entry.page.lines[last.lineIndex].centre) / 2;
  const canvas = entry.canvas.getBoundingClientRect();
  const top = stage.scrollTop + canvas.top - stage.getBoundingClientRect().top
    + y * canvas.height / entry.page.height - stage.clientHeight / 2;
  stage.scrollTo({ top, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
}

export function redrawMushaf() {
  if (!current?.canvases.length) return;
  const style = getComputedStyle(document.documentElement);
  const color = (name, fallback) => style.getPropertyValue("--mushaf-" + name).trim() || fallback;
  const palette = {
    "focus": color("focus", "#e8efff"),
    "check": color("check", "#c62828"),
    "heard": color("heard", "#0b7a43"),
    "check-bg": color("check-bg", "#ffedd7"),
    "ink": color("ink", "#17253b"),
    "ornament": color("ornament", "#7c7357"),
    "focus-soft": color("focus-soft", "#edf3fe"),
    "focus-line": color("focus-line", "#2859c4"),
    "future": color("future", "#c3cad5"),
    "learning-ornament": color("learning-ornament", "#8b98ae"),
    "accent": color("accent", "#2857b6"),
  };
  let states = current.statuses;
  if (!(states instanceof Map)) {
    let i = 0;
    states = new Map();
    for (const u of current.units)
      for (const w of u.wordRefs || []) {
        states.set(wordKey(w), current.statuses[i++]?.status || "waiting");
      }
  }
  for (const entry of current.canvases) {
    const { page, canvas, from, dpr, scale, keys, chosen } = entry,
      c = canvas.getContext("2d"),
      factor = dpr * scale;
    c.setTransform(factor, 0, 0, factor, 0, -from * factor);
    c.clearRect(0, from, page.width, entry.to - from);
    const paths = entry.paths,
      lines = new Set(chosen.map((w) => w.line));
    if (current.learning) {
      drawLearning(entry, c, paths, palette);
      continue;
    }
    canvas.dataset.playingAyah = current.playing || "";
    canvas.dataset.playingWord = current.playingWord || "";
    for (const w of chosen) {
      const status = states.get(`${w.surah}:${w.ayah}:${w.word}`) || "waiting";
      const b = wordBand(page, w),
        masked = wordHidden(
          current.hidden,
          `${w.surah}:${w.ayah}`,
          current.revealedAyahs,
          status,
          current.revealRecognized,
        );
      if (masked) continue;
      if(current.highlightVerse && current.playing===w.surah+":"+w.ayah){
        c.fillStyle=palette["focus"];
        c.fillRect(b.x,b.y,b.width,b.height);
      }
      if (status === "check") {
        c.fillStyle = palette["check-bg"];
        c.beginPath();
        c.roundRect(b.x, b.y, b.width, b.height, 2);
        c.fill();
      }
      if (current.playingWord === `${w.surah}:${w.ayah}:${w.word}`) {
        c.fillStyle = palette["focus"];
        c.beginPath();
        c.roundRect(b.x, b.y, b.width, b.height, 2);
        c.fill();
        c.strokeStyle = palette["accent"];
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(b.x, b.y + b.height);
        c.lineTo(b.x + b.width, b.y + b.height);
        c.stroke();
      }
      if (status === "heard" || status === "check") {
        const y = b.y + b.height;
        c.strokeStyle = palette[status];
        c.lineWidth = 1.3;
        c.beginPath();
        c.moveTo(b.x, y);
        for (let x = 2; x < b.width; x += 2)
          c.lineTo(b.x + x, y + (status === "check" && x % 4 ? 2 : 0));
        c.lineTo(b.x + b.width, y);
        c.stroke();
      }
    }
    for (let p = 0; p < paths.length; p++) {
      const wi = page.pathWord(p);
      if (wi >= 0) {
        if (!keys.has(wi)) continue;
        const w = page.words[wi],
          status = states.get(`${w.surah}:${w.ayah}:${w.word}`) || "waiting";
        if (
          wordHidden(
            current.hidden,
            `${w.surah}:${w.ayah}`,
            current.revealedAyahs,
            status,
            current.revealRecognized,
          )
        )
          continue;
        c.fillStyle =
          status === "heard"
            ? palette["heard"]
            : status === "check"
              ? palette["check"]
              : (current.highlightVerse && current.playing===w.surah+":"+w.ayah) || current.playingWord === `${w.surah}:${w.ayah}:${w.word}`
                ? palette["accent"]
                : palette["ink"];
      } else {
        if(entry.excludedDecorations?.has(p))continue;
        if (!current.fullPage && !lines.has(page.pathLine(p))) continue;
        c.fillStyle = palette["ornament"];
      }
      c.fill(paths[p], page.pathEvenOdd(p) ? "evenodd" : "nonzero");
    }
  }
}
function drawLearning(entry, c, paths, palette) {
  const { page, canvas } = entry,
    states = new Map(),
    bands = new Map(),
    counts = { known: 0, future: 0, active: 0, hidden: 0 };
  for (const word of page.words) {
    let state = learningWordState(
      word,
      current.learning,
      current.hidden,
      current.revealedAyahs,
    );
    if (state!=="hidden" && current.preview===word.surah+":"+word.ayah+":"+word.word) state="active";
    states.set(word.index, state);
    counts[state]++;
    if (state === "active") {
      const line = page.lines[word.lineIndex],
        band = bands.get(word.lineIndex) || {
          x0: word.x0,
          x1: word.x1,
          y: line.centre - page.lineSpacing * 0.43,
          h: page.lineSpacing * 0.86,
        };
      band.x0 = Math.min(band.x0, word.x0);
      band.x1 = Math.max(band.x1, word.x1);
      bands.set(word.lineIndex, band);
    }
  }
  for (const b of bands.values()) {
    c.fillStyle = palette["focus-soft"];
    c.beginPath();
    c.roundRect(b.x0 - 3, b.y, b.x1 - b.x0 + 6, b.h, 3);
    c.fill();
    c.strokeStyle = palette["focus-line"];
    c.lineWidth = 0.8;
    c.beginPath();
    c.moveTo(b.x0, b.y + b.h);
    c.lineTo(b.x1, b.y + b.h);
    c.stroke();
  }
  for (let p = 0; p < paths.length; p++) {
    const wi = page.pathWord(p);
    if (wi >= 0) {
      const state = states.get(wi);
      if (state === "hidden") continue;
      c.fillStyle =
        state === "future"
          ? palette["future"]
          : state === "active"
            ? palette["accent"]
            : palette["ink"];
    } else c.fillStyle = palette["learning-ornament"];
    c.fill(paths[p], page.pathEvenOdd(p) ? "evenodd" : "nonzero");
  }
  canvas.dataset.knownWords = counts.known + counts.active;
  canvas.dataset.mutedWords = counts.future;
  canvas.dataset.maskedWords = counts.hidden;
  canvas.dataset.activeAyah = current.learning.activeAyah || "";
  canvas.dataset.activeWord = current.learning.activeWord || "";
}
export function updateMushafLearning(learning, hidden) {
  if (current?.learning) {
    current.learning = learning;
    current.hidden = hidden;
    redrawMushaf();
  }
}
export function updateMushaf(statuses, hidden, revealedAyahs, revealRecognized) {
  if (current?.stage.isConnected) {
    if (
      current.hidden === hidden &&
      current.revealedAyahs === revealedAyahs &&
      current.revealRecognized === revealRecognized &&
      statuses === current.statuses
    )
      return;
    current.statuses = statuses;
    current.hidden = hidden;
    current.revealedAyahs = revealedAyahs;
    current.revealRecognized = revealRecognized;
    redrawMushaf();
  }
}

export function previewPrintedWord(key){
 if (!current) return;
 current.preview=key;
 redrawMushaf();
}
export function updateMushafPlayback(playing, word = null) {
  if (
    current &&
    (current.playing !== playing || current.playingWord !== word)
  ) {
    current.playing = playing;
    current.playingWord = word;
    redrawMushaf();
  }
}

