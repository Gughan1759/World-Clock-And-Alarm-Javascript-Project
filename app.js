const $ = s => document.querySelector(s), pad = n => String(n).padStart(2, '0');
const load = (k, d) => { try { return JSON.parse(localStorage.getItem('clock:' + k)) ?? d; } catch { return d; } };
const store = (k, v) => { try { localStorage.setItem('clock:' + k, JSON.stringify(v)); } catch { $('#notice').textContent = 'Could not save: browser storage is unavailable.'; } };
const DAYS = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const settings = load('settings', { hour12: true, theme: 'neon', desk: false });
let cities = load('cities', ['Europe/London', 'America/New_York']), alarms = load('alarms', []), ringing = load('ringing', []);
const own = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
const alias = tz => tz === 'Asia/Calcutta' ? 'Asia/Kolkata' : tz;
const cityName = tz => CITIES.find(c => c.tz === alias(tz))?.name || tz.split('/').pop().replace(/_/g, ' ');
const shown = () => [own(), ...cities.filter(t => alias(t) !== alias(own()))];
const el = (tag, text, onclick) => { const e = document.createElement(tag); e.textContent = text; if (onclick) e.onclick = onclick; return e; };

// Time in another zone, DST included
function zone(tz, date) {
  const p = {};
  new Intl.DateTimeFormat('en-US', { timeZone: tz, year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' })
    .formatToParts(date).forEach(x => p[x.type] = +x.value);
  const off = Math.round((Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - Math.floor(date / 60000) * 60000) / 60000);
  return { h: p.hour, m: p.minute, day: p.day, off };
}
const fmt = (h, m) => settings.hour12 ? `${h % 12 || 12}:${pad(m)} ${h < 12 ? 'am' : 'pm'}` : `${pad(h)}:${pad(m)}`;
const offset = o => `UTC${o < 0 ? '−' : '+'}${pad(Math.floor(Math.abs(o) / 60))}:${pad(Math.abs(o) % 60)}`;

// Clock
for (let i = 0; i < 60; i++) $('#marks').insertAdjacentHTML('beforeend', `<line class="${i % 5 ? '' : 'big'}" y1="-92" y2="${i % 5 ? -88 : -82}" transform="rotate(${i * 6})"/>`);
let lastSec;
function frame() {
  const n = new Date(), s = n.getSeconds() + n.getMilliseconds() / 1000, m = n.getMinutes() + s / 60;
  [['#s', s * 6], ['#m', m * 6], ['#h', (n.getHours() % 12 + m / 60) * 30]].forEach(([id, a]) => $(id).setAttribute('transform', `rotate(${a})`));
  if (n.getSeconds() !== lastSec) {
    lastSec = n.getSeconds();
    $('#digital').textContent = fmt(n.getHours(), n.getMinutes()).replace(/:(\d\d)/, `:$1:${pad(lastSec)}`);
    $('#date').textContent = n.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    paintWorld(n);
  }
  requestAnimationFrame(frame);
}

// World
let stripKey;
function paintWorld(n) {
  document.querySelectorAll('#cities li').forEach(li => {
    const z = zone(li.dataset.tz, n);
    li.firstChild.textContent = `${z.h >= 6 && z.h < 18 ? '☀️' : '🌙'} ${cityName(li.dataset.tz)}  ${fmt(z.h, z.m)}, ${offset(z.off)}`;
  });
  const start = new Date(n); start.setMinutes(0, 0, 0);
  if (stripKey === +start) return;
  stripKey = +start;
  $('#strip').replaceChildren(...shown().map(tz => {
    const tr = el('tr', ''); tr.append(el('th', cityName(tz)));
    for (let i = 0; i < 24; i++) {
      const z = zone(tz, new Date(+start + i * 3600000)), td = el('td', pad(z.h) + (z.m ? ':' + pad(z.m) : ''));
      if (z.h >= 9 && z.h < 17) td.className = 'work';
      tr.append(td);
    }
    return tr;
  }));
}
function listCities() {
  $('#cities').replaceChildren(...shown().map((tz, i) => {
    const li = el('li', ''); li.dataset.tz = tz; li.append(el('span', ''));
    if (!i) li.append(el('small', 'Your city'));
    else {
      const at = cities.indexOf(tz);
      const move = d => { const j = at + d; if (j < 0 || j >= cities.length) return; [cities[at], cities[j]] = [cities[j], cities[at]]; changed(); };
      li.append(el('button', '↑', () => move(-1)), el('button', '↓', () => move(1)), el('button', 'Remove', () => { cities.splice(at, 1); changed(); }));
    }
    return li;
  }));
  stripKey = null; paintWorld(new Date());
}
function changed() { store('cities', cities); listCities(); }
CITIES.forEach(c => $('#pick').add(new Option(c.name, c.tz)));
$('#add').onclick = () => { const t = $('#pick').value; if (!cities.includes(t)) cities.push(t); changed(); };

// Alarms. a.done = the last moment already handled
function lastDue(a, now) {
  const [h, m] = a.time.split(':').map(Number);
  for (let back = 0; back < 8; back++) {
    const d = new Date(now); d.setDate(d.getDate() - back); d.setHours(h, m, 0, 0);
    if (d <= now && (!a.days.length || a.days.includes(d.getDay()))) return +d;
  }
  return 0;
}
function check() {
  const now = Date.now(); let dirty = false;
  alarms.forEach(a => {
    if (!a.enabled) return;
    if (a.snooze && now >= a.snooze) { a.snooze = 0; ring(a); dirty = true; }
    const due = lastDue(a, now);
    if (due <= a.done) return;
    a.done = due; dirty = true;
    if (now - due < 90000) ring(a);
    else $('#notice').textContent += `Missed alarm: ${a.label || 'Alarm'}, ${new Date(due).toLocaleString()}\n`;
    if (!a.days.length && !a.snooze) a.enabled = false;
  });
  if (dirty) { store('alarms', alarms); listAlarms(); }
}
function ring(a) { if (!ringing.includes(a.id)) ringing.push(a.id); store('ringing', ringing); showRing(); }
let audio;
function tone() {
  const a = alarms.find(x => x.id === ringing[0]);
  if (!a || !audio || audio.state !== 'running') return;
  const notes = { bell: [880, 660], beep: [1000, 1000], chime: [523, 784] }[a.sound];
  notes.forEach((f, i) => {
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * .3;
    o.frequency.value = f; o.type = a.sound === 'beep' ? 'square' : 'sine';
    g.gain.setValueAtTime(.3, t); g.gain.exponentialRampToValueAtTime(.001, t + .28);
    o.connect(g).connect(audio.destination); o.start(t); o.stop(t + .29);
  });
}
function showRing() {
  ringing = ringing.filter(id => alarms.some(a => a.id === id));
  const a = alarms.find(x => x.id === ringing[0]), was = $('#ring').hidden;
  $('#ring').hidden = !a;
  if (!a) return;
  $('#rt').textContent = a.time;
  $('#rl').textContent = (a.label || 'Alarm') + (audio?.state === 'running' ? '' : ' (tap anywhere to turn sound on)');
  if (was) { $('#dismiss').textContent = 'Dismiss'; $('#ring button').focus(); }
}
function stop(min) {
  const a = alarms.find(x => x.id === ringing.shift());
  if (a && min) { a.snooze = Date.now() + min * 60000; a.enabled = true; }
  else if (a && !a.days.length) a.enabled = false;
  store('alarms', alarms); store('ringing', ringing); showRing(); listAlarms();
}
document.querySelectorAll('[data-snooze]').forEach(b => b.onclick = () => stop(+b.dataset.snooze));
$('#dismiss').onclick = e => { // two presses, so a stray click can't dismiss
  if (e.target.textContent === 'Dismiss') e.target.textContent = 'Press again to dismiss';
  else { e.target.textContent = 'Dismiss'; stop(0); }
};
const unlock = () => { audio ||= new AudioContext(); audio.resume().then(() => ringing.length && showRing()); };
addEventListener('pointerdown', unlock); addEventListener('keydown', unlock);

let editing;
DAYS.forEach((d, i) => $('#days').insertAdjacentHTML('beforeend', `<label><input type="checkbox" value="${i}">${d}</label>`));
$('#form').onsubmit = e => {
  e.preventDefault();
  const a = { id: editing || Date.now(), time: $('#time').value, label: $('#label').value.trim(), sound: $('#sound').value,
    days: [...document.querySelectorAll('#days input:checked')].map(x => +x.value), enabled: true, done: Date.now() };
  alarms = alarms.filter(x => x.id !== a.id).concat(a).sort((x, y) => x.time.localeCompare(y.time));
  editing = null; e.target.reset(); $('#save').textContent = 'Add alarm'; store('alarms', alarms); listAlarms();
};
function listAlarms() {
  $('#alarms').replaceChildren(...(alarms.length ? alarms.map(a => {
    const li = el('li', ''), on = el('input', '');
    on.type = 'checkbox'; on.checked = a.enabled; on.ariaLabel = 'Enabled';
    on.onchange = () => { a.enabled = on.checked; a.done = Date.now(); a.snooze = 0; store('alarms', alarms); };
    li.append(on, el('span', `${a.time}  ${a.label} (${a.days.map(d => DAYS[d]).join(', ') || 'once'}, ${a.sound})`),
      el('button', 'Edit', () => {
        editing = a.id; $('#time').value = a.time; $('#label').value = a.label; $('#sound').value = a.sound; $('#save').textContent = 'Save alarm';
        document.querySelectorAll('#days input').forEach(x => x.checked = a.days.includes(+x.value));
      }),
      el('button', 'Delete', () => { alarms = alarms.filter(x => x !== a); store('alarms', alarms); listAlarms(); showRing(); }));
    return li;
  }) : [el('li', 'No alarms yet. Pick a time above to add one.')]));
}

// Tabs, settings, desk mode
function tab(name) {
  document.querySelectorAll('section').forEach(s => s.classList.toggle('on', s.id === name));
  document.querySelectorAll('[data-tab]').forEach(b => b.toggleAttribute('aria-current', b.dataset.tab === name));
}
document.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => tab(b.dataset.tab));
function apply() {
  document.documentElement.dataset.theme = $('#theme').value = settings.theme;
  document.body.classList.toggle('desk', settings.desk); store('settings', settings); lastSec = -1;
}
function desk(on) {
  settings.desk = on; if (on) { tab('clock'); document.documentElement.requestFullscreen?.().catch(() => {}); }
  else if (document.fullscreenElement) document.exitFullscreen();
  apply();
}
$('#theme').onchange = e => { settings.theme = e.target.value; apply(); };
$('#fmt').onclick = () => { settings.hour12 = !settings.hour12; apply(); stripKey = null; };
$('#full').onclick = () => desk(!settings.desk);
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && settings.desk) desk(false); });
addEventListener('keydown', e => {
  if (/INPUT|SELECT/.test(e.target.tagName) || ringing.length || e.ctrlKey || e.metaKey) return;
  if (e.key === 'f') desk(!settings.desk);
  if ('123'.includes(e.key)) tab(['clock', 'world', 'alarm'][e.key - 1]);
});

apply(); tab('clock'); listCities(); listAlarms(); showRing(); check(); frame();
// rAF pauses in hidden tabs, so alarms are checked separately against the real clock
setInterval(() => { check(); tone(); }, 1000);
