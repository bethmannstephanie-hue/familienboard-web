// Familienboard Web – Ansichten und Dialoge. Ohne Build-Schritt: reine ES-Module.
import * as S from './store.js';
import { isOn, describeRecurrence, parseRecurrence, DAY_NAMES } from './model.js';
import { isoDate, wallOfIso } from './ical.js';
import { isBlock, STATE_LABEL } from './school.js';
import { categoryOf, categoryRank, parseItems, CATEGORIES } from './shopping.js';
import { isDark } from './sun.js';
import * as T from './tasks.js';
import * as P from './points.js';
import * as HW from './homework.js';
import { currentFact } from './funfacts.js';
import { upcomingMeals, mealDayLabel, mealDuration, mealHeadline, MEAL_DAYS } from './meals.js';

const DAY = 86400000;
const $app = document.getElementById('app');
const $layer = document.getElementById('layer');

// ---------------- Kleine Helfer ----------------

function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') for (const [sk, sv] of Object.entries(v)) { if (sk.startsWith('--')) el.style.setProperty(sk, sv); else el.style[sk] = sv; }
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'html') el.innerHTML = v;
    else if (k in el && k !== 'list' && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat(Infinity)) if (c !== null && c !== undefined && c !== false) el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return el;
}

const ICONS = {
  pot: '<path d="M4 10h16v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M2 10h2M20 10h2"/><path d="M9.5 3.5c-.6.8-.6 1.7 0 2.5M14.5 3.5c-.6.8-.6 1.7 0 2.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 5v6h-6"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  tasks: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2"/>',
  school: '<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c3 2 9 2 12 0v-5"/>',
  cart: '<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.7 12.4a2 2 0 0 0 2 1.6h8.6a2 2 0 0 0 2-1.6L22 7H6"/>',
  people: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><circle cx="17" cy="9" r="2.5"/><path d="M17 14a5 5 0 0 1 4.5 5"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  left: '<path d="M15 5l-7 7 7 7"/>',
  right: '<path d="M9 5l7 7-7 7"/>',
  check: '<path d="M5 12l5 5 9-10"/>',
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  repeat: '<path d="M17 2l4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  gauge: '<path d="M3.5 16a8.5 8.5 0 1 1 17 0"/><path d="M12 16l4-5"/><circle cx="12" cy="16" r="1"/>',
};
function icon(name) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('class', 'i');
  s.innerHTML = ICONS[name] || '';
  return s;
}

const fmt = (opts) => new Intl.DateTimeFormat('de-DE', { timeZone: 'UTC', ...opts });
const F_LONG = fmt({ weekday: 'long', day: 'numeric', month: 'long' });
const F_SHORT = fmt({ weekday: 'short', day: 'numeric', month: 'numeric' });
const F_WD = fmt({ weekday: 'short' });
const F_MONTH = fmt({ month: 'long', year: 'numeric' });
const hhmm = (w) => { const d = new Date(w); return `${d.getUTCHours()}:${String(d.getUTCMinutes()).padStart(2, '0')}`; };
const day0 = (w) => Math.floor(w / DAY) * DAY;
const short = (w) => F_SHORT.format(new Date(w)).replace(/\.,/, '.');

function dayLabel(d, today) {
  if (d === today) return 'Heute';
  if (d === today + DAY) return 'Morgen';
  return F_LONG.format(new Date(d));
}
function timeLabel(e, d) {
  if (e.allDay) return 'Ganztägig';
  const s = day0(e.start);
  const en = day0(e.end);
  if (s === d && (en === d || e.end <= e.start)) return e.end > e.start ? `${hhmm(e.start)}–${hhmm(e.end)}` : hhmm(e.start);
  if (s === d) return `ab ${hhmm(e.start)}`;
  if (en === d) return `bis ${hhmm(e.end)}`;
  return 'Ganztägig';
}
function dueLabel(t, todayIso) {
  if (!t.due) return null;
  if (t.due < todayIso) return 'überfällig seit ' + short(wallOfIso(t.due));
  if (t.due === todayIso) return 'heute fällig';
  if (t.due === isoDate(wallOfIso(todayIso) + DAY)) return 'morgen fällig';
  return 'fällig ' + short(wallOfIso(t.due));
}
function reminderActive(e, now) {
  if (!e.reminders?.length || isBlock(e)) return false;
  const min = Math.min(...e.reminders);
  const end = e.end > e.start ? e.end : e.start + 60000;
  return now >= e.start - min * 60000 && now < end;
}
const countLabel = (n, one, many, none) => (n === 0 ? none : n === 1 ? `1 ${one}` : `${n} ${many}`);

function avatar(m, size = 42) {
  const url = m && S.state.photos[m.id];
  return h('div', {
    class: 'avatar',
    style: { width: size + 'px', height: size + 'px', background: url ? `center/cover url(${url})` : S.memberColor(m), fontSize: Math.round(size * 0.42) + 'px' },
  }, url ? '' : (m?.name || '?').slice(0, 1));
}

function toast(text) {
  document.querySelectorAll('.toast').forEach((x) => x.remove());
  const t = h('div', { class: 'toast' }, text);
  document.body.append(t);
  // Als Popover in die oberste Ebene, damit die Meldung auch über einem offenen Dialog sichtbar ist.
  if (typeof t.showPopover === 'function') { t.popover = 'manual'; t.showPopover(); }
  setTimeout(() => t.remove(), 3200);
}

async function run(action, okText) {
  try {
    const r = await action();
    if (okText) toast(typeof okText === 'function' ? okText(r) : okText);
    return true;
  } catch (e) {
    toast(e.message || String(e));
    return false;
  }
}

// ---------------- Zustand der Oberfläche (pro Gerät) ----------------

function loadUi() { try { return JSON.parse(localStorage.getItem('fb.ui') || '{}'); } catch { return {}; } }
const ui = { view: 'columns', filter: [], weekOffset: 0, search: '', schoolTab: null, taskMode: null, taskFilter: [], ...loadUi() };
// Aufgaben in der Personen-Ansicht: heute und morgen (wie am Board, E29)
const TASK_DAYS = 2;
function saveUi() { try { localStorage.setItem('fb.ui', JSON.stringify({ view: ui.view, filter: ui.filter, taskFilter: ui.taskFilter })); } catch { /* privat */ } }
function setView(v) { ui.cockpit = null; ui.view = v; ui.search = ''; ui.weekOffset = 0; ui.schoolTab = null; saveUi(); render(true); }

const narrow = () => window.matchMedia('(max-width: 760px)').matches;

// ---------------- Rahmen ----------------

function applyTheme() {
  const d = S.state.device;
  const f = S.state.family;
  let dark;
  if (d.theme === 'dark') dark = true;
  else if (d.theme === 'light') dark = false;
  else if (d.theme === 'system') dark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  else dark = f?.weatherLat ? isDark(Date.now(), f.weatherLat, f.weatherLon) : window.matchMedia('(prefers-color-scheme: dark)').matches;
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.documentElement.dataset.font = d.fontScale || 'normal';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#000000' : '#f2f3f7');
}

const scrolls = {};
function render(resetScroll = false) {
  applyTheme();
  if (!S.state.login) { renderLogin(); return; }
  // Scrollstand und Eingabefokus über das Neuzeichnen retten
  const main = $app.querySelector('main');
  if (main && !resetScroll) {
    const k = main.dataset.view || ui.view;
    scrolls[k] = main.scrollTop;
    main.querySelectorAll('[data-scroll]').forEach((el) => { scrolls[k + el.dataset.scroll] = el.scrollTop; });
  }
  const act = document.activeElement;
  const focusKey = act?.dataset?.focus;
  const focusVal = focusKey ? act.value : null;
  const sel = focusKey ? [act.selectionStart, act.selectionEnd] : null;

  const tabs = [
    ['columns', narrow() ? 'Heute' : 'Personen', 'home'],
    ['week', 'Woche', 'calendar'],
    ['tasks', 'Aufgaben', 'tasks'],
    S.hasSchool() ? ['school', 'Schule', 'school'] : null,
    ['shop', 'Einkauf', 'cart'],
  ].filter(Boolean);
  if (!tabs.some((t) => t[0] === ui.view)) ui.view = 'columns';
  // Persönliches Cockpit (E38): nicht gespeichert, liegt über der gewählten Ansicht
  const cockpit = ui.cockpit ? cockpitMembers().find((m) => m.id === ui.cockpit) : null;
  if (!cockpit) ui.cockpit = null;
  else try { localStorage.setItem('fb.lastCockpit', cockpit.id); } catch { /* privat */ }
  const scrollKey = cockpit ? 'cockpit' : ui.view;

  const content = cockpit ? viewCockpit(cockpit) : ({ columns: viewColumns, week: viewWeek, tasks: viewTasks, school: viewSchool, shop: viewShop })[ui.view]();
  const newMain = h('main', { 'data-view': scrollKey }, content);
  $app.replaceChildren(...[
    header(),
    statusLine(),
    h('nav', { class: 'tabs' }, tabs.map(([k, label]) => h('button', { class: 'pill' + (!cockpit && ui.view === k ? ' on' : ''), onclick: () => setView(k) }, label)),
      h('button', { class: 'pill' + (cockpit ? ' on' : ''), onclick: openCockpitPicker }, 'Cockpit')),
    newMain,
    h('nav', { class: 'bottom' }, tabs.map(([k, label, ic]) => h('button', { class: !cockpit && ui.view === k ? 'on' : '', onclick: () => setView(k) }, h('span', { class: 'ic' }, icon(ic)), label))),
  ].filter(Boolean));
  if (!resetScroll) {
    newMain.scrollTop = scrolls[scrollKey] || 0;
    newMain.querySelectorAll('[data-scroll]').forEach((el) => { el.scrollTop = scrolls[scrollKey + el.dataset.scroll] || 0; });
  }
  if (focusKey) {
    const el = newMain.querySelector(`[data-focus="${focusKey}"]`) || $app.querySelector(`[data-focus="${focusKey}"]`);
    if (el) { el.value = focusVal; el.focus(); try { el.setSelectionRange(...sel); } catch { /* */ } }
  }
}

function header() {
  const now = S.nowWall();
  const w = S.state.weather;
  const today = w?.days?.find((d) => d.date === isoDate(now));
  return h('header', { class: 'top' },
    h('div', { class: 'grow' },
      h('div', { class: 'clock' }, hhmm(now)),
      h('div', { class: 'date' }, F_LONG.format(new Date(now)))),
    w && w.temp !== undefined ? h('div', { class: 'weather', title: S.state.family?.weatherPlace || '' },
      weatherEmoji(w.code), ` ${Math.round(w.temp)}°`,
      today ? h('small', {}, ` ${Math.round(today.min)}° / ${Math.round(today.max)}°`) : null) : null,
    ui.view === 'columns' ? mealChip(now) : null,
    h('button', { class: 'round ck-btn', title: 'Cockpit', onclick: openCockpitPicker }, icon('gauge')),
    h('button', { class: 'round', title: 'Aktualisieren', onclick: () => S.sync(true) }, S.state.syncing ? h('span', { class: 'spin', style: { display: 'grid' } }, icon('refresh')) : icon('refresh')),
    h('button', { class: 'round', title: 'Einstellungen', onclick: openSettings }, icon('settings')),
  );
}

/** Gericht des Tages neben dem Wetter (E27) – nur im Reiter Personen; sichtbar nur im Querformat mit genug Platz (CSS). */
function mealChip(now) {
  const m = S.state.meals ? mealHeadline(upcomingMeals(S.state.meals, isoDate(now)), now) : null;
  if (!m) return null;
  const first = m.meals[0];
  const sub = [m.label, m.meals.length === 1 ? mealDuration(first.dauerMin) : null].filter(Boolean).join(' · ');
  return h('div', { class: 'meal-chip' }, icon('pot'),
    h('div', { class: 'meal-chip-text' },
      h('div', { class: 'meal-chip-name' }, first.name + (m.meals.length > 1 ? ` + ${m.meals.length - 1}` : '')),
      h('div', { class: 'meal-chip-sub' + (m.label === 'Morgen' ? ' tomorrow' : '') }, sub)));
}

