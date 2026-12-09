/* ===== 📸 Fotos de obra: estados tipo WhatsApp + feed con likes ===== */
let FOT={posts:[],filt:'todas'};
const FRASES=[
  'Comparte con tus compañeros lo que lograste esta semana 💪',
  '¿Terminaste algo de lo que te sientas orgulloso? ¡Que se vea! 🏗',
  'Un colado, un muro, una fachada… cada avance cuenta. Súbelo 📸',
  'Tu obra también inspira a otros residentes. Compártela ✨',
  'El antes y el después siempre impresiona. ¿Tienes uno? 🔁',
  'Presume a tu cuadrilla: el buen trabajo se reconoce 👷',
  'Una foto vale más que mil reportes 😉',
  'Hoy se avanzó. Que tus compañeros lo vean 🚀',
  '¿Resolviste algo difícil en obra? Cuéntalo con una foto 🧠',
  'Las obras bien hechas merecen un ❤. Sube la tuya',
  'Detalles limpios, trabajo de calidad. Enséñalo 🔍',
  'Cierra la semana compartiendo tu mejor foto de obra 📅'];
const IDEAS=['Ej. Terminamos el colado de la losa nivel 3','Ej. Así quedó la fachada después de la limpieza','Ej. Mi cuadrilla terminó la tablaroca antes de tiempo','Ej. Antes y después del cuarto de máquinas','Ej. Primera prueba hidrostática sin fugas'];
const frase=(k=0)=>FRASES[(Math.floor(Date.now()/864e5)+k)%FRASES.length];
let _fraseT=null;
const SEENK=()=>'ghc-fot-seen-'+(S.me?.email||'');
const seenSet=()=>{try{return new Set(JSON.parse(localStorage.getItem(SEENK())||'[]'))}catch(e){return new Set()}};
const markSeen=ids=>{const s=seenSet();ids.forEach(i=>s.add(i));try{localStorage.setItem(SEENK(),JSON.stringify([...s].slice(-800)))}catch(e){}};
const ago=iso=>{const m=Math.round((Date.now()-new Date(iso))/6e4);if(m<1)return'ahora';if(m<60)return'hace '+m+' min';const h=Math.round(m/60);if(h<24)return'hace '+h+' h';const d=Math.round(h/24);return d<7?'hace '+d+' d':fDate(iso)};

