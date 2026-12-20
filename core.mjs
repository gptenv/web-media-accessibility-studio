import {parse} from 'parse5';
import {zipSync,strToU8} from 'fflate';
export function to64(bytes){let s='';for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(s)}
function stamp(s){const m=/^(?:(\d{2,}):)?(\d{2}):(\d{2})\.(\d{3})$/.exec(s);if(!m||+m[2]>59||+m[3]>59)return null;return ((+(m[1]??0)*60 + +m[2])*60 + +m[3])*1000 + +m[4]}
export function captions(text){
 if(typeof text!=='string'||text.length>1048576)throw Error('Caption track too large');
 const blocks=text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').split(/\n[ \t]*\n/);
 const issues=[];let cues=0,lastEnd=0;
 const add=(code,detail)=>issues.push({code,detail});
 if(!/^WEBVTT(?:[ \t\n]|$)/.test(blocks.shift()??''))add('vtt-header','Missing WEBVTT header');
 for(const block of blocks){const lines=block.trim().split('\n');if(!block.trim()||/^(NOTE|STYLE|REGION)(?:\s|$)/.test(lines[0]))continue;
  const i=lines.findIndex(l=>l.includes('-->')),m=i>=0&&/^(\S+)\s+-->\s+(\S+)/.exec(lines[i]);
  const a=m?stamp(m[1]):null,b=m?stamp(m[2]):null;
  if(i>1||a===null||b===null||b<=a){add('cue-timing','Invalid cue timing');continue}
  cues++;if(a<lastEnd)add('cue-overlap','Cue '+cues+' overlaps previous cue');lastEnd=b;
  const body=lines.slice(i+1).join('\n').replace(/<[^>]*>/g,'');
  if(!body.trim())add('empty-cue','Cue '+cues+' has no text');
  if(Array.from(body.replace(/\s/g,'')).length/((b-a)/1000)>20)add('reading-speed','Cue '+cues+' exceeds 20 characters per second');
 }
 return {cues,issues};
}
function resolve(s,base){try{const u=new URL(s,base);return ['https:','http:'].includes(u.protocol)?u.href:null}catch{return null}}
export function auditPage(page){
 if(!page||typeof page.html!=='string'||page.html.length>524288)throw Error('Provide HTML under 512 KiB');
 let base;try{base=new URL(page.url).href}catch{throw Error('Provide an absolute page URL')};
 const tracks=page.tracks??{};if(!tracks||typeof tracks!=='object'||Array.isArray(tracks))throw Error('Invalid track map');
 const keys=Object.keys(tracks);if(keys.length>50||JSON.stringify(tracks).length>1048576)throw Error('Track data exceeds limits');
 const supplied=new Map(keys.map(k=>[resolve(k,base),tracks[k]]));
 const doc=parse(page.html),media=[],issues=[],links=[];
 const walk=(n,fn)=>{fn(n);for(const c of n.childNodes??[])walk(c,fn)};
 walk(doc,n=>{if(n.tagName==='a'){const a=Object.fromEntries(n.attrs.map(x=>[x.name,x.value]));if(/transcript/i.test((a.href??'')+' '+(a['aria-label']??'')))links.push(a.href??'')}});
 walk(doc,n=>{
  if(!['video','audio'].includes(n.tagName))return;
  const a=Object.fromEntries(n.attrs.map(x=>[x.name,x.value])),index=media.length+1,entry={index,kind:n.tagName,src:a.src??null,tracks:[]};
  const flag=(code,detail)=>issues.push({media:index,code,detail});
  if(!Object.hasOwn(a,'controls'))flag('controls','No native controls attribute. Check custom player controls manually.');
  let captionsCount=0,defaults=0;
  for(const child of n.childNodes??[]){if(child.tagName!=='track')continue;
   const t=Object.fromEntries(child.attrs.map(x=>[x.name,x.value])),kind=t.kind??'subtitles',url=t.src?resolve(t.src,base):null;
   if(kind==='captions')captionsCount++;
   if(Object.hasOwn(t,'default'))defaults++;
   if(!t.srclang&&['captions','subtitles'].includes(kind))flag('track-language','Track lacks srclang.');
   if(!t.label)flag('track-label','Track lacks a user-facing label.');
   const item={kind,src:url,language:t.srclang??null};
   if(url&&supplied.has(url)){item.audit=captions(supplied.get(url));for(const issue of item.audit.issues)flag(issue.code,issue.detail)}
   else item.audit=null;
   entry.tracks.push(item);
  }
  if(n.tagName==='video'&&!captionsCount)flag('captions-track','No captions track found in static HTML. Verify player behavior and audio content.');
  if(defaults>1)flag('multiple-defaults','Multiple default tracks found.');
  media.push(entry);
 });
 return {url:base,media,transcriptLinkCandidates:links,issues,limitations:['Static HTML only. Scripts, playback, custom controls, caption accuracy and audio descriptions require manual review.','No conformance certification is provided.']};
}
export function audit(input,limit=5){
 if(!Array.isArray(input?.pages)||!input.pages.length||input.pages.length>limit)throw Error('Invalid page count');
 if(JSON.stringify(input).length>2097152)throw Error('Batch exceeds 2 MiB');
 return {pages:input.pages.map(auditPage)};
}
export function pack(input,limit=5){const report=audit(input,limit),files={'report.json':strToU8(JSON.stringify(report,null,2))};
 const cell=v=>{let s=String(v??'');if(/^\s*[=+@-]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'};
 const rows=[['page','media','code','detail'],...report.pages.flatMap(p=>p.issues.map(i=>[p.url,i.media,i.code,i.detail]))];
 files['findings.csv']=strToU8(rows.map(r=>r.map(cell).join(',')).join('\r\n'));
 return {report,zipBase64:to64(zipSync(files))};
}
export function comparePages(before,after){
 const a=auditPage(before),b=auditPage(after);
 const key=i=>JSON.stringify([i.media,i.code,i.detail]);
 const old=new Map(a.issues.map(i=>[key(i),i])),current=new Map(b.issues.map(i=>[key(i),i]));
 return {method:'media position and finding detail',added:[...current].filter(([k])=>!old.has(k)).map(([,v])=>v),resolved:[...old].filter(([k])=>!current.has(k)).map(([,v])=>v),retained:[...current].filter(([k])=>old.has(k)).map(([,v])=>v),limitations:['Media order changes can affect matching.']};
}