function statusLine() {
  const st = S.state;
  if (st.pendingDone) return h('div', { class: 'status' }, `${st.pendingDone} offline abgehakt – wird übertragen, sobald Nextcloud erreichbar ist`);
  if (st.error) return h('div', { class: 'status' }, st.error + (st.lastSuccess ? ` · Stand ${new Date(st.lastSuccess).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}` : ''));
  if (!st.family) return h('div', { class: 'status ok' }, st.syncing ? 'Lade Familien-Einrichtung …' : '');
  return null;
}

function weatherEmoji(code) {
  if (code === 0) return '☀️';
  if (code <= 2) return '🌤️';
  if (code === 3) return '☁️';
  if (code <= 48) return '🌫️';
  if (code <= 67 || (code >= 80 && code <= 82)) return '🌧️';
  if (code <= 77 || code === 85 || code === 86) return '🌨️';
  return '⛈️';
}

// ---------------- Bausteine ----------------

function eventRow(e, d, opts = {}) {
  if (isBlock(e)) {
    const changes = e.location ? e.location.split(' · ') : [];
    return h('button', { class: 'ev school' + (changes.length ? ' changed' : ''), onclick: () => setView('school') },
      h('div', { class: 's', style: { display: 'flex', gap: '8px', alignItems: 'center' } }, icon('school'), e.summary),
      changes.map((c) => h('div', { class: 'h' }, c)));
  }
  const owner = S.ownerOf(e.collectionId);
  const now = S.nowWall();
  const alarm = reminderActive(e, now);
  const past = opts.dimPast && e.end < now && !e.allDay;
  return h('button', {
    class: 'ev' + (alarm ? ' alarm' : '') + (past ? ' past' : ''),
    style: { '--c': S.memberColor(owner) },
    onclick: () => openEvent(e),
  },
  h('div', { class: 't' }, alarm ? '🔔' : null, timeLabel(e, d), e.readOnly ? h('span', { class: 'tag' }, 'Abo') : null, e.recurring ? h('span', {}, '↻') : null),
  h('div', { class: 's' }, e.summary),
  e.location && !opts.noLocation ? h('div', { class: 'l' }, e.location) : null);
}

// Funkenkranz beim Abhaken (E35, wie in der App): kurz, in der Personenfarbe; ganzer Block → größer mit Hinweis
const ROUTINE_DONE = { Morgens: 'Morgenroutine geschafft', Abends: 'Abendroutine geschafft' };
function celebrate(btn, color, label) {
  if (S.state.device.celebrate === 'off' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const r = btn.getBoundingClientRect();
  const big = !!label;
  const box = h('div', { class: 'burst', style: { left: r.left + r.width / 2 + 'px', top: r.top + r.height / 2 + 'px', '--c': color } });
  box.append(h('span', { class: 'ring' }));
  const n = big ? 14 : 8;
  for (let i = 0; i < n; i++) {
    const a = (360 / n) * i + (i % 2 ? 9 : -6);
    const d = big ? 40 + (i % 3) * 9 : 22 + (i % 2) * 4;
    box.append(h('span', { class: 'spark' + (big && i % 3 === 1 ? ' gold' : ''), style: { '--a': a + 'deg', '--d': d + 'px', animationDuration: big ? '700ms' : '380ms' } }));
  }
  if (big) {
    const x = Math.max(8, Math.min(r.left - 10, window.innerWidth - 240));
    document.body.append(h('div', { class: 'burst-label', style: { left: x + 'px', top: Math.max(0, r.top - 50) + 'px', color } }, label));
    setTimeout(() => document.querySelector('.burst-label')?.remove(), 2300);
  }
  document.body.append(box);
  setTimeout(() => box.remove(), big ? 800 : 450);
}

function todoRow(t, color, note = null, blockDoneLabel = null, noteCls = null) {
  const today = S.todayIso();
  const due = t.completed ? null : dueLabel(t, today);
  const rep = !t.completed && t.recurrence.freq !== 'NONE' ? '↻ ' + describeRecurrence(t.recurrence) : null;
  const line = note !== null ? (t.completed ? '' : note) : [due, rep].filter(Boolean).join(' · ');
  return h('div', { class: 'todo' + (t.completed ? ' done' : ''), style: { '--c': color } },
    h('button', {
      class: 'check' + (t.completed ? ' on' : ''), disabled: t.readOnly, 'aria-label': t.completed ? 'Wieder öffnen' : 'Erledigt',
      onclick: async (ev) => {
        const btn = ev.currentTarget;
        if (btn.dataset.busy) return; // Doppeltipp: zweiter Tipp würde sonst wieder öffnen
        btn.dataset.busy = '1';
        // Sofort zeigen, was passiert (Haken bzw. offen), bevor Nextcloud antwortet
        const done = !t.completed;
        btn.classList.toggle('on', done);
        btn.replaceChildren(...(done ? [icon('check')] : []));
        btn.closest('.todo')?.classList.toggle('done', done);
        if (done) celebrate(btn, color, blockDoneLabel);
        const ok = await run(() => S.setTodoDone(t, done), (next) => (next?.queued
          ? (next.first ? 'Ohne Verbindung abgehakt – wird übertragen, sobald Nextcloud erreichbar ist' : null)
          : next ? 'Nächste Fälligkeit: ' + short(wallOfIso(next)) : null));
        if (!ok) render(); // fehlgeschlagen: wahren Stand wieder anzeigen
      },
    }, t.completed ? icon('check') : null),
    h('button', { class: 'body', onclick: () => !t.readOnly && openTodo(t) },
      h('div', { class: 's' }, t.summary),
      line ? h('div', { class: 'd' + (noteCls !== null ? (noteCls ? ' ' + noteCls : '') : (t.due && t.due < today && !t.completed ? ' late' : '')) }, line) : null));
}

function canWrite(m, kind) { return S.state.collections.some((c) => (m.collectionIds || []).includes(c.id) && c.kind === kind && !c.readOnly); }

// Listen einer Person nach Art (E29): normale Aufgaben, Routinen; Projekte gehören niemandem allein
const plainIds = (m) => new Set((m.collectionIds || []).filter((id) => S.collection(id)?.kind === 'TASKS' && T.isPlainList(S.state.family, id)));
const routineIds = (m) => new Set((m.collectionIds || []).filter((id) => T.roleOf(S.state.family, id) === T.ROUTINE));
const projectLists = () => S.state.collections.filter((c) => c.kind === 'TASKS' && T.roleOf(S.state.family, c.id) === T.PROJECT)
  .sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()));
const canWritePlain = (m) => S.state.collections.some((c) => plainIds(m).has(c.id) && !c.readOnly);

/** Personen-Ansicht: nur Fälliges heute/morgen + Überfälliges. */
function memberTodos(m) {
  return T.dueSoon(S.state.todos, plainIds(m), S.todayIso(), TASK_DAYS, S.nowWall());
}

/** Aufgaben-Reiter: alle normalen Aufgaben (auch ohne Datum). */
function memberAllTodos(m) { return T.allOpen(S.state.todos, plainIds(m), S.nowWall()); }

function progressBar(fraction, color) {
  return h('div', { class: 'pbar' }, h('div', { style: { width: Math.round(fraction * 100) + '%', background: color } }));
}

function routineGroup(title, items, color) {
  const today = S.todayIso();
  const shown = items.map((t) => T.asRoutine(t, today));
  const done = shown.filter((t) => t.completed).length;
  return [
    h('div', { class: 'section routine' }, h('span', {}, title), h('span', { class: 'cnt' + (done === shown.length ? ' all' : '') }, `${done}/${shown.length}`),
      progressBar(shown.length ? done / shown.length : 0, color)),
    ...shown.map((t) => {
      const last = !t.completed && shown.length > 1 && shown.every((o) => o.completed || o.href === t.href);
      return todoRow(t, color, t.dueTime ? t.dueTime.replace(/^0/, '') : '', last ? (ROUTINE_DONE[title] || 'Alles geschafft') : null);
    }),
  ];
}

/** Block „Diese Woche“ (E43): Wochenroutinen mit „heute · Samstag“, „diese Woche · bis So“ oder rot „nachholen“. */
function weeklyGroup(views, color) {
  if (!views.length) return [];
  const active = views.filter((v) => v.state !== 'LATER');
  const done = active.filter((v) => v.item.completed).length;
  return [
    h('div', { class: 'section routine' }, h('span', {}, 'Diese Woche'), h('span', { class: 'cnt' + (active.length && done === active.length ? ' all' : '') }, `${done}/${active.length}`),
      progressBar(active.length ? done / active.length : 0, color)),
    ...views.map((v) => todoRow(v.item, color, v.label, null, v.state === 'MAKEUP' ? 'late' : v.state === 'LATER' ? 'later' : '')),
  ];
}

/** Routinen der Person für jetzt: vormittags Morgens, danach Abends, dazu ganztags und „Diese Woche“. */
function routinesNow(m) {
  const ids = routineIds(m);
  if (!ids.size) return [];
  const now = S.nowWall();
  const list = T.routinesNow(S.state.todos, ids, now);
  return [
    ...(list.length ? routineGroup(T.SLOT_LABEL[T.currentSlot(now)], list, S.memberColor(m)) : []),
    ...weeklyGroup(T.weeklyNow(S.state.todos, ids, S.todayIso()), S.memberColor(m)),
  ];
}

/** Alle Routinen einer Person (Aufgaben-Reiter): Blöcke + „Diese Woche“ mit allen Wochenroutinen. */
function routinesAll(m) {
  const ids = routineIds(m);
  return [
    ...T.routinesBySlot(S.state.todos, ids).flatMap(([slot, list]) => routineGroup(T.SLOT_LABEL[slot], list, S.memberColor(m))),
    ...weeklyGroup(T.weeklyAll(S.state.todos, ids, S.todayIso()), S.memberColor(m)),
  ];
}

function newTodoIn(member, listId) {
  const routine = T.roleOf(S.state.family, listId) === T.ROUTINE;
  todoEditor({
    existing: null, collectionId: listId, summary: '', description: '',
    due: routine ? S.todayIso() : null, dueTime: routine ? '07:00' : null, recurrence: parseRecurrence(null),
  }, member);
}

// ---------------- Personen / Heute ----------------

function personChips() {
  const filter = new Set(ui.filter);
  const toggle = (id) => {
    if (id === null) ui.filter = [];
    else ui.filter = filter.has(id) ? ui.filter.filter((x) => x !== id) : [...ui.filter, id];
    saveUi();
    render();
  };
  return h('div', { class: 'chips' },
    narrow() ? null : h('span', { class: 'lbl' }, 'Zusammen anzeigen'),
    h('button', { class: 'chip plain' + (filter.size ? '' : ' on'), onclick: () => toggle(null) }, narrow() ? 'Alle' : 'Alle einzeln'),
    S.members().map((m) => h('button', { class: 'chip' + (filter.has(m.id) ? ' on' : ''), style: { '--c': S.memberColor(m) }, onclick: () => toggle(m.id) }, avatar(m, 32), m.name)));
}

function dayGroups(events, today, days, withOwner) {
  const out = [];
  for (let i = 0; i < days; i++) {
    const d = today + i * DAY;
    const list = events.filter((e) => isOn(e, d));
    if (!list.length && i > 0) continue;
    out.push(h('div', { class: 'daylabel' + (i === 0 ? ' today' : '') }, dayLabel(d, today)));
    if (!list.length) out.push(h('div', { class: 'empty' }, 'Keine Termine'));
    for (const e of list) {
      const owner = withOwner ? S.ownerOf(e.collectionId) : null;
      out.push(owner ? h('div', { class: 'withav' }, avatar(owner, 30), eventRow(e, d, { dimPast: i === 0 })) : eventRow(e, d, { dimPast: i === 0 }));
    }
  }
  return out;
}

