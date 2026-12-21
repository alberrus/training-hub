'use strict';
const seed=[]; // empty in the public build
const $=q=>document.querySelector(q), root=$('#screen'), period=$('#period');
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const local=(t,options)=>new Date(t).toLocaleString('es-ES',{timeZone:'Europe/Madrid',...options});
const day=t=>new Date(t).toLocaleDateString('sv-SE',{timeZone:'Europe/Madrid'});
const shift=(d,n)=>new Date(Date.parse(d)+86400000*n).toISOString().slice(0,10);
const today=day(Date.now()),monday=shift(today,-((new Date(today).getUTCDay()+6)%7));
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
async function save(next){
 if(!db)throw Error('Almacenamiento no disponible. Abre la web en un navegador con IndexedDB.');
 await new Promise((ok,fail)=>{const tx=db.transaction('data','readwrite');tx.objectStore('data').put(next,'hevy');tx.oncomplete=ok;tx.onabort=()=>fail(Error('No se pudo guardar.'));});
 rows=next;
}
async function ingest(text){
 const json=JSON.parse(text),incoming=Array.isArray(json)?json:json.workouts??[json];
 if(!Array.isArray(incoming)||!incoming.length)throw Error('No hay sesiones.');
 const m=new Map(rows.map(w=>[w.id,w]));let added=0,updated=0;
 for(const w of incoming){
 validate(w);const prev=m.get(w.id);
 if(!prev)added++;else if(Date.parse(w.updated_at)>Date.parse(prev.updated_at))updated++;else continue;
 m.set(w.id,w);
 }
 await save([...m.values()]);return added+' nuevas · '+updated+' actualizadas · '+(incoming.length-added-updated)+' omitidas';
}
function card(label,value,cls=''){return `<article class="${cls}"><small>${label}</small><strong>${value}</strong></article>`}
function session(w){
 const a=sets(w);
 return `<details><summary>${esc(w.title)}<small>${when(w)} · ${clock(duration(w))} · ${a.length} series</small></summary>
 <p>${fmt(sum(a.map(mass)))} kg de volumen · ${fmt(sum(a.map(s=>s.reps)))} rep.<br>${esc(w.description)}</p>${w.exercises.map(e=>`<hr><b>${esc(e.title)}</b><p>${esc(e.notes)}</p>${e.sets.map((s,i)=>`<div class="row"><small>${i+1} · ${esc(({normal:'Normal',warmup:'Calentamiento',failure:'Fallo',dropset:'Descendente'})[s.type]||s.type)}</small><span>${fmt(s.weight_kg)} kg × ${fmt(s.reps)} rep.</span></div>${s.duration_seconds!=null?clock(s.duration_seconds):''} ${s.distance_meters!=null?fmt(s.distance_meters)+' m':''} ${s.rpe!=null?'RPE '+fmt(s.rpe):''}`).join('')}`).join('')}<hr><small>Hevy · ${esc(w.id)}</small></details>`;
}
function bar(label,v,max,unit){return `<div class="row"><span>${esc(label)}</span><b>${fmt(v)} ${unit}</b></div><div class="bar"><div style="width:${max&&v>0?100*v/max:0}%"></div></div>`}
function home(list){
 const days=new Set(list.map(w=>day(w.start_time))),a=list.flatMap(sets),ex=list.flatMap(w=>w.exercises);
 const names=[...new Set(ex.map(e=>e.title))],counts=names.map(n=>ex.filter(e=>e.title===n).flatMap(e=>e.sets).length);
 return `<div class="grid">${card('Sesiones',list.length,'hero')}${card('Días activos',days.size)}${card('Series',a.length)}${card('Volumen · kg',fmt(sum(a.map(mass))))}</div>
 <div class="row"><b>${clock(sum(list.map(duration)))} en total</b><span>${fmt(sum(a.map(s=>s.reps)))} repeticiones</span></div>
 <div class="cols"><div><article><h2>Esta semana</h2><div class="days">${[...'LMXJVSD'].map((c,i)=>`<span class="${days.has(shift(monday,i))?'on':''}">${c}</span>`).join('')}</div><p>${list.filter(w=>day(w.start_time)>=monday).length} sesiones desde el lunes</p></article><h2>Últimas sesiones</h2>${list.slice(0,3).map(session).join('')}</div>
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
function data(){
 root.innerHTML=`<article><h2>Hevy · ${rows.length} sesiones</h2><p>${seed.length?'Copia privada con datos incrustados. Nunca publiques este archivo.':'Datos locales de este navegador.'} Sin sincronización automática. Si borras el almacenamiento perderás los cambios. Las copias JSON contienen datos personales sin cifrar.</p>
 <label>Importar archivo JSON<input type="file" accept=".json,application/json"></label><textarea rows="4" placeholder="O pega aquí una sesión de Hevy en JSON"></textarea><button id="paste">Incorporar JSON</button><p id="msg" role="status">${esc(notice)}</p><hr><button id="backup">Guardar copia JSON</button> <button id="clear">Vaciar historial</button><p>La importación añade sesiones y solo sustituye un ID si su fecha de actualización es posterior. Para restaurar una copia exacta, vacía primero el historial. ${seed.length?'Borra también el HTML privado para eliminar su contenido original.':''}</p></article>`;
 const load=async t=>{try{notice=await ingest(await t);render()}catch(e){$('#msg').textContent=e instanceof SyntaxError?'JSON no válido':e.message}};
 $('input').onchange=e=>{if(e.target.files[0])load(e.target.files[0].text())};
 $('#paste').onclick=()=>load($('textarea').value);
 $('#backup').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(rows)],{type:'application/json'}));a.download='Hevy-privado-'+today+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)};
 $('#clear').onclick=async()=>{if(confirm('¿Eliminar las sesiones locales de este navegador?')){try{await save([]);notice='Historial local vacío.';render()}catch(e){$('#msg').textContent=e.message}}};
}
function render(){
 period.hidden=tab===3;
 document.querySelectorAll('nav button').forEach((b,i)=>b.classList.toggle('active',i===tab));
 const from=period.value==='7'?monday:period.value==='30'?shift(today,-29):'';
 const list=rows.filter(w=>day(w.start_time)>=from&&day(w.start_time)<=today).sort((a,b)=>Date.parse(b.start_time)-Date.parse(a.start_time));
 if(tab===3)return data();
 if(!list.length){root.innerHTML='<article><h2>Sin sesiones en este periodo</h2><p>Elige otro periodo o importa una copia de Hevy desde Datos.</p></article>';return}
 if(tab===0)root.innerHTML=home(list);
 if(tab===1)root.innerHTML=exercises(list);
 if(tab===2){
 root.innerHTML='<input type="search" placeholder="Buscar por sesión o ejercicio"><div id="results"></div>';
 const find=()=>{$('#results').innerHTML=list.filter(w=>[w.title,...w.exercises.map(e=>e.title)].join(' ').toLowerCase().includes($('input').value.toLowerCase())).map(session).join('')||'<p>Sin coincidencias.</p>'};
 $('input').oninput=find;find();
 }
}
document.querySelectorAll('nav button').forEach((b,i)=>b.onclick=()=>{tab=i;render();scrollTo(0,0)});
$('#theme').onclick=()=>document.body.classList.toggle('light');
period.onchange=render;
render();
try{
 const req=indexedDB.open(seed.length?'training-private-v1':'training-hub-v1',1);
 req.onupgradeneeded=()=>req.result.createObjectStore('data');
 req.onsuccess=()=>{db=req.result;const read=db.transaction('data').objectStore('data').get('hevy');read.onsuccess=()=>{rows=read.result??seed;render()}};
}catch{notice='Almacenamiento local bloqueado.'}
