/* ===== 👥 Mis trabajadores: perfil, trámites con RH (IMSS, DC-3) y documentos (residente) ===== */
const RH_TIPO={alta_imss:'Alta IMSS',baja_imss:'Baja IMSS',dc3:'Capacitación DC-3',incapacidad:'Incapacidad',cambio_datos:'Cambio de datos',otro:'Otro'};
const RH_CAMPOS=[['nombre','Nombre completo'],['curp','CURP'],['nss','NSS'],['rfc','RFC'],['cp','Código postal'],['telefono','Teléfono'],['tel_emergencia','Tel. de emergencia']];
const RH_OK={curp:[v=>/^[A-Z]{4}\d{6}[HM][A-Z]{5}[A-Z0-9]\d$/.test(v),'La CURP debe tener 18 caracteres'],rfc:[v=>/^[A-ZÑ&]{3,4}\d{6}[A-Z0-9]{3}$/.test(v),'El RFC debe tener 12 o 13 caracteres'],nss:[v=>/^\d{11}$/.test(v),'El NSS debe tener 11 dígitos'],cp:[v=>/^\d{5}$/.test(v),'El código postal debe tener 5 dígitos'],telefono:[v=>/^\d{10}$/.test(v),'El teléfono debe tener 10 dígitos'],tel_emergencia:[v=>/^\d{10}$/.test(v),'El teléfono de emergencia debe tener 10 dígitos']};
const rhChip=s=>`<span class="bdg ${s==='Activo'?'b-oc':s==='Incapacidad'?'b-comp':s==='Inactivo'?'b-can':s==='Sin alta'?'b-urg':'b-pend'}">IMSS ${esc(s||'')}</span>`;
const rhSt=s=>`<span class="bdg ${s==='Hecha'?'b-rec':s==='Rechazada'?'b-can':s==='En proceso'?'b-comp':'b-pend'}">${esc(s)}</span>`;
async function rhSigned(path){const {data,error}=await sb.storage.from('rh').createSignedUrl(path,3600);if(error){toast(error.message,'err');return null}return data.signedUrl}
async function rhOpen(path){const w=window.open('','_blank');const u=await rhSigned(path);if(u){if(w)w.location=u;else location.href=u}else if(w)w.close()}
async function rhUpload(trab,r){const path=`trab/${trab}/${Date.now()}_${safeName(r.name)}`;const {error}=await sb.storage.from('rh').upload(path,r.blob,{contentType:r.mime,upsert:false});if(error)throw new Error('No se pudo subir: '+error.message);return path}
const rhCon=t=>!t.con_uuid?' · <span style="color:var(--amber)">sin contrato</span>':t.con_dias_restan<0?' · <span style="color:var(--red)">contrato vencido</span>':` · contrato ${t.con_dias_restan<=7?`<b style="color:var(--amber)">vence en ${t.con_dias_restan} d</b>`:'al '+fDate(t.con_fin)}${t.con_firmado?' ✓':' <span style="color:var(--amber)">sin firma</span>'}`;
function rhCampos(t){return RH_CAMPOS.filter(([k])=>t[k]).length}