function viewColumns() {
  if (!S.state.family) return h('div', { class: 'empty' }, 'Noch keine Daten – einen Moment …');
  const today = day0(S.nowWall());
  const filter = new Set(ui.filter);
  const chosen = S.members().filter((m) => filter.has(m.id));
  if (narrow()) {
    const people = chosen.length ? chosen : S.members();
    const ids = new Set(people.flatMap((m) => [...S.eventIds(m)]));
    const events = S.state.events.filter((e) => ids.has(e.collectionId));
    const todos = people.flatMap((m) => memberTodos(m).map((t) => [m, t]));
    const routines = people.map((m) => [m, routinesNow(m)]).filter(([, r]) => r.length);
    const first = people.find((m) => canWrite(m, 'EVENTS')) || people[0];
    return [
      personChips(),
      factLine(),
      h('div', { class: 'card' },
        h('div', { class: 'head' }, h('div', { class: 'grow' }, h('div', { class: 'name' }, 'Termine'), h('div', { class: 'sub' }, countLabel(events.filter((e) => isOn(e, today)).length, 'Termin heute', 'Termine heute', 'nichts heute'))),
          h('button', { class: 'round small', style: { background: 'var(--card-alt)' }, onclick: () => newEvent(first, today) }, icon('plus'))),
        dayGroups(events, today, 7, people.length > 1)),
      routines.map(([m, r]) => h('div', { class: 'card' },
        h('div', { class: 'head' }, avatar(m, 30), h(m.isFamily ? 'div' : 'button', { class: 'grow' + (m.isFamily ? '' : ' to-ck'), onclick: m.isFamily ? null : () => { ui.cockpit = m.id; render(true); } },
          h('div', { class: 'name' }, 'Routinen ' + m.name + (m.isFamily ? '' : '  ›')))), r)),
      todos.length ? h('div', { class: 'card' },
        h('div', { class: 'head' }, h('div', { class: 'grow' }, h('div', { class: 'name' }, 'Aufgaben heute und morgen'))),
        todos.map(([m, t]) => h('div', { class: 'withav' }, avatar(m, 26), h('div', { style: { flex: 1 } }, todoRow(t, S.memberColor(m)))))) : null,
    ];
  }
  const others = S.members().filter((m) => !filter.has(m.id));
  const cols = [];
  if (chosen.length) cols.push(memberColumn(chosen, today, true));
  for (const m of others) cols.push(memberColumn([m], today, false));
  return [personChips(), factLine(), h('div', { class: 'cols' }, cols)];
}

/** „Wusstest du?“ – Fun Fact des Tages, gleiche Reihenfolge wie in der App (E32). */
function factLine() {
  const f = currentFact(S.state.facts, new Date());
  // Mit Quelle: Antippen öffnet den Artikel in einem neuen Tab (im Browser gibt es keinen Wächter)
  if (f.link) return h('a', { class: 'fact', href: f.link, target: '_blank', rel: 'noopener noreferrer' }, h('b', {}, 'Wusstest du? '), f.text, h('span', { class: 'src' }, ' ' + f.source));
  return h('div', { class: 'fact' }, h('b', {}, 'Wusstest du? '), f.text);
}

function memberColumn(ms, today, combined) {
  const ids = new Set(ms.flatMap((m) => [...S.eventIds(m)]));
  const events = S.state.events.filter((e) => ids.has(e.collectionId));
  const first = ms[0];
  const list = [...dayGroups(events, today, 7, combined)];
  for (const m of ms) {
    list.push(...routinesNow(m));
    const todos = memberTodos(m);
    const can = canWritePlain(m);
    if (!todos.length && !can) continue;
    list.push(h('div', { class: 'section' }, h('span', { class: 'grow' }, combined ? 'Aufgaben ' + m.name : 'Aufgaben'),
      can ? h('button', { class: 'round small', style: { background: 'var(--card-alt)' }, title: 'Neue Aufgabe', onclick: () => newTodo(m) }, icon('plus')) : null));
    list.push(...(todos.length ? todos.map((t) => todoRow(t, S.memberColor(m))) : [h('div', { class: 'empty' }, 'Nichts fällig')]));
  }
  const key = ms.map((m) => m.id).join('+');
  return h('div', { class: 'card col' + (combined ? ' wide' : '') },
    h('div', { class: 'head' },
      ms.map((m) => h('button', { onclick: () => { ui.filter = combined ? [] : [...ui.filter, m.id]; saveUi(); render(); } }, avatar(m, 46))),
      h(combined || first.isFamily ? 'div' : 'button', { class: 'grow' + (combined || first.isFamily ? '' : ' to-ck'), onclick: combined || first.isFamily ? null : () => { ui.cockpit = first.id; render(true); } },
        h('div', { class: 'name' }, ms.map((m) => m.name).join(' + ') + (combined || first.isFamily ? '' : '  ›')),
        h('div', { class: 'sub' }, countLabel(events.filter((e) => isOn(e, today)).length, 'Termin heute', 'Termine heute', 'nichts heute'),
          // Hausaufgaben (E41): nur ein Schild
          ms.map((m) => { const b = HW.badge(S.state.todos, HW.homeworkIds(S.state.family, m), S.todayIso()); return b ? h('span', { class: 'ha' }, b) : null; }))),
      combined ? h('button', { class: 'btn text', onclick: () => { ui.filter = []; saveUi(); render(); } }, 'Trennen') : null,
      canWrite(first, 'EVENTS') ? h('button', { class: 'round small', style: { background: 'var(--card-alt)' }, title: 'Termin hinzufügen', onclick: () => newEvent(first, today) }, icon('plus')) : null),
    h('div', { class: 'list', 'data-scroll': key }, list));
}

// ---------------- Persönliches Cockpit (E38) ----------------

const cockpitMembers = () => S.members().filter((m) => !m.isFamily);

// „Cockpit“ öffnet direkt die zuletzt gezeigte Person (sonst die erste); gewechselt wird oben rechts (E38)
function openCockpitPicker() {
  const ms = cockpitMembers();
  let last = null;
  try { last = localStorage.getItem('fb.lastCockpit'); } catch { /* privat */ }
  const m = ms.find((x) => x.id === last) || ms[0];
  if (!m) return;
  ui.cockpit = m.id;
  scrolls.cockpit = 0;
  render(true);
}

function openProject(c) {
  const owner = S.ownerOf(c.id);
  const color = owner ? S.memberColor(owner) : 'var(--accent)';
  const p = T.progress(S.state.todos, c.id);
  const steps = T.projectSteps(S.state.todos, c.id, S.nowWall());
  sheet({ title: c.name, extra: c.readOnly ? null : h('button', { class: 'btn flat', onclick: () => newTodoIn(owner, c.id) }, 'Neuer Schritt') },
    h('div', { class: 'sub' }, p.total ? `${p.done} von ${p.total} erledigt` : 'noch keine Schritte'),
    progressBar(p.fraction, color),
    steps.length ? steps.map((t) => todoRow(t, color)) : h('div', { class: 'empty' }, p.total ? 'Alles erledigt' : ''));
}

function viewCockpit(m) {
  const now = S.nowWall();
  const today = day0(now);
  const todayIso = S.todayIso();
  const color = S.memberColor(m);
  const empty = (t) => h('div', { class: 'empty' }, t);
  const toTasks = () => { ui.taskFilter = [m.id]; saveUi(); setView('tasks'); };
  const card = (area, title, go, body) => h('section', { class: 'card ck ck-' + area },
    h('button', { class: 'ck-title', onclick: go }, title + '  ›'), h('div', { class: 'list', 'data-scroll': area }, body));

  // Jetzt dran: Routinen des aktuellen Blocks + ganztags
  const rids = routineIds(m);
  const rNow = rids.size ? routinesNow(m) : [];
  const routines = !rids.size ? empty('Keine Routinen eingerichtet')
    : rNow.length ? rNow : empty('Gerade nichts dran');

  // Schule: angezeigter Schultag (ab 15:15 und am Wochenende der nächste)
  const sched = (S.state.family?.schedules || []).find((x) => x.memberId === m.id);
  let school = null;
  if (sched) {
    const wd = new Date(today).getUTCDay();
    const after = (now - today) >= (15 * 60 + 15) * 60000;
    const iso = after || wd === 0 || wd === 6 ? nextSchoolDayIso(todayIso) : todayIso;
    const d = kidDay(S.state.school, m.id, iso);
    const label = dayLabel(wallOfIso(iso), today);
    const sub = !(sched.collectionId || sched.untisUrl) ? 'Untis-Link fehlt noch'
      : !d || !d.stunden?.length ? 'kein Unterricht' : !d.beginn ? 'Unterricht entfällt' : `${d.beginn} – ${d.ende}`;
    school = card('s', 'Schule', () => setView('school'), [
      h('div', { class: 'sub', style: { padding: '0 6px 6px' } }, `${label} · ${sub}`),
      (d?.hinweise || []).map((x) => h('div', { class: 'hint' }, x)),
      h('button', { class: 'ck-lessons', onclick: () => setView('school') }, (d?.stunden || []).map((l) => lessonRow(l, true, haSet(m, iso)))),
    ]);
  }

  // Termine heute und morgen: eigene + Familie, ohne Schulblock
  const fam = S.members().filter((x) => x.isFamily).flatMap((x) => x.collectionIds || []);
  const ids = new Set([...S.eventIds(m), ...fam]);
  const events = S.state.events.filter((e) => ids.has(e.collectionId) && !isBlock(e));
  const terms = [];
  for (let i = 0; i < 2; i++) {
    const d = today + i * DAY;
    const list = events.filter((e) => isOn(e, d));
    terms.push(h('div', { class: 'daylabel' + (i === 0 ? ' today' : '') }, dayLabel(d, today)));
    terms.push(...(list.length ? list.map((e) => eventRow(e, d, { dimPast: i === 0 })) : [empty('Keine Termine')]));
  }

  // Aufgaben (heute/morgen fällig, Überfälliges zuerst) und eigene Projekte (Familienprojekte vorerst nicht)
  const todos = memberTodos(m);
  const projects = T.projectsFor(projectLists(), new Set([m.id]), (id) => S.ownerOf(id)?.id);

  const head = h('div', { class: 'ck-head' },
    avatar(m, 52),
    h('div', { class: 'grow' }, h('div', { class: 'name' }, m.name), h('div', { class: 'sub' }, F_LONG.format(new Date(now)))),
    // Punkte (E39): Antippen öffnet die Belohnungen
    isParticipant(m) ? h('button', { class: 'pts', title: 'Belohnungen von ' + m.name, onclick: () => sheet({ title: 'Belohnungen' }, h('div', { class: 'card' }, rewardsPanel(m))) },
      h('span', { class: 'star', 'aria-hidden': 'true' }, '★'), h('span', { class: 'pts-col' }, h('b', {}, String(pointsState(m).available)),
        pointsState(m).today ? h('small', {}, 'heute +' + pointsState(m).today) : null)) : null,
    h('div', { class: 'ck-others' }, cockpitMembers().filter((o) => o.id !== m.id).map((o) =>
      h('button', { class: 'ck-other', title: 'Cockpit ' + o.name, onclick: () => { ui.cockpit = o.id; render(true); } }, avatar(o, 40)))),
    h('button', { class: 'btn text', onclick: () => setView('columns') }, 'Zur Familie'));

  return [head, h('div', { class: 'cockpit' + (school ? '' : ' noschool') + (HW.homeworkIds(S.state.family, m).size ? ' withha' : '') },
    card('r', 'Jetzt dran', toTasks, routines),
    school,
    card('t', 'Termine', () => setView('week'), terms),
    card('a', 'Aufgaben', toTasks, todos.length ? todos.map((t) => todoRow(t, color)) : empty('Nichts fällig')),
    HW.homeworkIds(S.state.family, m).size ? card('h', 'Hausaufgaben', () => { ui.taskFilter = [m.id]; ui.taskMode = 'homework'; saveUi(); setView('tasks'); }, (() => {
      const next = HW.nextSchoolIso(todayIso);
      const all = homeworkFor(m, todayIso);
      const soon = all.filter((t) => t.completed || !t.due || t.due <= next);
      const later = all.length - soon.length;
      return [homeworkList(m, soon, todayIso), soon.length ? null : empty('Nichts bis zum nächsten Schultag'),
        later ? h('div', { class: 'sub', style: { padding: '6px' } }, `später fällig: ${later}`) : null];
    })()) : null,
    card('p', 'Projekte', toTasks, projects.length ? projects.map((c) => {
      const p = T.progress(S.state.todos, c.id);
      const next = T.nextStep(S.state.todos, c.id);
      return h('button', { class: 'ck-proj', onclick: () => openProject(c) },
        h('div', { class: 'line' }, h('b', {}, c.name), h('span', { class: 'cnt' }, p.total ? `${p.done}/${p.total}` : '–')),
        progressBar(p.fraction, color),
        h('div', { class: 'sub' }, next ? 'Nächster Schritt: ' + next.summary : (p.total ? 'Alles erledigt' : 'noch keine Schritte')));
    }) : empty('Keine Projekte')),
  )];
}

