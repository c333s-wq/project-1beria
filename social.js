(()=>{
 const root='https://iberia-community.project1beria-games.workers.dev/'
 const titles={co:'Combat Online',cr:'Combat Reloaded',cr2:'Combat Reloaded 2',co2:'Combat Online 2'}
 const ids=['cr','cr2','co2']
 const node=(tag,text,cls)=>{const el=document.createElement(tag);el.textContent=text;if(cls)el.className=cls;return el}
 function button(text,fn,cls){const b=node('button',text,cls);b.onclick=fn;return b}
 const photo=url=>/^https:\/\/[^\s"'<>]{1,400}$/.test(url||'')?url:''
 // round picture from PUUP, or the initials when there is none (or it fails to load)
 function face(name,url){
  const i=node('i',String(name||'?').slice(0,2).toUpperCase())
  const src=photo(url)
  if(src){const img=document.createElement('img');img.alt='';img.loading='lazy';img.referrerPolicy='no-referrer';img.src=src;img.onerror=()=>img.remove();i.append(img)}
  return i
 }
 const lang=(en,es)=>say(en,es)
 async function get(path){
  const res=await fetch(root+path,{credentials:'omit'})
  if(!res.ok)throw Error('Community unavailable')
  return res.json()
 }
 window.communityRows=(g,offset=0)=>get(g+'?offset='+offset)
 let catalog,viewer,selected,mode='all',visitor,seq=0,memberRequest=0,boardRequest=0
 const inventory=()=>catalog||=(get('catalog.json?v=3').catch(e=>{catalog=null;throw e}))
 const norm=s=>String(s).toLowerCase().replace(/[^a-z0-9]/g,'')
 const owned=x=>{
   if(visitor)return visitor.skins.includes(x.id)
   if(x.game==='co')return (iberia.player()?.co?.items||[]).some(i=>[norm(x.name),norm(x.alias||x.name)].includes(norm(i.name||i)))
   const data=iberia.data(x.game),save=data?.save||{}
   if(!data)return false
   if(x.base||Array.isArray(save.skins)&&save.skins.some(v=>String(v)===x.id||v===x.name))return true
   if(x.game==='co2')return x.free&&Number(data.stats?.xp||0)>=x.required
   try{const [type,expiry]=atob(save.prefs[btoa('R'+x.id)]).split('|');return type==='Reward'&&Number(expiry)*1000>Date.now()}catch{return false}
 }
 async function select(x){
   const n=++seq
   selected=x
   for(const b of $('#stock').children)b.setAttribute('aria-pressed',String(b.dataset.id===x.id))
   status('#skin-name',x.name)
   status('#skin-ref',x.game==='co'?'CO 1.6 / '+(x.alias||x.name):titles[x.game]+' / '+x.id)
   status('#load-status',lang('Loading model...','Cargando modelo...'))
   try{
     viewer ||= await import('./viewer.js?v=4')
     if(n!==seq)return
     if(!x.model){viewer.clear();throw Error()}
     await viewer.show(x,root)
     if(n===seq)status('#load-status','')
   }catch{if(n===seq)status('#load-status',lang('3D preview unavailable','Vista 3D no disponible'))}
 }
 async function skins(){
   const game=$('#skin-game').value
   $('#visitor-exit').hidden=!visitor
   const stock=$('#stock')
   const query=norm($('#filter-skins').value)
   $('#all-skins').setAttribute('aria-pressed',String(mode==='all'))
   $('#mine').setAttribute('aria-pressed',String(mode==='mine'))
   try{
     const list=(await inventory()).filter(x=>x.game===game)
     if(game!==$('#skin-game').value)return
     list.sort((a,b)=>Number(b.id==='W09_1')-Number(a.id==='W09_1')||a.name.localeCompare(b.name,undefined,{numeric:true}))
     if(game==='co'&&!visitor){
       for(const entry of iberia.player()?.co?.items||[]){
         const name=entry?.name||entry
         if(typeof name==='string'&&!list.some(x=>norm(x.name)===norm(name)))list.push({game,name,id:'item-'+list.length})
       }
     }
     const items=list.filter(x=>(mode==='all'||owned(x))&&norm(x.name+' '+x.id).includes(query))
     const connected=game==='co'?iberia.player():iberia.data(game)
     stock.replaceChildren()
     let count=items.length+' / '+list.length
     if(visitor)count=visitor.name+' / '+count
     status('#skin-total',count+'   '+lang('items','objetos'))
     for(const x of items){
       const b=button(x.name,()=>select(x))
       b.dataset.id=x.id
       if(owned(x))b.append(node('span',lang('Available','Disponible'),'tag'))
       stock.append(b)
     }
     if(items.length)select(items.find(x=>x.id===selected?.id&&x.game===selected.game)||items.find(x=>x.id==='W09_1')||items[0])
     else{
       seq++;viewer?.clear();status('#skin-name','');status('#skin-ref',titles[game])
       status('#load-status',lang('No matching items','Sin coincidencias'))
       if(!connected&&!visitor)stock.append(button(lang('Link PUUP','Vincular PUUP'),()=>iberia.launch(game==='co'?null:game),'red'))
     }
   }catch{status('#skin-total',lang('Cannot load catalog','No se pudo cargar el cat\u00e1logo'))}
 }
 $('#visitor-exit').onclick=()=>$('#all-skins').click()
 $('#filter-skins').oninput=skins
 $('#skin-game').onchange=()=>{visitor=null;$('#filter-skins').value='';skins()}
 $('#reset-camera').onclick=()=>viewer?.reset()
 for(const [id,m] of [['#all-skins','all'],['#mine','mine']])$(id).onclick=()=>{mode=m;visitor=null;$('#filter-skins').value='';skins()}
 const skinBox=$('#skins')
 function openSkins(){
   if(!skinBox.open)skinBox.showModal()
   skins()
 }
 skinBox.onclose=()=>{seq++;viewer?.clear()}
 $('#skins-close').onclick=()=>skinBox.close()
 function visit(g,p){
   profile.close()
   visitor=p;mode='visitor';$('#skin-game').value=g;$('#filter-skins').value=''
   openSkins()
 }
 $('#my-skins').onclick=()=>{
   visitor=null;mode='mine';$('#filter-skins').value=''
   const linked=ids.find(g=>iberia.data(g))
   $('#skin-game').value=linked||'co'
   openSkins()
 }
 let profileRequestId=0
 window.sharedProfile=async row=>{
   const n=++profileRequestId, box=$('#shared-items'), pic=$('#profile-avatar')
   box.replaceChildren()
   pic.hidden=true
   if(!row||!/^\d+$/.test(row[1]))return
   const sheets=await Promise.all(ids.map(g=>get(g+'?id='+row[1]).then(rows=>rows[0]).catch(()=>null)))
   if(n!==profileRequestId)return
   const me=iberia.player()
   const src=photo(sheets.find(p=>photo(p?.avatar))?.avatar)||(me&&String(me.id)===String(row[1])?photo(me.avatar):'')
   if(src){pic.onerror=()=>pic.hidden=true;pic.src=src;pic.hidden=false}
   for(const [i,p] of sheets.entries()){
     if(!p||String(p.id)!==String(row[1]))continue
     const g=ids[i], line=node('div','','shared-game')
     line.append(node('strong',titles[g]),node('span',p.xp+' XP / '+p.kills+' K / '+p.deaths+' D'))
     if(p.skins){
       const co=p.skins.filter(x=>x.startsWith('co-'))
       if(p.skins.length>co.length)line.append(button(lang('View skins','Ver skins')+' ('+(p.skins.length-co.length)+')',()=>visit(g,p)))
       if(co.length)line.append(button(lang('CO items','Objetos CO')+' ('+co.length+')',()=>visit('co',p)))
     }
     box.append(line)
   }
 }
 function profileFor(p){
   openProfile([null,p.id,'PUUP',p.country,p.name,null,p.country])
   $('#profile-stats').hidden=true
 }
 async function community(){
   const g=$('#member-game').value, n=++memberRequest
   $('#members').replaceChildren()
   status('#members-info',lang('Loading...','Cargando...'))
   try{
     const rows=g==='co'?(await ranking('')).map(r=>({name:r[4],id:r[1],xp:r[5],country:r[6],rank:r[0],r})):await communityRows(g)
     if(n!==memberRequest)return
     for(const p of rows){
       const b=button('',()=>p.r?openProfile(p.r):profileFor(p),'member')
       const me=iberia.player()
       b.append(face(p.name,p.avatar||(me&&String(me.id)===String(p.id)?me.avatar:'')),node('strong',p.name),node('small','#'+p.rank+' / '+(p.country||'').toUpperCase()+' / '+p.xp+(g==='co'?' PTS':' XP')))
       $('#members').append(b)
     }
     status('#members-info',rows.length?'':lang('No players here yet. Sign in from Profile to appear.','Todav\u00eda no hay jugadores. Inicia sesi\u00f3n desde Perfil para aparecer.'))
   }catch{status('#members-info',lang('Community unavailable','Comunidad no disponible'))}
 }
 async function board(reset){
   const g=$('#board-game').value,n=++boardRequest
   $('#ranking .boards').hidden=g!=='co'
   $('#game-board').hidden=g==='co'
   if(g==='co')return
   const body=$('#results')
   if(reset)body.replaceChildren()
   $('#next-page').hidden=true
   status('#board-state',lang('Loading...','Cargando...'))
   try{
     const rows=await communityRows(g,body.children.length)
     if(n!==boardRequest)return
     for(const p of rows){
       const tr=node('tr','')
       for(const value of [p.rank,p.name,p.xp,p.kills,p.deaths])cell(tr,value)
       playerLink(tr,()=>profileFor(p))
       body.append(tr)
     }
     status('#board-state',body.children.length?'':lang('No players here yet. Sign in from Profile to appear.','Todav\u00eda no hay jugadores. Inicia sesi\u00f3n desde Perfil para aparecer.'))
     $('#next-page').hidden=rows.length!==7
   }catch{status('#board-state',lang('Ranking unavailable','Ranking no disponible'))}
 }
 $('#board-game').onchange=()=>board(true)
 $('#next-page').onclick=()=>board(false)
 $('#find-member').onclick=()=>$('#discover').click()
 $('#member-game').onchange=community
 // Profiles publish on their own: whenever a signed-in player's data loads, each linked game's
 // snapshot (with skins and the PUUP picture) is sent, at most once every 10 minutes unless the
 // numbers changed. Failures stay quiet and are retried on a later visit.
 let rev=0
 const pubState={}
 const pubKey=(g,id)=>'iberia.pub.'+g+'.'+id
 function stamp(g){const st=iberia.data(g)?.stats||{};return [st.xp,st.kills,st.deaths,(iberia.data(g)?.save?.skins||[]).length].join('/')}
 async function autoPublish(){
   const player=iberia.player()
   if(!player)return
   for(const g of ids){
     if(!iberia.data(g)||pubState[g]==='busy')continue
     let last={}
     try{last=JSON.parse(localStorage.getItem(pubKey(g,player.id))||'{}')}catch{}
     const now=Date.now(), mark=stamp(g)
     if(last.ok&&last.mark===mark&&now-last.at<600000){pubState[g]='ok';continue}
     if(!last.ok&&now-(last.at||0)<120000){pubState[g]=pubState[g]||'later';continue}
     pubState[g]='busy';sharing()
     let ok=false
     try{await iberia.publish(g,true,false);ok=true}catch{}
     pubState[g]=ok?'ok':'later'
     try{localStorage.setItem(pubKey(g,player.id),JSON.stringify({ok,mark,at:now}))}catch{}
     sharing()
   }
 }
 function sharing(){
   const n=++rev, box=$('#sharing'), player=iberia.player()
   box.replaceChildren()
   if(!player||n!==rev)return
   for(const g of ids){
     if(!iberia.data(g))continue
     const st=pubState[g]
     const row=node('div','','share-row')
     row.append(node('strong',titles[g]),node('small',
       st==='ok'?lang('Public \u2713','P\u00fablico \u2713'):st==='busy'?lang('Updating\u2026','Actualizando\u2026'):
       st==='later'?lang('Will update on your next visit','Se actualizar\u00e1 en tu pr\u00f3xima visita'):lang('Waiting\u2026','En espera\u2026'),
       st==='ok'?'ok':''))
     box.append(row)
   }
   if(!box.children.length)box.append(node('small',lang('Link a game above to appear in Players.','Vincula un juego arriba para aparecer en Jugadores.')))
 }
 function tab(){
   if(skinBox.open)skins()
   if(!$('#community').hidden)community()
   if(!$('#ranking').hidden)board(true)
   if(!$('#perfil').hidden)sharing()
 }
 addEventListener('iberia-tab',tab)
 addEventListener('iberia-profile',()=>{sharing();autoPublish();if(skinBox.open)skins()})
 $('#language').addEventListener('change',()=>{tab();sharing()})
 tab()
})()
