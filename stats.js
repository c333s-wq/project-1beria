// Ranking and Maps tabs.
//  (The ranking tables were removed; the server ranking is still used to find players by name.)
//  - Player search: the Combat Online server's ranking
//    (play.puup.si bl_Ranking.php: rank|id|role|country|name|points|flag, 7 a page).
//  - Zombie hunters: notes the Combat Online 1.6 game publishes on public Nostr relays when a
//    logged-in player kills zombies (kind 30078, tag co-zombie-kills, {name, kills}); one per
//    player and browser, the newest kept, added up by name here.
//  - Maps: the server's community maps (bl_GetMapList2.php, 9 a page) or the Combat Online 1.6
//    catalogue (Hugging Face dataset).
const API = 'https://play.puup.si/PHP/Combat5/'
const PACKS = 'https://huggingface.co/datasets/deaddev3/combat-online-packs/resolve/main/'
const ZOMBIE_TAG = 'co-zombie-kills'
const RELAYS = ['wss://relay.nostr.net', 'wss://nos.lol', 'wss://nostr.mom', 'wss://offchain.pub', 'wss://relay.primal.net', 'wss://relay.snort.social']
const $ = selector => document.querySelector(selector)
const spanish = () => document.documentElement.lang === 'es'
const say = (en, es) => spanish() ? es : en

async function post(file, fields) {
  const response = await fetch(API + file, {method: 'POST', body: new URLSearchParams(fields)})
  if (!response.ok) throw Error(response.status)
  return response.text()
}
const rows = text => text.split('/').filter(Boolean).map(row => row.split('|'))
function cell(row, text, className) {
  const td = document.createElement('td')
  td.textContent = text
  if (className) td.className = className
  row.append(td)
}
function status(id, text) { $(id).textContent = text }