const left24=iso=>{const h=Math.max(0,(new Date(iso)-Date.now())/36e5);return h>=1?'se borra en '+Math.round(h)+' h':'se borra en '+Math.max(1,Math.round(h*60))+' min'};
async function viewFotos(){
  setHeader('Fotos de obra','GHC · Residentes',false);setBar('');
  const m=$('#main');m.innerHTML=navSeg('fot')+'<div class="center"><div class="spin d"></div></div>';
  await loadFotos();
  setMenu([['⏱','Subir historia (24 h)',()=>newPost('historia')],['📌','Subir publicación',()=>newPost('post')],['🙋','Ver solo mis publicaciones',()=>{FOT.filt='mias';drawFotos()}],['❤','Lo más gustado',()=>{FOT.filt='top';drawFotos()}]]);
  S.channel=sb.channel('fotos')
    .on('postgres_changes',{event:'INSERT',schema:'ops',table:'obra_post'},p=>{if(p.new.autor_email!==S.me.email)toast('📸 '+(p.new.autor_nombre||'Alguien')+(p.new.expira_at?' subió una historia':' subió una foto'),'ok');reloadFotosD()})
    .on('postgres_changes',{event:'*',schema:'ops',table:'obra_post_like'},async p=>{const id=(p.new&&p.new.post_uuid)||(p.old&&p.old.post_uuid);const em=(p.new&&p.new.email)||(p.old&&p.old.email);if(!id||em===S.me.email)return;
      const {data}=await sb.from('v_obra_post').select('post_uuid,likes,like_emails').eq('post_uuid',id).maybeSingle();const x=FOT.posts.find(q=>q.post_uuid===id);if(data&&x){x.likes=data.likes;x.like_emails=data.like_emails||[];refreshPost(x)}})
    .on('postgres_changes',{event:'DELETE',schema:'ops',table:'obra_post'},()=>reloadFotosD()).subscribe();
}
async function loadFotos(){
  const [r,u]=await Promise.all([sb.from('v_obra_post').select('*').order('created_at',{ascending:false}).limit(400),FOT.users?{data:FOT.users}:sb.from('usuario_app').select('email,nombre,foto_url,rol').eq('activo',true).order('nombre')]);
  if(r.error){$('#main').innerHTML=navSeg('fot')+`<div class="empty">${esc(r.error.message)}</div>`;return}
  FOT.users=u.data||[];
  FOT.posts=(r.data||[]).map(p=>({...p,autor_foto:(S.fotos&&S.fotos[p.autor_email])||p.autor_foto,like_emails:p.like_emails||[]}));drawFotos();
}
const reloadFotosD=debounce(()=>reloadFotos(),800);
async function reloadFotos(){if(location.hash!=='#fotos'||$('#story'))return;await loadFotos()}
function storyAuthors(){
  const seen=seenSet();const st=FOT.posts.filter(p=>p.es_historia);const by={};st.forEach(p=>{(by[p.autor_email]=by[p.autor_email]||[]).push(p)});
  const nameOf=e=>(FOT.users.find(u=>u.email===e)||{}).nombre;
  const withSt=Object.entries(by).map(([e,L])=>({email:e,nombre:L[0].autor_nombre||nameOf(e),foto:L[0].autor_foto,L:L.slice().reverse(),unseen:L.some(p=>!seen.has(p.post_uuid))}));
  const mine=withSt.find(a=>a.email===S.me.email);const others=withSt.filter(a=>a.email!==S.me.email).sort((a,b)=>(b.unseen-a.unseen)||(new Date(b.L[b.L.length-1].created_at)-new Date(a.L[a.L.length-1].created_at)));
  const has=new Set(withSt.map(a=>a.email));
  const rest=FOT.users.filter(u=>u.rol==='residente'&&u.email!==S.me.email&&!has.has(u.email)).map(u=>({email:u.email,nombre:u.nombre,foto:u.foto_url||(S.fotos&&S.fotos[u.email]),L:[],unseen:false}));
  return {mine,others,rest};
}
function drawFotos(){
  const m=$('#main');if(!m||location.hash!=='#fotos')return;
  const {mine,others,rest}=storyAuthors();FOT.view=[...(mine?[mine]:[]),...others];
  const first=n=>esc(((n||'').split(' ')[0])||'—');
  const posts=FOT.posts.filter(p=>!p.es_historia);
  const F={todas:()=>true,mias:p=>p.autor_email===S.me.email,top:()=>true}[FOT.filt]||(()=>true);
  let list=posts.filter(F);if(FOT.filt==='top')list=list.slice().sort((a,b)=>b.likes-a.likes||new Date(b.created_at)-new Date(a.created_at));
  m.innerHTML=navSeg('fot')+`
   <div class="stories">
     <div class="st-me-w"><button class="st-it ${mine?(mine.unseen?'new':'own'):''}" id="st-mine">${avatarHtml(S.me.foto_url,S.me.nombre,'st')}<small>Tu historia</small></button><button class="st-plus" id="st-new" title="Subir historia">＋</button></div>
     ${others.map((a,i)=>`<button class="st-it ${a.unseen?'new':'seen'}" data-a="${(mine?1:0)+i}">${avatarHtml(a.foto,a.nombre,'st')}<small>${first(a.nombre)}</small></button>`).join('')}
     ${rest.map(a=>`<button class="st-it none" data-none="${esc(a.nombre||a.email)}">${avatarHtml(a.foto,a.nombre,'st')}<small>${first(a.nombre)}</small></button>`).join('')}</div>
   <button class="motiva" id="fot-mot"><span id="mot-t">${esc(frase())}</span><b>📸 Subir</b></button>
   <div class="chips" style="margin:4px 0 10px">${[['todas','Publicaciones'],['mias','Mías'],['top','❤ Más gustadas']].map(([k,l])=>`<span class="chip ${FOT.filt===k?'on':''}" data-f="${k}">${l}</span>`).join('')}</div>
   <div class="feed">${list.length?list.slice(0,120).map(postHtml).join(''):`<div class="empty">${posts.length?'Nada en este filtro.':'Aún no hay publicaciones.\\nSube una historia de 24 h o una publicación que se quede 🏗'}</div>`}</div>
   <button class="btn fab" id="fot-fab">📸 Subir</button>`;
  $('#st-new').onclick=()=>newPost('historia');$('#fot-fab').onclick=$('#fot-mot').onclick=()=>newPost();
  $('#st-mine').onclick=()=>mine?openStory(FOT.view,0):newPost('historia');
  m.querySelectorAll('[data-a]').forEach(b=>b.onclick=()=>openStory(FOT.view,+b.dataset.a));
  m.querySelectorAll('[data-none]').forEach(b=>b.onclick=()=>toast(b.dataset.none.split(' ')[0]+' aún no sube historia hoy'));
  m.querySelectorAll('[data-f]').forEach(c=>c.onclick=()=>{FOT.filt=c.dataset.f;drawFotos()});
  clearInterval(_fraseT);let fk=0;_fraseT=setInterval(()=>{const t=$('#mot-t');if(!t){clearInterval(_fraseT);return}fk++;t.classList.add('out');setTimeout(()=>{t.textContent=frase(fk);t.classList.remove('out')},350)},7000);
  bindPosts(m);
}
function postHtml(p){const liked=p.like_emails.includes(S.me.email);return`<div class="post" data-p="${p.post_uuid}">
  <div class="post-hd">${avatarHtml(p.autor_foto,p.autor_nombre,'sm')}<div style="min-width:0;flex:1"><b class="small">${esc(p.autor_nombre||p.autor_email)}</b><div class="ri-sub">${ago(p.created_at)}</div></div>${p.autor_email===S.me.email?'<button class="abtn" data-del title="Borrar">🗑</button>':''}</div>
  <div class="post-img"><img src="${esc(p.foto_url)}" loading="lazy" decoding="async" alt=""><span class="heart-pop">❤</span></div>
  <div class="post-ft"><button class="like ${liked?'on':''}" data-like>${liked?'❤':'♡'} <b>${p.likes}</b></button>${p.texto?`<span class="small" style="flex:1;min-width:0">${esc(p.texto)}</span>`:''}</div>
  ${p.likes?`<div class="ri-sub" style="padding:0 12px 10px">Le gusta a ${likeNames(p)}</div>`:''}</div>`}
