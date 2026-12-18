/* ===== 📸 Fotos de obra en Compras (mismo feed que los residentes) ===== */
const FC={posts:[],filt:'todas',ch:null,ft:null,cc:{},cmOpen:null};
const FRASES_C=['Comparte con el equipo lo que se logró esta semana 💪','Una foto vale más que mil reportes 😉','El buen trabajo se reconoce: dale ❤ a las obras 👷','Sube la foto de la entrega que llegó a tiempo 🚚','Cada avance cuenta. ¡Que se vea! 🏗','Inspira al equipo con lo que pasa en obra ✨'];
const fraseC=k=>FRASES_C[(Math.floor(Date.now()/864e5)+(k||0))%FRASES_C.length];
const agoC=iso=>{const m=Math.round((Date.now()-new Date(iso))/6e4);if(m<1)return'ahora';if(m<60)return'hace '+m+' min';const h=Math.round(m/60);if(h<24)return'hace '+h+' h';const d=Math.round(h/24);return d<7?'hace '+d+' d':new Date(iso).toLocaleDateString('es-MX',{day:'2-digit',month:'short',year:'2-digit'})};
const seenKC=()=>'ghc-fotc-seen-'+S.me.email;
const seenC=()=>{try{return new Set(JSON.parse(localStorage.getItem(seenKC())||'[]'))}catch(e){return new Set()}};
const markSeenC=ids=>{const s=seenC();ids.forEach(i=>s.add(i));try{localStorage.setItem(seenKC(),JSON.stringify([...s].slice(-800)))}catch(e){}};
function avBig(email,nombre,foto){const f=foto||(S.fotos&&S.fotos[email]);const ini=((nombre||email||'?').trim().split(/\s+/).slice(0,2).map(w=>w[0]).join('')||'?').toUpperCase();
  return f?`<span class="avb" style="background-image:url('${esc(f)}')"></span>`:`<span class="avb ini">${esc(ini)}</span>`}

