// Aufgaben, Routinen und Projekte (E29) – wie TaskLists.kt in der App.
// Alles normale Nextcloud-Aufgabenlisten; die Art steht in familie.json (listRoles).
// Zeiten: due = 'YYYY-MM-DD', dueTime = 'HH:MM' oder null, completedAt/now = Wandzeit in ms (Zone des Boards).

export const ROUTINE = 'routine';
export const PROJECT = 'project';
const DAY = 86400000;
const NOON = '12:00';

export const SLOT_LABEL = { MORNING: 'Morgens', EVENING: 'Abends', ALL_DAY: 'Ganztags' };

export function roleOf(family, collectionId) {
  const r = family?.listRoles?.[collectionId];
  return r === ROUTINE || r === PROJECT || r === 'reward' || r === 'homework' ? r : null;
}

export function isPlainList(family, collectionId) {
  return collectionId !== (family?.shoppingCollectionId || null) && !roleOf(family, collectionId);
}

const recentlyVisible = (t, now) => !t.completed || (t.completedAt != null && t.completedAt > now - DAY);
const isoOf = (wall) => new Date(wall).toISOString().slice(0, 10);
const addDays = (iso, n) => new Date(Date.parse(iso + 'T00:00:00Z') + n * DAY).toISOString().slice(0, 10);
const prio = (t) => (t.priority === 0 ? 10 : t.priority);
const cmp = (...keys) => (a, b) => {
  for (const k of keys) { const x = k(a), y = k(b); if (x < y) return -1; if (x > y) return 1; }
  return 0;
};

/** Personen-Ansicht: nur bis zum letzten angezeigten Tag Fälliges, Überfälliges zuerst. */
export function dueSoon(todos, ids, todayIso, daysShown, now) {
  const last = addDays(todayIso, Math.max(1, daysShown) - 1);
  return todos.filter((t) => ids.has(t.collectionId) && t.due && t.due <= last && recentlyVisible(t, now))
    .sort(cmp((t) => (t.completed ? 1 : 0), (t) => t.due, (t) => t.dueTime || '99', prio, (t) => t.summary.toLowerCase()));
}

export function allOpen(todos, ids, now) {
  return todos.filter((t) => ids.has(t.collectionId) && recentlyVisible(t, now));
}

export function slotOf(t) {
  if (!t.dueTime) return 'ALL_DAY';
  return t.dueTime < NOON ? 'MORNING' : 'EVENING';
}

export function currentSlot(now) { return new Date(now).getUTCHours() < 12 ? 'MORNING' : 'EVENING'; }

export function doneToday(t, todayIso) {
  return t.completed && (t.completedAt == null || isoOf(t.completedAt) >= todayIso);
}

/** Für die Anzeige: gestern Abgehaktes (noch nicht zurückgesetzt) gilt heute als offen. */
export function asRoutine(t, todayIso) {
  return t.completed && !doneToday(t, todayIso) ? { ...t, completed: false, completedAt: null } : t;
}

/** Gilt die Routine gerade als erledigt – täglich: heute, Wochenroutine: im aktuellen Termin/Zeitraum. */
export function routineDone(t, todayIso) {
  return isWeekly(t) ? weeklyDone(t, todayIso) : doneToday(t, todayIso);
}

const routineOrder = cmp((t) => t.dueTime || '99', (t) => t.summary.toLowerCase());

export function routinesBySlot(todos, ids) {
  // Wochenroutinen (E43) stehen im eigenen Block „Diese Woche“
  const list = todos.filter((t) => ids.has(t.collectionId) && !isWeekly(t)).sort(routineOrder);
  const out = [];
  for (const s of ['MORNING', 'EVENING', 'ALL_DAY']) {
    const items = list.filter((t) => slotOf(t) === s);
    if (items.length) out.push([s, items]);
  }
  return out;
}

export function routinesNow(todos, ids, now) {
  const s = currentSlot(now);
  return todos.filter((t) => ids.has(t.collectionId) && !isWeekly(t) && (slotOf(t) === s || slotOf(t) === 'ALL_DAY')).sort(routineOrder);
}

export function progress(todos, listId) {
  const all = todos.filter((t) => t.collectionId === listId);
  const done = all.filter((t) => t.completed).length;
  return { done, total: all.length, fraction: all.length ? done / all.length : 0 };
}

export function projectSteps(todos, listId, now) {
  return todos.filter((t) => t.collectionId === listId && recentlyVisible(t, now))
    .sort(cmp((t) => (t.completed ? 1 : 0), (t) => t.due || '9999', prio, (t) => t.summary.toLowerCase()));
}

// ---------------- Übersicht (E31) ----------------

