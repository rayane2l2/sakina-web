import {audioURL} from './audio.js';
import lengths from './lengths.js';
import {timeline,locate} from '../domain/mix.js';

// Resolve the same files as the study reader, including explicitly downloaded audio.
const durations=new Map();
async function source(url){
  try{
    const response=await (await caches.open('sakina-audio-v1')).match(url);
    if(response?.ok)return URL.createObjectURL(await response.blob());
  }catch{/* Cache Storage may be disabled by the browser. */}
  return url;
}
const release=url=>{if(url?.startsWith('blob:'))URL.revokeObjectURL(url)};
async function measure(url,signal){
  const src=await source(url);
  const probe=new Audio();
  try{
    return await new Promise((resolve,reject)=>{
      let timer;
      const cancel=()=>{cleanup();reject(Error('Durée indisponible'))};
      const cleanup=()=>{clearTimeout(timer);signal.removeEventListener('abort',cancel)};
      if(signal.aborted)return cancel();
      timer=setTimeout(cancel,18000);
      signal.addEventListener('abort',cancel,{once:true});
      probe.onloadedmetadata=()=>{
        cleanup();
        if(!Number.isFinite(probe.duration)||probe.duration<=0)return cancel();
        durations.set(url,probe.duration);
        resolve(probe.duration);
      };
      probe.onerror=cancel;
      probe.preload='metadata';
      probe.src=src;
    });
  }finally{
    probe.onloadedmetadata=probe.onerror=null;
    probe.removeAttribute('src');probe.load();release(src);
  }
}

// One media element and one clock for the full selection. Seeking changes source
// only when crossing a file boundary. Metadata lookups never change study progress.
export class MixAudio {
  constructor(update,ended){
    this.update=update;
    this.ended=ended;
    this.media=new Audio();
    this.version=0;
    this.phase='idle';
  }
  stop(){
    this.version++;
    this.jobs?.abort();
    this.clearFile();
    this.track=null;
    this.phase='idle';
  }
  clearFile(){
    const m=this.media;
    m.onplaying=m.ontimeupdate=m.onended=m.onerror=m.onloadedmetadata=null;
    m.pause();
    release(m.src);
    m.removeAttribute('src');m.load();
  }
  start(track,voice,index=0,paused=false){
    this.stop();
    this.track=track;
    this.voice=voice;
    this.jobs=new AbortController();
    if(track.recording){
      this.clock=track.recording.clock;
      this.urls=[audioURL(track.corpus,{audio:track.recording.file},voice)];
      this.lengths=track.recording.cuts.map(c=>c.end-c.start);
      this.jump(index,0,paused);
      return;
    }
    this.urls=track.units.map(unit=>audioURL(track.corpus,unit,voice));
    this.lengths=track.units.map((u,i)=>lengths[u.audio] || durations.get(this.urls[i]) || 0);
    this.clock=timeline(this.lengths);
    this.measureFailed=false;
    this.jump(index,0,paused);
    if(!this.clock)this.scan(this.jobs.signal);
  }
  async scan(signal){
    // Start playback immediately. Only request headers for the active track.
    let cursor=0;
    const worker=async()=>{
      while(!signal.aborted && cursor<this.urls.length){
        const i=cursor++;
        if(this.lengths[i])continue;
        try{
          const n=await measure(this.urls[i],signal);
          if(!signal.aborted)this.lengths[i]=n;
        }catch{/* Playback still works when a provider fails to return metadata. */}
      }
    };
    await Promise.all(Array.from({length:4},worker));
    if(signal.aborted)return;
    this.clock=timeline(this.lengths);
    this.measureFailed=!this.clock;
    this.update();
  }
  get position(){return (this.clock?.offsets[this.index]||0)+this.local}
  seek(seconds){
    if(!this.clock)return;
    const {index,offset}=locate(this.clock,seconds);
    if(this.track.recording && this.media.readyState && this.phase!=='error'){
      this.index=index;
      this.local=offset;
      this.media.currentTime=this.track.recording.cuts[index].start+offset;
      if(this.phase==='finished')this.phase='paused';
      this.update();
    }else if(index===this.index && this.media.readyState && this.phase!=='error'){
      this.media.currentTime=offset;
      this.local=offset;
      if(this.phase==='finished')this.phase='paused';
      this.update();
    }else this.jump(index,offset,this.phase==='paused'||this.phase==='finished');
  }
  // Keep the same media element playing across adjacent verses, including breaths.
  followRecording(){
    const {cuts}=this.track.recording;
    const time=this.media.currentTime;
    while(time>=cuts[this.index].end){
      const previous=cuts[this.index];
      if(this.index===cuts.length-1){
        this.media.pause();
        this.finish();
        return;
      }
      const next=cuts[++this.index];
      if(previous.end!==next.start){
        this.media.currentTime=next.start;
        this.local=0;
        this.update();
        return;
      }
    }
    this.local=Math.max(0,time-cuts[this.index].start);
    this.update();
  }
  finish(){
    if(this.phase==='finished')return;
    this.phase='finished';this.local=this.lengths[this.index];this.update();this.ended();
  }
  async jump(index,offset=0,paused=false){
    if(!this.track?.units[index])return;
    const recording=this.track.recording;
    if(recording && this.media.readyState && this.phase!=='error'){
      this.seek(this.clock.offsets[index]+offset);
      if(!paused && this.phase==='paused')this.toggle();
      return;
    }
    const token=++this.version;
    this.clearFile();
    this.index=index;this.local=offset;this.phase='loading';this.paused=paused;
    this.update();
    const m=this.media, url=this.urls[recording?0:index];
    const valid=()=>token===this.version;
    const fail=()=>{if(valid()&&!this.paused){this.phase='error';this.update()}};
    try{
      let src=await source(url);
      // The local preview server may ignore byte ranges. A blob keeps backwards
      // seeks reliable and avoids repeated requests for the same recording.
      if(recording && !src.startsWith('blob:')){
        const response=await fetch(src,{signal:this.jobs.signal});
        if(!response.ok)throw Error('Enregistrement indisponible');
        src=URL.createObjectURL(await response.blob());
      }
      if(!valid()){release(src);return}
      m.onloadedmetadata=()=>{
        if(!valid())return;
        if(!recording&&Number.isFinite(m.duration)&&m.duration>0){
          durations.set(url,m.duration);
          this.lengths[index]=m.duration;
          this.clock=timeline(this.lengths);
        }
        const start=(recording?.cuts[index].start??0)+offset;
        if(start)m.currentTime=start;
        if(this.paused)this.phase='paused';
        this.update();
      };
      m.ontimeupdate=()=>{if(valid() && this.phase!=='finished'){if(recording)return this.followRecording();this.local=m.currentTime;this.update()}};
      m.onplaying=()=>{if(valid()){this.phase='playing';this.update()}};
      m.onended=()=>{
        if(!valid())return;
        if(index+1<this.urls.length)this.jump(index+1);
        else this.finish();
      };
      m.onerror=()=>{if(valid()){this.phase='error';this.update()}};
      m.src=src;
      if(!this.paused)await m.play();
      else m.load();
    }catch{fail()}
  }
  toggle(){
    if(this.phase==='finished')return this.jump(0);
    if(this.phase==='error')return this.jump(this.index,this.local);
    if(this.phase==='paused'){
      this.paused=false;
      if(!this.media.src)return this.jump(this.index,this.local);
      const token=this.version;
      this.media.play().catch(()=>{if(token===this.version){this.phase='error';this.update()}});
    }else{
      this.paused=true;this.media.pause();this.phase='paused';this.update();
    }
  }
}
