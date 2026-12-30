const $ = id => document.getElementById(id);
const CITIES = {
  "Chennai / India": "Asia/Kolkata", "London": "Europe/London", "New York": "America/New_York",
  "Los Angeles": "America/Los_Angeles", "Toronto": "America/Toronto", "São Paulo": "America/Sao_Paulo",
  "Paris": "Europe/Paris", "Moscow": "Europe/Moscow", "Dubai": "Asia/Dubai", "Singapore": "Asia/Singapore",
  "Hong Kong": "Asia/Hong_Kong", "Tokyo": "Asia/Tokyo", "Sydney": "Australia/Sydney", "Auckland": "Pacific/Auckland"
};
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function load(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}
function save() {
  try {
    localStorage.setItem("cities", JSON.stringify(cities));
    localStorage.setItem("alarms", JSON.stringify(alarms));
    localStorage.setItem("h24", JSON.stringify(h24));
  } catch {}
}

let cities = load("cities", ["London", "New York", "Tokyo"]).filter(c => CITIES[c]);
let alarms = load("alarms", []);
let h24 = load("h24", false);
let ringing = null, queue = [], audio, beeper, lastMinute = "";

const fmtTime = (date, timeZone, seconds = true) => date.toLocaleTimeString("en-US", {
  timeZone, hour: "2-digit", minute: "2-digit", second: seconds ? "2-digit" : undefined, hourCycle: h24 ? "h23" : "h12"
});
const clockText = hm => { const d = new Date(); d.setHours(...hm.split(":").map(Number)); return fmtTime(d, undefined, false); };

/* World clock */
Object.keys(CITIES).forEach(c => $("city").add(new Option(c, c)));

// Wall-clock time in a zone, expressed as a UTC timestamp
function wall(date, timeZone) {
  const p = {};
  new Intl.DateTimeFormat("en-US", { timeZone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" })
    .formatToParts(date).forEach(x => p[x.type] = +x.value);
  return { ms: Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute), hour: p.hour };
}

function renderCities(added) {
  $("cities").innerHTML = "";
  cities.forEach(name => {
    const card = document.createElement("article");
    card.dataset.city = name;
    card.innerHTML = `<h2></h2><strong></strong><small class="d"></small><small class="o"></small><i class="orb"></i><button aria-label="Remove ${name}">×</button>`;
    card.className = "card" + (!added || added === name ? " pop" : "");
    card.querySelector("h2").textContent = name;
    card.querySelector("button").onclick = () => {
      card.classList.add("gone");
      setTimeout(() => { cities = cities.filter(c => c !== name); save(); renderCities(""); }, 300);
    };
    $("cities").append(card);
  });
  if (!cities.length) $("cities").textContent = "No cities yet. Pick one above and add it.";
  updateCities(new Date());
}

function updateCities(now) {
  const here = wall(now, Intl.DateTimeFormat().resolvedOptions().timeZone).ms;
  document.querySelectorAll(".card").forEach(card => {
    const zone = CITIES[card.dataset.city], there = wall(now, zone);
    const mins = Math.round((there.ms - here) / 60000);
    const abs = Math.abs(mins);
    card.querySelector("strong").textContent = fmtTime(now, zone);
    card.querySelector(".d").textContent = now.toLocaleDateString("en-GB", { timeZone: zone, weekday: "long", day: "numeric", month: "short" });
    card.querySelector(".o").textContent = mins ? `${Math.floor(abs / 60)}h ${abs % 60}m ${mins > 0 ? "ahead of" : "behind"} you` : "Same time as you";
    const h = there.hour;
    const sky = h >= 7 && h < 17 ? "day" : (h >= 5 && h < 7) || (h >= 17 && h < 19) ? "dusk" : "night";
    card.classList.remove("day", "dusk", "night");
    card.classList.add(sky);
  });
}

$("addCity").onclick = () => {
  const c = $("city").value;
  if (!cities.includes(c)) { cities.push(c); save(); renderCities(c); }
};

/* Alarms */
DAYS.forEach((d, i) => $("days").insertAdjacentHTML("beforeend", `<label><input type="checkbox" value="${i}"><span>${d}</span></label>`));

function renderAlarms() {
  $("list").innerHTML = alarms.length ? "" : "<li>No alarms yet. Choose a time above and set one.</li>";
  alarms.forEach(a => {
    const li = document.createElement("li");
    li.className = a.on ? "" : "off";
    li.innerHTML = `<div class="info"><strong></strong><div></div></div><input type="checkbox" class="switch" aria-label="Alarm on"><button>Delete</button>`;
    li.querySelector("strong").textContent = clockText(a.time);
    li.querySelector(".info div").textContent = `${a.label}, ${a.days.length ? a.days.map(d => DAYS[d]).join(" ") : "once"}`;
    const sw = li.querySelector(".switch");
    sw.checked = a.on;
    sw.onchange = () => { a.on = sw.checked; a.snooze = null; save(); renderAlarms(); };
    li.querySelector("button").onclick = () => {
      li.classList.add("gone");
      setTimeout(() => { alarms = alarms.filter(x => x !== a); save(); renderAlarms(); }, 300);
    };
    $("list").append(li);
  });
  showNext();
}

function nextRing(a, now) {
  if (a.snooze) return a.snooze;
  if (!a.on) return Infinity;
  for (let i = 0; i < 8; i++) {
    const d = new Date(now);
    d.setDate(d.getDate() + i);
    d.setHours(...a.time.split(":").map(Number), 0, 0);
    if (d > now && (!a.days.length || a.days.includes(d.getDay()))) return d.getTime();
  }
  return Infinity;
}

function showNext() {
  const now = new Date();
  const t = Math.min(...alarms.map(a => nextRing(a, now)));
  const m = Math.ceil((t - now) / 60000);
  $("next").textContent = isFinite(t) ? `Next alarm in ${Math.floor(m / 60)}h ${m % 60}m` : "No alarm set";
}

$("alarmForm").onsubmit = e => {
  e.preventDefault();
  unlockAudio();
  alarms.push({
    id: Date.now(), time: $("alarmTime").value, label: $("alarmLabel").value.trim() || "Alarm",
    days: [...document.querySelectorAll("#days input:checked")].map(x => +x.value), on: true, snooze: null
  });
  e.target.reset();
  save(); renderAlarms();
};

function unlockAudio() {
  try { audio ??= new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); } catch {}
}
document.addEventListener("pointerdown", unlockAudio);

