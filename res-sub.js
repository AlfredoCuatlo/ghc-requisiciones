function dlImp(l){const q=num(l.cantidad),p=num(l.precio_unitario);return (q||p)?`${fNum(q)} ${l.unidad||''} × ${fMoney(p)} = ${fMoney(q*p)}`:fMoney(0)}
/* ===== 🏗 Subcontratos y 🔨 Destajos (residente) ===== */
const MST={Solicitada:'b-pend','Por revisar':'b-comp','En cotización':'b-comp',Contratada:'b-oc',Terminada:'b-rec',Cancelada:'b-can',Borrador:'b-pend',Enviada:'b-comp',Regresada:'b-urg',Aprobada:'b-oc','Con OC':'b-oc',Pagada:'b-rec',Pendiente:'b-pend',Pagado:'b-rec'};
const mchip=s=>`<span class="bdg mst ${MST[s]||''}">${esc(s)}</span>`;
const ESPEC=['Impermeabilización','Eléctrico','Hidrosanitario','Herrería','Tablaroca','Pintura','Aire acondicionado','Carpintería','Albañilería','Otro'];
const UNI_SUB=['m2','ml','m3','Pza','Lote','Salida','kg','Jgo','Viaje','Día'];

/* Elegir obra y RFP (favoritas y mis obras primero) */
const IVA_TXT={mas:'Más IVA',sin:'Sin IVA',incluido:'IVA incluido'};
function totBase(D){return D.conceptos.reduce((t,c)=>t+num(c.cantidad)*num(c.pu),0)}
function totLbl(D){return D.iva==='incluido'?'Total (IVA incluido)':D.iva==='sin'?'Total (sin IVA)':D.iva==='mas'?'Total + IVA 16%':'Total sin IVA'}
function totTxt(D){const b=totBase(D);if(D.iva==='mas')return fMoney(b)+' + IVA = '+fMoney(b*1.16);if(D.iva==='incluido')return fMoney(b)+' (sin IVA '+fMoney(b/1.16)+')';return fMoney(b)}
function pickObraRfp(title,done){return pickObra(title,done,{rfp:true})}
async function modUnread(modulo,ids){if(!ids.length)return{};const {data}=await sb.from('mod_mensaje').select('ref_uuid').eq('modulo',modulo).eq('de_compras',true).is('leido_at',null).in('ref_uuid',ids.slice(0,300));const U={};(data||[]).forEach(x=>U[x.ref_uuid]=(U[x.ref_uuid]||0)+1);return U}
async function uploadMod(folio,f){const r=await processFile(f);const u=await uploadBlob(folio,0,r);return{...u,nombre:r.name,mime:r.mime,bytes:r.blob.size}}
const adjList=list=>list.length?`<div class="thumbs">${list.map(a=>a.mime&&a.mime.startsWith('image/')?imgThumb(a.url):`<a class="thumb" href="${esc(a.url)}" target="_blank"><div><div class="pdf">📄</div>${esc((a.nombre||'').slice(0,12))}</div></a>`).join('')}</div>`:'';

/* ---------- Mensajes con Compras (subcontratos y destajos) ---------- */
async function loadModMsg(modulo,ref){const {data}=await sb.from('mod_mensaje').select('*').eq('modulo',modulo).eq('ref_uuid',ref).order('created_at');const M=data||[];
  if(M.some(x=>x.de_compras&&!x.leido_at))sb.from('mod_mensaje').update({leido_at:new Date().toISOString()}).eq('modulo',modulo).eq('ref_uuid',ref).eq('de_compras',true).is('leido_at',null).then(()=>{});return M}
function modMsgHtml(M){return`<p class="stitle">🔔 Mensajes con Compras${M.length?' ('+M.length+')':''}</p><div class="dcard"><div class="dcard-bd">
  ${M.length?M.map(k=>`<div class="cmt ${k.de_compras?'cp':''}">${avatarHtml(S.fotos?.[k.autor_email],k.autor_nombre,"xs")}<b>${esc(k.autor_nombre||k.autor_email)}</b> <span class="ri-sub">${fDT(k.created_at)}${!k.de_compras&&k.leido_at?' · ✓✓ visto':''}</span><div style="white-space:pre-wrap">${esc(k.texto)}</div></div>`).join(''):'<p class="ri-sub" style="margin:0 0 6px">¿Dudas? Escríbele a Compras; le llega una notificación.</p>'}
  <div class="row" style="gap:6px;margin-top:6px"><input class="i" id="mm-txt" placeholder="Escribe a Compras…" style="flex:1"><button class="btn" id="mm-send" style="flex:none;padding:0 16px">Enviar</button></div></div></div>`}
async function sendModMsg(modulo,ref,t,btn){t=(t||'').trim();if(!t)return false;if(btn){if(btn.disabled)return false;btn.disabled=true}
  const {error}=await sb.from('mod_mensaje').insert({modulo,ref_uuid:ref,autor_email:S.me.email,autor_nombre:S.me.nombre||S.me.email,de_compras:false,texto:t});
  if(btn)btn.disabled=false;if(error){toast(error.message,'err');return false}toast('Mensaje enviado a Compras','ok');return true}
function bindModMsg(modulo,ref,after){const b=$('#mm-send'),i=$('#mm-txt');if(!b)return;const go=async()=>{if(await sendModMsg(modulo,ref,i.value,b)){i.value='';after()}};b.onclick=go;i.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();go()}}}
function modBell(modulo,ref,folio,after){
  const quick=modulo==='sub'?['¿Ya hay subcontratista?','¿Cuándo pagan la estimación?','Necesito ajustar el contrato','Urge que inicie']:['¿Cuándo se paga?','Ya están las fotos de evidencia','Corregí lo que pidieron','Urge el pago'];
  sheet(`<h3>🔔 Mensaje a Compras</h3><p class="ri-sub" style="margin:-4px 0 8px">${esc(folio)}</p><div class="chips wrap" style="margin-bottom:8px">${quick.map(t=>`<span class="chip" data-q="${esc(t)}">${esc(t)}</span>`).join('')}</div>
   <textarea class="i" id="bt" rows="3" placeholder="Escribe tu mensaje"></textarea><button class="btn block" id="bok" style="margin-top:10px">Enviar a Compras</button>`,o=>{const t=o.querySelector('#bt');t.focus();
    o.querySelectorAll('[data-q]').forEach(c=>c.onclick=()=>{t.value=c.dataset.q;t.focus()});o.querySelector('#bok').onclick=async e=>{if(await sendModMsg(modulo,ref,t.value,e.target)){closeSheet();after()}}});
}

