/* ===== 💸 Solicitudes de pago: servicios, impuestos y proveedores de gastos indirectos (solo personas designadas) ===== */
const PAG_TIPOS={
  'Servicio':['Energía eléctrica','Agua','Teléfono e internet','Renta','Gas','Vigilancia','Limpieza','Software y suscripciones','Mantenimiento','Otro'],
  'Impuesto':['ISR','IVA','IMSS','INFONAVIT','Impuesto sobre nómina','Predial','Derechos vehiculares','Otro'],
  'Proveedor indirecto':['Papelería y oficina','Honorarios y consultoría','Contabilidad','Legal','Publicidad','Seguros','Otro']};
(()=>{const st=document.createElement('style');st.textContent='.seg3{display:grid;grid-template-columns:repeat(3,1fr);gap:3px;background:var(--s3);border-radius:12px;padding:3px;margin-bottom:4px}.seg3 button{border:0;background:transparent;padding:9px 4px;border-radius:9px;font:700 12.5px var(--sans);color:var(--mut)}.seg3 button.on{background:var(--surface);color:var(--acc);box-shadow:0 1px 3px rgba(0,0,0,.08)}';document.head.appendChild(st)})();
const PAG_EMP=['GHC','CEJA','EDC'];
const PAG_FORMA=['Transferencia','Tarjeta de crédito','Tarjeta de débito','Efectivo'];
const pagPuede=()=>Array.isArray(S.me?.modulos)&&S.me.modulos.includes('pagos_solicitar');
const pagEstado=p=>p.cancelado_motivo||p.oc_status==='Cancelado'?'Cancelada':p.oc_status==='Pagado'?'Pagada':p.oc_status==='Parcialmente pagada'?'Pago parcial':'Por pagar';
const pagChip=p=>{const e=pagEstado(p);return`<span class="bdg ${e==='Pagada'?'b-rec':e==='Cancelada'?'b-can':e==='Pago parcial'?'b-comp':'b-pend'}">${e}</span>`};
const pagMoney=n=>Number(n||0).toLocaleString('es-MX',{style:'currency',currency:'MXN'});

async function viewPagList(){
  setHeader('Solicitudes de pago','Servicios · Impuestos · Indirectos',false);setBar('');
  const m=$('#main');
  if(!pagPuede()){m.innerHTML=navSeg('pag')+'<div class="empty">No tienes permiso para solicitar pagos. Pídelo a un administrador.</div>';return}
  m.innerHTML=navSeg('pag')+'<div class="center"><div class="spin d"></div></div>';
  const {data,error}=await sb.from('v_pago_solicitud').select('*').ilike('correo',S.me.email).order('created_at',{ascending:false}).limit(200);
  if(location.hash!=='#pagos')return;
  if(error){m.innerHTML=navSeg('pag')+`<div class="empty">${esc(error.message)}</div>`;return}
  const L=data||[];S.pagList=L;
  const pend=L.filter(p=>pagEstado(p)==='Por pagar'||pagEstado(p)==='Pago parcial');
  m.innerHTML=navSeg('pag')+`<div class="mod-intro">Pide aquí el pago de <b>servicios</b> (luz, agua, internet, renta…), <b>impuestos</b> y <b>proveedores de gastos indirectos</b>. Tu solicitud llega directo a Pagos y aquí ves cuándo se pagó y su comprobante.</div>
   ${pend.length?`<p class="stitle">Por pagar (${pend.length} · ${pagMoney(pend.reduce((s,p)=>s+Number(p.monto)-Number(p.pagado||0),0))})</p>${pend.map(pagItem).join('')}`:''}
   <p class="stitle">Historial</p>${L.filter(p=>!pend.includes(p)).map(pagItem).join('')||'<div class="empty">Aún no has pedido pagos.</div>'}
   <button class="btn fab" onclick="location.hash='pagos/nuevo'">＋ Solicitar pago</button>`;
}
function pagItem(p){const venc=pagEstado(p)==='Por pagar'&&p.fecha_limite<isoD(mxNow());
  return`<a class="ritem" href="#pagos/${p.pag_uuid}"><div class="row between"><b>${esc(p.beneficiario)}</b><span class="mono" style="font-weight:700">${pagMoney(p.monto)}</span></div>
   <div class="row between" style="margin-top:3px"><span class="ri-sub">${esc(p.categoria||p.tipo)} · ${esc(p.concepto)}${p.periodo?' · '+esc(p.periodo):''}</span>${pagChip(p)}</div>
   <div class="ri-sub" style="margin-top:2px">${esc(p.folio)} · límite ${fDate(p.fecha_limite)}${venc?' · <b style="color:var(--red)">vencida</b>':''}${p.fecha_pagado?' · pagada '+fDate(p.fecha_pagado):''}</div></a>`}

