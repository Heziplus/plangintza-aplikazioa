/* Egilea: Hezilab · CC BY-NC-SA 4.0 · Jarduerako XLSX trukea, nabigatzailetik irten gabe. */
(() => {
'use strict';
const tag='HeziPlus-Bertaratzea-v1', sheet='Bertaratzea', meta='Fitxaren IDa', first=5, spare=40;
const cols=['Saio-ID','Data','Hiruhilekoa','Minutuak'], codes=new Set(['P','A','L','J']);
const ensure=(v,m)=>{if(!v)throw Error(m)};
const text=v=>String(v??'').trim();
const encode=new TextEncoder(), decoder=new TextDecoder('utf-8',{fatal:true});
const xcol=i=>{let s='';for(i++;i;i=Math.floor((i-1)/26))s=String.fromCharCode(65+(i-1)%26)+s;return s;};
function layout(p){
 const seen=new Set(), labels=p.students.map((s,i)=>{
  let v=/^IK[0-9-]{2,18}$/i.test(s.id)?s.id.toUpperCase():('IK-'+String(i+1).padStart(3,'0'));
  while(seen.has(v))v+='X';seen.add(v);return v;
 });
 return {labels,byId:new Map(p.students.map((s,i)=>[s.id,i+4])),sessions:p.base.sessions.filter(s=>!s.cancelled)};
}
async function key(E,p){
 const {base,students,center,year,activityId}=p;
 const sha=await crypto.subtle.digest('SHA-256',encode.encode(E.canonical({base,students,center,year,activityId})));
 return Array.from(new Uint8Array(sha),x=>x.toString(16).padStart(2,'0')).join('');
}
async function make(S,E,id){
 const p=E.handoff(S,id), l=layout(p);
 ensure(p.base.members.length,'Aukeratu jarduerako ikasleak Excela deskargatu aurretik.');
 ensure(l.sessions.length+spare<1000&&l.labels.length<=600,'Jarduera handiegia da fitxa honetan trukatzeko.');
 const rows=[
  ['Hezi+ · '+p.name],
  ['Bete markak: P = etorri da · A = ez da etorri · L = berandu · J = falta justifikatua.'],
  ['Saio berria? Gehitu data, hiruhilekoa (1–3) eta minutuak beheko lerro huts batean. Gorde .xlsx gisa.'],
  ['Ez aldatu goiburuak edo aurreko saioen datak. Hutsik uzteak ez du lehendik zegoen marka ezabatzen.'],
  [...cols,...l.labels],
  ...l.sessions.map(s=>[s.id,s.date,s.term,s.minutes,...p.students.map(x=>s.studentIds.includes(x.id)?(s.marks[x.id]||''):'—')]),
  ...Array.from({length:spare},()=>[])
 ];
 ensure(window.HeziUrtekoExcel,'Excelaren baliabidea ez da kargatu. Ireki aplikazioa berriro.');
 return window.HeziUrtekoExcel.workbook({[sheet]:rows,[meta]:[[tag,p.center,p.year,p.activityId,await key(E,p)]]},{attendance:true,first,inputs:l.labels.length});
}
function xml(bytes){
 const t=decoder.decode(bytes);
 ensure(!/<!DOCTYPE|<!ENTITY/i.test(t),'Ez da onartzen halako Excel fitxategirik.');
 const d=new DOMParser().parseFromString(t,'application/xml');
 ensure(!d.getElementsByTagNameNS('*','parsererror').length,'Excelaren barruko formatua ez da zuzena.');
 return d;
}
const all=(x,n)=>[...x.getElementsByTagNameNS('*',n)];
const one=(x,n)=>all(x,n)[0];
function zip(buffer){
 const a=new Uint8Array(buffer),d=new DataView(buffer);
 const u16=i=>d.getUint16(i,true),u32=i=>d.getUint32(i,true);
 let end=a.length-22;
 while(end>=Math.max(0,a.length-65557)&&(u32(end)!==0x06054b50||end+22+u16(end+20)!==a.length))end--;
 ensure(end>=Math.max(0,a.length-65557),'Erabili BeAk emandako .xlsx fitxa.');
 const count=u16(end+10), map=new Map();
 ensure(!u16(end+4)&&!u16(end+6)&&count<=256,'Fitxategiaren formatua ez da onartzen.');
 for(let i=0,at=u32(end+16);i<count;i++){
  ensure(at+46<=end&&u32(at)===0x02014b50,'Excel fitxategia hondatuta dago.');
  const n=u16(at+28),x=u16(at+30),c=u16(at+32);
  ensure(at+46+n+x+c<=end,'Excel fitxategia hondatuta dago.');
  const name=decoder.decode(a.subarray(at+46,at+46+n));
  ensure(!map.has(name),'Excel fitxategiak erregistro bikoiztua du.');
  map.set(name,{flag:u16(at+8),method:u16(at+10),size:u32(at+20),raw:u32(at+24),start:u32(at+42)});
  at+=46+n+x+c;
 }
 return async(name,optional=false)=>{
  const e=map.get(name);if(!e&&optional)return null;
  ensure(e&&!(e.flag&1)&&e.raw<=12_000_000&&e.start+30<=end&&u32(e.start)===0x04034b50,'Ezin da Excel fitxa irakurri.');
  const from=e.start+30+u16(e.start+26)+u16(e.start+28);
  ensure(from+e.size<=end,'Excel fitxategia hondatuta dago.');
  const data=a.subarray(from,from+e.size);
  if(e.method===0){ensure(e.size===e.raw,'Excel fitxategia hondatuta dago.');return xml(data);}
  ensure(e.method===8&&typeof DecompressionStream!=='undefined','Ireki tresna eguneratutako Edge, Chrome edo Safari batean.');
  let stream;try{stream=new DecompressionStream('deflate-raw')}catch{throw Error('Ireki tresna eguneratutako Edge, Chrome edo Safari batean.')}
  const reader=new Blob([data]).stream().pipeThrough(stream).getReader(), parts=[];let total=0;
  try{while(true){const {done,value}=await reader.read();if(done)break;total+=value.length;ensure(total<=e.raw,'Excel fitxategia hondatuta dago.');parts.push(value);}}
  finally{await reader.cancel().catch(()=>{});}
  ensure(total===e.raw,'Excel fitxategia hondatuta dago.');
  return xml(new Uint8Array(await new Blob(parts).arrayBuffer()));
 };
}
function grid(doc,strings){
 const cells=new Map();
 for(const c of all(doc,'c')){
  const ref=c.getAttribute('r')??'';
  if(!/^[A-Z]{1,3}[1-9]\d{0,6}$/.test(ref))continue;
  const formula=one(c,'f'),type=c.getAttribute('t'),v=one(c,'v')?.textContent??'';
  const val=type==='inlineStr'?all(c,'t').map(t=>t.textContent).join(''):type==='s'?strings[Number(v)]:v;
  if(formula||text(val)){ensure(!cells.has(ref),'Gelaxka bikoiztua: '+ref);cells.set(ref,{val:text(val),type,formula:!!formula});}
 }
 return cells;
}
function date(val,use1904){
 let d=val?.val??'', m;
 if(/^\d{4}-\d{2}-\d{2}(?:T00:00:00(?:\.000)?Z?)?$/.test(d))d=d.slice(0,10);
 else if((m=/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/.exec(d)))d=m[3]+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0');
 else if(/^\d{1,6}(?:\.0+)?$/.test(d))d=new Date(Date.UTC(use1904?1904:1899,use1904?0:11,use1904?1:30)+Number(d)*86400000).toISOString().slice(0,10);
 ensure(/^\d{4}-\d{2}-\d{2}$/.test(d)&&!isNaN(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d,'Data okerra: erabili eguna/hilabetea/urtea.');
 return d;
}
async function read(file,S,E,id){
 ensure(/\.xlsx$/i.test(file.name)&&file.size>=22&&file.size<=5_000_000,'Aukeratu .xlsx fitxa (gehienez 5 MB).');
 const get=zip(await file.arrayBuffer());
 const [wb,rel,ss]=await Promise.all([get('xl/workbook.xml'),get('xl/_rels/workbook.xml.rels'),get('xl/sharedStrings.xml',true)]);
 const links=new Map(all(rel,'Relationship').filter(x=>x.getAttribute('TargetMode')!=='External').map(x=>[x.getAttribute('Id'),x.getAttribute('Target')]));
 const strings=ss?all(ss,'si').map(x=>all(x,'t').map(t=>t.textContent).join('')):[];
 const tab=async name=>{
  const w=all(wb,'sheet').find(x=>x.getAttribute('name')===name);
  const target=links.get(w?.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id')??w?.getAttribute('r:id'));
  ensure(target&&/^(?:\/xl\/|xl\/)?worksheets\/[\w.-]+\.xml$/.test(target),'Ez da «'+name+'» orria aurkitu.');
  return grid(await get(target.startsWith('/')?target.slice(1):target.startsWith('xl/')?target:'xl/'+target),strings);
 };
 const info=await tab(meta), p=E.handoff(S,id), l=layout(p);
 const val=(cells,col,row)=>{
  const v=cells.get(xcol(col)+row);
  ensure(!v?.formula,'Ez erabili formularik: '+xcol(col)+row+'.');
  return v?.val||'';
 };
 ensure(val(info,0,1)===tag,'Erabili BeAk jarduera honetarako deskargatutako fitxa.');
 ensure(val(info,1,1)===p.center&&val(info,2,1)===p.year&&val(info,3,1)===id,'Fitxa beste jarduera, ikastetxe edo ikasturte batekoa da.');
 ensure(val(info,4,1)===await key(E,p),'Fitxa zaharkituta dago. Deskargatu fitxa berria eta kopiatu aldaketak.');
 const cells=await tab(sheet), use1904=/^(?:true|1)$/.test(one(wb,'workbookPr')?.getAttribute('date1904')||'');
 const headers=[...cols,...l.labels];
 ensure(headers.every((v,i)=>val(cells,i,first)===v),'Goiburuak edo ikasleen zutabeak aldatu dira.');
 const last=first+l.sessions.length+spare, count=cols.length+l.labels.length;
 for(const [ref] of cells){
  const [,cs,num]=/^([A-Z]+)(\d+)$/.exec(ref);const c=[...cs].reduce((s,x)=>s*26+x.charCodeAt(0)-64,0);
  ensure(Number(num)<first||(c<=count&&Number(num)<=last),'Fitxatik kanpoko datua: '+ref+'.');
 }
 const expected=new Map(l.sessions.map(x=>[x.id,x])), seen=new Set(), data=E.copy(p.base);let marks=0, added=0;
 const next=new Map(data.sessions.map(s=>[s.id,s]));
 for(let r=first+1;r<=last;r++){
  const sid=val(cells,0,r),rawDate=cells.get('B'+r), trimester=val(cells,2,r),mins=val(cells,3,r);
  const vals=l.labels.map((_,i)=>val(cells,i+4,r));
  if(!sid&&!rawDate&&!trimester&&!mins&&!vals.some(Boolean))continue;
  try{
   ensure(!rawDate?.formula,'Ez erabili formularik datan.');
   const dt=date(rawDate,use1904), t=Number(trimester), duration=Number(mins.replace(',','.'));
   ensure([1,2,3].includes(t)&&Number.isFinite(duration)&&duration>0,'Hiruhilekoa (1–3) eta minutuak bete.');
   let s;
   if(sid){
    const old=expected.get(sid);ensure(old&&!seen.has(sid),'Saioaren identifikatzailea aldatu edo bikoiztu da.');seen.add(sid);
    ensure(old.date===dt&&old.term===t&&old.minutes===duration,'Lehendik zegoen saioaren data, hiruhilekoa edo minutuak aldatu dira.');
    s=next.get(sid);
   }else{
    ensure(data.members.length,'Jarduerak ez du ikaslerik.');
    s={id:'s-xlsx-'+crypto.randomUUID(),date:dt,term:t,minutes:duration,cancelled:false,studentIds:[...data.members],marks:{}};
    data.sessions.push(s);added++;
   }
   for(const [i,raw] of vals.entries()){
    if(!raw)continue;
    const student=p.students[i].id, allowed=s.studentIds.includes(student);
    if(raw==='—'&&!allowed)continue;
    const mark=raw.toUpperCase();
    ensure(allowed&&codes.has(mark),l.labels[i]+': erabili soilik P, A, L edo J dagokion ikaslearentzat.');
    if(s.marks[student]!==mark){s.marks[student]=mark;marks++;}
   }
  }catch(e){throw Error(r+'. lerroa: '+e.message)}
 }
 ensure(seen.size===expected.size,'Lehendik zegoen saioren bat falta da. Ez ezabatu lerroak.');
 const packet={...p,data}; const preview=E.previewImport(S,packet);
 return {packet,marks,added,preview};
}
window.HeziBertaratzeExcel=Object.freeze({make,read,layout});
})();
