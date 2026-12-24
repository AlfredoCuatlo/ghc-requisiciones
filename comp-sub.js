/* ================= SUBCONTRATOS y DESTAJOS (Compras) ================= */
const MS={sub:[],des:[],filt:{sub:'pend',des:'atender'},sel:null};
const MCH={Solicitada:'st-Pendiente','Por revisar':'st-En-compra','En cotización':'st-En-compra',Contratada:'st-100-con-OC',Terminada:'st-Pagada',Cancelada:'st-Cancelada',Borrador:'st-Pendiente',Enviada:'st-En-compra',Regresada:'st-Cancelada',Aprobada:'st-OC-parcial','Con OC':'st-100-con-OC',Pagada:'st-Pagada',Pendiente:'st-Pendiente',Pagado:'st-Pagada'};
const mch=s=>`<span class="bdg ${MCH[s]||'st-Pendiente'}">${esc(s)}</span>`;
const SF=[['pend','Por atender',x=>['Solicitada','Por revisar','En cotización'].includes(x.estatus)],['rev','🤝 Ya contratados por revisar',x=>x.estatus==='Por revisar'],['bus','🔎 Por conseguir',x=>['Solicitada','En cotización'].includes(x.estatus)],['est','Estimaciones por revisar',x=>x.est_por_revisar>0],['oc','Aprobadas sin OC',x=>x.est_sin_oc>0],['act','Contratados',x=>x.estatus==='Contratada'],['term','Terminados',x=>x.estatus==='Terminada'],['todas','Todos',()=>true]];
const DF=[['atender','Por atender (revisar + hacer OC)',x=>['Enviada','Aprobada'].includes(x.estatus)],['pend','Por revisar',x=>x.estatus==='Enviada'],['aprob','Aprobadas sin OC',x=>x.estatus==='Aprobada'],['conoc','Con OC',x=>x.estatus==='Con OC'],['pag','Pagadas',x=>x.estatus==='Pagada'],['reg','Regresadas',x=>x.estatus==='Regresada'],['todas','Todas',()=>true]];
const TIPOS_PAGO=['Transferencia','Efectivo','Cheque','Tarjeta de débito','Tarjeta de crédito','Otro'];

function setMode(m){
  S.mode=m;document.querySelectorAll('#mseg [data-m]').forEach(b=>b.classList.toggle('on',b.dataset.m===m));
  $('#msrch').classList.toggle('hidden',m!=='mat');$('#nsrch').classList.toggle('hidden',m!=='nom');$('#fsrch').classList.toggle('hidden',m!=='fot');$('#ssrch').classList.toggle('hidden',!(m==='sub'||m==='des'));$('#d-cat').classList.toggle('hidden',m!=='des');
  $('#R').innerHTML=`<div class="empty-r"><h2>${{mat:'Selecciona una requisición',nom:'Selecciona una nómina',sub:'Selecciona un subcontrato',des:'Selecciona una solicitud de destajo',fot:'Cargando fotos…'}[m]}</h2></div>`;
  S.selId=null;N.sel=null;MS.sel=null;if(S.chDet){sb.removeChannel(S.chDet);S.chDet=null}
  if(m!=='fot'&&$('#rlist'))$('#rlist').classList.remove('hidden');
  if(m==='nom')loadNom();else if(m==='mat')renderList();else if(m==='fot'){$('#rlist').classList.add('hidden');loadFotosC()}else{renderModList();loadMods()}
}
function modAlert(t,b){toast(t+(b?' · '+b:''),'ok');if(document.hidden){S.unread++;document.title=`(${S.unread}) Requisiciones · Compras`}
  if('Notification' in window&&Notification.permission==='granted'){try{new Notification(t,{body:b||''})}catch(e){}}}
async function loadMods(){
  const [s,d]=await Promise.all([sb.from('v_sub').select('*').order('created_at',{ascending:false}).limit(1000),sb.from('v_des').select('*').neq('estatus','Borrador').order('created_at',{ascending:false}).limit(1000)]);
  MS.sub=s.data||[];MS.des=d.data||[];
  const sb_=MS.sub.filter(x=>['Solicitada','Por revisar','En cotización'].includes(x.estatus)||x.est_por_revisar||x.est_sin_oc).length;const db_=MS.des.filter(x=>['Enviada','Aprobada'].includes(x.estatus)).length;
  const bs=document.querySelector('#mseg [data-m=sub]'),bd=document.querySelector('#mseg [data-m=des]');const us=Object.keys(MS.unread.sub).length,ud=Object.keys(MS.unread.des).length;if(bs)bs.dataset.badge=(sb_+us)||'';if(bd)bd.dataset.badge=(db_+ud)||'';
  if(S.mode==='sub'||S.mode==='des')renderModList();
  if(MS.sel&&S.mode==='sub'&&!$('.modal-ov'))openSub(MS.sel,true);if(MS.sel&&S.mode==='des'&&!$('.modal-ov'))openDes(MS.sel,true);
}
function renderModList(){
  const m=S.mode,L=m==='sub'?MS.sub:MS.des,F=m==='sub'?SF:DF;const q=($('#sq').value||'').trim().toLowerCase();
  const base=L.filter(x=>!q||[x.folio,x.titulo,x.project_id,x.project_name,x.rfp_number,x.solicitante_nombre,x.residente_nombre,x.proveedor_nombre,x.destajistas].join(' ').toLowerCase().includes(q));
  filtDD($('#schips'),F.map(([k,l,f])=>[k,l,base.filter(f).length]),MS.filt[m],k=>{MS.filt[m]=k;renderModList()});
  const rows=base.filter((F.find(f=>f[0]===MS.filt[m])||F[F.length-1])[2]);if(m==='des'&&MS.filt[m]==='atender')rows.sort((a,b)=>((b.estatus==='Aprobada')-(a.estatus==='Aprobada')));
  $('#lcount').textContent=rows.length+' de '+L.length;
  $('#rlist').innerHTML=rows.length?rows.map(x=>m==='sub'?`<div class="ritem ${x.sub_uuid===MS.sel?'sel':''}" data-id="${x.sub_uuid}">
     <div style="display:flex;justify-content:space-between;gap:6px"><span class="ri-num">${esc(x.folio)}${x.forma_pago==='Efectivo'?' · 💵':''}${x.iva_modo==='incluido'?' · IVA incl.':x.iva_modo==='sin'?' · sin IVA':''}</span>${mch(x.estatus)}</div>
     <div class="ri-tit">${MS.unread.sub[x.sub_uuid]?`<span class="bell-b">💬 ${MS.unread.sub[x.sub_uuid]}</span> `:''}${esc(x.titulo)}</div><div class="ri-sub">${esc(x.project_id||'')} · ${esc(x.project_name||'')} · ${esc(x.solicitante_nombre||'')}</div>
     <div class="ri-sub" style="display:flex;justify-content:space-between;margin-top:3px"><span>${x.proveedor_nombre?'🏗 '+esc(x.proveedor_nombre):esc(x.especialidad||'')}</span><span class="mono">${x.monto_contrato>0?fMoney(x.monto_contrato):''}</span></div>
     ${x.est_por_revisar?`<div class="ri-sub" style="color:var(--amber);font-weight:700">⏳ ${x.est_por_revisar} estimación(es) por revisar</div>`:''}${x.est_sin_oc?`<div class="ri-sub" style="color:var(--acc);font-weight:700">🧾 ${x.est_sin_oc} aprobada(s) sin OC</div>`:''}</div>`
    :`<div class="ritem ${x.sol_uuid===MS.sel?'sel':''}" data-id="${x.sol_uuid}">
     <div style="display:flex;justify-content:space-between;gap:6px"><span class="ri-num">${esc(x.folio)}</span><span>${x.estatus==='Aprobada'?'<span class="bdg" style="background:#EDE9FE;color:#3B2FA0">🧾 Lista para OC</span> ':''}${mch(x.estatus)}</span></div>
     <div class="ri-tit">${MS.unread.des[x.sol_uuid]?`<span class="bell-b">💬 ${MS.unread.des[x.sol_uuid]}</span> `:''}${esc(x.project_id||'')} · ${esc(x.project_name||'')}</div><div class="ri-sub">${esc(x.residente_nombre||'')}${x.periodo_ini?' · '+fDate(x.periodo_ini)+' – '+fDate(x.periodo_fin):''}</div>
     <div class="ri-sub" style="display:flex;justify-content:space-between;margin-top:3px"><span>🔨 ${x.n_destajistas} destajista(s)</span><b class="mono">${fMoney(x.total)}</b></div></div>`).join(''):'<div class="lempty">Nada en este filtro.</div>';
  $('#rlist').querySelectorAll('.ritem').forEach(el=>el.onclick=()=>m==='sub'?openSub(el.dataset.id):openDes(el.dataset.id));
}
function promptModal(title,sub,ph,ok,danger){return new Promise(res=>{modal(`<div class="modal-title">${esc(title)}</div>${sub?`<div class="modal-sub">${esc(sub)}</div>`:''}<textarea id="pm-t" rows="3" style="width:100%;padding:8px;border:1.5px solid var(--bdr);border-radius:8px;font-family:inherit" placeholder="${esc(ph||'')}"></textarea>
  <div class="modal-footer"><button class="bcancel" id="pm-x">Cancelar</button><button class="bsub" id="pm-ok" style="${danger?'background:var(--red)':''}">${esc(ok||'Aceptar')}</button></div>`,mm=>{mm.querySelector('#pm-t').focus();mm.querySelector('#pm-x').onclick=()=>{mm.remove();res(null)};mm.querySelector('#pm-ok').onclick=()=>{const v=mm.querySelector('#pm-t').value.trim();mm.remove();res(v)}})})}