/* ================= SUBCONTRATOS ================= */
async function viewSubList(){
  setHeader('Subcontratos','GHC · Residente',false);setBar('');
  const m=$('#main');m.innerHTML=navSeg('sub')+'<div class="center"><div class="spin d"></div></div>';
  const {data,error}=await sb.from('v_sub').select('*').eq('solicitante_email',S.me.email).order('created_at',{ascending:false}).limit(200);
  if(error){m.innerHTML=navSeg('sub')+`<div class="empty">${esc(error.message)}</div>`;return}
  const UN=await modUnread('sub',(data||[]).map(x=>x.sub_uuid));
  const G={};(data||[]).forEach(x=>{const k=x.rfp_number||'Sin RFP';(G[k]=G[k]||[]).push(x)});
  m.innerHTML=navSeg('sub')+`<div class="mod-intro">Si <b>ya contrataste</b> a alguien, regístralo y Compras lo revisa. Si <b>necesitas que te consigan</b> a alguien, Compras busca opciones y elige. Al contratar se genera <b>una OC por todo el contrato</b>; tú reportas el avance con <b>estimaciones</b>.</div>
   ${Object.keys(G).length?Object.entries(G).map(([k,L])=>`<div class="rgroup"><div class="rg-hd" style="cursor:default"><div style="min-width:0;flex:1"><div class="rg-rfp">${esc(k)}</div><div class="rg-sub">${esc(L[0].project_id||'')} · ${esc(L[0].project_name||'')}</div></div><span class="rg-n">${L.length}</span></div><div class="rg-bd">
     ${L.map(x=>{const pct=x.monto_contrato>0?Math.round(x.monto_estimado/x.monto_contrato*100):0;return`<a class="ritem" href="#sub/${x.sub_uuid}"><div class="row between"><span class="ri-num">${esc(x.folio)}</span>${mchip(x.estatus)}</div>
      <div class="ri-tit">${esc(x.titulo)}</div><div class="ri-sub">${esc(x.especialidad||'')}${x.proveedor_nombre?' · 🏗 '+esc(x.proveedor_nombre):''}</div>${UN[x.sub_uuid]?`<div class="ri-sub" style="color:var(--acc);font-weight:700;margin-top:3px">💬 ${UN[x.sub_uuid]} mensaje(s) nuevo(s) de Compras</div>`:''}
      ${x.estatus==='Contratada'||x.estatus==='Terminada'?`<div class="row between ri-sub" style="margin-top:5px"><span>Contrato ${fMoney(x.monto_contrato)}</span><span class="mono">${pct}% estimado</span></div><div class="prog"><div style="width:${Math.min(100,pct)}%"></div></div>`:''}
      ${x.est_regresadas?`<div class="ri-sub" style="color:var(--red);font-weight:700;margin-top:4px">↩ ${x.est_regresadas} estimación(es) regresada(s): corrígela(s)</div>`:''}${x.est_por_revisar?`<div class="ri-sub" style="color:var(--amber);font-weight:700;margin-top:4px">⏳ ${x.est_por_revisar} estimación(es) en revisión</div>`:''}</a>`}).join('')}</div></div>`).join(''):'<div class="empty">Aún no has pedido subcontratos.</div>'}
   <button class="btn fab" id="sb-new">＋ Pedir subcontrato</button>`;
  $('#sb-new').onclick=()=>location.hash='sub/nuevo';
  setMenu([['＋','Pedir subcontrato',()=>location.hash='sub/nuevo']]);
  S.channel=sb.channel('sublist').on('postgres_changes',{event:'*',schema:'ops',table:'sub_solicitud',filter:`solicitante_email=eq.${S.me.email}`},debounce(()=>{if(location.hash==='#sub')viewSubList()},600)).subscribe();
}
async function viewSubNew(){
  setHeader('Pedir subcontrato','',true);
  const SK='ghc-sub-draft-'+S.me.email;let saved=null;try{saved=JSON.parse(localStorage.getItem(SK)||'null')}catch(e){}
  const D=S.subDraft=S.subDraft||(saved?{...saved,files:[]}:{conceptos:[{descripcion:'',unidad:'m2',cantidad:'',pu:''}],files:[],espec:''});
  const persist=debounce(()=>{try{const {files,...rest}=D;localStorage.setItem(SK,JSON.stringify(rest))}catch(e){}},400);
  const m=$('#main');
  const draw=()=>{
   if(!D.modo){m.innerHTML=`<p class="stitle" style="margin-top:4px">¿Ya tienes a alguien para este trabajo?</p>
    <button class="dcard modo-op" data-modo="contratado" style="text-align:left;width:100%;padding:16px;border:1.5px solid var(--bdr);background:#fff;cursor:pointer;margin-bottom:10px"><div style="font-size:16px;font-weight:700">🤝 Sí, ya lo contraté</div><div class="ri-sub" style="margin-top:4px">Registras al subcontratista y sus precios. Compras revisa, puede ajustar precios y genera la OC.</div></button>
    <button class="dcard modo-op" data-modo="buscar" style="text-align:left;width:100%;padding:16px;border:1.5px solid var(--bdr);background:#fff;cursor:pointer"><div style="font-size:16px;font-weight:700">🔎 No, consíganme uno</div><div class="ri-sub" style="margin-top:4px">Describes el trabajo. Compras busca opciones, te las muestra, elige al subcontratista y genera la OC.</div></button>`;
    m.querySelectorAll('[data-modo]').forEach(b=>b.onclick=()=>{D.modo=b.dataset.modo;persist();draw()});setBar(`<button class="btn ghost" id="sn-cancel2">Cancelar</button>`);$('#sn-cancel2').onclick=()=>{S.subDraft=null;localStorage.removeItem(SK);location.hash='sub'};return}
   const CT=D.modo==='contratado';
   setBar(`<button class="btn ghost" id="sn-cancel">Cancelar</button><button class="btn" id="sn-send">${CT?'Enviar a revisión':'Enviar a Compras'}</button>`);bindSend();
   m.innerHTML=`
   <div class="minirow" style="margin:0 0 8px"><span class="bdg ${CT?'b-oc':'b-comp'}" style="font-size:12px;padding:5px 10px">${CT?'🤝 Ya lo contraté':'🔎 Consíganme uno'}</span><button class="abtn" id="sn-modo" style="margin-left:auto">Cambiar</button></div>
   <div class="dcard"><div class="dcard-bd">
    <span class="lbl" style="margin-top:0">Obra y RFP *</span><button class="entrega" id="sn-obra" style="margin-top:0">${D.p?`🏗 <span><b>${esc(D.p.project_name)}</b><br><span class="ri-sub mono">${esc(D.r.rfp_number)} · ${esc(D.r.titulo||'')}</span></span>`:'Elegir obra…'}<span style="margin-left:auto" class="mut">›</span></button>
    <span class="lbl">¿Qué trabajo es? *</span><input class="i" id="sn-tit" value="${esc(D.titulo||'')}" placeholder="Ej. Impermeabilización de azotea nivel 5">
    <span class="lbl">Especialidad</span><div class="chips">${ESPEC.map(e=>`<span class="chip ${D.espec===e?'on':''}" data-e="${e}">${e}</span>`).join('')}</div>
    <span class="lbl">Alcance (qué incluye)</span><textarea class="i" id="sn-alc" rows="3" placeholder="Material incluido, limpieza, garantía, horarios…">${esc(D.alcance||'')}</textarea>
    <div class="grid2"><div><span class="lbl">Inicio</span><input class="i" type="date" id="sn-fi" value="${esc(D.fi||'')}"></div><div><span class="lbl">Fin</span><input class="i" type="date" id="sn-ff" value="${esc(D.ff||'')}"></div></div>
    <span class="lbl">IVA *</span><div class="chips" id="sn-iva">${[['mas','Más IVA'],['sin','Sin IVA'],['incluido','IVA incluido']].map(([k,l])=>`<span class="chip ${D.iva===k?'on':''}" data-iva="${k}">${l}</span>`).join('')}</div>
    <span class="lbl">Forma de pago *</span><div class="chips" id="sn-fp">${[['Transferencia','🏦 Transferencia'],['Efectivo','💵 Efectivo']].map(([k,l])=>`<span class="chip ${D.fp===k?'on':''}" data-fp="${k}">${l}</span>`).join('')}</div>
   </div></div>
   ${CT?`<p class="stitle">Subcontratista</p><div class="dcard"><div class="dcard-bd">
    <span class="lbl" style="margin-top:0">Nombre o empresa *</span><input class="i" id="sn-cn" value="${esc(D.cn||'')}" placeholder="Ej. Impermeabilizantes Pérez">
    <div class="grid2"><div><span class="lbl">Teléfono</span><input class="i" id="sn-ct" inputmode="tel" value="${esc(D.ct||'')}"></div><div><span class="lbl">RFC</span><input class="i" id="sn-cr" value="${esc(D.cr||'')}" style="text-transform:uppercase"></div></div>
    ${D.fp==='Efectivo'?'<p class="ri-sub" style="margin-top:8px">💵 Se le paga en efectivo: no hace falta CLABE.</p>':`<span class="lbl">CLABE (para pagarle)</span><input class="i mono" id="sn-cc" inputmode="numeric" maxlength="18" value="${esc(D.cc||'')}" placeholder="18 dígitos">`}
   </div></div>`:''}
   <p class="stitle">Conceptos${CT?', cantidades y precios':' y cantidades'}</p>
   <div class="dcard"><div class="dcard-bd" id="sn-con">${D.conceptos.map((c,i)=>`<div class="crow" data-i="${i}" ${CT?'style="grid-template-columns:1fr 1fr 1.2fr 34px"':''}><input class="i" data-k="descripcion" value="${esc(c.descripcion)}" placeholder="Concepto ${i+1}" ${CT?'style="grid-column:1/-1"':''}><input class="i mono" data-k="cantidad" inputmode="decimal" value="${esc(c.cantidad)}" placeholder="Cant."><input class="i" data-k="unidad" list="dl-us" value="${esc(c.unidad)}">${CT?`<input class="i mono" data-k="pu" inputmode="decimal" value="${esc(c.pu||'')}" placeholder="$ P.U.">`:''}<button class="abtn red" data-x="${i}">✕</button></div>`).join('')}
    <datalist id="dl-us">${UNI_SUB.map(u=>`<option value="${u}">`).join('')}</datalist><button class="btn-add" id="sn-add" style="margin-top:6px">＋ Concepto</button>
    ${CT?`<div class="row between" style="margin-top:8px"><span class="ri-sub" id="sn-totl">${totLbl(D)}</span><b class="mono" id="sn-tot">${totTxt(D)}</b></div><p class="ri-sub" style="margin-top:4px">Compras revisa y puede ajustar precios antes de generar la OC.</p>`:'<p class="ri-sub" style="margin-top:6px">Compras consigue precios y opciones.</p>'}</div></div>
   <p class="stitle">${CT?'Cotización del subcontratista, planos o fotos':'Planos, fotos o cotizaciones'}</p><div class="thumbs" style="margin-top:0">${D.files.map((f,i)=>`<div class="thumb" ${f.mime.startsWith('image/')?`style="background-image:url('${URL.createObjectURL(f.blob)}')"`:''}>${f.mime.startsWith('image/')?'':'<div><div class="pdf">📄</div>'+esc(f.name.slice(0,12))+'</div>'}<button class="x" data-fx="${i}">✕</button></div>`).join('')}</div>
   <div class="minirow"><button class="abtn" id="sn-cam">📷 Foto</button><button class="abtn" id="sn-file">📎 Archivo</button></div>
   ${CT?'':`<span class="lbl">¿Conoces a alguien que lo haga? (opcional)</span><input class="i" id="sn-prov" value="${esc(D.prov||'')}" placeholder="Nombre y teléfono del subcontratista">`}
   <span class="lbl">Notas para Compras</span><textarea class="i" id="sn-not" rows="2">${esc(D.notas||'')}</textarea>`;
    const bindV=(id,k)=>{const e=$('#'+id);e.oninput=e.onchange=()=>{D[k]=e.value;persist()}};
    m.oninput=()=>persist();
    bindV('sn-tit','titulo');bindV('sn-alc','alcance');bindV('sn-fi','fi');bindV('sn-ff','ff');bindV('sn-not','notas');if(CT){bindV('sn-cn','cn');bindV('sn-ct','ct');bindV('sn-cr','cr');if($('#sn-cc'))bindV('sn-cc','cc')}else bindV('sn-prov','prov');
    m.querySelectorAll('[data-iva]').forEach(c=>c.onclick=()=>{D.iva=c.dataset.iva;persist();draw()});
    m.querySelectorAll('[data-fp]').forEach(c=>c.onclick=()=>{D.fp=c.dataset.fp;persist();draw()});
    $('#sn-modo').onclick=()=>{D.modo=null;persist();draw()};
    $('#sn-obra').onclick=()=>pickObraRfp('¿En qué obra?',(p,r)=>{D.p=p;D.r=r;draw()});
    m.querySelectorAll('[data-e]').forEach(c=>c.onclick=()=>{D.espec=D.espec===c.dataset.e?'':c.dataset.e;m.querySelectorAll('[data-e]').forEach(x=>x.classList.toggle('on',x.dataset.e===D.espec))});
    m.querySelectorAll('.crow').forEach(row=>{const c=D.conceptos[+row.dataset.i];row.querySelectorAll('[data-k]').forEach(i=>i.oninput=()=>{c[i.dataset.k]=i.value;const t=$('#sn-tot');if(t){t.textContent=totTxt(D);$('#sn-totl').textContent=totLbl(D)}})});
    m.querySelectorAll('[data-x]').forEach(b=>b.onclick=()=>{if(D.conceptos.length>1){D.conceptos.splice(+b.dataset.x,1);draw()}});
    $('#sn-add').onclick=()=>{D.conceptos.push({descripcion:'',unidad:D.conceptos[D.conceptos.length-1]?.unidad||'m2',cantidad:'',pu:''});draw();const rs=m.querySelectorAll('.crow');rs[rs.length-1].querySelector('input').focus()};
    const addF=async cam=>{const fs=await pickRaw(cam,true);for(const f of fs){try{D.files.push(await processFile(f))}catch(e){toast(e.message,'err')}}draw()};
    $('#sn-cam').onclick=()=>addF(true);$('#sn-file').onclick=()=>addF(false);
    m.querySelectorAll('[data-fx]').forEach(b=>b.onclick=()=>{D.files.splice(+b.dataset.fx,1);draw()});
  };
  function bindSend(){
  $('#sn-cancel').onclick=()=>{if((D.titulo||D.conceptos.some(c=>c.descripcion))&&!confirm('¿Descartar este subcontrato?'))return;S.subDraft=null;localStorage.removeItem(SK);location.hash='sub'};
  $('#sn-send').onclick=async()=>{
    const cs=D.conceptos.filter(c=>c.descripcion.trim());
    const CT=D.modo==='contratado';
    if(!D.p)return toast('Elige la obra','err');if(!(D.titulo||'').trim())return toast('Escribe qué trabajo es','err');if(!cs.length)return toast('Agrega al menos un concepto','err');
    if(!D.iva)return toast('Marca si es más IVA, sin IVA o IVA incluido','err');if(!D.fp)return toast('Marca si se paga por transferencia o en efectivo','err');
    if(CT){if(!(D.cn||'').trim())return toast('Escribe el nombre del subcontratista','err');if(cs.some(c=>!(num(c.cantidad)>0)||!(num(c.pu)>0)))return toast('Pon cantidad y precio unitario en todos los conceptos','err');
      if(D.fp!=='Efectivo'&&D.cc&&String(D.cc).replace(/\D/g,'').length!==18)return toast('La CLABE debe tener 18 dígitos','err')}
    const b=$('#sn-send');b.disabled=true;b.innerHTML='<div class="spin"></div> Enviando…';
    try{
      const {data:s,error}=await sb.from('sub_solicitud').insert({project_uuid:D.p.project_uuid,rfp_uuid:D.r.rfp_uuid,solicitante_email:S.me.email,solicitante_nombre:S.me.nombre||S.me.email,titulo:D.titulo.trim(),alcance:D.alcance||null,especialidad:D.espec||null,fecha_inicio:D.fi||null,fecha_fin:D.ff||null,proveedor_sugerido:CT?null:(D.prov||null),notas:D.notas||null,
        modo:CT?'contratado':'buscar',estatus:CT?'Por revisar':'Solicitada',contratista_nombre:CT?D.cn.trim():null,contratista_tel:CT?(D.ct||null):null,contratista_rfc:CT?((D.cr||'').trim().toUpperCase()||null):null,contratista_clabe:CT&&D.fp!=='Efectivo'?(String(D.cc||'').replace(/\D/g,'')||null):null,iva_modo:D.iva,forma_pago:D.fp,iva_pct:D.iva==='sin'?0:16}).select().single();
      if(error)throw error;
      const e2=await sb.from('sub_concepto').insert(cs.map((c,i)=>({sub_uuid:s.sub_uuid,orden:i+1,descripcion:c.descripcion.trim(),unidad:c.unidad||null,cantidad:num(c.cantidad),...(CT?{precio_residente:num(c.pu),precio_unitario:D.iva==='incluido'?Math.round(num(c.pu)/1.16*10000)/10000:num(c.pu)}:{})})));if(e2.error)throw e2.error;
      let k=0;for(const f of D.files){k++;b.innerHTML=`<div class="spin"></div> Subiendo ${k}/${D.files.length}…`;const u=await uploadBlob(s.folio,0,f);await sb.from('sub_adjunto').insert({sub_uuid:s.sub_uuid,url:u.url,path:u.path,nombre:f.name,mime:f.mime,bytes:f.blob.size,subido_por:S.me.email})}
      await sb.from('sub_evento').insert({sub_uuid:s.sub_uuid,usuario:S.me.nombre||S.me.email,detalle:CT?'Registrado como ya contratado con '+D.cn.trim()+' · enviado a revisión de Compras':'Subcontrato solicitado: Compras buscará opciones'});
      S.subDraft=null;localStorage.removeItem(SK);S.mySubs&&S.mySubs.add(s.sub_uuid);toast('Subcontrato '+s.folio+' enviado a Compras','ok');location.hash='sub/'+s.sub_uuid;
    }catch(e){b.disabled=false;b.textContent='Reintentar';toast(e.message,'err')}
  };
  }
  draw();
}
let SUB=null;
async function viewSub(id){
  setHeader('Subcontrato','',true);setBar('');
  $('#main').innerHTML='<div class="center"><div class="spin d"></div></div>';
  await loadSub(id);
  const rl=debounce(()=>{if(!$('#ov'))loadSub(id)},500);
  S.channel=sb.channel('sub-'+id).on('postgres_changes',{event:'*',schema:'ops',table:'sub_solicitud',filter:`sub_uuid=eq.${id}`},rl).on('postgres_changes',{event:'INSERT',schema:'ops',table:'mod_mensaje',filter:`ref_uuid=eq.${id}`},p=>{if(p.new.de_compras)notifyUser('💬 '+(p.new.autor_nombre||'Compras'),p.new.texto);rl()}).on('postgres_changes',{event:'*',schema:'ops',table:'sub_estimacion',filter:`sub_uuid=eq.${id}`},rl).subscribe();
}
async function loadSub(id){
  const [s,c,e,a,ev]=await Promise.all([sb.from('v_sub').select('*').eq('sub_uuid',id).maybeSingle(),sb.from('v_sub_avance').select('*').eq('sub_uuid',id).order('orden'),
    sb.from('sub_estimacion').select('*,oc:oc_uuid(oc_number,status),lineas:sub_est_linea(concepto_uuid,cantidad)').eq('sub_uuid',id).order('numero'),sb.from('sub_adjunto').select('*').eq('sub_uuid',id).order('created_at'),
    sb.from('sub_evento').select('*').eq('sub_uuid',id).order('created_at',{ascending:false}).limit(50)]);
  const {data:OPS}=await sb.from('sub_opcion').select('*').eq('sub_uuid',id).order('created_at');
  if(location.hash!=='#sub/'+id)return;const x=s.data;if(!x){$('#main').innerHTML='<div class="empty">No se encontró.</div>';return}
  const MM=await loadModMsg('sub',id);
  SUB={x,C:c.data||[],E:e.data||[],A:a.data||[],MM};
const _kt=document.getElementById('mm-txt'),_keep=_kt?_kt.value:'',_kf=_kt&&document.activeElement===_kt;
  setHeader(x.folio,x.project_name||'',true);
  const con=x.estatus==='Contratada'||x.estatus==='Terminada';const CT=x.modo==='contratado';const showPU=con||CT;const pct=x.monto_contrato>0?Math.round(x.monto_estimado/x.monto_contrato*100):0;
  const open=SUB.E.find(z=>['Borrador','Regresada','Enviada'].includes(z.estatus));
  $('#main').innerHTML=`<div class="det-top"><div class="dcard"><div class="dcard-hd"><div style="min-width:0"><div class="dnum">${esc(x.folio)}</div><div class="dtit">${esc(x.titulo)}</div><div class="dsub">${esc(x.project_name||'')} · <span class="mono">${esc(x.rfp_number||'')}</span></div></div>${mchip(x.estatus)}</div>
    ${con?`<div class="amounts"><div class="ait"><div class="albl">Contrato</div><div class="aval">${fMoney(x.monto_contrato)}</div></div><div class="ait"><div class="albl">Estimado</div><div class="aval">${pct}%</div><div class="prog"><div style="width:${Math.min(100,pct)}%"></div></div></div><div class="ait"><div class="albl">Pagado</div><div class="aval">${fMoney(x.monto_pagado)}</div></div></div>`:''}
    <div class="dcard-bd" style="border-top:1px solid var(--bdr)"><div class="minirow" style="margin:0 0 8px;align-items:center"><span class="bdg ${CT?'b-oc':'b-comp'}" style="align-self:center;height:auto;flex:0 0 auto">${CT?'🤝 Ya lo contraté':'🔎 Compras lo consigue'}</span><button class="abtn prim" id="sb-bell" style="margin-left:auto">🔔 Mensaje a Compras</button></div>
    ${x.oc_number?`<div class="ok-box" style="margin-bottom:8px;padding:8px 10px;border-radius:8px;background:var(--grn-lt,#E8F5EE);color:#1A5C38;font-weight:700">🧾 OC del contrato: <span class="mono">${esc(x.oc_number)}</span> · ${esc(x.oc_status||'')} · ${fMoney(x.oc_total)}</div>`:''}
    ${x.proveedor_nombre?`<div>🏗 Subcontratista: <b>${esc(x.proveedor_nombre)}</b></div>`:CT&&x.contratista_nombre?`<div>🏗 Subcontratista: <b>${esc(x.contratista_nombre)}</b>${x.contratista_tel?' · '+esc(x.contratista_tel):''}</div><div class="ri-sub">Compras está revisando precios; al aprobar genera la OC.</div>`:`<div class="ri-sub">${x.estatus==='Cancelada'?'Cancelado: '+esc(x.cancel_motivo||''):(OPS||[]).length?'Compras te comparte las opciones que encontró; ellos eligen y generan la OC.':'Compras está buscando subcontratista y cotizando.'}</div>`}${x.asignado_a?`<div class="ri-sub">Atiende: ${esc(x.asignado_a)}</div>`:''}</div></div>
   <div class="dcard"><div class="dcard-bd"><dl class="kv">${x.iva_modo?`<dt>IVA</dt><dd>${IVA_TXT[x.iva_modo]}</dd>`:''}${x.forma_pago?`<dt>Pago</dt><dd>${x.forma_pago==='Efectivo'?'💵 Efectivo':'🏦 Transferencia'}</dd>`:''}${x.especialidad?`<dt>Especialidad</dt><dd>${esc(x.especialidad)}</dd>`:''}${x.alcance?`<dt>Alcance</dt><dd class="small" style="white-space:pre-wrap">${esc(x.alcance)}</dd>`:''}<dt>Fechas</dt><dd class="small">${x.fecha_inicio?fDate(x.fecha_inicio):'—'} a ${x.fecha_fin?fDate(x.fecha_fin):'—'}</dd>${x.notas?`<dt>Notas</dt><dd class="small">${esc(x.notas)}</dd>`:''}</dl>${adjList(SUB.A.filter(z=>!z.est_uuid))}</div></div></div>
   ${(OPS||[]).length&&!con?`<p class="stitle">Opciones que encontró Compras (${OPS.length})</p>${OPS.map(o=>`<div class="dcard" style="${o.recomendada?'border:1.5px solid var(--acc)':''}"><div class="dcard-bd"><div class="row between"><b>${o.recomendada?'⭐ ':''}${esc(o.proveedor_nombre)}</b><b class="mono">${o.monto!=null?fMoney(o.monto):'—'}</b></div>
     <div class="ri-sub">${o.monto!=null?'+ IVA '+(+o.iva_pct||0)+'%':''}${o.plazo_dias?' · '+o.plazo_dias+' días':''}${o.recomendada?' · <b style="color:var(--acc)">Recomendada por Compras</b>':''}</div>${o.notas?`<div class="small" style="margin-top:4px;white-space:pre-wrap">${esc(o.notas)}</div>`:''}${o.archivo_url?`<a class="abtn" href="${esc(o.archivo_url)}" target="_blank" style="margin-top:6px;display:inline-block">📄 ${esc(o.archivo_nombre||'Cotización')}</a>`:''}</div></div>`).join('')}<p class="ri-sub" style="margin:-4px 2px 8px">Si tienes algún comentario sobre las opciones, mándalo por mensaje a Compras.</p>`:''}
   <p class="stitle">Conceptos</p><div class="dcard"><div class="dcard-bd" style="padding:0"><table class="mtbl"><thead><tr><th>Concepto</th><th>Cant.</th>${showPU?'<th>P.U.</th>':''}${con?'<th>Avance</th>':''}</tr></thead><tbody>
    ${SUB.C.map(k=>{const neg=k.precio_residente!=null&&k.precio_unitario!=null&&+k.precio_residente!==+k.precio_unitario;return`<tr><td>${esc(k.descripcion)}</td><td class="mono">${fNum(k.cantidad)} ${esc(k.unidad||'')}</td>${showPU?`<td class="mono">${neg?`<s class="mut">${fMoney(k.precio_residente)}</s><br>`:''}${k.precio_unitario!=null?fMoney(k.precio_unitario):'—'}</td>`:''}${con?`<td class="mono">${k.cantidad>0?Math.round(k.estimado/k.cantidad*100):0}%</td>`:''}</tr>`}).join('')}</tbody></table>
    ${showPU?`<div class="row between" style="padding:8px 12px;border-top:1px solid var(--bdr)"><span class="ri-sub">${CT&&+x.monto_propuesto&&Math.round(+x.monto_propuesto)!==Math.round(+x.monto_contrato)?'Propuesto '+fMoney(x.monto_propuesto)+' → negociado':'Total sin IVA'}</span><b class="mono">${fMoney(x.monto_contrato)}</b></div>`:''}</div></div>
   ${con||SUB.E.length?`<p class="stitle">Estimaciones (${SUB.E.length})</p>${SUB.E.map(z=>`<div class="ritem est" data-e="${z.est_uuid}"><div class="row between"><b class="mono">${esc(z.codigo)}</b>${mchip(z.estatus)}</div>
     <div class="row between ri-sub" style="margin-top:3px"><span>${z.periodo_ini?fDate(z.periodo_ini)+' – '+fDate(z.periodo_fin):'Sin periodo'}${z.oc?' · 🧾 '+esc(z.oc.oc_number):x.oc_number&&['Aprobada','Pagada'].includes(z.estatus)?' · se paga con '+esc(x.oc_number):''}</span><b class="mono" style="color:var(--txt)">${fMoney(z.subtotal)}</b></div>
     ${z.revision_nota&&z.estatus==='Regresada'?`<div class="warn" style="margin-top:6px">↩ Compras: ${esc(z.revision_nota)}</div>`:''}</div>`).join('')||'<div class="empty" style="padding:14px">Aún no hay estimaciones.</div>'}`:''}
   ${modMsgHtml(MM)}
   <p class="stitle">Historial</p><div class="dcard"><div class="dcard-bd"><div class="tl">${(ev.data||[]).map(z=>`<div class="e"><div class="small">${esc(z.detalle)}</div><div class="ri-sub">${esc(z.usuario||'')} · ${fDT(z.created_at)}</div></div>`).join('')}</div></div></div>`;
{const t=document.getElementById('mm-txt');if(t&&_keep){t.value=_keep;if(_kf)t.focus()}}
  $('#sb-bell').onclick=()=>modBell('sub',id,x.folio,()=>loadSub(id));bindModMsg('sub',id,()=>loadSub(id));
  $('#main').querySelectorAll('[data-e]').forEach(el=>el.onclick=()=>estEditor(SUB.E.find(z=>z.est_uuid===el.dataset.e)));
  if(x.estatus==='Contratada')setBar(open?`<button class="btn" id="se-open">${open.estatus==='Enviada'?'Ver estimación en revisión':'Continuar estimación '+esc(open.codigo)}</button>`:`<button class="btn" id="se-new">＋ Nueva estimación</button>`);else setBar('');
  const sn=$('#se-new');if(sn)sn.onclick=newEst;const so=$('#se-open');if(so)so.onclick=()=>estEditor(open);
  setMenu([['🔔','Mensaje a Compras',()=>modBell('sub',id,x.folio,()=>loadSub(id))],...(['Solicitada','Por revisar','En cotización'].includes(x.estatus)?[['✕','Cancelar esta solicitud',async()=>{const m=prompt('¿Por qué la cancelas?');if(m===null)return;await sb.from('sub_solicitud').update({estatus:'Cancelada',cancel_motivo:m||'Cancelada por el residente'}).eq('sub_uuid',x.sub_uuid);await sb.from('sub_evento').insert({sub_uuid:x.sub_uuid,usuario:S.me.nombre||S.me.email,detalle:'Cancelada por el residente'+(m?': '+m:'')});loadSub(x.sub_uuid)}]]:[]),
    ...(x.estatus==='Contratada'&&!open?[['＋','Nueva estimación',newEst]]:[]),...(open?[['📝','Abrir estimación '+open.codigo,()=>estEditor(open)]]:[]),['📎','Adjuntar archivo',()=>subAttach(null)],['🏗','Mis subcontratos',()=>location.hash='sub']]);
}
async function subAttach(est){const fs=await pickRaw(false,true);if(!fs.length)return;toast('Subiendo…');
  try{for(const f of fs){const u=await uploadMod(SUB.x.folio,f);await sb.from('sub_adjunto').insert({sub_uuid:SUB.x.sub_uuid,est_uuid:est?.est_uuid||null,url:u.url,path:u.path,nombre:u.nombre,mime:u.mime,bytes:u.bytes,subido_por:S.me.email})}toast('Archivo agregado','ok');loadSub(SUB.x.sub_uuid)}catch(e){toast(e.message,'err')}}
