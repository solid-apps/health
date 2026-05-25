// health — a personal health-metrics log on your pod. Manual entry of weight,
// blood pressure, resting HR, sleep, water, mood and steps, with trend
// sparklines. Your health data — the most sensitive there is — lives privately
// at /private/health/log.jsonld on YOUR pod, not Apple/Google/Samsung's cloud.
// (Web can't read wearable sensors; sensor/Apple-Health import is a later step.)

const appEl = document.getElementById('app')
const LOG = new URL('../../../private/health/log.jsonld', location.href)
const authFetch = (url, opts) => ((window.xlogin && window.xlogin.authFetch) || fetch)(url, opts)
const loggedIn = () => !!(window.xlogin && window.xlogin.id)
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
const pad2 = (n) => String(n).padStart(2, '0')
const today = (() => { const d = new Date(); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}` })()

const METRICS = [
  { key: 'weight', label: 'Weight', unit: 'kg', emoji: '⚖️' },
  { key: 'bp', label: 'Blood pressure', unit: 'mmHg', emoji: '🩸', dual: true },
  { key: 'hr', label: 'Resting HR', unit: 'bpm', emoji: '❤️' },
  { key: 'sleep', label: 'Sleep', unit: 'h', emoji: '😴' },
  { key: 'water', label: 'Water', unit: 'glasses', emoji: '💧' },
  { key: 'steps', label: 'Steps', unit: '', emoji: '👟' },
  { key: 'mood', label: 'Mood', unit: '/5', emoji: '🙂' }
]
const META = Object.fromEntries(METRICS.map((m) => [m.key, m]))

let ENTRIES = []   // [{ id, type, value, value2?, date }]

async function loadLog() {
  try { const r = await authFetch(LOG, { headers: { Accept: 'application/ld+json' } }); if (r.ok) { const d = await r.json(); if (Array.isArray(d.entries)) ENTRIES = d.entries } } catch { /* none */ }
}
async function save() {
  const doc = { '@context': { schema: 'https://schema.org/' }, '@id': '#this', '@type': 'schema:Dataset', name: 'Health log', entries: ENTRIES }
  const put = () => authFetch(LOG, { method: 'PUT', headers: { 'Content-Type': 'application/ld+json' }, body: JSON.stringify(doc, null, 2) })
  let r = await put()
  if (!r.ok && (r.status === 404 || r.status === 409)) { await authFetch(new URL('../../../private/health/', location.href), { method: 'PUT', headers: { 'Content-Type': 'text/turtle' }, body: '' }).catch(() => {}); r = await put() }
  if (!r.ok) throw new Error('save ' + r.status)
}

function toast(m) { let t = document.querySelector('.toast'); if (!t) { t = document.createElement('div'); t.className = 'toast'; document.body.appendChild(t) } t.textContent = m; t.classList.add('show'); setTimeout(() => t.classList.remove('show'), 2000) }
const ofType = (k) => ENTRIES.filter((e) => e.type === k).sort((a, b) => (a.date || '').localeCompare(b.date || ''))
const fmtVal = (m, e) => m.dual ? `${e.value}/${e.value2}` : `${e.value}`

function spark(vals) {
  if (vals.length < 2) return '<div class="spark-empty">—</div>'
  const w = 120, h = 30, min = Math.min(...vals), max = Math.max(...vals), rng = (max - min) || 1
  const pts = vals.map((v, i) => `${(i / (vals.length - 1) * w).toFixed(1)},${(h - 3 - ((v - min) / rng) * (h - 6)).toFixed(1)}`).join(' ')
  return `<svg class="spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><polyline points="${pts}"/></svg>`
}

async function render() {
  if (!loggedIn()) { appEl.innerHTML = '<h1>Health</h1><div class="signin-note">Sign in (login pill, bottom-right) to keep your health log on your pod.</div>'; return }
  appEl.innerHTML = '<p class="sub muted">Loading…</p>'
  await loadLog()
  paint()
}

function paint() {
  appEl.innerHTML = `<h1>Health</h1><p class="sub muted">Your metrics, private on your pod.</p><div class="grid"></div>`
  const grid = appEl.querySelector('.grid')
  METRICS.forEach((m) => {
    const es = ofType(m.key)
    const last = es[es.length - 1]
    const recent = es.slice(-12).map((e) => +e.value).filter((v) => !isNaN(v))
    const card = document.createElement('div'); card.className = 'card metric'
    card.innerHTML = `
      <div class="m-h"><span class="m-emoji">${m.emoji}</span><span class="m-label">${m.label}</span><button class="m-log" data-k="${m.key}">Log</button></div>
      <div class="m-val">${last ? `${fmtVal(m, last)}<small> ${m.unit}</small>` : '<span class="muted">no data</span>'}</div>
      <div class="m-foot">${spark(recent)}<span class="m-when">${last ? esc(last.date) : ''}</span></div>`
    card.querySelector('.m-log').onclick = () => logMetric(m)
    grid.appendChild(card)
  })
}

async function logMetric(m) {
  const prev = ofType(m.key).slice(-1)[0]
  let entry = { id: 'h' + Date.now(), type: m.key, date: today }
  if (m.dual) {
    const sys = prompt(`${m.label} — systolic`, prev ? prev.value : ''); if (sys == null || sys === '') return
    const dia = prompt(`${m.label} — diastolic`, prev ? prev.value2 : ''); if (dia == null || dia === '') return
    entry.value = +sys; entry.value2 = +dia
  } else {
    const v = prompt(`${m.label} (${m.unit || 'value'})`, prev ? prev.value : ''); if (v == null || v === '') return
    entry.value = +v; if (isNaN(entry.value)) { toast('Numbers only'); return }
  }
  // one entry per metric per day — replace today's if it exists
  ENTRIES = ENTRIES.filter((e) => !(e.type === m.key && e.date === today)).concat(entry)
  try { await save(); paint(); toast('logged') } catch (e) { toast(String(e.message || e)) }
}

render()
document.addEventListener('xlogin', render)
document.addEventListener('xlogout', render)
