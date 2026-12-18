(() => {
  const page = $('#perfil')
  const enabled = location.origin === 'https://c333s-wq.github.io' && location.pathname.startsWith('/project-1beria/')
  // The alias is a public display preference, never authentication for a private API.
  const key = 'project-1beria.active-alias.v1'
  const valid = name => typeof name === 'string' && name.trim() && name.length <= 40 && !/[\x00-\x1f]/.test(name)
  let version = 0, player, zombie, state, zombieState
  const notice = message => {
    $('#account-notice').hidden = !message
    $('#account-notice').textContent = message
  }
  function remember(name, save = true) {
    if (!valid(name)) name = ''
    page.dataset.player = name.trim()
    $('#project-fallback').hidden = enabled && !name
    $('[data-puup]').hidden = !enabled || !!name
    if (save) {
      try {
        if (name) localStorage.setItem(key, name.trim())
        else {
          localStorage.removeItem(key)
          localStorage.removeItem('1beria.puup.public-player')
        }
      } catch {
        notice(say('Browser storage is disabled.', 'El navegador no permite guardar el perfil.'))
      }
    }
  }
  function render() {
    const name = page.dataset.player
    const format = value => value == null || value === '' ? '—' :
      Number.isFinite(Number(value)) ? Number(value).toLocaleString(spanish() ? 'es-ES' : 'en-US') : value
    const r = player || []
    status('#account-name', name)
    if(identity)status('#account-meta','PUUP / '+identity.id+' / '+(identity.co?.rank||'Combat Online'))
    else status('#account-meta', 'PROJECT 1BERIA · ' + say('Public stats', 'Estadísticas públicas'))
    status('#total-points', format(r[5]))
    status('#total-rank', r[0] ? '#' + r[0] : '—')
    status('#account-id', identity?.id || r[1] || '—')
    status('#account-role', r[2] === 'Registered' ? say('Registered', 'Registrada') : r[2] || '—')
    status('#account-country', identity?.country?.toUpperCase() || r[3]?.toUpperCase() || '—')
    status('#account-flag', r[6]?.toUpperCase() || '—')
    status('#total-kills', format(zombie?.kills))
    status('#total-hunter', zombie ? '#' + zombie.rank : '—')
    const loading = say('Updating…', 'Actualizando…')
    status('#account-result', state === 'pending' ? loading : state === 'failed'
      ? say('Ranking unavailable.', 'Ranking no disponible.')
      : player ? '' : say('No unique public record for this nickname.', 'No hay un registro público único con este alias.'))
    status('#hunter-result', zombieState === 'pending' ? loading : zombieState === 'failed'
      ? say('Zombie ranking unavailable.', 'Ranking zombi no disponible.')
      : zombie ? say('Zombie kills published under this nickname in the community ranking.', 'Bajas de zombis publicadas con este alias en el ranking de la comunidad.')
      : say('No zombie results found for this nickname.', 'No se encontraron bajas de zombis para este alias.'))
    $('#refresh-account').disabled = state === 'pending' || zombieState === 'pending'
  }
  function refresh() {
    const name = page.dataset.player
    if (!name) return
    const request = ++version
    state = zombieState = 'pending'
    player = zombie = null
    render()
    findAlias(name).then(row => {
      if (request !== version) return
      player = row
      state = 'done'
      render()
    }).catch(() => {
      if (request === version) { state = 'failed'; render() }
    })
    loadHunters().then(() => {
      if (request !== version) return
      zombie = matchingHunter(name)
      zombieState = hunters?.length ? 'done' : 'failed'
      render()
    }).catch(() => {
      if (request === version) { zombieState = 'failed'; render() }
    })
  }
  function showAccount() {
    if (profile.open) profile.close()
    if (location.hash !== '#perfil') history.pushState(null, '', '#perfil')
    showTab()
    refresh()
    $('#account-name').focus({preventScroll:true})
  }
  const base='https://play.puup.si/PHP/games/v1/'
  const titles={cr:'Combat Reloaded',cr2:'Combat Reloaded 2',co2:'Combat Online 2'}
  const games=Object.keys(titles), sessions=new Map(), dialog=$('#connect')
  const storeKey=g=>'1beria.puup.v1.'+g
  const get=k=>{try{return localStorage.getItem(k)}catch{return null}}
  function put(k,v){try{if(v)localStorage.setItem(k,v);else localStorage.removeItem(k)}catch{notice(say('Storage disabled','Almacenamiento desactivado'))}}
  const node=(tag,text)=>{const n=document.createElement(tag);n.textContent=text;return n}
  const button=(title,fn)=>{const b=node('button',title);b.className='button';b.onclick=fn;return b}
  let attempt=0, identity, primary, saveQueue=Promise.resolve()
  const labels={kills:'Bajas',deaths:'Muertes',xp:'XP',level:'Nivel',score:'Puntos',wins:'Victorias',losses:'Derrotas',playtime:'Tiempo',money:'Dinero'}
  async function request(path,token,body){
    const headers={}
    if(token)headers.Authorization='Bearer '+token
    if(body)headers['Content-Type']='application/json'
    const response=await fetch(base+path,{method:body?'POST':'GET',headers,body:body?JSON.stringify(body):undefined,credentials:'omit',redirect:'error',signal:AbortSignal.timeout(15000)})
    const data=await response.json().catch(()=>null)
    if(!response.ok||!data)throw Object.assign(Error(data?.error||'PUUP'),{status:response.status})
    return data
  }
  async function api(g,path,body){
    const session=sessions.get(g)
    if(!session)throw Object.assign(Error('sign_in'),{status:401})
    try{
      const data=await request(path,session.token,body)
      if(sessions.get(g)!==session)throw Error('session changed')
      if(path==='me'){
        if(!data.player?.id||!valid(data.player.name)||identity&&String(identity.id)!==String(data.player.id))throw Error('account mismatch')
        identity=data.player
        session.me=data
      }else if(path==='data'){
        if(data.game!==g)throw Error('game mismatch')
        session.data=data
      }
      return data
    }catch(e){
      if(e.status===401&&sessions.get(g)===session){
        sessions.delete(g);put(storeKey(g),'')
        notice(say('Session expired. Link the game again.','Sesi\u00f3n caducada. Vuelve a vincular el juego.'))
        if(primary===g)primary=games.find(k=>sessions.get(k)?.me)
        if(!primary){identity=null;remember('');clearAccount()}else draw()
      }
      throw e
    }
  }
  async function activate(g,token){
    sessions.set(g,{token})
    try{
      await api(g,'me')
      primary ||= g
      remember(identity.name)
      await api(g,'data')
    }catch(e){
      if(e.message==='account mismatch'){sessions.delete(g);put(storeKey(g),'');await request('logout',token,{}).catch(()=>{})}
      throw e
    }
  }
  const ready=Promise.resolve().then(async()=>{
    for(const g of games){
      const token=get(storeKey(g))
      if(token)try{await activate(g,token)}catch{notice(say('Could not restore a game session.','No se pudo recuperar una sesi\u00f3n.'))}
    }
    if(!identity)remember(get(key),false)
    else if(sessions.get(get('iberia.primary'))?.data)primary=get('iberia.primary')
    if(primary)put('iberia.primary',primary)
    draw()
    if(location.hash==='#perfil'&&page.dataset.player)showAccount()
  })
  async function start(g){
    const id=++attempt
    $('#auth-games').replaceChildren()
    $('#authorize').hidden=true
    status('#auth-code','')
    status('#auth-info',titles[g])
    try{
      const auth=await request('start',null,{game:g})
      if(id!==attempt)return
      const url=new URL(auth.link)
      if(url.protocol!=='https:'||!/(^|\.)puup\.si$/.test(url.hostname))throw Error('invalid link')
      status('#auth-code',auth.code)
      status('#auth-info',say('Check the code on PUUP, then allow access to ','Comprueba el c\u00f3digo en PUUP y autoriza a ')+titles[g])
      $('#authorize').href=url.href
      $('#authorize').hidden=false
      const end=Date.now()+1000*(auth.expires_in||600)
      while(id===attempt&&Date.now()<end){
        await new Promise(resolve=>setTimeout(resolve,1000*Math.max(3,auth.interval||3)))
        if(id!==attempt)return
        const result=await request('token',null,{poll:auth.poll})
        if(id!==attempt){if(result.token)await request('logout',result.token,{});return}
        if(result.status==='waiting')continue
        if(result.status!=='ok'||!result.token)throw Error(result.status)
        put(storeKey(g),result.token)
        if(!primary)put('iberia.primary',g)
        await activate(g,result.token)
        if(id!==attempt)return
        dialog.close()
        draw()
        const frame=$(g==='co2'?'#combat-online-2:not([hidden]) iframe':'#combat-reloaded:not([hidden]) iframe')
        if(frame&&(g==='co2'||currentGame()===g))frame.src=frame.dataset.src
        else showAccount()
        return
      }
      throw Error('expired')
    }catch(e){
      if(id!==attempt)return
      $('#authorize').hidden=true
      status('#auth-code','')
      status('#auth-info',e.message==='account mismatch'?say('Use the same PUUP account for all games.','Usa la misma cuenta PUUP para todos los juegos.'):say('Authorization failed or expired.','La autorizaci\u00f3n ha fallado o ha caducado.'))
      $('#auth-games').append(button(say('Retry','Reintentar'),()=>start(g)))
    }
  }
  function launch(g){
    if(!enabled)return
    if(!dialog.open)dialog.showModal()
    $('#authorize').hidden=true
    status('#auth-code','')
    status('#auth-info',say('Choose a game to authorize with your Combat Online account.','Elige un juego para vincularlo a tu cuenta de Combat Online.'))
    $('#auth-games').replaceChildren(...games.map(k=>button(titles[k],()=>start(k))))
    if(games.includes(g))start(g)
  }
  $('#cancel-auth').onclick=()=>dialog.close()
  dialog.onclose=()=>{attempt++;$('#authorize').removeAttribute('href')}
  function draw(){
    const area=$('#synced')
    area.replaceChildren()
    const img=$('#portrait')
    img.hidden=true
    if(identity){
      if(/^https:\/\//.test(identity.avatar||'')){
        img.onerror=()=>img.hidden=true
        img.src=identity.avatar
        img.hidden=false
      }
      const co=identity.co||{}
      const info=node('div','')
      info.className='sync-row'
      info.append(node('h3',co.rank||'Combat Online'),node('span',[identity.country,identity.registered?new Date(identity.registered*1000).toLocaleDateString():''].filter(Boolean).join(' / ')))
      const progress=node('p','')
      progress.textContent=[say('Level','Nivel')+' '+(co.level??'-'),(co.xp??0)+' / '+(co.next_level_xp??'-')+' XP',(co.gold??0)+' '+say('gold','oro')].join('   /   ')
      const inventory=node('details','')
      inventory.append(node('summary',say('Items and clans','Objetos y clanes')),node('p',(co.items||[]).map(i=>i.name||i).join(', ')||'-'),node('p',(co.clans||[]).map(c=>'['+c.tag+'] '+c.name).join(', ')||'-'))
      info.append(progress,inventory)
      area.append(info)
    }
    for(const g of games){
      const session=sessions.get(g)
      const row=node('div','')
      row.className='sync-row'
      row.append(node('h3',titles[g]))
      if(!session?.me||!session.data)row.append(button(say('Link','Vincular'),()=>launch(g)))
      const stats=session?.data?.stats||sessions.get(primary)?.me?.games?.[g]
      if(stats){
        const dl=node('dl','')
        for(const [k,es] of Object.entries(labels)){
          const value=stats[k]??0, pair=node('div','')
          pair.append(node('dt',say(k,es)),node('dd',k==='playtime'?Math.floor(value/3600)+'h '+Math.floor(value%3600/60)+'m':Number(value).toLocaleString()))
          dl.append(pair)
        }
        row.append(dl)
      }
      area.append(row)
    }
    drawFollowing()
    window.dispatchEvent(new Event('iberia-profile'))
  }
  function following(){
    const saved=sessions.get(primary)?.data?.save?.iberiaFollowing
    if(Array.isArray(saved))return saved.filter(valid)
    try{return JSON.parse(get('iberia.follow.'+(identity?.id||'guest'))||'[]').filter(valid)}catch{return []}
  }
  async function save(g,payload){
    const session=sessions.get(g)
    if(!session?.data)throw Error('missing save')
    const job=saveQueue.then(async()=>{
      if(sessions.get(g)!==session)throw Error('session changed')
      for(let n=0;n<2;n++){
        const update={...payload,version:session.data.version}
        if(payload.save){
          update.save={...session.data.save,...payload.save}
          if(new TextEncoder().encode(JSON.stringify(update.save)).length>65536)throw Error('64 KB')
        }
        try{return await api(g,'data',update)}catch(e){
          if(e.status!==409||n)throw e
          await api(g,'data')
        }
      }
    })
    saveQueue=job.catch(()=>{})
    return job
  }
  function drawFollowing(){
    const names=following()
    $('#friends').replaceChildren(...names.map(name=>button(name,()=>lookup(name))))
    window.dispatchEvent(new Event('iberia-follow'))
    $('#network').hidden=!names.length
    $('#network-list').replaceChildren(...names.map(name=>button(name,()=>lookup(name))))
    $('#following').replaceChildren(...names.map(name=>button(name,()=>lookup(name))))
    if(!names.length)$('#following').append(node('span',say('Follow a player from the ranking.','Sigue a un jugador desde el ranking.')))
  }
  function lookup(name){
    if(!profile.open)profile.showModal()
    $('#profile-name').value=name
    $('#profile-find').requestSubmit()
  }
  $('#discover').onclick=()=>{openProfile(null);$('#profile-name').focus()}
  window.renderSocial=row=>{
    window.sharedProfile?.(row)
    $('#social-actions').hidden=!row
    if(!row)return
    const name=row[4], names=following(), active=names.includes(name)
    status('#follow',active?say('Unfollow','Dejar de seguir'):say('Follow','Seguir'))
    $('#share-player').href=location.pathname+'?player='+encodeURIComponent(name)+'#ranking'
    $('#follow').onclick=async()=>{
      const next=active?names.filter(n=>n!==name):[name,...names].slice(0,100)
      $('#follow').disabled=true
      try{
        if(identity)await save(primary,{save:{iberiaFollowing:next}})
        put('iberia.follow.'+(identity?.id||'guest'),JSON.stringify(next))
        drawFollowing()
        if(selectedPlayer===row)window.renderSocial(row)
      }catch{status('#profile-status',say('Could not save.','No se pudo guardar.'))}
      finally{$('#follow').disabled=false}
    }
  }
  window.iberia={
    ready,lookup,following,launch,
    player:()=>identity,
    data:g=>sessions.get(g)?.data,
    async publish(g,share,remove){
      if(!games.includes(g)||!sessions.get(g)?.me)throw Error('account')
      const session=sessions.get(g)
      const res=await fetch('https://iberia-community.project1beria-games.workers.dev/'+g+'?skins='+(share?'1':'0'),{
        method:remove?'DELETE':'POST',headers:{Authorization:'Bearer '+session.token},credentials:'omit',redirect:'error'
      })
      if(!res.ok)throw Error('publish')
    }
  }
  const linkName=new URLSearchParams(location.search).get('player')
  if(valid(linkName))lookup(linkName)
  function clearAccount(){
    version++
    player=zombie=null
    state=zombieState=''
    identity=primary=null
    render();draw()
    if(location.hash==='#perfil'){history.replaceState(null,'','#inicio');showTab()}
  }
  async function logout(){
    attempt++
    await saveQueue
    const calls=games.map(g=>{
      const token=get(storeKey(g))||sessions.get(g)?.token
      put(storeKey(g),'')
      return token?request('logout',token,{}):Promise.resolve()
    })
    sessions.clear()
    remember('')
    clearAccount()
    const results=await Promise.allSettled(calls)
    if(results.some(r=>r.status==='rejected'))notice(say('Signed out here. PUUP could not confirm revocation.','Sesi\u00f3n local cerrada. PUUP no pudo confirmar la revocaci\u00f3n.'))
  }
  async function reload(publicStats=true){
    await ready
    await saveQueue
    for(const [g] of sessions)try{await api(g,'me');await api(g,'data')}catch{notice(say('Sync unavailable','Sincronizaci\u00f3n no disponible'))}
    draw()
    if(publicStats&&page.dataset.player)refresh()
  }
  const gameOrigin='https://iberia-reloaded.project1beria-games.workers.dev'
  const currentGame=()=>$('#edition').value==='cr2'?'cr2':'cr'
  $('#account').onclick=async()=>{
    await ready
    if(page.dataset.player){showAccount();reload(false)}
    else launch(location.hash==='#combat-reloaded'?currentGame():location.hash==='#combat-online-2'?'co2':null)
  }
  $('[data-puup]').onclick=()=>launch()
  $('#refresh-account').onclick=reload
  $('#forget-account').onclick=logout
  $('#account-ranking').onclick=()=>{
    $('#player-name').value=$('#zombie-name').value=players.search=page.dataset.player
    $('#tab-ranking').click()
    if(started.ranking)loadPlayers(true)
    showHunters()
  }
  $('#language').addEventListener('change',()=>{if(page.dataset.player)render();draw();window.renderSocial(selectedPlayer)})
  addEventListener('hashchange',()=>{if(!page.hidden)reload()})
  addEventListener('storage',e=>{
    if(games.some(g=>e.key===storeKey(g))||e.key===null)location.reload()
  })
  addEventListener('message',async e=>{
    const co2Origin='https://iberia-co2.project1beria-games.workers.dev'
    const co2=e.origin===co2Origin
    const f=$(co2?'#combat-online-2 iframe':'#combat-reloaded iframe')
    if(!enabled||e.source!==f.contentWindow||e.origin!==(co2?co2Origin:gameOrigin)||f.src!==f.dataset.src)return
    if(co2&&e.data==='cr-check'){
      f.contentWindow.postMessage('cr-confirm',co2Origin)
      return
    }
    const g=co2?'co2':currentGame(),port=e.ports[0]
    if(e.data?.type!=='iberia-account'||e.data.game!==g||!port)return
    await ready
    const session=sessions.get(g)
    port.onmessage=async({data:{id,op,payload}})=>{
      try{
        if(op==='discover'){openProfile(null);$('#profile-name').focus();return}
        if(op==='ranking'){
          const offset=Number(payload?.offset)
          if(!Number.isSafeInteger(offset)||offset<0)throw Error('offset')
          const result=(await window.communityRows(g,offset)).map(p=>[String(p.rank),p.id,'',p.country,p.name,String(p.xp),p.country])
          port.postMessage({id,result})
          return
        }
        if(op==='public'&&valid(payload?.name)){lookup(payload.name);return}
        if(op==='profile'){
          if(session?.me&&session?.data)showAccount()
          else launch(g)
          return
        }
        if(!session?.me||session!==sessions.get(g))throw Error('signed out')
        let result
        if(op==='save'){
          const patch={}
          if(payload.save)patch.save={prefs:payload.save.prefs,score:payload.save.score}
          if(payload.add)patch.add=Object.fromEntries(Object.entries(payload.add).filter(([k,v])=>Object.hasOwn(labels,k)&&Number.isSafeInteger(v)&&v>=0))
          result=await save(g,patch)
        }else if(op==='load')result=await api(g,'data')
        else if(op==='logout')await logout()
        else throw Error('unknown action')
        port.postMessage({id,result})
      }catch(err){port.postMessage({id,error:err.status||500})}
    }
    port.postMessage({init:true,player:session?.me?.player,data:session?.data})
  })
})()
