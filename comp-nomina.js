/* ================= NÓMINA (Compras) ================= */
// Subtotales de nómina para cuadrar: nómina (días) + horas extra + viáticos + ajustes + viático residente = total
function nomSubt(L,B){const t={nom:0,he:0,via:0,aj:0,imp:0,vres:+(B.viatico_residente||0)};
  (L||[]).forEach(x=>{const he=+(x.detalle?.he_monto||0),v=+(x.viatico||0),a=+(x.ajuste||0),i=+(x.importe||0);t.he+=he;t.via+=v;t.aj+=a;t.imp+=i;t.nom+=i-he-v-a});
  t.total=t.imp+t.vres;return t}
function nomSubtHtml(t,B){const r=(l,v,b)=>`<div style="display:flex;justify-content:space-between;padding:3px 0;${b?'border-top:1px solid var(--bdr);margin-top:3px;padding-top:6px;font-weight:700':''}"><span>${l}</span><span class="mono">${fMoney(v)}</span></div>`;
  const dif=B&&B.total!=null?Math.round((+B.total-t.total)*100)/100:0;
  return`<div style="padding:10px 16px 12px;font-size:12px;max-width:380px;margin-left:auto">${r('Nómina (días, descansos, festivos, nocturno)',t.nom)}${r('Horas extra',t.he)}${r('Viáticos de trabajadores',t.via)}${t.aj?r('Ajustes',t.aj):''}${t.vres?r('Viático del residente',t.vres):''}${r('Total',t.total,1)}${Math.abs(dif)>0.5?`<div style="color:var(--red);font-size:11px;margin-top:4px">⚠ No cuadra con el total de la nómina (${fMoney(B.total)}): diferencia ${fMoney(dif)}</div>`:''}</div>`}