function likeNames(p){const n=p.like_emails.map(e=>e===S.me.email?'ti':e.split('@')[0].split('.')[0]).map(x=>x.charAt(0).toUpperCase()+x.slice(1));return esc(n.slice(0,3).join(', ')+(n.length>3?' y '+(n.length-3)+' más':''))}
function bindPosts(root){
  root.querySelectorAll('.post').forEach(el=>{const p=FOT.posts.find(x=>x.post_uuid===el.dataset.p);if(!p)return;
    el.querySelector('[data-like]').onclick=()=>toggleLike(p);
    let last=0;el.querySelector('.post-img').addEventListener('click',()=>{const t=Date.now();if(t-last<350){if(!p.like_emails.includes(S.me.email))toggleLike(p);const h=el.querySelector('.heart-pop');h.classList.remove('go');void h.offsetWidth;h.classList.add('go')}else setTimeout(()=>{if(Date.now()-last>=340&&last===t)viewPhoto(p)},360);last=t});
    const d=el.querySelector('[data-del]');if(d)d.onclick=()=>delPost(p,d)})}
function viewPhoto(p){sheet(`<img src="${esc(p.foto_url)}" style="width:100%;border-radius:10px;display:block"><p class="small" style="margin-top:8px"><b>${esc(p.autor_nombre||'')}</b> ${esc(p.texto||'')}</p><p class="ri-sub">${fDT(p.created_at)}</p>`)}
async function toggleLike(p){
  const on=p.like_emails.includes(S.me.email);
  if(on){p.like_emails=p.like_emails.filter(e=>e!==S.me.email);p.likes--}else{p.like_emails=[...p.like_emails,S.me.email];p.likes++}
  refreshPost(p);
  const {error}=on?await sb.from('obra_post_like').delete().eq('post_uuid',p.post_uuid).eq('email',S.me.email)
    :await sb.from('obra_post_like').upsert({post_uuid:p.post_uuid,email:S.me.email,nombre:S.me.nombre||S.me.email});
  if(error)toast(error.message,'err');
}
function refreshPost(p){const el=document.querySelector(`.post[data-p="${p.post_uuid}"]`);if(el){const t=document.createElement('div');t.innerHTML=postHtml(p);el.replaceWith(t.firstChild);bindPosts(document.querySelector(`.post[data-p="${p.post_uuid}"]`).parentElement)}
  const sl=document.querySelector('#story [data-slike]');if(sl&&sl.dataset.p===p.post_uuid){sl.classList.toggle('on',p.like_emails.includes(S.me.email));sl.innerHTML=(p.like_emails.includes(S.me.email)?'❤':'♡')+' '+p.likes}}