async function loadFotosC(){
  const [{data,error},uu]=await Promise.all([sb.from('v_obra_post').select('*').order('created_at',{ascending:false}).limit(400),FC.users?{data:FC.users}:sb.from('usuario_app').select('email,nombre,foto_url,rol').eq('activo',true).order('nombre')]);
  FC.users=uu.data||[];
  if(error){$('#R').innerHTML=`<div class="empty-r"><h2>${esc(error.message)}</h2></div>`;return}
  FC.posts=(data||[]).map(p=>({...p,autor_foto:(S.fotos&&S.fotos[p.autor_email])||p.autor_foto,like_emails:p.like_emails||[]}));
  await loadCmtCount();
  drawFotosC();
  if(!FC.ch)FC.ch=sb.channel('fotos-c').on('postgres_changes',{event:'INSERT',schema:'ops',table:'obra_post'},p=>{if(p.new.autor_email!==S.me.email)toast('📸 '+(p.new.autor_nombre||'Alguien')+' subió una foto','ok');reloadFC()})
    .on('postgres_changes',{event:'DELETE',schema:'ops',table:'obra_post'},()=>reloadFC())
    .on('postgres_changes',{event:'*',schema:'ops',table:'obra_post_comentario'},p=>{const n=p.new||{},o=p.old||{};const id=n.post_uuid||o.post_uuid;
      if(p.eventType==='INSERT'){FC.cc[id]=(FC.cc[id]||0)+1;const post=FC.posts.find(x=>x.post_uuid===id);if(n.autor_email!==S.me.email&&post&&post.autor_email===S.me.email)toast('💬 '+(n.autor_nombre||'Alguien')+' comentó tu foto: '+String(n.texto||'').slice(0,60),'ok')}
      else if(p.eventType==='DELETE'&&id)FC.cc[id]=Math.max(0,(FC.cc[id]||1)-1);
      const x=FC.posts.find(q=>q.post_uuid===id);if(x)refreshPostC(x);if(FC.cmOpen===id)drawCmts(id)})
    .on('postgres_changes',{event:'*',schema:'ops',table:'obra_post_like'},async p=>{const id=(p.new&&p.new.post_uuid)||(p.old&&p.old.post_uuid);const em=(p.new&&p.new.email)||(p.old&&p.old.email);if(!id||em===S.me.email||S.mode!=='fot')return;
      const {data}=await sb.from('v_obra_post').select('post_uuid,likes,like_emails').eq('post_uuid',id).maybeSingle();const x=FC.posts.find(q=>q.post_uuid===id);if(data&&x){x.likes=data.likes;x.like_emails=data.like_emails||[];refreshPostC(x)}}).subscribe();
}
const reloadFC=debounce(()=>{if(S.mode==='fot'&&!$('#storyc'))loadFotosC()},800);
const left24C=iso=>{const h=Math.max(0,(new Date(iso)-Date.now())/36e5);return h>=1?'se borra en '+Math.round(h)+' h':'se borra en '+Math.max(1,Math.round(h*60))+' min'};
function drawFotosC(){
  if(S.mode!=='fot')return;
  const seen=seenC(),by={};
  FC.posts.filter(p=>p.es_historia).forEach(p=>{(by[p.autor_email]=by[p.autor_email]||[]).push(p)});
  const nameOf=e=>(FC.users.find(u=>u.email===e)||{}).nombre;
  const withSt=Object.entries(by).map(([e,L])=>({email:e,nombre:L[0].autor_nombre||nameOf(e),foto:L[0].autor_foto,L:L.slice().reverse(),unseen:L.some(p=>!seen.has(p.post_uuid))}));
  const mine=withSt.find(a=>a.email===S.me.email);const others=withSt.filter(a=>a.email!==S.me.email).sort((a,b)=>(b.unseen-a.unseen)||(new Date(b.L[b.L.length-1].created_at)-new Date(a.L[a.L.length-1].created_at)));
  const has=new Set(withSt.map(a=>a.email));const rest=FC.users.filter(u=>u.email!==S.me.email&&!has.has(u.email));
  FC.authors=[...(mine?[mine]:[]),...others];
  $('#fsrch').innerHTML=`<button class="motiva-c" id="fc-new"><span id="fc-fr">${esc(fraseC())}</span><b>📸 Subir foto</b></button>
   <div class="chips" style="margin:10px 0">${[['todas','Publicaciones'],['mias','Mías'],['top','❤ Más gustadas']].map(([k,l])=>`<span class="chip ${FC.filt===k?'on':''}" data-f="${k}">${l}</span>`).join('')}</div>
   <div class="mut" style="font-size:11px;line-height:1.5">⏱ <b>Historias</b>: se borran solas en 24 h y se ven en los círculos.<br>📌 <b>Publicaciones</b>: se quedan en el muro.</div>`;
  $('#fc-new').onclick=()=>newPostC();
  document.querySelectorAll('#fsrch [data-f]').forEach(c=>c.onclick=()=>{FC.filt=c.dataset.f;drawFotosC()});
  clearInterval(FC.ft);let k=0;FC.ft=setInterval(()=>{const t=$('#fc-fr');if(!t||S.mode!=='fot'){clearInterval(FC.ft);return}k++;t.style.opacity=0;setTimeout(()=>{t.textContent=fraseC(k);t.style.opacity=1},300)},7000);
  const posts=FC.posts.filter(p=>!p.es_historia);
  let list=FC.filt==='mias'?posts.filter(p=>p.autor_email===S.me.email):posts.slice();if(FC.filt==='top')list.sort((a,b)=>b.likes-a.likes||new Date(b.created_at)-new Date(a.created_at));
  $('#lcount').textContent=list.length+' publicaciones · '+withSt.reduce((n,a)=>n+a.L.length,0)+' historias';
  const first=n=>esc(((n||'').split(' ')[0])||'—');
  $('#R').innerHTML=`<div class="detail"><div class="stories-c">
     <div class="st-w"><button class="st-c ${mine?(mine.unseen?'new':'own'):''}" id="fc-mine">${avBig(S.me.email,myName(),S.me.foto_url)}<small>Tu historia</small></button><button class="st-add" id="fc-add" title="Subir historia">＋</button></div>
     ${others.map((a,i)=>`<button class="st-c ${a.unseen?'new':'seen'}" data-a="${(mine?1:0)+i}">${avBig(a.email,a.nombre,a.foto)}<small>${first(a.nombre)}</small></button>`).join('')}
     ${rest.map(u=>`<button class="st-c none" data-none="${esc(u.nombre||u.email)}">${avBig(u.email,u.nombre,u.foto_url)}<small>${first(u.nombre)}</small></button>`).join('')}</div>
    <div class="feed-c">${list.length?list.slice(0,150).map(postHtmlC).join(''):'<div class="empty-r" style="grid-column:1/-1"><h2>Aún no hay publicaciones</h2></div>'}</div></div>`;
  $('#fc-add').onclick=()=>newPostC('historia');$('#fc-mine').onclick=()=>mine?openStoryC(0):newPostC('historia');
  $('#R').querySelectorAll('[data-a]').forEach(b=>b.onclick=()=>openStoryC(+b.dataset.a));
  $('#R').querySelectorAll('[data-none]').forEach(b=>b.onclick=()=>toast(b.dataset.none.split(' ')[0]+' aún no sube historia hoy'));
  bindPostsC($('#R'));
}
function postHtmlC(p){const liked=p.like_emails.includes(S.me.email);return`<div class="post" data-p="${p.post_uuid}">
  <div class="post-hd">${avBig(p.autor_email,p.autor_nombre,p.autor_foto)}<div style="min-width:0;flex:1"><b style="font-size:12px">${esc(p.autor_nombre||p.autor_email)}</b><div class="mut" style="font-size:10.5px">${agoC(p.created_at)}</div></div>${p.autor_email===S.me.email?'<button class="abtn red" data-del title="Borrar">🗑</button>':''}</div>
  <div class="post-img"><img src="${esc(p.foto_url)}" loading="lazy" decoding="async" alt=""><span class="heart-pop">❤</span></div>
  <div class="post-ft"><button class="like ${liked?'on':''}" data-like>${liked?'❤':'♡'} <b>${p.likes}</b></button><button class="like" data-cm title="Comentarios">💬 <b>${FC.cc[p.post_uuid]||0}</b></button>${p.texto?`<span style="flex:1;min-width:0;font-size:12px">${esc(p.texto)}</span>`:''}</div></div>`}
