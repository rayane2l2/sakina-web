import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {playlist} from '../app/domain/playlist.js';
import {listeningTracks,matnTracks,ranges} from '../app/domain/mix.js';

const sections=JSON.parse(readFileSync('app/data/quran.json')).surahs.map(s=>({
  id:String(s.n),units:s.ayahs.map((_,i)=>({id:s.n+':'+(i+1),n:i+1}))
}));
const ids=(sid,n)=>sections[sid-1].units.slice(0,n).map(u=>u.id);
const catalog=new Map(sections.flatMap(s=>s.units).map(u=>[u.id,u]));
catalog.set('p588:1',{sources:['83:21','83:22']});
const resolve=id=>catalog.get(id);
const program=(known,scheduled={})=>({corpus:'quran',memo:{items:Object.fromEntries(known.map(id=>[id,{}]))},scheduled});
function listen(plans){
  const rows=playlist(plans,p=>p.scheduled,resolve);
  return listeningTracks(rows,plans,sections,resolve,id=>id);
}
test('Sourates du jour seulement, du début à la fin acquise ou prévue',()=>{
  const p=program([...ids(78),...ids(79),...ids(80),...ids(83,20),...ids(1)],{
    fresh:['p588:1'], recent:[{ayahs:['83:8','83:12']}],
    revision:[{ids:['79:16','79:17','79:46']},{units:['80:1']},{ids:['78:5','78:8','78:30','78:31']}]
  });
  const before=structuredClone(p);
  const tracks=listen([p]);
  assert.deepEqual(tracks.map(t=>t.title),['83','79','80','78']);
  assert.deepEqual(tracks.map(t=>ranges(t.units)),['1–22','1–46','1–42','1–40']);
  assert.deepEqual(tracks.map(t=>t.complete),[false,true,true,true]);
  assert.deepEqual(p,before);
});
test('Aucun acquis hors programme, aucun doublon, aucun programme suspendu',()=>{
  const p=program(ids(83,12),{revision:[{ids:['83:3']}]});
  const whole=program(ids(83),{fresh:['83:36']});
  assert.deepEqual(listen([program(ids(1))]),[]);
  assert.deepEqual(listen([p,p,{...whole,paused:true},{...whole,archived:true}]).map(t=>ranges(t.units)),['1–12']);
});
test('Moutoun du début au dernier acquis, même les jours sans révision',()=>{
  const units=Array.from({length:8},(_,i)=>({n:i+1,id:String(i+1),audio:'test.mp3'}));
  const books={m:{id:'m',sections:[{units}]}};
  const p={corpus:'m',memo:{items:{1:{},4:{}}}};
  assert.equal(ranges(matnTracks(books,[p],assert.fail,false,true)[0].units),'1–4');
  assert.equal(matnTracks(books,[{...p,paused:true}],assert.fail,false,true).length,0);
  assert.equal(ranges(matnTracks(books,[],assert.fail,true)[0].units),'1–8');
});