function tipoPagoModal(title,sub,ok,opt){opt=opt||{};return new Promise(async res=>{
  let pv={};if(opt.prov){try{const {data}=await sb.from('proveedor').select('bank_id,cuenta,cuenta_clabe,banco:bank_id(bank_name)').eq('supplier_id',opt.prov).maybeSingle();pv=data||{}}catch(e){}}
  const bn=pv.banco?.bank_name||'',hoy=new Date().toISOString().slice(0,10);
  modal(`<div class="modal-title">${esc(title)}</div><div class="modal-sub">${sub}</div>
  <div class="fg"><label>Tipo de pago *</label><select id="tp">${TIPOS_PAGO.map(t=>`<option ${t===opt.tp?'selected':''}>${t}</option>`).join('')}</select></div>
  <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><div class="fg"><label>Fecha de pago *</label><input type="date" id="pg-fp" min="${hoy}"></div><div class="fg"><label>Fecha de entrega *</label><input type="date" id="pg-fe"></div></div>
  ${opt.prov?`<div class="fg"><label>Banco *</label><input id="pg-bn" value="${esc(bn)}" placeholder="Banco del proveedor"></div>
  <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><div class="fg"><label>CLABE</label><input id="pg-cl" inputmode="numeric" maxlength="18" value="${esc(pv.cuenta_clabe||'')}" placeholder="18 dígitos"></div><div class="fg"><label>Cuenta</label><input id="pg-cu" value="${esc(pv.cuenta||'')}"></div></div>
  <div class="mut" style="font-size:10.5px;margin-top:-4px">Se precargan del catálogo de proveedores. Para transferencia o cheque se necesita banco y CLABE o cuenta.</div>`:''}
  ${opt.nota?`<div class="mut" style="font-size:10.5px;margin-top:6px">${opt.nota}</div>`:''}
  <div class="modal-footer"><button class="bcancel" id="tx">Cancelar</button><button class="bsub" id="tok">${esc(ok)}</button></div>`,mm=>{
    const q=k=>mm.querySelector(k);q('#tx').onclick=()=>{mm.remove();res(null)};
    q('#tok').onclick=()=>{const tp=q('#tp').value,fp=q('#pg-fp').value,fe=q('#pg-fe').value;
      if(!fp){toast('Pon la fecha de pago','err');return q('#pg-fp').focus()}
      if(!fe){toast('Pon la fecha de entrega','err');return q('#pg-fe').focus()}
      const r={tp,fecha_pago:fp,fecha_entrega:fe};
      if(opt.prov){const bk=q('#pg-bn').value.trim(),cl=q('#pg-cl').value.replace(/\s/g,''),cu=q('#pg-cu').value.trim();
        if(/transfer|cheque/i.test(tp)){if(!bk){toast('Falta el banco','err');return q('#pg-bn').focus()}if(!cl&&!cu){toast('Falta la CLABE o la cuenta','err');return q('#pg-cl').focus()}}
        if(cl&&!/^\d{18}$/.test(cl)){toast('La CLABE debe tener 18 dígitos','err');return q('#pg-cl').focus()}
        Object.assign(r,{banco:bk||null,clabe_interbancaria:cl||null,cuenta:cu||null})}
      if(opt.check){const m=opt.check(r);if(m){toast(m,'err');return}}
      mm.remove();res(r)}})})}
// Completa en la(s) OC(s) recién creadas los datos de pago y fechas
async function ocAplicarPago(nums,r){nums=(nums||[]).filter(Boolean);if(!nums.length||!r)return;
  const row={fecha_pago:r.fecha_pago,fecha_entrega:r.fecha_entrega,tipo_pago:r.tp};
  ['banco','clabe_interbancaria','cuenta'].forEach(k=>{if(r[k])row[k]=r[k]});
  const {error}=await sb.from('oc').update(row).in('oc_number',nums);if(error)toast('OC creada, pero no se guardaron las fechas de pago: '+error.message,'err')}
const thumbsC=list=>list.length?adjThumbs(list):'';
MS.unread={sub:{},des:{}};
async function loadModUnread(){const {data}=await sb.from('mod_mensaje').select('modulo,ref_uuid').eq('de_compras',false).is('leido_at',null).limit(2000);MS.unread={sub:{},des:{}};(data||[]).forEach(x=>MS.unread[x.modulo][x.ref_uuid]=(MS.unread[x.modulo][x.ref_uuid]||0)+1);paintModBadges()}
function paintModBadges(){if(S.mode==='sub'||S.mode==='des')renderModList()}
async function modMsgCard(modulo,ref,nombre){
  const {data}=await sb.from('mod_mensaje').select('*').eq('modulo',modulo).eq('ref_uuid',ref).order('created_at');const M=data||[];
  if(M.some(x=>!x.de_compras&&!x.leido_at)){sb.from('mod_mensaje').update({leido_at:new Date().toISOString()}).eq('modulo',modulo).eq('ref_uuid',ref).eq('de_compras',false).is('leido_at',null).then(()=>{});delete MS.unread[modulo][ref];paintModBadges()}
  return`<div class="dcard ${M.some(x=>!x.de_compras)?'msg-hot':''}" id="mm-card"><div class="cardt"><h3>💬 Mensajes con ${esc(nombre||'el residente')} (${M.length})</h3></div><div style="padding:8px 18px 12px">
   ${M.map(k=>`<div class="cmt ${k.de_compras?'cp':''}">${avC(k.autor_email,k.autor_nombre)}<b>${esc(k.autor_nombre||k.autor_email)}</b> <span class="mut" style="font-size:10px">${fDT(k.created_at)}${k.de_compras&&k.leido_at?' · ✓✓ visto':''}</span><div style="white-space:pre-wrap">${esc(k.texto)}</div></div>`).join('')||'<div class="mut" style="font-size:11px">Sin mensajes todavía. Escríbele al residente: le llega una notificación en su app.</div>'}
   <div style="display:flex;gap:6px;margin-top:6px"><input id="mm-txt" placeholder="Escribir a ${esc((nombre||'el residente').split(' ')[0])}…" style="flex:1;padding:7px 10px;border:1.5px solid var(--bdr);border-radius:8px;font-size:12px"><button class="abtn prim" id="mm-send">Enviar</button></div></div></div>`}
function bindModMsgC(modulo,ref,reload){const b=$('#mm-send'),i=$('#mm-txt');if(!b)return;const go=async()=>{const t=i.value.trim();if(!t||b.disabled)return;b.disabled=true;
  const {error}=await sb.from('mod_mensaje').insert({modulo,ref_uuid:ref,autor_email:S.me.email,autor_nombre:myName(),de_compras:true,texto:t});b.disabled=false;if(error)return toast(error.message,'err');i.value='';toast('Mensaje enviado al residente','ok');reload()};
  b.onclick=go;i.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();go()}};const w=$('#R').querySelector('[data-wmsg]');if(w)w.onclick=()=>{i.scrollIntoView({behavior:'smooth',block:'center'});setTimeout(()=>i.focus(),300)}}