function bindPostsC(root){root.querySelectorAll('.post').forEach(el=>{const p=FC.posts.find(x=>x.post_uuid===el.dataset.p);if(!p)return;
  el.querySelector('[data-like]').onclick=()=>toggleLikeC(p);
  el.querySelector('[data-cm]').onclick=()=>openCmts(p);
  el.querySelector('.post-img').ondblclick=()=>{if(!p.like_emails.includes(S.me.email))toggleLikeC(p);const h=el.querySelector('.heart-pop');h.classList.remove('go');void h.offsetWidth;h.classList.add('go')};
  el.querySelector('.post-img').onclick=e=>{if(e.detail===1)setTimeout(()=>{if(e.detail===1&&!el.querySelector('.heart-pop.go'))window.open(p.foto_url,'_blank')},280)};
  const d=el.querySelector('[data-del]');if(d)d.onclick=async()=>{if(!await ask({title:'¿Borrar esta foto?',ok:'Borrar',danger:true}))return;const {error}=await sb.from('obra_post').delete().eq('post_uuid',p.post_uuid);if(error)return toast(error.message,'err');FC.posts=FC.posts.filter(x=>x!==p);drawFotosC();toast('Foto borrada')}})}
function refreshPostC(p){const el=document.querySelector(`#R .post[data-p="${p.post_uuid}"]`);if(el){const t=document.createElement('div');t.innerHTML=postHtmlC(p);el.replaceWith(t.firstChild);bindPostsC(document.querySelector(`#R .post[data-p="${p.post_uuid}"]`).parentElement)}
  const sl=document.querySelector('#storyc [data-slike]');if(sl&&sl.dataset.p===p.post_uuid){const on=p.like_emails.includes(S.me.email);sl.classList.toggle('on',on);sl.innerHTML=(on?'❤':'♡')+' '+p.likes}}
