import {getPage} from '../mushaf-view.js';
import {pageIndex} from '../../adapters/data.js';

// Reuse the printed outlines, including diacritics and the verse medallion.
// Crop each original line separately so neighbouring verses leave no blank space.
export async function renderVerses(lines,units,center){
  const rows=new Map(units.map((u,i)=>[u.id,lines.children[i]]));
  const pages=pageIndex.filter(p=>p.lines.some(l=>l.words.some(w=>rows.has(w.s+':'+w.a))));
  const parts=new Map();
  for(const {n} of pages){
    if(!lines.isConnected)return;
    try{
      const page=await getPage(n);
      if(!lines.isConnected)return;
      const groups=new Map();
      for(const w of page.words){
        const id=w.surah+':'+w.ayah;
        if(!rows.has(id))continue;
        const key=id+'/'+w.line;
        if(!groups.has(key))groups.set(key,{id,words:[]});
        groups.get(key).words.push(w.index);
      }
      for(const {id,words} of groups.values()){
        const svg=page.cropSvg(words,{pad:1.5});
        if(!svg)throw Error('Tracé manquant');
        const block=document.createElement('span');
        block.innerHTML=svg;
        const drawing=block.firstElementChild;
        const width=drawing.viewBox.baseVal.width;
        drawing.style.width='min(100%, '+(132*width/page.width)+'cqw, '+width*1.5+'px)';
        drawing.setAttribute('aria-hidden','true');
        // The crop retains page coordinates. Each target ends at the midpoint
        // of the gap to its neighbour. Medallions still jump to the verse.
        const boxes=words.map(index=>page.words[index]).sort((a,b)=>a.x0-b.x0);
        const bounds=drawing.viewBox.baseVal;
        boxes.forEach((word,i)=>{
          const left=i ? (boxes[i-1].x1+word.x0)/2 : word.x0;
          const right=i+1<boxes.length ? (word.x1+boxes[i+1].x0)/2 : word.x1;
          const hit=document.createElementNS(drawing.namespaceURI,'rect');
          for(const [name,value] of Object.entries({x:left,y:bounds.y,width:right-left,height:bounds.height,fill:'transparent','data-position':word.word,'pointer-events':'all'}))
            hit.setAttribute(name,value);
          drawing.append(hit);
        });
        if(!parts.has(id))parts.set(id,[]);
        parts.get(id).push(drawing);
      }
    }catch{
      // Keep the complete accessible Arabic text if a printed page is unavailable.
      return;
    }
  }
  for(const [id,drawings] of parts){
    const row=rows.get(id);
    row.setAttribute('aria-label',row.textContent);
    row.replaceChildren(...drawings);
  }
  center();
}