async function delPost(p,b){if(b&&!confirmInline(b))return;const {error}=await sb.from('obra_post').delete().eq('post_uuid',p.post_uuid);if(error)return toast(error.message,'err');
  if(p.path)sb.storage.from('requisiciones').remove([p.path]).then(()=>{});FOT.posts=FOT.posts.filter(x=>x!==p);drawFotos();toast(p.es_historia?'Historia borrada':'Foto borrada')}

/* Subir: solo la foto; se elige Historia (24 h) o Publicación */
async function newPost(modo){
  const fs=await pickRaw(false,true);if(!fs.length)return;
  const files=[];
  sheet(`<h3>📸 ${fs.length>1?fs.length+' fotos':'Tu foto'}</h3><p class="ri-sub" style="margin:-4px 0 8px">${esc(frase(Math.floor(Math.random()*FRASES.length)))}</p>
   <div class="thumbs" id="np-th" style="margin-top:0"></div>
   <input class="i" id="np-t" placeholder="Escribe algo (opcional)" maxlength="200" style="margin-top:6px">
   ${NET.weak?'<p class="ri-sub" style="margin-top:8px;color:#7A4F00">📶 Señal débil: la foto se reduce para subir más rápido.</p>':''}
   <div class="pub2"><button class="btn ${modo==='post'?'sec':''}" id="np-h" disabled><b>⏱ Historia</b><small>Se borra en 24 h</small></button><button class="btn ${modo==='post'?'':'sec'}" id="np-p" disabled><b>📌 Publicación</b><small>Se queda en el muro</small></button></div>`,async o=>{
    const th=o.querySelector('#np-th'),bh=o.querySelector('#np-h'),bp=o.querySelector('#np-p');
    for(const f of fs.slice(0,10)){try{const r=await processFile(f);if(!r.mime.startsWith('image/'))continue;files.push(r);th.insertAdjacentHTML('beforeend',`<div class="thumb" style="background-image:url('${URL.createObjectURL(r.blob)}')"></div>`)}catch(e){toast(e.message,'err')}}
    if(!files.length){bh.textContent='Solo se pueden subir fotos';return}
    bh.disabled=bp.disabled=false;
    const pub=async(hist,btn)=>{bh.disabled=bp.disabled=true;const texto=o.querySelector('#np-t').value.trim()||null;const exp=hist?new Date(Date.now()+864e5).toISOString():null;
      try{let k=0;for(const r of files){k++;btn.innerHTML=`<div class="spin"></div> ${k}/${files.length}`;
          const path=`fotos-obra/${new Date().toISOString().slice(0,7)}/${S.me.email.replace(/[^a-z0-9]/gi,'_')}_${Date.now()}_${k}.jpg`;
          const up=await sb.storage.from('requisiciones').upload(path,r.blob,{contentType:r.mime});if(up.error)throw up.error;
          const url=sb.storage.from('requisiciones').getPublicUrl(path).data.publicUrl;
          const {error}=await sb.from('obra_post').insert({autor_email:S.me.email,autor_nombre:S.me.nombre||S.me.email,foto_url:url,path,texto,expira_at:exp});if(error)throw error}
        closeSheet();toast(hist?'¡Historia publicada! Se borra en 24 h':'¡Publicación lista!','ok');if(location.hash!=='#fotos')location.hash='fotos';else loadFotos();
      }catch(e){bh.disabled=bp.disabled=false;btn.innerHTML=hist?'<b>⏱ Historia</b><small>Reintentar</small>':'<b>📌 Publicación</b><small>Reintentar</small>';toast(e.message,'err')}};
    bh.onclick=()=>pub(true,bh);bp.onclick=()=>pub(false,bp);
  });
}