// ---------------- Woche ----------------

function norm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ß/g, 'ss'); }

function viewWeek() {
  const today = day0(S.nowWall());
  const wd = (new Date(today).getUTCDay() + 6) % 7;
  const monday = today - wd * DAY + ui.weekOffset * 7 * DAY;
  const sunday = monday + 6 * DAY;
  const title = ui.weekOffset === 0 ? 'Diese Woche' : ui.weekOffset === 1 ? 'Nächste Woche' : ui.weekOffset === -1 ? 'Letzte Woche'
    : `${short(monday)} – ${short(sunday)}`;
  const bar = h('div', { class: 'weekbar' },
    ui.searchOpen
      ? h('div', { class: 'search' }, icon('search'),
        h('input', { 'data-focus': 'search', placeholder: 'Termine suchen', value: ui.search, autocomplete: 'off', oninput: (ev) => { ui.search = ev.target.value; render(); } }),
        h('button', { class: 'round small', onclick: () => { ui.search = ''; ui.searchOpen = false; render(); } }, icon('close')))
      : [h('div', { class: 'title' }, title, h('div', { class: 'date' }, F_MONTH.format(new Date(monday + 3 * DAY)))),
        h('button', { class: 'round', title: 'Suchen', onclick: () => { ui.searchOpen = true; render(); setTimeout(() => $app.querySelector('[data-focus="search"]')?.focus(), 0); } }, icon('search')),
        h('button', { class: 'round', onclick: () => { ui.weekOffset--; render(true); } }, icon('left')),
        ui.weekOffset !== 0 ? h('button', { class: 'pill', onclick: () => { ui.weekOffset = 0; render(true); } }, 'Heute') : null,
        h('button', { class: 'round', onclick: () => { ui.weekOffset++; render(true); } }, icon('right'))]);
  if (ui.searchOpen && ui.search.trim().length >= 2) return [bar, searchResults(ui.search, today)];
  const days = [];
  for (let i = 0; i < 7; i++) {
    const d = monday + i * DAY;
    const list = S.state.events.filter((e) => isOn(e, d));
    days.push(h('div', { class: 'wday' + (d === today ? ' today' : '') },
      h('div', { class: 'wh' }, h('b', {}, new Date(d).getUTCDate()), h('span', {}, F_WD.format(new Date(d)).replace('.', ''))),
      list.length ? list.map((e) => eventRow(e, d, { noLocation: true, dimPast: d === today })) : h('div', { class: 'empty' }, '–'),
      d >= today ? h('button', { class: 'add', onclick: () => newEvent(null, d) }, '+') : null));
  }
  return [bar, h('div', { class: 'week' }, days)];
}

function searchResults(q, today) {
  const words = norm(q).split(/\s+/).filter(Boolean);
  const hits = S.state.events.filter((e) => !isBlock(e) && words.every((w) => norm([e.summary, e.location, e.description].join(' ')).includes(w)));
  const seen = new Set();
  const uniq = hits.filter((e) => { const k = e.key; if (seen.has(k)) return false; seen.add(k); return true; });
  const up = uniq.filter((e) => e.end > today || e.start >= today).sort((a, b) => a.start - b.start).slice(0, 60);
  const past = uniq.filter((e) => !(e.end > today || e.start >= today)).sort((a, b) => b.start - a.start).slice(0, 20);
  const block = (title, list) => (list.length ? h('div', { class: 'card' }, h('div', { class: 'section' }, title),
    list.map((e) => h('div', {}, h('div', { class: 'daylabel' }, dayLabel(day0(e.start), today)), eventRow(e, day0(e.start))))) : null);
  if (!up.length && !past.length) return h('div', { class: 'card' }, h('div', { class: 'empty' }, `Nichts gefunden für „${q}“ (gesucht wird von drei Wochen zurück bis vier Monate voraus).`));
  return [block('Kommende Termine', up), block('Vergangene Termine', past)];
}

// ---------------- Aufgaben ----------------

function routineHint(m) {
  return `Für ${m.name} ist noch keine Routine-Liste eingerichtet. In Nextcloud eine Aufgabenliste anlegen (z. B. „Routine ${m.name}“), mit dem Board-Konto teilen und in der Android-App unter Einstellungen ${m.name} zuordnen und auf „Routine“ stellen.`;
}

function taskChips(filter) {
  const toggle = (id) => {
    if (id === null) ui.taskFilter = [];
    else ui.taskFilter = filter.has(id) ? ui.taskFilter.filter((x) => x !== id) : [...ui.taskFilter, id];
    if (ui.taskFilter.length === S.members().length) ui.taskFilter = [];
    saveUi();
    render();
  };
  return h('div', { class: 'chips', style: { padding: '0', flex: '1' } },
    h('button', { class: 'chip plain' + (filter.size ? '' : ' on'), onclick: () => toggle(null) }, 'Alle'),
    S.members().map((m) => h('button', { class: 'chip' + (filter.has(m.id) ? ' on' : ''), style: { '--c': S.memberColor(m) }, onclick: () => toggle(m.id) }, avatar(m, 28), m.name)));
}

// ---------------- Punkte und Belohnungen (E39, wie PointsUi.kt) ----------------

const kindOf = (id) => S.collection(id)?.kind;
const pointsState = (m) => P.stateOf(S.state.points, S.state.todos, S.state.family, m, S.todayIso(), kindOf);
const isParticipant = (m) => P.participants(S.state.family).some((x) => x.id === m.id);

function pointsBadge(m) {
  const st = pointsState(m);
  return h('button', { class: 'pts', title: 'Punkte von ' + m.name, onclick: () => pointsHistory(m) },
    h('span', { class: 'star', 'aria-hidden': 'true' }, '★'),
    h('span', { class: 'pts-col' }, h('b', {}, String(st.available)), st.today ? h('small', {}, 'heute +' + st.today) : null));
}

function rewardsPanel(m) {
  const st = pointsState(m);
  const color = S.memberColor(m);
  const list = P.rewards(S.state.todos, S.state.family, m);
  return [
    h('div', { class: 'head' }, avatar(m, 40), h('div', { class: 'grow' }, h('div', { class: 'name' }, m.name)), pointsBadge(m)),
    (() => {
      // neue Belohnung direkt hier anlegen (Preis im Titel)
      const target = [...P.rewardIds(S.state.family, m)].find((id) => S.collection(id) && !S.collection(id).readOnly);
      return target ? h('button', { class: 'btn text', onclick: () => newTodoIn(m, target) }, '+ Belohnung anlegen') : null;
    })(),
    list.length ? list.map((r) => {
      const price = P.price(r);
      const ok = !r.completed && price > 0 && st.available >= price;
      const hint = r.completed ? 'Eingelöst – wird gleich gebucht' : price <= 0 ? 'Preis fehlt: z. B. „(50 Punkte)“ an den Titel anhängen'
        : ok ? 'Kann eingelöst werden' : `Noch ${price - st.available} Punkte`;
      return h('div', { class: 'reward' },
        h('div', { class: 'grow' },
          h('div', { class: 'line' }, h('b', {}, P.title(r)), h('span', { class: 'cnt' }, price > 0 ? `${price} Punkte` : 'ohne Preis')),
          progressBar(price > 0 ? Math.min(1, Math.max(0, st.available / price)) : 0, color),
          h('div', { class: 'sub' + (ok ? ' ok' : '') }, hint)),
        h('button', { class: 'btn', disabled: !ok, onclick: () => redeemSheet(r, m, st) }, 'Einlösen'));
    }) : h('div', { class: 'empty' }, 'Noch keine Belohnungen. Preis in den Titel schreiben, z. B. „Kinoabend (50 Punkte)“.'),
  ];
}

function redeemSheet(r, m, st) {
  const hash = S.state.family?.rewardPinHash || '';
  const pin = h('input', { type: 'password', inputmode: 'numeric', autocomplete: 'off', maxlength: '8', placeholder: '••••' });
  sheet({
    title: `„${P.title(r)}“ für ${m.name} einlösen?`,
    saveLabel: 'Einlösen',
    onSave: hash ? async () => {
      if ((await P.pinHash(pin.value)) !== hash) throw new Error('Falsche PIN');
      await S.setTodoDone(r, true);
      toast('Eingelöst – das Hauptgerät zieht die Punkte ab');
    } : null,
  },
  h('p', {}, `Es werden ${P.price(r)} Punkte abgezogen, danach bleiben ${st.available - P.price(r)}.`),
  hash ? field('PIN von Mama oder Papa', pin) : h('p', { class: 'err' }, 'Es ist noch keine PIN festgelegt – das geht in der App unter Einstellungen › Listen › Punkte & Belohnungen.'));
}

function pointsHistory(m) {
  const st = pointsState(m);
  const todayIso = S.todayIso();
  const ids = P.earnIds(S.state.family, m, kindOf);
  const todayItems = S.state.todos.filter((t) => ids.has(t.collectionId) && t.completed && t.completedAt != null && isoDate(t.completedAt) === todayIso);
  const byDay = new Map();
  for (const e of (S.state.points?.buchungen || []).filter((x) => x.person === m.id)) {
    if (!byDay.has(e.tag)) byDay.set(e.tag, []);
    byDay.get(e.tag).push(e);
  }
  const fmt = new Intl.DateTimeFormat('de-DE', { weekday: 'long', day: 'numeric', month: 'numeric', timeZone: 'UTC' });
  const sign = (n) => (n >= 0 ? '+' : '') + n;
  const day = (label, sum, rows) => h('div', { class: 'pday' }, h('div', { class: 'line section' }, h('span', {}, label), h('span', {}, sum)), rows);
  sheet({ title: 'Punkte von ' + m.name },
    h('div', { class: 'pts-big' }, h('b', {}, `${st.available} Punkte`), h('div', {}, `Gebucht bis gestern · heute vorläufig +${st.today}`)),
    todayItems.length ? day('HEUTE · VORLÄUFIG', sign(st.today), todayItems.map((t) => h('div', { class: 'line' }, h('span', {}, P.title(t)), h('span', { class: 'pend' }, sign(P.weight(t)))))) : null,
    [...byDay.keys()].sort().reverse().map((tag) => {
      const list = byDay.get(tag);
      return day(fmt.format(wallOfIso(tag)).toUpperCase(), sign(list.reduce((a, e) => a + e.punkte, 0)),
        list.map((e) => h('div', { class: 'line' }, h('span', {}, e.text),
          e.art === 'abgelehnt' ? h('span', { class: 'pend' }, 'abgelehnt') : h('span', { class: e.art === 'belohnung' ? 'minus' : 'plus' }, sign(e.punkte)))));
    }),
    !todayItems.length && !byDay.size ? h('div', { class: 'empty' }, 'Noch keine Punkte – gebucht wird jeden Morgen für den Vortag.') : null);
}

