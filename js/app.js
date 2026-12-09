// Zenna — app logic. Data model is unchanged from v1 so saved days keep loading:
//   collection data/users/<id>:  d-YYYY-MM-DD {pu,su,br,st,study,nf,c:{id:val},j,u}   and   cfg {habits,goals,u}
{
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad = n => String(n).padStart(2, '0');
const key = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const parse = k => { const [y,m,d] = k.split('-').map(Number); return new Date(y, m-1, d); };
const shift = (k, n) => { const d = parse(k); d.setDate(d.getDate()+n); return key(d); };
const TODAY = key(new Date());
const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const WDAYS = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const LS = 'ascent-v1';
const TITLES = [[50,'Sovereign'],[35,'Ascendant'],[20,'Warden'],[10,'Ironbound'],[5,'Initiate'],[1,'Unawakened']];

let days = {};
let cfg = {habits: [], goals: {pu: 50, su: 50, br: 30, st: 8000}, u: 0};
let col = null, view = new Date(), metric = 'pu', sheetKey = null, newKind = 'tick';
view.setDate(1);
const timers = {};

/* ---------- habits ---------- */
const G = () => ({pu: 50, su: 50, br: 30, st: 8000, ...(cfg.goals || {})});
const CORE = () => [
  {f:'pu', name:'Push-ups', kind:'num',  c:'--pu', step:5,   goal:G().pu},
  {f:'su', name:'Sit-ups',  kind:'num',  c:'--su', step:5,   goal:G().su},
  {f:'br', name:'Back rows', kind:'num', c:'--br', step:5,   goal:G().br},
  {f:'st', name:'Steps',    kind:'num',  c:'--st', step:500, goal:G().st},
  {f:'study', name:'Study', kind:'tick', c:'--sd'},
  {f:'nf', name:'No-Fap',   kind:'tick', c:'--nf'},
];
const ALL = () => [...CORE(), ...cfg.habits.map(h => ({f:'c', cid:h.id, name:h.name, kind:h.kind, c:'--cx', step:1}))];
const get = (k, h) => { const d = days[k] || {}; return h.cid ? (d.c || {})[h.cid] : d[h.f]; };
const frac = (k, h) => { const v = get(k, h);
  if (h.kind === 'tick') return v === 1 ? 1 : 0;
  if (h.goal) return Math.min(1, (+v || 0) / h.goal);
  return (+v || 0) > 0 ? 1 : 0; };
const counted = () => ALL().filter(h => h.kind === 'tick' || h.goal);
const cleared = k => !!days[k] && counted().every(h => frac(k, h) >= 1);
const score = k => { const hs = counted(); return hs.reduce((a, h) => a + frac(k, h), 0) / hs.length; };
const xpOf = d => { let x = (d.pu||0) + (d.su||0) + (d.br||0) + Math.floor((d.st||0)/100) + (d.study===1?50:0) + (d.nf===1?50:0);
  for (const v of Object.values(d.c || {})) x += v === 1 ? 20 : 0; return x; };

/* ---------- storage + sync ---------- */
function loadLocal(){ try { const o = JSON.parse(localStorage.getItem(LS) || '{}'); if (o.days) days = o.days; if (o.cfg) cfg = o.cfg; } catch(e){} }
function saveLocal(){ try { localStorage.setItem(LS, JSON.stringify({days, cfg})); } catch(e){} }
function setSync(t, c){ const s = $('#sync'); s.className = 'sync ' + (c || ''); s.title = t; }
function write(id, obj, delay){
  saveLocal(); if (!col) return;
  clearTimeout(timers[id]); setSync('Saving…');
  timers[id] = setTimeout(() => { delete timers[id];
    col.doc(id).set(obj).then(() => setSync('Synced', 'ok'))
      .catch(() => setSync('Save failed. Kept on this device; it retries on your next change.', 'bad')); }, delay ?? 400);
}
function setVal(k, h, v, delay){
  const d = {...(days[k] || {})};
  if (h.cid) d.c = {...(d.c || {}), [h.cid]: v}; else d[h.f] = v;
  d.u = Date.now(); days[k] = d; write('d-' + k, d, delay); render();
}
function setJournal(k, text){ days[k] = {...(days[k] || {}), j: text, u: Date.now()}; write('d-' + k, days[k], 900); renderLight(); }
function setCfg(patch){ cfg = {...cfg, ...patch, u: Date.now()}; write('cfg', cfg, 300); render(); }

/* ---------- streaks / stats ---------- */
function streak(p){ let k = TODAY; if (!p(k)) k = shift(k, -1); let n = 0; while (p(k) && n < 5000){ n++; k = shift(k, -1); } return n; }
function best(p){ const ks = Object.keys(days).sort(); if (!ks.length) return 0; let k = ks[0], b = 0, c = 0, i = 0;
  while (k <= TODAY && i < 5000){ if (p(k)){ c++; b = Math.max(b, c); } else c = 0; k = shift(k, 1); i++; } return b; }

/* ---------- render: header ---------- */
function renderLevel(){
  let xp = 0; for (const d of Object.values(days)) xp += xpOf(d);
  const lv = Math.floor(Math.sqrt(xp / 60)) + 1, lo = 60 * (lv-1)**2, hi = 60 * lv**2;
  $('#lvN').textContent = 'Level ' + lv;
  $('#lvTitle').textContent = TITLES.find(t => lv >= t[0])[1];
  $('#xpBar').style.width = Math.min(100, (xp - lo) / (hi - lo) * 100) + '%';
  $('#xpTxt').textContent = `${xp.toLocaleString()} XP, ${(hi - xp).toLocaleString()} to level ${lv + 1}`;
}

/* ---------- render: ring ---------- */
function renderRing(){
  const hs = CORE(), W = 240, sw = 10, gap = 3;
  let out = '';
  hs.forEach((h, i) => {
    const r = W/2 - sw/2 - 6 - i * (sw + gap), C = 2 * Math.PI * r, p = frac(TODAY, h);
    out += `<circle cx="120" cy="120" r="${r}" stroke="var(--track)" stroke-width="${sw}"/>`;
    out += `<circle class="arc" cx="120" cy="120" r="${r}" stroke="var(${h.c})" stroke-width="${sw}" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - Math.max(p, .001))}" opacity="${p ? 1 : 0}"/>`;
  });
  const ring = $('#ring');
  if (ring.children.length !== hs.length * 2) ring.innerHTML = out;
  else { // update in place so arcs animate
    const tmp = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); tmp.innerHTML = out;
    [...tmp.children].forEach((n, i) => { const o = ring.children[i];
      if (o) for (const a of ['stroke-dasharray','stroke-dashoffset','opacity','r']) o.setAttribute(a, n.getAttribute(a)); });
  }
  const done = counted().filter(h => frac(TODAY, h) >= 1).length, all = counted().length;
  $('#ringN').textContent = `${done}/${all}`;
  $('#ringL').textContent = done === all ? 'all cleared' : 'quests done';
}