async function viewTrabList(){
  setHeader('Mis trabajadores','RH · IMSS · DC-3',true);setBar('');
  const m=$('#main');m.innerHTML='<div class="center"><div class="spin d"></div></div>';
  const [mine,sua,sols]=await Promise.all([
    sb.from('v_rh_trabajador').select('trab_uuid,nombre,puesto,nss,curp,rfc,cp,telefono,tel_emergencia,imss_estatus,contrato_url,ult_obra,ult_semana,dias_4sem,sol_abiertas,estatus,n_dc3,con_uuid,con_numero,con_fin,con_firmado,con_dias_restan').ilike('ult_residente_email',S.me.email).neq('estatus','Baja').order('nombre'),
    sb.from('rh_documento').select('path,nombre,periodo,created_at').eq('tipo','SUA').ilike('nombre','%.pdf').order('created_at',{ascending:false}).limit(3),
    sb.from('rh_solicitud').select('sol_uuid,tipo,estado,respuesta,created_at,trab_uuid,t:trab_uuid(nombre)').ilike('solicitante_email',S.me.email).order('created_at',{ascending:false}).limit(30)]);
  if(location.hash!=='#trab')return;
  const L=mine.data||[];S.rhList=L;
  const sinImss=L.filter(t=>t.dias_4sem>0&&!['Activo','Incapacidad'].includes(t.imss_estatus)).length,sinCont=L.filter(t=>t.dias_4sem>0&&(!t.con_uuid||t.con_dias_restan<0||!t.con_firmado)).length,porV=L.filter(t=>t.con_uuid&&t.con_dias_restan>=0&&t.con_dias_restan<=7).length;
  m.innerHTML=`<div class="mod-intro">Aquí completas los datos de tu personal, pides <b>altas y bajas del IMSS</b> y <b>capacitaciones DC-3</b>, subes el <b>contrato firmado</b> y descargas el <b>SUA</b> y las constancias.</div>
   ${sinImss||sinCont||porV?`<div class="warn" style="margin:0 0 10px">${sinImss?`⚠ ${sinImss} trabajador(es) en tus nóminas sin IMSS activo. `:''}${sinCont?`📄 ${sinCont} sin contrato vigente firmado. `:''}${porV?`⏳ ${porV} con contrato por vencer: descarga su renovación.`:''}</div>`:''}
   <input class="i" id="tw-q" placeholder="Buscar trabajador (también de otras obras)…" style="margin-bottom:8px">
   <div id="tw-list">${L.map(rhItem).join('')||'<div class="empty">Aún no tienes trabajadores en tus nóminas recientes. Búscalos arriba.</div>'}</div>
   ${(sols.data||[]).length?`<p class="stitle">Mis trámites</p>${(sols.data||[]).map(s=>`<a class="ritem" href="#trab/${s.trab_uuid}"><div class="row between"><b>${esc(RH_TIPO[s.tipo])}</b>${rhSt(s.estado)}</div><div class="ri-sub">${esc(s.t?.nombre||'')} · ${fDT(s.created_at)}${s.respuesta?' · RH: '+esc(s.respuesta):''}</div></a>`).join('')}`:''}
   <p class="stitle">SUA</p><div class="dcard"><div class="dcard-bd">${(sua.data||[]).map(d=>`<div class="row between" style="padding:6px 0"><span class="small">${esc(d.periodo||'')}<br><span class="ri-sub">${fDT(d.created_at)}</span></span><button class="abtn prim" data-sua="${esc(d.path)}">⬇ Descargar</button></div>`).join('')||'<div class="ri-sub">RH aún no ha cargado el SUA.</div>'}</div></div>`;
  m.querySelectorAll('[data-sua]').forEach(b=>b.onclick=()=>rhOpen(b.dataset.sua));
  const q=$('#tw-q');q.oninput=debounce(async()=>{const v=q.value.trim();const box=$('#tw-list');if(v.length<3){box.innerHTML=L.map(rhItem).join('');return}
    const {data}=await sb.from('v_rh_trabajador').select('trab_uuid,nombre,puesto,nss,curp,rfc,cp,telefono,tel_emergencia,imss_estatus,contrato_url,ult_obra,ult_semana,dias_4sem,sol_abiertas,estatus,n_dc3,con_uuid,con_numero,con_fin,con_firmado,con_dias_restan').or(`nombre.ilike.%${v.replace(/[%,()]/g,' ')}%,nss.ilike.%${v.replace(/\D/g,'')||'x'}%`).neq('estatus','Baja').order('nombre').limit(40);
    box.innerHTML=(data||[]).map(rhItem).join('')||'<div class="empty">Sin resultados.</div>'},300);
  setMenu([['📋','Ir a mis nóminas',()=>location.hash='nomina']]);
}
function rhItem(t){const n=rhCampos(t);return`<a class="ritem" href="#trab/${t.trab_uuid}"><div class="row between"><b style="min-width:0;overflow:hidden;text-overflow:ellipsis">${esc(t.nombre)}</b>${rhChip(t.imss_estatus)}</div>
  <div class="ri-sub">${esc(t.puesto||'')}${t.ult_obra?' · '+esc(t.ult_obra):''} · Perfil <b style="color:${n>=7?'var(--grn,#1A5C38)':'var(--red)'}">${n}/7</b>${rhCon(t)}${t.n_dc3?' · '+t.n_dc3+' DC-3':''}${t.sol_abiertas?' · <b style="color:var(--acc)">'+t.sol_abiertas+' trámite(s)</b>':''}</div></a>`}