function beep() {
  if (!audio) return;
  [0, .2, .4].forEach(offset => {
    const osc = audio.createOscillator(), gain = audio.createGain(), t = audio.currentTime + offset;
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(.25, t);
    gain.gain.exponentialRampToValueAtTime(.001, t + .15);
    osc.connect(gain).connect(audio.destination);
    osc.start(t); osc.stop(t + .16);
  });
}

function ringNext() {
  if (ringing || !queue.length) return;
  ringing = queue.shift();
  $("ringLabel").textContent = ringing.label;
  $("ringTime").textContent = clockText(ringing.time);
  $("ringer").hidden = false;
  $("stop").focus();
  beep();
  beeper = setInterval(beep, 1200);
}

function closeRinger(snooze) {
  clearInterval(beeper);
  ringing.snooze = snooze ? Date.now() + 5 * 60000 : null;
  ringing = null;
  $("ringer").hidden = true;
  save(); renderAlarms(); ringNext();
}
$("snooze").onclick = () => closeRinger(true);
$("stop").onclick = () => closeRinger(false);

function checkAlarms(now) {
  const hm = now.toTimeString().slice(0, 5);
  const stamp = now.toDateString() + hm;
  alarms.forEach(a => {
    const due = a.on && stamp !== lastMinute && a.time === hm && (!a.days.length || a.days.includes(now.getDay()));
    const snoozed = a.snooze && now.getTime() >= a.snooze;
    if (!due && !snoozed) return;
    a.snooze = null;
    if (!a.days.length) a.on = false;
    queue.push(a);
    save(); renderAlarms(); ringNext();
  });
  lastMinute = stamp;
}

/* Main clock and tabs */
for (let i = 0; i < 12; i++) {
  const mark = document.createElement("span");
  mark.style.rotate = "0deg";
  mark.style.transform = `rotate(${i * 30}deg)`;
  $("dial").prepend(mark);
}

function sweep() {
  const n = new Date(), s = n.getSeconds() + n.getMilliseconds() / 1000, m = n.getMinutes() + s / 60;
  $("sh").style.transform = `rotate(${s * 6}deg)`;
  $("mh").style.transform = `rotate(${m * 6}deg)`;
  $("hh").style.transform = `rotate(${(n.getHours() % 12 + m / 60) * 30}deg)`;
  requestAnimationFrame(sweep);
}

function tick() {
  const now = new Date();
  $("time").textContent = fmtTime(now);
  $("date").textContent = now.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  checkAlarms(now);
  updateCities(now);
  showNext();
}

function setFormatLabel() { $("format").textContent = h24 ? "Use 12-hour time" : "Use 24-hour time"; }
$("format").onclick = () => { h24 = !h24; save(); setFormatLabel(); renderAlarms(); tick(); };

document.querySelectorAll(".tab").forEach(tab => tab.onclick = () => {
  document.querySelectorAll(".tab").forEach(t => t.classList.toggle("active", t === tab));
  document.querySelectorAll(".panel").forEach(p => p.hidden = p.id !== tab.dataset.tab);
});

/* Twinkling stars with a shooting star */
const canvas = $("sky"), ctx = canvas.getContext("2d");
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
let stars = [], shot = null;
function resize() {
  canvas.width = innerWidth; canvas.height = innerHeight;
  stars = Array.from({ length: 130 }, () => ({ x: Math.random() * innerWidth, y: Math.random() * innerHeight, r: Math.random() * 1.5 + .3, p: Math.random() * 6 }));
  if (still) draw(0);
}
function draw(t) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#fff";
  stars.forEach(s => {
    ctx.globalAlpha = .35 + .35 * Math.sin(t / 700 + s.p);
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 7); ctx.fill();
  });
  if (!still) {
    if (!shot && Math.random() < .004) shot = { x: Math.random() * canvas.width, y: Math.random() * canvas.height / 3, life: 1 };
    if (shot) {
      ctx.globalAlpha = shot.life; ctx.strokeStyle = "#fff";
      ctx.beginPath(); ctx.moveTo(shot.x, shot.y); ctx.lineTo(shot.x - 70, shot.y - 30); ctx.stroke();
      shot.x += 9; shot.y += 4; shot.life -= .02;
      if (shot.life <= 0) shot = null;
    }
    requestAnimationFrame(draw);
  }
}
addEventListener("resize", resize);

resize(); if (!still) requestAnimationFrame(draw);
setFormatLabel(); renderCities(); renderAlarms(); tick(); sweep();
setInterval(tick, 1000);