async function newEst(){
  const last=SUB.E[SUB.E.length-1];const ini=last?.periodo_fin?addDaysISO(last.periodo_fin,1):(SUB.x.fecha_inicio||todayISO());
  const {data,error}=await sb.from('sub_estimacion').insert({sub_uuid:SUB.x.sub_uuid,creado_por:S.me.nombre||S.me.email,periodo_ini:ini,periodo_fin:todayISO()}).select().single();
  if(error)return toast(error.message,'err');data.lineas=[];SUB.E.push(data);estEditor(data);
}
function estEditor(z){
  const ed=['Borrador','Regresada'].includes(z.estatus);const L={};(z.lineas||[]).forEach(l=>L[l.concepto_uuid]=l.cantidad);
  const prev=k=>Number(k.estimado||0)-(z.estatus==='Enviada'||z.estatus==='Aprobada'||z.estatus==='Pagada'?Number(L[k.concepto_uuid]||0):0);
  const tot=()=>SUB.C.reduce((a,k)=>a+num(L[k.concepto_uuid]||0)*Number(k.precio_unitario||0),0);
  sheet(`<div class="row between"><h3 style="margin:0">Estimación ${esc(z.codigo)}</h3>${mchip(z.estatus)}</div>
   ${z.revision_nota&&z.estatus==='Regresada'?`<div class="warn" style="margin-top:8px">↩ Compras: ${esc(z.revision_nota)}</div>`:''}
   <div class="grid2"><div><span class="lbl">Del</span><input class="i" type="date" id="ei" value="${esc(z.periodo_ini||'')}" ${ed?'':'disabled'}></div><div><span class="lbl">Al</span><input class="i" type="date" id="ef" value="${esc(z.periodo_fin||'')}" ${ed?'':'disabled'}></div></div>
   <p class="ri-sub" style="margin:10px 0 4px">¿Cuánto se hizo <b>en este periodo</b>? Solo escribe lo nuevo.</p>
   ${SUB.C.map(k=>{const pv=prev(k);const rest=Math.max(0,Number(k.cantidad)-pv);return`<div class="erow"><div style="flex:1;min-width:0"><b class="small">${esc(k.descripcion)}</b><div class="ri-sub">Contratado ${fNum(k.cantidad)} ${esc(k.unidad||'')} · antes ${fNum(pv)} · falta ${fNum(rest)}${k.precio_unitario!=null?' · '+fMoney(k.precio_unitario):''}</div></div>
     <input class="i mono" data-c="${k.concepto_uuid}" data-max="${rest}" inputmode="decimal" value="${L[k.concepto_uuid]?fNum(L[k.concepto_uuid]):''}" placeholder="0" ${ed?'':'disabled'}>${ed?`<button class="abtn" data-all="${k.concepto_uuid}" title="Todo lo que falta">Todo</button>`:''}</div>`}).join('')}
   <div class="row between" style="margin-top:10px"><span class="lbl" style="margin:0">Importe de la estimación</span><b class="mono" id="et">${fMoney(tot())}</b></div>
   ${adjList(SUB.A.filter(a=>a.est_uuid===z.est_uuid))}
   ${ed?`<button class="abtn" id="eadj" style="margin-top:8px">📷 Fotos / generador</button><button class="btn block" id="esend" style="margin-top:12px">Enviar a Compras</button><button class="btn ghost block" id="esave" style="margin-top:6px">Guardar borrador</button>${z.estatus==='Borrador'?'<button class="btn ghost block" id="edel" style="margin-top:6px;color:var(--red)">Borrar estimación</button>':''}`:''}`,o=>{
    if(!ed)return;
    o.querySelectorAll('[data-c]').forEach(i=>i.oninput=()=>{L[i.dataset.c]=i.value;o.querySelector('#et').textContent=fMoney(tot());i.classList.toggle('bad',num(i.value)>Number(i.dataset.max)+1e-6)});
    o.querySelectorAll('[data-all]').forEach(b=>b.onclick=()=>{const i=o.querySelector(`[data-c="${b.dataset.all}"]`);i.value=fNum(+i.dataset.max);i.oninput()});
    const save=async()=>{const rows=SUB.C.map(k=>({est_uuid:z.est_uuid,concepto_uuid:k.concepto_uuid,cantidad:num(L[k.concepto_uuid]||0)}));
      const u=await sb.from('sub_estimacion').update({periodo_ini:o.querySelector('#ei').value||null,periodo_fin:o.querySelector('#ef').value||null}).eq('est_uuid',z.est_uuid);if(u.error){toast(u.error.message,'err');return false}
      const {error}=await sb.from('sub_est_linea').upsert(rows);if(error){toast(error.message,'err');return false}return true};
    o.querySelector('#esave').onclick=async e=>{e.target.disabled=true;if(await save()){closeSheet();toast('Borrador guardado','ok');loadSub(SUB.x.sub_uuid)}else e.target.disabled=false};
    o.querySelector('#eadj').onclick=async()=>{if(await save()){closeSheet();await subAttach(z)}};
    o.querySelector('#esend').onclick=async e=>{const b=e.target;b.disabled=true;b.innerHTML='<div class="spin"></div>';if(!(await save())){b.disabled=false;b.textContent='Enviar a Compras';return}
      const {error}=await sb.rpc('sub_enviar_est',{p_est:z.est_uuid});if(error){b.disabled=false;b.textContent='Enviar a Compras';return toast(error.message,'err')}
      closeSheet();toast('Estimación enviada a Compras','ok');loadSub(SUB.x.sub_uuid)};
    const d=o.querySelector('#edel');if(d)d.onclick=async()=>{if(!confirmInline(d))return;await sb.from('sub_estimacion').delete().eq('est_uuid',z.est_uuid);closeSheet();loadSub(SUB.x.sub_uuid)};
  });
}