function viewTasks() {
  const modes = [['overview', 'Übersicht']];
  if (S.members().some((m) => routineIds(m).size)) modes.push(['routines', 'Routinen']);
  if (HW.homeworkMembers(S.state.family).length) modes.push(['homework', 'Hausaufgaben']);
  if (projectLists().length) modes.push(['projects', 'Projekte']);
  modes.push(['tasks', 'Aufgaben']);
  if (P.participants(S.state.family).length) modes.push(['rewards', 'Belohnungen']);
  const mode = modes.some(([k]) => k === ui.taskMode) ? ui.taskMode : modes[0][0];
  // eigene Auswahl für die Aufgaben, unabhängig von Personen/Woche (E31)
  const filter = new Set(ui.taskFilter || []);
  const people = S.members().filter((m) => !filter.size || filter.has(m.id));
  const seg = h('div', { class: 'seg', style: { margin: '0' } }, modes.map(([k, l]) =>
    h('button', { class: mode === k ? 'on' : '', onclick: () => { ui.taskMode = k; render(true); } }, l)));
  const bar = h('div', { class: 'taskbar' }, taskChips(filter), seg);
  const today = S.todayIso();
  const now = S.nowWall();
  const projects = T.projectsFor(projectLists(), filter, (id) => S.ownerOf(id)?.id);
  const cards = [];
  const projectCard = (c, full, standalone = true) => {
    const owner = S.ownerOf(c.id);
    const color = owner ? S.memberColor(owner) : 'var(--accent)';
    const p = T.progress(S.state.todos, c.id);
    const next = T.nextStep(S.state.todos, c.id);
    return h('div', { class: standalone ? 'card' : 'prow' },
      h('div', { class: 'head' }, owner ? avatar(owner, full ? 34 : 28) : null,
        h('div', { class: 'grow' }, h('div', { class: 'name' }, c.name), h('div', { class: 'sub' }, p.total ? `${p.done} von ${p.total} erledigt` : 'noch keine Schritte')),
        !c.readOnly ? h('button', { class: 'round small', style: { background: 'var(--card-alt)' }, title: 'Neuer Schritt', onclick: () => newTodoIn(owner, c.id) }, icon('plus')) : null),
      progressBar(p.fraction, color),
      full ? T.projectSteps(S.state.todos, c.id, now).map((t) => todoRow(t, color))
        : h('div', { class: 'sub', style: { padding: '0 6px 6px' } }, next ? 'Nächster Schritt: ' + next.summary + (next.due ? ' · ' + dueLabel(next, today) : '') : (p.total ? 'Alles erledigt' : '')));
  };
  if (mode === 'homework') {
    const ps = HW.homeworkMembers(S.state.family).filter((m) => !filter.size || filter.has(m.id));
    return [bar, h('div', { class: 'overview' }, ps.map((m) => {
      const list = homeworkFor(m, today);
      return h('div', { class: 'card' }, h('div', { class: 'head' }, avatar(m, 36), h('div', { class: 'grow' }, h('div', { class: 'name' }, m.name), h('div', { class: 'sub' }, `${list.filter((t) => !t.completed).length} offen · aus Untis`))),
        list.length ? homeworkList(m, list, today) : h('div', { class: 'empty' }, 'Nichts offen'));
    }))];
  }
  if (mode === 'rewards') {
    const ps = P.participants(S.state.family).filter((m) => !filter.size || filter.has(m.id));
    return [bar, h('div', { class: 'overview' }, ps.length ? ps.map((m) => h('div', { class: 'card' }, rewardsPanel(m)))
      : h('div', { class: 'card' }, h('div', { class: 'empty' }, 'Für die gewählten Personen ist keine Belohnungs-Liste eingerichtet.')))];
  }
  if (mode === 'overview') {
    // Routinen heute
    const rp = people.filter((m) => routineIds(m).size);
    const sums = rp.map((m) => [m, T.routineSummary(S.state.todos, routineIds(m), now)]);
    const done = sums.reduce((a, [, x]) => a + x.done, 0), total = sums.reduce((a, [, x]) => a + x.total, 0);
    let rBody;
    if (!rp.length) rBody = h('div', { class: 'empty' }, filter.size === 1 ? routineHint(people[0]) : 'Keine Routinen eingerichtet');
    else if (rp.length === 1) {
      const m = rp[0]; const ids = routineIds(m);
      rBody = routinesAll(m);
    } else rBody = sums.map(([m, x]) => h('button', { class: 'rsum', onclick: () => { ui.taskFilter = [m.id]; saveUi(); render(); } }, avatar(m, 36),
      h('div', { class: 'grow' }, h('div', { class: 'line' }, h('b', {}, m.name), h('span', { class: 'cnt' }, `${x.done}/${x.total}`)),
        progressBar(x.total ? x.done / x.total : 0, S.memberColor(m)),
        h('div', { class: 'sub' }, x.next ? 'als Nächstes: ' + x.next.summary + (x.next.dueTime ? ' · ' + x.next.dueTime.replace(/^0/, '') : '') : 'Alles erledigt'))));
    cards.push(h('div', { class: 'card' }, h('div', { class: 'head' }, h('div', { class: 'grow' }, h('div', { class: 'name' }, 'Routinen heute'), total ? h('div', { class: 'sub' }, `${done} von ${total} erledigt`) : null)), rBody));
    // Hausaufgaben (E41)
    const hp = HW.homeworkMembers(S.state.family).filter((m) => !filter.size || filter.has(m.id));
    if (hp.length) {
      const all = hp.flatMap((m) => HW.open(S.state.todos, HW.homeworkIds(S.state.family, m)).map((t) => [m, t]));
      const groups = new Map();
      for (const [m, t] of all) { const g = HW.groupOf(t, today); if (!groups.has(g)) groups.set(g, []); groups.get(g).push([m, t]); }
      cards.push(h('div', { class: 'card' }, h('div', { class: 'head' }, h('div', { class: 'grow' }, h('div', { class: 'name' }, 'Hausaufgaben'), h('div', { class: 'sub' }, all.length ? `${all.length} offen · aus Untis` : 'nichts offen · aus Untis'))),
        all.length ? [...groups].flatMap(([g, list]) => [h('div', { class: 'section' + (g === 'Überfällig' ? ' late' : '') }, g),
          ...list.map(([m, t]) => hp.length > 1 ? h('div', { class: 'withav' }, avatar(m, 26), h('div', { style: { flex: 1 } }, todoRow(t, S.memberColor(m), HW.dueLabel(t, today)))) : todoRow(t, S.memberColor(m), HW.dueLabel(t, today)))])
          : h('div', { class: 'empty' }, 'Alles erledigt')));
    }
    // Aufgaben
    const ids = new Set(people.flatMap((m) => [...plainIds(m)]));
    const groups = T.openByDue(S.state.todos, ids, today);
    const open = groups.reduce((a, [, , l]) => a + l.length, 0);
    const target = people.find((m) => canWritePlain(m));
    cards.push(h('div', { class: 'card' },
      h('div', { class: 'head' }, h('div', { class: 'grow' }, h('div', { class: 'name' }, 'Aufgaben'), h('div', { class: 'sub' }, open ? `${open} offen` : 'nichts offen')),
        target ? h('button', { class: 'round small', style: { background: 'var(--card-alt)' }, onclick: () => newTodo(target) }, icon('plus')) : null),
      groups.length ? groups.flatMap(([k, l, items]) => [h('div', { class: 'section' + (k === 'OVERDUE' ? ' late' : '') }, l),
        ...items.map((t) => { const o = S.ownerOf(t.collectionId); return people.length > 1 && o ? h('div', { class: 'withav' }, avatar(o, 26), h('div', { style: { flex: 1 } }, todoRow(t, S.memberColor(o)))) : todoRow(t, o ? S.memberColor(o) : 'var(--accent)'); })])
        : h('div', { class: 'empty' }, 'Alles erledigt')));
    // Projekte
    cards.push(h('div', { class: 'card' }, h('div', { class: 'head' }, h('div', { class: 'grow' }, h('div', { class: 'name' }, 'Projekte'))),
      projects.length ? projects.map((c) => projectCard(c, filter.size === 1, false))
        : h('div', { class: 'empty' }, projectLists().length ? 'Keine Projekte' : 'Keine Projekte eingerichtet')));
    return [bar, h('div', { class: 'overview' }, cards)];
  }
  if (mode === 'routines') {
    for (const m of people) {
      const ids = routineIds(m);
      if (!ids.size && !filter.size) continue;
      if (!ids.size) {
        cards.push(h('div', { class: 'card' }, h('div', { class: 'head' }, avatar(m, 42), h('div', { class: 'grow' }, h('div', { class: 'name' }, m.name))),
          h('div', { class: 'empty' }, routineHint(m))));
        continue;
      }
      const items = S.state.todos.filter((t) => ids.has(t.collectionId));
      const sum = T.routineSummary(S.state.todos, ids, S.nowWall());
      const target = [...ids].find((id) => !S.collection(id)?.readOnly);
      cards.push(h('div', { class: 'card' },
        h('div', { class: 'head' }, avatar(m, 42),
          h('div', { class: 'grow' }, h('div', { class: 'name' }, m.name), h('div', { class: 'sub' }, `${sum.done} von ${sum.total} heute erledigt`)),
          target ? h('button', { class: 'round small', style: { background: 'var(--card-alt)' }, title: 'Neue Routine', onclick: () => newTodoIn(m, target) }, icon('plus')) : null),
        items.length ? routinesAll(m)
          : h('div', { class: 'empty' }, 'Noch keine Routinen')));
    }
  } else if (mode === 'projects') {
    for (const c of projects) cards.push(projectCard(c, true));
  } else {
    for (const m of people) {
      const todos = memberAllTodos(m);
      const can = canWritePlain(m);
      if (!todos.length && !can) continue;
      const open = todos.filter((t) => !t.completed).length;
      cards.push(h('div', { class: 'card' },
        h('div', { class: 'head' }, avatar(m, 42),
          h('div', { class: 'grow' }, h('div', { class: 'name' }, m.name), h('div', { class: 'sub' }, countLabel(open, 'offene Aufgabe', 'offene Aufgaben', 'alles erledigt'))),
          can ? h('button', { class: 'round small', style: { background: 'var(--card-alt)' }, onclick: () => newTodo(m) }, icon('plus')) : null),
        todos.length ? todos.map((t) => todoRow(t, S.memberColor(m))) : h('div', { class: 'empty' }, 'Keine Aufgaben')));
    }
  }
  const body = cards.length ? h('div', { class: 'school-grid' }, cards) : h('div', { class: 'card' }, h('div', { class: 'empty' }, 'Nichts für diese Auswahl.'));
  return [bar, body];
}

// ---------------- Schule ----------------

function nextSchoolDayIso(fromIso) {
  let d = wallOfIso(fromIso) + DAY;
  while ([0, 6].includes(new Date(d).getUTCDay())) d += DAY;
  return isoDate(d);
}

function viewSchool() {
  const now = S.nowWall();
  const today = S.todayIso();
  const wd = new Date(day0(now)).getUTCDay();
  const after = (now - day0(now)) >= (15 * 60 + 15) * 60000;
  const tab = ui.schoolTab || (after || wd === 0 || wd === 6 ? 'next' : 'today');
  const schedules = S.state.family?.schedules || [];
  const kids = schedules.map((s) => [S.members().find((m) => m.id === s.memberId), s]).filter(([m]) => m);
  const seg = h('div', { class: 'seg' }, [['today', 'Heute'], ['next', 'Nächster Schultag'], ['week', 'Woche']].map(([k, l]) =>
    h('button', { class: tab === k ? 'on' : '', onclick: () => { ui.schoolTab = k; render(true); } }, l)));
  const data = S.state.school;
  const note = !data ? h('div', { class: 'card' }, h('div', { class: 'note' },
    'Der Stundenplan kommt vom Hauptgerät (Wandtablet): es legt ihn als Familienboard/schule.json in der Nextcloud ab. Sobald das Tablet die neue Version hat und einmal aktualisiert, erscheint er hier.')) : null;
  if (tab === 'week') return [seg, note, schoolWeek(kids, data, today)];
  const iso = tab === 'today' ? today : nextSchoolDayIso(today);
  return [seg, note, h('div', { class: 'school-grid' }, kids.map(([m, s]) => kidDayCard(m, s, data, iso, today)))];
}

function kidDay(data, memberId, iso) { return (data?.kinder?.[memberId] || []).find((d) => d.datum === iso) || null; }