async function toggleLikeC(p){const on=p.like_emails.includes(S.me.email);
  if(on){p.like_emails=p.like_emails.filter(e=>e!==S.me.email);p.likes--}else{p.like_emails=[...p.like_emails,S.me.email];p.likes++}refreshPostC(p);
  const {error}=on?await sb.from('obra_post_like').delete().eq('post_uuid',p.post_uuid).eq('email',S.me.email):await sb.from('obra_post_like').upsert({post_uuid:p.post_uuid,email:S.me.email,nombre:myName()});if(error)toast(error.message,'err')}
async function compressC(f,max){const bmp=await createImageBitmap(f);const k=Math.min(1,max/Math.max(bmp.width,bmp.height));const c=document.createElement('canvas');c.width=Math.round(bmp.width*k);c.height=Math.round(bmp.height*k);c.getContext('2d').drawImage(bmp,0,0,c.width,c.height);return await new Promise(r=>c.toBlob(r,'image/jpeg',0.75))}
async function newPostC(modo){
  const inp=document.createElement('input');inp.type='file';inp.accept='image/*';inp.multiple=true;
  inp.onchange=()=>{const fs=[...inp.files].slice(0,10);if(!fs.length)return;
    modal(`<div class="modal-title">📸 ${fs.length>1?fs.length+' fotos':'Tu foto'}</div><div class="modal-sub">${esc(fraseC(Math.floor(Math.random()*6)))}</div>
     <div id="np-th" style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px"></div>
     <div class="fg"><input id="np-t" maxlength="200" placeholder="Escribe algo (opcional)"></div>
     <div class="pub2c"><button class="bsub ${modo==='post'?'alt2':''}" id="np-h"><b>⏱ Historia</b><small>Se borra en 24 h</small></button><button class="bsub ${modo==='post'?'':'alt2'}" id="np-p"><b>📌 Publicación</b><small>Se queda en el muro</small></button></div>
     <div class="modal-footer"><button class="bcancel" id="np-x">Cancelar</button></div>`,m=>{
      fs.forEach(f=>m.querySelector('#np-th').insertAdjacentHTML('beforeend',`<div style="width:64px;height:64px;border-radius:8px;background:#eee url('${URL.createObjectURL(f)}') center/cover"></div>`));
      m.querySelector('#np-x').onclick=()=>m.remove();
      const bh=m.querySelector('#np-h'),bp=m.querySelector('#np-p');
      const pub=async(hist,b)=>{bh.disabled=bp.disabled=true;const texto=m.querySelector('#np-t').value.trim()||null;const exp=hist?new Date(Date.now()+864e5).toISOString():null;
        try{let k=0;for(const f of fs){k++;b.textContent=`Subiendo ${k}/${fs.length}…`;const blob=await compressC(f,1600);
            const path=`fotos-obra/${new Date().toISOString().slice(0,7)}/${S.me.email.replace(/[^a-z0-9]/gi,'_')}_${Date.now()}_${k}.jpg`;
            const up=await sb.storage.from('requisiciones').upload(path,blob,{contentType:'image/jpeg'});if(up.error)throw up.error;
            const url=sb.storage.from('requisiciones').getPublicUrl(path).data.publicUrl;
            const {error}=await sb.from('obra_post').insert({autor_email:S.me.email,autor_nombre:myName(),foto_url:url,path,texto,expira_at:exp});if(error)throw error}
          m.remove();toast(hist?'¡Historia publicada! Se borra en 24 h':'¡Publicación lista!','ok');loadFotosC()}catch(err){bh.disabled=bp.disabled=false;b.textContent='Reintentar';toast(err.message||'No se pudo subir','err')}};
      bh.onclick=()=>pub(true,bh);bp.onclick=()=>pub(false,bp);
    })};
  inp.click();
}
function openStoryC(ai){
  const authors=FC.authors;let a=ai,i=0,timer=null,start=0,paused=false,elapsed=0;const DUR=5000;
  const ov=document.createElement('div');ov.id='storyc';ov.className='story';document.body.appendChild(ov);
  const close=()=>{clearInterval(timer);ov.remove();drawFotosC()};
  const show=()=>{const A=authors[a];if(!A)return close();const p=A.L[i];markSeenC([p.post_uuid]);const liked=p.like_emails.includes(S.me.email);
    ov.innerHTML=`<div class="sb-bars">${A.L.map((x,k)=>`<i><b style="width:${k<i?100:0}%"></b></i>`).join('')}</div>
     <div class="sb-hd">${avBig(A.email,A.nombre,A.foto)}<div style="flex:1;min-width:0"><b>${esc(p.autor_email===S.me.email?'Tu historia':(A.nombre||A.email))}</b><div class="sb-sub">${agoC(p.created_at)} · ${left24C(p.expira_at)}</div></div>${p.autor_email===S.me.email?'<button class="sb-x" data-sdel title="Borrar">🗑</button>':''}<button class="sb-x" data-sx>✕</button></div>
     <div class="sb-img" style="background-image:url('${esc(p.foto_url)}')"><span class="heart-pop">❤</span></div>
     <div class="sb-nav"><div data-nv="-1"></div><div data-nv="1"></div></div>
     <div class="sb-ft">${p.texto?`<div class="sb-txt">${esc(p.texto)}</div>`:''}<button class="sb-like ${liked?'on':''}" data-slike data-p="${p.post_uuid}">${liked?'❤':'♡'} ${p.likes}</button><button class="sb-like" data-scm>💬 ${FC.cc[p.post_uuid]||0}</button></div>`;
    ov.querySelector('[data-sx]').onclick=close;const sd=ov.querySelector('[data-sdel]');if(sd)sd.onclick=async e=>{e.stopPropagation();paused=true;if(!confirm('¿Borrar esta historia?')){paused=false;start=Date.now();return}
      const {error}=await sb.from('obra_post').delete().eq('post_uuid',p.post_uuid);if(error)return toast(error.message,'err');FC.posts=FC.posts.filter(x=>x!==p);A.L.splice(i,1);if(!A.L.length)return close();if(i>=A.L.length)i=A.L.length-1;paused=false;show()};
    ov.querySelector('[data-slike]').onclick=e=>{e.stopPropagation();toggleLikeC(p)};
    ov.querySelector('[data-scm]').onclick=e=>{e.stopPropagation();paused=true;elapsed+=Date.now()-start;openCmts(p,()=>{paused=false;start=Date.now();show()})};
    ov.querySelectorAll('[data-nv]').forEach(z=>{z.onclick=()=>step(+z.dataset.nv);z.ondblclick=()=>{if(!p.like_emails.includes(S.me.email))toggleLikeC(p);const h=ov.querySelector('.heart-pop');h.classList.remove('go');void h.offsetWidth;h.classList.add('go')}});
    elapsed=0;start=Date.now()};
  const step=d=>{const A=authors[a];i+=d;if(i<0){a--;if(a<0){a=0;i=0}else i=authors[a].L.length-1}else if(i>=A.L.length){a++;i=0}if(a>=authors.length)return close();show()};
  ov.addEventListener('mousedown',()=>{paused=true;elapsed+=Date.now()-start});ov.addEventListener('mouseup',()=>{paused=false;start=Date.now()});
  document.addEventListener('keydown',function k(e){if(!document.body.contains(ov))return document.removeEventListener('keydown',k);if(e.key==='Escape')close();if(e.key==='ArrowRight')step(1);if(e.key==='ArrowLeft')step(-1)});
  timer=setInterval(()=>{if(paused)return;const t=elapsed+(Date.now()-start);const bar=ov.querySelectorAll('.sb-bars b')[i];if(bar)bar.style.width=Math.min(100,t/DUR*100)+'%';if(t>=DUR)step(1)},80);
  show();
}