const NOM_ST={'Borrador':'st-Pendiente','Enviada':'st-En-compra','En revisión':'st-OC-parcial','Aprobada':'st-100-con-OC','Pagada':'st-Pagada'};
const nchip=s=>`<span class="bdg ${NOM_ST[s]||'st-Pendiente'}">${esc(s)}</span>`;
const DIAS=['L','M','M','J','V','S','D'];
const NF=[['atender','Por atender (revisar + hacer OC)',b=>['Enviada','En revisión'].includes(b.estatus)||(b.estatus==='Aprobada'&&!b.oc_uuid)],['pend','Por revisar',b=>['Enviada','En revisión'].includes(b.estatus)],['alerta','⚠ Fuera de rango',b=>b.fuera_rango&&b.estatus!=='Pagada'],['aprob','Aprobadas sin OC',b=>b.estatus==='Aprobada'&&!b.oc_uuid],['conoc','Con OC',b=>!!b.oc_uuid&&b.estatus!=='Pagada'],['pagadas','Pagadas',b=>b.estatus==='Pagada'],['borr','En captura',b=>b.estatus==='Borrador'],['todas','Todas',b=>true]];
const N={list:[],filter:'atender',sel:null,alerted:new Set()};
function setMode(m){
  S.mode=m;$('#b-mode').textContent=m==='nom'?'📦 Material':'👷 Nómina';$('#b-mode').classList.toggle('on',m==='nom');
  $('#msrch').classList.toggle('hidden',m==='nom');$('#nsrch').classList.toggle('hidden',m!=='nom');
  $('#R').innerHTML=`<div class="empty-r"><h2>${m==='nom'?'Selecciona una nómina':'Selecciona una requisición'}</h2></div>`;
  S.selId=null;N.sel=null;
  if(m==='nom')loadNom();else renderList();
}
async function loadNom(){
  const {data,error}=await sb.from('v_nom_bloque').select('*').order('semana_inicio',{ascending:false}).order('enviada_at',{ascending:false,nullsFirst:false}).limit(1500);
  if(error){$('#rlist').innerHTML=`<div class="lempty">${esc(error.message)}</div>`;return}
  N.list=data||[];
  const sem=$('#n-sem'),cur=sem.value;
  const weeks=[...new Map(N.list.map(b=>[b.semana_inicio,`S${b.semana} · ${fDate(b.semana_inicio)}`])).entries()];
  sem.innerHTML='<option value="">Todas las semanas</option>'+weeks.map(([k,v])=>`<option value="${k}">${esc(v)}</option>`).join('');sem.value=cur;
  const pend=N.list.filter(b=>['Enviada','En revisión'].includes(b.estatus)||(b.estatus==='Aprobada'&&!b.oc_uuid)).length;
  $('#b-mode').dataset.badge=pend||'';const _nb=document.querySelector('#mseg [data-m=nom]');if(_nb)_nb.dataset.badge=pend||'';
  if(S.mode==='nom')renderNomList();
  if(N.sel&&S.mode==='nom')openNom(N.sel,true);
}
function renderNomList(){
  const q=$('#nq').value.trim().toLowerCase(),sem=$('#n-sem').value;
  const base=N.list.filter(b=>(!sem||b.semana_inicio===sem)&&(!q||[b.codigo,b.project_id,b.project_name,b.rfp_number,b.residente_nombre,b.oc_number].join(' ').toLowerCase().includes(q)));
  filtDD($('#nchips'),NF.map(([k,l,f])=>[k,l,base.filter(f).length]),N.filter,k=>{N.filter=k;renderNomList()});
  const rows=base.filter(NF.find(f=>f[0]===N.filter)[2]);if(N.filter==='atender')rows.sort((a,b)=>((b.estatus==='Aprobada')-(a.estatus==='Aprobada')));
  $('#lcount').textContent=rows.length+' de '+N.list.length;
  $('#rlist').innerHTML=rows.length?rows.map(b=>`<div class="ritem ${b.bloque_uuid===N.sel?'sel':''} ${b.fuera_rango?'urg':''}" data-n="${b.bloque_uuid}">
    <div style="display:flex;justify-content:space-between;gap:6px"><span class="ri-num">${esc(b.codigo)}</span><span>${b.estatus==='Aprobada'&&!b.oc_uuid?'<span class="bdg" style="background:#EDE9FE;color:#3B2FA0">🧾 Lista para OC</span> ':''}${b.tardia?'<span class="bdg b-urg">Tardía</span> ':''}${nchip(b.estatus)}</span></div>
    <div class="ri-tit">${esc(b.project_id||'')} · ${esc(b.project_name)}</div>
    <div class="ri-sub">${esc(b.residente_nombre||b.residente_email)} · S${b.semana} · ${b.n_trabajadores} trab.${b.fuera_rango?' · <b style="color:var(--red)">⚠ '+b.n_fuera_rango+' fuera de rango</b>':''}</div>
    <div style="display:flex;justify-content:space-between" class="ri-sub"><span>${b.oc_number?esc(b.oc_number)+' · '+esc(b.oc_status):''}</span><b class="mono" style="color:var(--txt)">${fMoney(b.total)}</b></div></div>`).join(''):'<div class="lempty">No hay nóminas en este filtro.</div>';
  $('#rlist').querySelectorAll('[data-n]').forEach(el=>el.onclick=()=>openNom(el.dataset.n));
}
async function openNom(id,keep){
  N.sel=id;document.querySelectorAll('[data-n]').forEach(el=>el.classList.toggle('sel',el.dataset.n===id));
  if(!keep)$('#R').innerHTML='<div class="lempty" style="padding-top:80px"><span class="spin"></span>Cargando…</div>';
  const [b,l,ev]=await Promise.all([sb.from('v_nom_bloque').select('*').eq('bloque_uuid',id).single(),sb.from('nom_linea').select('*').eq('bloque_uuid',id).order('orden').order('nombre'),sb.from('nom_evento').select('*').eq('bloque_uuid',id).order('created_at',{ascending:false}).limit(100)]);
  if(N.sel!==id||!b.data)return;
  const B=b.data,L=l.data||[];N.cur={B,L};const canEdit=!B.oc_uuid&&B.estatus!=='Pagada'&&B.estatus!=='Borrador';const dates=[...Array(7)].map((_,i)=>{const d=new Date(B.semana_inicio+'T12:00:00');d.setDate(d.getDate()+i);return d});
  const fest=(B.festivos||[]);
  const sc=$('#R').scrollTop;
  $('#R').innerHTML=`<div class="detail">
   <div class="dcard"><div class="dcard-hd"><div><div class="dcard-num">${esc(B.codigo)} ${B.tardia?'<span class="bdg b-urg">TARDÍA</span>':''}</div><div class="dcard-tit">${esc(B.project_id||'')} · ${esc(B.project_name)}</div>
     <div class="dcard-sub">RFP <b class="mono">${esc(B.rfp_number)}</b> ${esc(B.rfp_titulo||'')} · ${esc(B.client_name||'')}</div>
     <div class="dcard-sub">Residente <b>${esc(B.residente_nombre||B.residente_email)}</b> · Semana ${B.semana} (${fDate(B.semana_inicio)} – ${fDate(dates[6].toISOString().slice(0,10))})${B.enviada_at?' · enviada '+fDT(B.enviada_at):''}</div></div>
    <div class="hd-r"><div>${nchip(B.estatus)} ${B.oc_number?`<span class="bdg st-En-pago mono">${esc(B.oc_number)} · ${esc(B.oc_status)}</span>`:''}</div>
     <div class="abar">
      ${B.estatus==='Enviada'?'<button class="abtn" id="n-rev">Marcar en revisión</button>':''}
      ${['Enviada','En revisión'].includes(B.estatus)?'<button class="abtn grn" id="n-ok">✓ Aprobar</button><button class="abtn red" id="n-back">↩ Regresar al residente</button>':''}
      ${B.estatus==='Aprobada'&&!B.oc_uuid?'<button class="abtn vio" id="n-oc">🧾 Generar orden de compra</button>':''}
      ${B.estatus==='Aprobada'&&!B.oc_uuid?'<button class="abtn" id="n-unap">Quitar aprobación</button>':''}
      <button class="abtn" id="n-raya1">🖨 Lista de raya</button>
     </div></div></div>
    <div class="amounts"><div class="ait"><div class="albl">Total</div><div class="aval">${fMoney(B.total)}</div></div>
     <div class="ait"><div class="albl">Trabajadores</div><div class="aval">${B.n_trabajadores}</div></div>
     <div class="ait"><div class="albl">Jornada</div><div class="aval">${B.dias_jornada} días</div></div>
     <div class="ait"><div class="albl">Viático residente</div><div class="aval">${fMoney(B.viatico_residente)}</div></div>
     <div class="ait"><div class="albl">Fuera de rango</div><div class="aval" style="${B.n_fuera_rango?'color:var(--red)':''}">${B.n_fuera_rango}</div></div></div>
    ${B.revision_nota?`<div class="warn" style="margin:10px 16px">Nota de revisión: ${esc(B.revision_nota)}${B.revisado_por?' · '+esc(B.revisado_por):''}</div>`:''}
   </div>
   <div class="dcard"><table class="items-table"><thead><tr><th>Trabajador</th><th>Puesto · NSS</th><th class="r">Sueldo sem.</th>${dates.map((d,i)=>`<th style="text-align:center;${fest.includes(d.toISOString().slice(0,10))?'color:#B07D00':''}${i>=B.dias_jornada?';background:var(--s3)':''}">${DIAS[i]}<br>${d.getDate()}</th>`).join('')}<th class="r">H. extra</th><th class="r">Viático</th><th class="r">Ajuste</th><th class="r">Importe</th>${canEdit?'<th></th>':''}</tr></thead><tbody>
    ${L.map(x=>{const dt=x.detalle||{};const neg=x.he_valor!=null||x.dia_extra_valor!=null||x.festivo_valor!=null;return`<tr class="${x.fuera_rango?'sel':''}" style="${x.fuera_rango?'background:var(--red-bg)':''}">
     <td><b>${esc(x.nombre)}</b>${neg?' <span class="bdg st-En-compra" title="Valores negociados">Negociado</span>':''}${x.fuera_rango?`<div style="font-size:11px;color:var(--red)">⚠ Fuera de rango: ${esc(x.justificacion||'sin justificación')}</div>`:''}</td>
     <td style="font-size:11px">${esc(x.puesto||'')}<div class="mono mut">${esc(x.nss||'—')}</div></td>
     <td class="r">${fMoney(x.sueldo_semanal)}<div class="mut" style="font-size:10px">diario ${fMoney(dt.diario)}</div></td>
     ${(x.dias||[]).map((v,i)=>{const he=+((x.he_dias||[])[i]||0);return`<td style="text-align:center;${i>=B.dias_jornada?'background:var(--s2)':''}">${+v===1?(+((x.noches||[])[i]||0)===1?'<b style="color:#1B2A4A" title="Turno de noche">☾</b>':'<b style="color:var(--acc)">✓</b>'):'<span class="mut">·</span>'}${he?`<div style="font-size:9px;color:#7A4F00;font-weight:700">+${he}h</div>`:''}</td>`}).join('')}
     <td class="r">${+x.horas_extra?`${x.horas_extra} × ${fMoney(dt.he)}${x.he_valor!=null?`<div class="mut" style="font-size:10px">ley ${fMoney(dt.he_ley)}</div>`:''}`:'—'}</td>
     <td class="r">${+x.viatico?fMoney(x.viatico):'—'}</td>
     <td class="r" style="${+x.ajuste<0?'color:var(--red)':''}">${+x.ajuste?fMoney(x.ajuste)+`<div class="mut" style="font-size:10px">${esc(x.ajuste_nota||'')}</div>`:'—'}</td>
     <td class="r"><b>${fMoney(x.importe)}</b><div class="mut" style="font-size:10px">${dt.dias_normales||0}d${dt.dias_descanso?' +'+dt.dias_descanso+' desc.'+(x.dia_extra_valor!=null?' (neg. '+fMoney(dt.dia_extra)+' vs ley '+fMoney(dt.dia_extra_ley)+')':''):''}${dt.festivos?' +'+dt.festivos+' fest.':''}${dt.prima_dominical?' +prima '+fMoney(dt.prima_dominical):''}${dt.festivos_no_trab?' +'+dt.festivos_no_trab+' fest. no trab.':''}${dt.noches?' +'+dt.noches+' noche(s) '+dt.nocturno_pct+'% '+fMoney(dt.nocturno_monto):''}</div></td>${canEdit?`<td><button class="abtn" data-adj="${x.linea_uuid}">✎ Ajustar</button></td>`:''}</tr>`}).join('')}
    </tbody>${(()=>{const t=nomSubt(L,B);const nc=3+dates.length;return`<tfoot><tr class="nsub"><td colspan="${nc}"><b>Subtotales</b> · ${L.length} trabajador(es)</td><td class="r"><b>${fMoney(t.he)}</b></td><td class="r"><b>${fMoney(t.via)}</b></td><td class="r"><b>${fMoney(t.aj)}</b></td><td class="r"><b>${fMoney(t.imp)}</b></td>${canEdit?'<td></td>':''}</tr></tfoot>`})()}</table>
    ${nomSubtHtml(nomSubt(L,B),B)}</div>
   <div class="dcard"><div class="cardt"><h3>Bitácora</h3></div><div class="tl">${(ev.data||[]).map(e=>`<div class="e">${esc(e.detalle)} <span class="mut" style="font-size:10px">· ${esc(e.usuario||'')} · ${fDT(e.created_at)}</span></div>`).join('')||'<div class="e mut">Sin movimientos</div>'}</div></div></div>`;
  $('#R').scrollTop=keep?sc:0;
  const upd=async(patch,msg)=>{const {error}=await sb.from('nom_bloque').update({...patch,revisado_por:myName(),revisado_at:new Date().toISOString()}).eq('bloque_uuid',id);if(error)return toast(error.message,'err');
    await sb.from('nom_evento').insert({bloque_uuid:id,usuario:myName(),detalle:msg+(patch.revision_nota?': '+patch.revision_nota:'')});toast(msg,'ok');loadNom()};
  $('#n-raya1').onclick=()=>printRaya([{B,L}]);
  $('#R').querySelectorAll('[data-adj]').forEach(bt=>bt.onclick=()=>adjustLine(B,L.find(x=>x.linea_uuid===bt.dataset.adj)));
  const r=$('#n-rev');if(r)r.onclick=()=>upd({estatus:'En revisión'},'En revisión');
  const ok=$('#n-ok');if(ok)ok.onclick=async()=>{if(B.n_fuera_rango&&!await ask({title:'Aprobar con sueldos fuera de rango',sub:`${B.n_fuera_rango} trabajador(es) fuera del rango del puesto. Revisa las justificaciones.`,ok:'Aprobar de todos modos'}))return;upd({estatus:'Aprobada'},'Nómina aprobada')};
  const bk=$('#n-back');if(bk)bk.onclick=async()=>{const m=await ask({title:'Regresar la nómina al residente',sub:'Podrá corregirla y volver a enviarla. Verá tu nota.',input:true,placeholder:'¿Qué debe corregir?',ok:'Regresar',danger:true});if(!m)return;upd({estatus:'Borrador',revision_nota:m},'Regresada al residente')};
  const un=$('#n-unap');if(un)un.onclick=()=>upd({estatus:'En revisión'},'Aprobación quitada');
  const oc=$('#n-oc');if(oc)oc.onclick=()=>modal(`<div class="modal-title">Generar orden de compra</div><div class="modal-sub">OC de <b>GHC</b> al proveedor <b>Nóminas</b> por <b>${fMoney(B.total)}</b>, cargada a la RFP ${esc(B.rfp_number)}, con folio de requisición ${esc(B.codigo)}. Cuando la OC se pague, la nómina quedará como Pagada.</div>
     <div class="fg"><label>Tipo de pago *</label><select id="tp"><option>Efectivo</option><option>Transferencia</option><option>Otro</option></select></div>
     <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><div class="fg"><label>Fecha de pago *</label><input type="date" id="pg-fp"></div><div class="fg"><label>Fecha de entrega *</label><input type="date" id="pg-fe"></div></div>
     <div class="modal-footer"><button class="bcancel" id="tx">Cancelar</button><button class="bsub" id="tok">Generar OC</button></div>`,m=>{
      m.querySelector('#tx').onclick=()=>m.remove();
      m.querySelector('#tok').onclick=async()=>{const t=m.querySelector('#tok');const fp=m.querySelector('#pg-fp').value,fe=m.querySelector('#pg-fe').value;if(!fp)return toast('Pon la fecha de pago','err');if(!fe)return toast('Pon la fecha de entrega','err');t.disabled=true;const tpv=m.querySelector('#tp').value;const {data,error}=await sb.rpc('nom_generar_oc',{p_bloque:id,p_usuario:myName(),p_tipo_pago:tpv});
        if(error){t.disabled=false;return toast(error.message,'err')}await ocAplicarPago([data?.oc_number],{tp:tpv,fecha_pago:fp,fecha_entrega:fe});m.remove();toast('OC '+data.oc_number+' creada','ok');loadNom()}});
}
function adjustLine(B,x){
  modal(`<div class="modal-title">Ajustar a ${esc(x.nombre)}</div><div class="modal-sub">El cambio queda registrado en la bitácora con tu nombre. El residente lo verá.</div>
   <div class="frow c3"><div class="fg"><label>Sueldo semanal</label><input id="a-s" value="${+x.sueldo_semanal}" style="font-family:var(--mono)"></div><div class="fg"><label>Horas extra</label><input id="a-h" value="${+x.horas_extra}" style="font-family:var(--mono)"></div><div class="fg"><label>Viático</label><input id="a-v" value="${+x.viatico}" style="font-family:var(--mono)"></div></div>
   <div class="frow c2"><div class="fg"><label>Ajuste $ (− descuenta)</label><input id="a-a" value="${+x.ajuste||''}" style="font-family:var(--mono)"></div><div class="fg"><label>Motivo</label><input id="a-n" value="${esc(x.ajuste_nota||'')}"></div></div>
   <div class="fg"><label>Motivo del cambio (obligatorio)</label><input id="a-m" placeholder="Ej. viático autorizado por dirección"></div>
   <div class="modal-footer"><button class="bcancel" id="a-x">Cancelar</button><button class="bsub" id="a-ok">Guardar ajuste</button></div>`,m=>{
    m.querySelector('#a-x').onclick=()=>m.remove();
    m.querySelector('#a-ok').onclick=async()=>{const mot=m.querySelector('#a-m').value.trim();if(!mot)return toast('Escribe el motivo del cambio','err');
      const row={sueldo_semanal:num(m.querySelector('#a-s').value),horas_extra:num(m.querySelector('#a-h').value),viatico:num(m.querySelector('#a-v').value),ajuste:Number(String(m.querySelector('#a-a').value).replace(/,/g,''))||0,ajuste_nota:m.querySelector('#a-n').value.trim()||null};
      if(row.ajuste&&!row.ajuste_nota)row.ajuste_nota=mot;
      const diff=Object.entries(row).filter(([k,v])=>String(v??'')!==String(x[k]??'')&&!(k==='ajuste'&&+v===+x[k])).map(([k,v])=>`${k}: ${x[k]??'—'} → ${v??'—'}`);
      if(!diff.length){m.remove();return}
      const {data,error}=await sb.from('nom_linea').update(row).eq('linea_uuid',x.linea_uuid).select('importe').single();if(error)return toast(error.message,'err');
      await sb.from('nom_evento').insert({bloque_uuid:B.bloque_uuid,linea_uuid:x.linea_uuid,usuario:myName(),detalle:`Ajuste a ${x.nombre} (${diff.join(', ')}) · importe ${fMoney(x.importe)} → ${fMoney(data.importe)} · ${mot}`});
      m.remove();toast('Ajuste guardado','ok');loadNom()};
  });
}
async function printRayaWeek(){
  const sem=$('#n-sem').value;const rows=(N.list||[]).filter(b=>(!sem||b.semana_inicio===sem)&&NF.find(f=>f[0]===N.filter)[2](b)&&b.estatus!=='Borrador');
  if(!rows.length)return toast('No hay nóminas en este filtro para imprimir','err');
  const w=window.open('','_blank');if(!w)return toast('Chrome bloqueó la ventana: permite ventanas emergentes para esta página','err');
  w.document.write('<p style="font-family:sans-serif;padding:20px">Preparando lista de raya…</p>');
  const {data:L}=await sb.from('nom_linea').select('*').in('bloque_uuid',rows.map(b=>b.bloque_uuid)).order('orden').order('nombre');
  printRaya(rows.map(B=>({B,L:(L||[]).filter(l=>l.bloque_uuid===B.bloque_uuid)})),w);
}
function printRaya(list,win){
  const w=win||window.open('','_blank');if(!w)return toast('Chrome bloqueó la ventana: permite ventanas emergentes para esta página','err');
  w.document.open();
  const fd=d=>new Date(d+'T12:00:00').toLocaleDateString('es-MX',{day:'2-digit',month:'short',year:'numeric'});
  const add=(d,n)=>{const x=new Date(d+'T12:00:00');x.setDate(x.getDate()+n);return x.toISOString().slice(0,10)};
  const pages=list.map(({B,L})=>`<section><div class="hd"><div><div class="t">LISTA DE RAYA</div><div class="c">${esc(B.codigo||'')}</div></div><div class="r"><div class="e">GHC</div><div>Semana ${B.semana} · ${fd(B.semana_inicio)} – ${fd(add(B.semana_inicio,6))}</div></div></div>
    <div class="meta"><div><b>Obra:</b> ${esc(B.project_id||'')} · ${esc(B.project_name)}</div><div><b>RFP:</b> ${esc(B.rfp_number)} ${esc(B.rfp_titulo||'')}</div><div><b>Residente:</b> ${esc(B.residente_nombre||'')}</div><div><b>Jornada:</b> ${B.dias_jornada} días · <b>Estatus:</b> ${esc(B.estatus)}${B.oc_number?' · <b>OC:</b> '+esc(B.oc_number):''}</div></div>
    <table><thead><tr><th>#</th><th>Nombre</th><th>Puesto</th><th>NSS</th>${['L','M','M','J','V','S','D'].map(d=>`<th class="d">${d}</th>`).join('')}<th class="n">Sueldo sem.</th><th class="n">H. extra</th><th class="n">Viático</th><th class="n">Ajuste</th><th class="n">Importe</th><th class="f">Firma</th></tr></thead><tbody>
    ${L.map((x,i)=>`<tr><td>${i+1}</td><td>${esc(x.nombre)}</td><td>${esc(x.puesto||'')}</td><td class="m">${esc(x.nss||'')}</td>${(x.dias||[]).map((v,i)=>{const he=+((x.he_dias||[])[i]||0);return`<td class="d">${+v===1?(+((x.noches||[])[i]||0)===1?'☾':'✓'):''}${he?`<div style="font-size:7.5px">+${he}h</div>`:''}</td>`}).join('')}<td class="n">${fMoney(x.sueldo_semanal)}</td><td class="n">${+x.horas_extra||''}</td><td class="n">${+x.viatico?fMoney(x.viatico):''}</td><td class="n">${+x.ajuste?fMoney(x.ajuste):''}</td><td class="n"><b>${fMoney(x.importe)}</b></td><td class="f"></td></tr>`).join('')}
    ${+B.viatico_residente?`<tr><td></td><td colspan="10">Viático residente · ${esc(B.residente_nombre||'')}</td><td class="n"></td><td class="n"></td><td class="n"></td><td class="n"></td><td class="n"><b>${fMoney(B.viatico_residente)}</b></td><td class="f"></td></tr>`:''}
    </tbody><tfoot>${(()=>{const t=nomSubt(L,B);return`<tr><td colspan="17" class="n" style="font-weight:400">Nómina ${fMoney(t.nom)} · Horas extra ${fMoney(t.he)} · Viáticos ${fMoney(t.via)}${t.aj?' · Ajustes '+fMoney(t.aj):''}${t.vres?' · Viático residente '+fMoney(t.vres):''}</td></tr>`})()}<tr><td colspan="15" class="n">TOTAL</td><td class="n"><b>${fMoney(B.total)}</b></td><td></td></tr></tfoot></table>
    <div class="firmas"><div><span></span>Elaboró · ${esc(B.residente_nombre||'Residente')}</div><div><span></span>Revisó · Compras</div><div><span></span>Pagó</div></div></section>`).join('');
  w.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>Lista de raya</title><link href="https://fonts.googleapis.com/css2?family=Sora:wght@400;600;800&family=Fira+Code&display=swap" rel="stylesheet"><style>
   @page{size:Letter landscape;margin:10mm}body{font-family:Sora,sans-serif;font-size:10px;color:#000;margin:0}section{page-break-after:always;padding:4px}section:last-child{page-break-after:auto}
   .hd{display:flex;justify-content:space-between;border-bottom:3px solid #1B4F72;padding-bottom:6px;margin-bottom:6px}.t{font-size:16px;font-weight:800}.c{font-family:'Fira Code',monospace;font-size:11px;color:#1B4F72}.r{text-align:right}.e{font-size:18px;font-weight:800;color:#1B4F72}
   .meta{display:grid;grid-template-columns:1fr 1fr;gap:2px 16px;margin-bottom:8px}table{width:100%;border-collapse:collapse}th{background:#1B4F72;color:#fff;font-size:8.5px;text-transform:uppercase;padding:4px;text-align:left}
   td{border-bottom:1px solid #ccc;padding:5px 4px;height:22px}.d{text-align:center;width:16px}.n{text-align:right;white-space:nowrap}.m{font-family:'Fira Code',monospace;font-size:9px}.f{width:110px}tfoot td{font-weight:800;border-top:2px solid #000}
   .firmas{display:grid;grid-template-columns:repeat(3,1fr);gap:40px;margin-top:40px;text-align:center;font-size:9px}.firmas span{display:block;border-top:1.5px solid #000;margin-bottom:3px}
   </style></head><body>${pages}<script>setTimeout(()=>print(),600)<\/script></body></html>`);
  w.document.close();
}
const T_ST={Activo:'background:var(--grn-lt);color:var(--grn)','Sin alta IMSS':'background:var(--amber-bg);color:var(--amber)',Pausado:'background:var(--acc-lt);color:var(--acc)',Baja:'background:var(--red-bg);color:var(--red)'};
const PUESTOS=['Cabo','Oficial especialista','Oficial','Medio oficial','Ayudante'];
const normN=t=>(t||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/\s+/g,' ').trim();
async function editTrabajadores(){
  const {data}=await sb.from('nom_trabajador').select('*').order('nombre').limit(5000);
  const T=data||[];let F='act';
  modal(`<div class="row between" style="align-items:flex-start;gap:10px"><div><div class="modal-title">Trabajadores</div><div class="modal-sub" style="margin-bottom:0">Pausar = no trabaja por ahora (incapacidad, vacaciones); no aparece al armar nómina y se puede reactivar. Baja = ya no trabaja con nosotros.</div></div>
     <div style="display:flex;gap:6px;flex:none"><button class="abtn" id="t-imp">📥 Importar base IMSS (Excel)</button><button class="abtn prim" id="t-new">＋ Alta</button></div></div>
   <div style="display:flex;gap:8px;align-items:center;margin:10px 0 8px"><input id="tq" placeholder="Buscar nombre, NSS o CURP" style="flex:1;padding:7px 10px;border:1.5px solid var(--bdr);border-radius:8px">
     <div id="tf" style="display:flex;gap:4px"></div></div>
   <div id="tnew"></div>
   <div style="max-height:56vh;overflow:auto"><table class="items-table"><thead><tr><th>Nombre</th><th>Puesto</th><th>NSS</th><th>CURP</th><th>Estatus</th><th style="width:230px"></th></tr></thead><tbody id="tb"></tbody></table></div>
   <div class="modal-footer"><button class="bcancel" id="tx">Cerrar</button></div>`,m=>{
    m.querySelector('.modal-box').style.maxWidth='1100px';
    m.querySelector('#tx').onclick=()=>m.remove();
    const FL={act:['Activos',t=>t.estatus==='Activo'||t.estatus==='Sin alta IMSS'],pau:['Pausados',t=>t.estatus==='Pausado'],baja:['Bajas',t=>t.estatus==='Baja'],all:['Todos',()=>true]};
    const drawF=()=>{m.querySelector('#tf').innerHTML=Object.entries(FL).map(([k,[l,f]])=>`<span class="chip ${F===k?'on':''}" data-f="${k}" style="font-size:11px;padding:5px 10px">${l} (${T.filter(f).length})</span>`).join('');
      m.querySelectorAll('[data-f]').forEach(c=>c.onclick=()=>{F=c.dataset.f;drawF();draw()})};
    const save=async(t,row,msg)=>{row.updated_at=new Date().toISOString();row.modificado_por=myName();
      const {error}=await sb.from('nom_trabajador').update(row).eq('trab_uuid',t.trab_uuid);
      if(error){toast(/nss_unico|curp_unico|duplicate/i.test(error.message)?'Ese NSS o CURP ya está con otro trabajador':error.message,'err');return false}
      Object.assign(t,row);if(msg)toast(msg,'ok');return true};
    const draw=()=>{const q=normN(m.querySelector('#tq').value);
      const rows=T.filter(FL[F][1]).filter(t=>!q||normN(t.nombre+' '+(t.nss||'')+' '+(t.curp||'')).includes(q)).slice(0,400);
      m.querySelector('#tb').innerHTML=rows.map(t=>`<tr data-t="${t.trab_uuid}" style="${t.estatus==='Baja'?'opacity:.6':''}">
        <td><input data-k="nombre" value="${esc(t.nombre)}" style="width:100%"></td>
        <td><select data-k="puesto"><option value="">—</option>${PUESTOS.concat(t.puesto&&!PUESTOS.includes(t.puesto)?[t.puesto]:[]).map(p=>`<option ${p===t.puesto?'selected':''}>${esc(p)}</option>`).join('')}</select></td>
        <td><input data-k="nss" value="${esc(t.nss||'')}" style="font-family:var(--mono);width:105px"></td>
        <td><input data-k="curp" value="${esc(t.curp||'')}" style="font-family:var(--mono);width:160px"></td>
        <td><span class="bdg" style="${T_ST[t.estatus]||''}">${esc(t.estatus)}</span>${t.estatus_motivo&&t.estatus!=='Activo'?`<div class="mut" style="font-size:10px;max-width:160px">${esc(t.estatus_motivo)}${t.estatus_fecha?' · '+t.estatus_fecha:''}</div>`:''}</td>
        <td style="white-space:nowrap">${t.estatus==='Activo'||t.estatus==='Sin alta IMSS'?`<button class="abtn" data-st="Pausado">⏸ Pausar</button> <button class="abtn red" data-st="Baja">Baja</button>`:`<button class="abtn grn" data-st="Activo">▶ Reactivar</button>${t.estatus==='Pausado'?' <button class="abtn red" data-st="Baja">Baja</button>':''}`}</td></tr>`).join('')||'<tr><td colspan="6" class="mut" style="text-align:center;padding:20px">Sin resultados</td></tr>'};
    m.querySelector('#tq').oninput=debounce(draw,150);drawF();draw();
    // edición en línea: guarda al salir del campo
    m.querySelector('#tb').addEventListener('change',async e=>{const i=e.target.closest('[data-k]');if(!i)return;const t=T.find(x=>x.trab_uuid===i.closest('tr').dataset.t);const k=i.dataset.k;let v=i.value.trim()||null;
      if(k==='nss'&&v&&!/^\d{11}$/.test(v))return toast('El NSS debe tener 11 dígitos','err');if(k==='curp'&&v){v=v.toUpperCase();if(!/^[A-Z0-9]{18}$/.test(v))return toast('La CURP debe tener 18 caracteres','err')}
      if(k==='nombre'&&!v)return toast('El nombre no puede quedar vacío','err');
      await save(t,{[k]:v},'Guardado')});
    // pausar / baja / reactivar con motivo
    m.querySelector('#tb').addEventListener('click',e=>{const b=e.target.closest('[data-st]');if(!b)return;const tr=b.closest('tr');const t=T.find(x=>x.trab_uuid===tr.dataset.t);const st=b.dataset.st;
      if(st==='Activo')return save(t,{estatus:'Activo',estatus_motivo:null},t.nombre+' reactivado').then(ok=>{if(ok){drawF();draw()}});
      const old=tr.nextElementSibling;if(old&&old.classList.contains('st-ask'))old.remove();
      const ask=document.createElement('tr');ask.className='st-ask';ask.innerHTML=`<td colspan="6" style="background:var(--s2)"><div style="display:flex;gap:6px;align-items:center"><b style="font-size:11px">${st==='Baja'?'Baja de':'Pausar a'} ${esc(t.nombre)}:</b>
        <input id="sm" placeholder="${st==='Baja'?'Motivo (ej. renuncia, terminó obra)':'Motivo (ej. incapacidad, vacaciones)'}" style="flex:1;padding:6px 9px;border:1.5px solid var(--bdr);border-radius:7px">
        <button class="abtn ${st==='Baja'?'red':'prim'}" id="sok">${st==='Baja'?'Dar de baja':'Pausar'}</button><button class="abtn" id="sx">Cancelar</button></div></td>`;
      tr.after(ask);const inp=ask.querySelector('#sm');inp.focus();
      const go=async()=>{if(await save(t,{estatus:st,estatus_motivo:inp.value.trim()||null},st==='Baja'?t.nombre+' dado de baja':t.nombre+' en pausa')){drawF();draw()}};
      ask.querySelector('#sok').onclick=go;inp.onkeydown=ev=>{if(ev.key==='Enter')go();if(ev.key==='Escape')ask.remove()};ask.querySelector('#sx').onclick=()=>ask.remove()});
    // alta
    m.querySelector('#t-new').onclick=()=>{const box=m.querySelector('#tnew');if(box.innerHTML){box.innerHTML='';return}
      box.innerHTML=`<div style="display:grid;grid-template-columns:2fr 1fr 1fr 1.3fr 1fr auto;gap:6px;align-items:end;background:var(--s2);padding:10px;border-radius:8px;margin-bottom:8px">
        <div class="fg"><label>Nombre completo *</label><input id="an"></div><div class="fg"><label>Puesto</label><select id="ap"><option value="">—</option>${PUESTOS.map(p=>`<option>${p}</option>`).join('')}</select></div>
        <div class="fg"><label>NSS</label><input id="as" maxlength="11"></div><div class="fg"><label>CURP</label><input id="ac" maxlength="18"></div>
        <div class="fg"><label>Estatus</label><select id="ae"><option>Activo</option><option>Sin alta IMSS</option></select></div><button class="bsub" id="aok">Dar de alta</button></div>`;
      box.querySelector('#an').focus();
      box.querySelector('#aok').onclick=async()=>{const nombre=box.querySelector('#an').value.trim().replace(/\s+/g,' ');const nss=box.querySelector('#as').value.replace(/\D/g,'')||null;const curp=box.querySelector('#ac').value.trim().toUpperCase()||null;
        if(nombre.length<4)return toast('Escribe el nombre completo','err');if(nss&&nss.length!==11)return toast('El NSS debe tener 11 dígitos','err');if(curp&&curp.length!==18)return toast('La CURP debe tener 18 caracteres','err');
        const ex=T.find(t=>(nss&&t.nss===nss)||(curp&&t.curp===curp)||normN(t.nombre)===normN(nombre));
        if(ex){if(ex.estatus==='Activo')return toast('Ya existe y está activo: '+ex.nombre,'err');if(await save(ex,{estatus:'Activo',estatus_motivo:'Reingreso',...(nss?{nss}:{}),...(curp?{curp}:{})},'Ya existía: '+ex.nombre+' reactivado')){box.innerHTML='';F='act';drawF();draw()}return}
        const {data,error}=await sb.from('nom_trabajador').insert({nombre,puesto:box.querySelector('#ap').value||null,nss,curp,estatus:box.querySelector('#ae').value,fecha_ingreso:new Date().toISOString().slice(0,10),creado_por:myName()}).select().single();
        if(error)return toast(error.message,'err');T.push(data);T.sort((a,b)=>a.nombre.localeCompare(b.nombre));box.innerHTML='';toast('Alta: '+data.nombre,'ok');drawF();draw()}};
    // importar base IMSS
    m.querySelector('#t-imp').onclick=()=>{const f=document.createElement('input');f.type='file';f.accept='.xlsx,.xls,.csv';f.onchange=async()=>{
      try{await loadScript('https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js')}catch(e){return toast(e.message,'err')}
      const wb=XLSX.read(await f.files[0].arrayBuffer());const raw=XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{header:1,raw:false});
      const hd=(raw[0]||[]).map(h=>normN(String(h||'')));const ci=k=>hd.findIndex(h=>h.includes(k));const iN=ci('nombre'),iS=ci('nss'),iC=ci('curp');
      if(iN<0||iS<0)return toast('El Excel debe tener columnas "Nombre" y "NSS"','err');
      const tc=s=>s.toLowerCase().split(' ').map((w,k)=>k&&['de','del','la','las','los','y'].includes(w)?w:w.charAt(0).toUpperCase()+w.slice(1)).join(' ');
      const src=raw.slice(1).filter(r=>r[iN]&&r[iS]).map(r=>({nombre:tc(String(r[iN]).trim().replace(/\s+/g,' ')),nss:String(r[iS]).replace(/\D/g,'').padStart(11,'0'),curp:iC>=0&&r[iC]?String(r[iC]).trim().toUpperCase():null}));
      const byN=new Map(T.filter(t=>t.nss).map(t=>[t.nss,t]));const inFile=new Set(src.map(s=>s.nss));
      const nuevos=src.filter(s=>!byN.has(s.nss));
      const reac=src.filter(s=>byN.has(s.nss)&&['Baja','Pausado'].includes(byN.get(s.nss).estatus)).map(s=>byN.get(s.nss));
      const fuera=T.filter(t=>(t.estatus==='Activo')&&t.nss&&!inFile.has(t.nss));
      modal(`<div class="modal-title">Comparar con la base IMSS (${src.length} en el archivo)</div><div class="modal-sub">Revisa y desmarca lo que no quieras aplicar.</div>
        <div style="max-height:58vh;overflow:auto">
        ${[['nu','＋ Alta nueva',nuevos.map(s=>({id:s.nss,txt:s.nombre,sub:s.nss}))],['re','▶ Reactivar (estaban en pausa o baja)',reac.map(t=>({id:t.trab_uuid,txt:t.nombre,sub:t.estatus}))],['ba','✕ Activos que ya no vienen en el IMSS → baja',fuera.map(t=>({id:t.trab_uuid,txt:t.nombre,sub:t.nss}))]].map(([k,l,L])=>`<p class="stitle" style="margin-top:10px">${l} (${L.length})</p>${L.length?`<label style="font-size:11px;font-weight:700;display:block;margin-bottom:4px"><input type="checkbox" checked data-all="${k}"> Todos</label><div style="columns:2;font-size:12px">${L.map(x=>`<label style="display:block;break-inside:avoid;padding:2px 0"><input type="checkbox" checked data-g="${k}" value="${x.id}"> ${esc(x.txt)} <span class="mut mono" style="font-size:10px">${esc(x.sub)}</span></label>`).join('')}</div>`:'<div class="mut" style="font-size:12px">Nada</div>'}`).join('')}
        ${fuera.length?'<div class="mut" style="font-size:11px;margin-top:6px">Los que dejes desmarcados siguen activos (por ejemplo, si trabajan sin alta IMSS cámbialos a ese estatus). Los pausados no se tocan.</div>':''}</div>
        <div class="modal-footer"><button class="bcancel" id="ix">Cancelar</button><button class="bsub" id="iok">Aplicar cambios</button></div>`,mm=>{
        mm.querySelectorAll('[data-all]').forEach(a=>a.onchange=()=>mm.querySelectorAll(`[data-g="${a.dataset.all}"]`).forEach(c=>c.checked=a.checked));
        mm.querySelector('#ix').onclick=()=>mm.remove();
        mm.querySelector('#iok').onclick=async()=>{const b=mm.querySelector('#iok');b.disabled=true;b.textContent='Aplicando…';
          const sel=k=>[...mm.querySelectorAll(`[data-g="${k}"]:checked`)].map(c=>c.value);const mot='Base IMSS '+new Date().toLocaleDateString('es-MX',{month:'short',year:'numeric'});
          const nu=sel('nu').map(id=>src.find(s=>s.nss===id)).map(s=>({nombre:s.nombre,nss:s.nss,curp:s.curp,estatus:'Activo',fecha_ingreso:null,creado_por:myName(),estatus_motivo:mot}));
          let err=null;
          if(nu.length){const {data,error}=await sb.from('nom_trabajador').insert(nu).select();if(error)err=error;else T.push(...data)}
          const upd=async(ids,st)=>{if(!ids.length||err)return;const row={estatus:st,estatus_motivo:mot,modificado_por:myName(),updated_at:new Date().toISOString()};const {error}=await sb.from('nom_trabajador').update(row).in('trab_uuid',ids);if(error)err=error;else T.filter(t=>ids.includes(t.trab_uuid)).forEach(t=>Object.assign(t,row))};
          await upd(sel('re'),'Activo');await upd(sel('ba'),'Baja');
          if(err){b.disabled=false;b.textContent='Reintentar';return toast(err.message,'err')}
          mm.remove();T.sort((a,b)=>a.nombre.localeCompare(b.nombre));drawF();draw();toast(`Listo: ${nu.length} altas, ${sel('re').length} reactivados, ${sel('ba').length} bajas`,'ok')};
      })};f.click()};
  });
}
async function verFestivos(){
  const {data}=await sb.from('nom_festivo').select('*').order('fecha');
  const hoy=new Date().toISOString().slice(0,10);
  modal(`<div class="modal-title">Días festivos oficiales (LFT art. 74)</div><div class="modal-sub">Se aplican solos a cada nómina. Si se trabajan se pagan doble; si no, se pagan a quien tenga 1 semana o más de antigüedad. Si un decreto agrega un día, agrégalo aquí.</div>
   <div style="max-height:50vh;overflow:auto"><table class="items-table"><thead><tr><th>Fecha</th><th>Día</th><th>Motivo</th><th></th></tr></thead><tbody>
   ${(data||[]).map(f=>`<tr style="${f.fecha<hoy?'opacity:.45':''}"><td class="mono">${f.fecha}</td><td>${new Date(f.fecha+'T12:00:00').toLocaleDateString('es-MX',{weekday:'long'})}</td><td>${esc(f.nombre)}</td><td>${f.creado_por?`<button class="abtn red" data-fd="${f.fecha}">✕</button>`:''}</td></tr>`).join('')}
   </tbody></table></div>
   <div class="frow c3" style="margin-top:10px;align-items:end"><div class="fg"><label>Fecha</label><input type="date" id="fn-d"></div><div class="fg"><label>Motivo</label><input id="fn-n" placeholder="Ej. decreto presidencial"></div><div class="fg"><button class="bsub" id="fn-add">Agregar festivo</button></div></div>
   <div class="modal-footer"><button class="bcancel" id="fn-x">Cerrar</button></div>`,m=>{
    m.querySelector('#fn-x').onclick=()=>m.remove();
    m.querySelectorAll('[data-fd]').forEach(b=>b.onclick=async()=>{await sb.from('nom_festivo').delete().eq('fecha',b.dataset.fd);m.remove();verFestivos()});
    m.querySelector('#fn-add').onclick=async()=>{const d=m.querySelector('#fn-d').value,nm=m.querySelector('#fn-n').value.trim();if(!d||!nm)return toast('Fecha y motivo','err');
      const {error}=await sb.from('nom_festivo').insert({fecha:d,nombre:nm,creado_por:myName()});if(error)return toast(error.message,'err');m.remove();toast('Festivo agregado; aplica a nóminas nuevas de esa semana','ok');verFestivos()};
  });
}
async function editPuestos(){
  const {data}=await sb.from('nom_puesto').select('*').order('orden');
  modal(`<div class="modal-title">Puestos y rangos de sueldo semanal</div><div class="modal-sub">Si un residente captura un sueldo fuera de rango, debe justificarlo y aquí se marca en rojo. Deja vacío para no limitar.</div>
   <table class="items-table"><thead><tr><th>Puesto</th><th class="r">Mínimo semanal</th><th class="r">Máximo semanal</th></tr></thead><tbody>
   ${(data||[]).map(p=>`<tr><td><b>${esc(p.puesto)}</b></td><td class="r"><input data-p="${esc(p.puesto)}" data-k="sueldo_min" value="${p.sueldo_min??''}" style="width:120px;text-align:right;font-family:var(--mono)"></td><td class="r"><input data-p="${esc(p.puesto)}" data-k="sueldo_max" value="${p.sueldo_max??''}" style="width:120px;text-align:right;font-family:var(--mono)"></td></tr>`).join('')}
   </tbody></table>
   <div class="fg" style="margin-top:10px"><label>Agregar puesto</label><input id="pp-new" placeholder="Ej. Soldador"></div>
   <div class="modal-footer"><button class="bcancel" id="pp-x">Cerrar</button><button class="bsub" id="pp-ok">Guardar</button></div>`,b=>{
    b.querySelector('#pp-x').onclick=()=>b.remove();
    b.querySelector('#pp-ok').onclick=async()=>{
      const rows={};b.querySelectorAll('[data-p]').forEach(i=>{rows[i.dataset.p]=rows[i.dataset.p]||{puesto:i.dataset.p};rows[i.dataset.p][i.dataset.k]=i.value.trim()===''?null:num(i.value)});
      for(const r of Object.values(rows)){if(r.sueldo_min!=null&&r.sueldo_max!=null&&r.sueldo_min>r.sueldo_max)return toast(r.puesto+': el mínimo es mayor que el máximo','err')}
      for(const r of Object.values(rows)){const {error}=await sb.from('nom_puesto').update({sueldo_min:r.sueldo_min,sueldo_max:r.sueldo_max,updated_por:myName(),updated_at:new Date().toISOString()}).eq('puesto',r.puesto);if(error)return toast(error.message,'err')}
      const nw=b.querySelector('#pp-new').value.trim();if(nw){const {error}=await sb.from('nom_puesto').insert({puesto:nw,orden:(data||[]).length+1});if(error)return toast(error.message,'err')}
      b.remove();toast('Rangos guardados','ok');
    };
  });
}
function nomAlert(b){
  if(N.alerted.has(b.bloque_uuid))return;N.alerted.add(b.bloque_uuid);beep();
  const msg=`${b.fuera_rango?'⚠ Sueldo fuera de rango · ':''}Nómina ${b.codigo} enviada`;
  toast(msg,b.fuera_rango?'err':'ok');
  if('Notification' in window&&Notification.permission==='granted'){const n=new Notification(msg,{tag:b.bloque_uuid});n.onclick=()=>{window.focus();if(S.mode!=='nom')setMode('nom');openNom(b.bloque_uuid)}}
}