/* ---------- render: rows (today + sheet) ---------- */
function rowsHTML(k){
  const fut = k > TODAY;
  return ALL().map(h => {
    const v = get(k, h), id = `${k}-${h.cid || h.f}`;
    const attrs = `data-k="${k}" data-f="${h.f}"${h.cid ? ` data-c="${esc(h.cid)}"` : ''}`;
    const lab = `<span class="dot" style="--c:var(${h.c})"></span><label for="i-${esc(id)}">${esc(h.name)}${h.goal ? `<span class="goal">of ${h.goal.toLocaleString()}</span>` : ''}</label>`;
    if (h.kind === 'tick') return `<div class="row">${lab}<button class="sw" id="i-${esc(id)}" role="switch" aria-checked="${v === 1}" style="--c:var(${h.c})" ${attrs}${fut ? ' disabled' : ''}></button></div>`;
    return `<div class="row">${lab}<div class="step"><button type="button" aria-label="Less" data-step="-${h.step}" ${attrs}${fut ? ' disabled' : ''}>−</button><input type="number" min="0" inputmode="numeric" id="i-${esc(id)}" value="${esc(v ?? '')}" placeholder="0" ${attrs}${fut ? ' disabled' : ''}><button type="button" aria-label="More" data-step="${h.step}" ${attrs}${fut ? ' disabled' : ''}>+</button></div></div>`;
  }).join('');
}
const typing = el => el.contains(document.activeElement) && /INPUT|TEXTAREA/.test(document.activeElement.tagName);
function renderToday(){
  const d = new Date();
  $('#dateH').textContent = `${WDAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]}`;
  const y = shift(TODAY, -1), st = $('#status');
  if (cleared(TODAY)){ st.textContent = 'Every quest cleared. That is a full day.'; st.className = 'status win'; }
  else if (days[y] && !cleared(y) && streak(cleared) === 0 && best(cleared) > 0){ st.textContent = 'Yesterday slipped. Clear today and the streak starts again.'; st.className = 'status warn'; }
  else { st.textContent = 'From A to Z, one day at a time.'; st.className = 'status'; }
  if (!typing($('#todayRows'))) $('#todayRows').innerHTML = rowsHTML(TODAY);
  if (document.activeElement !== $('#jr')) $('#jr').value = (days[TODAY] || {}).j || '';
}