/* Visor de historias: avanza solo, toca a los lados, doble toque = like */
function openStory(authors,ai){
  let a=ai,i=0,timer=null,start=0,paused=false,elapsed=0;const DUR=5000;
  const ov=document.createElement('div');ov.id='story';ov.className='story';document.body.appendChild(ov);
  const close=()=>{clearInterval(timer);ov.remove();drawFotos()};
  const show=()=>{const A=authors[a];if(!A||!A.L.length)return close();const p=A.L[i];markSeen([p.post_uuid]);const liked=p.like_emails.includes(S.me.email);const own=p.autor_email===S.me.email;
    ov.innerHTML=`<div class="sb-bars">${A.L.map((x,k)=>`<i><b style="width:${k<i?100:0}%"></b></i>`).join('')}</div>
     <div class="sb-hd">${avatarHtml(A.foto,A.nombre,'sm')}<div style="flex:1;min-width:0"><b>${esc(own?'Tu historia':(A.nombre||A.email))}</b><div class="sb-sub">${ago(p.created_at)} · ${left24(p.expira_at)}</div></div>${own?'<button class="sb-x" data-sdel title="Borrar">🗑</button>':''}<button class="sb-x" data-sx>✕</button></div>
     <div class="sb-img" style="background-image:url('${esc(p.foto_url)}')"><span class="heart-pop">❤</span></div>
     <div class="sb-nav"><div data-nv="-1"></div><div data-nv="1"></div></div>
     <div class="sb-ft">${p.texto?`<div class="sb-txt">${esc(p.texto)}</div>`:''}<button class="sb-like ${liked?'on':''}" data-slike data-p="${p.post_uuid}">${liked?'❤':'♡'} ${p.likes}</button></div>`;
    ov.querySelector('[data-sx]').onclick=close;
    const sd=ov.querySelector('[data-sdel]');if(sd)sd.onclick=async e=>{e.stopPropagation();paused=true;if(!confirm('¿Borrar esta historia?')){paused=false;start=Date.now();return}await delPost(p);A.L.splice(i,1);if(!A.L.length)return close();if(i>=A.L.length)i=A.L.length-1;paused=false;show()};
    ov.querySelector('[data-slike]').onclick=e=>{e.stopPropagation();toggleLike(p)};
    let last=0;ov.querySelectorAll('[data-nv]').forEach(z=>z.onclick=()=>{const t=Date.now();if(t-last<300){if(!p.like_emails.includes(S.me.email))toggleLike(p);const h=ov.querySelector('.heart-pop');h.classList.remove('go');void h.offsetWidth;h.classList.add('go');last=0;return}last=t;
      setTimeout(()=>{if(last!==t)return;step(+z.dataset.nv)},300)});
    elapsed=0;start=Date.now();
  };
  const step=d=>{const A=authors[a];i+=d;if(i<0){a--;if(a<0){a=0;i=0}else i=authors[a].L.length-1}else if(i>=A.L.length){a++;i=0}if(a>=authors.length)return close();show()};
  ov.addEventListener('pointerdown',()=>{paused=true;elapsed+=Date.now()-start});ov.addEventListener('pointerup',()=>{paused=false;start=Date.now()});
  document.addEventListener('keydown',function k(e){if(!document.body.contains(ov))return document.removeEventListener('keydown',k);if(e.key==='Escape')close();if(e.key==='ArrowRight')step(1);if(e.key==='ArrowLeft')step(-1)});
  timer=setInterval(()=>{if(paused)return;const t=elapsed+(Date.now()-start);const bar=ov.querySelectorAll('.sb-bars b')[i];if(bar)bar.style.width=Math.min(100,t/DUR*100)+'%';if(t>=DUR)step(1)},80);
  show();
}
window.newPost=newPost;