/* ================= DESTAJOS ================= */
async function viewDesList(){
  setHeader('Destajos','GHC · Residente',false);setBar('');
  const m=$('#main');m.innerHTML=navSeg('des')+'<div class="center"><div class="spin d"></div></div>';
  let {data,error}=await sb.from('v_des').select('*').eq('residente_email',S.me.email).order('created_at',{ascending:false}).limit(200);
  if(error){m.innerHTML=navSeg('des')+`<div class="empty">${esc(error.message)}</div>`;return}
  const empt=(data||[]).filter(x=>x.estatus==='Borrador'&&!x.n_destajistas);if(empt.length){sb.from('des_solicitud').delete().in('sol_uuid',empt.map(x=>x.sol_uuid)).then(()=>{});data=data.filter(x=>!empt.includes(x))}
  const UN=await modUnread('des',(data||[]).map(x=>x.sol_uuid));
  m.innerHTML=navSeg('des')+`<div class="mod-intro">Pide el pago de varios destajistas en una sola solicitud. Tú pones conceptos, cantidades y precios; Compras aprueba todo junto y el sistema genera <b>una orden de compra por destajista</b>.</div>
   <div class="nlist">${(data||[]).map(x=>`<a class="ritem" href="#des/${x.sol_uuid}"><div class="row between"><span class="ri-num">${esc(x.folio)}</span>${mchip(x.estatus)}</div>
     <div class="ri-tit">${esc(x.project_name||'')}</div><div class="ri-sub mono">${esc(x.rfp_number||'')}${x.periodo_ini?' · '+fDate(x.periodo_ini)+' – '+fDate(x.periodo_fin):''}</div>
     <div class="row between ri-sub" style="margin-top:5px"><span>🔨 ${x.n_destajistas} · ${esc((x.destajistas||'').slice(0,60))}</span><b class="mono" style="color:var(--txt)">${fMoney(x.total)}</b></div>
     ${x.revision_nota&&x.estatus==='Regresada'?`<div class="ri-sub" style="color:var(--red);margin-top:3px">↩ ${esc(x.revision_nota)}</div>`:''}${UN[x.sol_uuid]?`<div class="ri-sub" style="color:var(--acc);font-weight:700;margin-top:3px">💬 ${UN[x.sol_uuid]} mensaje(s) nuevo(s) de Compras</div>`:''}</a>`).join('')||'<div class="empty">Aún no has pedido pagos de destajo.</div>'}</div>
   <button class="btn fab" id="ds-new">＋ Pago de destajo</button>`;
  $('#ds-new').onclick=newDes;
  setMenu([['＋','Nueva solicitud de pago de destajo',newDes],['👥','Mis destajistas',desCatalog]]);
  S.channel=sb.channel('deslist').on('postgres_changes',{event:'*',schema:'ops',table:'des_solicitud',filter:`residente_email=eq.${S.me.email}`},debounce(()=>{if(location.hash==='#des')viewDesList()},600)).subscribe();
}
function weekRange(){const mon=isoD(mondayOf(mxNow()));return[mon,addDays(mon,6)]}
function newDes(){pickObraRfp('¿De qué obra es el destajo?',async(p,r)=>{const [a,b]=weekRange();
  const {data,error}=await sb.from('des_solicitud').insert({project_uuid:p.project_uuid,rfp_uuid:r.rfp_uuid,residente_email:S.me.email,residente_nombre:S.me.nombre||S.me.email,periodo_ini:a,periodo_fin:b}).select().single();
  if(error)return toast(error.message,'err');S.desAutoAdd=data.sol_uuid;location.hash='des/'+data.sol_uuid})}