/* ---------- render: streaks ---------- */
function renderStreaks(){
  const list = [['Full days', cleared, '--ink'], ['Study', k => (days[k]||{}).study === 1, '--sd'], ['No-Fap', k => (days[k]||{}).nf === 1, '--nf']];
  for (const h of cfg.habits.filter(h => h.kind === 'tick')) list.push([h.name, k => ((days[k]||{}).c||{})[h.id] === 1, '--cx']);
  $('#streaks').innerHTML = list.map(([n, p, c]) => { const s = streak(p);
    return `<div class="stk ${s ? '' : 'cold'}" style="--c:var(${c})"><b>${s}</b><span>${esc(n)}</span><small>${s === 1 ? 'day' : 'days'} in a row, best ${best(p)}</small></div>`; }).join('');
}

/* ---------- render: calendar ---------- */
function renderCal(){
  const y = view.getFullYear(), m = view.getMonth(), n = new Date(y, m+1, 0).getDate(), lead = new Date(y, m, 1).getDay();
  $('#mTitle').textContent = `${MONTHS[m]} ${y}`;
  let h = ['S','M','T','W','T','F','S'].map(w => `<div class="wd">${w}</div>`).join('');
  h += '<div class="blank"></div>'.repeat(lead);
  for (let i = 1; i <= n; i++){
    const k = key(new Date(y, m, i)), fut = k > TODAY, p = fut ? 0 : (days[k] ? score(k) : 0);
    const cls = ['day', fut && 'fut', k === TODAY && 'now', !fut && cleared(k) && 'full', p > .55 && 'hi'].filter(Boolean).join(' ');
    h += `<button class="${cls}" style="--p:${p.toFixed(2)}" ${fut ? 'disabled' : `data-open="${k}"`} aria-label="${i} ${MONTHS[m]}${cleared(k) ? ', cleared' : ''}">${i}</button>`;
  }
  $('#cal').innerHTML = h;
}

/* ---------- render: chart ---------- */
function renderChart(){
  const s = $('#chart'), W = s.clientWidth, H = s.clientHeight; if (!W) return;
  const names = {pu:'Push-ups', su:'Sit-ups', br:'Back rows', st:'Steps'};
  $('#cTitle').textContent = `${names[metric]} in ${MONTHS[view.getMonth()]}`;
  const y0 = view.getFullYear(), m0 = view.getMonth(), n = new Date(y0, m0+1, 0).getDate(), g = G()[metric];
  const ks = [...Array(n)].map((_, i) => key(new Date(y0, m0, i+1)));
  const vs = ks.map(k => +((days[k] || {})[metric]) || 0);
  const mx = Math.max(g, ...vs, 1) * 1.15, L = 44, R = 12, T = 14, B = 28, pw = W - L - R, ph = H - T - B;
  const x = i => L + (n === 1 ? pw/2 : i * pw / (n - 1)), y = v => T + ph - v / mx * ph;
  const col = `var(--${metric})`, fmt = v => v >= 1000 ? (v/1000).toFixed(v >= 10000 ? 0 : 1) + 'k' : Math.round(v);
  let o = `<defs><linearGradient id="fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${col}" stop-opacity=".28"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></linearGradient></defs>`;
  for (let i = 0; i <= 3; i++){ const v = mx / 3 * i;
    o += `<line x1="${L}" x2="${W-R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--hair)"/><text x="${L-8}" y="${y(v)+4}" text-anchor="end" font-size="12" fill="var(--mute)">${fmt(v)}</text>`; }
  const last = ks.findLastIndex(k => k <= TODAY);
  if (last >= 0){
    const pts = vs.slice(0, last + 1).map((v, i) => `${x(i)},${y(v)}`);
    o += `<path d="M${x(0)},${y(0)} L${pts.join(' L')} L${x(last)},${y(0)} Z" fill="url(#fill)"/>`;
    o += `<polyline points="${pts.join(' ')}" fill="none" stroke="${col}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>`;
    vs.slice(0, last + 1).forEach((v, i) => { if (v) o += `<circle cx="${x(i)}" cy="${y(v)}" r="${v >= g ? 4.5 : 3}" fill="${v >= g ? col : 'var(--bg)'}" stroke="${col}" stroke-width="2"/>`; });
  }
  o += `<line x1="${L}" x2="${W-R}" y1="${y(g)}" y2="${y(g)}" stroke="var(--ink)" stroke-opacity=".5" stroke-dasharray="4 5"/>`;
  o += `<text x="${W-R}" y="${y(g)-8}" text-anchor="end" font-size="12" fill="var(--mute)">target ${g.toLocaleString()}</text>`;
  const every = W < 520 ? 7 : 3;
  ks.forEach((k, i) => { if (i % every === 0 || i === n-1) o += `<text x="${x(i)}" y="${H-6}" text-anchor="middle" font-size="12" fill="var(--mute)">${i+1}</text>`; });
  s.innerHTML = o;
}

