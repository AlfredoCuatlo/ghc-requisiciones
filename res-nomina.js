/* ================= NÓMINA (residente) ================= */
const DIAS=['L','M','M','J','V','S','D'];
const DIAS_L=['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'];
const BLK_COLORS=['#1B4F72','#1A5C38','#7A4F00','#3B2FA0','#991B1B','#0E6B6B','#6B3A0E'];
const NOM_ST={'Borrador':'st-Pendiente','Enviada':'st-En-compra','En revisión':'st-OC-parcial','Aprobada':'st-100-con-OC','Pagada':'st-Pagada'};
const nchip=s=>`<span class="bdg ${NOM_ST[s]||'st-Pendiente'}">${esc(s)}</span>`;
function mxNow(){return new Date(new Date().toLocaleString('en-US',{timeZone:'America/Mexico_City'}))}
function isoD(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
function mondayOf(d){const x=new Date(d);x.setHours(12,0,0,0);const w=(x.getDay()+6)%7;x.setDate(x.getDate()-w);return x}
function isoWeek(d){const t=new Date(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate()));const day=t.getUTCDay()||7;t.setUTCDate(t.getUTCDate()+4-day);const y=t.getUTCFullYear();const w=Math.ceil(((t-Date.UTC(y,0,1))/864e5+1)/7);return{anio:y,semana:w}}
function addDays(iso,n){const d=new Date(iso+'T12:00:00');d.setDate(d.getDate()+n);return isoD(d)}
function nthMonday(y,m,n){const d=new Date(y,m,1,12);while(d.getDay()!==1)d.setDate(d.getDate()+1);d.setDate(d.getDate()+7*(n-1));return isoD(d)}
function festivosMX(y){const f=[`${y}-01-01`,nthMonday(y,1,1),nthMonday(y,2,3),`${y}-05-01`,`${y}-09-16`,nthMonday(y,10,3),`${y}-12-25`];if((y-2024)%6===0)f.push(`${y}-10-01`);return f}
function weekLabel(s){const a=new Date(s.semana_inicio+'T12:00:00'),b=new Date(addDays(s.semana_inicio,6)+'T12:00:00');const o={day:'numeric',month:'short'};return`S${s.semana} · ${a.toLocaleDateString('es-MX',o)} – ${b.toLocaleDateString('es-MX',o)}`}
function deadline(s){return new Date(addDays(s.semana_inicio,3)+'T23:59:59-06:00')}
const NOM={puestos:[],trab:[],sol:null,blocks:[],lines:[],saving:0,ocup:{}};
const NQK=()=>'ghc-nomq-'+S.me.email;
function nqGet(){try{return JSON.parse(localStorage.getItem(NQK())||'[]')}catch(e){return[]}}
function nqSet(q){try{localStorage.setItem(NQK(),JSON.stringify(q))}catch(e){}}
async function nomUpdate(table,key,id,row){
  const {data:_d,error}=await sb.from(table).update(row).eq(key,id).select();const data=Array.isArray(_d)?_d[0]:_d;
  if(error){if(!navigator.onLine||/fetch|network/i.test(error.message||'')){const q=nqGet().filter(x=>!(x.table===table&&x.id===id));q.push({table,key,id,row:{...(q.find(x=>x.table===table&&x.id===id)||{}).row,...row}});nqSet(q);nomCache();toast('Sin señal: se guardará al reconectar');return null}toast(error.message,'err');return null}
  return data;
}
async function nqFlush(){const q=nqGet();if(!q.length)return;const left=[];
  for(const x of q){const {error}=await sb.from(x.table).update(x.row).eq(x.key,x.id);if(error)left.push(x)}
  nqSet(left);if(q.length>left.length){toast(`Sincronizados ${q.length-left.length} cambio(s) de nómina`,'ok');if(NOM.sol&&location.hash==='#nom/'+NOM.sol.sol_uuid)nomLoad(NOM.sol.sol_uuid)}}
window.addEventListener('online',()=>setTimeout(nqFlush,800));
function nomCache(){if(NOM.sol)try{localStorage.setItem('ghc-nomc-'+NOM.sol.sol_uuid,JSON.stringify({sol:NOM.sol,blocks:NOM.blocks,lines:NOM.lines}))}catch(e){}}

async function nomLoadCatalogs(){
  const [p,t]=await Promise.all([sb.from('nom_puesto').select('*').eq('activo',true).order('orden'),sb.from('nom_trabajador').select('*').neq('estatus','Baja').order('nombre').limit(3000)]);
  NOM.puestos=p.data||[];NOM.trab=t.data||[];
}
function navSeg(active){return`<nav class="tabs5">${[['mat','#','📦','Material'],['nom','#nomina','👷','Nómina'],['sub','#sub','🏗','Subcontratos'],['des','#des','🔨','Destajos'],...(typeof pagPuede==='function'&&pagPuede()?[['pag','#pagos','💸','Pagos']]:[])].map(([k,h,i,l])=>`<a href="${h}" class="${active===k?'on':''}"><span>${i}</span>${l}</a>`).join('')}</nav>`}

