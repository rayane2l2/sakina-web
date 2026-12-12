import {test} from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import "../app/vendor/qvp.js";
import {printedHit,wordBand} from "../app/domain/word-display.js";
import {wordRecordings} from "../app/domain/quran-audio-sync.js";

const asset=path=>fs.readFileSync(new URL("../app/"+path,import.meta.url));
test("Printed words on all 604 pages resolve to their own audio coordinates",async()=>{
  const engine=await QVP.QvpEngine.init(asset("vendor/qvp_ffi.wasm"));
  const chapters=new Map();
  const padded=n=>String(n).padStart(3,"0");
  let count=0;
  for(let n=1;n<=604;n++){
    const page=engine.loadPage(asset("data/pages/"+padded(n)+".qvp"));
    try{
      for(const word of page.words){
        const {surah,ayah,word:position}=word;
        if(!chapters.has(surah)) chapters.set(surah,JSON.parse(asset("data/word-audio/minshawi/"+padded(surah)+".json")));
        const id=surah+":"+ayah;
        const b=wordBand(page,word);
        const hit=printedHit(page,page.words,b.x+b.width/2,b.y+b.height/2);
        assert.deepEqual(hit,{id,position});
        const clips=wordRecordings(chapters.get(surah),hit.id,hit.position,"printed");
        assert.equal(clips.length,1);
        assert.ok(clips[0].url.endsWith([surah,ayah,position].map(padded).join("_")+".mp3"));
        count++;
      }
    }finally{page.free()}
  }
  assert.equal(count,77432);
});
test("Margins and unselected review words do not play, medallions select a verse",()=>{
  const w={index:0,x0:20,x1:40,lineIndex:0,surah:83,ayah:5,word:2};
  const page={lines:[{centre:16}],lineSpacing:30,decorations:[{surah:83,ayah:5}]};
  assert.equal(printedHit(page,[w],70,16),null);
  assert.equal(printedHit(page,[w],30,63),null);
  assert.equal(printedHit(page,[],30,16),null);
  page.hitTestExact=()=>({decoration:0});
  assert.deepEqual(printedHit(page,[w],13,16),{id:"83:5",position:null});
});