async function viewPag(id){
  setHeader('Solicitud de pago','',true);setBar('');
  const m=$('#main');m.innerHTML='<div class="center"><div class="spin d"></div></div>';
  const {data:p,error}=await sb.from('v_pago_solicitud').select('*').eq('pag_uuid',id).maybeSingle();
  if(location.hash!=='#pagos/'+id)return;
  if(error||!p){m.innerHTML=`<div class="empty">${esc(error?.message||'No encontrada')}</div>`;return}
  setHeader(p.folio,p.oc_number?'OC '+p.oc_number:'',true);
  const e=pagEstado(p),puedeCancelar=e==='Por pagar'&&Number(p.pagado||0)===0;
  const kv=(k,v)=>v?`<div class="row between" style="padding:6px 0;border-bottom:1px solid var(--bdr);gap:10px"><span class="ri-sub">${k}</span><span class="small" style="text-align:right">${v}</span></div>`:'';
  m.innerHTML=`<div class="dcard"><div class="dcard-bd">
     <div class="row between"><b style="font-size:16px">${esc(p.beneficiario)}</b>${pagChip(p)}</div>
     <div class="mono" style="font-size:22px;font-weight:700;margin:6px 0 2px">${pagMoney(p.monto)}</div>
     <div class="ri-sub">${esc(p.tipo)}${p.categoria?' · '+esc(p.categoria):''} · límite ${fDate(p.fecha_limite)}</div></div></div>
   <div class="dcard"><div class="dcard-bd">
     ${kv('Concepto',esc(p.concepto))}${kv('Periodo',esc(p.periodo||''))}${kv('Referencia / línea de captura',p.referencia?`<span class="mono">${esc(p.referencia)}</span>`:'')}
     ${kv('Empresa',esc(p.empresa))}${kv('Se carga a',esc([p.project_id,p.project_name].filter(Boolean).join(' ')||'—'))}${kv('Forma de pago',esc(p.forma_pago))}
     ${kv('CLABE',p.clabe?`<span class="mono">${esc(p.clabe)}</span>`:'')}${kv('Banco',esc(p.banco||''))}${kv('RFC',esc(p.rfc||''))}
     ${kv('Pagado',Number(p.pagado)>0?pagMoney(p.pagado)+(p.fecha_pagado?' el '+fDate(p.fecha_pagado):''):'')}
     ${kv('Notas',esc(p.notas||''))}${kv('Cancelada',esc(p.cancelado_motivo||''))}
     ${kv('Pidió',esc(p.solicitante||'')+' · '+fDT(p.created_at))}</div></div>
   <div class="minirow" style="flex-wrap:wrap;gap:8px">
     ${p.archivo_url?`<a class="abtn" href="${esc(p.archivo_url)}" target="_blank" rel="noopener">📎 Recibo / factura</a>`:''}
     ${p.comprobante_url?`<a class="abtn prim" href="${esc(p.comprobante_url)}" target="_blank" rel="noopener">⬇ Comprobante de pago</a>`:''}
     <button class="abtn" id="pg-rep">↻ Pedir de nuevo</button>
     ${puedeCancelar?'<button class="abtn" id="pg-can" style="color:var(--red)">Cancelar solicitud</button>':''}</div>`;
  $('#pg-rep').onclick=()=>{S.pagDraft={...p,periodo:'',monto:'',fecha_limite:'',archivo_url:null,notas:''};location.hash='pagos/nuevo'};
  const c=$('#pg-can');if(c)c.onclick=async()=>{const mot=prompt('¿Por qué la cancelas?');if(mot===null)return;
    const {error}=await sb.rpc('pago_cancelar',{p_pag:id,p_motivo:mot.trim()||'Sin motivo'});if(error)return toast(error.message,'err');toast('Solicitud cancelada','ok');viewPag(id)};
}