async function viewNominaList(){
  setHeader('Nómina','GHC · Residente',false);setBar('');
  const m=$('#main');m.innerHTML=navSeg('nom')+'<div class="center"><div class="spin d"></div></div>';
  const {data,error}=await sb.from('nom_solicitud').select('*,bloques:nom_bloque(bloque_uuid,codigo,total,estatus,fuera_rango,revision_nota,project:project_uuid(project_id,project_name),oc:oc_uuid(oc_number,status))').eq('residente_email',S.me.email).order('semana_inicio',{ascending:false}).limit(60);
  if(error){m.innerHTML=navSeg('nom')+`<div class="empty">${esc(error.message)}</div>`;return}
  const mon=isoD(mondayOf(mxNow()));const cur=(data||[]).find(s=>s.semana_inicio===mon);
  const prev=(data||[]).find(s=>s.semana_inicio<mon);
  const lim=deadline({semana_inicio:mon});const left=lim-new Date();
  m.innerHTML=navSeg('nom')+`
   <div class="dcard"><div class="dcard-hd"><div><div class="dnum">SEMANA EN CURSO</div><div class="dtit">${esc(weekLabel({semana_inicio:mon,...isoWeek(new Date(mon+'T12:00:00'))}))}</div>
    <div class="dsub">${left>0?`Se envía antes del jueves 11:59 p.m. · faltan ${Math.floor(left/864e5)} d ${Math.floor(left%864e5/36e5)} h`:'<b style="color:var(--red)">Ya pasó el jueves: se enviará como tardía</b>'}</div></div>${cur?nchip(cur.estatus):''}</div>
    <div class="dcard-bd"><div class="minirow" style="margin-top:0">
     ${cur?`<a class="btn" style="flex:1" href="#nom/${cur.sol_uuid}">${cur.estatus==='Borrador'?'Continuar nómina':'Ver nómina'}</a>`:`<button class="btn" style="flex:1" id="nn-new">＋ Nueva nómina</button>${prev?`<button class="btn sec" style="flex:1" id="nn-rep">⟳ Repetir semana pasada</button>`:''}`}
    </div></div></div>
   <a class="ritem" href="#trab" style="display:flex;align-items:center;gap:10px"><span style="font-size:22px">👥</span><span style="flex:1"><b>Mis trabajadores</b><div class="ri-sub">Datos, alta y baja del IMSS, DC-3, contratos y SUA</div></span><span class="mut">›</span></a>
   <p class="stitle">Mis nóminas</p><div class="nlist">
   ${(data||[]).length?(data||[]).map(s=>{const tot=(s.bloques||[]).reduce((a,b)=>a+Number(b.total||0),0);return`<a class="ritem" href="#nom/${s.sol_uuid}">
     <div class="row between"><span class="ri-num">${esc(weekLabel(s))}</span><span>${s.tardia?'<span class="bdg b-urg">Tardía</span> ':''}${nchip(s.estatus)}</span></div>
     ${(s.bloques||[]).map(b=>`<div class="ri-sub" style="margin-top:3px"><b class="mono" style="color:var(--acc)">${esc(b.codigo||'')}</b> · ${esc(b.project?.project_name||'')} · ${fMoney(b.total)} ${b.oc?'· '+esc(b.oc.oc_number):''} ${b.estatus!==s.estatus?nchip(b.estatus):''}${b.revision_nota&&b.estatus==='Borrador'?`<div style="color:var(--red)">↩ ${esc(b.revision_nota)}</div>`:''}</div>`).join('')}
     <div class="row between ri-sub" style="margin-top:5px"><span>${(s.bloques||[]).length} obra(s)</span><b class="mono">${fMoney(tot)}</b></div></a>`}).join(''):'<div class="empty">Aún no has enviado nóminas.</div>'}</div>`;
  const nb=$('#nn-new');if(nb)nb.onclick=()=>nomCreate(mon,null);
  setMenu(cur?[['👥','Mis trabajadores (IMSS, DC-3, contratos)',()=>location.hash='trab'],['👷',cur.estatus==='Borrador'?'Continuar nómina de esta semana':'Ver nómina de esta semana',()=>location.hash='nom/'+cur.sol_uuid]]:[['＋','Nueva nómina',()=>nomCreate(mon,null)],...(prev?[['⟳','Repetir semana pasada',()=>nomCreate(mon,prev)]]:[])]);
  const rp=$('#nn-rep');if(rp)rp.onclick=()=>nomCreate(mon,prev);
  S.channel=sb.channel('nomlist').on('postgres_changes',{event:'UPDATE',schema:'ops',table:'nom_solicitud',filter:`residente_email=eq.${S.me.email}`},debounce(()=>{if(location.hash==='#nomina')viewNominaList()},500)).subscribe();
}
async function nomCreate(mon,prev){
  const w=isoWeek(new Date(mon+'T12:00:00'));
  const {data:s,error}=await sb.from('nom_solicitud').insert({residente_email:S.me.email,residente_nombre:S.me.nombre||S.me.email,resident_id:S.me.resident_id||null,semana_inicio:mon,anio:w.anio,semana:w.semana}).select().single();
  if(error)return toast(error.message,'err');
  if(prev){
    const {data:bs}=await sb.from('nom_bloque').select('*,lineas:nom_linea(*)').eq('sol_uuid',prev.sol_uuid).order('orden');
    for(const b of bs||[]){
      const {data:nb,error:e1}=await sb.from('nom_bloque').insert({sol_uuid:s.sol_uuid,project_uuid:b.project_uuid,rfp_uuid:b.rfp_uuid,orden:b.orden,dias_jornada:b.dias_jornada,he_valor:b.he_valor,viatico_residente:b.viatico_residente,nocturno_pct:b.nocturno_pct??25}).select().single();
      if(e1){toast(e1.message,'err');continue}
      const ls=(b.lineas||[]).map(l=>({bloque_uuid:nb.bloque_uuid,trab_uuid:l.trab_uuid,orden:l.orden,nombre:l.nombre,puesto:l.puesto,nss:l.nss,sueldo_semanal:l.sueldo_semanal,dias:l.dias,noches:l.noches||[0,0,0,0,0,0,0],nocturno_pct:l.nocturno_pct,horas_extra:0,he_valor:l.he_valor,dia_extra_valor:l.dia_extra_valor,festivo_valor:l.festivo_valor,viatico:l.viatico,justificacion:l.justificacion}));
      if(ls.length)await sb.from('nom_linea').insert(ls);
    }
    toast('Copiada la semana pasada: revisa días y horas extra','ok');
  }
  location.hash='nom/'+s.sol_uuid;
}

async function viewNomina(id){
  setHeader('Nómina','',true);setBar('');
  $('#main').innerHTML='<div class="center"><div class="spin d"></div></div>';
  if(!NOM.puestos.length)await nomLoadCatalogs();
  await getProjects();
  await nomLoad(id);
  S.channel=sb.channel('nom-'+id).on('postgres_changes',{event:'UPDATE',schema:'ops',table:'nom_bloque',filter:`sol_uuid=eq.${id}`},p=>{
    const b=NOM.blocks.find(x=>x.bloque_uuid===p.new.bloque_uuid);if(b&&b.estatus!==p.new.estatus){toast(`${p.new.codigo}: ${p.new.estatus}`,'ok');nomLoad(id)}}).subscribe();
}
async function nomLoad(id){
  await nqFlush();
  if(!navigator.onLine){const c=JSON.parse(localStorage.getItem('ghc-nomc-'+id)||'null');if(c){Object.assign(NOM,c);toast('Sin señal: mostrando lo último guardado en el celular');return nomRender()}}
  const [s,b]=await Promise.all([sb.from('nom_solicitud').select('*').eq('sol_uuid',id).single(),sb.from('nom_bloque').select('*,project:project_uuid(project_id,project_name,client:client_id(client_name)),rfp:rfp_uuid(rfp_number,titulo),oc:oc_uuid(oc_number,status)').eq('sol_uuid',id).order('orden').order('created_at')]);
  if(s.error){$('#main').innerHTML='<div class="empty">No se encontró la nómina.</div>';return}
  NOM.sol=s.data;NOM.blocks=b.data||[];
  const ids=NOM.blocks.map(x=>x.bloque_uuid);
  NOM.lines=ids.length?((await sb.from('nom_linea').select('*').in('bloque_uuid',ids).order('orden').order('created_at')).data||[]):[];
  const pend=nqGet();pend.filter(x=>x.table==='nom_linea').forEach(x=>{const l=NOM.lines.find(y=>y.linea_uuid===x.id);if(l)Object.assign(l,x.row)});
  const oc=await sb.rpc('nom_dias_ocupados',{p_semana:NOM.sol.semana_inicio,p_excluir:id});NOM.ocup={};
  (oc.data||[]).forEach(r=>{(r.dias||[]).forEach((v,i)=>{if(+v===1)(NOM.ocup[r.trab_uuid+':'+i]=NOM.ocup[r.trab_uuid+':'+i]||[]).push(r.residente)})});
  nomCache();nomRender();
}
const nomEditable=()=>!!NOM.sol&&NOM.sol.estatus==='Borrador';
const blkEditable=b=>nomEditable()&&b.estatus==='Borrador';
function nomSubRes(lines,b){const t={nom:0,he:0,via:0,aj:0};lines.forEach(l=>{const c=calcLine(l,b),v=Number(l.viatico||0),a=Number(l.ajuste||0);t.he+=c.heMonto;t.via+=v;t.aj+=a;t.nom+=c.imp-c.heMonto-v-a});
  const vr=Number(b.viatico_residente||0),tot=t.nom+t.he+t.via+t.aj+vr;const r=(l,v,k)=>`<div class="row between" style="${k?'border-top:1px solid var(--bdr);margin-top:4px;padding-top:5px;font-weight:700':''}"><span>${l}</span><span class="mono">${fMoney(v)}</span></div>`;
  return`<div class="nsub" style="padding:8px 12px 10px;font-size:12px;background:var(--s2,#F6F7F9);border-top:1px solid var(--bdr)">${r('Nómina (días)',t.nom)}${r('Horas extra',t.he)}${r('Viáticos de trabajadores',t.via)}${t.aj?r('Ajustes',t.aj):''}${vr?r('Mi viático',vr):''}${r('Subtotal del bloque',tot,1)}</div>`}