async function viewTrab(id){
  setHeader('Trabajador','RH',true);setBar('');const m=$('#main');m.innerHTML='<div class="center"><div class="spin d"></div></div>';
  const [tr,docs,sols,cons]=await Promise.all([sb.from('v_rh_trabajador').select('*').eq('trab_uuid',id).maybeSingle(),sb.from('rh_documento').select('*').eq('trab_uuid',id).order('created_at',{ascending:false}),sb.from('rh_solicitud').select('*').eq('trab_uuid',id).order('created_at',{ascending:false}),sb.from('rh_contrato').select('*').eq('trab_uuid',id).order('numero',{ascending:false}).limit(4)]);
  if(location.hash!=='#trab/'+id)return;const t=tr.data;if(!t){m.innerHTML='<div class="empty">No se encontró.</div>';return}
  const D=docs.data||[],SO=sols.data||[],CO=cons.data||[],hoy=isoD(mxNow());const ren=t.con_uuid&&t.con_dias_restan>=0&&t.con_dias_restan<=7;
  const cst=c=>c.terminado?'terminado':c.fecha_inicio>hoy?'siguiente':c.fecha_fin<hoy?'<span style="color:var(--red)">vencido</span>':'vigente';const abierta=tp=>SO.some(s=>s.tipo===tp&&['Pendiente','En proceso'].includes(s.estado));
  const falta=RH_CAMPOS.filter(([k])=>!t[k]).map(c=>c[1]);
  setHeader(t.nombre,t.puesto||'Trabajador',true);
  m.innerHTML=`<div class="dcard"><div class="dcard-hd"><div style="min-width:0"><div class="dnum">Perfil ${rhCampos(t)}/7</div><div class="dtit">${esc(t.nombre)}</div><div class="dsub">${esc(t.puesto||'')}${t.ult_obra?' · '+esc(t.ult_obra)+' '+esc(t.ult_obra_nombre||''):''}${t.fecha_ingreso?' · ingresó '+fDate(t.fecha_ingreso):''}</div></div>${rhChip(t.imss_estatus)}</div>
    ${falta.length?`<div class="dcard-bd"><div class="warn" style="margin:0">Falta: <b>${falta.join(', ')}</b>. Llena lo que tengas; RH completa lo demás.</div></div>`:''}</div>
   <p class="stitle">Trámites con RH</p><div class="minirow" style="flex-wrap:wrap">
    ${!['Activo','Incapacidad'].includes(t.imss_estatus)&&!abierta('alta_imss')?'<button class="abtn prim" data-rq="alta_imss">🩺 Pedir alta IMSS</button>':''}
    ${t.imss_estatus==='Activo'&&!abierta('baja_imss')?'<button class="abtn red" data-rq="baja_imss">Pedir baja IMSS</button>':''}
    <button class="abtn" data-rq="dc3">🎓 Pedir DC-3</button>${t.imss_estatus==='Activo'?'<button class="abtn" data-rq="incapacidad">🤕 Reportar incapacidad</button>':''}<button class="abtn" data-rq="otro">✉ Otro</button></div>
   ${SO.map(s=>`<div class="ritem" style="cursor:default"><div class="row between"><b>${esc(RH_TIPO[s.tipo])}${s.curso?' · '+esc(s.curso):''}</b>${rhSt(s.estado)}</div><div class="ri-sub">${fDT(s.created_at)} · ${esc(s.solicitante_nombre||'')}${s.respuesta?`<br><b>RH:</b> ${esc(s.respuesta)}`:''}</div></div>`).join('')}
   <p class="stitle">Contrato de 30 días</p><div class="dcard"><div class="dcard-bd">
    ${CO.map(c=>`<div class="row between" style="padding:5px 0;border-bottom:1px solid var(--bdr)"><span class="small"><b>#${c.numero}</b> · ${fDate(c.fecha_inicio)} al ${fDate(c.fecha_fin)} · ${cst(c)}${c.path_firmado?' · ✓ firmado':' · <span style="color:var(--amber)">sin firma</span>'}</span>${c.path_firmado?`<button class="abtn" data-open="${esc(c.path_firmado)}">Ver</button>`:''}</div>`).join('')||'<div class="ri-sub">Aún no tiene contrato.</div>'}
    <div class="ri-sub" style="margin:6px 0">Descarga el contrato, que lo firme el trabajador y sube el escaneo o una foto clara.${ren?' <b style="color:var(--amber)">Su contrato vence pronto: descarga la renovación.</b>':''}</div>
    <div class="minirow" style="flex-wrap:wrap"><button class="abtn" id="tc-pdf">📄 Contrato vigente</button>${ren?'<button class="abtn prim" id="tc-ren">🔁 Renovación</button>':''}<button class="abtn prim" id="tc-cam">📷 Foto del firmado</button><button class="abtn" id="tc-file">📎 PDF firmado</button></div></div></div>
   ${D.length?`<p class="stitle">Documentos</p><div class="dcard"><div class="dcard-bd">${D.map(d=>`<div class="row between" style="padding:6px 0;border-bottom:1px solid var(--bdr)"><span class="small"><b>${esc(d.tipo)}</b>${d.curso?' · '+esc(d.curso):''}<br><span class="ri-sub">${fDT(d.created_at)}</span></span><button class="abtn" data-open="${esc(d.path)}">⬇ Descargar</button></div>`).join('')}</div></div>`:''}
   <p class="stitle">Datos del trabajador</p><div class="dcard"><div class="dcard-bd">
    <span class="lbl" style="margin-top:0">Nombre completo *</span><input class="i" data-f="nombre" value="${esc(t.nombre)}">
    <div class="grid2"><div><span class="lbl">CURP</span><input class="i mono" data-f="curp" maxlength="18" value="${esc(t.curp||'')}" style="text-transform:uppercase"></div><div><span class="lbl">RFC</span><input class="i mono" data-f="rfc" maxlength="13" value="${esc(t.rfc||'')}" style="text-transform:uppercase"></div></div>
    <div class="grid2"><div><span class="lbl">NSS</span><input class="i mono" data-f="nss" inputmode="numeric" maxlength="11" value="${esc(t.nss||'')}"></div><div><span class="lbl">Código postal</span><input class="i mono" data-f="cp" inputmode="numeric" maxlength="5" value="${esc(t.cp||'')}"></div></div>
    <div class="grid2"><div><span class="lbl">Teléfono</span><input class="i mono" data-f="telefono" inputmode="tel" maxlength="10" value="${esc(t.telefono||'')}"></div><div><span class="lbl">Tel. de emergencia</span><input class="i mono" data-f="tel_emergencia" inputmode="tel" maxlength="10" value="${esc(t.tel_emergencia||'')}"></div></div>
    <span class="lbl">Contacto de emergencia (nombre y parentesco)</span><input class="i" data-f="contacto_emergencia" value="${esc(t.contacto_emergencia||'')}">
    <button class="btn block" id="tw-save" style="margin-top:10px">Guardar datos</button></div></div>`;
  m.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>rhOpen(b.dataset.open));
  m.querySelectorAll('[data-rq]').forEach(b=>b.onclick=()=>rhPedir(t,b.dataset.rq));
  $('#tw-save').onclick=async()=>{const row={};let bad=null;m.querySelectorAll('[data-f]').forEach(i=>{const k=i.dataset.f;let v=i.value.trim().replace(/\s+/g,' ');if(['curp','rfc'].includes(k))v=v.toUpperCase();if(['nss','cp','telefono','tel_emergencia'].includes(k))v=v.replace(/\D/g,'');
      if(v&&RH_OK[k]&&!RH_OK[k][0](v))bad=bad||RH_OK[k][1];if(v!==(t[k]||''))row[k]=v||null});
    if(row.hasOwnProperty('nombre')&&!row.nombre)return toast('El nombre es obligatorio','err');if(bad)return toast(bad,'err');if(!Object.keys(row).length)return toast('No hay cambios');
    row.modificado_por=S.me.nombre||S.me.email;row.updated_at=new Date().toISOString();
    const {error}=await sb.from('nom_trabajador').update(row).eq('trab_uuid',id);if(error)return toast(/nss_unico|duplicate/i.test(error.message)?'Ese NSS ya está registrado con otro trabajador':error.message,'err');
    await sb.from('nom_trabajador_evento').insert({trab_uuid:id,de:t.estatus,a:t.estatus,motivo:'Residente actualizó: '+Object.keys(row).filter(k=>!['modificado_por','updated_at'].includes(k)).join(', '),usuario:S.me.nombre||S.me.email});
    toast('Datos guardados','ok');viewTrab(id)};
  const upC=async cam=>{const fs=await pickRaw(cam,false);if(!fs.length)return;const b=cam?$('#tc-cam'):$('#tc-file');b.disabled=true;b.innerHTML='<div class="spin"></div> Subiendo…';
    try{const r=await processFile(fs[0]);const path=await rhUpload(id,r);
      const {error:fe}=await sb.rpc('rh_contrato_firmar',{p_trab:id,p_path:path,p_usuario:S.me.nombre||S.me.email});if(fe)throw fe;
      await sb.from('rh_documento').insert({trab_uuid:id,tipo:'Contrato firmado',nombre:r.name,path,mime:r.mime,bytes:r.blob.size,subido_por:S.me.nombre||S.me.email});
      toast('Contrato firmado guardado','ok');viewTrab(id)}catch(e){toast(e.message,'err');b.disabled=false;b.textContent=cam?'📷 Foto del firmado':'📎 PDF firmado'}};
  $('#tc-cam').onclick=()=>upC(true);$('#tc-file').onclick=()=>upC(false);
  $('#tc-pdf').onclick=()=>rhContrato(t,false,'#tc-pdf');const tr2=$('#tc-ren');if(tr2)tr2.onclick=()=>rhContrato(t,true,'#tc-ren');
  setMenu([['👥','Mis trabajadores',()=>location.hash='trab'],['📋','Mis nóminas',()=>location.hash='nomina']]);
}
async function rhPedir(t,tipo){
  const hoy=isoD(mxNow());
  const body={alta_imss:`<div class="ri-sub">RH dará de alta a <b>${esc(t.nombre)}</b> en el IMSS. ${!t.nss||!t.curp?'<br><b style="color:var(--red)">Ayuda mucho si capturas su CURP y NSS antes.</b>':''}</div><span class="lbl">¿Desde qué fecha?</span><input class="i" type="date" id="rq-f" value="${hoy}">`,
    baja_imss:`<div class="ri-sub">RH dará de baja del IMSS a <b>${esc(t.nombre)}</b>.</div><span class="lbl">Último día trabajado</span><input class="i" type="date" id="rq-f" value="${hoy}">`,
    dc3:`<span class="lbl">¿Qué curso o capacitación? *</span><input class="i" id="rq-c" list="rq-cl" placeholder="Ej. Trabajos en altura"><datalist id="rq-cl">${['Trabajos en altura','Espacios confinados','Trabajos en caliente / soldadura','Uso de andamios','Manejo de montacargas','Primeros auxilios','Prevención y combate de incendios','Equipo de protección personal','Riesgo eléctrico / LOTO','Manejo de químicos'].map(x=>`<option value="${x}">`).join('')}</datalist><span class="lbl">¿Para cuándo la necesita?</span><input class="i" type="date" id="rq-f">`,
    incapacidad:`<div class="ri-sub">Reporta la incapacidad del IMSS. Si tienes la hoja, súbela.</div><span class="lbl">Desde</span><input class="i" type="date" id="rq-f" value="${hoy}"><button class="abtn" id="rq-doc" style="margin-top:8px">📷 Foto de la incapacidad</button><span class="ri-sub" id="rq-dn"></span>`,
    otro:''}[tipo];
  let doc=null;
  sheet(`<div class="sh-title">${esc(RH_TIPO[tipo])}</div><div class="sh-sub">${esc(t.nombre)}</div>${body}<span class="lbl">Comentario para RH</span><textarea class="i" id="rq-d" rows="2" placeholder="${tipo==='otro'?'¿Qué necesitas?':'Opcional'}"></textarea><button class="btn block" id="rq-ok" style="margin-top:12px">Enviar a RH</button>`,o=>{
    const dc=o.querySelector('#rq-doc');if(dc)dc.onclick=async()=>{const fs=await pickRaw(true,false);if(fs.length){try{doc=await processFile(fs[0]);o.querySelector('#rq-dn').textContent='✓ '+doc.name}catch(e){toast(e.message,'err')}}};
    o.querySelector('#rq-ok').onclick=async()=>{const curso=o.querySelector('#rq-c')?.value.trim()||null,det=o.querySelector('#rq-d').value.trim()||null;
      if(tipo==='dc3'&&!curso)return toast('Escribe el curso','err');if(tipo==='otro'&&!det)return toast('Escribe qué necesitas','err');
      const b=o.querySelector('#rq-ok');b.disabled=true;b.innerHTML='<div class="spin"></div> Enviando…';
      try{const {data:s,error}=await sb.from('rh_solicitud').insert({trab_uuid:t.trab_uuid,tipo,curso,detalle:det,fecha_efectiva:o.querySelector('#rq-f')?.value||null,solicitante_email:S.me.email,solicitante_nombre:S.me.nombre||S.me.email}).select().single();if(error)throw error;
        if(doc){const path=await rhUpload(t.trab_uuid,doc);await sb.from('rh_documento').insert({trab_uuid:t.trab_uuid,tipo:'Incapacidad',nombre:doc.name,path,mime:doc.mime,bytes:doc.blob.size,solicitud_id:s.sol_uuid,subido_por:S.me.nombre||S.me.email})}
        closeSheet();toast(RH_TIPO[tipo]+' enviada a RH','ok');viewTrab(t.trab_uuid)}catch(e){b.disabled=false;b.textContent='Enviar a RH';toast(e.message,'err')}};
  });
}
async function rhContrato(t,renovar,bid){
  const falta=RH_CAMPOS.filter(([k])=>!t[k]).map(c=>c[1]);
  if(falta.length&&!confirm('Faltan datos: '+falta.join(', ')+'.\nEsos espacios saldrán en blanco. ¿Descargar de todos modos?'))return;
  const b=$(bid),lbl=b.textContent;b.disabled=true;b.innerHTML='<div class="spin"></div> Generando…';
  try{const {data:c,error:ce}=await sb.rpc('rh_contrato_emitir',{p_trab:t.trab_uuid,p_renovar:!!renovar,p_usuario:S.me.nombre||S.me.email});if(ce)throw ce;
    const pu=c.project_uuid||t.ult_project_uuid;const [{data:pr},{data:si}]=pu?await Promise.all([sb.from('project').select('project_address,project_city_state').eq('project_uuid',pu).maybeSingle(),sb.from('rh_obra_siroc').select('numero').eq('project_uuid',pu).maybeSingle()]):[{data:null},{data:null}];const P=pr||{},U=x=>x?String(x).toUpperCase():'';
    const {data:cf}=await sb.from('rh_config').select('clave,valor').in('clave',['contrato_machote','empresa']);const C=Object.fromEntries((cf||[]).map(x=>[x.clave,x.valor]));
    if(!window.html2pdf)await new Promise((r,j)=>{const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/html2pdf.js@0.10.2/dist/html2pdf.bundle.min.js';s.onload=r;s.onerror=j;document.head.appendChild(s)});
    const fm=d=>d?new Date(d+'T12:00:00').toLocaleDateString('es-MX',{day:'numeric',month:'long',year:'numeric'}):'';
    const v={nombre:t.nombre,curp:t.curp,rfc:t.rfc,nss:t.nss,cp:t.cp,telefono:t.telefono,tel_emergencia:t.tel_emergencia,contacto_emergencia:t.contacto_emergencia,puesto:c.puesto||t.puesto,numero_contrato:String(c.numero),nombre_mayus:U(t.nombre),puesto_mayus:U(c.puesto||t.puesto),nacionalidad:'Mexicana',sexo:t.curp&&t.curp.length===18?(t.curp[10]==='H'?'Masculino':t.curp[10]==='M'?'Femenino':''):'',lugar_trabajo:U([P.project_address,P.project_city_state].filter(Boolean).join(', ')).replace(/\.+$/,''),obra_ciudad:U(P.project_city_state).replace(/\.+$/,''),siroc:si?.numero||'',sueldo_diario:(c.sueldo_semanal||t.sueldo_real||t.sueldo_ult)?Number((c.sueldo_semanal||t.sueldo_real||t.sueldo_ult)/7).toLocaleString('es-MX',{minimumFractionDigits:2,maximumFractionDigits:2}):'',fecha_inicio:fm(c.fecha_inicio),obra:t.ult_obra?t.ult_obra+' '+(t.ult_obra_nombre||''):'',empresa:C.empresa||'GHC SOLUCIONES',
      fecha_ingreso:fm(t.fecha_ingreso),fecha_termino:fm(c.fecha_fin),dias_contrato:'30',fecha_hoy:new Date().toLocaleDateString('es-MX',{day:'numeric',month:'long',year:'numeric'}),sueldo_semanal:(c.sueldo_semanal||t.sueldo_real||t.sueldo_ult)?fMoney(c.sueldo_semanal||t.sueldo_real||t.sueldo_ult):'',sueldo_imss:t.sueldo_imss?fMoney(t.sueldo_imss):''};
    const el=document.createElement('div');el.style.cssText='font-family:Georgia,serif;font-size:12px;line-height:1.55;color:#000';el.innerHTML=(C.contrato_machote||'').replace(/\{\{(\w+)\}\}/g,(m,k)=>esc(v[k]||'________'));
    await html2pdf().set({margin:[16,18,16,18],pagebreak:{mode:['css','legacy'],avoid:['p','tr']},filename:`Contrato #${c.numero} ${t.nombre}.pdf`,html2canvas:{scale:2},jsPDF:{unit:'mm',format:'letter'}}).from(el).save();
  }catch(e){toast(e.message||'No se pudo generar','err')}
  b.disabled=false;b.textContent=lbl;viewTrab(t.trab_uuid);
}