// The players whose name has the search in it.
async function ranking(search, offset = 0) {
  const text = await post('bl_Ranking.php', {offset: String(offset), search})
  return rows(text).filter(r => r.length >= 6 && /^\d+$/.test(r[1]) && r[4])
}
const profile = $('#profile')
let selectedPlayer, profileRequest = 0
function showHunterStats(hunter) {
  $('#hunter-card').hidden = !hunter
  if (!hunter) return
  const kills = hunter.kills.toLocaleString(spanish() ? 'es-ES' : 'en-US')
  status('#hunter-count', '#' + hunter.rank + '  ·  ' + kills + say(' zombie kills', ' zombis eliminados'))
}
function matchingHunter(name) {
  return hunters?.find(h => h.name.trim().toLowerCase() === name.trim().toLowerCase())
}
function renderPlayer(r, message = '', hunter = r && matchingHunter(r[4])) {
  selectedPlayer = r
  window.renderSocial?.(r)
  showHunterStats(hunter)
  status('#profile-title', r?.[4] || hunter?.name || say('Player profile', 'Perfil de jugador'))
  status('#profile-status', message || say('Public profile', 'Perfil público'))
  const list = $('#profile-stats')
  list.replaceChildren()
  list.hidden = !r
  if (!r) return
  const values = [
    [say('Rank', 'Puesto'), '#' + r[0]],
    [say('Points', 'Puntos'), r[5]],
    ['ID', r[1]],
    [say('Account', 'Cuenta'), r[2]],
    [say('Country', 'País'), r[3]?.toUpperCase()],
    [say('Flag', 'Bandera'), r[6]?.toUpperCase()]
  ]
  for (const [label, value] of values) {
    const item = document.createElement('div')
    const dt = document.createElement('dt'), dd = document.createElement('dd')
    dt.textContent = label
    dd.textContent = value || '—'
    item.append(dt, dd)
    list.append(item)
  }
}
function openProfile(row, hunter) {
  const request = ++profileRequest
  $('#profile-name').value = ''
  renderPlayer(row)
  profile.showModal()
  profile.scrollTop = 0
  if (hunter) {
    const name = hunter.name.trim()
    $('#profile-name').value = name
    renderPlayer(null, say('Looking up 1beria profile…', 'Buscando perfil en 1beria…'), hunter)
    findAlias(name).then(match => {
      if (request !== profileRequest) return
      renderPlayer(match, match ? say('Same nickname on 1beria', 'Mismo alias en 1beria')
        : say('No unique 1beria match found.', 'No se encontró una coincidencia única en 1beria.'), hunter)
    }).catch(() => {
      if (request === profileRequest) renderPlayer(null, say('1beria is unavailable.', '1beria no está disponible.'), hunter)
    })
    return
  }
}
async function findAlias(name) {
  const matches = new Map()
  for (let offset = 0; offset < 35; offset += 7) {
    const list = await ranking(name, offset)
    for (const r of list) {
      if (r[4].trim().toLowerCase() === name.toLowerCase()) matches.set(r[1], r)
    }
    if (list.length < 7 || matches.size > 1) break
  }
  if (matches.size === 1) return matches.values().next().value
}
function playerLink(tr, open) {
  const link = document.createElement('button')
  link.textContent = tr.cells[1].textContent
  link.setAttribute('aria-haspopup', 'dialog')
  tr.cells[1].replaceChildren(link)
  tr.onclick = open
}
$('#profile-close').onclick = () => profile.close()
profile.onclose = () => { profileRequest++ }
$('#profile-find').onsubmit = async event => {
  event.preventDefault()
  const term = $('#profile-name').value.trim()
  if (!term) return
  const request = ++profileRequest
  renderPlayer(null, say('Looking up 1beria profile…', 'Buscando perfil en 1beria…'))
  try {
    const match = await findAlias(term)
    if (request !== profileRequest) return
    if (match) renderPlayer(match)
    else renderPlayer(null, say('No exact match. Check the spelling.', 'Sin coincidencia exacta. Revisa el nombre.'))
  } catch {
    if (request === profileRequest) renderPlayer(null, say('1beria is unavailable.', '1beria no está disponible.'))
  }
}
// Zombie hunters, from the relays: each relay's notes, checked, the newest of each player and
// browser, then each name's browsers added up.
let hunters = null
function readRelay(url, seen) {
  return new Promise(resolve => {
    let ws
    const done = () => { try { ws.close() } catch {} resolve() }
    const timer = setTimeout(done, 6000)
    try { ws = new WebSocket(url) } catch { clearTimeout(timer); return resolve() }
    ws.onerror = () => { clearTimeout(timer); resolve() }
    ws.onopen = () => ws.send(JSON.stringify(['REQ', 'zk', {kinds: [30078], '#t': [ZOMBIE_TAG], limit: 5000}]))
    ws.onmessage = message => {
      let data
      try { data = JSON.parse(message.data) } catch { return }
      if (data[0] === 'EOSE') { clearTimeout(timer); done() }
      if (data[0] !== 'EVENT' || !data[2]) return
      const event = data[2], d = event.tags?.find(t => t[0] === 'd')?.[1] || ''
      const key = event.pubkey + '|' + d
      if ((seen.get(key)?.created_at || 0) >= event.created_at) return
      seen.set(key, event)
    }
  })
}
let hunterRequest
function loadHunters() {
  if (!hunterRequest) hunterRequest = fetchHunters().finally(() => { hunterRequest = null })
  return hunterRequest
}
async function fetchHunters() {
  const seen = new Map()
  await Promise.all(RELAYS.map(url => readRelay(url, seen)))
  const totals = new Map()
  for (const event of seen.values()) {
    try {
      if (window.nostrCrypto && !window.nostrCrypto.verifyEvent(event)) continue
      const {name, kills} = JSON.parse(event.content)
      const d = event.tags.find(t => t[0] === 'd')?.[1]
      if (typeof name !== 'string' || !name.trim() || name.length > 40 || d !== ZOMBIE_TAG + ':' + name.toLowerCase()) continue
      if (!Number.isSafeInteger(kills) || kills < 1 || kills > 10000000) continue
      const entry = totals.get(name.toLowerCase()) || {name, kills: 0}
      entry.kills += kills
      totals.set(name.toLowerCase(), entry)
    } catch {}
  }
  hunters = [...totals.values()].sort((a, b) => b.kills - a.kills).map((entry, i) => ({...entry, rank: i + 1}))
  if (profile.open && selectedPlayer) showHunterStats(matchingHunter(selectedPlayer[4]))
}
// Maps.
const maps = {offset: 0, search: '', source: 'community', busy: false}
let catalogue = null
const MODES = {0: 'TDM', 1: 'DM'}
function mapCard(name, author, mode, image) {
  const card = document.createElement('article')
  const img = document.createElement('img')
  img.loading = 'lazy'; img.alt = ''; img.src = image
  img.onerror = () => { img.removeAttribute('src'); img.classList.add('none') }
  const body = document.createElement('div')
  const title = document.createElement('strong')
  title.textContent = name
  const info = document.createElement('small')
  info.textContent = [mode, author && say('by ', 'de ') + author].filter(Boolean).join(' · ')
  body.append(title, info)
  card.append(img, body)
  return card
}
async function loadMaps(reset) {
  if (maps.busy) return
  maps.busy = true
  if (reset) { maps.offset = 0; $('#map-list').replaceChildren() }
  status('#maps-status', say('Loading…', 'Cargando…'))
  try {
    let cards = [], more = false
    if (maps.source === 'community') {
      const list = rows(await post('bl_GetMapList2.php', {mode: maps.search ? 'Popular' : 'Popular', offset: String(maps.offset), search: maps.search, gameMode: ''}))
        .filter(r => r.length >= 10)
      cards = list.map(r => mapCard(r[1], r[9], MODES[r[3]] || '', API + 'MapPreview/' + encodeURIComponent(r[8]) + '.jpg'))
      maps.offset += list.length
      more = list.length >= 9
    } else {
      if (!catalogue) {
        const response = await fetch(PACKS + 'data/catalog.json')
        if (!response.ok) throw Error(response.status)
        catalogue = (await response.json()).maps
      }
      const search = maps.search.toLowerCase()
      const list = catalogue.filter(m => m[1].toLowerCase().includes(search)).slice(maps.offset, maps.offset + 24)
      cards = list.map(m => {
        const author = String(m[3]).split('|')[9] || ''
        const shard = String(Number(m[0]) % 100).padStart(2, '0')
        return mapCard(m[1], author, m[2], PACKS + 'previews/' + shard + '/csmap-' + m[0] + '.jpg')
      })
      maps.offset += list.length
      more = list.length >= 24
    }
    $('#map-list').append(...cards)
    $('#maps-more').hidden = !more
    status('#maps-status', !maps.offset ? say('No maps found.', 'No se ha encontrado ningún mapa.') : '')
  } catch {
    status('#maps-status', say('The maps could not be loaded. Try again later.', 'No se han podido cargar los mapas. Inténtalo más tarde.'))
  }
  maps.busy = false
}
function mapsNote() {
  $('#maps-note').textContent = maps.source === 'community'
    ? say('Maps made by players on the Combat Online server.', 'Mapas creados por los jugadores en el servidor de Combat Online.')
    : say('More than 22,000 Counter-Strike 1.6 maps you can play in Combat Online 1.6.', 'Más de 22.000 mapas de Counter-Strike 1.6 para jugar en Combat Online 1.6.')
}
$('#maps-more').onclick = () => loadMaps(false)
$('#map-search').onsubmit = event => {
  event.preventDefault()
  maps.search = $('#map-name').value.trim()
  maps.source = $('#map-source').value
  mapsNote()
  loadMaps(true)
}
$('#map-source').onchange = () => $('#map-search').requestSubmit()

// Placeholders follow the language; the lists load the first time their tab opens.
function placeholders() {
  for (const input of document.querySelectorAll('[data-placeholder-es]')) {
    input.dataset.placeholderEn ||= input.placeholder
    input.placeholder = spanish() ? input.dataset.placeholderEs : input.dataset.placeholderEn
  }
}
$('#language').addEventListener('change', () => { placeholders(); mapsNote() })
placeholders()
mapsNote()
let started = {maps: false}
function start() {
  if (location.hash === '#maps' && !started.maps) { started.maps = true; loadMaps(true) }
}
addEventListener('hashchange', start)
addEventListener('popstate', start)
document.querySelectorAll('a[href="#maps"]').forEach(link => link.addEventListener('click', () => setTimeout(start)))
start()