function calcLine(l,b){
  const fest=(NOM.sol.festivos||[]).map(f=>Math.round((new Date(f+'T12:00:00')-new Date(NOM.sol.semana_inicio+'T12:00:00'))/864e5));
  const diario=b.dias_jornada?Number(l.sueldo_semanal||0)/b.dias_jornada:0;let norm=0,desc=0,dom=0,fw=0;
  (l.dias||[]).forEach((v,i)=>{if(+v===1){if(i<b.dias_jornada)norm++;else{desc++;if(i===6)dom++}if(fest.includes(i))fw++}});
  const diaLey=diario*2,festLey=diario*2,heLey=diario/8*2;
  const dia=l.dia_extra_valor!=null&&l.dia_extra_valor!==''?+l.dia_extra_valor:diaLey;
  const fv=l.festivo_valor!=null&&l.festivo_valor!==''?+l.festivo_valor:festLey;
  const negHe=(l.he_valor!=null&&l.he_valor!=='')||(b.he_valor!=null&&b.he_valor!=='');
  const he=l.he_valor!=null&&l.he_valor!==''?+l.he_valor:(b.he_valor!=null&&b.he_valor!==''?+b.he_valor:heLey);
  const hd=(l.he_dias||[]).reduce((s,v)=>s+Number(v||0),0);const hx=hd>0?hd:Number(l.horas_extra||0);const heMonto=negHe?hx*he:Math.min(hx,9)*heLey+Math.max(hx-9,0)*diario/8*3;
  const prima=(l.dia_extra_valor==null||l.dia_extra_valor==='')?dom*diario*.25:0;
  const fnt=Number(l.detalle?.festivos_no_trab||0);
  const noct=(l.dias||[]).filter((v,i)=>+v===1&&+((l.noches||[])[i]||0)===1).length;
  const npct=Math.min(50,Math.max(0,l.nocturno_pct!=null&&l.nocturno_pct!==''?+l.nocturno_pct:Number(b.nocturno_pct??25)));const nmonto=noct*diario*npct/100;
  const imp=norm*diario+fnt*diario+desc*dia+prima+fw*fv+heMonto+nmonto+Number(l.viatico||0)+Number(l.ajuste||0);
  const p=NOM.puestos.find(x=>x.puesto===l.puesto)||{};
  const fuera=(p.sueldo_min!=null&&+l.sueldo_semanal<+p.sueldo_min)||(p.sueldo_max!=null&&+l.sueldo_semanal>+p.sueldo_max);
  return{diario,norm,desc,dom,fw,fnt,diaLey,festLey,heLey,dia,fv,he,heMonto,negHe,prima,noct,npct,nmonto,imp:Math.round(imp*100)/100,fuera,p};
}
function otherConflicts(l){const out=[];(l.dias||[]).forEach((v,i)=>{if(+v===1&&l.trab_uuid&&NOM.ocup[l.trab_uuid+':'+i])out.push(DIAS_L[i]+' con '+NOM.ocup[l.trab_uuid+':'+i].join(', '))});return out}
function dupDays(){
  const m={};const d=new Set();
  NOM.lines.forEach(l=>{if(otherConflicts(l).length)d.add(l.linea_uuid)});
  NOM.lines.forEach(l=>{if(!l.trab_uuid)return;(l.dias||[]).forEach((v,i)=>{if(+v===1){const k=l.trab_uuid+':'+i;if(m[k]&&m[k]!==l.bloque_uuid){d.add(l.linea_uuid);d.add(m[k+'L'])}else{m[k]=l.bloque_uuid;m[k+'L']=l.linea_uuid}}})});
  return d;
}
/* ---------- Pantalla de nómina: lista de asistencia ---------- */
const MODE={};
const hasHe=l=>(l.he_dias||[]).some(v=>+v>0);
function lineIssues(l,b){const c=calcLine(l,b);const out=[];
  if(!(num(l.sueldo_semanal)>0))out.push({k:'sueldo',t:'Falta sueldo'});
  if(c.fuera&&!(l.justificacion||'').trim())out.push({k:'motivo',t:'Sueldo fuera de rango: falta motivo'});
  if(num(l.ajuste)!==0&&!(l.ajuste_nota||'').trim())out.push({k:'ajuste',t:'Ajuste sin motivo'});
  if(dupDays().has(l.linea_uuid))out.push({k:'dup',t:otherConflicts(l).length?'Ya está en otra nómina: '+otherConflicts(l).join(', '):'Día repetido en otra obra'});
  return out}