function kidDayCard(m, s, data, iso, today) {
  const d = kidDay(data, m.id, iso);
  const connected = !!(s.collectionId || s.untisUrl);
  const label = dayLabel(wallOfIso(iso), wallOfIso(today));
  let sub;
  if (!connected) sub = 'Untis-Link fehlt noch';
  else if (!d || !d.stunden?.length) sub = `${label}: kein Unterricht`;
  else if (!d.beginn) sub = `${label}: Unterricht entfällt`;
  else sub = `${label}: ${d.beginn} – ${d.ende}` + (d.ueblichesEnde ? ` (sonst ${d.ueblichesEnde})` : '');
  return h('div', { class: 'card' },
    h('div', { class: 'head' }, avatar(m, 42), h('div', { class: 'grow' }, h('div', { class: 'name' }, m.name), h('div', { class: 'sub' }, sub))),
    (d?.hinweise || []).map((x) => h('div', { class: 'hint' }, x)),
    (d?.stunden || []).map((l) => lessonRow(l, false, haSet(m, iso))),
    HW.homeworkIds(S.state.family, m).size ? [h('div', { class: 'section' }, 'HAUSAUFGABEN'),
      (() => { const list = homeworkFor(m, today).filter((t) => t.completed || !t.due || t.due <= addIsoDays(today, 7)); return list.length ? homeworkList(m, list, today) : h('div', { class: 'empty' }, 'Nichts offen'); })()] : null);
}

// ---------------- Hausaufgaben (E41, wie HomeworkUi.kt) ----------------

const addIsoDays = (iso, n) => new Date(Date.parse(iso + 'T00:00:00Z') + n * DAY).toISOString().slice(0, 10);
const haSet = (m, iso) => HW.dueSubjects(S.state.todos, HW.homeworkIds(S.state.family, m), iso);

/** Offene Hausaufgaben plus heute Erledigtes. */
function homeworkFor(m, todayIso) {
  const ids = HW.homeworkIds(S.state.family, m);
  const doneToday = S.state.todos.filter((t) => ids.has(t.collectionId) && t.completed && t.completedAt != null && isoDate(t.completedAt) === todayIso);
  return [...HW.open(S.state.todos, ids), ...doneToday];
}

function homeworkList(m, items, todayIso, withAvatar = false) {
  const bring = [...new Set(items.filter((t) => !t.completed).map(HW.bring).filter(Boolean))];
  return [
    bring.length ? h('div', { class: 'hint ha-bring' }, 'Mitbringen: ' + bring.join(', ')) : null,
    items.map((t) => withAvatar ? h('div', { class: 'withav' }, avatar(m, 26), h('div', { style: { flex: 1 } }, todoRow(t, S.memberColor(m), HW.dueLabel(t, todayIso))))
      : todoRow(t, S.memberColor(m), HW.dueLabel(t, todayIso))),
  ];
}

function lessonRow(l, compact = false, ha = null) {
  const st = l.status || 'NORMAL';
  const due = ha && ha.has(String(l.fach || '').toLowerCase());
  const meta = [l.raum, l.lehrkraft].filter(Boolean).join(' · ');
  return h('div', { class: 'lesson' + (st === 'CANCELLED' ? ' cancelled' : '') },
    compact ? null : h('div', { class: 'p' }, l.stunden ? l.stunden : '', h('small', {}, l.beginn)),
    h('div', {},
      h('div', { class: 'f' }, compact && l.stunden ? `${l.stunden} ` : '', l.fach, STATE_LABEL[st] ? h('span', { class: 'badge' + (st === 'CANCELLED' ? ' red' : '') }, STATE_LABEL[st]) : null,
        due ? h('span', { class: 'ha' }, compact ? 'HA' : 'HA fällig') : null),
      meta || !compact ? h('div', { class: 'm' }, compact ? meta : [`${l.beginn}–${l.ende}`, meta].filter(Boolean).join(' · ')) : null));
}

function schoolWeek(kids, data, today) {
  const t = wallOfIso(today);
  const wd = (new Date(t).getUTCDay() + 6) % 7;
  const monday = wd >= 5 ? t + (7 - wd) * DAY : t - wd * DAY;
  return kids.map(([m, s]) => h('div', { class: 'card' },
    h('div', { class: 'head' }, avatar(m, 36), h('div', { class: 'grow' }, h('div', { class: 'name' }, m.name),
      h('div', { class: 'sub' }, s.collectionId || s.untisUrl ? `${short(monday)} – ${short(monday + 4 * DAY)}` : 'Untis-Link fehlt noch'))),
    h('div', { class: 'sweek' }, [0, 1, 2, 3, 4].map((i) => {
      const iso = isoDate(monday + i * DAY);
      const d = kidDay(data, m.id, iso);
      return h('div', { class: 'wday' + (iso === today ? ' today' : ''), style: { background: 'var(--card-alt)' } },
        h('div', { class: 'wh' }, h('b', {}, new Date(monday + i * DAY).getUTCDate()), h('span', {}, DAY_NAMES[i]), d?.beginn ? h('span', {}, `${d.beginn}–${d.ende}`) : null),
        (d?.hinweise || []).map((x) => h('div', { class: 'hint' }, x)),
        d?.stunden?.length ? d.stunden.map((l) => lessonRow(l, true)) : h('div', { class: 'empty' }, '–'));
    }))));
}

// ---------------- Einkauf ----------------

function viewShop() {
  const id = S.shoppingId();
  if (!id) return h('div', { class: 'card' }, h('div', { class: 'empty' }, 'Keine Einkaufsliste gewählt – das wird auf dem Tablet in der Familien-Einrichtung festgelegt.'));
  const items = S.state.todos.filter((t) => t.collectionId === id);
  const known = new Set(CATEGORIES.map((c) => c[0]));
  const cat = (t) => (known.has(t.categories) ? t.categories : categoryOf(t.summary));
  const open = items.filter((t) => !t.completed);
  const done = items.filter((t) => t.completed);
  const groups = new Map();
  for (const t of open.sort((a, b) => categoryRank(cat(a)) - categoryRank(cat(b)) || a.summary.localeCompare(b.summary, 'de'))) {
    const c = cat(t);
    if (!groups.has(c)) groups.set(c, []);
    groups.get(c).push(t);
  }
  const add = async () => {
    const input = $app.querySelector('[data-focus="shop"]');
    const names = parseItems(input.value);
    if (!names.length) return;
    input.value = '';
    await run(() => S.addShopping(names), (n) => (n ? `${n} Artikel eingetragen` : 'Steht schon auf der Liste'));
  };
  return [
    h('form', { class: 'addrow', onsubmit: (ev) => { ev.preventDefault(); add(); } },
      h('input', { 'data-focus': 'shop', placeholder: 'Milch, Brot und Äpfel …', enterkeyhint: 'done', autocomplete: 'off' }),
      h('button', { class: 'round accent', style: { width: '52px', height: '52px' }, type: 'submit', title: 'Hinzufügen' }, icon('plus'))),
    mealCard(),
    open.length ? h('div', { class: 'shop' }, [...groups].map(([c, list]) => h('div', { class: 'card' },
      h('div', { class: 'section', style: { paddingTop: '0' } }, c), list.map((t) => todoRow(t, 'var(--accent)'))))) : h('div', { class: 'card' }, h('div', { class: 'empty' }, 'Die Einkaufsliste ist leer.')),
    done.length ? h('div', { class: 'card', style: { marginTop: '14px' } },
      h('div', { class: 'section', style: { paddingTop: '0' } }, h('span', { class: 'grow' }, `Erledigt (${done.length})`),
        h('button', { class: 'btn flat', onclick: () => run(() => S.removeCompletedShopping(), (n) => `${n} erledigte gelöscht`) }, 'Erledigte löschen')),
      done.map((t) => todoRow(t, 'var(--faint)'))) : null,
  ];
}

/** Cookidoo-Wochenplan (E27): nur anzeigen, kein Antippen – wie MealPlanCard in der App. */
function mealCard() {
  const today = S.todayIso();
  if (!S.state.meals) return null; // keine wochenplan.json → keine Karte
  const days = upcomingMeals(S.state.meals, today);
  return h('div', { class: 'card meals', style: { marginBottom: '14px' } },
    h('div', { class: 'section', style: { paddingTop: '0' } }, icon('pot'), h('span', { class: 'grow', style: { marginLeft: '8px' } }, `Die nächsten ${MEAL_DAYS} Tage`)),
    days.length ? null : h('div', { class: 'empty' }, `Noch nichts geplant – in Cookidoo für die nächsten ${MEAL_DAYS} Tage Rezepte in den Wochenplan legen.`),
    days.map((d) => h('div', { class: 'meal-day' + (d.date === today ? ' today' : '') },
      h('div', { class: 'meal-label' }, mealDayLabel(d.date, today)),
      h('div', { class: 'meal-list' }, d.meals.map((m) => h('div', { class: 'meal' },
        h('span', { class: 'meal-name' }, m.name),
        mealDuration(m.dauerMin) ? h('span', { class: 'meal-time' }, mealDuration(m.dauerMin)) : null))))));
}

// ---------------- Dialoge ----------------

// Natives <dialog> mit showModal(): Fokus bleibt im Dialog, Esc schließt, Hintergrund ist gesperrt.
// Öffnen animiert per CSS (@starting-style). Schließen: [data-closing] setzen, Übergang abwarten,
// dann close() und entfernen – so klappt die Ausblende-Animation in allen Browsern gleich.
function sheet({ title, onSave, saveLabel = 'Speichern', extra }, ...content) {
  let closing = false;
  const opener = document.activeElement;
  const finish = () => {
    if (box.open) box.close();
    if (!box.isConnected) return;
    box.remove();
    render();
    // render() baut die Knöpfe neu – Fokus auf den neuen Knopf mit gleichem Titel zurücksetzen.
    if (opener && !opener.isConnected && opener.title) $app.querySelector(`[title="${CSS.escape(opener.title)}"]`)?.focus({ preventScroll: true });
  };
  const close = async () => {
    if (closing || !box.isConnected) return;
    closing = true;
    box.setAttribute('data-closing', '');
    const anims = box.getAnimations({ subtree: true });
    if (anims.length) await Promise.race([Promise.allSettled(anims.map((a) => a.finished)), new Promise((r) => setTimeout(r, 500))]);
    finish();
  };
  const err = h('div', { class: 'err hidden' });
  const saveBtn = onSave ? h('button', { class: 'btn' }, saveLabel) : null;
  if (saveBtn) {
    saveBtn.onclick = async () => {
      saveBtn.disabled = true;
      err.classList.add('hidden');
      try { await onSave(); close(); } catch (e) { err.textContent = e.message || String(e); err.classList.remove('hidden'); saveBtn.disabled = false; }
    };
  }
  const heading = h('h2', { id: 'sheet-title' }, title);
  const box = h('dialog', { class: 'sheet', 'aria-labelledby': 'sheet-title' },
    h('div', { class: 'bar' }, h('button', { class: 'btn flat', onclick: close }, onSave ? 'Abbrechen' : 'Schließen'), h('div', { class: 'grow' }), extra || null, saveBtn),
    heading,
    h('div', { class: 'content' }, err, content));
  // Esc / Zurück-Geste: animiert schließen statt sofort.
  box.addEventListener('cancel', (ev) => { ev.preventDefault(); close(); });
  // Falls der Browser trotzdem direkt schließt (z. B. wiederholtes Esc): aufräumen.
  box.addEventListener('close', finish);
  // Tippen auf den abgedunkelten Hintergrund schließt – aber nur, wenn der Druck auch dort begann
  // (sonst schließt ein Markieren von Text, das außerhalb endet, den Dialog).
  const outside = (ev) => { const r = box.getBoundingClientRect(); return ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom; };
  let downOutside = false;
  box.addEventListener('pointerdown', (ev) => { downOutside = ev.target === box && outside(ev); });
  box.addEventListener('click', (ev) => { if (downOutside && ev.target === box && outside(ev)) close(); downOutside = false; });
  $layer.replaceChildren(box);
  box.showModal();
  return { close, err, box };
}