/* v5.0 comentarios en fotos */
async function loadCmtCount(){const ids=FC.posts.map(p=>p.post_uuid);FC.cc={};if(!ids.length)return;
  for(let i=0;i<ids.length;i+=150){const {data}=await sb.from('obra_post_comentario').select('post_uuid').in('post_uuid',ids.slice(i,i+150));(data||[]).forEach(r=>FC.cc[r.post_uuid]=(FC.cc[r.post_uuid]||0)+1)}}
function openCmts(p,onClose){FC.cmOpen=p.post_uuid;
  const b=modal(`<div class="cm-hd">${avBig(p.autor_email,p.autor_nombre,p.autor_foto)}<div style="flex:1;min-width:0"><b>${esc(p.autor_nombre||p.autor_email)}</b><div class="mut" style="font-size:11px">${esc(p.texto||'')}</div></div><button class="cm-x" id="cm-x">✕</button></div>
    <div class="cm-list" id="cm-list"><div class="lempty"><span class="spin"></span></div></div>
    <form class="cm-in" id="cm-f"><input id="cm-t" placeholder="Escribe un comentario…" maxlength="500" autocomplete="off"><button class="bsub" id="cm-s">Enviar</button></form>`,bx=>{bx.classList.add('cm-ov')});
  const close=()=>{FC.cmOpen=null;b.remove();onClose&&onClose()};
  b.onclick=e=>{if(e.target===b)close()};b.querySelector('#cm-x').onclick=close;
  b.querySelector('#cm-f').onsubmit=async e=>{e.preventDefault();const t=b.querySelector('#cm-t'),v=t.value.trim();if(!v)return;const btn=b.querySelector('#cm-s');btn.disabled=true;
    const {error}=await sb.from('obra_post_comentario').insert({post_uuid:p.post_uuid,autor_email:S.me.email,autor_nombre:myName(),texto:v});btn.disabled=false;
    if(error)return toast(error.message,'err');t.value='';drawCmts(p.post_uuid)};
  drawCmts(p.post_uuid);setTimeout(()=>{const t=b.querySelector('#cm-t');if(t&&window.innerWidth>700)t.focus()},50)}