let DES=null;const _dlT={};
async function viewDes(id){
  setHeader('Destajo','',true);setBar('');$('#main').innerHTML='<div class="center"><div class="spin d"></div></div>';
  await loadDes(id);
  S.channel=sb.channel('des-'+id).on('postgres_changes',{event:'UPDATE',schema:'ops',table:'des_solicitud',filter:`sol_uuid=eq.${id}`},p=>{if(DES&&p.new.estatus!==DES.x.estatus&&!$('#ov'))loadDes(id)})
    .on('postgres_changes',{event:'INSERT',schema:'ops',table:'mod_mensaje',filter:`ref_uuid=eq.${id}`},p=>{if(p.new.de_compras)notifyUser('💬 '+(p.new.autor_nombre||'Compras'),p.new.texto);if(!$('#ov')&&document.activeElement?.tagName!=='INPUT')loadDes(id)}).subscribe();
}
async function loadDes(id){
  const [s,g,a,ev]=await Promise.all([sb.from('v_des').select('*').eq('sol_uuid',id).maybeSingle(),
    sb.from('des_grupo').select('*,d:des_uuid(*),oc:oc_uuid(oc_number,status),lineas:des_linea(*)').eq('sol_uuid',id).order('orden'),
    sb.from('des_adjunto').select('*').eq('sol_uuid',id).order('created_at'),sb.from('des_evento').select('*').eq('sol_uuid',id).order('created_at',{ascending:false}).limit(40)]);
  if(location.hash!=='#des/'+id)return;const x=s.data;if(!x){$('#main').innerHTML='<div class="empty">No se encontró.</div>';return}
  (g.data||[]).forEach(gr=>gr.lineas.sort((a,b)=>a.orden-b.orden));
  DES={x,G:g.data||[],A:a.data||[],EV:ev.data||[],MM:await loadModMsg('des',id)};drawDes();
  if(S.desAutoAdd===id&&!DES.G.length){S.desAutoAdd=null;pickDestajista()}
}
function desEditable(){return ['Borrador','Regresada'].includes(DES.x.estatus)}
function drawDes(){
  const {x,G}=DES;const ed=desEditable();const _kt=document.getElementById('mm-txt'),_keep=_kt?_kt.value:'',_kf=_kt&&document.activeElement===_kt;setHeader(x.folio,x.project_name||'',true);
  const tot=G.reduce((a,g)=>a+g.lineas.reduce((s,l)=>s+num(l.cantidad)*num(l.precio_unitario),0),0);
  $('#main').innerHTML=`<div class="nhead"><div><div class="dnum">${esc(x.folio)}</div><div class="ri-sub">${esc(x.project_name||'')} · <span class="mono">${esc(x.rfp_number||'')}</span></div>
     ${ed?'':`<div class="ri-sub">${x.periodo_ini?fDate(x.periodo_ini)+' – '+fDate(x.periodo_fin):''}</div>`}</div><div style="text-align:right;flex:none">${mchip(x.estatus)}</div></div>
   ${ed?`<div class="drange"><span class="ri-sub">Periodo</span><input class="i" type="date" id="dpi" value="${esc(x.periodo_ini||'')}"><span class="ri-sub">a</span><input class="i" type="date" id="dpf" value="${esc(x.periodo_fin||'')}"></div>`:''}
   ${x.revision_nota&&x.estatus==='Regresada'?`<div class="warn" style="margin-bottom:8px">↩ Compras la regresó: ${esc(x.revision_nota)}</div>`:''}
   <div class="minirow" style="margin:0 0 8px"><button class="abtn prim" id="ds-bell">🔔 Mensaje a Compras${DES.MM.some(k=>k.de_compras)?' ('+DES.MM.length+')':''}</button></div>
   ${G.map((g,gi)=>{const st=g.lineas.reduce((s,l)=>s+num(l.cantidad)*num(l.precio_unitario),0);return`<div class="nblk dgr" data-g="${g.grupo_uuid}" style="--bc:${BLK_COLORS[gi%BLK_COLORS.length]}">
     <div class="nblk-hd"><div style="min-width:0"><div class="nblk-obra">🔨 ${esc(g.d.nombre)}</div><div class="nblk-sub">${esc(g.d.especialidad||'')}${g.d.clabe?' · CLABE …'+esc(g.d.clabe.slice(-4)):' · sin CLABE'}${g.d.telefono?' · '+esc(g.d.telefono):''}</div></div>
       <div style="text-align:right;flex:none">${g.oc?`<div class="nblk-code">🧾 ${esc(g.oc.oc_number)}</div>`:''}${g.estatus!=='Pendiente'?mchip(g.estatus):''}${ed?'<div><button class="nb-opt" data-gopt title="Opciones">⚙</button></div>':''}</div></div>
     <div class="dl-tbl">${g.lineas.map(l=>`<div class="dl-row" data-l="${l.linea_uuid}"><input class="i" data-k="concepto" list="dl-dc" value="${esc(l.concepto==='—'?'':l.concepto)}" placeholder="Concepto" ${ed?'':'disabled'}>
        <input class="i mono" data-k="cantidad" inputmode="decimal" value="${+l.cantidad?fNum(l.cantidad):''}" placeholder="Cant." ${ed?'':'disabled'}><input class="i" data-k="unidad" list="dl-us" value="${esc(l.unidad||'')}" placeholder="Unidad" ${ed?'':'disabled'}>
        <input class="i mono" data-k="precio_unitario" inputmode="decimal" value="${+l.precio_unitario?fNum(l.precio_unitario):''}" placeholder="$ P.U." ${ed?'':'disabled'}><b class="mono dl-imp">${dlImp(l)}</b>${ed?`<button class="abtn red" data-lx>✕</button>`:''}</div>`).join('')||'<div class="ri-sub" style="padding:10px">Sin conceptos.</div>'}</div>
     ${ed?`<div class="nblk-act"><button class="btn sec" data-addl style="flex:1;min-height:42px">＋ Concepto</button></div>`:''}
     <div class="nblk-ft"><span>${g.lineas.length} concepto(s)</span><b class="mono">${fMoney(st)}</b></div></div>`}).join('')}
   <datalist id="dl-us">${UNI_SUB.map(u=>`<option value="${u}">`).join('')}</datalist><datalist id="dl-dc"></datalist>
   ${ed?'<button class="btn-add" id="dg-add">＋ Agregar destajista</button>':''}
   ${!G.length?'<div class="empty">Agrega a los destajistas que vas a pagar.</div>':''}
   <p class="stitle">Fotos / evidencia</p>${adjList(DES.A)}<div class="minirow"><button class="abtn" id="da-cam">📷 Foto</button><button class="abtn" id="da-file">📎 Archivo</button></div>
   ${modMsgHtml(DES.MM)}
   <p class="stitle">Historial</p><div class="dcard"><div class="dcard-bd"><div class="tl">${DES.EV.map(z=>`<div class="e"><div class="small">${esc(z.detalle)}</div><div class="ri-sub">${esc(z.usuario||'')} · ${fDT(z.created_at)}</div></div>`).join('')||'<span class="ri-sub">—</span>'}</div></div></div>`;
  fillConceptList();
  const m=$('#main');
{const t=document.getElementById('mm-txt');if(t&&_keep){t.value=_keep;if(_kf)t.focus()}}
  $('#ds-bell').onclick=()=>modBell('des',x.sol_uuid,x.folio,()=>loadDes(x.sol_uuid));bindModMsg('des',x.sol_uuid,()=>loadDes(x.sol_uuid));
  if(ed){
    $('#dpi').onchange=$('#dpf').onchange=async()=>{await sb.from('des_solicitud').update({periodo_ini:$('#dpi').value||null,periodo_fin:$('#dpf').value||null}).eq('sol_uuid',x.sol_uuid)};
    $('#dg-add').onclick=pickDestajista;
    m.querySelectorAll('.dgr').forEach(el=>{const g=G.find(z=>z.grupo_uuid===el.dataset.g);
      el.querySelector('[data-addl]').onclick=()=>addDesLine(g);
      el.querySelector('[data-gopt]').onclick=()=>grupoOpts(g);
      el.querySelectorAll('.dl-row').forEach(row=>{const l=g.lineas.find(z=>z.linea_uuid===row.dataset.l);
        row.querySelectorAll('[data-k]').forEach(i=>i.addEventListener('input',()=>{l[i.dataset.k]=i.value;row.querySelector('.dl-imp').textContent=dlImp(l);updDesTotals();saveDesLine(l)}));
        row.querySelector('[data-k=concepto]').addEventListener('change',()=>{const h=DES.hist?.[normT(l.concepto)];if(h&&!num(l.precio_unitario)){l.precio_unitario=h.precio_unitario;l.unidad=l.unidad||h.unidad;row.querySelector('[data-k=precio_unitario]').value=fNum(h.precio_unitario);if(!row.querySelector('[data-k=unidad]').value)row.querySelector('[data-k=unidad]').value=h.unidad||'';row.querySelector('.dl-imp').textContent=fMoney(num(l.cantidad)*num(l.precio_unitario));updDesTotals();saveDesLine(l);toast('Precio de la última vez: '+fMoney(h.precio_unitario))}});
        row.querySelector('[data-lx]').onclick=async()=>{await sb.from('des_linea').delete().eq('linea_uuid',l.linea_uuid);g.lineas=g.lineas.filter(z=>z!==l);drawDes()};
        row.querySelectorAll('input').forEach(i=>i.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();addDesLine(g)}}));
      })});
  }
  const addF=async cam=>{const fs=await pickRaw(cam,true);if(!fs.length)return;toast('Subiendo…');try{for(const f of fs){const u=await uploadMod(x.folio,f);await sb.from('des_adjunto').insert({sol_uuid:x.sol_uuid,url:u.url,path:u.path,nombre:u.nombre,mime:u.mime,bytes:u.bytes,subido_por:S.me.email})}loadDes(x.sol_uuid)}catch(e){toast(e.message,'err')}};
  $('#da-cam').onclick=()=>addF(true);$('#da-file').onclick=()=>addF(false);
  if(ed&&G.length)setBar(`<div style="flex:1;min-width:0"><div class="albl">Total a pagar</div><b class="mono" style="font-size:16px" id="dtot">${fMoney(tot)}</b></div><button class="btn" style="flex:1.4" id="d-send">Enviar a Compras</button>`);
  else if(x.estatus==='Enviada')setBar(`<button class="btn ghost" id="d-reopen">✎ Editar (aún no la revisan)</button>`);else setBar('');
  const ds=$('#d-send');if(ds)ds.onclick=sendDes;
  const ro=$('#d-reopen');if(ro)ro.onclick=async()=>{await sb.from('des_solicitud').update({estatus:'Borrador'}).eq('sol_uuid',x.sol_uuid).eq('estatus','Enviada');loadDes(x.sol_uuid)};
  setMenu([['🔔','Mensaje a Compras',()=>modBell('des',x.sol_uuid,x.folio,()=>loadDes(x.sol_uuid))],...(ed?[['＋','Agregar destajista',pickDestajista],...G.map(g=>['📝','Concepto para '+g.d.nombre.split(' ')[0],()=>addDesLine(g)]),...(G.length?[['📤','Enviar a Compras',sendDes]]:[]),['🗑','Borrar esta solicitud',delDes]]:[]),
    ...(x.estatus==='Enviada'?[['✎','Editar (aún no la revisan)',()=>$('#d-reopen')?.click()]]:[]),['👥','Mis destajistas',desCatalog],['🔨','Mis solicitudes de destajo',()=>location.hash='des']]);
}
function updDesTotals(){const t=DES.G.reduce((a,g)=>a+g.lineas.reduce((s,l)=>s+num(l.cantidad)*num(l.precio_unitario),0),0);const e=$('#dtot');if(e)e.textContent=fMoney(t);
  document.querySelectorAll('.dgr').forEach(el=>{const g=DES.G.find(z=>z.grupo_uuid===el.dataset.g);el.querySelector('.nblk-ft b').textContent=fMoney(g.lineas.reduce((s,l)=>s+num(l.cantidad)*num(l.precio_unitario),0))})}