function field(label, input) { return h('div', { class: 'field' }, h('label', {}, label), input); }
function switchRow(label, on, onChange) {
  const sw = h('button', { class: 'switch' + (on ? ' on' : ''), role: 'switch', 'aria-checked': String(on) });
  sw.onclick = () => { on = !on; sw.classList.toggle('on', on); sw.setAttribute('aria-checked', String(on)); onChange(on); };
  return h('div', { class: 'field' }, h('div', { class: 'toggle' }, label, sw));
}

function collectionLabel(c) {
  const owner = S.ownerOf(c.id)?.name;
  return owner && !c.name.toLowerCase().includes(owner.toLowerCase()) ? `${owner} · ${c.name}` : c.name;
}

const REMINDERS = [[-1, 'Keine'], [0, 'Zu Beginn'], [5, '5 Minuten vorher'], [10, '10 Minuten vorher'], [15, '15 Minuten vorher'],
  [30, '30 Minuten vorher'], [60, '1 Stunde vorher'], [120, '2 Stunden vorher'], [1440, '1 Tag vorher'], [2880, '2 Tage vorher']];

/** Routinen kennen nur diese Rhythmen (E43); alles andere gilt als „Jeden Tag“. */
function routineRule(r) {
  const none = parseRecurrence(null);
  if (r?.freq === 'WEEKLY') return { ...none, freq: 'WEEKLY', interval: Math.min(2, Math.max(1, r.interval || 1)), byDay: [...(r.byDay || [])].sort() };
  if (r?.freq === 'MONTHLY') return { ...none, freq: 'MONTHLY' };
  return none;
}

/** „Wann?“ für Routinen: Jeden Tag · An bestimmten Tagen · Einmal pro Woche · Alle 2 Wochen · Monatlich. */
function routineWhen(rule, onChange) {
  const none = parseRecurrence(null);
  const kind = rule.freq === 'WEEKLY' && rule.byDay.length ? 1 : rule.freq === 'WEEKLY' && rule.interval === 2 ? 3
    : rule.freq === 'WEEKLY' ? 2 : rule.freq === 'MONTHLY' ? 4 : 0;
  const pick = (i) => onChange([none,
    { ...none, freq: 'WEEKLY', byDay: rule.byDay.length ? rule.byDay : [5] },
    { ...none, freq: 'WEEKLY' }, { ...none, freq: 'WEEKLY', interval: 2 }, { ...none, freq: 'MONTHLY' }][i]);
  const parts = [field('Wann?', h('div', { class: 'days pills' },
    ['Jeden Tag', 'An bestimmten Tagen', 'Einmal pro Woche', 'Alle 2 Wochen', 'Monatlich'].map((l, i) =>
      h('button', { type: 'button', class: kind === i ? 'on' : '', onclick: () => pick(i) }, l))))];
  if (kind === 1) {
    parts.push(h('div', { class: 'days' }, DAY_NAMES.map((n, i) => h('button', {
      type: 'button', class: rule.byDay.includes(i) ? 'on' : '',
      onclick: () => { const s = new Set(rule.byDay); if (s.has(i)) s.delete(i); else s.add(i); if (s.size) onChange({ ...rule, byDay: [...s].sort() }); },
    }, n))));
    parts.push(switchRow('Nur jede 2. Woche', rule.interval === 2, (on) => onChange({ ...rule, interval: on ? 2 : 1 })));
  }
  return h('div', {}, ...parts);
}

function recurrenceFields(rec, onChange, startIso) {
  const wrap = h('div', {});
  const draw = () => {
    const opts = [['NONE', 'Keine'], ['DAILY', 'Täglich'], ['WEEKLY', 'Wöchentlich'], ['MONTHLY', 'Monatlich'], ['YEARLY', 'Jährlich']];
    if (rec.freq === 'CUSTOM') opts.push(['CUSTOM', 'Benutzerdefiniert (bleibt erhalten)']);
    const sel = h('select', { onchange: (ev) => {
      const f = ev.target.value;
      rec = f === 'CUSTOM' ? rec : { freq: f, interval: 1, byDay: f === 'WEEKLY' ? [(new Date(wallOfIso(startIso())).getUTCDay() + 6) % 7] : [], until: null, count: null };
      onChange(rec); draw();
    } }, opts.map(([v, l]) => h('option', { value: v, selected: rec.freq === v }, l)));
    const parts = [field('Wiederholen', sel)];
    if (!['NONE', 'CUSTOM'].includes(rec.freq)) {
      const unit = { DAILY: 'Tage', WEEKLY: 'Wochen', MONTHLY: 'Monate', YEARLY: 'Jahre' }[rec.freq];
      parts.push(h('div', { class: 'row2' },
        field(`Alle … ${unit}`, h('input', { type: 'number', min: 1, max: 99, value: rec.interval, oninput: (ev) => { rec = { ...rec, interval: Math.max(1, +ev.target.value || 1) }; onChange(rec); } })),
        field('Bis (leer = immer)', h('input', { type: 'date', value: rec.until || '', onchange: (ev) => { rec = { ...rec, until: ev.target.value || null, count: null }; onChange(rec); } }))));
      if (rec.freq === 'WEEKLY') {
        parts.push(h('div', { class: 'days' }, DAY_NAMES.map((n, i) => h('button', {
          class: rec.byDay.includes(i) ? 'on' : '',
          onclick: () => { const s = new Set(rec.byDay); if (s.has(i)) s.delete(i); else s.add(i); rec = { ...rec, byDay: [...s] }; onChange(rec); draw(); },
        }, n))));
      }
    }
    wrap.replaceChildren(...parts);
  };
  draw();
  return wrap;
}

function openEvent(e) {
  if (isBlock(e)) { setView('school'); return; }
  if (e.readOnly || !S.collection(e.collectionId) || S.collection(e.collectionId).readOnly) { viewEvent(e); return; }
  if (e.recurring) {
    const { close } = sheet({ title: e.summary },
      h('div', { class: 'note' }, 'Dieser Termin gehört zu einer Serie. Was möchtest du bearbeiten?'),
      h('div', { class: 'confirm', style: { background: 'var(--card)' } }, h('div', { class: 'btns' },
        h('button', { class: 'btn', onclick: () => { close(); editEvent(e, 'SINGLE'); } }, 'Nur diesen Termin'),
        h('button', { class: 'btn flat', onclick: () => { close(); editEvent(e, 'SERIES'); } }, 'Alle Termine der Serie'))));
    return;
  }
  editEvent(e, 'SERIES');
}

function viewEvent(e) {
  const c = S.collection(e.collectionId);
  const d = day0(e.start);
  sheet({ title: e.summary },
    h('div', { class: 'field' }, h('div', { class: 'toggle' }, `${dayLabel(d, day0(S.nowWall()))} · ${timeLabel(e, d)}`)),
    e.location ? field('Ort', h('div', { class: 'info', style: { padding: '6px 0 10px' } }, e.location)) : null,
    e.description ? field('Beschreibung', h('div', { class: 'info', style: { padding: '6px 0 10px' } }, e.description)) : null,
    h('div', { class: 'note' }, `Aus ${c ? collectionLabel(c) : 'einem Abo'} – nur lesbar.`));
}

function defaultTimes(dayWall) {
  const now = S.nowWall();
  let s = dayWall + 9 * 3600000;
  if (dayWall === day0(now)) s = Math.ceil(now / 3600000) * 3600000;
  return { start: s, end: s + 3600000 };
}

function newEvent(member, dayWall) {
  const cols = S.writable(member, 'EVENTS');
  if (!cols.length) { toast('Kein beschreibbarer Kalender gefunden'); return; }
  const { start, end } = defaultTimes(dayWall);
  eventEditor({
    existing: null, collectionId: cols[0].id, summary: '', location: '', description: '', allDay: false,
    start, end, recurrence: parseRecurrence(null), reminder: 30, scope: 'SERIES',
  }, member);
}

function editEvent(e, scope) {
  let start = e.start;
  let end = e.end;
  let allDay = e.allDay;
  let recurrence = parseRecurrence(null);
  if (e.recurring && scope === 'SERIES') {
    const info = S.seriesInfo(e);
    if (info) { start = info.start; end = info.end; allDay = info.allDay; recurrence = parseRecurrence(info.rrule); }
  }
  eventEditor({
    existing: e, collectionId: e.collectionId, summary: e.summary, location: e.location || '', description: e.description || '',
    allDay, start, end, recurrence, reminder: S.reminderOf(e, scope), scope,
  }, S.ownerOf(e.collectionId));
}

function eventEditor(d, member) {
  const pad = (n) => String(n).padStart(2, '0');
  const timeOf = (w) => { const x = new Date(w); return `${pad(x.getUTCHours())}:${pad(x.getUTCMinutes())}`; };
  const endIncl = d.allDay ? Math.max(d.start, d.end - DAY) : d.end;
  const draft = {
    ...d, startDate: isoDate(d.start), startTime: timeOf(d.start), endDate: isoDate(endIncl), endTime: timeOf(d.end),
  };
  const cols = S.writable(member, 'EVENTS');
  if (!cols.some((c) => c.id === draft.collectionId)) { const c = S.collection(draft.collectionId); if (c) cols.unshift(c); }

  const timeRow = h('div', {});
  const drawTimes = () => {
    timeRow.replaceChildren(
      h('div', { class: 'row2' },
        field('Beginn', h('input', { type: 'date', value: draft.startDate, onchange: (ev) => {
          const old = wallOfIso(draft.startDate);
          const delta = wallOfIso(ev.target.value) - old;
          draft.startDate = ev.target.value;
          draft.endDate = isoDate(wallOfIso(draft.endDate) + delta);
          drawTimes();
        } })),
        draft.allDay ? field('Ende', h('input', { type: 'date', value: draft.endDate, onchange: (ev) => { draft.endDate = ev.target.value; } }))
          : field('Uhrzeit', h('input', { type: 'time', value: draft.startTime, step: 300, onchange: (ev) => {
            const [a, b] = draft.startTime.split(':').map(Number);
            const [c, e2] = ev.target.value.split(':').map(Number);
            const [x, y] = draft.endTime.split(':').map(Number);
            const shift = (c * 60 + e2) - (a * 60 + b);
            const endMin = Math.min(23 * 60 + 59, Math.max(0, x * 60 + y + shift));
            draft.startTime = ev.target.value;
            draft.endTime = `${pad(Math.floor(endMin / 60))}:${pad(endMin % 60)}`;
            drawTimes();
          } }))),
      draft.allDay ? null : h('div', { class: 'row2' },
        field('Ende (Datum)', h('input', { type: 'date', value: draft.endDate, onchange: (ev) => { draft.endDate = ev.target.value; } })),
        field('Ende (Uhrzeit)', h('input', { type: 'time', value: draft.endTime, step: 300, onchange: (ev) => { draft.endTime = ev.target.value; } }))));
  };
  drawTimes();

  const remOpts = [...REMINDERS];
  if (draft.reminder === null) remOpts.unshift([null, 'Wie bisher (eigene Einstellung)']);
  else if (!remOpts.some(([v]) => v === draft.reminder)) remOpts.push([draft.reminder, `${draft.reminder} Minuten vorher`]);

  const isSingle = d.existing?.recurring && d.scope === 'SINGLE';
  const confirmBox = h('div', {});
  const del = d.existing ? h('button', { class: 'round small', title: 'Löschen', onclick: () => {
    confirmBox.replaceChildren(h('div', { class: 'confirm' },
      h('p', {}, d.existing.recurring ? (isSingle ? 'Nur diesen Termin der Serie löschen?' : 'Die ganze Serie löschen?') : 'Diesen Termin löschen?'),
      h('div', { class: 'btns' },
        h('button', { class: 'btn danger', onclick: async () => {
          if (await run(() => S.deleteEvent(d.existing, isSingle ? 'SINGLE' : 'SERIES'), 'Gelöscht')) dlg.close();
        } }, 'Löschen'),
        h('button', { class: 'btn flat', onclick: () => confirmBox.replaceChildren() }, 'Nein'))));
    dlg.box.querySelector('.content').scrollTop = 0;
  } }, icon('trash')) : null;

  const dlg = sheet({
    title: d.existing ? (isSingle ? 'Termin (nur dieser)' : 'Termin bearbeiten') : 'Neuer Termin',
    extra: del,
    onSave: async () => {
      if (!draft.summary.trim()) throw new Error('Bitte einen Titel eingeben');
      await S.saveEvent({ ...draft, scope: d.scope });
      toast('Gespeichert');
    },
  },
  confirmBox,
  field('Titel', h('input', { value: draft.summary, placeholder: 'Was?', autofocus: !d.existing, oninput: (ev) => { draft.summary = ev.target.value; } })),
  field('Kalender', h('select', { onchange: (ev) => { draft.collectionId = ev.target.value; } },
    cols.map((c) => h('option', { value: c.id, selected: c.id === draft.collectionId }, collectionLabel(c))))),
  switchRow('Ganztägig', draft.allDay, (on) => { draft.allDay = on; drawTimes(); }),
  timeRow,
  isSingle ? null : recurrenceFields(draft.recurrence, (r) => { draft.recurrence = r; }, () => draft.startDate),
  field('Erinnerung', h('select', { onchange: (ev) => { draft.reminder = ev.target.value === 'null' ? null : +ev.target.value; } },
    remOpts.map(([v, l]) => h('option', { value: String(v), selected: v === draft.reminder }, l)))),
  field('Ort', h('input', { value: draft.location, oninput: (ev) => { draft.location = ev.target.value; } })),
  field('Beschreibung', h('textarea', { oninput: (ev) => { draft.description = ev.target.value; } }, draft.description)));
}