async function drawCmts(id){const L=document.getElementById('cm-list');if(!L)return;
  const {data,error}=await sb.from('obra_post_comentario').select('*').eq('post_uuid',id).order('created_at');if(error){L.innerHTML=`<div class="lempty">${esc(error.message)}</div>`;return}
  FC.cc[id]=(data||[]).length;const x=FC.posts.find(q=>q.post_uuid===id);if(x)refreshPostC(x);
  L.innerHTML=(data||[]).map(c=>`<div class="cm">${avBig(c.autor_email,c.autor_nombre,S.fotos&&S.fotos[c.autor_email])}<div class="cm-b"><div><b>${esc(c.autor_nombre||c.autor_email)}</b> <span class="mut">${agoC(c.created_at)}</span>${c.autor_email===S.me.email?` <button class="cm-del" data-cd="${c.id}" title="Borrar">Borrar</button>`:''}</div><div class="cm-tx">${esc(c.texto)}</div></div></div>`).join('')||'<div class="lempty">Sé el primero en comentar 👷</div>';
  L.scrollTop=L.scrollHeight;
  L.querySelectorAll('[data-cd]').forEach(bt=>bt.onclick=async()=>{const {error}=await sb.from('obra_post_comentario').delete().eq('id',bt.dataset.cd);if(error)return toast(error.message,'err');drawCmts(id)})}
(function(){const st=document.createElement('style');st.textContent=`
.cm-ov .modal-box{max-width:460px;width:94vw;padding:0!important;display:flex;flex-direction:column;max-height:82vh;overflow:hidden}
.cm-hd{display:flex;gap:10px;align-items:center;padding:12px 14px;border-bottom:1px solid var(--bdr)}
.cm-x{background:none;border:none;font-size:16px;cursor:pointer;color:var(--mut);padding:4px 6px}
.cm-list{flex:1;overflow-y:auto;padding:10px 14px;min-height:120px}
.cm{display:flex;gap:9px;margin-bottom:12px;font-size:12.5px}.cm .mut{font-size:10.5px}
.cm-b{flex:1;min-width:0;background:var(--s2);border-radius:10px;padding:7px 10px}.cm-tx{white-space:pre-wrap;word-break:break-word;margin-top:2px}
.cm-del{background:none;border:none;color:var(--red);font-size:10.5px;cursor:pointer;padding:0 2px}
.cm-in{display:flex;gap:6px;padding:10px 14px;border-top:1px solid var(--bdr)}
.cm-in input{flex:1;padding:10px 12px;border:1.5px solid var(--bdr);border-radius:20px;font-size:14px;font-family:var(--sans);outline:none}.cm-in input:focus{border-color:var(--acc)}
.cm-in .bsub{border-radius:20px}
.story .modal-ov,.cm-ov{z-index:1200!important}`;document.head.appendChild(st)})();
