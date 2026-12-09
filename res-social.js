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

async function viewFotos(){
  setHeader('Fotos de obra','GHC · Residentes',false);setBar('');
  const m=$('#main');m.innerHTML=navSeg('fot')+'<div class="center"><div class="spin d"></div></div>';
  await loadFotos();
  setMenu([['📸','Subir foto de obra',newPost],['🙋','Ver solo mis fotos',()=>{FOT.filt='mias';drawFotos()}],['❤','Lo más gustado',()=>{FOT.filt='top';drawFotos()}]]);
  S.channel=sb.channel('fotos')
    .on('postgres_changes',{event:'INSERT',schema:'ops',table:'obra_post'},p=>{if(p.new.autor_email!==S.me.email)toast('📸 '+(p.new.autor_nombre||'Alguien')+' subió una foto','ok');reloadFotosD()})
    .on('postgres_changes',{event:'*',schema:'ops',table:'obra_post_like'},async p=>{const id=(p.new&&p.new.post_uuid)||(p.old&&p.old.post_uuid);const em=(p.new&&p.new.email)||(p.old&&p.old.email);if(!id||em===S.me.email)return;
      const {data}=await sb.from('v_obra_post').select('post_uuid,likes,like_emails').eq('post_uuid',id).maybeSingle();const x=FOT.posts.find(q=>q.post_uuid===id);if(data&&x){x.likes=data.likes;x.like_emails=data.like_emails||[];refreshPost(x)}})
    .on('postgres_changes',{event:'DELETE',schema:'ops',table:'obra_post'},()=>reloadFotosD()).subscribe();
}
async function loadFotos(){
  const {data,error}=await sb.from('v_obra_post').select('*').order('created_at',{ascending:false}).limit(300);
  if(error){$('#main').innerHTML=navSeg('fot')+`<div class="empty">${esc(error.message)}</div>`;return}
  FOT.posts=(data||[]).map(p=>({...p,like_emails:p.like_emails||[]}));drawFotos();
}
const reloadFotosD=debounce(()=>reloadFotos(),800);
async function reloadFotos(){if(location.hash!=='#fotos'||$('#story'))return;await loadFotos()}
function drawFotos(){
  const m=$('#main');if(!m||location.hash!=='#fotos')return;
  const seen=seenSet();const wk=Date.now()-7*864e5;
  const by={};FOT.posts.filter(p=>new Date(p.created_at)>wk&&p.autor_email!==S.me.email).forEach(p=>{(by[p.autor_email]=by[p.autor_email]||[]).push(p)});
  const authors=Object.entries(by).map(([e,L])=>({email:e,nombre:L[0].autor_nombre,foto:L[0].autor_foto,L:L.slice().reverse(),unseen:L.some(p=>!seen.has(p.post_uuid))}))
    .sort((a,b)=>(b.unseen-a.unseen)||(new Date(b.L[b.L.length-1].created_at)-new Date(a.L[a.L.length-1].created_at)));
  const mineObras=new Set((S.projects||[]).filter(isMine).map(p=>p.project_uuid));
  const F={todas:()=>true,obras:p=>mineObras.has(p.project_uuid),mias:p=>p.autor_email===S.me.email,top:()=>true}[FOT.filt]||(()=>true);
  let list=FOT.posts.filter(F);if(FOT.filt==='top')list=list.slice().sort((a,b)=>b.likes-a.likes||new Date(b.created_at)-new Date(a.created_at));
  m.innerHTML=navSeg('fot')+`
   <div class="stories"><button class="st-me" id="st-new">${avatarHtml(S.me.foto_url,S.me.nombre,'st')}<span class="st-plus">＋</span><small>Subir foto</small></button>
     ${authors.map((a,i)=>`<button class="st-it ${a.unseen?'new':''}" data-a="${i}">${avatarHtml(a.foto,a.nombre,'st')}<small>${esc((a.email===S.me.email?'Tú':(a.nombre||a.email)).split(' ')[0])}</small></button>`).join('')}</div>
   <button class="motiva" id="fot-mot"><span id="mot-t">${esc(frase())}</span><b>📸 Subir</b></button>
   <div class="chips" style="margin:4px 0 10px">${[['todas','Todas'],['obras','De mis obras'],['mias','Mías'],['top','❤ Más gustadas']].map(([k,l])=>`<span class="chip ${FOT.filt===k?'on':''}" data-f="${k}">${l}</span>`).join('')}</div>
   <div class="feed">${list.length?list.slice(0,120).map(postHtml).join(''):`<div class="empty">${FOT.posts.length?'Nada en este filtro.':'Aún no hay fotos.\n¡Sé el primero en presumir tu obra! 🏗'}</div>`}</div>
   <button class="btn fab" id="fot-fab">📸 Subir foto</button>`;
  $('#st-new').onclick=$('#fot-fab').onclick=$('#fot-mot').onclick=newPost;
  clearInterval(_fraseT);let fk=0;_fraseT=setInterval(()=>{const t=$('#mot-t');if(!t){clearInterval(_fraseT);return}fk++;t.classList.add('out');setTimeout(()=>{t.textContent=frase(fk);t.classList.remove('out')},350)},7000);
  m.querySelectorAll('[data-a]').forEach(b=>b.onclick=()=>openStory(authors,+b.dataset.a));
  m.querySelectorAll('[data-f]').forEach(c=>c.onclick=()=>{FOT.filt=c.dataset.f;drawFotos()});
  bindPosts(m);
}
function postHtml(p){const liked=p.like_emails.includes(S.me.email);return`<div class="post" data-p="${p.post_uuid}">
  <div class="post-hd">${avatarHtml(p.autor_foto,p.autor_nombre,'sm')}<div style="min-width:0;flex:1"><b class="small">${esc(p.autor_nombre||p.autor_email)}</b><div class="ri-sub">${p.project_name?'📍 '+esc(p.project_name)+' · ':''}${ago(p.created_at)}</div></div>${p.autor_email===S.me.email?'<button class="abtn" data-del title="Borrar">🗑</button>':''}</div>
  <div class="post-img"><img src="${esc(p.foto_url)}" loading="lazy" decoding="async" alt=""><span class="heart-pop">❤</span></div>
  <div class="post-ft"><button class="like ${liked?'on':''}" data-like>${liked?'❤':'♡'} <b>${p.likes}</b></button>${p.texto?`<span class="small" style="flex:1;min-width:0">${esc(p.texto)}</span>`:''}</div>
  ${p.likes?`<div class="ri-sub" style="padding:0 12px 10px">Le gusta a ${likeNames(p)}</div>`:''}</div>`}
