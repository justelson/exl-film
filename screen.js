'use strict'
const byId = id => document.getElementById(id)
const player = byId('stage')
const film = byId('film')
const start = byId('start')
const back = byId('back')
const notice = byId('message')
const loading = byId('buffer')
const sections = [
  [0, 'Open water', 'coast'],
  [247, 'Ignition', 'garage'],
  [597, 'The call', 'map'],
  [725, 'Tea Valley', 'yellow'],
  [1282, 'The wrong mountain', 'shore'],
  [1525, 'The summit', 'snow'],
  [1928, 'Sakura Village', 'sakura'],
  [2423, 'Over the edge', 'flight'],
  [2591, 'Across the fields', 'fields'],
  [2892, 'Every road', 'roads'],
  [3138, 'How’s the coffee?', 'coffee'],
  [3266, 'The other side', 'bridge']
]
let pendingSeek = null
let resume = 0
let timer
let wait
const stamp = frame => [Math.floor(frame / 1440), Math.floor(frame / 24) % 60]
  .map(digit => String(digit).padStart(2, '0')).join(':')

function reveal() {
  player.classList.remove('playing')
  clearTimeout(timer)
  if (!film.paused) timer = setTimeout(() => player.classList.add('playing'), 1950)
}
function clearWait() {
  clearTimeout(wait)
  loading.hidden = true
}
function indicateWait() {
  clearWait()
  wait = setTimeout(() => {
    if (!player.hidden && film.readyState < 3 && !film.error) loading.hidden = false
  }, 600)
}
function poster() {
  if (player.hidden) return
  clearWait()
  clearTimeout(timer)
  film.pause()
  resume = film.ended || film.currentTime >= film.duration - .2 ? 0 : film.currentTime
  player.hidden = true
  for (const el of document.querySelectorAll('#screen > header, .cover, footer')) el.inert = false
  byId('verb').textContent = resume ? 'Resume' : film.ended ? 'Replay' : 'Play film'
  start.setAttribute('aria-label', resume ? 'Resume at ' + stamp(resume * 24) : 'Play The Other Side')
  start.classList.toggle('resuming', !!resume)
  start.style.setProperty('--remain', resume ? 1 - resume / film.duration : 1)
  const index = resume ? sections.findLastIndex(([frame]) => frame <= resume * 24) : -1
  const rows = document.querySelectorAll('#chapters li button')
  rows.forEach((row, i) => {
    if (i === index) row.setAttribute('aria-current', 'true')
    else row.removeAttribute('aria-current')
  })
  start.focus({preventScroll: true})
}
function failed() {
  if (player.hidden) return
  poster()
  notice.hidden = false
}
function cue() {
  if (pendingSeek === null || !film.readyState) return
  if (Math.abs(pendingSeek - film.currentTime) > .02) film.currentTime = pendingSeek
  pendingSeek = null
}
async function watch(from) {
  document.querySelector('dialog[open]')?.close()
  notice.hidden = true
  for (const el of document.querySelectorAll('#screen > header, .cover, footer')) el.inert = true
  player.hidden = false
  film.focus({preventScroll: true})
  pendingSeek = from
  if (film.error) film.load()
  // Avoid a moment of opening sound when a chapter is the first thing played.
  if (from > 0 && !film.readyState) {
    try { film.currentTime = from } catch { /* cue again at loadedmetadata */ }
  }
  indicateWait()
  cue()
  try {
    await film.play()
  } catch (error) {
    if (error.name === 'AbortError' || error.name === 'NotAllowedError') {
      reveal()
      clearWait()
    } else failed()
  }
}
for (const [frame, title, still] of sections) {
  const item = document.createElement('li')
  const button = document.createElement('button')
  const img = document.createElement('img')
  const time = document.createElement('time')
  time.textContent = stamp(frame)
  time.dateTime = 'PT' + Math.floor(frame / 24) + 'S'
  img.width = 160
  img.alt = ''
  img.loading = 'lazy'
  img.src = 'assets/' + still + '.jpg'
  button.append(img, document.createTextNode(title), time)
  button.addEventListener('click', () => watch(frame / 24))
  item.append(button)
  document.querySelector('#chapters ol').append(item)
}
for (const link of document.querySelectorAll('[data-opens]')) {
  const panel = byId(link.dataset.opens)
  link.setAttribute('aria-haspopup', 'dialog')
  link.addEventListener('click', () => {
    panel.showModal()
    panel.scrollTop = 0
  })
  panel.querySelector('.close').addEventListener('click', () => panel.close())
  panel.addEventListener('click', e => {
    const bounds = panel.getBoundingClientRect()
    if (e.target === panel && (e.clientX < bounds.left || e.clientX > bounds.right ||
        e.clientY < bounds.top || e.clientY > bounds.bottom)) panel.close()
  })
}
start.addEventListener('click', e => {
  if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return
  e.preventDefault()
  watch(resume)
})
back.addEventListener('click', poster)
film.addEventListener('loadedmetadata', cue)
film.addEventListener('waiting', indicateWait)
film.addEventListener('playing', () => { clearWait(); reveal() })
film.addEventListener('pause', () => { clearWait(); reveal() })
film.addEventListener('ended', reveal)
film.addEventListener('error', failed)
for (const name of ['pointermove','pointerdown','focusin','keydown']) player.addEventListener(name, reveal)
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !player.hidden && !document.fullscreenElement) poster()
})
