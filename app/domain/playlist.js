// A printed fragment may point to several verses. Keep first occurrence order.
// Audio files are per verse. Never include a neighbouring verse for context.
export function playlist(programmes, plan, resolve) {
  const seen = new Set();
  const tracks = [];
  for (const p of programmes) {
    if (p.corpus !== 'quran' || p.paused || p.archived) continue;
    const {fresh=[],recent=[],revision=[]} = plan(p);
    const reviews = [...recent,...revision].flatMap(r => r.ayahs ?? r.ids ?? r.units ?? []);
    const learned = Object.keys(p.memo.items);
    for (const [category,ids] of [['À apprendre',fresh],['À réviser',reviews],['Acquis récents',learned.slice(-10)]]) {
      for (const fragment of ids) {
        for (const id of resolve(fragment)?.sources ?? [fragment]) {
          if (seen.has(id) || !/^\d+:\d+$/.test(id) || !resolve(id)) continue;
          seen.add(id);
          tracks.push({id,category,programme:p.name});
        }
      }
    }
  }
  return tracks;
}

// Merge only adjacent verses in the same category, preserving the planned order.
export function passages(tracks) {
  return tracks.reduce((groups,track,index)=>{
    const [surah,n]=track.id.split(':');
    const last=groups.at(-1);
    if(last && last.surah===surah && last.end+1===Number(n) &&
       last.category===track.category && last.programme===track.programme) {
      last.end=Number(n);
    } else {
      groups.push({...track,surah,start:Number(n),end:Number(n),index});
    }
    return groups;
  },[]);
}