function likeNames(p){const n=p.like_emails.map(e=>e===S.me.email?'ti':e.split('@')[0].split('.')[0]).map(x=>x.charAt(0).toUpperCase()+x.slice(1));return esc(n.slice(0,3).join(', ')+(n.length>3?' y '+(n.length-3)+' más':''))}
function bindPosts(root){
  root.querySelectorAll('.post').forEach(el=>{const p=FOT.posts.find(x=>x.post_uuid===el.dataset.p);if(!p)return;
    el.querySelector('[data-like]').onclick=()=>toggleLike(p);
    let last=0;el.querySelector('.post-img').addEventListener('click',()=>{const t=Date.now();if(t-last<350){if(!p.like_emails.includes(S.me.email))toggleLike(p);const h=el.querySelector('.heart-pop');h.classList.remove('go');void h.offsetWidth;h.classList.add('go')}else setTimeout(()=>{if(Date.now()-last>=340&&last===t)viewPhoto(p)},360);last=t});
    const d=el.querySelector('[data-del]');if(d)d.onclick=()=>delPost(p,d)})}
function viewPhoto(p){sheet(`<img src="${esc(p.foto_url)}" style="width:100%;border-radius:10px;display:block"><p class="small" style="margin-top:8px"><b>${esc(p.autor_nombre||'')}</b> ${esc(p.texto||'')}</p><p class="ri-sub">${p.project_name?'📍 '+esc(p.project_name)+' · ':''}${fDT(p.created_at)}</p>`)}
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
async function delPost(p,b){if(!confirmInline(b))return;const {error}=await sb.from('obra_post').delete().eq('post_uuid',p.post_uuid);if(error)return toast(error.message,'err');
  if(p.path)sb.storage.from('requisiciones').remove([p.path]).then(()=>{});FOT.posts=FOT.posts.filter(x=>x!==p);drawFotos();toast('Foto borrada')}