function saveDesLine(l){clearTimeout(_dlT[l.linea_uuid]);_dlT[l.linea_uuid]=setTimeout(async()=>{delete _dlT[l.linea_uuid];
  const {error}=await sb.from('des_linea').update({concepto:(l.concepto||'').trim()||'—',unidad:l.unidad||null,cantidad:num(l.cantidad),precio_unitario:num(l.precio_unitario)}).eq('linea_uuid',l.linea_uuid);if(error)toast(error.message,'err')},600)}
async function fillConceptList(){
  if(!DES.hist){const ids=DES.G.map(g=>g.des_uuid);DES.hist={};
    const {data}=await sb.from('des_linea').select('concepto,unidad,precio_unitario,grupo:grupo_uuid!inner(des_uuid,sol:sol_uuid!inner(residente_email,created_at))').eq('grupo.sol.residente_email',S.me.email).order('linea_uuid').limit(400);
    (data||[]).forEach(l=>{if(+l.precio_unitario>0)DES.hist[normT(l.concepto)]={concepto:l.concepto,unidad:l.unidad,precio_unitario:l.precio_unitario}})}
  const dl=$('#dl-dc');if(dl)dl.innerHTML=Object.values(DES.hist).map(h=>`<option value="${esc(h.concepto)}">${fMoney(h.precio_unitario)} / ${esc(h.unidad||'')}</option>`).join('');
}
let _addingLine=false;
async function addDesLine(g){
  if(_addingLine)return;const blank=g.lineas.find(l=>!(l.concepto||'').trim()||l.concepto==='—');
  if(blank){const r=document.querySelector(`.dl-row[data-l="${blank.linea_uuid}"] input`);if(r){r.focus();r.scrollIntoView({block:'center',behavior:'smooth'})}return}
  _addingLine=true;setTimeout(()=>_addingLine=false,800);
  for(let k=0;k<20&&Object.keys(_dlT).length;k++)await new Promise(r=>setTimeout(r,150));
  const last=g.lineas[g.lineas.length-1];
  const {data,error}=await sb.from('des_linea').insert({grupo_uuid:g.grupo_uuid,orden:(last?.orden||0)+1,concepto:'—',unidad:last?.unidad||'m2',cantidad:0,precio_unitario:0}).select().single();
  if(error)return toast(error.message,'err');data.concepto='';g.lineas.push(data);drawDes();
  const r=document.querySelector(`.dl-row[data-l="${data.linea_uuid}"] input`);if(r){r.focus();r.scrollIntoView({block:'center',behavior:'smooth'})}
}
async function pickDestajista(){
  const {data}=await sb.from('des_destajista').select('*').eq('estatus','Activo').order('nombre').limit(1000);const T=data||[];const used=new Set(DES.G.map(g=>g.des_uuid));
  sheet(`<h3>Agregar destajista</h3><div class="sbox" style="margin-bottom:8px">${ICO_SEARCH}<input class="i" id="qd" placeholder="Buscar destajista"></div>
   <button class="btn sec block" id="nd" style="margin-bottom:8px">＋ Dar de alta un destajista nuevo</button><div id="ndf"></div><div id="dl" style="max-height:48vh;overflow:auto"></div>`,o=>{
    const draw=()=>{const q=normT(o.querySelector('#qd').value);o.querySelector('#dl').innerHTML=T.filter(t=>!used.has(t.des_uuid)&&(!q||normT(t.nombre+' '+(t.especialidad||'')).includes(q))).map(t=>`<div class="pick" data-d="${t.des_uuid}"><div style="flex:1"><b>${esc(t.nombre)}</b><div class="ri-sub">${esc(t.especialidad||'')}${t.telefono?' · '+esc(t.telefono):''}${t.clabe?'':' · ⚠ sin CLABE'}</div></div></div>`).join('')||'<div class="empty">Sin resultados. Dalo de alta arriba.</div>';
      o.querySelectorAll('[data-d]').forEach(x=>x.onclick=()=>addGrupo(x.dataset.d))};
    o.querySelector('#qd').oninput=debounce(draw,150);draw();
    o.querySelector('#nd').onclick=()=>desForm(o.querySelector('#ndf'),null,d=>addGrupo(d.des_uuid));
  });
}
function desForm(box,d,done){
  if(box.innerHTML&&!d){box.innerHTML='';return}
  box.innerHTML=`<div class="dcard" style="margin-bottom:10px"><div class="dcard-bd">
   <span class="lbl" style="margin-top:0">Nombre completo *</span><input class="i" id="dn" value="${esc(d?.nombre||'')}">
   <div class="grid2"><div><span class="lbl">Teléfono</span><input class="i mono" id="dt" inputmode="tel" value="${esc(d?.telefono||'')}"></div><div><span class="lbl">Especialidad</span><input class="i" id="de" value="${esc(d?.especialidad||'')}" placeholder="Ej. Albañil, yesero"></div></div>
   <span class="lbl">Para el pago (opcional)</span><div class="grid2"><input class="i" id="db" value="${esc(d?.banco||'')}" placeholder="Banco"><input class="i mono" id="dc" inputmode="numeric" maxlength="18" value="${esc(d?.clabe||'')}" placeholder="CLABE (18 dígitos)"></div>
   <input class="i mono" id="dr" value="${esc(d?.rfc||'')}" placeholder="RFC (si factura)" style="margin-top:6px">
   <button class="btn block" id="dok" style="margin-top:10px">${d?'Guardar':'Guardar y agregar'}</button></div></div>`;
  box.querySelector('#dn').focus();
  box.querySelector('#dok').onclick=async e=>{const nombre=box.querySelector('#dn').value.trim().replace(/\s+/g,' ');if(nombre.length<4)return toast('Escribe el nombre completo','err');
    const clabe=box.querySelector('#dc').value.replace(/\D/g,'');if(clabe&&clabe.length!==18)return toast('La CLABE debe tener 18 dígitos','err');
    const row={nombre,telefono:box.querySelector('#dt').value.trim()||null,especialidad:box.querySelector('#de').value.trim()||null,banco:box.querySelector('#db').value.trim()||null,clabe:clabe||null,rfc:box.querySelector('#dr').value.trim().toUpperCase()||null,updated_at:new Date().toISOString()};
    e.target.disabled=true;
    const res=d?await sb.from('des_destajista').update(row).eq('des_uuid',d.des_uuid).select().single():await sb.from('des_destajista').insert({...row,creado_por:S.me.nombre||S.me.email}).select().single();
    e.target.disabled=false;if(res.error)return toast(/des_destajista_nombre_uq|duplicate/.test(res.error.message)?'Ya existe un destajista con ese nombre: búscalo en la lista':res.error.message,'err');
    toast(d?'Guardado':'Alta lista: '+res.data.nombre,'ok');done(res.data)};
}
async function addGrupo(des_uuid){
  const {data,error}=await sb.from('des_grupo').insert({sol_uuid:DES.x.sol_uuid,des_uuid,orden:DES.G.length+1}).select('*,d:des_uuid(*),oc:oc_uuid(oc_number,status)').single();
  if(error)return toast(error.message,'err');data.lineas=[];DES.G.push(data);closeSheet();await addDesLine(data);
}
function grupoOpts(g){
  sheet(`<h3>🔨 ${esc(g.d.nombre)}</h3><div id="gf"></div><button class="btn red block" id="gdel" style="margin-top:8px">Quitar de esta solicitud</button>`,o=>{
    desForm(o.querySelector('#gf'),g.d,d=>{g.d=d;closeSheet();drawDes()});
    o.querySelector('#gdel').onclick=async e=>{if(!confirmInline(e.target))return;await sb.from('des_grupo').delete().eq('grupo_uuid',g.grupo_uuid);DES.G=DES.G.filter(z=>z!==g);closeSheet();drawDes()}});
}
async function sendDes(){
  for(let k=0;k<20&&Object.keys(_dlT).length;k++)await new Promise(r=>setTimeout(r,150));
  // los renglones vacíos se quitan solos
  const junk=DES.G.flatMap(g=>g.lineas.filter(l=>(!(l.concepto||'').trim()||l.concepto==='—')&&!(num(l.cantidad)*num(l.precio_unitario)>0)));
  if(junk.length){await sb.from('des_linea').delete().in('linea_uuid',junk.map(l=>l.linea_uuid));DES.G.forEach(g=>g.lineas=g.lineas.filter(l=>!junk.includes(l)))}
  const noDesc=DES.G.flatMap(g=>g.lineas.filter(l=>!(l.concepto||'').trim()||l.concepto==='—').map(l=>g.d.nombre));if(noDesc.length){drawDes();return toast('Escribe qué trabajo es en los conceptos de: '+[...new Set(noDesc)].join(', '),'err')}
  const half=DES.G.flatMap(g=>g.lineas.filter(l=>!(num(l.cantidad)>0&&num(l.precio_unitario)>0)).map(l=>g.d.nombre+': '+l.concepto));if(half.length){drawDes();return toast('Falta cantidad o precio en '+half.slice(0,3).join(' · '),'err')}
  const emptyG=DES.G.filter(g=>!g.lineas.length);if(emptyG.length){drawDes();return toast('Sin conceptos: '+emptyG.map(g=>g.d.nombre).join(', ')+'. Agrégalos o quítalos (⚙).','err')}
  const b=$('#d-send');if(b){b.disabled=true;b.innerHTML='<div class="spin"></div> Enviando…'}
  const {error}=await sb.rpc('des_enviar',{p_sol:DES.x.sol_uuid});
  if(error){if(b){b.disabled=false;b.textContent='Enviar a Compras'}return toast(error.message,'err')}
  toast('Solicitud enviada a Compras','ok');loadDes(DES.x.sol_uuid);
}
async function delDes(){if(!confirm('¿Borrar esta solicitud de destajo?'))return;const {error}=await sb.from('des_solicitud').delete().eq('sol_uuid',DES.x.sol_uuid);if(error)return toast(error.message,'err');location.hash='des'}
async function desCatalog(){
  const {data}=await sb.from('des_destajista').select('*').order('nombre').limit(1000);const T=data||[];
  sheet(`<h3>👥 Destajistas</h3><div class="sbox" style="margin-bottom:8px">${ICO_SEARCH}<input class="i" id="qc" placeholder="Buscar"></div><div id="cf"></div><div id="cl" style="max-height:56vh;overflow:auto"></div>`,o=>{
    const draw=()=>{const q=normT(o.querySelector('#qc').value);o.querySelector('#cl').innerHTML=T.filter(t=>!q||normT(t.nombre).includes(q)).map(t=>`<div class="pick" data-d="${t.des_uuid}"><div style="flex:1"><b>${esc(t.nombre)}</b>${t.estatus==='Baja'?' <span class="bdg b-can">Baja</span>':''}<div class="ri-sub">${esc(t.especialidad||'')}${t.telefono?' · '+esc(t.telefono):''}${t.clabe?' · CLABE …'+esc(t.clabe.slice(-4)):' · sin CLABE'}</div></div><span class="mut">✎</span></div>`).join('')||'<div class="empty">Aún no hay destajistas.</div>';
      o.querySelectorAll('[data-d]').forEach(x=>x.onclick=()=>{const d=T.find(t=>t.des_uuid===x.dataset.d);desForm(o.querySelector('#cf'),d,nd=>{Object.assign(d,nd);o.querySelector('#cf').innerHTML='';draw()});o.querySelector('#cf').scrollIntoView({behavior:'smooth'})})};
    o.querySelector('#qc').oninput=debounce(draw,150);draw()});
}
