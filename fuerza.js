'use strict';
// Cada serie suma una vez al grupo principal. Los secundarios solo se señalan.
const groups=['Sin clasificar','Pecho','Dorsales','Hombros','Bíceps','Tríceps','Espalda alta','Abdominales','Cuádriceps','Isquios','Glúteos','Gemelos','Aductores','Antebrazos','Lumbar'];
const patterns=[
 [/elevacion lateral|lateral raise/,[3]],[/press de hombros|shoulder press|militar/,[3,5]],
 [/triceps/,[5]],[/biceps|predicador|preacher curl|curl martillo/,[4,13]],
 [/jalon al pecho|lat pulldown|dominada/,[2,4,6]],[/remo|rowing/,[6,2,4]],
 [/press de pecho|press banca|press de banca|bench press|chest press/,[1,5,3]],
 [/apertura|chest fly/,[1]],[/pantorrilla|gemelo|calf/,[11]],
 [/abduccion de cadera|hip thrust/,[10]],[/aduccion de cadera/,[12]],
 [/curl de pierna|leg curl|femoral/,[9]],[/extension de pierna|leg extension/,[8]],
 [/sentadilla|squat|leg press|prensa de pierna/,[8,10]],[/peso muerto rumano/,[9,10,14]],[/crunch|plancha/,[7]]];
