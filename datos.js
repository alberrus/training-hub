'use strict';
const seed=[]; // empty in the public build
const $=q=>document.querySelector(q), root=$('#screen');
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
 if(!w||typeof w.start_time!=='string'||typeof w.end_time!=='string'||typeof w.id!=='string'||!w.id.trim()||typeof w.title!=='string'||!(duration(w)>=0)||!Array.isArray(w.exercises)||!w.exercises.every(e=>typeof e.title==='string'&&Array.isArray(e.sets)&&e.sets.every(s=>[s.reps,s.weight_kg,s.duration_seconds,s.distance_meters,s.rpe].every(v=>v==null||Number.isFinite(v)))))throw Error('Sesión de Hevy inválida. Revisa las fechas, los ejercicios y los valores numéricos.');
}
const empty=()=>({schema:'open-health-export/v1',metrics:[],workouts:[]});
let health=empty();
const backup=()=>({schema:'hub/v2',hevy:rows,health,preferences:prefs});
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
 validate(w);if(w.health||w.extra||w.sport)throw Error('Formato incorrecto.');
 const prev=m.get(w.id);if(!prev||Date.parse(w.updated_at)>(Date.parse(prev.updated_at)||0))m.set(w.id,w);
 }
 const next=apple||full?mergeHealth(health,full?j.health:j):health;
 const message=(m.size-rows.length)+' nuevas de Hevy · '+(next.workouts.length-health.workouts.length)+' nuevas de Salud · '+(count(next)-count(health))+' muestras nuevas';
 if(full&&j.health.decisions)next.decisions={...next.decisions,...j.health.decisions};if(full&&j.health.links)next.links={...next.links,...j.health.links};await save([...m.values()],next);return message;
}
function kind(type){
 if(/running/i.test(type))return 'Carrera';
 if(/cycling|biking/i.test(type))return 'Ciclismo';
 if(/swimming/i.test(type))return 'Natación';
 if(/strength|weighttraining|weight training/i.test(type))return 'Fuerza';
 return ({Walking:'Caminata',Hiking:'Senderismo',Yoga:'Yoga',Rowing:'Remo',Other:'Otro',FunctionalStrengthTraining:'Fuerza'})[type]||type;
}
const sec=w=>w.health?Math.round(w.durationMin*60):duration(w);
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
 if($('#syncState'))$('#syncState').textContent=statusText;
 const {url,key}=connection;
 try{
 let next=health;const received=new Set();
 const strength=new Map(rows.map(w=>[w.id,w]));
 for(;;){
 const after=next.remote?.url===url&&next.remote.strength===true?next.remote.after:0;
 const res=await fetch(url+'/sync?strength=1&after='+after,{headers:{Authorization:'Bearer '+key},redirect:'error',credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(20000)});
 if(!res.ok)throw Error(String(res.status));
 const {items}=await res.json();
 if(!Array.isArray(items))throw Error();if(!items.length)break;
 for(const r of items)if(r.k==='hevy'){
 const w=r.value;validate(w);received.add(w.id);
 if(w.id!==r.id||!Number.isFinite(Date.parse(w.updated_at)))throw Error();
 const prev=strength.get(w.id);
 if(!prev||!(Date.parse(prev.updated_at)>=Date.parse(w.updated_at)))strength.set(w.id,{...prev,...w,title:prev?.title||w.title});
 }
 next=applyPage(next,items,url,after);
 if(items.length<500)break;
 }
 if(next!==health)await save([...strength.values()],{...next,lastSync:Date.now()});else health.lastSync=Date.now();
 statusText='Consulta completada · Hevy recibido en esta consulta: '+received.size+' · '+new Date().toLocaleString('es-ES',{timeZone:'Europe/Madrid'});
 }catch(e){statusText=e.message==='401'?'Clave de lectura incorrecta.':'No se pudo actualizar. Revisa la conexión y el Worker.';connection=null}
 finally{busy=false;if(!editing())render();else if($("#syncState"))$("#syncState").textContent=statusText}
}
const endpoint='https://training-hub-api.albmc99.workers.dev';
let connection=null,busy=false,statusText='Sin conectar',prefs={goals:[],mapping:{}};
function stored(k,value){
 return new Promise((ok,fail)=>{
 const tx=db.transaction('data',value===undefined?'readonly':'readwrite'),st=tx.objectStore('data');
 const op=value===undefined?st.get(k):value===null?st.delete(k):st.put(value,k);
 tx.oncomplete=()=>ok(op.result);tx.onabort=()=>fail(Error('Error de almacenamiento local.'));
 });
}
async function remember(key){
 const cipher=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);
 const iv=crypto.getRandomValues(new Uint8Array(12));
 const data=await crypto.subtle.encrypt({name:'AES-GCM',iv},cipher,new TextEncoder().encode(key));
 await stored('access4',{iv,cipher,data});
}
async function boot(){
 const req=indexedDB.open('training-hub-v1',1);
 req.onupgradeneeded=()=>req.result.createObjectStore('data');
 req.onerror=()=>root.textContent='Activa el almacenamiento de este navegador y vuelve a abrir Training Hub.';
 req.onsuccess=async()=>{
 db=req.result;
 rows=await stored('hevy')||[];health=await stored('health')||empty();prefs=await stored('preferences4')||prefs;
 const a=await stored('access4');
 if(a)try{connection={url:endpoint,key:new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:a.iv},a.cipher,a.data))}}catch{statusText='Vuelve a introducir tu clave.'}
 render();if(connection)pull();
 };
}
const sameTime=(a,b)=>Math.abs(Date.parse(a.start_time)-Date.parse(b.start_time))/1000;
const sourceLabel=w=>w.health?'Salud · '+(w.source||'Origen desconocido'):'Hevy';
const unifyKey=w=>(w.health?'S':'H')+w.id;
let suggestions=[];
function combined(){
 suggestions=[];
 const all=rows.map(w=>({...w,sport:'Fuerza'}));
 for(const w of health.workouts)all.push({...w,health:true,start_time:w.start,end_time:w.end,title:kind(w.type),sport:kind(w.type),exercises:[]});
 const removed=new Set();
 const byTime=[...all].sort((a,b)=>Date.parse(a.start_time)-Date.parse(b.start_time));
 const pairs=[];
 for(let i=0;i<byTime.length;i++)for(let j=i+1;j<byTime.length;j++){
 let a=byTime[i],b=byTime[j],diff=sameTime(a,b);
 if(diff>180)break;
 if(a.sport!==b.sport||sourceLabel(a)===sourceLabel(b)||Math.abs(sec(a)-sec(b))>Math.max(120,sec(a)*.1))continue;
 if(!b.health||(a.health&&b.health&&metrics(b)>metrics(a)))[a,b]=[b,a];
 const k=JSON.stringify([unifyKey(a),unifyKey(b)].sort());
 const exact=diff<=5&&Math.abs(sec(a)-sec(b))<=10&&((!a.health&&/hevy/i.test(b.source))||
 (a.health&&a.distanceKm>0&&b.distanceKm>0&&Math.abs(a.distanceKm-b.distanceKm)<=a.distanceKm*.01));
 pairs.push({k,a,b,exact});
 }
 for(const pair of pairs){
 const {a,b,k,exact}=pair;
 const choice=health.decisions?.[k]??(health.links?.[b.id]===a.id?'join':null);
 const unique=!pairs.some(p=>p!==pair&&[p.a,p.b].some(w=>w===a||w===b));
 const joined=!removed.has(a)&&!removed.has(b)&&!a.extra&&!b.extra&&(choice==='join'||(!choice&&exact&&unique));
 if(joined){
 removed.add(b);a.extra=b;
 for(const f of ['distanceKm','avgHr','maxHr','activeKcal'])a[f]??=b[f]??null;
 }
 suggestions.push({...pair,joined,choice});
 }
 return all.filter(w=>!removed.has(w)&&day(w.start_time)<=today).sort((a,b)=>Date.parse(b.start_time)-Date.parse(a.start_time));
}
function metrics(w){return [w.avgHr,w.maxHr,w.distanceKm,w.activeKcal].filter(Number.isFinite).length}
