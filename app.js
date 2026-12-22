'use strict';
const seed=[]; // empty in the public build
const $=q=>document.querySelector(q), root=$('#screen'), period=$('#period');
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const local=(t,options)=>new Date(t).toLocaleString('es-ES',{timeZone:'Europe/Madrid',...options});
const calendar=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Madrid'});const day=t=>calendar.format(new Date(t));
const shift=(d,n)=>new Date(Date.parse(d)+86400000*n).toISOString().slice(0,10);
let today=day(Date.now());
const fmt=x=>x==null?'—':x.toLocaleString('es-ES',{maximumFractionDigits:2,useGrouping:'always'});
const duration=w=>(Date.parse(w.end_time)-Date.parse(w.start_time))/1000;
const clock=s=>Math.floor(s/60)+' min '+Math.floor(s%60)+' s';
const sum=a=>a.some(Number.isFinite)?a.reduce((s,v)=>s+(v??0),0):null;
const mass=s=>s.reps==null||s.weight_kg==null?null:s.reps*s.weight_kg;
const sets=w=>w.exercises.flatMap(e=>e.sets);
const peak=a=>a.some(Number.isFinite)?Math.max(...a.filter(Number.isFinite)):null;
const when=w=>local(w.start_time,{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'});
let tab=0,rows=seed,db,notice='';
function validate(w){
 if(!w||typeof w.id!=='string'||!w.id.trim()||typeof w.title!=='string'||!(duration(w)>=0)||!Array.isArray(w.exercises)||!w.exercises.every(e=>typeof e.title==='string'&&Array.isArray(e.sets)&&e.sets.every(s=>[s.reps,s.weight_kg,s.duration_seconds,s.distance_meters,s.rpe].every(v=>v==null||Number.isFinite(v)))))throw Error('Sesión de Hevy inválida. Revisa las fechas, los ejercicios y los valores numéricos.');
}
const empty=()=>({schema:'open-health-export/v1',metrics:[],workouts:[]});
let health=empty();
const backup=()=>({schema:'hub/v2',hevy:rows,health});
async function save(next,h=health){
 if(!db)throw Error('Almacenamiento no disponible.');
 await new Promise((ok,fail)=>{
 const tx=db.transaction('data','readwrite'),st=tx.objectStore('data');
 st.put(next,'hevy');st.put(h,'health');tx.oncomplete=ok;tx.onabort=()=>fail(Error('No se pudo guardar.'));
 });
 rows=next;health=h;
}
const allowed={step_count:'count',active_energy:'kcal',apple_exercise_time:'min'};
function mergeHealth(prev,h){
 if(h.schema!=='open-health-export/v1'||h.deleted?.length)throw Error('Formato o eliminaciones no admitidos en esta versión.');
 const out=structuredClone(prev);
 const valid=x=>typeof x.id==='string'&&x.id.trim();
 const ws=new Map(out.workouts.map(w=>[w.id,w]));
 for(const w of h.workouts??[]){
 if(!valid(w)||typeof w.type!=='string'||!(Date.parse(w.end)>=Date.parse(w.start))||!Number.isFinite(w.durationMin)||w.durationMin<0||![w.distanceKm,w.avgHr,w.maxHr,w.activeKcal].every(x=>x==null||Number.isFinite(x)&&x>=0))throw Error('Entrenamiento de Salud inválido.');
 const {id,start,end,type,durationMin,distanceKm=null,avgHr=null,maxHr=null,activeKcal=null,source=null}=w;
 ws.set(id,{id,start,end,type,durationMin,distanceKm,avgHr,maxHr,activeKcal,source});
 }
 out.workouts=[...ws.values()];
 for(const m of h.metrics??[]){
 if(!Object.hasOwn(allowed,m.name))continue;
 if(m.units!==allowed[m.name])throw Error('Unidad de Salud inesperada.');
 let group=out.metrics.find(x=>x.name===m.name);
 if(!group){group={name:m.name,units:m.units,data:[]};out.metrics.push(group)}
 const map=new Map(group.data.map(v=>[v.id,v]));
 for(const v of m.data){
 if(!valid(v)||!Number.isFinite(Date.parse(v.date))||!Number.isFinite(v.qty)||v.qty<0)throw Error('Muestra de Salud inválida.');
 const {id,date,end=null,qty,source=null}=v;map.set(id,{id,date,end,qty,source});
 }
 group.data=[...map.values()];
 }
 return out;
}
const count=h=>h.metrics.reduce((n,m)=>n+m.data.length,0);
async function ingest(text){
 if(busy)throw Error("Espera a que termine la descarga.");
 const j=JSON.parse(text),full=j.schema==='hub/v2',apple=j.schema===health.schema;
 const incoming=full?j.hevy:apple?[]:Array.isArray(j)?j:j.workouts??[j];
 if(!Array.isArray(incoming)||(!incoming.length&&!apple&&!full))throw Error('No hay sesiones.');
 const m=new Map(rows.map(w=>[w.id,w]));
 for(const w of incoming){
 validate(w);if(w.health)throw Error('Formato incorrecto.');
 const prev=m.get(w.id);if(!prev||Date.parse(w.updated_at)>Date.parse(prev.updated_at))m.set(w.id,w);
 }
 const next=apple||full?mergeHealth(health,full?j.health:j):health;
 const message=(m.size-rows.length)+' nuevas de Hevy · '+(next.workouts.length-health.workouts.length)+' nuevas de Salud · '+(count(next)-count(health))+' muestras nuevas';
 if(full&&j.health.links)next.links={...next.links,...j.health.links};await save([...m.values()],next);return message;
}
function kind(type){
 if(/running/i.test(type))return 'Carrera';
 if(/cycling/i.test(type))return 'Ciclismo';
 if(/swimming/i.test(type))return 'Natación';
 if(/strength/i.test(type))return 'Fuerza';
 return type;
}
function match(w){
 if(kind(w.type)!=='Fuerza')return null;
 const candidates=rows.filter(r=>Math.abs(Date.parse(w.start)-Date.parse(r.start_time))<=180000&&Math.abs(duration(r)-w.durationMin*60)<=Math.max(120,duration(r)*0.1));
 return candidates.length===1?candidates[0]:null;
}
function combined(){
 const all=rows.map(w=>({...w}));
 for(const w of health.workouts){
 const hit=match(w);
 if(hit&&health.links?.[w.id]===hit.id){
 const target=all.find(x=>x.id===hit.id&&!x.health);
 if(target&&!target.extra){target.extra=w;continue}
 }
 all.push({...w,health:true,start_time:w.start,end_time:w.end,title:kind(w.type),exercises:[]});
 }
 return all;
}
function review(){
 const candidates=health.workouts.filter(match);
 if(!candidates.length)return;
 const box=document.createElement('article');
 box.innerHTML='<h2>Posibles coincidencias</h2><p>Se cuentan por separado hasta que las unas. Se conservan las series de Hevy y la ficha de Salud.</p>';
 for(const w of candidates){
 const hit=match(w),joined=health.links?.[w.id]===hit.id;
 const b=document.createElement('button');
 b.textContent=(joined?'Separar':'Unir')+' · '+when({...w,start_time:w.start})+' ↔ '+hit.title+' · '+when(hit);
 b.onclick=async()=>{const h=structuredClone(health);h.links??={};if(joined)delete h.links[w.id];else h.links[w.id]=hit.id;await save(rows,h);render()};
 box.append(b);
 }
 root.prepend(box);
}
function card(label,value,cls=''){return `<article class="${cls}"><small>${label}</small><strong>${value}</strong></article>`}
function session(w){if(w.health)return cardio(w);
 const a=sets(w);
 return `<details><summary>${esc(w.title)}<small>${when(w)} · ${clock(duration(w))} · ${a.length} series</small></summary>
 <p>${fmt(sum(a.map(mass)))} kg de volumen · ${fmt(sum(a.map(s=>s.reps)))} rep.<br>${esc(w.description)}</p>${w.exercises.map(e=>`<hr><b>${esc(e.title)}</b><p>${esc(e.notes)}</p>${e.sets.map((s,i)=>`<div class="row"><small>${i+1} · ${esc(({normal:'Normal',warmup:'Calentamiento',failure:'Fallo',dropset:'Descendente'})[s.type]||s.type)}</small><span>${fmt(s.weight_kg)} kg × ${fmt(s.reps)} rep.</span></div>${s.duration_seconds!=null?clock(s.duration_seconds):''} ${s.distance_meters!=null?fmt(s.distance_meters)+' m':''} ${s.rpe!=null?'RPE '+fmt(s.rpe):''}`).join('')}`).join('')}<hr><small>Hevy · ${esc(w.id)}</small>${w.extra?cardio({...w.extra,start_time:w.extra.start,end_time:w.extra.end,title:"Fuerza",health:true}):""}</details>`;
}
function bar(label,v,max,unit){return `<div class="row"><span>${esc(label)}</span><b>${fmt(v)} ${unit}</b></div><div class="bar"><div style="width:${max&&v>0?100*v/max:0}%"></div></div>`}
function strength(list){
 const days=new Set(list.map(w=>day(w.start_time))),a=list.flatMap(sets),ex=list.flatMap(w=>w.exercises);
 const names=[...new Set(ex.map(e=>e.title))],counts=names.map(n=>ex.filter(e=>e.title===n).flatMap(e=>e.sets).length);
 return `<div class="grid">${card('Fuerza',list.length,'hero')}${card('Días activos',days.size)}${card('Series',a.length)}${card('Volumen · kg',fmt(sum(a.map(mass))))}</div>
 <div class="row"><b>${clock(sum(list.map(duration)))} en total</b><span>${fmt(sum(a.map(s=>s.reps)))} repeticiones</span></div>
 <div class="cols"><div><h2>Últimas sesiones de fuerza</h2>${list.slice(0,3).map(session).join('')}</div>
 <article><h2>Series por ejercicio</h2>${names.map((n,i)=>[n,counts[i]]).sort((a,b)=>b[1]-a[1]).map(([n,v])=>bar(n,v,Math.max(...counts),'')).join('')}<small>Volumen = kg × repeticiones de las series con ambos datos. Incluye calentamientos. Los huecos indican datos ausentes.</small></article></div>`;
}
function exercises(list){
 const groups=new Map();
 for(const w of list)for(const e of w.exercises){
 const key=e.exercise_template_id||e.title.toLowerCase().trim();
 if(!groups.has(key))groups.set(key,[]);
 groups.get(key).push({e,w,kg:peak(e.sets.map(s=>s.weight_kg))});
 }
 return '<p>Peso máximo por sesión en el periodo elegido. Abre un ejercicio para ver su evolución.</p>'+[...groups.values()].map(g=>{
 const best=peak(g.map(x=>x.kg));
 return `<details><summary>${esc(g[0].e.title)}<small>${g.length} registros · Máximo ${fmt(best)} kg</small></summary><hr>${g.map(x=>bar(when(x.w),x.kg,best,'kg')+'<p>'+x.e.sets.map(s=>fmt(s.weight_kg)+' × '+fmt(s.reps)).join(' · ')+'</p>').join('')}</details>`}).join('');
}
const km=x=>x==null?'—':x.toLocaleString('es-ES',{maximumFractionDigits:3})+' km';
const pace=(min,d)=>{if(!(d>0&&min>0))return '—';const s=Math.round(min*60/d);return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
const sec=w=>w.health?Math.round(w.durationMin*60):duration(w);
function cardio(w){
 return '<details><summary>'+esc(w.title)+' · '+km(w.distanceKm)+'<small>'+when(w)+' · '+clock(sec(w))+'</small></summary><p>Salud · '+esc(w.source||'—')+'<br>Tiempo transcurrido · '+clock(duration(w))+'<br>'+
 (w.title==='Carrera'?'Ritmo · '+pace(w.durationMin,w.distanceKm)+' min/km<br>':w.title==='Natación'?'Ritmo · '+pace(w.durationMin,w.distanceKm*10)+' min/100 m<br>':w.title==='Ciclismo'?'Velocidad · '+fmt(w.durationMin>0&&w.distanceKm!=null?w.distanceKm*60/w.durationMin:null)+' km/h<br>':'')+
 'FC media / máxima · '+fmt(w.avgHr)+' / '+fmt(w.maxHr)+' ppm<br>Energía activa · '+fmt(w.activeKcal)+' kcal</p></details>';
}
// Keep the raw samples in backups. Only the phone contributes to steps.
function phoneDays(from){
 const days=new Map();
 for(const m of health.metrics)for(const v of m.data){
  const d=day(v.date);
  if(d<from||d>today)continue;
  if(!days.has(d))days.set(d,{steps:null,detail:new Map()});
  const rec=days.get(d);
  if(m.name==='step_count'){
   if(/^iphone\b/i.test(String(v.source??'').trim()))rec.steps=(rec.steps??0)+v.qty;
   continue;
  }
  const key=(m.name==='active_energy'?'Kcal activas':'Min de ejercicio')+' · '+(v.source||'—');
  rec.detail.set(key,(rec.detail.get(key)??0)+v.qty);
 }
 return days;
}
function daily(from){
 const days=phoneDays(from);
 if(!days.size)return '';
 const dates=[...days.keys()].sort().reverse();
 const recent=Array.from({length:7},(_,i)=>shift(today,i-6)).filter(d=>!from||d>=from);
 const steps=d=>days.get(d)?.steps??null;
 const max=peak(recent.map(steps));
 const average=dates.map(steps).filter(Number.isFinite);
 const detail=dates.map(d=>{
  const labels=[...days.get(d).detail].map(([label,v])=>'<p>'+esc(label)+' · '+fmt(v)+'</p>').join('');
  return '<details><summary>'+d.split('-').reverse().join('/')+' · '+fmt(steps(d))+' pasos</summary>'+(labels||'<p>Sin otras métricas.</p>')+'</details>';
 }).join('');
 return '<article><div class="row"><h2>Pasos · iPhone</h2><small>Hoy</small></div><strong>'+fmt(steps(today))+'</strong><p>Media del periodo · '+fmt(average.length?Math.round(sum(average)/average.length):null)+' pasos por día con datos</p>'+
 recent.map(d=>bar(d.slice(8)+'/'+d.slice(5,7),steps(d),max,'')).join('')+
 '<small>Solo iPhone. El guion indica que faltan datos. Hoy puede estar incompleto.</small><hr><details><summary>Ver actividad diaria</summary>'+detail+'</details></article>';
}
function home(list,from){
 const runs=list.filter(w=>w.health&&w.title==='Carrera'),force=list.filter(w=>!w.health),pairs=runs.filter(w=>w.distanceKm>0&&w.durationMin>0);
 const total=sum(list.map(sec)),days=new Set(list.map(w=>day(w.start_time)));
 const summary='<div class="grid">'+card('Entrenamientos',list.length,'hero')+card('Días activos',days.size)+card('Salidas de carrera',runs.length)+card('Carrera',km(sum(runs.map(w=>w.distanceKm))))+'</div>';
 const running=runs.length?'<article><h2>Carrera · '+runs.length+' sesiones</h2><p>Ritmo conjunto · '+pace(sum(pairs.map(w=>w.durationMin)),sum(pairs.map(w=>w.distanceKm)))+' min/km</p>'+runs.map(w=>bar(when(w),w.distanceKm,peak(runs.map(x=>x.distanceKm)),'km')).join('')+'</article>':'';
 return (health.workouts.some(w=>match(w)&&health.links?.[w.id]!==match(w).id)?"<p>Posibles duplicados de fuerza. Revísalos en Datos.</p>":"")+summary+running+daily(from)+(list.length?'<h2>Últimos entrenamientos</h2>'+list.slice(0,4).map(session).join(''):'<p>Sin sesiones. Revisa el periodo o importa una copia desde Datos.</p>')+(force.length?'<h2>Fuerza · Hevy</h2>'+strength(force):'');
}
// Download only. The reader secret stays in memory until reload or disconnect.
let connection=null,busy=false,statusText='Sin conectar';
function panel(){
 const el=document.createElement('article');
 el.innerHTML='<h2>Sincronización de Salud y Hevy</h2><p id="syncState"></p><div id="setup"><label>Dirección del Worker<input id="url" type="url" readonly value="https://training-hub-api.albmc99.workers.dev"></label><label>Clave de lectura<input type="password" id="reader" autocomplete="off"></label></div><button id="pull">Conectar y actualizar</button> <button id="off">Desconectar</button><p>Descarga Salud y Hevy. Al recargar se olvida la clave. Los datos locales permanecen. Si vacías el historial, la nube no se borra.</p>';
 root.prepend(el);
 $('#syncState').textContent=statusText;$('#setup').hidden=!!connection;
 $('#pull').textContent=connection?'Actualizar':'Conectar y actualizar';
 $('#off').onclick=()=>{if(!busy){connection=null;statusText='Sin conectar';render()}};
 $('#pull').onclick=()=>{
 if(!connection){
 const url=$('#url').value.trim().replace(/\/$/,''),key=$('#reader').value.trim();
 if(!/^https:\/\/[a-z0-9-]+\.[a-z0-9-]+\.workers\.dev$/.test(url)||!/^[a-zA-Z0-9_-]{32,128}$/.test(key)){
 $('#syncState').textContent='Revisa la URL sin /sync y la clave sin Bearer.';return}
 connection={url,key};
 }
 pull();
 };
}
function applyPage(h,items,url,after){
 const delta=empty(),removed=[];
 for(const r of items){
 if(!Number.isSafeInteger(r.seq)||r.seq<=after||typeof r.id!=='string')throw Error();
 after=r.seq;
 if(r.value===null){removed.push(r);continue}
 const x={...r.value,id:r.id};
 if(r.k==='hevy')continue;
 if(r.k==='workouts')delta.workouts.push(x);
 else if(Object.hasOwn(allowed,r.k)){
 let m=delta.metrics.find(m=>m.name===r.k);
 if(!m){m={name:r.k,units:allowed[r.k],data:[]};delta.metrics.push(m)}
 m.data.push(x);
 }else throw Error();
 }
 const out=mergeHealth(h,delta);
 for(const r of removed){
 if(r.k==='workouts'){out.workouts=out.workouts.filter(w=>w.id!==r.id);if(out.links)delete out.links[r.id]}
 else for(const m of out.metrics)if(m.name===r.k)m.data=m.data.filter(x=>x.id!==r.id);
 }
 out.remote={url,after,strength:true};return out;
}
async function pull(){
 if(!connection||busy||!db)return;
 busy=true;statusText='Actualizando…';
 if(tab===3)$('#syncState').textContent=statusText;
 const {url,key}=connection;
 try{
 let next=health;const received=new Set();
 const strength=new Map(rows.map(w=>[w.id,w]));
 for(;;){
 const after=next.remote?.url===url&&next.remote.strength===true?next.remote.after:0;
 const res=await fetch(url+'/sync?strength=1&after='+after,{headers:{Authorization:'Bearer '+key},redirect:'error',credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(20000)});
 if(!res.ok)throw Error(String(res.status));
 const {items}=await res.json();
 if(!items.length)break;
 for(const r of items)if(r.k==='hevy'){
 const w=r.value;validate(w);received.add(w.id);
 if(w.id!==r.id||!Number.isFinite(Date.parse(w.updated_at)))throw Error();
 const prev=strength.get(w.id);
 if(!prev||!(Date.parse(prev.updated_at)>=Date.parse(w.updated_at)))strength.set(w.id,{...prev,...w,title:prev?.title||w.title});
 }
 next=applyPage(next,items,url,after);
 if(items.length<500)break;
 }
 if(next!==health)await save([...strength.values()],next);
 statusText='Consulta completada · Hevy recibido en esta consulta: '+received.size+' · '+new Date().toLocaleString('es-ES',{timeZone:'Europe/Madrid'});
 }catch(e){statusText=e.message==='401'?'Clave de lectura incorrecta.':'No se pudo actualizar. Revisa la conexión y el Worker.';connection=null}
 finally{busy=false;render()}
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)pull()});

function data(){
 root.innerHTML=`<article><h2>Hevy · ${rows.length} sesiones<br>Salud · ${health.workouts.length} sesiones</h2><p>${seed.length?'Copia privada con datos incrustados. Nunca publiques este archivo.':'Datos locales de este navegador.'} Las importaciones manuales permanecen en este dispositivo. Si borras el almacenamiento perderás los cambios. Las copias JSON contienen datos personales sin cifrar.</p>
 <label>Importar archivo JSON<input type="file" accept=".json,application/json"></label><textarea rows="4" placeholder="O pega aquí Hevy o Salud en JSON"></textarea><button id="paste">Incorporar JSON</button><p id="msg" role="status">${esc(notice)}</p><hr><button id="backup">Guardar copia JSON</button> <button id="clear">Vaciar historial</button><p>La importación añade sesiones y solo sustituye un ID si su fecha de actualización es posterior. Para restaurar una copia exacta, vacía primero el historial. ${seed.length?'Borra también el HTML privado para eliminar su contenido original.':''}</p></article>`;
 const load=async t=>{try{notice=await ingest(await t);render()}catch(e){$('#msg').textContent=e instanceof SyntaxError?'JSON no válido':e.message}};
 $('input').onchange=e=>{if(e.target.files[0])load(e.target.files[0].text())};
 $('#paste').onclick=()=>load($('textarea').value);
 $('#backup').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(backup())],{type:'application/json'}));a.download='TrainingHub-privado-'+today+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)};
 $('#clear').onclick=async()=>{if(busy)return;if(confirm('¿Eliminar las sesiones locales de este navegador?')){try{connection=null;statusText='Sin conectar';await save([],empty());notice='Historial local vacío.';render()}catch(e){$('#msg').textContent=e.message}}};
}
function render(){
 today=day(Date.now());
 period.hidden=tab===3;
 document.querySelectorAll('nav button').forEach((b,i)=>b.classList.toggle('active',i===tab));
 const from=period.value==='7'?shift(today,-6):period.value==='30'?shift(today,-29):'';
 const list=combined().filter(w=>day(w.start_time)>=from&&day(w.start_time)<=today).sort((a,b)=>Date.parse(b.start_time)-Date.parse(a.start_time));
 if(tab===3){data();review();panel();return}
 if(!list.length && tab!==0){root.innerHTML='<article><h2>Sin sesiones en este periodo</h2><p>Elige otro periodo o importa una copia de Hevy desde Datos.</p></article>';return}
 if(tab===0)root.innerHTML=home(list,from);
 if(tab===1)root.innerHTML=exercises(list.filter(w=>!w.health))||'<p>Sin ejercicios de Hevy.</p>';
 if(tab===2){
 root.innerHTML='<input type="search" placeholder="Buscar por sesión o ejercicio"><div id="results"></div>';
 const find=()=>{$('#results').innerHTML=list.filter(w=>[w.title,...w.exercises.map(e=>e.title)].join(' ').toLowerCase().includes($('input').value.toLowerCase())).map(session).join('')||'<p>Sin coincidencias.</p>'};
 $('input').oninput=find;find();
 }
}
document.querySelectorAll('nav button').forEach((b,i)=>b.onclick=()=>{tab=i;render();scrollTo(0,0)});
$('#theme').onclick=()=>document.body.classList.toggle('light');
document.title='Training Hub';$('main small').textContent='TRAINING HUB  /  0.3.2';period.onchange=render;
render();
try{
 const req=indexedDB.open(seed.length?'training-private-v1':'training-hub-v1',1);
 req.onupgradeneeded=()=>req.result.createObjectStore('data');
 req.onsuccess=()=>{db=req.result;const store=db.transaction('data').objectStore('data');const read=store.get('hevy'),extra=store.get('health');extra.onsuccess=()=>{rows=read.result??seed;health=extra.result??empty();render()}};
}catch{notice='Almacenamiento local bloqueado.'}
