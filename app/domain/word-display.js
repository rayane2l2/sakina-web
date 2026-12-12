// Learning stays manually hidden. Free reading can reveal recognized words.
export function wordHidden(hidden, ayah, revealedAyahs=[],status='waiting',revealRecognized=false){
 return Boolean(hidden)&&!revealedAyahs.includes(ayah)&&!(revealRecognized&&(status==='heard'||status==='check'));
}

// QVP coordinates are independent of CSS zoom and device pixel ratio.
export function printedHit(page, words, x, y) {
 const ink=page.hitTestExact?.(x,y);
 if (ink?.decoration>=0) {
   const mark=page.decorations[ink.decoration];
   return mark?.ayah && words.some(w=>w.surah===mark.surah && w.ayah===mark.ayah)
     ? {id:mark.surah+':'+mark.ayah,position:null}:null;
 }
 const exact=words.find(w=>w.index===ink?.word);
 const near=words.filter(w=>{
   const b=wordBand(page,w);
   return x>=b.x-2 && x<=b.x+b.width+2 && y>=b.y && y<=b.y+b.height;
 }).sort((a,b)=>Math.abs(x-(a.x0+a.x1)/2)-Math.abs(x-(b.x0+b.x1)/2))[0];
 // Overlapping diacritics can cover the centre of a neighbouring short word.
 const word=near && Math.abs(x-(near.x0+near.x1)/2)<=Math.max(1,(near.x1-near.x0)*.22)
   ? near : exact || near;
 return word ? {id:word.surah+':'+word.ayah,position:word.word}:null;
}

// Ink bounds vary with Arabic diacritics. Use the line's centre and a single
// page-wide height so neighbouring feedback blocks share their edges.
export function wordBand(page, word){
 const line=page.lines[word.lineIndex]||page.lines.find(l=>l.lineNumber===word.line);
 const spacing=page.lineSpacing||30,height=spacing*.78;
 const centre=line?.centre??((word.y0+word.y1)/2);
 return {x:word.x0,y:centre-height/2,width:Math.max(2,word.x1-word.x0),height};
}
