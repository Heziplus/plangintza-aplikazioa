/* Egilea: Hezilab · CC BY-NC-SA 4.0 · Barne-kontrola, ez Ikuskaritzaren egiaztapena. */
(() => {
'use strict';
const terms=[1,2,3], official='https://www.euskadi.eus/contenidos/informacion/hezi_proiektuak/eu_def/adjuntos/HEZI-%2B_behin-betiko-ebazpena_eu.pdf',guide='https://sede.euskadi.eus/contenidos/informacion/hezi_proiektuak/eu_def/adjuntos/BERRIA_ikastetxeak_HEZI%2B_eusk.pdf';
const ecos=new Set(['Komunitatea eta konpromiso soziala','Partaidetza, ahotsa eta kultura demokratikoa','Ongizatea, zaintza eta bizikidetza','Jasangarritasuna eta ingurunearen zaintza','Berrikuntza guztien onerako','Komunikazioa, kultura eta komunitate-lotura','Euskara eta Euskal Kultura'].map(x=>x.toLowerCase()));
const heind=x=>/^he[\s-]*indartuz$/i.test(String(x||'').trim()),hob=x=>/^he[\s-]*hobetuz$/i.test(String(x||'').trim());
const h=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]),fmt=x=>Number(x).toLocaleString('eu-ES',{maximumFractionDigits:2});
const n=(x,{max=1e5,int=false}={})=>x===''||x==null||!Number.isFinite(Number(x))||Number(x)<0||Number(x)>max||(int&&!Number.isSafeInteger(Number(x)))?null:Number(x);
const marked=x=>x==='P'||x==='L',known=x=>marked(x)||x==='A'||x==='J';
const title={yes:'Beteta',no:'Bete gabe',pending:'Datuak falta',na:'Ez dagokio'};
const test=(id,label,state,detail,source)=>({id,label,state,detail,source});
const record=(S,t)=>{
 const q=S.heziCycleV2?.periods?.[JSON.stringify([String(S.center.code),String(S.center.year),t])]||{};
 return {...(q.minimoak||{}),network:q.school?.networkCheck??q.minimoak?.network??''};
};
const hash=x=>{let a=2166136261,b=333555777;for(const c of JSON.stringify(x)){const v=c.codePointAt(0);a=Math.imul(a^v,16777619)>>>0;b=Math.imul(b^v,2246822519)>>>0;}return a.toString(16)+'-'+b.toString(16);};
function slots(S,meta,planned,t){
 const index=new Map((S.slots||[]).map(x=>[String(x.id),x])),by=new Map();
 let unresolved=0;
 const time=x=>{const m=/^(\d\d):(\d\d)$/.exec(x||'');return !m||+m[1]>23||+m[2]>59?null:+m[1]*60+(+m[2]);};
 for(const a of planned){
  const m=meta.get(a.id)||{}, ids=m.termSlots?.[t]??m.slotIds??[m.slot,m.slot2].filter(Boolean);
  if(!Array.isArray(ids)||!ids.length){unresolved++;continue;}
  for(const id of ids){
   const q=index.get(String(id)),start=time(q?.start),end=time(q?.end),day=String(q?.day||'').trim();
   if(!day||start===null||end===null||end<=start){unresolved++;continue;}
   if(!by.has(day))by.set(day,[]);by.get(day).push([start,end]);
  }
 }
 let min=0;
 for(const intervals of by.values()){
  let l=-1,r=-1;
  intervals.sort((x,y)=>x[0]-y[0]);
  for(const [a,b] of intervals){if(a>r){if(l>=0)min+=r-l;l=a;r=b;}else r=Math.max(r,b);}
  if(l>=0)min+=r-l;
 }
 return {min,days:by.size,unresolved,entries:[...by]};
}
function inputs(S,E,summarize,t){
 const s=E.state(S),v=summarize(S,t),p=record(S,t),meta=new Map(S.activities.map(a=>[String(a.id),a]));
 const people=new Map(s.students.map(x=>[x.id,x]));
 const planned=v.rows.filter(a=>a.planned);
 const elig=new Map(), added=new Map(), provisional=[];
 if(!planned.length)provisional.push('Ez dago jarduera planifikaturik.');
 if(!v.totals.levels.slice(0,4).some(x=>x.total>0))provisional.push('Adierazi DBHko matrikula.');
 if(v.rows.some(a=>!a.planned&&a.ss.some(x=>!x.cancelled)))provisional.push('Jarduera batzuk eginak dira, baina ez daude aldi honetako planean.');
 for(const a of planned){
  const z=a.ss.filter(x=>!x.cancelled),members=(a.fallback?.members||[]).filter(id=>people.has(id));
  const m=new Map();
  for(const x of z){
   if(!x.studentIds.length)provisional.push('Ikasle-zerrenda falta: '+a.name+'.');
   for(const id of x.studentIds){
    if(!m.has(id))m.set(id,{planned:0,present:0,missing:0});
    const q=m.get(id),v=x.marks?.[id];q.planned++;q.present+=Number(marked(v));q.missing+=Number(!known(v));
   }
  }
  const extra=n(p.extra?.[a.id],{max:2000,int:true})??0;
  if(extra){
   added.set(a.id,extra);
   if(!members.length)provisional.push('Egin gabeko saioetarako taldea falta: '+a.name+'.');
   for(const id of members){if(!m.has(id))m.set(id,{planned:0,present:0,missing:0});m.get(id).planned+=extra;}
  }
  if(!z.length&&!extra)provisional.push('Programatutako saioen datuak falta: '+a.name+'.');
  if([...m.values()].some(x=>x.missing))provisional.push('Bete gabeko bertaratze-markak: '+a.name+'.');
  elig.set(a.id,{meta:a,rows:m});
 }
 const target=[...new Set(Array.isArray(p.target)?p.target:[])].sort(),unknownTarget=target.some(x=>!people.has(x));
 const band=slots(S,meta,planned,t);
 const fp=hash([String(S.center.code),String(S.center.year),v.totals.levels.map(x=>[x.level,x.total]),s.students.map(x=>[x.id,x.level]).sort(),planned.map(a=>[a.id,a.measure,a.ss.map(x=>[x.id,x.date,x.minutes,x.cancelled,x.studentIds,x.studentIds.map(i=>x.marks?.[i]||'')]),a.fallback?.members||[],added.get(a.id)||0]),v.rows.filter(x=>!x.planned).map(x=>[x.id,x.ss.length]),target]);
 const coverage=!!p.confirmed&&p.fp===fp;
 if(!coverage)provisional.push(p.confirmed?'Datuak aldatu dira; berretsi berriro oinarria.':'Berretsi saio hautagarriak eta matrikula osorik daudela.');
 return {t,s,v,p,meta,people,planned,elig,target,unknownTarget,band,fp,mode:S.measures?.ind,provisional:[...new Set(provisional)]};
}
function regular(list){
 const totals=new Map(),centers=new Map(),target=new Set(),measures=new Map();
 for(const x of list){
  for(const [id,q] of x.people)centers.set(id,q.level);
  for(const id of x.target)target.add(id);
  for(const [id,{meta,rows}] of x.elig) {
   if(!totals.has(id))totals.set(id,new Map());
   if(!measures.has(id))measures.set(id,new Set());
   measures.get(id).add(heind(meta.measure));
   const dst=totals.get(id);
   for(const [sid,v] of rows){
    if(!dst.has(sid))dst.set(sid,{planned:0,present:0,missing:0});
    const q=dst.get(sid);q.planned+=v.planned;q.present+=v.present;q.missing+=v.missing;
   }
  }
 }
 const dbh=new Set(),ind=new Set();let denominatorUnknown=false;
 for(const [id,rs] of totals){
  if(measures.get(id).size>1)denominatorUnknown=true;
  for(const [sid,q] of rs)if(q.planned>0&&10*q.present>=7*q.planned){
   if(centers.get(sid)<=4)dbh.add(sid);
   if(measures.get(id).size===1&&measures.get(id).has(true)&&target.has(sid))ind.add(sid);
  }
 }
 return {dbh:dbh.size,ind:ind.size,target:target.size,denominatorUnknown};
}
const count=(v,d)=>d>0?`${v}/${d} (%${fmt(100*v/d)})`:'Izendatzailea falta da';
function irismena(kpi,list){
 const status=list.at(-1),d=status.v.totals.levels.slice(0,4).reduce((a,b)=>a+b.total,0);
 const wait=list.some(x=>x.provisional.length)||kpi.denominatorUnknown;
 const extra=kpi.denominatorUnknown?' Jardueraren neurria aldatu da; berrikusi.':'';
 return [
  test('dbh','Parte-hartze erregularra · DBH %50',wait||!d?'pending':(2*kpi.dbh>=d?'yes':'no'),(wait?'Behin-behinekoa: ':'')+count(kpi.dbh,d)+'. Ikasle bakoitza behin; jarduera batean saioen ≥%70.'+extra,'Ebazpena 11.2.3'),
  test('ind','He-Indartuzeko hartzaileak · %80',wait||!kpi.target||list.some(x=>x.unknownTarget||!x.target.length)?'pending':(5*kpi.ind>=4*kpi.target?'yes':'no'),(wait?'Behin-behinekoa: ':'')+count(kpi.ind,kpi.target)+'. Hautatu identifikatutako ikasleak, inoiz etorri ez direnak barne.','Ebazpena 11.2.3')
 ];
}
function checks(x){
 const {p,band,planned,meta,s,provisional}=x,r=regular([x]),rows=irismena(r,[x]);
 const yesno=(id,label,key,detail,source)=>test(id,label,p[key]==='yes'?'yes':p[key]==='no'?'no':'pending',detail,source);
 const mins=n(p.bandMin,{max:10080,int:true}),days=n(p.bandDays,{max:7,int:true});
 const group=n(p.groups,{int:true,max:500}),credit=group>0?(group<=14?4:group<=30?8:12):null,used=n(p.credit);
 const base=n(p.hobBase),hb=n(p.hobUsed);
 const comp=/konpetentzial|competencial/i.test(String(x.mode||''));
 const readH=n(p.readH),mathH=n(p.mathH);
 const allHob=[...meta.values()].filter(a=>hob(a.measure)),names=allHob.map(a=>String(a.ecosystem||'').trim().toLowerCase()),matched=new Set(names.filter(e=>ecos.has(e)));
 rows.push(test('band','Asteko ordu-tartea · 6 h / 3 egun',mins===null||days===null?'pending':(mins>=360&&days>=3?'yes':'no'),mins===null||days===null?`Plangintzako erreferentzia: ${fmt(band.min/60)} h / ${band.days} egun${band.unresolved?`; esleitu gabeko edo baliogabeko tarteak: ${band.unresolved}`:''}. Berretsi ordutegi erreala.`:`${fmt(mins/60)} h / ${days} egun, ordutegi egiaztatutik. Gainjartzeak behin.`,'Ebazpena 6.3'));
 rows.push(test('credit','He-Indartuzeko ordu-kreditua',credit===null||used===null?'pending':(used>=credit?'yes':'no'),credit===null?'Sartu DBHko talde kopurua eta esleitutako kreditutik benetan erabilitako asteko orduak.':`${used===null?'Erabilera falta':fmt(used)+' h/aste erabilita'} · ${credit} h/aste esleipenaren erreferentzia. Jatorria: EED/ikastetxeko erregistroa.`,'Ebazpena 4.1.a eta 11.2.1'));
 if(comp)rows.push(test('split','He-Indartuz A · irakurketa eta matematika',credit===null||readH===null||mathH===null?'pending':(readH>=credit/2&&mathH>=credit/2?'yes':'no'),credit===null?'DBHko talde kopurua falta da.':`Kredituaren erreferentzia: ${credit/2} h/aste gaitasun bakoitzean. Irakurketa: ${readH??'egiaztatu gabe'}; matematika: ${mathH??'egiaztatu gabe'}.`,'Ebazpena II. eranskina, 3. atala'));
 rows.push(test('hob','He-Hobetuzeko dedikazioa · %6',base===null||!base||hb===null?'pending':(100*hb+1e-8>=6*base?'yes':'no'),base>0&&hb!==null?`${fmt(hb)} / ${fmt(base)} h/aste (%${fmt(100*hb/base)})`:'Sartu ikastetxeko zuzeneko dedikazioko oinarria eta He-Hobetuzera bideratutako asteko orduak.','Ebazpena 4.1.b.8'));
 rows.push(test('ecos','He-Hobetuzeko ekosistemak · plangintzako kontrola',!allHob.length||names.some(e=>!ecos.has(e))?'pending':(matched.size>=3?'yes':'no'),`${matched.size}/3 etiketa ofizial desberdin urteko planean. ${names.some(e=>!ecos.has(e))?'Osatu edo eguneratu etiketa zaharrak.':'Ez du gauzatzea baieztatzen.'}`,'Ebazpena III. eranskina · tresnaren plangintza-kontrola'));
 rows.push(yesno('annual','Urteko planean txertatuta','annual','Zuzendaritzak txertaketa kontrastatu.', 'Ebazpena 11.2.1'));
 rows.push(yesno('groups','Taldeak, saioak eta BeA koordinazioa','groupsOK','Eredua eta benetako antolaketa kontrastatu.', 'Ebazpena 11.2.1'));
 rows.push(yesno('network','Prestakuntza eta sarea','network','Ikastetxeak egiaztatzeko; HIKUrako Bai/Ez.', 'Kudeaketa-gida 7.5'));
 const ab=p.aberastuz==='na'?'na':p.aberastuz==='yes'?'yes':p.aberastuz==='no'?'no':'pending';
 rows.push(test('aber','He-Aberastuzeko zuzkiduraren erabilera',ab,'Ikastetxeko agiriekin kontrastatu; «Ez dagokio» soilik zuzkidurarik ez badago.', 'Ebazpena 11.2.1'));
 return rows;
}
function all(S,E,summarize){
 const data=terms.map(t=>inputs(S,E,summarize,t));
 return {data,annual:irismena(regular(data),data)};
}
function xlsx(S,E,summarize){
 const a=all(S,E,summarize),out=[['Aldia','Kontrola','Egoera','Egiaztapena edo hurrengo urratsa','Erreferentzia']];
 for(const z of a.data){for(const i of checks(z))out.push([z.t,i.label,title[i.state],i.detail,i.source]);for(const p of z.provisional)out.push([z.t,'Parte-hartzearen oinarria',title.pending,p,'Ebazpena 11.2.3']);}
 for(const i of a.annual)out.push(['Ikasturte osoa',i.label,title[i.state],i.detail,i.source]);
 return out;
}
const dropdown=(key,caption,value,na=false)=>`<label>${caption}<select name="${key}">${[['','Hautatu'],['yes','Bai'],['no','Ez'],...(na?[['na','Ez dagokio']]:[])].map(([k,l])=>`<option value="${k}" ${k===value?'selected':''}>${l}</option>`).join('')}</select></label>`;
const number=(key,caption,p,step='1',max=100000)=>`<label>${caption}<input type="number" min="0" max="${max}" step="${step}" name="${key}" value="${h(p[key]??'')}"></label>`;
function html(S,E,summarize,t){
 const a=all(S,E,summarize),x=a.data[t-1],p=x.p,selected=new Set(x.target), people=x.s.students.slice().sort((a,b)=>a.name.localeCompare(b.name,'eu'));
 const picks=people.map(z=>`<label class="min-ik" data-min-ik="${h((z.name+' '+z.id).toLocaleLowerCase('eu'))}"><input type="checkbox" name="target" value="${h(z.id)}" ${selected.has(z.id)?'checked':''}> ${h(z.name)} · ${h(z.id)}</label>`).join('');
 const rows=x.planned.map(v=>`<label>${h(v.name)}<input type="number" name="extra" data-act="${h(v.id)}" min="0" max="2000" step="1" value="${h(p.extra?.[v.id]??'')}" placeholder="0"></label>`).join('');
 const tile=r=>`<article class="min-tile"><div><b>${h(r.label)}</b><span class="min-status s-${r.state}">${title[r.state]}</span></div><p>${h(r.detail)}</p></article>`;
 const issue=x.provisional[0];
 return `<div class="min"><h3>Ebazpeneko minimoak</h3><p><b>${t}. hiruhilekoa.</b> Matrikula ez da aldatzen. %70eko irizpidea parte-hartze erregularrerako da.</p>
 ${issue?`<p class="hc-alert"><b>Hurrengo urratsa:</b> ${h(issue)} ${x.provisional.length>1?`(${x.provisional.length} egiaztapen guztira)`:''}</p>`:''}
 <div class="min-grid">${checks(x).filter(i=>['dbh','ind','band','credit'].includes(i.id)).map(tile).join('')}</div>
 <details><summary>Beste ezarpen-baldintzak eta urteko ikuspegia</summary><div class="min-grid">${checks(x).filter(i=>!['dbh','ind','band','credit'].includes(i.id)).map(tile).join('')}</div><h4>Ikasturte osoa</h4><div class="min-grid">${a.annual.map(tile).join('')}</div></details>
 <form data-cycle-draft data-cycle-min>
 <details><summary>Egiaztatu parte-hartzearen oinarria</summary>
 <p>Kontaketak taldeko programatutako saio hautagarriak hartzen ditu oinarri. Formalki ezeztatutakoak kanpo utzi ditugu; ez ezabatu programatuta mantendu diren eta egin ez direnak. Marka hutsak egiaztatzeke dira.</p>
 <details><summary>He-Indartuzerako identifikatuak · ${selected.size}</summary><p>Aukeratu identifikatutako guztiak, ez bakarrik etorri direnak. Zerrendan norbait falta bada, gehitu Jarraipena atalean.</p><label>Bilatu izena edo kodea<input type="search" data-min-filter></label><div class="min-roster">${picks||'Lehenik, ikasle-zerrenda osatu.'}</div></details>
 <details><summary>Programatuta baina egin gabe geratu diren saio hautagarriak</summary><p>Sartu kopurua soilik saio horietan jardueraren egungo taldea osorik bazegoen. Taldea aldatu bazen, ez baieztatu oinarria eredua zuzendu arte. Ez zenbatu erregistroan dagoen saio bera bi aldiz.</p><div class="min-grid">${rows||'Ez dago jarduera planifikaturik.'}</div></details>
 <label><input type="checkbox" name="confirmed" ${p.confirmed&&p.fp===x.fp?'checked':''}> Matrikula, saio hautagarriak eta saioetako taldeak iturri ofizialekin edo barne-erregistroarekin kontrastatu ditut.</label>
 </details>
 <details><summary>Osatu ordutegia eta ezarpenaren datuak</summary>
 <p>Plangintzako erreferentzia (gainjartzeak behin): <b>${fmt(x.band.min/60)} ordu / ${x.band.days} egun</b>.</p>
 <button type="button" class="hc-btn" data-min-band>Hartu aurreikuspena, ordutegiarekin bat badator</button>
 <div class="min-grid">${number('bandMin','Egiaztatutako minutuak astean',p,'1',10080)}${number('bandDays','Egiaztatutako egunak astean',p,'1',7)}${number('groups','DBHko talde kopurua',p,'1',500)}${number('credit','Esleitutako kreditutik erabilitako h/aste',p,'.01')}${/konpetentzial|competencial/i.test(String(x.mode||''))?number('readH','A: irakurketan erabilitako kredituaren h/aste',p,'.01')+number('mathH','A: matematikan erabilitako kredituaren h/aste',p,'.01'):''}${number('hobBase','DBHko zuzeneko dedikazioaren oinarria (h/aste)',p,'.01')}${number('hobUsed','He-Hobetuzera bideratutako h/aste',p,'.01')}${dropdown('annual','Urteko planean txertatuta?',p.annual)}${dropdown('groupsOK','Taldeak, saioak eta koordinazioa egiaztatuta?',p.groupsOK)}${dropdown('network','Prestakuntzan edo sarean parte hartu da?',p.network)}${dropdown('aberastuz','Zuzkidura aurreikusitako jardueretan erabili da?',p.aberastuz,true)}</div>
 </details>
 <button type="submit" class="hc-btn">Gorde egiaztapenak</button>
 </form>
 <p class="small">Barne-kontrola. Ez du Ikuskaritzaren egiaztapena edo HIKU ordezten. <a href="${official}#page=11">Behin betiko ebazpena</a> · <a href="${guide}#page=21">Kudeaketa-gida</a>.</p></div>`;
}
function read(form,S,E,summarize,t){
 const f=new FormData(form),x=inputs(S,E,summarize,t),extra={};
 form.querySelectorAll('input[name="extra"]').forEach(el=>{
  const v=n(el.value,{max:2000,int:true});
  if(v>0&&x.planned.some(r=>r.id===el.dataset.act))Object.defineProperty(extra,el.dataset.act,{value:v,enumerable:true});
 });
 const target=[...new Set(f.getAll('target').filter(z=>x.people.has(z)))];
 const p={target,extra,confirmed:f.has('confirmed')};
 for(const [key,opts] of Object.entries({bandMin:{max:10080,int:true},bandDays:{max:7,int:true},groups:{max:500,int:true},credit:{},readH:{},mathH:{},hobBase:{},hobUsed:{}}))p[key]=n(f.get(key),opts);
 for(const key of ['annual','groupsOK','network','aberastuz'])p[key]=['yes','no','na'].includes(f.get(key))?f.get(key):'';
 const rkey=JSON.stringify([String(S.center.code),String(S.center.year),t]),prev=S.heziCycleV2?.periods||{};
 const draft={...S,heziCycleV2:{periods:{...prev,[rkey]:{...prev[rkey],minimoak:p}}}};
 p.fp=p.confirmed?inputs(draft,E,summarize,t).fp:null;
 return p;
}
const css=`.min-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:12px 0}.min-tile{padding:10px 12px;border:1px solid #cbd9db;border-radius:10px;overflow-wrap:anywhere}.min-tile p{margin:5px 0}.min-status{display:inline-block;margin-left:6px;padding:2px 6px;border-radius:6px;font-size:.81em;font-weight:700;background:#e8e0f1}.s-yes{background:#ddece4}.s-no{background:#f6ded8}.s-na{background:#e8eef0}.min details{padding:9px 0;border-top:1px solid #d5e0e0}.min summary{font-weight:700;cursor:pointer}.min-roster{max-height:300px;overflow:auto}.min [hidden]{display:none!important}@media(max-width:600px){.min-grid{grid-template-columns:1fr}}`;
Object.defineProperty(window,'HeziMinimoak',{value:Object.freeze({all,xlsx,html,read,css}),configurable:false});
})();