function newTodo(member) {
  const cols = S.writable(member, 'TASKS');
  if (!cols.length) { toast('Keine beschreibbare Aufgabenliste gefunden'); return; }
  todoEditor({ existing: null, collectionId: cols[0].id, summary: '', description: '', due: null, recurrence: parseRecurrence(null) }, member);
}

function openTodo(t) {
  todoEditor({ existing: t, collectionId: t.collectionId, summary: t.summary, description: t.description || '', due: t.due, dueTime: t.dueTime || null, recurrence: t.recurrence }, S.ownerOf(t.collectionId));
}

function todoEditor(d, member) {
  const draft = { ...d };
  const cols = S.writable(member, 'TASKS');
  if (!cols.some((c) => c.id === draft.collectionId)) { const c = S.collection(draft.collectionId); if (c) cols.unshift(c); }
  const confirmBox = h('div', {});
  const del = d.existing ? h('button', { class: 'round small', title: 'Löschen', onclick: () => {
    confirmBox.replaceChildren(h('div', { class: 'confirm' }, h('p', {}, 'Diese Aufgabe löschen?'),
      h('div', { class: 'btns' },
        h('button', { class: 'btn danger', onclick: async () => { if (await run(() => S.deleteTodo(d.existing), 'Gelöscht')) dlg.close(); } }, 'Löschen'),
        h('button', { class: 'btn flat', onclick: () => confirmBox.replaceChildren() }, 'Nein'))));
  } }, icon('trash')) : null;
  const isRoutine = () => T.roleOf(S.state.family, draft.collectionId) === T.ROUTINE;
  const weeklyRoutine = () => isRoutine() && routineRule(draft.recurrence).freq !== 'NONE';
  const startRule = JSON.stringify(routineRule(d.recurrence));
  const recBox = h('div', {});
  const dateRow = h('div', { class: 'row2' },
    field('Fällig am (leer = ohne Datum)', h('input', { type: 'date', value: draft.due || '', onchange: (ev) => { draft.due = ev.target.value || null; } })),
    field('Uhrzeit (leer = ohne)', h('input', { type: 'time', value: draft.dueTime || '', onchange: (ev) => { draft.dueTime = ev.target.value || null; } })));
  const recFields = recurrenceFields(draft.recurrence, (r) => { draft.recurrence = r; }, () => draft.due || S.todayIso());
  const drawRec = () => {
    dateRow.hidden = weeklyRoutine();
    recBox.replaceChildren(...(isRoutine()
      ? [routineWhen(routineRule(draft.recurrence), (r) => { draft.recurrence = r; drawRec(); }),
        h('p', { style: { color: 'var(--muted)', fontSize: '13px', margin: '4px 2px' } }, weeklyRoutine()
          ? 'Steht im Block „Diese Woche“. Nicht geschafft → rot „nachholen“, aber höchstens bis zum nächsten Termin.'
          : 'Routine: wird jeden Tag automatisch wieder offen. Uhrzeit vor 12 Uhr = morgens, ab 12 Uhr = abends, ohne Uhrzeit = ganztags.')]
      : [recFields]));
  };
  drawRec();
  const dlg = sheet({
    title: (() => {
      const r = T.roleOf(S.state.family, d.collectionId);
      if (!d.existing) return r === T.ROUTINE ? 'Neue Routine' : r === T.PROJECT ? 'Neuer Schritt' : 'Neue Aufgabe';
      return r === T.ROUTINE ? 'Routine bearbeiten' : 'Aufgabe bearbeiten';
    })(),
    extra: del,
    onSave: async () => {
      if (!draft.summary.trim()) throw new Error('Bitte einen Titel eingeben');
      // Routinen: „Wann?“ – täglich ohne Regel, sonst Wochenroutine (E43); Fälligkeit = erster Termin bzw. Zeitraumbeginn
      if (isRoutine()) {
        draft.recurrence = routineRule(draft.recurrence);
        if (draft.recurrence.freq !== 'NONE') {
          draft.dueTime = null;
          if (!d.existing || JSON.stringify(draft.recurrence) !== startRule || !draft.due) draft.due = T.weeklyInitialDue(draft.recurrence, S.todayIso());
        }
      }
      await S.saveTodo(draft);
      toast('Gespeichert');
    },
  },
  confirmBox,
  field('Aufgabe', h('input', { value: draft.summary, autofocus: !d.existing, oninput: (ev) => { draft.summary = ev.target.value; } })),
  field('Liste', h('select', { onchange: (ev) => { draft.collectionId = ev.target.value; drawRec(); } },
    cols.map((c) => h('option', { value: c.id, selected: c.id === draft.collectionId }, collectionLabel(c))))),
  dateRow,
  recBox,
  field('Notiz', h('textarea', { oninput: (ev) => { draft.description = ev.target.value; } }, draft.description)));
}

function openSettings() {
  const st = S.state;
  const dev = st.device;
  const fam = st.family;
  const choice = (label, key, opts) => field(label, h('select', { onchange: (ev) => { S.setDevice({ [key]: ev.target.value }); } },
    opts.map(([v, l]) => h('option', { value: v, selected: dev[key] === v }, l))));
  const last = st.lastSuccess ? new Date(st.lastSuccess).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' }) : 'noch nie';
  const changed = fam?.changedAt ? new Date(fam.changedAt).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' }) : null;
  const ios = /iP(hone|ad|od)/.test(navigator.userAgent) && !window.navigator.standalone;
  sheet({ title: 'Einstellungen' },
    h('div', { class: 'section' }, 'Darstellung (nur dieses Gerät)'),
    choice('Hell oder dunkel', 'theme', [['auto', `Automatisch: dunkel nach Sonnenuntergang${fam?.weatherPlace ? ' in ' + fam.weatherPlace : ''}`], ['system', 'Wie das Gerät'], ['light', 'Immer hell'], ['dark', 'Immer dunkel']]),
    choice('Schriftgröße', 'fontScale', [['normal', 'Normal'], ['large', 'Groß'], ['xlarge', 'Sehr groß']]),
    choice('Funkenkranz beim Abhaken', 'celebrate', [['on', 'An'], ['off', 'Aus']]),
    h('div', { class: 'section' }, 'Familie'),
    h('div', { class: 'field' }, h('div', { class: 'toggle info' },
      `${S.members().map((m) => m.name).join(', ') || '–'}` + (changed ? `\nEingerichtet zuletzt ${changed}${fam.changedBy ? ' (' + fam.changedBy + ')' : ''}` : ''))),
    h('div', { class: 'note' }, 'Personen, Kalender-Zuordnung, Einkaufsliste und Stundenpläne kommen aus der gemeinsamen Familien-Einrichtung (familie.json) und werden in der Android-App geändert.'),
    h('div', { class: 'section' }, 'Abgleich'),
    h('div', { class: 'field' }, h('div', { class: 'toggle info' }, `Zuletzt aktualisiert: ${last}` + (st.error ? `\nFehler: ${st.error}` : ''))),
    st.notices.map((n) => h('div', { class: 'hint' }, n)),
    ios ? h('div', { class: 'note' }, 'Tipp: In Safari „Teilen“ → „Zum Home-Bildschirm“ – dann startet das Familienboard wie eine App.') : null,
    h('div', { class: 'section' }, 'Konto'),
    h('div', { class: 'field' }, h('div', { class: 'toggle info' }, `${st.login?.user} @ ${st.login?.server?.replace(/^https?:\/\//, '')}`)),
    h('div', { class: 'confirm', style: { background: 'var(--card)' } },
      h('p', {}, 'Abmelden löscht App-Passwort und zwischengespeicherte Daten auf diesem Gerät.'),
      h('div', { class: 'btns' }, h('button', { class: 'btn danger', onclick: async () => { $layer.replaceChildren(); await S.logout(); } }, 'Abmelden'))),
    h('div', { class: 'note' }, 'Familienboard Web · Version ' + (document.documentElement.dataset.version || '')));
}

// ---------------- Anmeldung ----------------

function renderLogin() {
  const err = h('div', { class: 'err hidden' });
  const server = h('input', { value: 'https://bethmann.wolkesicher.de', autocomplete: 'url', inputmode: 'url', autocapitalize: 'off' });
  const user = h('input', { autocomplete: 'username', autocapitalize: 'off', spellcheck: false });
  const pw = h('input', { type: 'password', autocomplete: 'current-password' });
  const btn = h('button', { class: 'btn', type: 'submit' }, 'Anmelden');
  const form = h('form', { onsubmit: async (ev) => {
    ev.preventDefault();
    btn.disabled = true; btn.textContent = 'Prüfe …';
    err.classList.add('hidden');
    try { await S.login(server.value, user.value, pw.value); render(true); } catch (e) {
      err.textContent = e.message || String(e); err.classList.remove('hidden');
      btn.disabled = false; btn.textContent = 'Anmelden';
    }
  } }, err, field('Nextcloud-Adresse', server), field('Benutzer (Konto des Familienboards)', user), field('App-Passwort', pw), btn);
  $app.replaceChildren(h('div', { class: 'login' },
    h('h1', {}, 'Familienboard'),
    h('p', {}, 'Termine, Aufgaben, Stundenplan und Einkauf der Familie – im Browser, auf iPhone und iPad.'),
    form,
    h('ol', {},
      h('li', {}, 'Mit dem Nextcloud-Konto anmelden, das auch das Tablet nutzt.'),
      h('li', {}, 'Ein eigenes App-Passwort für dieses Gerät anlegen: Nextcloud → Einstellungen → Sicherheit → „Neues App-Passwort erstellen“. So lässt es sich später einzeln sperren.'),
      h('li', {}, 'Die Daten bleiben zwischen diesem Gerät und eurer Nextcloud.'))));
}

// ---------------- Start ----------------

S.subscribe(() => { if (!$layer.childElementCount || !S.state.login) render(); else applyTheme(); });
let lastMinute = Math.floor(Date.now() / 60000);
setInterval(() => {
  const m = Math.floor(Date.now() / 60000);
  if (m !== lastMinute) { lastMinute = m; if (!$layer.childElementCount) render(); }
}, 5000);
setInterval(() => { if (document.visibilityState === 'visible') S.sync(false); }, 5 * 60000);
// wartet ein offline gesetzter Haken: jede Minute erneut versuchen (E36)
setInterval(() => { if (S.pendingCount() && document.visibilityState === 'visible' && !S.state.syncing) S.sync(false); }, 60000);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && Date.now() - S.state.lastSuccess > 60000) S.sync(false);
});
window.addEventListener('online', () => S.sync(false));
let lastNarrow = narrow();
window.addEventListener('resize', () => { if (narrow() !== lastNarrow) { lastNarrow = narrow(); render(true); } });
window.matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => applyTheme());

if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
S.boot().then(() => render(true));