/* ---------- SUBCONTRATO ---------- */
async function openSub(id,silent){
  MS.sel=id;document.querySelectorAll('#rlist .ritem').forEach(el=>el.classList.toggle('sel',el.dataset.id===id));
  if(!silent)$('#R').innerHTML='<div class="lempty" style="padding-top:80px"><span class="spin"></span>Cargando…</div>';
  const [s,c,e,a,ev]=await Promise.all([sb.from('v_sub').select('*').eq('sub_uuid',id).maybeSingle(),sb.from('v_sub_avance').select('*').eq('sub_uuid',id).order('orden'),
    sb.from('sub_estimacion').select('*,oc:oc_uuid(oc_number,status),lineas:sub_est_linea(concepto_uuid,cantidad)').eq('sub_uuid',id).order('numero'),sb.from('sub_adjunto').select('*').eq('sub_uuid',id).order('created_at'),
    sb.from('sub_evento').select('*').eq('sub_uuid',id).order('created_at',{ascending:false}).limit(100)]);
  const {data:OPS0}=await sb.from('sub_opcion').select('*').eq('sub_uuid',id).order('created_at');const OPS=OPS0||[];
  if(MS.sel!==id)return;const x=s.data;if(!x)return;const C=c.data||[],E=e.data||[],A=a.data||[];
  const con=['Contratada','Terminada'].includes(x.estatus);const CT=x.modo==='contratado';const hasOC=!!x.oc_uuid;const editPU=x.estatus!=='Cancelada'&&x.estatus!=='Terminada'&&!hasOC;
  const totC=()=>C.reduce((t,k)=>t+Number(k.cantidad||0)*Number(k.precio_unitario||0),0);
  const sc=$('#R').scrollTop;const _kt=document.getElementById('mm-txt'),_keep=_kt?_kt.value:'',_kf=_kt&&document.activeElement===_kt;
  $('#R').innerHTML=`<div class="detail">
   <div class="dcard"><div class="dcard-hd"><div style="min-width:0"><div class="dcard-num">${esc(x.folio)} · 🏗 Subcontrato · <span class="bdg" style="background:${CT?'#E8F5EE;color:#1A5C38':'#EAF2F8;color:#1B4F72'}">${CT?'🤝 Ya contratado por el residente':'🔎 Compras lo consigue'}</span></div><div class="dcard-tit">${esc(x.titulo)}</div>
     <div class="dcard-sub">${esc(x.project_id||'')} · ${esc(x.project_name||'')} · <span class="mono">${esc(x.rfp_number||'')}</span> · Pidió <b>${esc(x.solicitante_nombre||'')}</b> · ${fDT(x.created_at)}</div></div>
    <div class="hd-r"><div>${mch(x.estatus)}</div><div class="abar"><button class="abtn prim" data-wmsg>💬 Escribir</button>${x.estatus==='Solicitada'?'<button class="abtn" id="s-cot">Empezar a buscar opciones</button>':''}<button class="abtn" id="s-asg">👤 ${x.asignado_a?'Reasignar':'Tomar'}</button>${x.estatus==='Contratada'?'<button class="abtn" id="s-term">Marcar terminado</button>':''}${!['Cancelada','Terminada'].includes(x.estatus)?'<button class="abtn red" id="s-can">Cancelar</button>':''}</div></div></div>
    ${con?`<div class="amounts"><div class="ait"><div class="albl">Contrato</div><div class="aval">${fMoney(x.monto_contrato)}</div></div><div class="ait"><div class="albl">Estimado</div><div class="aval">${fMoney(x.monto_estimado)}</div><div class="prog"><div style="width:${x.monto_contrato>0?Math.min(100,x.monto_estimado/x.monto_contrato*100):0}%"></div></div></div><div class="ait"><div class="albl">Pagado</div><div class="aval">${fMoney(x.monto_pagado)}</div></div><div class="ait"><div class="albl">IVA</div><div class="aval">${x.iva_pct}%</div></div>${hasOC?`<div class="ait"><div class="albl">OC del contrato</div><div class="aval mono" style="font-size:15px">${esc(x.oc_number)}</div><div class="mut" style="font-size:10px">${esc(x.oc_status||'')} · ${fMoney(x.oc_total)}</div></div>`:''}</div>`:''}
    <div class="mgrid"><div class="mit"><div class="mlbl">Especialidad</div><div class="mval">${esc(x.especialidad||'—')}</div></div><div class="mit"><div class="mlbl">Fechas</div><div class="mval">${x.fecha_inicio?fDate(x.fecha_inicio):'—'} a ${x.fecha_fin?fDate(x.fecha_fin):'—'}</div></div>
     <div class="mit"><div class="mlbl">Atiende</div><div class="mval">${esc(x.asignado_a||'—')}</div></div>${x.iva_modo?`<div class="mit"><div class="mlbl">IVA (residente)</div><div class="mval">${({mas:'Más IVA',sin:'Sin IVA',incluido:'IVA incluido'})[x.iva_modo]}</div></div>`:''}${x.forma_pago?`<div class="mit"><div class="mlbl">Forma de pago</div><div class="mval">${x.forma_pago==='Efectivo'?'💵 Efectivo':'🏦 Transferencia'}</div></div>`:''}${CT?`<div class="mit"><div class="mlbl">Subcontratista del residente</div><div class="mval"><b>${esc(x.contratista_nombre||'—')}</b>${x.contratista_tel?' · '+esc(x.contratista_tel):''}${x.contratista_rfc?'<br>RFC '+esc(x.contratista_rfc):''}${x.contratista_clabe?'<br>CLABE <span class="mono">'+esc(x.contratista_clabe)+'</span>':''}</div></div>`:`<div class="mit"><div class="mlbl">Sugerido por el residente</div><div class="mval">${esc(x.proveedor_sugerido||'—')}</div></div>`}
     <div class="mit full"><div class="mlbl">Alcance</div><div class="mval" style="white-space:pre-wrap">${esc(x.alcance||'—')}</div></div>${x.notas?`<div class="mit full"><div class="mlbl">Notas</div><div class="mval">${esc(x.notas)}</div></div>`:''}
     ${A.some(z=>!z.est_uuid)?`<div class="mit full"><div class="mlbl">Archivos</div>${thumbsC(A.filter(z=>!z.est_uuid))}</div>`:''}</div></div>
   ${!CT&&!con&&x.estatus!=='Cancelada'?`<div class="dcard"><div class="cardt"><h3>Opciones para el residente (${OPS.length})</h3><button class="abtn prim" id="o-add">＋ Agregar opción</button></div>
    <div style="padding:6px 18px 12px">${OPS.map(o=>`<div class="est-c" data-o="${o.opcion_uuid}" style="${x.opcion_elegida===o.opcion_uuid?'border:1.5px solid var(--grn,#1A5C38)':''}"><div style="display:flex;justify-content:space-between;gap:8px;align-items:center"><div><b>${o.recomendada?'⭐ ':''}${esc(o.proveedor_nombre)}</b> ${o.supplier_id?'':'<span class="bdg st-Pendiente">sin alta de proveedor</span>'} ${x.opcion_elegida===o.opcion_uuid?'<span class="bdg st-100-con-OC">✓ Elegida</span>':''}<div class="mut" style="font-size:11px">${o.plazo_dias?o.plazo_dias+' días · ':''}IVA ${+o.iva_pct||0}% · ${esc(o.creado_por||'')}</div></div><b class="mono">${o.monto!=null?fMoney(o.monto):'—'}</b></div>
      ${o.notas?`<div style="font-size:12px;margin-top:4px;white-space:pre-wrap">${esc(o.notas)}</div>`:''}<div class="abar" style="margin-top:6px">${o.archivo_url?`<a class="abtn" href="${esc(o.archivo_url)}" target="_blank">📄 ${esc(o.archivo_nombre||'Cotización')}</a>`:''}<button class="abtn" data-oa="rec">${o.recomendada?'Quitar ⭐':'⭐ Recomendar'}</button><button class="abtn grn" data-oa="pick">✓ Elegir esta</button><button class="abtn red" data-oa="del">✕</button></div></div>`).join('')||'<div class="lempty" style="padding:10px">Agrega las opciones que encuentres; el residente las ve en su app. Luego elige una y genera la OC.</div>'}</div></div>`:''}
   <div class="dcard"><div class="cardt"><h3>${con?'Contrato':CT?'Revisar precios y contratar':'Contratar'}</h3>${con?`<span class="mut" style="font-size:11px">🏗 ${esc(x.proveedor_nombre||'')}${x.contratado_por?' · contrató '+esc(x.contratado_por):''}</span>`:''}</div>
    <div style="padding:10px 18px">
     ${!con&&x.estatus!=='Cancelada'?`<div class="frow c3" style="align-items:end"><div class="fg" style="position:relative"><label>Subcontratista (proveedor)</label><input id="s-prov" value="${esc(x.proveedor_nombre||'')}" placeholder="Buscar en proveedores…" data-sid="${x.supplier_id||''}" autocomplete="off"><div id="s-pl" class="pl-list"></div></div>
       <div class="fg"><label>IVA</label><select id="s-iva">${[16,8,0].map(v=>`<option value="${v}" ${+x.iva_pct===v?'selected':''}>${v?v+'%':'Sin IVA'}</option>`).join('')}</select></div><div class="fg"><label>&nbsp;</label><button class="abtn" id="s-newprov" type="button">＋ Dar de alta proveedor</button></div></div>`:''}
     ${CT&&!con?'<div class="mut" style="font-size:11px;margin:4px 0 8px">El residente propuso estos precios. Puedes ajustarlos; lo que dejes aquí es lo que va en la OC.</div>':''}<table class="items-table"><thead><tr><th>#</th><th>Concepto</th><th class="r">Cantidad</th><th>Unidad</th>${CT?'<th class="r">Propuesto</th>':''}<th class="r">P.U.${CT?' final':''}</th><th class="r">Importe</th>${con?'<th class="r">Estimado</th>':''}${editPU?'<th></th>':''}</tr></thead><tbody>
     ${C.map(k=>`<tr data-c="${k.concepto_uuid}"><td class="mono">${k.orden}</td><td>${editPU?`<input data-k="descripcion" value="${esc(k.descripcion)}" style="width:100%">`:esc(k.descripcion)}</td>
       <td class="r">${editPU?`<input data-k="cantidad" value="${k.cantidad}" style="width:80px;text-align:right">`:fNum(k.cantidad)}</td><td>${editPU?`<input data-k="unidad" value="${esc(k.unidad||'')}" style="width:60px">`:esc(k.unidad||'')}</td>${CT?`<td class="r mono mut">${k.precio_residente!=null?fMoney(k.precio_residente):'—'}</td>`:''}
       <td class="r">${editPU?`<input data-k="precio_unitario" value="${k.precio_unitario??''}" style="width:90px;text-align:right" placeholder="$">`:fMoney(k.precio_unitario)}</td><td class="r mono" data-imp>${fMoney(Number(k.cantidad)*Number(k.precio_unitario||0))}</td>
       ${con?`<td class="r mono">${fNum(k.estimado)} (${k.cantidad>0?Math.round(k.estimado/k.cantidad*100):0}%)</td>`:''}${editPU?`<td><button class="abtn red" data-cdel title="Quitar">✕</button></td>`:''}</tr>`).join('')}
     </tbody></table>
     <div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px">${editPU?'<button class="abtn" id="s-addc">＋ Concepto</button>':'<span></span>'}<b class="mono" id="s-tot">Total ${fMoney(totC())} + IVA</b></div>${CT&&+x.monto_propuesto?`<div class="mut" style="text-align:right;font-size:11px">Propuesto por el residente: ${fMoney(x.monto_propuesto)} · diferencia <b>${fMoney(totC()-x.monto_propuesto)}</b></div>`:''}
     ${!con&&x.estatus!=='Cancelada'?`<button class="bsub" id="s-contr" style="margin-top:10px;width:100%">${CT?'✓ Aprobar, contratar y generar OC':'Contratar y generar OC'}</button>`:''}
     ${con&&!hasOC&&x.estatus==='Contratada'?'<button class="bsub" id="s-ocC" style="margin-top:10px;width:100%">🧾 Generar OC del contrato</button>':''}
     ${hasOC?`<div class="mut" style="font-size:11px;margin-top:8px">🔒 El contrato ya tiene su OC <b class="mono">${esc(x.oc_number)}</b>; las estimaciones se pagan contra esa OC.</div>`:''}</div></div>
   ${con||E.length?`<div class="dcard"><div class="cardt"><h3>Estimaciones (${E.length})</h3></div>${E.map(z=>{const LL=Object.fromEntries((z.lineas||[]).map(l=>[l.concepto_uuid,l.cantidad]));return`<div class="est-c" data-e="${z.est_uuid}">
     <div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><div><b class="mono">${esc(z.codigo)}</b> ${mch(z.estatus)} <span class="mut" style="font-size:11px">${z.periodo_ini?fDate(z.periodo_ini)+' – '+fDate(z.periodo_fin):''} · ${esc(z.creado_por||'')}${z.enviada_at?' · enviada '+fDT(z.enviada_at):''}</span></div><b class="mono">${fMoney(z.subtotal)} <span class="mut" style="font-size:10px">+IVA ${fMoney(z.subtotal*x.iva_pct/100)}</span></b></div>
     <table class="items-table" style="margin-top:6px"><tbody>${C.filter(k=>+LL[k.concepto_uuid]>0).map(k=>`<tr><td>${esc(k.descripcion)}</td><td class="r mono">${fNum(LL[k.concepto_uuid])} ${esc(k.unidad||'')}</td><td class="r mono">${fMoney(k.precio_unitario)}</td><td class="r mono">${fMoney(LL[k.concepto_uuid]*Number(k.precio_unitario||0))}</td></tr>`).join('')}</tbody></table>
     ${thumbsC(A.filter(a=>a.est_uuid===z.est_uuid))}${z.revision_nota?`<div class="mut" style="font-size:11px">Nota: ${esc(z.revision_nota)}</div>`:''}
     <div class="abar" style="margin-top:6px">${z.estatus==='Enviada'?`<button class="abtn grn" data-ea="ok">✓ Aprobar</button><button class="abtn red" data-ea="back">↩ Regresar</button>`:''}${z.estatus==='Aprobada'&&!z.oc_uuid&&!hasOC?`<button class="abtn prim" data-ea="oc">🧾 Generar OC</button>`:''}${z.estatus==='Aprobada'&&!z.oc_uuid?`<button class="abtn" data-ea="unok">Quitar aprobación</button>`:''}${z.estatus==='Aprobada'&&hasOC?`<span class="mut" style="font-size:11px">Autorizada para pago contra ${esc(x.oc_number)}</span>`:''}${z.oc?`<span class="bdg st-100-con-OC mono">🧾 ${esc(z.oc.oc_number)} · ${esc(z.oc.status)}</span>`:''}</div></div>`}).join('')||'<div class="lempty">El residente aún no envía estimaciones.</div>'}</div>`:''}
   ${await modMsgCard('sub',id,x.solicitante_nombre)}
   <div class="dcard"><div class="cardt"><h3>Historial</h3></div><div class="tl">${(ev.data||[]).map(z=>`<div class="e">${esc(z.detalle)} <span class="mut" style="font-size:10px">· ${esc(z.usuario||'')} · ${fDT(z.created_at)}</span></div>`).join('')}</div></div></div>`;
  $('#R').scrollTop=sc;{const t=document.getElementById('mm-txt');if(t&&_keep){t.value=_keep;if(_kf)t.focus()}}bindModMsgC('sub',id,()=>openSub(id,true));
  const log=d=>sb.from('sub_evento').insert({sub_uuid:id,usuario:myName(),detalle:d});
  const upd=async(row,msg)=>{const {error}=await sb.from('sub_solicitud').update(row).eq('sub_uuid',id);if(error)return toast(error.message,'err');if(msg){await log(msg);toast(msg,'ok')}loadMods();openSub(id,true)};
  const b=sel=>$('#R').querySelector(sel);
  if(b('#s-cot'))b('#s-cot').onclick=()=>upd({estatus:'En cotización',asignado_a:x.asignado_a||myName()},'En cotización');
  b('#s-asg').onclick=()=>upd({asignado_a:myName()},'Lo atiende '+myName());
  if(b('#s-term'))b('#s-term').onclick=async()=>{if(await ask({title:'¿Marcar terminado?',sub:'Ya no se podrán crear estimaciones nuevas.',ok:'Terminar'}))upd({estatus:'Terminada'},'Subcontrato terminado')};
  if(b('#s-can'))b('#s-can').onclick=async()=>{const m=await promptModal('Cancelar subcontrato','El residente verá el motivo.','Motivo','Cancelar subcontrato',true);if(m)upd({estatus:'Cancelada',cancel_motivo:m},'Cancelado: '+m)};
  // conceptos
  $('#R').querySelectorAll('tr[data-c] [data-k]').forEach(i=>i.addEventListener('change',async()=>{const tr=i.closest('tr');const k=C.find(z=>z.concepto_uuid===tr.dataset.c);const key=i.dataset.k;let v=i.value.trim();
    if(key==='cantidad'||key==='precio_unitario')v=v===''?(key==='cantidad'?0:null):Number(v.replace(/[$,\s]/g,''));
    const old=k[key];const {error}=await sb.from('sub_concepto').update({[key]:v}).eq('concepto_uuid',k.concepto_uuid);if(error)return toast(error.message,'err');k[key]=v;
    tr.querySelector('[data-imp]').textContent=fMoney(Number(k.cantidad)*Number(k.precio_unitario||0));b('#s-tot').textContent='Total '+fMoney(totC())+' + IVA';
    if(con&&(key==='precio_unitario'||key==='cantidad'))log(`Ajuste de contrato: ${k.descripcion} ${key==='cantidad'?'cantidad':'P.U.'} ${old??'—'} → ${v}`)}));
  $('#R').querySelectorAll('[data-cdel]').forEach(btn=>btn.onclick=async()=>{const tr=btn.closest('tr');const k=C.find(z=>z.concepto_uuid===tr.dataset.c);if(con&&+k.estimado>0)return toast('Ese concepto ya tiene avance estimado','err');
    if(!await ask({title:'¿Quitar el concepto?',sub:k.descripcion,ok:'Quitar',danger:true}))return;await sb.from('sub_concepto').delete().eq('concepto_uuid',k.concepto_uuid);if(con)log('Concepto quitado: '+k.descripcion);openSub(id,true)});
  if(b('#s-addc'))b('#s-addc').onclick=async()=>{await sb.from('sub_concepto').insert({sub_uuid:id,orden:(C[C.length-1]?.orden||0)+1,descripcion:'Concepto nuevo',unidad:'Lote',cantidad:1});if(con)log('Concepto agregado al contrato');openSub(id,true)};
  // proveedor
  const pi=b('#s-prov');if(pi){const pl=b('#s-pl');pi.oninput=debounce(async()=>{const q=pi.value.trim();pi.dataset.sid='';if(q.length<2){pl.innerHTML='';return}
      const {data}=await sb.from('proveedor').select('supplier_id,nombre_corto,razon_social,rfc').or(`nombre_corto.ilike.%${q.replace(/[%,()]/g,' ')}%,razon_social.ilike.%${q.replace(/[%,()]/g,' ')}%`).limit(12);
      pl.innerHTML=(data||[]).map(p=>`<div data-sid="${p.supplier_id}" data-n="${esc(p.nombre_corto)}"><b>${esc(p.nombre_corto)}</b> <span class="mut">${esc(p.razon_social||'')} · ${esc(p.rfc||'')}</span></div>`).join('')||'<div class="mut">Sin resultados</div>';
      pl.querySelectorAll('[data-sid]').forEach(d=>d.onmousedown=()=>{pi.value=d.dataset.n;pi.dataset.sid=d.dataset.sid;pl.innerHTML=''})},250);pi.onblur=()=>setTimeout(()=>pl.innerHTML='',200)}
  const contratar=async(sid,nombre,iva)=>{
    if(C.some(k=>k.precio_unitario==null||k.precio_unitario===''||!(+k.cantidad>0)))return toast('Pon cantidad y precio unitario en todos los conceptos','err');
    const tot=totC(),tc=tot*(1+iva/100);
    const tp=await tipoPagoModal('Contratar a '+nombre,`Se genera <b>una OC por todo el contrato</b>: ${fMoney(tot)} + IVA ${iva}% = <b>${fMoney(tc)}</b>. El residente reporta avance con estimaciones y se paga contra esta OC.`,'Contratar y generar OC',{prov:sid,tp:x.forma_pago});if(!tp)return;
    const {error:e1}=await sb.from('sub_solicitud').update({supplier_id:sid,proveedor_nombre:nombre,iva_pct:iva,asignado_a:x.asignado_a||myName()}).eq('sub_uuid',id);if(e1)return toast(e1.message,'err');
    const {data,error}=await sb.rpc('sub_contratar',{p_sub:id,p_usuario:myName(),p_tipo_pago:tp.tp});if(error)return toast(error.message,'err');await ocAplicarPago([data?.oc_number],tp);
    toast('Contratado · OC '+data.oc_number+' por '+fMoney(data.total),'ok');loadMods();openSub(id,true)};
  if(b('#s-contr'))b('#s-contr').onclick=()=>{const sid=pi.dataset.sid;if(!sid)return toast('Elige al subcontratista de la lista de proveedores (o dalo de alta)','err');contratar(sid,pi.value,Number(b('#s-iva').value))};
  if(b('#s-ocC'))b('#s-ocC').onclick=()=>{if(!x.supplier_id)return toast('El subcontrato no tiene proveedor','err');contratar(x.supplier_id,x.proveedor_nombre,Number(x.iva_pct||16))};
  if(b('#s-newprov'))b('#s-newprov').onclick=()=>altaProv({nombre:CT?x.contratista_nombre:(pi.value||''),rfc:CT?x.contratista_rfc:'',tel:CT?x.contratista_tel:'',clabe:CT?x.contratista_clabe:''},p=>{pi.value=p.nombre_corto;pi.dataset.sid=p.supplier_id;toast('Proveedor '+p.nombre_corto+' dado de alta','ok')});
  if(CT&&pi&&!pi.dataset.sid&&!pi.value&&x.contratista_nombre){pi.value=x.contratista_nombre;pi.dispatchEvent(new Event('input'))}
  // opciones
  if(b('#o-add'))b('#o-add').onclick=()=>opcionModal(id,()=>openSub(id,true));
  $('#R').querySelectorAll('[data-o]').forEach(el=>{const o=OPS.find(q=>q.opcion_uuid===el.dataset.o);el.querySelectorAll('[data-oa]').forEach(btn=>btn.onclick=async()=>{const a=btn.dataset.oa;
    if(a==='rec'){await sb.from('sub_opcion').update({recomendada:!o.recomendada}).eq('opcion_uuid',o.opcion_uuid);openSub(id,true)}
    if(a==='del'){if(!await ask({title:'¿Quitar esta opción?',sub:o.proveedor_nombre,ok:'Quitar',danger:true}))return;await sb.from('sub_opcion').delete().eq('opcion_uuid',o.opcion_uuid);log('Opción quitada: '+o.proveedor_nombre);openSub(id,true)}
    if(a==='pick'){let sid=o.supplier_id;
      if(!sid){const p=await new Promise(res=>altaProv({nombre:o.proveedor_nombre},res,()=>res(null)));if(!p)return;sid=p.supplier_id;await sb.from('sub_opcion').update({supplier_id:sid}).eq('opcion_uuid',o.opcion_uuid)}
      await sb.from('sub_solicitud').update({supplier_id:sid,proveedor_nombre:o.proveedor_nombre,iva_pct:+o.iva_pct||16,opcion_elegida:o.opcion_uuid,asignado_a:x.asignado_a||myName()}).eq('sub_uuid',id);
      await log('Compras eligió a '+o.proveedor_nombre+(o.monto!=null?' ('+fMoney(o.monto)+' + IVA)':''));toast('Elegida: '+o.proveedor_nombre+'. Pon los precios por concepto y genera la OC.','ok');openSub(id,true)}
  })});
  if(x.opcion_elegida&&pi&&!pi.value&&x.proveedor_nombre){pi.value=x.proveedor_nombre;pi.dataset.sid=x.supplier_id||''}
  // estimaciones
  $('#R').querySelectorAll('.est-c').forEach(el=>{const z=E.find(q=>q.est_uuid===el.dataset.e);el.querySelectorAll('[data-ea]').forEach(btn=>btn.onclick=async()=>{const a=btn.dataset.ea;
    const ue=async(row,msg)=>{const {error}=await sb.from('sub_estimacion').update(row).eq('est_uuid',z.est_uuid);if(error)return toast(error.message,'err');await log(msg);toast(msg,'ok');loadMods();openSub(id,true)};
    if(a==='ok')ue({estatus:'Aprobada',aprobada_por:myName(),aprobada_at:new Date().toISOString()},'Estimación '+z.codigo+' aprobada');
    if(a==='unok')ue({estatus:'Enviada',aprobada_por:null,aprobada_at:null},'Se quitó la aprobación de '+z.codigo);
    if(a==='back'){const m=await promptModal('Regresar estimación '+z.codigo,'El residente verá la nota y podrá corregir.','¿Qué debe corregir?','Regresar');if(m)ue({estatus:'Regresada',revision_nota:m},'Estimación '+z.codigo+' regresada: '+m)}
    if(a==='oc'){const tp=await tipoPagoModal('Generar OC de '+z.codigo,`${esc(x.proveedor_nombre||'')} · ${fMoney(z.subtotal)} + IVA ${x.iva_pct}% = <b>${fMoney(z.subtotal*(1+x.iva_pct/100))}</b>`,'Generar OC',{prov:x.supplier_id,tp:x.forma_pago});if(!tp)return;
      const {data,error}=await sb.rpc('sub_generar_oc',{p_est:z.est_uuid,p_usuario:myName(),p_tipo_pago:tp.tp});if(error)return toast(error.message,'err');await ocAplicarPago([data?.oc_number],tp);toast('OC '+data.oc_number+' generada','ok');loadMods();openSub(id,true)}
  })});
  if(S.chDet){sb.removeChannel(S.chDet);S.chDet=null}
  const rl=debounce(()=>{if(MS.sel===id&&!$('.modal-ov')&&!document.activeElement?.closest('#R input'))openSub(id,true)},600);
  S.chDet=sb.channel('sdet-'+id).on('postgres_changes',{event:'*',schema:'ops',table:'sub_estimacion',filter:`sub_uuid=eq.${id}`},rl).on('postgres_changes',{event:'INSERT',schema:'ops',table:'mod_mensaje',filter:`ref_uuid=eq.${id}`},rl).subscribe();
}