function nomRender(){
  if(!NOM.sol||location.hash!=='#nom/'+NOM.sol.sol_uuid)return;
  const s=NOM.sol,ed=nomEditable(),m=$('#main');
  setHeader('Nómina S'+s.semana,weekLabel(s),true);
  const today=isoD(mxNow());const dates=[...Array(7)].map((_,i)=>addDays(s.semana_inicio,i));
  const grand=NOM.blocks.reduce((a,b)=>a+NOM.lines.filter(l=>l.bloque_uuid===b.bloque_uuid).reduce((x,l)=>x+calcLine(l,b).imp,0)+Number(b.viatico_residente||0),0);
  const lim=deadline(s);const nIss=NOM.blocks.reduce((a,b)=>a+NOM.lines.filter(l=>l.bloque_uuid===b.bloque_uuid).filter(l=>lineIssues(l,b).length).length,0);
  m.innerHTML=`<div class="nhead"><div><div class="dnum">${esc(weekLabel(s))}</div>
     <div class="ri-sub">${s.enviada_at?'Enviada '+fDT(s.enviada_at):(new Date()>lim?'<b style="color:var(--red)">Fuera de tiempo: se enviará como tardía</b>':'Envíala antes del jueves '+lim.toLocaleDateString('es-MX',{day:'numeric',month:'short'})+', 11:59 p.m.')}</div></div>
     <div style="text-align:right">${nchip(s.estatus)}${s.tardia?' <span class="bdg b-urg">Tardía</span>':''}</div></div>
   ${(s.festivos||[]).length?`<div class="fest-note">🇲🇽 Festivo oficial: <b>${(s.festivos||[]).map(d=>new Date(d+'T12:00:00').toLocaleDateString('es-MX',{weekday:'long',day:'numeric'})).join(', ')}</b></div>`:''}
   ${NOM.blocks.map((b,bi)=>blockHtml(b,bi,blkEditable(b),dates,today)).join('')}
   ${ed?'<button class="btn-add" id="nb-add">＋ Agregar otra obra</button>':''}
   ${!NOM.blocks.length?'<div class="empty">Empieza agregando la obra donde trabajó tu cuadrilla.</div>':''}`;
  const add=$('#nb-add');if(add)add.onclick=addBlock;
  m.querySelectorAll('.nblk').forEach(el=>bindBlock(el));
  if(ed&&NOM.blocks.length)setBar(`<div style="flex:1;min-width:0"><div class="albl">Total</div><b class="mono" style="font-size:16px">${fMoney(grand)}</b></div><button class="btn" style="flex:1.4" id="nm-send">${nIss?'⚠ Revisar y enviar':'Enviar nómina'}</button>`);
  else if(!ed&&NOM.blocks.length&&NOM.blocks.every(b=>b.estatus==='Enviada'))setBar(`<button class="btn ghost" id="nm-edit">✎ Editar (aún no la revisan)</button>`);
  else setBar('');
  const sd=$('#nm-send');if(sd)sd.onclick=sendNomina;
  const edB=NOM.blocks.filter(b=>blkEditable(b));const canReopen=!ed&&NOM.blocks.length&&NOM.blocks.every(b=>b.estatus==='Enviada');
  setMenu([...(canReopen?[['✎','Editar nómina (aún no la revisan)',()=>$('#nm-edit')?.click()]]:[]),
    ...(ed?[['＋','Agregar otra obra',addBlock]]:[]),
    ...edB.map(b=>['👷','Agregar trabajadores · '+(b.project?.project_name||'obra').slice(0,22),()=>pickWorkers(b)]),
    ...edB.map(b=>['⚙','Opciones · '+(b.project?.project_name||'obra').slice(0,22)+' (viático, noche)',()=>blockOptions(b)]),
    ...(edB.length?[['✓','Marcar asistencia a todos',()=>bulkDays(edB[0])],['⏱','Mismas horas extra a todos',()=>bulkHe(edB[0])]]:[]),
    ...(ed&&NOM.blocks.length?[['📤','Enviar nómina',sendNomina]]:[]),
    ['📋','Ver mis nóminas',()=>location.hash='nomina']]);
  const ee=$('#nm-edit');if(ee)ee.onclick=async()=>{await sb.from('nom_bloque').update({estatus:'Borrador'}).eq('sol_uuid',s.sol_uuid).eq('estatus','Enviada');await sb.from('nom_solicitud').update({estatus:'Borrador'}).eq('sol_uuid',s.sol_uuid);nomLoad(s.sol_uuid)};
}
function blockHtml(b,bi,ed,dates,today){
  const col=BLK_COLORS[bi%BLK_COLORS.length];const mode=MODE[b.bloque_uuid]||'dias';
  const lines=NOM.lines.filter(l=>l.bloque_uuid===b.bloque_uuid);
  const sub=lines.reduce((a,l)=>a+calcLine(l,b).imp,0)+Number(b.viatico_residente||0);
  const fest=NOM.sol.festivos||[];
  return`<div class="nblk" data-b="${b.bloque_uuid}" style="--bc:${col}">
   <div class="nblk-hd"><div style="min-width:0"><div class="nblk-obra">${esc(b.project?.project_name||'')}</div>
     <div class="nblk-sub">${esc(b.project?.project_id||'')} · RFP ${esc(b.rfp?.rfp_number||'')}</div>${b.codigo?`<div class="nblk-code">${esc(b.codigo)}</div>`:''}</div>
     <div style="text-align:right;flex:none">${nchip(b.estatus)}${b.oc?`<div class="nblk-sub" style="margin-top:4px">${esc(b.oc.oc_number)}</div>`:''}${ed?`<div><button class="nb-opt" title="Opciones de esta obra">⚙</button></div>`:''}</div></div>
   ${b.revision_nota&&b.estatus==='Borrador'?`<div class="warn" style="margin:8px 10px 0">↩ Compras la regresó: ${esc(b.revision_nota)}</div>`:''}
   <div class="nblk-bar"><div class="tog sm"><button class="${b.dias_jornada===5?'on':''}" data-j="5" ${ed?'':'disabled'}>5 días</button><button class="${b.dias_jornada===6?'on':''}" data-j="6" ${ed?'':'disabled'}>6 días</button></div>
     <div class="mtabs"><button class="${mode==='dias'?'on':''}" data-m="dias">✓ Asistencia</button><button class="${mode==='he'?'on':''}" data-m="he">⏱ Extra</button><button class="${mode==='noc'?'on':''}" data-m="noc">🌙 Noche</button></div></div>
   ${lines.length?`<table class="ts"><thead><tr><th class="tn">Trabajador</th>${dates.map((d,i)=>`<th class="${i>=b.dias_jornada?'desc':''} ${fest.includes(d)?'fest':''} ${d===today?'hoy':''}" data-col="${i}" title="${ed?'Toca para aplicar a toda la cuadrilla':''}">${DIAS[i]}<small>${new Date(d+'T12:00:00').getDate()}</small></th>`).join('')}<th class="dk">Importe</th></tr></thead><tbody>
    ${lines.map(l=>{const c=calcLine(l,b);const iss=lineIssues(l,b);return`<tr data-l="${l.linea_uuid}">
     <td class="tn"><div class="nm">${esc(l.nombre)}</div><div class="ri-sub">${esc(l.puesto||'')} · <b class="mono" style="color:var(--txt)">${fMoney(c.imp)}</b>${(l.he_dias||[]).some(v=>+v>0)||+l.horas_extra?` · ${(l.he_dias||[]).reduce((s,v)=>s+Number(v||0),0)||l.horas_extra}h`:''}${c.noct?` · 🌙${c.noct}`:''}</div>${iss.length?`<div class="iss">⚠ ${esc(iss[0].t)}${iss.length>1?' (+'+(iss.length-1)+')':''}</div>`:''}</td>
     ${dates.map((d,i)=>{const on=+(l.dias||[])[i]===1;const he=+(l.he_dias||[])[i]||0;const nt=on&&+((l.noches||[])[i]||0)===1;return mode==='dias'
       ?`<td class="c ${on?'on':''} ${nt?'nite':''} ${d>today?'proy':''} ${i>=b.dias_jornada?'desc':''}" data-d="${i}">${on?(nt?'☾':'✓'):''}</td>`
       :mode==='he'?`<td class="c he ${he?'on':''} ${on?'':'off'}" data-h="${i}">${he||(on?'·':'')}</td>`
       :`<td class="c nt ${nt?'on':''} ${on?'':'off'}" data-n="${i}">${nt?'🌙':(on?'·':'')}</td>`}).join('')}<td class="dk mono">${fMoney(c.imp)}</td></tr>`}).join('')}
    </tbody></table>${ed?`<div class="tip">${mode==='dias'?'Toca una casilla para marcar el día · toca la <b>letra del día</b> para marcarlo a toda la cuadrilla · toca el <b>nombre</b> para sueldo, motivo y viático':mode==='he'?'Toca una casilla para poner las horas de ese día · toca la <b>letra del día</b> para ponerlas a toda la cuadrilla':`Toca un día trabajado para marcarlo como <b>turno de noche</b> (se paga +${Number(b.nocturno_pct??25)}% del día; cámbialo en ⚙ hasta 50%) · la <b>letra del día</b> lo marca a toda la cuadrilla`}</div>`:''}`:'<div class="empty" style="padding:16px">Sin trabajadores todavía.</div>'}
   ${ed?`<div class="nblk-act"><button class="btn sec nb-addl" style="flex:1;min-height:44px">＋ Agregar trabajadores</button>${lines.length>1&&mode!=='noc'?`<button class="abtn nb-bulk">${mode==='dias'?'Marcar a todos…':'Mismas horas a todos…'}</button>`:''}</div>`:''}
   <div class="nblk-ft"><span>${lines.length} trabajador(es)${+b.viatico_residente?' · mi viático '+fMoney(b.viatico_residente):''}</span><b class="mono">${fMoney(sub)}</b></div>${lines.length?nomSubRes(lines,b):''}</div>`;
}
function bindBlock(el){
  const b=NOM.blocks.find(x=>x.bloque_uuid===el.dataset.b);const ed=blkEditable(b);
  const ls=()=>NOM.lines.filter(l=>l.bloque_uuid===b.bloque_uuid);
  el.querySelectorAll('[data-m]').forEach(x=>x.onclick=()=>{MODE[b.bloque_uuid]=x.dataset.m;nomRender()});
  el.querySelectorAll('.ts .tn .nm, .ts td.tn').forEach(x=>x.onclick=()=>workerSheet(NOM.lines.find(l=>l.linea_uuid===x.closest('tr').dataset.l),b));
  if(!ed)return;
  el.querySelectorAll('[data-j]').forEach(x=>x.onclick=async()=>{b.dias_jornada=+x.dataset.j;nomRender();await nomUpdate('nom_bloque','bloque_uuid',b.bloque_uuid,{dias_jornada:b.dias_jornada});nomLoad(NOM.sol.sol_uuid)});
  el.querySelector('.nb-opt').onclick=()=>blockOptions(b);
  el.querySelector('.nb-addl').onclick=()=>pickWorkers(b);
  const bk=el.querySelector('.nb-bulk');if(bk)bk.onclick=()=>(MODE[b.bloque_uuid]==='he'?bulkHe(b):bulkDays(b));
  el.querySelectorAll('[data-d]').forEach(x=>x.onclick=()=>{const l=NOM.lines.find(y=>y.linea_uuid===x.closest('tr').dataset.l);const i=+x.dataset.d;
    l.dias=[...(l.dias||[0,0,0,0,0,0,0])];l.dias[i]=+l.dias[i]===1?0:1;if(!l.dias[i]&&l.he_dias&&+l.he_dias[i]){l.he_dias=[...l.he_dias];l.he_dias[i]=0}if(!l.dias[i]&&l.noches&&+l.noches[i]){l.noches=[...l.noches];l.noches[i]=0}l._dirty=true;nomRender();saveLine(l)});
  el.querySelectorAll('[data-n]').forEach(x=>x.onclick=()=>{const l=NOM.lines.find(y=>y.linea_uuid===x.closest('tr').dataset.l);const i=+x.dataset.n;
    if(+(l.dias||[])[i]!==1)return toast('Primero marca que asistió ese día','err');l.noches=[...(l.noches||[0,0,0,0,0,0,0])];l.noches[i]=+l.noches[i]===1?0:1;l._dirty=true;nomRender();saveLine(l)});
  el.querySelectorAll('[data-h]').forEach(x=>x.onclick=()=>{const l=NOM.lines.find(y=>y.linea_uuid===x.closest('tr').dataset.l);heSheet([l],b,+x.dataset.h)});
  el.querySelectorAll('[data-col]').forEach(x=>x.onclick=()=>{const i=+x.dataset.col;const L=ls();if(!L.length)return;
    if((MODE[b.bloque_uuid]||'dias')==='he')return heSheet(L.filter(l=>+(l.dias||[])[i]===1),b,i,true);
    if(MODE[b.bloque_uuid]==='noc'){const W=L.filter(l=>+(l.dias||[])[i]===1);if(!W.length)return toast('Nadie asistió ese día','err');const allN=W.every(l=>+((l.noches||[])[i]||0)===1);
      return applyAll(W,l=>{l.noches=[...(l.noches||[0,0,0,0,0,0,0])];l.noches[i]=allN?0:1},`${DIAS_L[i]}: ${allN?'quitado':'turno de noche'} a ${W.length} trabajador(es)`)}
    const allOn=L.every(l=>+(l.dias||[])[i]===1);applyAll(L,l=>{l.dias=[...(l.dias||[0,0,0,0,0,0,0])];l.dias[i]=allOn?0:1},`${DIAS_L[i]}: ${allOn?'desmarcado':'marcado'} a todos`)});
}
async function applyAll(L,fn,msg){
  L.forEach(l=>{fn(l);l._dirty=true});nomRender();
  L.forEach(l=>clearTimeout(_slT[l.linea_uuid]));
  const R=await Promise.all(L.map(l=>nomUpdate('nom_linea','linea_uuid',l.linea_uuid,{dias:l.dias,he_dias:l.he_dias||[0,0,0,0,0,0,0],noches:l.noches||[0,0,0,0,0,0,0]})));
  R.forEach((d,k)=>{const l=L[k];if(d){l.importe=d.importe;l.detalle=d.detalle;l.horas_extra=d.horas_extra;l._dirty=false}});
  nomCache();nomRender();if(msg)toast(msg,'ok');
}
function heSheet(L,b,i,team){
  if(!L.length)return toast('Nadie tiene marcado ese día; primero marca asistencia','err');
  const cur=+(L[0].he_dias||[])[i]||0;
  sheet(`<h3>⏱ Horas extra · ${DIAS_L[i]} ${new Date(addDays(NOM.sol.semana_inicio,i)+'T12:00:00').getDate()}</h3>
   <p class="ri-sub" style="margin:-4px 0 10px">${team||L.length>1?`Para ${L.length} trabajador(es) que asistieron`:esc(L[0].nombre)}</p>
   <div class="hpick">${[0,1,2,3,4,5,6,8].map(h=>`<button class="${h===cur?'on':''}" data-v="${h}">${h}</button>`).join('')}</div>
   <div class="row" style="margin-top:10px"><input class="i mono" id="hv" inputmode="decimal" placeholder="Otra cantidad" style="flex:1"><button class="btn" id="hok">Poner</button></div>`,o=>{
    const set=v=>{closeSheet();applyAll(L,l=>{l.he_dias=[...(l.he_dias||[0,0,0,0,0,0,0])];l.he_dias[i]=v},v?`${v} h extra el ${DIAS_L[i]} a ${L.length} trabajador(es)`:'Horas extra quitadas')};
    o.querySelectorAll('[data-v]').forEach(x=>x.onclick=()=>set(+x.dataset.v));
    o.querySelector('#hok').onclick=()=>{const v=num(o.querySelector('#hv').value);if(v<0||v>24)return toast('Cantidad inválida','err');set(v)};
  });
}
function bulkDays(b){
  const L=NOM.lines.filter(l=>l.bloque_uuid===b.bloque_uuid);
  sheet(`<h3>Asistencia para toda la cuadrilla</h3><p class="ri-sub" style="margin:-4px 0 10px">También puedes tocar la letra del día arriba de la lista para marcarlo a todos.</p>
   <button class="btn block" data-a="lv" style="margin-bottom:8px">Todos de lunes a viernes</button><button class="btn block" data-a="ls" style="margin-bottom:8px">Todos de lunes a sábado</button>
   <button class="btn sec block" data-a="copy" style="margin-bottom:8px">Copiar los días de un trabajador a todos</button><button class="btn ghost block" data-a="clr">Limpiar todos los días</button>`,o=>{
    o.querySelectorAll('[data-a]').forEach(x=>x.onclick=()=>{const a=x.dataset.a;
      if(a==='copy'){o.querySelector('.sheet').innerHTML=`<div class="grab"></div><h3>¿De quién copio los días?</h3>${L.map(l=>`<div class="pick" data-c="${l.linea_uuid}"><div style="flex:1"><b>${esc(l.nombre)}</b><div class="mini7">${(l.dias||[]).map((v,i)=>`<i class="${+v===1?'on':''}">${DIAS[i]}</i>`).join('')}</div></div></div>`).join('')}`;
        o.querySelectorAll('[data-c]').forEach(y=>y.onclick=()=>{const src=L.find(l=>l.linea_uuid===y.dataset.c);closeSheet();applyAll(L,l=>{l.dias=[...src.dias]},'Días copiados a todos')});return}
      closeSheet();const pat={lv:[1,1,1,1,1,0,0],ls:[1,1,1,1,1,1,0],clr:[0,0,0,0,0,0,0]}[a];applyAll(L,l=>{l.dias=[...pat];l.noches=(l.noches||[0,0,0,0,0,0,0]).map((v,i)=>pat[i]?v:0);if(a==='clr'){l.he_dias=[0,0,0,0,0,0,0];l.noches=[0,0,0,0,0,0,0]}},'Listo')})});
}
function bulkHe(b){
  const L=NOM.lines.filter(l=>l.bloque_uuid===b.bloque_uuid);
  sheet(`<h3>⏱ Mismas horas extra para toda la cuadrilla</h3><p class="ri-sub" style="margin:-4px 0 10px">Escribe las horas de cada día. Solo se ponen a quien asistió ese día.</p>
   <div class="he7">${DIAS_L.map((d,i)=>`<label><span>${d}</span><input class="i mono" inputmode="decimal" data-i="${i}" placeholder="0"></label>`).join('')}</div>
   <button class="btn block" id="bok" style="margin-top:12px">Aplicar a ${L.length} trabajador(es)</button><button class="btn ghost block" id="bclr" style="margin-top:8px">Quitar todas las horas extra</button>`,o=>{
    o.querySelector('#bok').onclick=()=>{const v=[...o.querySelectorAll('[data-i]')].map(x=>num(x.value));closeSheet();
      applyAll(L,l=>{l.he_dias=v.map((h,i)=>+(l.dias||[])[i]===1?h:0)},'Horas extra aplicadas a la cuadrilla')};
    o.querySelector('#bclr').onclick=()=>{closeSheet();applyAll(L,l=>{l.he_dias=[0,0,0,0,0,0,0]},'Horas extra quitadas')};
  });
}
function blockOptions(b){
  sheet(`<h3>Opciones de ${esc(b.project?.project_name||'la obra')}</h3>
   <span class="lbl">Mi viático esta semana $</span><input class="i mono" id="ov" inputmode="decimal" value="${+b.viatico_residente||''}" placeholder="0">
   <span class="lbl">Valor de la hora extra para todos $ (vacío = el de ley)</span><input class="i mono" id="oh" inputmode="decimal" value="${b.he_valor??''}" placeholder="Ley: diario ÷ 8 × 2">
   <span class="lbl">🌙 Extra por turno de noche (% del día, máximo 50%)</span><div class="row" style="gap:6px"><input class="i mono" id="on" inputmode="decimal" value="${Number(b.nocturno_pct??25)}" style="flex:1"><div class="chips">${[0,25,35,50].map(v=>`<span class="chip" data-np="${v}">${v}%</span>`).join('')}</div></div>
   <button class="btn block" id="ook" style="margin-top:14px">Guardar</button><button class="btn red block" id="odel" style="margin-top:8px">Quitar esta obra de la nómina</button>`,o=>{
    o.querySelectorAll('[data-np]').forEach(c=>c.onclick=()=>o.querySelector('#on').value=c.dataset.np);
    o.querySelector('#ook').onclick=async()=>{const v=num(o.querySelector('#ov').value),h=o.querySelector('#oh').value.trim(),np=num(o.querySelector('#on').value);
      if(np<0||np>50)return toast('El extra de noche no puede ser mayor a 50% del día','err');closeSheet();
      await nomUpdate('nom_bloque','bloque_uuid',b.bloque_uuid,{viatico_residente:v,he_valor:h===''?null:num(h),nocturno_pct:np});nomLoad(NOM.sol.sol_uuid)};
    o.querySelector('#odel').onclick=async()=>{if(!confirmInline(o.querySelector('#odel')))return;closeSheet();await sb.from('nom_bloque').delete().eq('bloque_uuid',b.bloque_uuid);nomLoad(NOM.sol.sol_uuid)};
  });
}
function workerSheet(l,b){
  if(!l)return;const ed=blkEditable(b);
  const draw=o=>{const c=calcLine(l,b);const rng=c.p.sueldo_min!=null||c.p.sueldo_max!=null?`Rango del puesto: ${c.p.sueldo_min!=null?fMoney(c.p.sueldo_min):'—'} a ${c.p.sueldo_max!=null?fMoney(c.p.sueldo_max):'—'}`:'Sin rango definido';
    o.querySelector('.sheet').innerHTML=`<div class="grab"></div><div class="row between"><h3 style="margin:0">${esc(l.nombre)}</h3><b class="mono">${fMoney(c.imp)}</b></div>
     <div class="grid2"><div><span class="lbl">Puesto</span><select class="i" data-k="puesto" ${ed?'':'disabled'}>${NOM.puestos.map(p=>`<option ${p.puesto===l.puesto?'selected':''}>${esc(p.puesto)}</option>`).join('')}</select></div>
      <div><span class="lbl">Sueldo semanal $</span><input class="i mono" data-k="sueldo_semanal" inputmode="decimal" value="${+l.sueldo_semanal||''}" ${ed?'':'disabled'}></div></div>
     <div class="ri-sub" style="margin-top:4px;${c.fuera?'color:var(--red);font-weight:700':''}" id="ws-r">${rng} · diario ${fMoney(c.diario)}</div>
     ${c.fuera?`<div class="motivo"><span class="lbl" style="color:var(--red);margin-top:0">¿Por qué este sueldo fuera de rango? *</span><input class="i" data-k="justificacion" value="${esc(l.justificacion||'')}" placeholder="Ej. oficial con 10 años de experiencia" ${ed?'':'disabled'}></div>`:''}
     <span class="lbl">Horas extra por día</span><div class="he7">${DIAS_L.map((d,i)=>`<label class="${+(l.dias||[])[i]===1?'':'off'}"><span>${d}</span><input class="i mono" inputmode="decimal" data-he="${i}" value="${+(l.he_dias||[])[i]||''}" placeholder="0" ${ed?'':'disabled'}></label>`).join('')}</div>
     <div class="grid2"><div><span class="lbl">Viático semanal $</span><input class="i mono" data-k="viatico" inputmode="decimal" value="${+l.viatico||''}" placeholder="0" ${ed?'':'disabled'}></div>
      <div><span class="lbl">Ajuste $ (− descuenta)</span><input class="i mono" data-k="ajuste" inputmode="decimal" value="${+l.ajuste||''}" placeholder="0" ${ed?'':'disabled'}></div></div>
     ${num(l.ajuste)!==0?`<span class="lbl">Motivo del ajuste *</span><input class="i" data-k="ajuste_nota" value="${esc(l.ajuste_nota||'')}" placeholder="Ej. no vino el sábado pasado" ${ed?'':'disabled'}>`:''}
     <details class="neg" ${l.he_valor!=null||l.dia_extra_valor!=null||l.festivo_valor!=null||l.nocturno_pct!=null?'open':''}><summary>Valores negociados (opcional)</summary>
      <div class="grid3"><div><span class="lbl">Hora extra $</span><input class="i mono" data-k="he_valor" inputmode="decimal" value="${l.he_valor??''}" placeholder="${c.heLey.toFixed(0)}" ${ed?'':'disabled'}></div>
      <div><span class="lbl">Día descanso $</span><input class="i mono" data-k="dia_extra_valor" inputmode="decimal" value="${l.dia_extra_valor??''}" placeholder="${c.diaLey.toFixed(0)}" ${ed?'':'disabled'}></div>
      <div><span class="lbl">Festivo $</span><input class="i mono" data-k="festivo_valor" inputmode="decimal" value="${l.festivo_valor??''}" placeholder="${c.festLey.toFixed(0)}" ${ed?'':'disabled'}></div></div>
      <span class="lbl">🌙 Extra de noche para este trabajador (% del día, máx. 50)</span><input class="i mono" data-k="nocturno_pct" inputmode="decimal" value="${l.nocturno_pct??''}" placeholder="De la obra: ${Number(b.nocturno_pct??25)}%" ${ed?'':'disabled'}>
      <div class="ri-sub" style="margin-top:4px">Vacío = lo que marca la ley.</div></details>
     <div class="calc">${c.norm} día(s) × ${fMoney(c.diario)}${c.fnt?` + ${c.fnt} festivo no trab.`:''}${c.desc?` + ${c.desc} descanso × ${fMoney(c.dia)}`:''}${c.prima?` + prima dom. ${fMoney(c.prima)}`:''}${c.fw?` + ${c.fw} festivo × ${fMoney(c.fv)}`:''}${c.heMonto?` + horas extra ${fMoney(c.heMonto)}`:''}${c.nmonto?` + ${c.noct} noche(s) +${c.npct}% ${fMoney(c.nmonto)}`:''}${+l.viatico?` + viático ${fMoney(l.viatico)}`:''}${+l.ajuste?` ${+l.ajuste<0?'−':'+'} ajuste ${fMoney(Math.abs(l.ajuste))}`:''} = <b>${fMoney(c.imp)}</b></div>
     <button class="btn block" id="ws-ok" style="margin-top:12px">Listo</button>${ed?'<button class="btn red block" id="ws-del" style="margin-top:8px">Quitar de esta obra</button>':''}`;
    const sh=o.querySelector('.sheet');
    sh.querySelectorAll('[data-k]').forEach(x=>{const ev=x.tagName==='SELECT'?'change':'input';x.addEventListener(ev,()=>{const k=x.dataset.k;l[k]=x.value;l._dirty=true;saveLine(l);
      const c2=calcLine(l,b);sh.querySelector('.calc b').textContent=fMoney(c2.imp);
      if(k==='sueldo_semanal'||k==='puesto'||k==='ajuste'){const need=(k==='ajuste'&&(num(l.ajuste)!==0)!==!!sh.querySelector('[data-k="ajuste_nota"]'))||((k!=='ajuste')&&c2.fuera!==!!sh.querySelector('[data-k="justificacion"]'));if(need||k==='puesto'){const pos=x.selectionStart;draw(o);const nx=o.querySelector(`[data-k="${k}"]`);if(nx){nx.focus();try{nx.setSelectionRange(pos,pos)}catch(e){}}}else{const r=sh.querySelector('#ws-r');r.textContent=r.textContent.replace(/diario .*/,'diario '+fMoney(c2.diario))}}})});
    sh.querySelectorAll('[data-he]').forEach(x=>x.addEventListener('input',()=>{l.he_dias=[...(l.he_dias||[0,0,0,0,0,0,0])];l.he_dias[+x.dataset.he]=num(x.value);l._dirty=true;saveLine(l);sh.querySelector('.calc b').textContent=fMoney(calcLine(l,b).imp)}));
    sh.querySelector('#ws-ok').onclick=()=>{closeSheet();nomRender()};
    const d=sh.querySelector('#ws-del');if(d)d.onclick=async()=>{if(!confirmInline(d))return;closeSheet();await sb.from('nom_linea').delete().eq('linea_uuid',l.linea_uuid);NOM.lines=NOM.lines.filter(x=>x!==l);nomRender()};
  };
  const o=sheet('',()=>{});draw(o);o.addEventListener('click',e=>{if(e.target===o)nomRender()});
}
const _slT={};function saveLine(l){clearTimeout(_slT[l.linea_uuid]);_slT[l.linea_uuid]=setTimeout(()=>{delete _slT[l.linea_uuid];_saveLine(l)},600)}
async function _saveLine(l){const row={puesto:l.puesto,sueldo_semanal:num(l.sueldo_semanal),dias:l.dias,he_dias:(l.he_dias||[0,0,0,0,0,0,0]).map(v=>num(v)),viatico:num(l.viatico),justificacion:l.justificacion||null,ajuste:String(l.ajuste??'').trim()===''?0:Number(String(l.ajuste).replace(',','.'))||0,ajuste_nota:l.ajuste_nota||null,
  noches:(l.noches||[0,0,0,0,0,0,0]).map(v=>+v?1:0),nocturno_pct:l.nocturno_pct===''||l.nocturno_pct==null?null:Math.min(50,Math.max(0,num(l.nocturno_pct))),he_valor:l.he_valor===''||l.he_valor==null?null:num(l.he_valor),dia_extra_valor:l.dia_extra_valor===''||l.dia_extra_valor==null?null:num(l.dia_extra_valor),festivo_valor:l.festivo_valor===''||l.festivo_valor==null?null:num(l.festivo_valor)};
  const d=await nomUpdate('nom_linea','linea_uuid',l.linea_uuid,row);
  if(d){l.importe=d.importe;l.detalle=d.detalle;l.fuera_rango=d.fuera_rango;l.horas_extra=d.horas_extra;l._dirty=false;
    const sib=NOM.lines.filter(x=>x.trab_uuid&&x.trab_uuid===l.trab_uuid&&x!==l);
    if(sib.length){const {data}=await sb.from('nom_linea').select('linea_uuid,importe,detalle').in('linea_uuid',sib.map(x=>x.linea_uuid));(data||[]).forEach(r=>Object.assign(NOM.lines.find(x=>x.linea_uuid===r.linea_uuid),r))}
    nomCache();if(!$('#ov')&&!Object.keys(_slT).length)nomRender()}}
