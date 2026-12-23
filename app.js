'use strict';
const pages=['Inicio','Deportes','Calendario','Objetivos','Perfil'];
const paths=['M3 10L12 3 21 10V21H15V14H9V21H3Z','M2 13H7L10 4 14 20 17 11H22','M3 6H21V21H3ZM7 3V8M17 3V8M3 11H21M8 16H10','M12 2A10 10 0 1 0 22 12M12 7A5 5 0 1 0 17 12M12 12L21 3M17 3H21V7','M16 8A4 4 0 1 1 8 8A4 4 0 1 1 16 8M4 21Q4 14 12 14T20 21'];
const svgIcon=d=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
let range='7',date=today,month=today,view='Mes',sport=0,filter='',source='',search='',fromDay=shift(today,-6),toDay=today;
let all=[],list=[],steps,from,to,detail=null,exercise=null,muscle='',goalEdit=null,scrolls=[],actions=[],timer;
const editing=()=>goalEdit!==null||document.querySelector('#map')?.closest('details')?.open||['INPUT','SELECT','TEXTAREA'].includes(document.activeElement?.tagName);
const act=f=>'data-f="'+(actions.push(f)-1)+'"';
const btn=(label,f,cls='')=>`<button class="${cls}" ${act(f)}>${label}</button>`;
const pick=(arr,v,f)=>`<select aria-label="Seleccionar opción" ${act(f)}>${arr.map(x=>`<option ${String(x)===String(v)?'selected':''}>${esc(x)}</option>`).join('')}</select>`;
const dateInput=(v,f)=>`<input type="date" value="${v}" ${act(x=>{if(x)f(x)})}>`;
const toggle=(arr,v,f)=>'<div class="seg">'+arr.map(x=>btn(x,()=>f(x),x===v?'on':'')).join('')+'</div>';
function toast(s){const el=$('#toast');el.hidden=false;el.textContent=s;clearTimeout(timer);timer=setTimeout(()=>el.hidden=true,4400)}
function nav(n){tab=n;detail=exercise=goalEdit=null;muscle='';scrolls=[];render();scrollTo(0,0)}
function openView(f){scrolls.push(window.scrollY);f();render();scrollTo(0,0)}
function back(){if(exercise)exercise=null;else if(detail)detail=null;else goalEdit=null;muscle='';render();scrollTo(0,scrolls.pop()||0)}
const head=(s,right='')=>`<div class="row heading"><h1>${esc(s)}</h1>${right}</div>`;
const line=(a,b)=>`<div class="row line"><span>${a}</span><b>${b}</b></div>`;
const hint=s=>'<p class="hint">'+s+'</p>';
const panel=(s,content)=>`<article>${s?'<h2>'+s+'</h2>':''}${content}</article>`;
const stat=(a,b)=>`<div class="stat"><small>${a}</small><strong>${b}</strong></div>`;
const grid=(...s)=>'<div class="grid">'+s.join('')+'</div>';
const unit=(v,u)=>v==null?'—':fmt(v)+' '+u;
const km=v=>v==null?'—':v.toLocaleString('es-ES',{maximumFractionDigits:3})+' km';
const avg=a=>{const b=a.filter(Number.isFinite);return b.length?sum(b)/b.length:null};
const short=d=>local(d,{day:'numeric',month:'short'});
const iso=d=>new Date(d).toISOString().slice(0,10);
const week=d=>shift(d,-((new Date(d).getUTCDay()+6)%7));
const span=(d,n)=>Array.from({length:n},(_,i)=>shift(d,i));
const mondayLabels=['L','M','X','J','V','S','D'];
const run=w=>w.sport==='Carrera',lift=w=>w.sport==='Fuerza',other=w=>!run(w)&&!lift(w);
const color=w=>run(w)?'lime':lift(w)?'purple':'blue';
const pace=(a,swim=false)=>{
 const b=a.filter(w=>w.distanceKm>0&&sec(w)>0);
 if(!b.length)return '—';
 const n=Math.round(sum(b.map(sec))/sum(b.map(w=>w.distanceKm))/(swim?10:1));
 return Math.floor(n/60)+':'+String(n%60).padStart(2,'0')+(swim?' /100 m':' /km')
};
function periods(){
 const ranges={'7':'Últimos 7 días','30':'Últimos 30 días',month:'Este mes',year:'Este año',all:'Todo el historial',one:'Un día',custom:'Personalizado'};
 from=({'7':shift(today,-6),'30':shift(today,-29),month:today.slice(0,7)+'-01',year:today.slice(0,4)+'-01-01',all:'',one:date,custom:fromDay})[range];
 to=range==='one'?date:range==='custom'?toDay:today;
 return pick(Object.values(ranges),ranges[range],x=>{range=Object.keys(ranges).find(k=>ranges[k]===x);muscle='';render()});
}
function strip(){
 if(range==='custom')return '<div class="row dates">'+dateInput(fromDay,x=>{fromDay=x;render()})+' – '+dateInput(toDay,x=>{toDay=x;render()})+'</div>'+(from>to?hint('Revisa el orden de las fechas.'):'');
 if(range!=='one')return '';
 return dateInput(date,x=>{date=x;render()})+'<div class="week">'+span(shift(date,-6),7).map(d=>btn(d.slice(-2),()=>{date=d;render()},d===date?'on':'')).join('')+'</div>';
}
const sportName=w=>w.sport==='Carrera'?'Running':w.sport;
function sessions(a){
 return a.map(w=>btn(`<i class="dot ${color(w)}"></i><span>${esc(w.health?sportName(w):w.title)}<small>${when(w)} · ${w.health?esc(w.source||'Salud'):'Hevy'}</small></span><b>${w.health?(w.distanceKm==null?clock(sec(w)):km(w.distanceKm)):sets(w).length+' series'}</b> ›`,()=>openView(()=>{detail=unifyKey(w);muscle=''}),'session')).join('')||hint('Sin entrenamientos registrados en este periodo.');
}
function bars(values){
 const max=peak(values.map(v=>v[1]))||1;
 return '<div class="bars">'+values.map(([k,v])=>`<div><b>${fmt(v)}</b><div class="track"><i style="height:${v==null?0:100*v/max}%"></i></div><small>${k}</small></div>`).join('')+'</div>';
}
function insight(runs){
 if(!from||to<from)return '';
 const n=Math.round((Date.parse(to)-Date.parse(from))/86400000)+1;
 const prev=all.filter(w=>day(w.start_time)>=shift(from,-n)&&day(w.start_time)<from);
 const prior=prev.filter(run);
 const d=sum(runs.map(w=>w.distanceKm)),p=sum(prior.map(w=>w.distanceKm));
 if(!prev.length||!list.length)return '';
 const extra=d!=null&&p>0&&[...runs,...prior].every(w=>w.distanceKm!=null)?' · '+(d>=p?'+':'')+fmt(Math.round((d/p-1)*100))+' % en km de carrera':'';
 return hint('Entrenamientos registrados · '+list.length+' en este periodo y '+prev.length+' en los '+n+' días anteriores'+extra+'.');
}
function home(){
 const runs=list.filter(run),n=list.filter(lift).length,active=new Set(list.map(w=>day(w.start_time))).size;
 const get=d=>steps.get(d)?.steps??null;
 const data=[...steps.keys()].filter(d=>d>=from&&d<=to).map(get).filter(Number.isFinite);
 const end=to<today?to:today;
 const values=span(shift(end,-6),7).filter(d=>d>=from).map(d=>[d.slice(-2)+'/'+d.slice(5,7),get(d)]);
 return `<section class="hero"><small>ENTRENAMIENTOS</small><em>${list.length}</em><div class="split"><b>${n} fuerza</b><b>${runs.length} running</b><b>${list.length-n-runs.length} otros</b></div></section>`+
 grid(stat('Días activos',active),stat('Carrera',km(sum(runs.map(w=>w.distanceKm)))))+
 insight(runs)+
 '<div class="cols"><div>'+panel('Pasos · iPhone',grid(stat(end===today?'Hoy':short(end),fmt(get(end))),stat('Media del periodo',data.length?fmt(Math.round(avg(data))):'—'))+bars(values)+hint('Media de '+data.length+' días con datos. Hoy puede estar incompleto.')+
 '<details><summary>Actividad diaria</summary>'+[...steps.keys()].filter(d=>d>=from&&d<=to).sort().reverse().map(d=>'<details><summary>'+short(d)+' · '+fmt(get(d))+' pasos</summary>'+[...steps.get(d).detail].map(([label,v])=>line(esc(label),fmt(v))).join('')+'</details>').join('')+'</details>')+
 (suggestions.some(p=>!p.joined&&!p.choice)?btn('Revisar posibles duplicados →',()=>nav(4),'wide'):'')+
 '</div><div>'+panel('Últimos entrenamientos',sessions(list.slice(0,5))+btn('Abrir calendario →',()=>{month=date=day(list[0]?.start_time||today);nav(2)},'link'))+'</div></div>';
}
// Cada punto corresponde a un dato observado. Sin interpolar registros ausentes.
function plot(points,suffix){
 const a=points.filter(p=>Number.isFinite(p[1]));if(!a.length)return hint('Sin datos suficientes.');
 const vals=a.map(p=>p[1]),lo=Math.min(...vals),hi=Math.max(...vals),width=Math.max(310,55*a.length);
 const pointsXY=a.map(([d,v],i)=>[a.length===1?width/2:29+i*(width-58)/(a.length-1),hi===lo?72:120-87*(v-lo)/(hi-lo)]);
 const path=pointsXY.map(p=>p.join(',')).join(' ');
 return `<div class="chart"><svg width="${width}" height="164" viewBox="0 0 ${width} 164" style="min-width:${width}px;width:100%"><path d="M0 33H${width}M0 76H${width}M0 120H${width}" stroke="currentColor" opacity=".14" stroke-dasharray="3 4"/><polyline points="${path}" fill="none" stroke="var(--accent)" stroke-width="3"/>${pointsXY.map(([x,y],i)=>`<g role="button" tabindex="0" ${act(()=>toast(a[i][0]+' · '+(a[i][2]||fmt(vals[i])+suffix)))}><rect x="${x-25}" y="0" width="50" height="164" fill="transparent"/><circle cx="${x}" cy="${y}" r="5" fill="${vals[i]===hi?'var(--lime)':'var(--accent)'}"/><text x="${x}" y="${y-12}">${esc(a[i][2]||fmt(vals[i]))}</text><text x="${x}" y="151">${esc(a[i][0])}</text></g>`).join('')}</svg></div>`;
}
let grouping='Semanas';
function cardioStats(a,name){
 if(!a.length)return panel(esc(name),hint('Sin sesiones en este periodo.'));
 const swim=name==='Natación',dist=v=>swim?unit(v==null?null:v*1000,'m'):km(v);
 const ds=a.map(w=>w.distanceKm),pairs=a.filter(w=>sec(w)>0&&w.distanceKm>0);
 const total=sum(ds),buckets={};
 for(const w of [...a].reverse()){
 const d=day(w.start_time),k=grouping==='Semanas'?week(d):d.slice(0,7);
 (buckets[k]??=[]).push(w.distanceKm)}
 const pb=[...new Set(ds.filter(d=>d>0))].sort((a,b)=>a-b).map(d=>pairs.filter(w=>w.distanceKm===d)).filter(b=>b.length>=2);
 return head(name)+`<section class="hero"><small>DISTANCIA ACUMULADA</small><em>${dist(total)}</em>${a.length} sesiones · ${clock(sum(a.map(sec)))}</section>`+
 grid(stat('Distancia media',dist(avg(ds))),stat('Más larga',dist(peak(ds))),name==='Ciclismo'?stat('Velocidad media',unit(pairs.length?sum(pairs.map(w=>w.distanceKm))*3600/sum(pairs.map(sec)):null,'km/h')):stat('Ritmo medio',pace(a,swim)),stat('Desnivel','—'))+
 panel('Última sesión',sessions(a.slice(0,1))+line('Duración',clock(sec(a[0])))+line('FC media',unit(a[0].avgHr,'lpm'))+(swim||name==='Running'?line('Ritmo',pace([a[0]],swim)):''))
 +(swim||name==='Running'?panel('Evolución del ritmo',hint(swim?'Minutos por 100 m':'Minutos por km')+plot([...pairs].reverse().map(w=>[short(day(w.start_time)),sec(w)/w.distanceKm,pace([w],swim).split(' ')[0]]),'')):'')+
 panel('Distancia · '+(swim?'m':'km'),toggle(['Semanas','Meses'],grouping,x=>{grouping=x;render()})+plot(Object.entries(buckets).map(([k,b])=>[k.length===7?k.slice(5)+'/'+k.slice(2,4):short(k),sum(b)==null?null:sum(b)*(swim?1000:1)]),swim?' m':' km'))+
 (name==='Running'?panel('Mejores tiempos',pb.map(b=>line(km(b[0].distanceKm),clock(Math.min(...b.map(sec))))).join('')||hint('Se necesitan dos salidas de la misma distancia registrada. Sin parciales no se estiman marcas.')):'')+panel('Historial',sessions(a));
}
function sports(){
 return toggle(['Running','Fuerza','Otros'],['Running','Fuerza','Otros'][sport],x=>{sport=['Running','Fuerza','Otros'].indexOf(x);muscle='';render()})+
 (sport===0?cardioStats(list.filter(run),'Running'):sport===1?strengthPage(list.filter(lift)):([...new Set(list.filter(other).map(w=>w.sport))].map(s=>cardioStats(list.filter(w=>w.sport===s),s)).join('')||hint('Aquí aparecerán ciclismo, natación y otros deportes.')));
}
function detailPage(w){
 if(!w)return hint('La sesión ya no está disponible.');
 const a=sets(w),swim=w.sport==='Natación';
 const hero=!w.health?`<em>${a.length} series</em>${w.exercises.length} ejercicios · ${fmt(sum(a.map(s=>s.reps)))} reps`:
 `<em>${swim?unit(w.distanceKm==null?null:w.distanceKm*1000,'m'):km(w.distanceKm)}</em>${run(w)||swim?pace([w],swim):unit(w.distanceKm!=null&&sec(w)>0?w.distanceKm*3600/sec(w):null,'km/h')}`;
 return head(sportName(w))+hint(when(w))+'<section class="hero">'+hero+' · '+clock(sec(w))+'</section>'+
 (!w.health?musclePanel(records([w]))+panel('Ejercicios',w.exercises.filter(matches).map(e=>`<details><summary>${esc(e.title)} · ${e.sets.length} series</summary>${series(e)}${btn('Ver progresión →',()=>goEx(e),'link')}</details>`).join('')||hint('Sin ejercicios asociados.'))+hint(esc(w.description)):'')+
 panel('Datos de la sesión',line('Tiempo transcurrido',clock(duration(w)))+(w.health?line('Tipo original',esc(w.type)):'')+
 (run(w)?line('Velocidad media',unit(w.distanceKm!=null&&sec(w)>0?w.distanceKm*3600/sec(w):null,'km/h')):'')+
 line('Energía activa',unit(w.activeKcal,'kcal'))+line('FC media / máxima',unit(w.avgHr,'lpm')+' / '+unit(w.maxHr,'lpm'))+
 [w,w.extra].filter(Boolean).map(r=>hint(esc(sourceLabel(r))+' · '+esc(r.id))).join(''));
}
function monthsAgo(n){
 const d=new Date(today);d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()-n);
 return shift(iso(d),Math.min(Number(today.slice(8)),new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate())-1)
}
function move(n){
 let d=new Date(month.slice(0,7)+'-01');
 if(view==='Semana')month=date=shift(date,7*n);
 else {d.setUTCMonth(d.getUTCMonth()+n*(view==='Año'?12:1));month=date=iso(d)}
 render()
}
function agenda(){
 const a=all.filter(w=>(!filter||w.sport===filter)&&(!source||[w,w.extra].some(r=>r&&(source==='Strava'?/strava/i.test(r.source):source==='Hevy'?!r.health:r.health))));
 const days=new Map();for(const w of a){const d=day(w.start_time);if(!days.has(d))days.set(d,[]);days.get(d).push(w)}
 const first=month.slice(0,7)+'-01',year=month.slice(0,4);
 const spanDays=view==='Semana'?span(week(date),7):view==='Mes'?span(week(first),42):span(year+'-01-01',366).filter(d=>d.startsWith(year));
 const annual=view==='Año';
 const picks=spanDays.map(d=>{
 const ws=days.get(d)||[];
 return btn(annual?'':Number(d.slice(8))+'<div>'+ws.slice(0,4).map(w=>'<i class="dot '+color(w)+'"></i>').join('')+'</div>',()=>{date=d;month=d;render()},(date===d?'chosen ':'')+(view==='Mes'&&d.slice(0,7)!==month.slice(0,7)?'muted ':'')+'heat'+Math.min(3,ws.length)).replace('<button','<button title="'+d+' · '+ws.length+'"');
 }).join('');
 const results=search? a.filter(w=>clean([w.title,w.sport,...w.exercises.map(e=>e.title)].join(' ')).includes(clean(search))):days.get(date)||[];
 return head('Calendario')+toggle(['Semana','Mes','Año'],view,x=>{view=x;render()})+
 '<input id="find" type="search" placeholder="Buscar sesión o ejercicio en el historial" value="'+esc(search)+'">'+
 '<div class="row">'+pick(['Deporte',...new Set(all.map(w=>w.sport))],filter||'Deporte',x=>{filter=x==='Deporte'?'':x;render()})+pick(['Fuente','Hevy','Salud','Strava'],source||'Fuente',x=>{source=x==='Fuente'?'':x;render()})+'</div>'+
 (search?'':panel('',`<div class="row">${btn('‹',()=>move(-1))}<h2>${annual?year:local(month,{month:'long',year:'numeric'})}</h2>${btn('›',()=>move(1))}</div>`+
 (annual?'<div class="heat">'+picks+'</div>'+hint('De gris a verde · 0, 1, 2 o 3+ sesiones. Enero → diciembre.'):
 '<div class="week">'+mondayLabels.map(x=>'<small>'+x+'</small>').join('')+picks+'</div>'+hint('<i class="dot lime"></i> Running 　<i class="dot purple"></i> Fuerza 　<i class="dot blue"></i> Otros'))))+
 panel(search?'Resultados':local(date,{weekday:'long',day:'numeric',month:'long'}),sessions(results)+(!search?line('Pasos · iPhone',fmt(steps.get(date)?.steps)):''))+
 (search?'':dateInput(date,x=>{month=date=x;render()}))
}
const goalNames=['Entrenamientos','Días activos','Running · km','Fuerza · sesiones','Natación · sesiones','Ciclismo · sesiones','Horas','Pasos','Peso · kg × reps','Competición'];
function goals(){
 if(goalEdit!=null){
 const g=prefs.goals[goalEdit]||{},selected=g.type||goalNames[0];
 const opts=(a,k)=>a.map(v=>`<option ${v===k?'selected':''}>${esc(v)}</option>`).join('');
 return head('Tu objetivo')+`<form id="goal"><label>Objetivo<select name="type">${opts(goalNames,selected)}</select></label>
 <div id="rec"><label>Periodo<select name="period">${opts(['Semana','Mes'],g.period)}</select></label></div>
 <div id="race"><label>Competición<input name="name" maxlength="80" value="${esc(g.name)}"></label><label>Fecha<input type="date" name="date" value="${esc(g.date)}"></label></div>
 <div id="weight"><label>Ejercicio<select name="ex">${records(all).map(({e,k})=>`<option value="${esc(k)}" ${g.ex===k?'selected':''}>${esc(e.title)}</option>`).join('')}</select></label><label>Repeticiones mínimas<input type="number" min="1" name="reps" value="${esc(g.reps||1)}"></label></div>
 <label id="amount">Meta<input type="number" name="target" min="0.01" step="any" value="${esc(g.target)}"></label><button class="on wide">Guardar objetivo</button></form>`;
 }
 const current=prefs.goals.map((g,i)=>{
 const start=g.period==='Mes'?today.slice(0,7)+'-01':week(today);
 const a=all.filter(w=>day(w.start_time)>=start),type=goalNames.indexOf(g.type);
 const record=records(all).find(r=>r.k===g.ex);
 const values=[a.length,new Set(a.map(w=>day(w.start_time))).size,sum(a.filter(run).map(w=>w.distanceKm)),a.filter(lift).length,a.filter(w=>w.sport==='Natación').length,a.filter(w=>w.sport==='Ciclismo').length,sum(a.map(w=>sec(w)/3600)),sum([...steps].filter(([d])=>d>=start).map(([,v])=>v.steps)),peak((record?.history||[]).flatMap(r=>r.sets).filter(s=>s.reps>=g.reps).map(s=>s.weight_kg))];
 const n=values[type],diff=(Date.parse(g.date)-Date.parse(today))/86400000;
 return panel(esc(type===9?g.name:g.type),(type===9?line(esc(g.date),diff>0?diff+' días':diff===0?'Hoy':'Finalizada'):
 line(type===8?esc(record?.e.title||'Ejercicio')+' · '+fmt(g.reps)+' reps':esc(g.period)+' · desde '+short(start),fmt(n)+' / '+fmt(g.target))+(n!=null?'<progress max="'+Number(g.target)+'" value="'+n+'"></progress>':hint('Sin datos suficientes.')))+
 btn('Editar',()=>openView(()=>goalEdit=i),'link')+btn('Eliminar',async()=>{if(confirm('¿Eliminar este objetivo?')){prefs.goals.splice(i,1);await persist();render()}},'link'));
 }).join('');
 return head('Objetivos')+btn('+ Añadir objetivo',()=>openView(()=>goalEdit=prefs.goals.length),'on wide')+(current||hint('Define tu primera meta. La semana empieza el lunes. Las marcas de fuerza usan todo el historial.'));
}
async function persist(){await stored('preferences4',prefs)}
function download(data){
 const link=document.createElement('a');link.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));link.download='TrainingHub-privado-'+today+'.json';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}