async function newPost(){
  const fs=await pickRaw(false,true);if(!fs.length)return;
  await getProjects();const mine=(S.projects||[]).filter(isMine).sort((a,b)=>a.project_name.localeCompare(b.project_name));
  const files=[];
  sheet(`<h3>📸 Subir ${fs.length>1?fs.length+' fotos':'foto'} de obra</h3><p class="ri-sub" style="margin:-4px 0 8px">${esc(frase(Math.floor(Math.random()*FRASES.length)))}</p>
   <div class="thumbs" id="np-th" style="margin-top:0"></div>
   <span class="lbl">¿De qué obra?</span><select class="i" id="np-o"><option value="">— Sin obra —</option>${mine.map(p=>`<option value="${p.project_uuid}">${esc(p.project_name)}</option>`).join('')}<option value="_otra">Otra obra…</option></select>
   <span class="lbl">Descripción (opcional)</span><input class="i" id="np-t" placeholder="${esc(IDEAS[Math.floor(Math.random()*IDEAS.length)])}" maxlength="200">
   ${NET.weak?'<p class="ri-sub" style="margin-top:8px;color:#7A4F00">📶 Señal débil: la foto se reduce para subir más rápido. Si prefieres, súbela cuando tengas mejor señal.</p>':''}
   <button class="btn block" id="np-ok" style="margin-top:12px" disabled>Preparando…</button>`,async o=>{
    if(mine.length===1)o.querySelector('#np-o').value=mine[0].project_uuid;
    o.querySelector('#np-o').onchange=async e=>{if(e.target.value!=='_otra')return;const all=[...(S.projects||[])].sort((a,b)=>a.project_name.localeCompare(b.project_name));
      e.target.innerHTML='<option value="">— Sin obra —</option>'+all.map(p=>`<option value="${p.project_uuid}">${esc(p.project_name)}</option>`).join('')};
    const th=o.querySelector('#np-th'),ok=o.querySelector('#np-ok');
    for(const f of fs.slice(0,10)){try{const r=await processFile(f);if(!r.mime.startsWith('image/'))continue;files.push(r);th.insertAdjacentHTML('beforeend',`<div class="thumb" style="background-image:url('${URL.createObjectURL(r.blob)}')"></div>`)}catch(e){toast(e.message,'err')}}
    if(!files.length){ok.textContent='Solo se pueden subir fotos';return}
    ok.disabled=false;ok.textContent=files.length>1?`Publicar ${files.length} fotos`:'Publicar';
    ok.onclick=async()=>{ok.disabled=true;const pid=o.querySelector('#np-o').value||null;const pr=pid&&pid!=='_otra'?projById(pid):null;const texto=o.querySelector('#np-t').value.trim()||null;
      try{let k=0;for(const r of files){k++;ok.innerHTML=`<div class="spin"></div> Subiendo ${k}/${files.length}…`;
          const path=`fotos-obra/${new Date().toISOString().slice(0,7)}/${S.me.email.replace(/[^a-z0-9]/gi,'_')}_${Date.now()}_${k}.jpg`;
          const up=await sb.storage.from('requisiciones').upload(path,r.blob,{contentType:r.mime});if(up.error)throw up.error;
          const url=sb.storage.from('requisiciones').getPublicUrl(path).data.publicUrl;
          const {error}=await sb.from('obra_post').insert({autor_email:S.me.email,autor_nombre:S.me.nombre||S.me.email,project_uuid:pr?.project_uuid||null,project_name:pr?.project_name||null,foto_url:url,path,texto});if(error)throw error}
        closeSheet();toast('¡Foto publicada!','ok');if(location.hash!=='#fotos')location.hash='fotos';else loadFotos();
      }catch(e){ok.disabled=false;ok.textContent='Reintentar';toast(e.message,'err')}};
  });
}

/* Visor tipo "estado": avanza solo, toca a los lados, doble toque = like */
function openStory(authors,ai){
  let a=ai,i=0,timer=null,start=0,paused=false,elapsed=0;const DUR=5000;
  const ov=document.createElement('div');ov.id='story';ov.className='story';document.body.appendChild(ov);
  const close=()=>{clearInterval(timer);ov.remove();drawFotos()};
  const show=()=>{const A=authors[a];if(!A)return close();const p=A.L[i];markSeen([p.post_uuid]);const liked=p.like_emails.includes(S.me.email);
    ov.innerHTML=`<div class="sb-bars">${A.L.map((x,k)=>`<i><b style="width:${k<i?100:0}%"></b></i>`).join('')}</div>
     <div class="sb-hd">${avatarHtml(A.foto,A.nombre,'sm')}<div style="flex:1;min-width:0"><b>${esc(A.email===S.me.email?'Tú':(A.nombre||A.email))}</b><div class="sb-sub">${p.project_name?'📍 '+esc(p.project_name)+' · ':''}${ago(p.created_at)}</div></div><button class="sb-x">✕</button></div>
     <div class="sb-img" style="background-image:url('${esc(p.foto_url)}')"><span class="heart-pop">❤</span></div>
     <div class="sb-nav"><div data-nv="-1"></div><div data-nv="1"></div></div>
     <div class="sb-ft">${p.texto?`<div class="sb-txt">${esc(p.texto)}</div>`:''}<button class="sb-like ${liked?'on':''}" data-slike data-p="${p.post_uuid}">${liked?'❤':'♡'} ${p.likes}</button></div>`;
    ov.querySelector('.sb-x').onclick=close;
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