/* ---------- render: settings + sheet ---------- */
function renderSettings(){
  $('#hList').innerHTML = cfg.habits.length
    ? cfg.habits.map(h => `<div class="hl"><span>${esc(h.name)} <span class="mute small">${h.kind === 'tick' ? 'tick' : 'number'}</span></span><button data-del="${esc(h.id)}">Remove</button></div>`).join('')
    : '<p class="mute small">No extra quests yet. Add anything you want to show up for daily.</p>';
  const g = G();
  for (const [id, f] of [['#gPu','pu'],['#gSu','su'],['#gBr','br'],['#gSt','st']]) if (document.activeElement !== $(id)) $(id).value = g[f];
}
function renderSheet(){
  if (!sheetKey) return; const d = parse(sheetKey);
  $('#sheetH').textContent = `${WDAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]}`;
  if (!typing($('#sheetRows'))) $('#sheetRows').innerHTML = rowsHTML(sheetKey);
  if (document.activeElement !== $('#sheetJ')) $('#sheetJ').value = (days[sheetKey] || {}).j || '';
}
function openSheet(k){ sheetKey = k; renderSheet(); $('#sheet').classList.add('on'); $('#scrim').classList.add('on'); setTimeout(() => $('#sheetX').focus(), 50); }
function closeSheet(){ sheetKey = null; $('#sheet').classList.remove('on'); $('#scrim').classList.remove('on'); }

function renderLight(){ renderLevel(); renderStreaks(); renderCal(); }
function render(){ renderLevel(); renderRing(); renderToday(); renderStreaks(); renderCal(); renderChart(); renderSettings(); renderSheet(); }

/* ---------- events ---------- */
const habitOf = el => ALL().find(h => el.dataset.c ? h.cid === el.dataset.c : (h.f === el.dataset.f && !h.cid));
document.addEventListener('click', e => {
  const sw = e.target.closest('.sw');
  if (sw && !sw.disabled){ const h = habitOf(sw); if (h) setVal(sw.dataset.k, h, get(sw.dataset.k, h) === 1 ? 0 : 1); return; }
  const st = e.target.closest('[data-step]');
  if (st && !st.disabled){ const h = habitOf(st); if (!h) return;
    const nv = Math.max(0, (+get(st.dataset.k, h) || 0) + (+st.dataset.step));
    const inp = st.parentElement.querySelector('input'); if (inp) inp.value = nv;
    setVal(st.dataset.k, h, nv, 700); return; }
  const op = e.target.closest('[data-open]'); if (op){ openSheet(op.dataset.open); return; }
  const del = e.target.closest('[data-del]');
  if (del){ if (del.classList.contains('sure')) setCfg({habits: cfg.habits.filter(h => h.id !== del.dataset.del)});
    else { del.classList.add('sure'); del.textContent = 'Tap again to remove'; } }
});
document.addEventListener('change', e => {
  const el = e.target; if (!el.matches('.step input')) return; const h = habitOf(el); if (!h) return;
  setVal(el.dataset.k, h, el.value === '' ? null : Math.max(0, Math.round(+el.value)));
});
$('#jr').addEventListener('input', e => setJournal(TODAY, e.target.value));
$('#sheetJ').addEventListener('input', e => sheetKey && setJournal(sheetKey, e.target.value));
document.addEventListener('focusout', () => setTimeout(() => { if (document.activeElement === document.body) render(); }, 60));
$('#scrim').onclick = closeSheet; $('#sheetX').onclick = closeSheet;
document.addEventListener('keydown', e => { if (e.key === 'Escape' && sheetKey) closeSheet(); });
$('#mPrev').onclick = () => { view.setMonth(view.getMonth() - 1); render(); };
$('#mNext').onclick = () => { view.setMonth(view.getMonth() + 1); render(); };
$('#mNow').onclick = () => { view = new Date(); view.setDate(1); render(); };
$('#seg').onclick = e => { const b = e.target.closest('button'); if (!b) return; metric = b.dataset.m;
  for (const x of $('#seg').children) x.classList.toggle('on', x === b); renderChart(); };