export const DUE_GROUPS = [['OVERDUE', 'Überfällig'], ['TODAY', 'Heute'], ['TOMORROW', 'Morgen'], ['LATER', 'Später'], ['NO_DATE', 'Ohne Datum']];

export function dueGroupOf(t, todayIso) {
  if (!t.due) return 'NO_DATE';
  if (t.due < todayIso) return 'OVERDUE';
  if (t.due === todayIso) return 'TODAY';
  if (t.due === addDays(todayIso, 1)) return 'TOMORROW';
  return 'LATER';
}

/** Offene normale Aufgaben nach Fälligkeit gruppiert: [[key, label, items], …] ohne leere Gruppen. */
export function openByDue(todos, ids, todayIso) {
  const open = todos.filter((t) => ids.has(t.collectionId) && !t.completed)
    .sort(cmp((t) => t.due || '9999', (t) => t.dueTime || '99', prio, (t) => t.summary.toLowerCase()));
  return DUE_GROUPS.map(([k, l]) => [k, l, open.filter((t) => dueGroupOf(t, todayIso) === k)]).filter(([, , items]) => items.length);
}

/** Stand der Routinen heute und der nächste offene Punkt (zuerst im aktuellen Block). */
export function routineSummary(todos, ids, now) {
  const today = isoOf(now);
  const list = todos.filter((t) => ids.has(t.collectionId) && !isWeekly(t));
  const open = list.filter((t) => !doneToday(t, today)).sort(routineOrder);
  // Wochenroutinen zählen nur, wenn sie heute im Block „Diese Woche“ stehen (E43)
  const weekly = weeklyNow(todos, ids, today);
  const weeklyOpen = weekly.filter((v) => !v.item.completed);
  const slot = currentSlot(now);
  const next = open.find((t) => slotOf(t) === slot) || open.find((t) => slotOf(t) === 'ALL_DAY') || weeklyOpen[0]?.item || open[0] || null;
  const total = list.length + weekly.length;
  return { done: total - open.length - weeklyOpen.length, total, next };
}

export function nextStep(todos, listId) {
  return todos.filter((t) => t.collectionId === listId && !t.completed)
    .sort(cmp((t) => t.due || '9999', prio, (t) => t.summary.toLowerCase()))[0] || null;
}

/** Projekte für die Auswahl: ohne Auswahl alle; sonst nur die der gewählten Personen (owner = Funktion id → Person). */
export function projectsFor(lists, selected, ownerIdOf) {
  if (!selected.size) return lists;
  return lists.filter((l) => selected.has(ownerIdOf(l.id)));
}

// ---------------- Wochenroutinen (E43, wie WeeklyRoutine.kt) ----------------
// Routinen mit Wiederholung: „an bestimmten Tagen“ (BYDAY) → an diesen Tagen dran, verpasst → rot „nachholen“,
// höchstens bis zum nächsten Termin. Ohne BYDAY (einmal pro Woche, alle 2 Wochen, monatlich) → den ganzen Zeitraum offen.

const BASE = '2026-01-05'; // ein Montag
const WD = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
const DAY_NAMES = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
const dayNum = (iso) => Math.round(Date.parse(iso + 'T00:00:00Z') / DAY);
const dow = (iso) => (new Date(iso + 'T00:00:00Z').getUTCDay() + 6) % 7;
const mondayOf = (iso) => addDays(iso, -dow(iso));
const mod = (a, n) => ((a % n) + n) % n;
const weeksBetween = (a, b) => Math.round((dayNum(mondayOf(b)) - dayNum(mondayOf(a))) / 7);
const monthIso = (y, m) => { y += Math.floor((m - 1) / 12); m = mod(m - 1, 12) + 1; return `${y}-${String(m).padStart(2, '0')}-01`; };
const dm = (iso) => `${+iso.slice(8, 10)}.${+iso.slice(5, 7)}.`;
const byDays = (r) => r.freq === 'WEEKLY' && r.byDay.length > 0;
const anchorOf = (t) => t.due || BASE;
export const WEEKLY_RANK = { MAKEUP: 0, TODAY: 1, PERIOD: 2, DONE: 3, LATER: 4 };

export function isWeekly(t) { return ['WEEKLY', 'MONTHLY', 'YEARLY'].includes(t.recurrence?.freq); }