const closeModal=()=>{const m=[...document.querySelectorAll('.modal-ov')].pop();if(m)m.remove()};
function altaProv(pre,done,cancel){
  modal(`<div class="modal-title">Dar de alta proveedor</div><div class="modal-sub">Se agrega al catálogo de proveedores para poder hacerle OC.</div>
   <div class="frow c2"><div class="fg"><label>Nombre corto *</label><input id="ap-n" value="${esc(pre.nombre||'')}"></div><div class="fg"><label>Razón social *</label><input id="ap-r" value="${esc(pre.nombre||'')}"></div></div>
   <div class="frow c2"><div class="fg"><label>RFC *</label><input id="ap-rfc" value="${esc(pre.rfc||'')}" maxlength="13" style="text-transform:uppercase"></div><div class="fg"><label>Teléfono</label><input id="ap-t" value="${esc(pre.tel||'')}"></div></div>
   <div class="frow c2"><div class="fg"><label>CLABE</label><input id="ap-c" value="${esc(pre.clabe||'')}" maxlength="18" inputmode="numeric"></div><div class="fg"><label>Correo</label><input id="ap-m"></div></div>
   <div class="modal-footer"><button class="bcancel" id="ap-x">Cancelar</button><button class="bsub" id="ap-ok">Dar de alta</button></div>`,m=>{
    m.querySelector('#ap-x').onclick=()=>{closeModal();cancel&&cancel()};
    m.querySelector('#ap-ok').onclick=async()=>{const n=m.querySelector('#ap-n').value.trim(),r=m.querySelector('#ap-r').value.trim(),rfc=m.querySelector('#ap-rfc').value.trim().toUpperCase(),c=m.querySelector('#ap-c').value.replace(/\D/g,'');
      if(!n||!r)return toast('Escribe nombre y razón social','err');if(!/^[A-ZÑ&]{3,4}\d{6}[A-Z0-9]{3}$/.test(rfc))return toast('RFC no válido (12 o 13 caracteres)','err');if(c&&c.length!==18)return toast('La CLABE debe tener 18 dígitos','err');
      const {data:ex}=await sb.from('proveedor').select('supplier_id,nombre_corto').eq('rfc',rfc).maybeSingle();if(ex){closeModal();toast('Ya existía con ese RFC: '+ex.nombre_corto,'ok');return done(ex)}
      const {data,error}=await sb.from('proveedor').insert({nombre_corto:n,razon_social:r,rfc,telefono:m.querySelector('#ap-t').value.trim()||null,cuenta_clabe:c||null,correo:m.querySelector('#ap-m').value.trim()||null}).select('supplier_id,nombre_corto').single();
      if(error)return toast(error.message,'err');closeModal();done(data)}})}
