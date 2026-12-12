// Group raw scheduled items before expanding the listening range.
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

// Never change a lesson to make a playlist. Only scheduled chapters enter the mix,
// then each is played from its beginning through the last known or scheduled verse.
export function listeningTracks(rows, programmes, sections, resolve, name){
  const tracks=groupTracks(rows,resolve,name);
  const limits=new Map(tracks.map(t=>[String(t.art),t.units.at(-1).n]));
  for(const p of programmes){
    if(p.corpus!=='quran'||p.paused||p.archived)continue;
    for(const fragment of Object.keys(p.memo.items)){
      for(const id of resolve(fragment)?.sources??[fragment]){
        const [sid,n]=id.split(':');
        if(limits.has(sid)&&Number.isInteger(+n))limits.set(sid,Math.max(limits.get(sid),+n));
      }
    }
  }
  const catalog=new Map(sections.map(s=>[String(s.id),s.units]));
  return tracks.map(t=>{
    const chapter=catalog.get(String(t.art));
    const units=chapter.slice(0,limits.get(String(t.art)));
    return {...t,units,complete:units.length===chapter.length};
  });
}

export function matnTracks(corpora, programmes, plan, whole=false, learnedOnly=false){
  const tracks=[];
  for(const corpus of Object.values(corpora)){
    if(corpus.id==='quran')continue;
    const programmesForBook=programmes.filter(p=>p.corpus===corpus.id&&!p.paused&&!p.archived);
    const due=new Set();
    if(!whole)for(const p of programmesForBook){
      if(learnedOnly){
        for(const id of Object.keys(p.memo.items))due.add(id);
        continue;
      }
      const {fresh=[],recent=[],revision=[]}=plan(p);
      const ids=[...fresh,...[...recent,...revision].flatMap(r=>r.ids??r.units??r.ayahs??[])];
      for(const id of ids.length?ids:Object.keys(p.memo.items))due.add(id);
    }
    const all=corpus.sections.flatMap(s=>s.units);
    const selected=whole?all:learnedOnly?all.slice(0,all.findLastIndex(u=>due.has(u.id))+1):all.filter(u=>due.has(u.id));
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