async function addBlock(){
  pickObra('¿En qué obra trabajó tu cuadrilla?',async(p,r)=>{
    const {error}=await sb.from('nom_bloque').insert({sol_uuid:NOM.sol.sol_uuid,project_uuid:p.project_uuid,rfp_uuid:r.rfp_uuid,orden:NOM.blocks.length});if(error)return toast(error.message,'err');
    await nomLoad(NOM.sol.sol_uuid);const nb=NOM.blocks[NOM.blocks.length-1];if(nb)pickWorkers(nb)},{rfp:true});
}
async function pickWorkers(b){
  const used=new Set(NOM.lines.filter(l=>l.bloque_uuid===b.bloque_uuid).map(l=>l.trab_uuid));
  const {data:ult}=await sb.from('v_nom_ultimo_sueldo').select('trab_uuid,sueldo_semanal').in('trab_uuid',NOM.trab.map(t=>t.trab_uuid).slice(0,500));
  const U=Object.fromEntries((ult||[]).map(x=>[x.trab_uuid,x.sueldo_semanal]));
  const sel=new Set();
  sheet(`<h3>Agregar trabajadores</h3><div class="sbox" style="margin-bottom:8px">${ICO_SEARCH}<input class="i" id="qw" placeholder="Buscar por nombre o NSS"></div>
   <button class="btn sec block" id="nw" style="margin-bottom:8px">＋ Dar de alta un trabajador nuevo</button><div id="nwf"></div>
   <div id="wl" style="max-height:46vh;overflow:auto"></div><button class="btn block" id="wadd" style="margin-top:10px" disabled>Agregar seleccionados</button>`,o=>{
    const wl=o.querySelector('#wl'),btn=o.querySelector('#wadd');
    const upd=()=>{btn.disabled=!sel.size;btn.textContent=sel.size?`Agregar ${sel.size} trabajador(es)`:'Selecciona trabajadores'};
    const draw=()=>{const q=o.querySelector('#qw').value.trim().toLowerCase();
      const nq=s=>(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
      const rows=NOM.trab.filter(t=>t.estatus!=='Baja'&&!used.has(t.trab_uuid)&&(!q||nq(t.nombre+' '+(t.nss||'')).includes(nq(q)))).sort((a,c)=>(a.estatus==='Pausado')-(c.estatus==='Pausado')).sort((a,c)=>(!!U[c.trab_uuid])-(!!U[a.trab_uuid])||a.nombre.localeCompare(c.nombre)).slice(0,150);
      wl.innerHTML=rows.map(t=>{const other=NOM.lines.find(l=>l.trab_uuid===t.trab_uuid);if(t.estatus==='Pausado')return`<div class="pick" style="opacity:.5;cursor:default"><div class="ck"></div><div style="flex:1;min-width:0"><div style="font-weight:600">${esc(t.nombre)}</div><div class="ri-sub">En pausa${t.estatus_motivo?' ('+esc(t.estatus_motivo)+')':''} · pide a Compras que lo reactive</div></div></div>`;return`<div class="pick ${sel.has(t.trab_uuid)?'on':''}" data-t="${t.trab_uuid}"><div class="ck">✓</div><div style="flex:1;min-width:0"><div style="font-weight:600">${esc(t.nombre)}</div><div class="ri-sub">${esc(t.puesto||'')}${U[t.trab_uuid]?' · último sueldo '+fMoney(U[t.trab_uuid]):''}${other?' · ya está en otra obra':''}${t.estatus==='Sin alta IMSS'?' · Sin alta IMSS':''}</div></div></div>`}).join('')||'<div class="empty">Sin resultados. Dalo de alta arriba.</div>';
      wl.querySelectorAll('[data-t]').forEach(el=>el.onclick=()=>{const id=el.dataset.t;sel.has(id)?sel.delete(id):sel.add(id);el.classList.toggle('on');upd()})};
    o.querySelector('#qw').oninput=debounce(draw,150);draw();upd();
    o.querySelector('#nw').onclick=()=>newWorkerForm(o.querySelector('#nwf'),t=>{NOM.trab.push(t);sel.add(t.trab_uuid);o.querySelector('#qw').value='';draw();upd()});
    btn.onclick=async()=>{btn.disabled=true;btn.innerHTML='<div class="spin"></div>';
      const rows=[...sel].map((id,k)=>{const t=NOM.trab.find(x=>x.trab_uuid===id);const prev=NOM.lines.find(l=>l.trab_uuid===id);const dias=[0,0,0,0,0,0,0];if(!prev)for(let i=0;i<b.dias_jornada;i++)dias[i]=1;
        return{bloque_uuid:b.bloque_uuid,trab_uuid:id,nombre:t.nombre,puesto:t.puesto||NOM.puestos[0]?.puesto,nss:t.nss,sueldo_semanal:prev?prev.sueldo_semanal:(U[id]||t._sueldo||0),dias,orden:NOM.lines.length+k}});
      const {data,error}=await sb.from('nom_linea').insert(rows).select();if(error){btn.disabled=false;upd();return toast(error.message,'err')}
      closeSheet();NOM.lines.push(...data);await nomLoad(NOM.sol.sol_uuid);toast(`${data.length} trabajador(es) agregados con ${b.dias_jornada===5?'L–V':'L–S'} marcado`,'ok')};
  });
}
function newWorkerForm(box,done){
  if(box.innerHTML){box.innerHTML='';return}
  box.innerHTML=`<div class="dcard" style="margin-bottom:10px"><div class="dcard-bd">
   <span class="lbl" style="margin-top:0">Nombre completo *</span><input class="i" id="wn" autocomplete="off">
   <div class="grid2"><div><span class="lbl">Puesto *</span><select class="i" id="wp">${NOM.puestos.map(p=>`<option>${esc(p.puesto)}</option>`).join('')}</select></div>
   <div><span class="lbl">Sueldo semanal $</span><input class="i mono" id="wsu" inputmode="decimal" placeholder="0"></div></div>
   <details style="margin-top:8px"><summary class="ri-sub" style="font-weight:700;color:var(--acc)">Datos que tengas (opcional; RH completa lo demás)</summary>
   <div class="grid2"><div><span class="lbl">CURP</span><input class="i mono" id="wcu" maxlength="18" style="text-transform:uppercase"></div><div><span class="lbl">NSS</span><input class="i mono" id="ws" inputmode="numeric" maxlength="11" placeholder="11 dígitos"></div></div>
   <div class="grid2"><div><span class="lbl">RFC</span><input class="i mono" id="wrf" maxlength="13" style="text-transform:uppercase"></div><div><span class="lbl">Código postal</span><input class="i mono" id="wcp" inputmode="numeric" maxlength="5"></div></div>
   <div class="grid2"><div><span class="lbl">Teléfono</span><input class="i mono" id="wtl" inputmode="tel" maxlength="10"></div><div><span class="lbl">Tel. emergencia</span><input class="i mono" id="wte" inputmode="tel" maxlength="10"></div></div>
   <span class="lbl">Fecha de ingreso</span><input class="i" type="date" id="wf" value="${isoD(mxNow())}"></details>
   <label class="row" style="gap:8px;margin-top:10px;font-size:13px;font-weight:600;align-items:center"><input type="checkbox" id="wimss" checked style="width:18px;height:18px"> Pedir a RH su alta en el IMSS</label>
   <button class="btn block" id="wok" style="margin-top:10px">Guardar y seleccionar</button></div></div>`;
  box.querySelector('#wn').focus();
  box.querySelector('#wok').onclick=async()=>{const nombre=box.querySelector('#wn').value.trim().replace(/\s+/g,' ');if(nombre.length<4||nombre.split(' ').length<2)return toast('Escribe el nombre completo (nombre y apellidos)','err');
    const nss=box.querySelector('#ws').value.replace(/\D/g,'');if(nss&&nss.length!==11)return toast('El NSS debe tener 11 dígitos','err');
    const g=i=>box.querySelector(i).value.trim(),curp=g('#wcu').toUpperCase(),rfc=g('#wrf').toUpperCase(),cp=g('#wcp').replace(/\D/g,''),tel=g('#wtl').replace(/\D/g,''),te=g('#wte').replace(/\D/g,'');
    if(curp&&!/^[A-Z]{4}\d{6}[HM][A-Z]{5}[A-Z0-9]\d$/.test(curp))return toast('La CURP debe tener 18 caracteres','err');if(rfc&&!/^[A-ZÑ&]{3,4}\d{6}[A-Z0-9]{3}$/.test(rfc))return toast('El RFC debe tener 12 o 13 caracteres','err');
    if(cp&&cp.length!==5)return toast('El código postal debe tener 5 dígitos','err');if((tel&&tel.length!==10)||(te&&te.length!==10))return toast('Los teléfonos deben tener 10 dígitos','err');
    const norm=t=>t.normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/\s+/g,' ').trim();
    const ex=NOM.trab.find(t=>norm(t.nombre)===norm(nombre)||(nss&&t.nss===nss));if(ex){toast('Ya existía: '+ex.nombre+' (lo seleccioné)','ok');box.innerHTML='';return done(ex)}
    const {data,error}=await sb.from('nom_trabajador').insert({nombre,puesto:box.querySelector('#wp').value,estatus:'Activo',imss_estatus:'Sin alta',nss:nss||null,curp:curp||null,rfc:rfc||null,cp:cp||null,telefono:tel||null,tel_emergencia:te||null,sueldo_real:num(box.querySelector('#wsu').value)||null,fecha_ingreso:box.querySelector('#wf').value||null,creado_por:S.me.email}).select().single();
    if(error)return toast(/nss_unico|duplicate/i.test(error.message)?'Ese NSS ya está registrado con otro trabajador':error.message,'err');
    if(box.querySelector('#wimss').checked)await sb.from('rh_solicitud').insert({trab_uuid:data.trab_uuid,tipo:'alta_imss',fecha_efectiva:box.querySelector('#wf').value||null,solicitante_email:S.me.email,solicitante_nombre:S.me.nombre||S.me.email,detalle:'Alta nueva desde la nómina'});
    data._sueldo=num(box.querySelector('#wsu').value);box.innerHTML='';toast('Alta lista: '+data.nombre,'ok');done(data)};
}
async function sendNomina(){
  const items=[];NOM.blocks.forEach(b=>NOM.lines.filter(l=>l.bloque_uuid===b.bloque_uuid).forEach(l=>lineIssues(l,b).forEach(x=>items.push({l,b,...x}))));
  const empty=NOM.blocks.filter(b=>blkEditable(b)&&!NOM.lines.some(l=>l.bloque_uuid===b.bloque_uuid));
  if(items.length||empty.length){
    sheet(`<h3>Antes de enviar</h3><p class="ri-sub" style="margin:-4px 0 10px">Corrige esto aquí mismo:</p>
     ${empty.map(b=>`<div class="rcv late"><b>${esc(b.project?.project_name||'')}</b><div class="ri-sub">Obra sin trabajadores: agrégalos o quítala.</div></div>`).join('')}
     ${items.map((x,k)=>`<div class="rcv ${x.k==='dup'?'late':''}"><div class="row between"><b>${esc(x.l.nombre)}</b><span class="ri-sub">${esc(x.b.project?.project_name||'')}</span></div><div class="ri-sub" style="color:var(--red)">${esc(x.t)}</div>
       ${x.k==='motivo'?`<input class="i" data-fix="${k}" data-k="justificacion" placeholder="Motivo del sueldo (${fMoney(x.l.sueldo_semanal)})" style="margin-top:6px">`:''}
       ${x.k==='ajuste'?`<input class="i" data-fix="${k}" data-k="ajuste_nota" placeholder="Motivo del ajuste (${fMoney(x.l.ajuste)})" style="margin-top:6px">`:''}
       ${x.k==='sueldo'?`<input class="i mono" data-fix="${k}" data-k="sueldo_semanal" inputmode="decimal" placeholder="Sueldo semanal $" style="margin-top:6px">`:''}
       ${x.k==='dup'?'<div class="ri-sub" style="margin-top:4px">Quita el día repetido en la lista de asistencia.</div>':''}</div>`).join('')}
     <button class="btn block" id="fx-ok" style="margin-top:8px">Guardar y enviar</button>`,o=>{
      o.querySelector('#fx-ok').onclick=async()=>{
        o.querySelectorAll('[data-fix]').forEach(i=>{if(i.value.trim()){const x=items[+i.dataset.fix];x.l[i.dataset.k]=i.value.trim();saveLine(x.l)}});
        await new Promise(r=>setTimeout(r,900));closeSheet();
        const left=[];NOM.blocks.forEach(b=>NOM.lines.filter(l=>l.bloque_uuid===b.bloque_uuid).forEach(l=>lineIssues(l,b).forEach(x=>left.push(x))));
        if(left.length||empty.length){nomRender();return toast('Aún faltan '+(left.length+empty.length)+' cosa(s)','err')}
        doSend()};
    });return;
  }
  doSend();
}
async function doSend(){
  for(let k=0;k<20&&Object.keys(_slT).length;k++)await new Promise(r=>setTimeout(r,200));
  if(nqGet().length){await nqFlush();if(nqGet().length)return toast('Hay cambios sin guardar por falta de señal; intenta con conexión','err')}
  const btn=$('#nm-send');if(btn){btn.disabled=true;btn.innerHTML='<div class="spin"></div> Enviando…'}
  await new Promise(r=>setTimeout(r,800));
  const {data,error}=await sb.rpc('nom_enviar',{p_sol:NOM.sol.sol_uuid});
  if(error){if(btn){btn.disabled=false;btn.textContent='Reintentar envío'}return toast(error.message,'err')}
  toast(data.tardia?'Nómina enviada (tardía)':'Nómina enviada a Compras','ok');nomLoad(NOM.sol.sol_uuid);
}