export function isOccurrence(r, anchor, d) {
  return byDays(r) && r.byDay.includes(dow(d)) && mod(weeksBetween(anchor, d), r.interval) === 0;
}
export function lastOccurrence(r, anchor, d) {
  for (let i = 0; i <= 7 * r.interval; i++) { const x = addDays(d, -i); if (isOccurrence(r, anchor, x)) return x; }
  return null;
}
export function nextOccurrence(r, anchor, after) {
  for (let i = 1; i <= 7 * r.interval + 1; i++) { const x = addDays(after, i); if (isOccurrence(r, anchor, x)) return x; }
  return null;
}
export function periodStart(r, anchor, d) {
  if (r.freq === 'MONTHLY') {
    const y = +d.slice(0, 4), m = +d.slice(5, 7);
    const k = mod(y * 12 + m - (+anchor.slice(0, 4) * 12 + +anchor.slice(5, 7)), r.interval);
    return monthIso(y, m - k);
  }
  if (r.freq === 'YEARLY') {
    const y = +d.slice(0, 4);
    return `${y - mod(y - +anchor.slice(0, 4), r.interval)}-01-01`;
  }
  return addDays(mondayOf(d), -7 * mod(weeksBetween(anchor, d), r.interval));
}
function periodEnd(r, start) {
  if (r.freq === 'MONTHLY') return addDays(monthIso(+start.slice(0, 4), +start.slice(5, 7) + r.interval), -1);
  if (r.freq === 'YEARLY') return addDays(`${+start.slice(0, 4) + r.interval}-01-01`, -1);
  return addDays(start, 7 * r.interval - 1);
}
function slotStart(t, today) {
  return byDays(t.recurrence) ? lastOccurrence(t.recurrence, anchorOf(t), today) : periodStart(t.recurrence, anchorOf(t), today);
}
export function weeklyDone(t, today) {
  if (!t.completed) return false;
  const s = slotStart(t, today);
  return !s || t.completedAt == null || isoOf(t.completedAt) >= s;
}

/** Was heute im Block „Diese Woche“ steht: { item, state, label } oder null. */
export function weeklyToday(t, today) {
  const r = t.recurrence;
  const done = weeklyDone(t, today);
  const item = { ...t, completed: done, completedAt: done ? t.completedAt : null };
  const doneToday = t.completedAt != null && isoOf(t.completedAt) === today;
  if (byDays(r)) {
    const occ = isOccurrence(r, anchorOf(t), today);
    if (done) return occ || doneToday ? { item, state: 'DONE', label: 'erledigt' } : null;
    if (occ) return { item, state: 'TODAY', label: 'heute · ' + (r.byDay.length === 1 ? DAY_NAMES[dow(today)] : `${r.byDay.length}× pro Woche`) };
    const last = lastOccurrence(r, anchorOf(t), today);
    if (!last || (t.due && last < t.due)) return null; // neu angelegt: kein „nachholen“
    return { item, state: 'MAKEUP', label: `nachholen · war ${WD[dow(last)]} dran` };
  }
  if (done) return doneToday ? { item, state: 'DONE', label: 'erledigt' } : null;
  const end = periodEnd(r, periodStart(r, anchorOf(t), today));
  const label = r.freq === 'MONTHLY' && r.interval === 1 ? `diesen Monat · bis ${dm(end)}`
    : r.freq === 'WEEKLY' && r.interval === 1 ? `diese Woche · bis ${WD[dow(end)]}`
      : `bis ${WD[dow(end)]} ${dm(end)}`;
  return { item, state: 'PERIOD', label };
}

/** Aufgaben-Reiter: auch Wochenroutinen, die heute nicht dran sind („nächstes Mal Sa 12.12.“). */
export function weeklyOverview(t, today) {
  const v = weeklyToday(t, today);
  if (v) return v;
  const r = t.recurrence;
  const next = byDays(r) ? nextOccurrence(r, anchorOf(t), today) : addDays(periodEnd(r, periodStart(r, anchorOf(t), today)), 1);
  return { item: { ...t, completed: weeklyDone(t, today) }, state: 'LATER', label: 'nächstes Mal ' + (next ? `${WD[dow(next)]} ${dm(next)}` : '–') };
}

/** Fälligkeit beim Anlegen: erster Termin ab heute bzw. Beginn des aktuellen Zeitraums. */
export function weeklyInitialDue(r, today) {
  if (byDays(r)) return isOccurrence(r, today, today) ? today : (nextOccurrence(r, today, today) || today);
  return periodStart(r, today, today);
}

const byName = (v) => v.item.summary.toLowerCase();
export function weeklyNow(todos, ids, today) {
  return todos.filter((t) => ids.has(t.collectionId) && isWeekly(t)).map((t) => weeklyToday(t, today)).filter(Boolean)
    .sort(cmp((v) => WEEKLY_RANK[v.state], byName));
}
export function weeklyAll(todos, ids, today) {
  return todos.filter((t) => ids.has(t.collectionId) && isWeekly(t)).map((t) => weeklyOverview(t, today))
    .sort(cmp((v) => WEEKLY_RANK[v.state], byName));
}
