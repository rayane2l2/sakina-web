// Conservative phoneme comparison. No religious verdict is derived from it.
export const phones=text=>Array.from(String(text).replace(/[\s\u200b-\u200f\ufeff▁]/g,'').replace(/<[^>]*>/g,''));
// Retain DP columns while streaming; recompute only new/revised acoustic suffixes.
export class StreamingAlignment {
 constructor(reference,band=null){
  this.a=phones(reference);this.b=[];this.band=band;
  this.columns=[{from:0,values:Uint16Array.from({length:Math.min(this.a.length,band??Infinity)+1},(_,i)=>i)}];this.cells=0;
 }
 compare(heard,final=false){
  const a=this.a,b=phones(heard);this.cells=0;
  if(!this.band&&(a.length>2500||b.length>5000))return {covered:0,ratio:0,edits:[],limited:true};
  const cost=(column,i)=>column.values[i-column.from]??Infinity;
  let shared=0;while(shared<Math.min(b.length,this.b.length)&&b[shared]===this.b[shared])shared++;
  this.columns.length=shared+1;
  for(let j=shared+1;j<=b.length;j++){
   const radius=this.band===null?Infinity:Math.min(400,this.band+Math.floor(j*.16));
   const from=Math.max(0,Math.min(j,a.length)-radius),to=Math.min(a.length,j+radius);
   const previous=this.columns[j-1],values=new Uint16Array(to-from+1);
   if(from===0)values[0]=j;
   for(let i=Math.max(1,from);i<=to;i++)
    values[i-from]=Math.min((values[i-from-1]??Infinity)+1,cost(previous,i)+1,cost(previous,i-1)+(a[i-1]===b[j-1]?0:1));
   this.columns.push({from,values});this.cells+=to-Math.max(0,from-1);
  }
  this.b=b;const last=this.columns[b.length];let end=a.length;
  if(!final||cost(last,end)===Infinity){end=last.from;for(let i=end+1;i<last.from+last.values.length;i++)if(cost(last,i)<cost(last,end)||(cost(last,i)===cost(last,end)&&i<=b.length))end=i;}
  let i=end,j=b.length;const edits=[];
  while(i||j){
   if(i&&j&&cost(this.columns[j],i)===cost(this.columns[j-1],i-1)+(a[i-1]===b[j-1]?0:1)){edits.push({at:i-1,kind:a[i-1]===b[j-1]?'same':'different',expected:a[i-1],heard:b[j-1]});i--;j--;}
   else if(i&&cost(this.columns[j],i)===cost(this.columns[j],i-1)+1){edits.push({at:i-1,kind:'missing',expected:a[--i],heard:''});}
   else{edits.push({at:i,kind:'extra',expected:'',heard:b[--j]});}
  }
  edits.reverse();const matched=edits.reduce((n,e)=>n+(e.kind==='same'),0);
  return {edits,covered:b.length?end:0,ratio:end?matched/Math.max(end,b.length):0,empty:!b.length};
 }
}
export function align(reference,heard,final=false){return new StreamingAlignment(reference).compare(heard,final);}
export function wordsStatus(words,referenceWords,heard,final=false,settled=final,matcher){
 const result=matcher?matcher.compare(heard,final):align(referenceWords.join(''),heard,final);
 let cursor=0,index=0;const edits=result.edits;
 return {...result,words:words.map((word,n)=>{
  const length=phones(referenceWords[n]||'').length,from=cursor;cursor+=length;
  while(index<edits.length&&edits[index].at<from)index++;
  let same=false,different=false;
  for(;index<edits.length&&edits[index].at<cursor;index++){same||=edits[index].kind==='same';different||=edits[index].kind!=='same';}
  const seen=cursor<=result.covered&&length>0,partlyHeard=settled&&from<result.covered&&same;
  return {word,status:!seen?(partlyHeard?'check':'waiting'):different?'check':'heard'};
 })};
}