const clean=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim();
const exKey=e=>'e:'+String(e.exercise_template_id||clean(e.title));
const muscles=e=>prefs.mapping[exKey(e)]||patterns.find(([r])=>r.test(clean(e.title)))?.[1]||[0];
function records(a){
 const m=new Map();
 for(const w of a)for(const e of w.exercises){
 const k=exKey(e);if(!m.has(k))m.set(k,{e,k,history:[]});
 const h=m.get(k).history;
 if(h.at(-1)?.w===w)h.at(-1).sets.push(...e.sets);else h.push({w,sets:[...e.sets]});
 }
 return [...m.values()];
}
const describeSet=s=>unit(s.weight_kg,'kg')+' × '+fmt(s.reps);
function series(e){
 return (e.notes?hint(esc(e.notes)):'')+e.sets.map((s,i)=>line((i+1)+' · '+esc(({normal:'Normal',warmup:'Calentamiento',failure:'Fallo',dropset:'Descendente'})[s.type]||s.type||'—'),describeSet(s)+(s.duration_seconds!=null?' · '+clock(s.duration_seconds):'')+(s.distance_meters!=null?' · '+unit(s.distance_meters,'m'):'')+(s.rpe!=null?' · RPE '+fmt(s.rpe):''))).join('');
}
function anatomy(counts,secondary){
 const max=Math.max(1,...counts);
 function side(rear){
 const shapes=rear?[[6,'M1 34L10 28L24 35L15 51L1 64Z'],[2,'M2 66L19 49L14 76L6 83Z'],[14,'M1 71L10 85L1 90Z'],[5,'M23 45L33 43L37 64L28 67Z'],[10,'M1 93Q16 80 20 95L21 109Q8 116 1 108Z'],[9,'M3 113L21 113L17 149L7 149Z'],[11,'M7 155Q3 177 13 187Q23 169 17 155Z']]:
 [[1,'M1 36Q10 30 21 38L18 51Q11 57 1 52Z'],[4,'M24 46L32 44L36 64Q31 70 27 64Z'],[7,'M1 56L13 56L11 83L1 91Z'],[12,'M2 99L10 106L6 132Z'],[8,'M13 94L20 93Q26 119 17 148L8 146Z'],[11,'M16 156Q21 170 12 188L13 157Z']];
 shapes.push([3,'M21 34Q33 33 33 45L22 45L18 40Z'],[13,'M29 70L38 66L45 92L40 95Z']);
 const half='<path fill="var(--skin)" d="M0 24L8 22L9 29L27 34Q35 36 35 51L38 64L46 92L49 103L44 107L38 97L27 71L21 54L16 78Q26 101 22 124L18 150Q23 162 16 188L21 199H7L8 187L5 154L1 111L0 110Z"/>'+shapes.map(([n,d])=>`<path d="${d}" fill="${counts[n]?'#b162ff':secondary.has(n)?'#d6b7ef':'var(--skin)'}" fill-opacity="${counts[n] ? .52+.48*counts[n]/max : 1}" ${act(()=>focusMuscle(n))}><title>${groups[n]}</title></path>`).join('');
 return `<svg viewBox="-51 0 102 204" aria-label="Vista ${rear?'posterior':'frontal'}" stroke="var(--panel)" stroke-width="1">${half}<g transform="scale(-1 1)">${half}</g><ellipse cy="15" rx="10" ry="13" fill="var(--skin)"/></svg>`;
 }
 return '<div class="body">'+side(false)+side(true)+'</div>';
}
function focusMuscle(n){muscle=muscle===groups[n]?'':groups[n];render();$('#muscles')?.scrollIntoView({block:'nearest'})}
function musclePanel(data){
 const counts=groups.map(()=>0),secondary=new Set();
 for(const {e,history} of data){
 const [p,...sec]=muscles(e);counts[p]+=history.flatMap(r=>r.sets).length;
 sec.forEach(n=>secondary.add(n));
 }
 const options=groups.map((g,i)=>counts[i]||secondary.has(i)?btn(g+' · '+counts[i],()=>focusMuscle(i),muscle===g?'on':''):'').join('');
 return panel('Músculos trabajados',anatomy(counts,secondary)+`<div id="muscles" class="chips">${options}</div>`+
 hint('Morado · series principales. Lila · participación secundaria. Gris · sin asignación en esta selección. Toca una zona para filtrar.')+
 (muscle?btn('Quitar filtro · '+esc(muscle),()=>{muscle='';render()},'link'):''));
}
function matches(e){return !muscle||muscles(e).map(i=>groups[i]).includes(muscle)}
function goEx(e){openView(()=>{exercise=exKey(e);mode='Peso máximo';loadKg=null;exPeriod='30';muscle=''})}
function strengthPage(a){
 const data=records(a),s=data.flatMap(r=>r.history.flatMap(h=>h.sets));
 const distribution=[0,0,0];
 for(const r of data){const p=muscles(r.e)[0];distribution[p>=8&&p<=12?1:[1,2,3,4,5,6,13].includes(p)?0:2]+=r.history.flatMap(v=>v.sets).length}
 const x=data.sort((a,b)=>b.history.length-a.history.length).filter(r=>matches(r.e));
 return grid(stat('Sesiones',a.length),stat('Series registradas',s.length||'—'))+
 (data.length?'<div class="cols"><div>'+musclePanel(data)+panel('Series por zona',line('Tren superior',distribution[0])+line('Tren inferior',distribution[1])+line('Zona media o sin clasificar',distribution[2])+hint('Incluye los calentamientos. El número de series describe el trabajo registrado y no mide crecimiento muscular.'))+'</div><div>'+panel('Progresión por ejercicio',x.map(({e,history})=>btn(`<span>${esc(e.title)}<small>${groups[muscles(e)[0]]} · ${history.length} sesiones</small></span><b>${history.flatMap(v=>v.sets).length} series</b> ›`,()=>goEx(e),'session')).join('')||hint('Sin ejercicios asociados.'))+'</div></div>':'')+panel('Sesiones de fuerza',sessions(a));
}
let mode='Peso máximo',loadKg=null,exPeriod='30';
function exercisePage(){
 const rec=records(all.filter(lift)).find(r=>r.k===exercise);if(!rec)return hint('Sin historial');
 const {e,history}=rec,periods=['30 días','3 meses','6 meses','Este año','Todo'];
 const cutoff=exPeriod==='30'?shift(today,-29):exPeriod==='Este año'?today.slice(0,4)+'-01-01':exPeriod==='Todo'?'':monthsAgo(exPeriod==='3 meses'?3:6);
 const h=history.filter(v=>day(v.w.start_time)>=cutoff),a=h.flatMap(v=>v.sets);
 const best=s=>[...s].filter(r=>r.weight_kg!=null).sort((a,b)=>b.weight_kg-a.weight_kg||b.reps-a.reps)[0];
 const weights=[...new Set(a.map(s=>s.weight_kg).filter(Number.isFinite))].sort((a,b)=>b-a);
 if(!weights.includes(loadKg))loadKg=weights[0];
 const points=[...h].reverse().map(v=>{
 const s=v.sets;
 return [short(day(v.w.start_time)),mode==='Peso máximo'?best(s)?.weight_kg:mode==='Volumen'?sum(s.map(mass)):sum(s.filter(u=>u.weight_kg===loadKg).map(u=>u.reps))]});
 const axis=mode==='Repeticiones'?' reps':' kg';
 const list=muscles(e);
 const controls=`<details><summary>Editar músculos · ${groups[list[0]]}</summary><form id="map"><label>Principal<select name="main">${groups.map((g,i)=>`<option value="${i}" ${list[0]===i?'selected':''}>${g}</option>`).join('')}</select></label>Secundarios<div class="checks">${groups.slice(1).map((g,i)=>`<label><input type="checkbox" name="extra" value="${i+1}" ${list.slice(1).includes(i+1)?'checked':''}>${g}</label>`).join('')}</div><button class="on">Guardar clasificación</button></form></details>`;
 return head(e.title)+line(groups[list[0]],pick(periods,exPeriod==='30'?'30 días':exPeriod,x=>{exPeriod=x==='30 días'?'30':x;render()}))+(h.length?
 `<section class="hero"><small>ÚLTIMA SESIÓN · ${short(day(h[0].w.start_time))}</small><em>${best(h[0].sets)?describeSet(best(h[0].sets)):'—'}</em>Mayor carga · ${h[0].sets.length} series · ${fmt(sum(h[0].sets.map(s=>s.reps)))} reps</section>`+
 panel('Evolución',toggle(['Peso máximo','Repeticiones','Volumen'],mode,x=>{mode=x;render()})+
 (mode==='Repeticiones'&&weights.length?line('Reps totales con',pick(weights.map(k=>k+' kg'),loadKg+' kg',x=>{loadKg=parseFloat(x);render()})):'')+
 hint(mode==='Volumen'?'kg × repeticiones con ambos datos disponibles':mode==='Peso máximo'?'Carga máxima por sesión · kg':'Repeticiones por sesión')+plot(points,axis))+
 panel('Marcas del periodo',line('Mayor carga',best(a)?describeSet(best(a)):'—')+'<details><summary>Mejor carga por repeticiones</summary>'+[...new Set(a.map(s=>s.reps).filter(Number.isFinite))].sort((a,b)=>a-b).map(n=>line(n+' reps',unit(best(a.filter(s=>s.reps===n))?.weight_kg,'kg'))).join('')+'</details>')+
 panel('Historial · '+h.length,h.map(r=>`<details><summary>${when(r.w)} · ${r.sets.length} series</summary>${series(r)}</details>`).join('')):hint('Sin sesiones en este periodo. Amplía el filtro.'))+controls;
}