$('#hKind').onclick = e => { const b = e.target.closest('button'); if (!b) return; newKind = b.dataset.k;
  for (const x of $('#hKind').children) x.classList.toggle('on', x === b); };
$('#hForm').onsubmit = e => { e.preventDefault(); const n = $('#hName').value.trim(); if (!n) return;
  setCfg({habits: [...cfg.habits, {id: 'h' + Date.now().toString(36), name: n, kind: newKind}]}); $('#hName').value = ''; };
for (const [id, f] of [['#gPu','pu'],['#gSu','su'],['#gBr','br'],['#gSt','st']])
  $(id).onchange = e => setCfg({goals: {...G(), [f]: Math.max(0, +e.target.value || 0)}});
$('#csv').onclick = async () => {
  const hs = cfg.habits, q = s => '"' + String(s ?? '').replace(/"/g, '""') + '"';
  const rows = [['date','pushups','situps','backrows','steps','study','nofap', ...hs.map(h => h.name), 'journal'].map(q).join(',')];
  for (const k of Object.keys(days).sort()){ const d = days[k];
    rows.push([k, d.pu, d.su, d.br, d.st, d.study, d.nf, ...hs.map(h => (d.c || {})[h.id]), d.j].map(q).join(',')); }
  try { await navigator.clipboard.writeText(rows.join('\n')); $('#csvMsg').textContent = 'Copied. Paste it into Excel or Sheets.'; }
  catch(err){ $('#csvMsg').textContent = 'Your browser blocked the copy.'; }
};
const roChart = new ResizeObserver(renderChart); roChart.observe($('#chart'));

/* ---------- sync: per-doc last write wins on u ---------- */
function apply(snap){
  const live = !snap.metadata?.fromCache; let changed = false; const seen = new Set();
  for (const doc of snap.docs){ const id = doc.id, r = doc.data(); seen.add(id); if (timers[id]) continue;
    if (id === 'cfg'){ if ((r.u || 0) >= (cfg.u || 0)){ cfg = {habits: [], goals: {pu:50, su:50, br:30, st:8000}, ...r}; changed = true; } else if (live) write('cfg', cfg, 0); continue; }
    if (!id.startsWith('d-')) continue; const k = id.slice(2), l = days[k];
    if (!l || (r.u || 0) >= (l.u || 0)){ days[k] = {...r}; changed = true; } else if (live) write(id, l, 0);
  }
  if (live){ for (const k of Object.keys(days)) if (!seen.has('d-' + k) && days[k].u) write('d-' + k, days[k], 0);
    if (!seen.has('cfg') && cfg.u) write('cfg', cfg, 0); setSync('Synced', 'ok'); }
  if (changed){ saveLocal(); render(); }
}

loadLocal(); render();
(async () => {
  const fail = m => setSync(m, 'bad');
  const t = setTimeout(() => { if (!col) fail('Cloud not reachable yet. Saving on this device.'); }, 15000);
  try {
    const db = await window.claude?.use('db'), user = await window.claude?.use('user');
    if (!db || !user){ clearTimeout(t); return fail('Open Zenna inside Claude, signed in, to sync. Saving on this device only.'); }
    const id = await user.id(); col = db.collection('data/users/' + id);
    col.onSnapshot(s => { clearTimeout(t); apply(s); }, () => { clearTimeout(t); fail('Sync error. Saving on this device.'); });
    try { const dk = await window.claude.use('desktop'); const st = await dk?.install?.state?.();
      if (st === 'available'){ const b = $('#inst'); b.hidden = false; b.onclick = () => dk.install.request(); } } catch(e){}
  } catch(e){ clearTimeout(t); fail('Sync unavailable. Saving on this device only.'); }
})();
}