function opcionModal(id,done){let file=null,sid='';
  modal(`<div class="modal-title">Agregar opción</div><div class="modal-sub">El residente la verá en su app. Compras elige al final.</div>
   <div class="fg" style="position:relative"><label>Subcontratista *</label><input id="op-p" placeholder="Busca en proveedores o escribe el nombre" autocomplete="off"><div id="op-pl" class="pl-list"></div></div>
   <div class="frow c3"><div class="fg"><label>Monto sin IVA</label><input id="op-m" inputmode="decimal"></div><div class="fg"><label>IVA</label><select id="op-i"><option value="16">16%</option><option value="8">8%</option><option value="0">Sin IVA</option></select></div><div class="fg"><label>Plazo (días)</label><input id="op-d" inputmode="numeric"></div></div>
   <div class="fg"><label>Notas (qué incluye, garantía, condiciones)</label><textarea id="op-n" rows="3"></textarea></div>
   <div class="fg"><label>Cotización (PDF o foto)</label><input type="file" id="op-f"></div>
   <label style="display:flex;gap:6px;align-items:center;font-size:12px"><input type="checkbox" id="op-r"> ⭐ La recomiendo</label>
   <div class="modal-footer"><button class="bcancel" id="op-x">Cancelar</button><button class="bsub" id="op-ok">Agregar opción</button></div>`,m=>{
    const pi=m.querySelector('#op-p'),pl=m.querySelector('#op-pl');
    pi.oninput=debounce(async()=>{sid='';const q=pi.value.trim();if(q.length<2){pl.innerHTML='';return}const qq=q.replace(/[%,()]/g,' ');
      const {data}=await sb.from('proveedor').select('supplier_id,nombre_corto,razon_social,rfc').or(`nombre_corto.ilike.%${qq}%,razon_social.ilike.%${qq}%`).limit(10);
      pl.innerHTML=(data||[]).map(p=>`<div data-sid="${p.supplier_id}" data-n="${esc(p.nombre_corto)}"><b>${esc(p.nombre_corto)}</b> <span class="mut">${esc(p.rfc||'')}</span></div>`).join('');
      pl.querySelectorAll('[data-sid]').forEach(d=>d.onmousedown=()=>{pi.value=d.dataset.n;sid=d.dataset.sid;pl.innerHTML=''})},250);pi.onblur=()=>setTimeout(()=>pl.innerHTML='',200);
    m.querySelector('#op-f').onchange=e=>file=e.target.files[0];
    m.querySelector('#op-x').onclick=closeModal;
    m.querySelector('#op-ok').onclick=async()=>{const n=pi.value.trim();if(!n)return toast('Escribe el subcontratista','err');const btn=m.querySelector('#op-ok');btn.disabled=true;
      let url=null,an=null;if(file){try{const path=`sub/${id}/op-${Date.now()}-${file.name.replace(/[^\w.\-]+/g,'_')}`;const up=await sb.storage.from(BUCKET).upload(path,file,{contentType:file.type||'application/octet-stream'});if(up.error)throw up.error;url=sb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;an=file.name}catch(e){btn.disabled=false;return toast(e.message,'err')}}
      const mo=m.querySelector('#op-m').value.replace(/[$,\s]/g,'');
      const {error}=await sb.from('sub_opcion').insert({sub_uuid:id,supplier_id:sid||null,proveedor_nombre:n,monto:mo===''?null:Number(mo),iva_pct:Number(m.querySelector('#op-i').value),plazo_dias:parseInt(m.querySelector('#op-d').value)||null,notas:m.querySelector('#op-n').value.trim()||null,archivo_url:url,archivo_nombre:an,recomendada:m.querySelector('#op-r').checked,creado_por:myName()});
      if(error){btn.disabled=false;return toast(error.message,'err')}
      await sb.from('sub_solicitud').update({estatus:'En cotización',asignado_a:myName()}).eq('sub_uuid',id).eq('estatus','Solicitada');
      await sb.from('sub_evento').insert({sub_uuid:id,usuario:myName(),detalle:'Opción agregada: '+n+(mo?' ('+fMoney(Number(mo))+' + IVA)':'')});
      closeModal();toast('Opción agregada; el residente ya la ve','ok');loadMods();done()}})}

