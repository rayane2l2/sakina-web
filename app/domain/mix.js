// A track keeps the exact set of selected verses. Never fill gaps with unplanned content.
export function groupTracks(rows, resolve, name) {
  const bySurah=new Map();
  for (const row of rows) {
    const sid=row.id.split(':')[0];
    if(!bySurah.has(sid)) bySurah.set(sid,new Map());
    bySurah.get(sid).set(row.id,resolve(row.id));
  }
  return Array.from(bySurah,([sid,map])=>({
    key:'quran/'+sid, corpus:'quran',title:name(sid),art:Number(sid),
    units:[...map.values()].sort((a,b)=>a.n-b.n)
  }));
}

export function matnTracks(corpora, programmes, plan, whole=false){
  const tracks=[];
  for(const corpus of Object.values(corpora)){
    if(corpus.id==='quran')continue;
    const programmesForBook=programmes.filter(p=>p.corpus===corpus.id&&!p.paused&&!p.archived);
    const due=new Set();
    if(!whole)for(const p of programmesForBook){
      const {fresh=[],recent=[],revision=[]}=plan(p);
      const ids=[...fresh,...[...recent,...revision].flatMap(r=>r.ids??r.units??r.ayahs??[])];
      for(const id of ids.length?ids:Object.keys(p.memo.items))due.add(id);
    }
    const selected=corpus.sections.flatMap(s=>s.units).filter(u=>whole||due.has(u.id));
    const recording=corpus.id==='ibn-ashir' && corpus.continuousAudio;
    const recorded=new Set(recording?.cues?.map(c=>c.id));
    const units=selected.filter(u=>recording?recorded.has(u.id):u.audio);
    if(units.length)tracks.push({key:corpus.id+(whole?'/all':'/day'),corpus:corpus.id,title:corpus.name,
      units,recording:recording?recordingFor(recording,units,whole):null,missing:selected.length-units.length,art:tracks.length+1,unit:corpus.unit});
  }
  return tracks;
}
export function ranges(units){
  const runs=[];
  for(const {n} of units){
    const last=runs.at(-1);
    if(last&&last.end+1===n)last.end=n;
    else runs.push({start:n,end:n});
  }
  return runs.map(({start,end})=>start===end?String(start):start+'–'+end).join(', ');
}
export function timeline(lengths){
  if(!lengths.length || !lengths.every(n=>Number.isFinite(n)&&n>0))return null;
  const offsets=[0];
  for(const n of lengths)offsets.push(offsets.at(-1)+n);
  return {offsets,total:offsets.at(-1)};
}
export function locate({offsets,total},seconds){
  const at=Math.max(0,Math.min(total-.001,seconds));
  const index=offsets.findIndex(n=>n>at)-1;
  return {index,offset:at-offsets[index]};
}

// One recording, with virtual boundaries only for seeking and selecting daily excerpts.
export function recordingFor(recording, units, whole){
  const byId=new Map(recording.cues.map((cue,i)=>[cue.id,i]));
  const cuts=units.map(u=>{
    const i=byId.get(u.id);
    const cue=recording.cues[i];
    return {start:whole&&i===0?0:cue.start, lyric:cue.start,
      end:recording.cues[i+1]?.start??recording.duration};
  });
  const clock=timeline(cuts.map(c=>c.end-c.start));
  return {file:recording.file,cuts,clock};
}