async function viewPagNew(){
  setHeader('Solicitar pago','Llega directo a Pagos',true);
  const m=$('#main');
  if(!pagPuede()){m.innerHTML='<div class="empty">No tienes permiso para solicitar pagos.</div>';return}
  const d=S.pagDraft||{};S.pagDraft=null;
  if(!S.pagProv){const {data}=await sb.from('proveedor').select('supplier_id,nombre_corto,razon_social,rfc,cuenta_clabe').order('nombre_corto');S.pagProv=data||[]}
  if(!S.pagProj){const {data}=await sb.from('project').select('project_uuid,project_id,project_name').in('status',['En construcción','Por iniciar']).order('project_id',{ascending:false});S.pagProj=data||[]}
  let tipo=d.tipo||'Servicio',file=null;
  const hoy=new Date(mxNow());hoy.setDate(hoy.getDate()+3);
  m.innerHTML=`<div class="dcard"><div class="dcard-bd">
    <span class="lbl" style="margin-top:0">¿Qué vas a pagar?</span>
    <div class="seg3" id="pg-tipo">${Object.keys(PAG_TIPOS).map(t=>`<button type="button" data-t="${t}" class="${t===tipo?'on':''}">${t==='Proveedor indirecto'?'Proveedor':t}</button>`).join('')}</div>
    <div class="grid2"><div><span class="lbl">Categoría</span><select class="i" id="pg-cat"></select></div>
      <div><span class="lbl">Empresa que paga</span><select class="i" id="pg-emp">${PAG_EMP.map(e=>`<option ${e===(d.empresa||'GHC')?'selected':''}>${e}</option>`).join('')}</select></div></div>
    <span class="lbl">¿A quién se le paga? *</span><input class="i" id="pg-ben" list="pg-provs" autocomplete="off" placeholder="Ej. CFE, SAT, Telmex, nombre del proveedor" value="${esc(d.beneficiario||'')}">
    <datalist id="pg-provs">${S.pagProv.map(p=>`<option value="${esc(p.nombre_corto)}">`).join('')}</datalist>
    <div class="ri-sub" id="pg-provhint" style="margin-top:4px"></div>
    <span class="lbl">Concepto *</span><input class="i" id="pg-con" placeholder="Ej. Recibo de luz oficina, ISR retenciones" value="${esc(d.concepto||'')}">
    <div class="grid2"><div><span class="lbl">Monto total $ *</span><input class="i mono" id="pg-mon" inputmode="decimal" placeholder="0.00" value="${d.monto||''}"></div>
      <div><span class="lbl">Pagar a más tardar *</span><input class="i" type="date" id="pg-fec" value="${d.fecha_limite||isoD(hoy)}"></div></div>
    <div class="grid2"><div><span class="lbl">Periodo</span><input class="i" id="pg-per" placeholder="Ej. Diciembre 2026" value="${esc(d.periodo||'')}"></div>
      <div><span class="lbl">Forma de pago</span><select class="i" id="pg-for">${PAG_FORMA.map(f=>`<option ${f===(d.forma_pago||'Transferencia')?'selected':''}>${f}</option>`).join('')}</select></div></div>
    <span class="lbl" id="pg-ref-l">Referencia</span><input class="i mono" id="pg-ref" value="${esc(d.referencia||'')}">
    <div id="pg-bank"><div class="grid2"><div><span class="lbl">CLABE</span><input class="i mono" id="pg-clabe" inputmode="numeric" maxlength="18" value="${esc(d.clabe||'')}"></div>
      <div><span class="lbl">Banco</span><input class="i" id="pg-banco" value="${esc(d.banco||'')}"></div></div>
      <span class="lbl">RFC</span><input class="i mono" id="pg-rfc" maxlength="13" style="text-transform:uppercase" value="${esc(d.rfc||'')}"></div>
    <span class="lbl">Se carga a</span><select class="i" id="pg-proj"><option value="">Indirectos de la empresa (automático)</option>${S.pagProj.map(p=>`<option value="${p.project_uuid}" ${p.project_uuid===d.project_uuid?'selected':''}>${esc(p.project_id+' '+(p.project_name||''))}</option>`).join('')}</select>
    <span class="lbl">Recibo, factura o línea de captura</span>
    <div class="minirow"><button type="button" class="abtn" id="pg-cam">📷 Foto</button><button type="button" class="abtn" id="pg-file">📎 PDF o imagen</button><span class="ri-sub" id="pg-fn"></span></div>
    <span class="lbl">Notas para Pagos</span><textarea class="i" id="pg-not" rows="2">${esc(d.notas||'')}</textarea>
    <button class="btn block" id="pg-ok" style="margin-top:12px">Enviar solicitud</button></div></div>`;
  const prov=()=>S.pagProv.find(p=>p.nombre_corto.toLowerCase()===$('#pg-ben').value.trim().toLowerCase());
  const sync=()=>{const cats=PAG_TIPOS[tipo];$('#pg-cat').innerHTML=cats.map(c=>`<option ${c===d.categoria?'selected':''}>${c}</option>`).join('');
    $('#pg-ref-l').textContent=tipo==='Impuesto'?'Línea de captura':tipo==='Servicio'?'Número de servicio o referencia':'Referencia o número de factura';
    const pv=prov();$('#pg-bank').style.display=(pv&&pv.cuenta_clabe)||tipo==='Impuesto'?'none':'';
    $('#pg-provhint').innerHTML=pv?`✓ Proveedor del catálogo${pv.cuenta_clabe?' · CLABE '+esc(pv.cuenta_clabe):' · sin CLABE registrada'}`:''};
  $('#pg-tipo').onclick=e=>{const b=e.target.closest('button');if(!b)return;tipo=b.dataset.t;document.querySelectorAll('#pg-tipo button').forEach(x=>x.classList.toggle('on',x===b));d.categoria=null;sync()};
  $('#pg-ben').oninput=sync;sync();
  const pick=async cam=>{const fs=await pickRaw(cam,false);if(!fs.length)return;try{file=await processFile(fs[0]);$('#pg-fn').textContent='✓ '+(fs[0].name||'foto')}catch(x){toast(x.message,'err')}};
  $('#pg-cam').onclick=()=>pick(true);$('#pg-file').onclick=()=>pick(false);
  $('#pg-ok').onclick=async()=>{const v=i=>$(i).value.trim();const monto=Number(v('#pg-mon').replace(/[$,\s]/g,''));
    if(!v('#pg-ben'))return toast('Escribe a quién se le paga','err');if(!v('#pg-con'))return toast('Escribe el concepto','err');
    if(!(monto>0))return toast('Escribe el monto','err');if(!v('#pg-fec'))return toast('Pon la fecha límite','err');
    const clabe=v('#pg-clabe').replace(/\D/g,'');if(clabe&&clabe.length!==18)return toast('La CLABE debe tener 18 dígitos','err');
    {const pv0=prov(),fo=v('#pg-for'),tieneCl=!!(pv0&&pv0.cuenta_clabe)||!!clabe;
     if(tipo==='Impuesto'&&!v('#pg-ref'))return toast('Pon la línea de captura','err');
     if(tipo==='Servicio'&&!v('#pg-ref')&&!tieneCl)return toast('Pon el número de servicio/referencia o la CLABE','err');
     if(tipo==='Proveedor'&&/transfer|cheque/i.test(fo)){if(!tieneCl)return toast('Falta la CLABE del proveedor','err');if(!(pv0&&pv0.cuenta_clabe)&&!v('#pg-banco'))return toast('Falta el banco','err')}}
    const b=$('#pg-ok');b.disabled=true;b.innerHTML='<div class="spin"></div> Enviando…';
    try{let url=null,nom=null;if(file){const path=`pagos/${Date.now()}_${safeName(file.name||'recibo')}`;const {error:ue}=await sb.storage.from('requisiciones').upload(path,file.blob,{contentType:file.mime,upsert:false});if(ue)throw new Error('No se pudo subir el archivo: '+ue.message);
        url=sb.storage.from('requisiciones').getPublicUrl(path).data.publicUrl;nom=file.name||'recibo'}
      const pv=prov();const {data,error}=await sb.rpc('pago_solicitar',{p:{tipo,categoria:v('#pg-cat'),empresa:v('#pg-emp'),beneficiario:v('#pg-ben'),supplier_id:pv?.supplier_id||null,concepto:v('#pg-con'),monto,fecha_limite:v('#pg-fec'),
        periodo:v('#pg-per'),forma_pago:v('#pg-for'),referencia:v('#pg-ref'),clabe:(pv&&pv.cuenta_clabe)?'':clabe,banco:(pv&&pv.cuenta_clabe)?'':v('#pg-banco'),rfc:pv?'':v('#pg-rfc').toUpperCase(),project_uuid:v('#pg-proj')||null,archivo_url:url,archivo_nombre:nom,notas:v('#pg-not')}});
      if(error)throw error;toast(`Solicitud ${data.folio} enviada a Pagos (OC ${data.oc_number})`,'ok');location.hash='pagos'}
    catch(x){toast(x.message,'err');b.disabled=false;b.textContent='Enviar solicitud'}};
}