function profile(){
 return head('Perfil')+hint('TRAINING HUB  /  0.4 · Europe/Madrid')+panel('Salud y Hevy',line('Sesiones en este dispositivo',all.length)+line('Hevy',rows.length)+line('Salud',health.workouts.length)+
 hint('Última consulta · '+(health.lastSync?local(health.lastSync,{dateStyle:'short',timeStyle:'short'}):'—'))+
 `<p id="syncState">${esc(statusText)}</p>`+
 (connection?btn('Actualizar',pull,'on')+btn('Desconectar y olvidar',async()=>{if(busy)return;await stored('access4',null);connection=null;statusText='Sin conectar';render()}):
 `<form id="connect"><label>Clave de lectura<input required type="password" autocomplete="off" name="secret" placeholder="READ_TOKEN"></label>
 <label><input type="checkbox" name="keep">Recordar en este dispositivo</label>
 <button class="on wide">Conectar y actualizar</button></form>`+hint('Solo en dispositivos personales. La clave cifrada y su llave se guardan en este navegador. Quien tenga acceso al navegador o ejecute código en este origen podría usarla.'))+
 hint('La web descarga los cambios al conectar y al volver a la pestaña. Objetivos y clasificaciones se guardan en este dispositivo.'))+
 panel('Revisar duplicados',suggestions.map(({a,b,k,joined,choice})=>{
 const choose=async v=>{if(busy)return;const h=structuredClone(health);h.decisions={...h.decisions,[k]:v};await save(rows,h);render()};
 return '<div class="pair">'+hint(esc(sourceLabel(a))+' · '+when(a)+' · '+clock(sec(a))+'<br>'+esc(sourceLabel(b))+' · '+when(b)+' · '+clock(sec(b)))+
 (joined?'Unidas '+btn('Separar',()=>choose('split')):btn('Unir',()=>choose('join'))+(choice==='split'?' Separadas':btn('Mantener separadas',()=>choose('split'))))+'</div>';
 }).join('')||hint('Sin coincidencias para revisar.'))+
 panel('Datos privados',btn('Guardar copia JSON',()=>download(backup()))+btn('Exportar unificado',()=>download(all))+
 '<label>Importar JSON de Salud, Hevy o copia<input type="file" id="file" accept=".json,application/json"></label>'+
 hint('La copia incluye ajustes y datos sin cifrar. Importar combina por ID y conserva la versión más reciente. Al restaurar una copia se recuperan también sus objetivos y clasificaciones. No subas tus datos a GitHub.')+hint(esc(prefs.log||''))+
 btn('Borrar datos del dispositivo',async()=>{if(busy||!confirm('¿Borrar la información local, los objetivos y el acceso recordado? La nube no se modifica.'))return;await stored('access4',null);connection=null;statusText='Sin conectar';prefs={goals:[],mapping:{}};await persist();await save([],empty());render()},'danger'))+
 hint('Borrar el almacenamiento elimina los datos locales. Apple Salud es la vía de entrada de Strava. Solo se identifica Strava cuando se conserva su origen.');
}
function adjustGoal(){
 const f=$('#goal');if(!f)return;
 const t=goalNames.indexOf(f.elements.type.value);
 for(const [id,show] of Object.entries({rec:t<8,race:t===9,weight:t===8,amount:t!==9})){
 const el=$('#'+id);el.hidden=!show;el.querySelectorAll('input,select').forEach(n=>{n.disabled=!show;n.required=show});
 }
}
function render(){
 today=day(Date.now());all=combined();steps=phoneDays('');
 actions=[];document.body.classList.toggle('light',!!prefs.light);
 const w=all.find(w=>unifyKey(w)===detail);
 root.className=(exercise||w&&lift(w)||!detail&&tab===1&&sport===1)?'purple':w&&other(w)||!detail&&tab===1&&sport===2?'blue':'';
 const picker=periods();list=all.filter(w=>day(w.start_time)>=from&&day(w.start_time)<=to);
 const sub=exercise||detail||goalEdit!==null;
 root.innerHTML=(!sub&&tab===0&&!all.length&&!steps.size?panel('Tus entrenamientos',connection?hint(busy?'Consultando tus datos…':'Sin sesiones recibidas.'):hint('Conecta tu cuenta de Training Hub para descargar las sesiones de Salud y Hevy.')+btn('Abrir Perfil →',()=>nav(4),'on')):'')+(sub?btn('‹  Volver',back,'link'):'')+
 (exercise?exercisePage():detail?detailPage(w):(tab<2?head(tab?'Deportes':'Tu actividad',picker)+strip():'')+[home,sports,agenda,goals,profile][tab]());
 $('nav').innerHTML=pages.map((p,i)=>btn(svgIcon(paths[i])+p,()=>nav(i),i===tab?'active':'')).join('');
 adjustGoal();
 for(const el of document.querySelectorAll('[data-f]')){
 const f=actions[el.dataset.f];
 const handler=async()=>{try{await f(el.value)}catch(e){toast(e.message)}};
 if(el.matches('input,select'))el.onchange=handler;
 else {el.onclick=handler;if(el.matches('g'))el.onkeydown=e=>{if(e.key==='Enter'||e.key===' ')handler()}}
 }
 if($('#find'))$('#find').oninput=e=>{search=e.target.value;const cursor=e.target.selectionStart;render();$('#find').focus({preventScroll:true});$('#find').setSelectionRange(cursor,cursor)};
 if($('#goal'))$('#goal').onchange=adjustGoal;
 if($('#file'))$('#file').onchange=async e=>{
 const file=e.target.files[0];if(!file)return;
 try{
 const raw=await file.text(),b=JSON.parse(raw);
 const msg=await ingest(raw);
 if(b.schema==='hub/v2'&&Array.isArray(b.preferences?.goals)&&b.preferences.goals.every(g=>g&&goalNames.includes(g.type))&&b.preferences.mapping&&Object.values(b.preferences.mapping).every(ns=>Array.isArray(ns)&&ns.length&&ns.every(n=>Number.isInteger(n)&&n>=0&&n<groups.length))){
 prefs.goals=b.preferences.goals;prefs.mapping=b.preferences.mapping;prefs.light=!!b.preferences.light;
 }
 prefs.log=local(Date.now(),{dateStyle:'short',timeStyle:'short'})+' · '+msg;
 }catch(err){prefs.log='No se pudo importar. '+(err instanceof SyntaxError?'JSON no válido.':err.message)}
 await persist();render()
 };
}
document.addEventListener('submit',async e=>{
 e.preventDefault();const f=e.target,data=new FormData(f);
 try{
 if(f.id==='connect'){
 const key=data.get('secret').trim();
 if(!/^[A-Za-z0-9_-]{32,128}$/.test(key))return toast('Introduce la clave de lectura sin Bearer.');
 if(busy)return;
 connection={url:endpoint,key};await pull();
 if(connection){
 await stored('access4',null);
 if(data.has('keep')){try{await remember(key);toast('Acceso guardado en este dispositivo')}catch{toast('Conexión activa. Este navegador no ha guardado la clave.')}}
 }
 render();
 }else if(f.id==='map'){
 const p=+data.get('main');prefs.mapping[exercise]=[...new Set([p,...data.getAll('extra').map(Number)])];await persist();render();toast('Clasificación guardada');
 }else if(f.id==='goal'){
 const g=Object.fromEntries(data);if(g.type==='Peso · kg × reps'&&!g.ex)return toast('Primero registra un ejercicio.');
 if(g.target)g.target=Number(g.target);if(g.reps)g.reps=Number(g.reps);
 prefs.goals[goalEdit]=g;await persist();back();
 }
 }catch(err){toast(err.message)}
});
$('[data-a="home"]').onclick=()=>nav(0);
$('#theme').onclick=async()=>{prefs.light=!prefs.light;render();await persist()};
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!editing()){if(connection)pull();else render()}});
boot();
