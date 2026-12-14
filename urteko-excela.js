/* Egilea: Hezilab · CC BY-NC-SA 4.0. Tokiko XLSX esportazioa. */
(() => {
'use strict';
const enc=new TextEncoder(), mime='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const and=x=>String(x??'').replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\uFFFE\uFFFF]/g,'').slice(0,32000).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const crcTable=Uint32Array.from({length:256},(_,i)=>{for(let k=0;k<8;k++)i=i&1?(i>>>1)^0xedb88320:i>>>1;return i;});
function zip(files) {
 const parts=[],centrals=[];let off=0,cen=0;
 for(const [name,text] of files){
  const n=enc.encode(name),data=enc.encode(text);let crc=0xffffffff;
  for(const b of data)crc=(crc>>>8)^crcTable[(crc^b)&255];crc^=0xffffffff;
  const a=new Uint8Array(30),c=new Uint8Array(46),d=new DataView(a.buffer),e=new DataView(c.buffer);
  d.setUint32(0,0x04034b50,true);d.setUint16(4,20,true);d.setUint16(12,33,true);d.setUint32(14,crc,true);d.setUint32(18,data.length,true);d.setUint32(22,data.length,true);d.setUint16(26,n.length,true);
  e.setUint32(0,0x02014b50,true);e.setUint16(4,20,true);e.setUint16(6,20,true);e.setUint16(14,33,true);e.setUint32(16,crc,true);e.setUint32(20,data.length,true);e.setUint32(24,data.length,true);e.setUint16(28,n.length,true);e.setUint32(42,off,true);
  off+=a.length+n.length+data.length;cen+=c.length+n.length;parts.push(a,n,data);centrals.push(c,n);
 }
 const end=new Uint8Array(22),d=new DataView(end.buffer);d.setUint32(0,0x06054b50,true);d.setUint16(8,files.length,true);d.setUint16(10,files.length,true);d.setUint32(12,cen,true);d.setUint32(16,off,true);
 return new Blob([...parts,...centrals,end],{type:mime});
}
const xml='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main',rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships',pkg='http://schemas.openxmlformats.org/package/2006/relationships';
function column(i){let a='';for(i++;i;i=Math.floor((i-1)/26))a=String.fromCharCode(65+(i-1)%26)+a;return a;}
function sheet(rows,opt={}){
 const w=rows[0].length,cols=rows[0].map((x,i)=>`<col min="${i+1}" max="${i+1}" width="${opt.widths?.[i]??(/Oharra|Ebidentzia|Helburua|Balorazioa|Doikuntza|Jarraibidea|Erabakia|Egiaztapena/.test(x)?42:Math.max(14,Math.min(31,x.length+4)))}" customWidth="1"/>`).join('');
 return xml+`<worksheet xmlns="${ns}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${cols}</cols><sheetData>`+rows.map((r,i)=>{
  const tall=opt.wrap&&i>0&&r.some((v,j)=>typeof v==='string'&&v.length>(opt.widths?.[j]??42));
  return `<row r="${i+1}"${opt.wrap?(i===0?' ht="26" customHeight="1"':tall?' ht="34" customHeight="1"':''):''}>`+r.map((v,j)=>{
   if(v===null||v===undefined||v==='')return '';
   const style=i===0?1:opt.total&&i===rows.length-1?2:opt.wrap?3:0;
   const p=`r="${column(j)}${i+1}" s="${style}"`;
   return typeof v==='number'&&Number.isFinite(v)?`<c ${p}><v>${v}</v></c>`:`<c ${p} t="inlineStr"><is><t xml:space="preserve">${and(v)}</t></is></c>`;
  }).join('')+'</row>';
 }).join('')+`</sheetData>${opt.filter===false?'':`<autoFilter ref="A1:${column(w-1)}${Math.max(1,rows.length-(opt.total?1:0))}"/>`}</worksheet>`;
}
function attendanceSheet(rows,{first,inputs}){
 const last=rows.length,end=column(inputs+3);
 const sheetRows=rows.map((r,i)=>{
  const cells=i<first-1?r.length:Math.max(r.length,4+inputs);
  return `<row r="${i+1}"${i<first-1?' ht="31" customHeight="1"':''}>`+Array.from({length:cells},(_,j)=>{
   const v=r[j],ref=column(j)+(i+1),style=i<first-1?(i===0?1:3):i===first-1?1:j>=4&&v!=='—'?2:0;
   return `<c r="${ref}" s="${style}"`+(v==null||v===''?'/>':typeof v==='number'?`><v>${v}</v></c>`:` t="inlineStr"><is><t xml:space="preserve">${and(v)}</t></is></c>`);
  }).join('')+'</row>';
 }).join('');
 const merges=inputs>0?'<mergeCells count="4">'+[1,2,3,4].map(i=>`<mergeCell ref="B${i}:${end}${i}"/>`).join('')+'</mergeCells>':'';
 // Column A is a stable machine key; the teacher sees dates and pupil codes only.
 const shift=sheetRows.replace(/(<c r=")A([1-4])"/g,'$1B$2"');
 return xml+`<worksheet xmlns="${ns}"><sheetViews><sheetView workbookViewId="0"><pane xSplit="4" ySplit="${first}" topLeftCell="E${first+1}" activePane="bottomRight" state="frozen"/><selection pane="bottomRight" activeCell="E${first+1}" sqref="E${first+1}"/></sheetView></sheetViews><cols><col min="1" max="1" width="12" hidden="1" customWidth="1"/><col min="2" max="2" width="19" customWidth="1"/><col min="3" max="4" width="15" customWidth="1"/><col min="5" max="${inputs+4}" width="13" customWidth="1"/></cols><sheetData>${shift}</sheetData>${merges}<dataValidations count="1"><dataValidation type="list" allowBlank="1" showErrorMessage="1" errorTitle="Marka okerra" error="Aukeratu P, A, L edo J." sqref="E${first+1}:${end}${last}"><formula1>"P,A,L,J"</formula1></dataValidation></dataValidations></worksheet>`;
}
function workbook(data,options={}){
 const sheets=Object.entries(data),rels=(a)=>xml+`<Relationships xmlns="${pkg}">${a.map(([id,type,target])=>`<Relationship Id="${id}" Type="${rel}/${type}" Target="${target}"/>`).join('')}</Relationships>`;
 const files=[
  ['[Content_Types].xml',xml+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'+sheets.map((_,i)=>`<Override PartName="/xl/worksheets/sheet${i+1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')+'</Types>'],
  ['_rels/.rels',rels([['rId1','officeDocument','xl/workbook.xml']])],
  ['xl/workbook.xml',xml+`<workbook xmlns="${ns}" xmlns:r="${rel}"><bookViews><workbookView/></bookViews><sheets>`+sheets.map(([name],i)=>`<sheet name="${and(name)}" sheetId="${i+1}" r:id="rId${i+1}"${options.attendance&&i===1?' state="hidden"':''}/>`).join('')+'</sheets></workbook>'],
  ['xl/_rels/workbook.xml.rels',rels([...sheets.map((_,i)=>[`rId${i+1}`,'worksheet',`worksheets/sheet${i+1}.xml`]),['style','styles','styles.xml']])],
  ['xl/styles.xml',xml+`<styleSheet xmlns="${ns}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF235B66"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE3F1E9"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="0" fontId="0" fillId="3" borderId="0" xfId="0" applyFill="1"/><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment wrapText="1" vertical="center"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`]
 ];
 sheets.forEach(([name,r],i)=>files.push([`xl/worksheets/sheet${i+1}.xml`,options.attendance&&i===0?attendanceSheet(r,options):sheet(r,options.report?.[name]||{})]));
 return zip(files);
}
const yrs=['1','2','3'],marks={P:'Bertaratua',L:'Berandu bertaratua',A:'Hutsegitea',J:'Hutsegite justifikatua'};
const events=[['1','Irailak 15 – urriak 30','Azaroak 16 – abenduak 18'],['2','Urtarrilak 7 – otsailak 5','Otsailak 22 – martxoak 19'],['3','Apirilak 12 – maiatzak 7','Maiatzak 17 – ekainak 18'],['Azken memoria','','Ekainak 22–25 · Hezigunea']];
const targets=['Emaitza akademikoak','Bizikidetza','Euskararen erabilera','Ikasleen autonomia','Ongizate emozionala','Matematikarako konpetentzia','Irakurmena','Bestelakoak'];
const numeric=v=>v===''||v==null||!Number.isFinite(Number(v))?null:Number(v);
const teacher=(a,t)=> (a?.termTeacherLists?.[t]||[]).filter(Boolean).join(', ') || a?.termTeachers?.[t] || (a?.teachers||[]).filter(Boolean).join(', ') || a?.teacher || '';
const level=i=>i===5?'Gela egonkorra':`DBH ${i}`;
function tables(S,E,summarize){
 const st=E.state(S), people=new Map(st.students.map(x=>[x.id,x]));
 const meta=new Map((S.activities||[]).map(x=>[String(x.id),x]));
 const t={
  Laburpena:[['Ikastetxea','Kodea','Ikasturtea','Aldia','DBHko matrikula','Behin gutxienez (DBH)','Saio erregistratu eginak','Egindako orduak','Marka hutsak','Egiaztapena']],
  HIKU:[['Hiruhilekoa','Maila','Matrikula','Behin gutxienez','Zero jarduera (egiaztatuta)','Egoera']],
  Jarduerak:[['Hiruhilekoa','Kodea','Jarduera','Neurria','Arduradun esleitua','Planifikatuta','Plangintzako orduak','Egindako saioak','Egindako orduak','Bertaratutako ikasle bakarrak','Marka hutsak']],
  Ebaluazioa:[['Hiruhilekoa','Jarduera','Balorazioa eta ebidentzia','Eragina','Jarraituko du?','Doikuntza']],
  Irakasleak:[['Hiruhilekoa','Jardueraren kodea','Arduradun esleitua','Egindako saioak','Irakaslearen bertaratze erreala','Ordezkapena','Oharra']],
  Egutegia:[['Aldia','Plangintza','Ebaluazioa edo itxiera']],
  Saioak:[['Hiruhilekoa','Jardueraren kodea','Saioaren kodea','Data','Saioaren egoera','Minutu erregistratuak','Arduradun esleitua','Irakaslearen marka','Ordezkoa']],
  Ikasle_markak:[['Hiruhilekoa','Jardueraren kodea','Saioaren kodea','Data','Ikasle kodea','Maila','Bertaratze marka']],
  Ikasleak:[['Ikasle kodea','Maila']],
  Erabakiak:[['Hiruhilekoa','Jarduera','Erabakia','Doikuntza','Arduradun esleitua']],
  Egiaztapenak:[['Hiruhilekoa','Egiaztapena']],
  Jarraibideak:[['Atala','Jarraibidea'],['Egilea','Hezilab · CC BY-NC-SA 4.0 · https://creativecommons.org/licenses/by-nc-sa/4.0/'],['Erabilera','Tokiko esportazioa, unean gordetako datuen argazkia. Ez da babeskopia, ezta HIKUra igotzeko fitxategia ere.'],['Datuen babesa','Barne-erabilerarako bakarrik. Ikasleen izenik ez; kodeak eta testu libreko balizko datuak ez partekatu. Kanporako, erabili egiaztatutako CSV agregatua.'],['Irakasleak','Arduradunak esleipenetik datoz. Uneko tresnak ez ditu irakasleen benetako markak eta ordezkapenak modu bereizian gordetzen: esportazioak hutsik uzten ditu, ez ditu zenbatesten.'],['HIKU','0 jarduera zutabea hutsik dago tresnaren egiaztapena egin edo berritu behar denean. Gutxienez behin eta parte-hartze erregularra adierazle desberdinak dira.'],['Absentzia','Marka hutsak egiaztatzeke daude. Saio ezeztatuek ez dute ikasleen markarik sortzen.'],['Edizioa','Itsasargi ereduaren atalak gehi ebazpeneko minimoak. Txosten honek uneko balioak deskargatzen ditu; Excelen egindako aldaketak ez dira tresnara itzultzen.'],['AA','AAk lagunduta · https://openai.com/']],
 };
 for(const x of st.students)t.Ikasleak.push([x.id,level(x.level)]);
 if(String(S.center.year).replace('–','-')==='2026-2027')t.Egutegia.push(...events);
 else t.Egutegia.push([S.center.year,'Egiaztatu ikasturteko gida ofiziala','']);
 let totalSessions=0,totalHours=0,totalMissing=0;
 for(const k of yrs){
  const term=+k,b=S.heziCycleV2?.periods?.[JSON.stringify([String(S.center.code),String(S.center.year),term])]||{},v=summarize(S,term),
  checked=!v.issues.length&&b.review?.fp===v.fp,
  levels=v.totals.levels.slice(0,4),status=checked?'Barnean egiaztatuta':'Berrikusteko';
  let sessions=0;
  for(const q of v.rows){
   const a=meta.get(q.id),who=teacher(a,k);
   const hours=numeric(q.plannedHours);
   t.Jarduerak.push([term,q.id,q.name,q.measure,who,q.planned?'Bai':'Ez',hours,q.ss.length?q.sessions:null,q.ss.length?q.hours:null,q.ss.length?q.participants:null,q.ss.length?q.missing:null]);
   t.Irakasleak.push([term,q.id,who,q.ss.length?q.sessions:null,null,null,'Esleituta; ez da bertaratze-erregistroa']);
   const d=q.current?.decision==='yes'?'Bai':q.current?.decision==='no'?'Ez':'';
   const impact=(q.current?.impacts||[]).map(x=>targets[x]).filter(Boolean).join(', ');
   const adjust=q.current?.adjustment??q.follow.adjustment??q.fallback.improvement??'';
   t.Ebaluazioa.push([term,q.name,q.current?.statement||q.follow.evidence||q.fallback.evidence||'',impact,d,adjust]);
   if(d||adjust||q.follow.valuation)t.Erabakiak.push([term,q.name,d||q.follow.valuation||'',adjust,who]);
   for(const z of q.ss){
    if(!z.cancelled)sessions++;
    t.Saioak.push([term,q.id,z.id,z.date,z.cancelled?'Ezeztatua':'Gauzatuta erregistratua',z.minutes,who,null,null]);
    if(!z.cancelled)for(const sid of z.studentIds){
     const m=z.marks[sid];t.Ikasle_markak.push([term,q.id,z.id,z.date,sid,people.has(sid)?level(people.get(sid).level):'',marks[m]||'Egiaztatzeke']);
    }
   }
  }
  totalSessions+=sessions;totalHours+=v.doneHours;totalMissing+=v.totals.missing;
  t.Laburpena.push([S.center.name,S.center.code,S.center.year,term,levels.reduce((n,x)=>n+x.total,0),levels.reduce((n,x)=>n+x.participants,0),sessions,v.doneHours,v.totals.missing,status]);
  for(const l of levels)t.HIKU.push([term,level(l.level),l.total,l.participants,checked?l.nonparticipants:null,status]);
  if(!v.issues.length)t.Egiaztapenak.push([term,checked?'Barnean egiaztatuta':'Egiaztapenaren berrespena falta da']);
  else for(const i of v.issues)t.Egiaztapenak.push([term,i]);
 }
 const all=E.stats(S,'all').levels.slice(0,4);
 t.Laburpena.push([S.center.name,S.center.code,S.center.year,'Ikasturte osoa',all.reduce((n,l)=>n+l.total,0),all.reduce((n,l)=>n+l.participants,0),totalSessions,totalHours,totalMissing,'Ez da HIKUren memoria ofiziala']);
 if(window.HeziMinimoak)t.Minimoak=window.HeziMinimoak.xlsx(S,E,summarize);
 return t;
}
// Konputoa: aggregated local figures, not the official HIKU submission.
function hikuWorkbook(S,E,term){
 const d=E.stats(S,term), totals=d.levels.reduce((sum,r)=>sum+r.total,0);
 const period=String(term)==='all'?'Ikasturte osoa':term+'. hiruhilekoa';
 const data={
  Laburpena:[['HIKUrako barne-laburpena','Balioa'],['Ikastetxea',S.center.name],['Ikastetxearen kodea',S.center.code],
   ['Ikasturtea',S.center.year],['Aldia',period],['Ikasleak guztira',totals],['Parte hartu duten ikasle bakarrak',d.participants],
   ['Parte-hartzerik erregistratu gabe',d.nonparticipants],['Bete gabeko bertaratze-markak',d.missing],
   ['Egoera','Behin-behinekoa. Egiaztatu saioak eta markak HIKUn eskuz sartu aurretik.'],
   ['Nola zenbatu da?','Ikasle bakoitza behin zenbatzen da hautatutako aldian, gutxienez P edo L marka bat badu.'],
   ['Kontuan hartu','Marka hutsak ez dira hutsegiteak. Ez da %70eko bertaratze erregularraren kalkulua.'],
   ['Egilea','Hezilab · AAk lagunduta · CC BY-NC-SA 4.0'],['Lizentzia','https://creativecommons.org/licenses/by-nc-sa/4.0/']],
  Mailaka:[['Maila','Ikasleak guztira','Parte hartu dute','Parte-hartzerik erregistratu gabe'],...d.levels.map(x=>[level(x.level),x.total,x.participants,x.nonparticipants]),['GUZTIRA',totals,d.participants,d.nonparticipants]],
  Jardueraka:[['Jarduera','Kodea','Ikasle bakarrak','Egindako saioak','Egindako orduak','Marka hutsak'],...d.activities.map(x=>[x.name,x.id,x.participants,x.sessions,Math.round(x.hours*100)/100,x.missing])]
 };
 return workbook(data,{report:{
  Laburpena:{widths:[39,86],wrap:true,filter:false},
  Mailaka:{widths:[21,21,21,39],wrap:true,total:true},
  Jardueraka:{widths:[54,18,19,19,19,16],wrap:true}
 }});
}
function hikuDownload(S,E,term){
 const blob=hikuWorkbook(S,E,term),url=URL.createObjectURL(blob),a=document.createElement('a');
 const code=String(S.center.code||'ikastetxea').replace(/[^\w-]/g,'');
 a.href=url;a.download='HeziPlus-'+code+'-HIKU-'+(String(term)==='all'?'ikasturtea':term+'H')+'.xlsx';
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),120000);
}
function download(S,E,summarize){
 const blob=workbook(tables(S,E,summarize)), url=URL.createObjectURL(blob), a=document.createElement('a');
 a.href=url;a.download='HeziPlus-'+String(S.center.code||'ikastetxea').replace(/[^\w-]/g,'')+'-urteko-jarraipena.xlsx';
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),120000);
}
Object.defineProperty(window,'HeziUrtekoExcel',{value:Object.freeze({tables,workbook,download,hikuWorkbook,hikuDownload}),configurable:false});
})();