/* ---------- DESTAJO ---------- */
async function openDes(id,silent){
  MS.sel=id;document.querySelectorAll('#rlist .ritem').forEach(el=>el.classList.toggle('sel',el.dataset.id===id));
  if(!silent)$('#R').innerHTML='<div class="lempty" style="padding-top:80px"><span class="spin"></span>Cargando…</div>';
  const [s,g,a,ev]=await Promise.all([sb.from('v_des').select('*').eq('sol_uuid',id).maybeSingle(),sb.from('des_grupo').select('*,d:des_uuid(*),oc:oc_uuid(oc_number,status),lineas:des_linea(*)').eq('sol_uuid',id).order('orden'),
    sb.from('des_adjunto').select('*').eq('sol_uuid',id).order('created_at'),sb.from('des_evento').select('*').eq('sol_uuid',id).order('created_at',{ascending:false}).limit(100)]);
  if(MS.sel!==id)return;const x=s.data;if(!x)return;const G=g.data||[];G.forEach(z=>z.lineas.sort((p,q)=>p.orden-q.orden));
  const ed=x.estatus==='Enviada';const sc=$('#R').scrollTop;const _kt=document.getElementById('mm-txt'),_keep=_kt?_kt.value:'',_kf=_kt&&document.activeElement===_kt;
  $('#R').innerHTML=`<div class="detail">
   <div class="dcard"><div class="dcard-hd"><div style="min-width:0"><div class="dcard-num">${esc(x.folio)} · 🔨 Destajo</div><div class="dcard-tit">${esc(x.project_id||'')} · ${esc(x.project_name||'')}</div>
     <div class="dcard-sub"><span class="mono">${esc(x.rfp_number||'')}</span> · Pidió <b>${esc(x.residente_nombre||'')}</b>${x.periodo_ini?' · periodo '+fDate(x.periodo_ini)+' – '+fDate(x.periodo_fin):''}${x.enviada_at?' · enviada '+fDT(x.enviada_at):''}</div></div>
    <div class="hd-r"><div>${mch(x.estatus)}</div><div class="abar"><button class="abtn prim" data-wmsg>💬 Escribir</button>${ed?'<button class="abtn grn" id="d-ok">✓ Aprobar todo</button><button class="abtn red" id="d-back">↩ Regresar</button>':''}${x.estatus==='Aprobada'?'<button class="abtn prim" id="d-oc">🧾 Generar OCs (una por destajista)</button><button class="abtn" id="d-unok">Quitar aprobación</button>':''}${['Con OC','Pagada','Aprobada'].includes(x.estatus)?'<button class="abtn" id="d-print">🖨 Orden de pago</button>':''}</div></div></div>
    <div class="amounts"><div class="ait"><div class="albl">Total a pagar</div><div class="aval">${fMoney(x.total)}</div></div><div class="ait"><div class="albl">Destajistas</div><div class="aval">${G.length}</div></div><div class="ait"><div class="albl">OCs</div><div class="aval">${G.filter(z=>z.oc_uuid).length}/${G.length}</div></div><div class="ait"><div class="albl">Pagadas</div><div class="aval">${G.filter(z=>z.estatus==='Pagado').length}/${G.length}</div></div></div>
    ${x.revision_nota?`<div class="mut" style="padding:6px 18px;font-size:11px">Última nota: ${esc(x.revision_nota)}</div>`:''}</div>
   ${G.map(z=>{const tot=z.lineas.reduce((t,l)=>t+Number(l.importe||0),0);return`<div class="dcard" data-g="${z.grupo_uuid}"><div class="cardt"><h3>🔨 ${esc(z.d.nombre)}</h3><span style="display:flex;gap:6px;align-items:center">${z.oc?`<span class="bdg st-100-con-OC mono">🧾 ${esc(z.oc.oc_number)} · ${esc(z.oc.status)}</span>`:''}${mch(z.estatus)}<b class="mono">${fMoney(tot)}</b></span></div>
     <div class="mut" style="padding:0 18px 6px;font-size:11px">${esc(z.d.especialidad||'')}${z.d.telefono?' · 📞 '+esc(z.d.telefono):''} · ${z.d.banco?esc(z.d.banco)+' · ':''}${z.d.clabe?'CLABE <span class="mono">'+esc(z.d.clabe)+'</span>':'<b style="color:var(--red)">sin CLABE</b>'}${z.d.rfc?' · RFC '+esc(z.d.rfc):''} <a href="#" data-dedit="${z.des_uuid}">✎ datos</a></div>
     <table class="items-table"><thead><tr><th>Concepto</th><th class="r">Cantidad</th><th>Unidad</th><th class="r">P.U.</th><th class="r">Importe</th></tr></thead><tbody>
     ${z.lineas.map(l=>`<tr data-l="${l.linea_uuid}"><td>${esc(l.concepto)}</td><td class="r">${ed?`<input data-k="cantidad" value="${l.cantidad}" style="width:80px;text-align:right">`:fNum(l.cantidad)}</td><td>${esc(l.unidad||'')}</td><td class="r">${ed?`<input data-k="precio_unitario" value="${l.precio_unitario}" style="width:90px;text-align:right">`:fMoney(l.precio_unitario)}</td><td class="r mono">${fMoney(l.importe)}</td></tr>`).join('')}</tbody></table></div>`}).join('')}
   ${a.data?.length?`<div class="dcard"><div class="cardt"><h3>Evidencia</h3></div><div style="padding:8px 18px">${thumbsC(a.data)}</div></div>`:''}
   ${await modMsgCard('des',id,x.residente_nombre)}
   <div class="dcard"><div class="cardt"><h3>Historial</h3></div><div class="tl">${(ev.data||[]).map(z=>`<div class="e">${esc(z.detalle)} <span class="mut" style="font-size:10px">· ${esc(z.usuario||'')} · ${fDT(z.created_at)}</span></div>`).join('')}</div></div></div>`;
  $('#R').scrollTop=sc;{const t=document.getElementById('mm-txt');if(t&&_keep){t.value=_keep;if(_kf)t.focus()}}bindModMsgC('des',id,()=>openDes(id,true));
  if(S.chDet){sb.removeChannel(S.chDet);S.chDet=null}
  S.chDet=sb.channel('ddet-'+id).on('postgres_changes',{event:'INSERT',schema:'ops',table:'mod_mensaje',filter:`ref_uuid=eq.${id}`},debounce(()=>{if(MS.sel===id&&!$('.modal-ov')&&!document.activeElement?.closest('#R input'))openDes(id,true)},500)).subscribe();
  const log=d=>sb.from('des_evento').insert({sol_uuid:id,usuario:myName(),detalle:d});
  const upd=async(row,msg)=>{const {error}=await sb.from('des_solicitud').update(row).eq('sol_uuid',id);if(error)return toast(error.message,'err');await log(msg);toast(msg,'ok');loadMods();openDes(id,true)};
  const b=q=>$('#R').querySelector(q);
  if(b('#d-ok'))b('#d-ok').onclick=async()=>{if(G.some(z=>!z.d.clabe)&&!await ask({title:'Hay destajistas sin CLABE',sub:'Puedes aprobar, pero Compras tendrá que conseguir la cuenta antes de pagar. ¿Continuar?',ok:'Aprobar'}))return;upd({estatus:'Aprobada',aprobada_por:myName(),aprobada_at:new Date().toISOString()},'Aprobada por '+fMoney(x.total))};
  if(b('#d-back'))b('#d-back').onclick=async()=>{const m=await promptModal('Regresar al residente','Verá la nota y podrá corregir.','¿Qué debe corregir?','Regresar');if(m)upd({estatus:'Regresada',revision_nota:m},'Regresada: '+m)};
  if(b('#d-unok'))b('#d-unok').onclick=()=>upd({estatus:'Enviada',aprobada_por:null,aprobada_at:null},'Se quitó la aprobación');
  if(b('#d-oc'))b('#d-oc').onclick=async()=>{const tp=await tipoPagoModal('Generar '+G.filter(z=>!z.oc_uuid).length+' OC(s)',`Una orden de compra por destajista · total <b>${fMoney(x.total)}</b>`,'Generar OCs',{nota:'La CLABE de cada destajista se toma de su registro.',check:r=>/transfer|cheque/i.test(r.tp)&&G.some(z=>!z.oc_uuid&&!z.d?.clabe)?'Hay destajistas sin CLABE: captúrala antes de generar las OCs por transferencia':null});if(!tp)return;
    const {data,error}=await sb.rpc('des_generar_ocs',{p_sol:id,p_usuario:myName(),p_tipo_pago:tp.tp});if(error)return toast(error.message,'err');await ocAplicarPago((data||[]).map(o=>o.oc_number),tp);toast((data||[]).length+' OC(s) generadas: '+(data||[]).map(o=>o.oc_number).join(', '),'ok');loadMods();openDes(id,true)};
  if(b('#d-print'))b('#d-print').onclick=()=>printOrdenPago(x,G);
  $('#R').querySelectorAll('tr[data-l] [data-k]').forEach(i=>i.addEventListener('change',async()=>{const tr=i.closest('tr');const gid=tr.closest('[data-g]').dataset.g;const z=G.find(q=>q.grupo_uuid===gid);const l=z.lineas.find(q=>q.linea_uuid===tr.dataset.l);
    const v=Number(i.value.replace(/[$,\s]/g,''))||0;const old=l[i.dataset.k];const {error}=await sb.from('des_linea').update({[i.dataset.k]:v}).eq('linea_uuid',l.linea_uuid);if(error)return toast(error.message,'err');
    await log(`Compras ajustó ${z.d.nombre} · ${l.concepto}: ${i.dataset.k==='cantidad'?'cantidad':'P.U.'} ${old} → ${v}`);loadMods();openDes(id,true)}));
  $('#R').querySelectorAll('[data-dedit]').forEach(aa=>aa.onclick=e=>{e.preventDefault();editDestajista(G.find(z=>z.des_uuid===aa.dataset.dedit).d,()=>openDes(id,true))});
}
function printOrdenPago(x,G){
  const w=window.open('','_blank');if(!w)return toast('Permite ventanas emergentes para imprimir','err');
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Orden de pago ${esc(x.folio)}</title><style>body{font-family:Arial,sans-serif;font-size:12px;margin:24px;color:#111}h1{font-size:18px;margin:0}table{width:100%;border-collapse:collapse;margin-top:14px}th,td{border:1px solid #bbb;padding:6px 8px;text-align:left}th{background:#eee;font-size:10px;text-transform:uppercase}.r{text-align:right}.mono{font-family:monospace}.tot td{font-weight:bold;background:#f6f6f6}.f{margin-top:40px;display:flex;gap:40px}.f div{flex:1;border-top:1px solid #333;padding-top:4px;text-align:center}</style></head><body>
   <h1>Orden de pago de destajos · ${esc(x.folio)}</h1><div>${esc(x.project_id||'')} · ${esc(x.project_name||'')} · RFP ${esc(x.rfp_number||'')}</div><div>Residente: ${esc(x.residente_nombre||'')}${x.periodo_ini?' · Periodo '+fDate(x.periodo_ini)+' – '+fDate(x.periodo_fin):''} · Aprobó: ${esc(x.aprobada_por||'')}</div>
   <table><thead><tr><th>#</th><th>Destajista</th><th>Banco</th><th>CLABE</th><th>OC</th><th>Conceptos</th><th class="r">Importe</th></tr></thead><tbody>
   ${G.map((z,k)=>`<tr><td>${k+1}</td><td><b>${esc(z.d.nombre)}</b>${z.d.rfc?'<br>RFC '+esc(z.d.rfc):''}</td><td>${esc(z.d.banco||'')}</td><td class="mono">${esc(z.d.clabe||'—')}</td><td class="mono">${esc(z.oc?.oc_number||'—')}</td><td style="font-size:10px">${z.lineas.map(l=>esc(l.concepto)+' '+fNum(l.cantidad)+' '+esc(l.unidad||'')+' × '+fMoney(l.precio_unitario)).join('<br>')}</td><td class="r">${fMoney(z.lineas.reduce((t,l)=>t+Number(l.importe||0),0))}</td></tr>`).join('')}
   <tr class="tot"><td colspan="6" class="r">TOTAL</td><td class="r">${fMoney(x.total)}</td></tr></tbody></table>
   <div class="f"><div>Elaboró</div><div>Autorizó</div><div>Pagó</div></div><script>setTimeout(()=>print(),300)<\/script></body></html>`);w.document.close();
}
function editDestajista(d,done){
  modal(`<div class="modal-title">🔨 ${esc(d.nombre)}</div><div class="frow c2"><div class="fg"><label>Nombre</label><input id="e-n" value="${esc(d.nombre)}"></div><div class="fg"><label>Teléfono</label><input id="e-t" value="${esc(d.telefono||'')}"></div></div>
   <div class="frow c3"><div class="fg"><label>Banco</label><input id="e-b" value="${esc(d.banco||'')}"></div><div class="fg"><label>CLABE</label><input id="e-c" maxlength="18" value="${esc(d.clabe||'')}"></div><div class="fg"><label>RFC</label><input id="e-r" value="${esc(d.rfc||'')}"></div></div>
   <div class="frow c2"><div class="fg"><label>Especialidad</label><input id="e-e" value="${esc(d.especialidad||'')}"></div><div class="fg"><label>Estatus</label><select id="e-s"><option ${d.estatus==='Activo'?'selected':''}>Activo</option><option ${d.estatus==='Baja'?'selected':''}>Baja</option></select></div></div>
   <div class="modal-footer"><button class="bcancel" id="e-x">Cancelar</button><button class="bsub" id="e-ok">Guardar</button></div>`,m=>{m.querySelector('#e-x').onclick=()=>m.remove();
    m.querySelector('#e-ok').onclick=async()=>{const clabe=m.querySelector('#e-c').value.replace(/\D/g,'');if(clabe&&clabe.length!==18)return toast('La CLABE debe tener 18 dígitos','err');
      const row={nombre:m.querySelector('#e-n').value.trim(),telefono:m.querySelector('#e-t').value.trim()||null,banco:m.querySelector('#e-b').value.trim()||null,clabe:clabe||null,rfc:m.querySelector('#e-r').value.trim().toUpperCase()||null,especialidad:m.querySelector('#e-e').value.trim()||null,estatus:m.querySelector('#e-s').value,updated_at:new Date().toISOString()};
      const {error}=await sb.from('des_destajista').update(row).eq('des_uuid',d.des_uuid);if(error)return toast(error.message,'err');Object.assign(d,row);m.remove();toast('Guardado','ok');done&&done()}});
}
async function desCatalogC(){
  const {data}=await sb.from('des_destajista').select('*').order('nombre').limit(2000);const T=data||[];
  modal(`<div class="modal-title">👥 Destajistas (${T.length})</div><div class="modal-sub">Los dan de alta los residentes; aquí Compras completa banco, CLABE y RFC para pagar.</div>
   <input id="dq" placeholder="Buscar" style="width:100%;padding:7px 10px;border:1.5px solid var(--bdr);border-radius:8px;margin-bottom:8px">
   <div style="max-height:56vh;overflow:auto"><table class="items-table"><thead><tr><th>Nombre</th><th>Especialidad</th><th>Teléfono</th><th>Banco</th><th>CLABE</th><th>Estatus</th><th></th></tr></thead><tbody id="dtb"></tbody></table></div>
   <div class="modal-footer"><button class="bcancel" id="dx">Cerrar</button></div>`,m=>{m.querySelector('.modal-box').style.maxWidth='1000px';m.querySelector('#dx').onclick=()=>m.remove();
    const draw=()=>{const q=m.querySelector('#dq').value.toLowerCase();m.querySelector('#dtb').innerHTML=T.filter(t=>!q||t.nombre.toLowerCase().includes(q)).map(t=>`<tr><td><b>${esc(t.nombre)}</b></td><td>${esc(t.especialidad||'')}</td><td>${esc(t.telefono||'')}</td><td>${esc(t.banco||'')}</td><td class="mono">${t.clabe?esc(t.clabe):'<span style="color:var(--red)">falta</span>'}</td><td>${esc(t.estatus)}</td><td><button class="abtn" data-e="${t.des_uuid}">✎</button></td></tr>`).join('');
      m.querySelectorAll('[data-e]').forEach(x=>x.onclick=()=>editDestajista(T.find(t=>t.des_uuid===x.dataset.e),draw))};
    m.querySelector('#dq').oninput=draw;draw()});
}
