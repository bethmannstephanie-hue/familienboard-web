// Hausaufgaben aus Untis (E41) – wie Homework.kt in der App (ohne Abgleich: den macht nur das Hauptgerät).
// Die Einträge sind normale Nextcloud-Aufgaben in der Liste „Hausaufgaben <Name>“ (Rolle „homework“),
// Titel „Fach: Text“. due = 'YYYY-MM-DD'.

export const HOMEWORK = 'homework';
const DAY = 86400000;

export const homeworkIds = (family, m) => new Set((m.collectionIds || []).filter((id) => family?.listRoles?.[id] === HOMEWORK));
export const homeworkMembers = (family) => (family?.members || []).filter((m) => !m.isFamily && homeworkIds(family, m).size);

export function subjectOf(t) {
  const i = (t.summary || '').indexOf(': ');
  const s = i > 0 ? t.summary.slice(0, i).trim() : '';
  return s && s.length <= 40 ? s : null;
}
export const textOf = (t) => (subjectOf(t) ? t.summary.slice(t.summary.indexOf(': ') + 2) : t.summary);

const BRING = /([^.;:!?\n]{2,60}?)\s+mit(?:zu)?bringen/i;
export function bring(t) {
  const m = BRING.exec(textOf(t));
  return m ? m[1].trim().replace(/^bitte\s+/i, '') || null : null;
}

export function open(todos, ids) {
  return todos.filter((t) => ids.has(t.collectionId) && !t.completed)
    .sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999') || a.summary.toLowerCase().localeCompare(b.summary.toLowerCase()));
}

export function dueSubjects(todos, ids, iso) {
  return new Set(todos.filter((t) => ids.has(t.collectionId) && !t.completed && t.due === iso).map(subjectOf).filter(Boolean).map((s) => s.toLowerCase()));
}

export function nextSchoolIso(iso) {
  let t = Date.parse(iso + 'T00:00:00Z') + DAY;
  while ([0, 6].includes(new Date(t).getUTCDay())) t += DAY;
  return new Date(t).toISOString().slice(0, 10);
}

const WD = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
const addDays = (iso, n) => new Date(Date.parse(iso + 'T00:00:00Z') + n * DAY).toISOString().slice(0, 10);
const wdOf = (iso) => WD[new Date(iso + 'T00:00:00Z').getUTCDay()];
const dm = (iso) => `${+iso.slice(8, 10)}.${+iso.slice(5, 7)}.`;

export function dueLabel(t, today) {
  const d = t.due;
  if (!d) return '';
  if (d < today) return 'überfällig · war fällig ' + wdOf(d).slice(0, 2) + ' ' + dm(d);
  if (d === today) return 'bis heute';
  if (d === addDays(today, 1)) return 'bis morgen';
  if (d === nextSchoolIso(today)) return 'bis ' + wdOf(d);
  return 'bis ' + wdOf(d).slice(0, 2) + ' ' + dm(d);
}

/** Gruppe in der Übersicht. */
export function groupOf(t, today) {
  const d = t.due;
  if (!d) return 'Ohne Datum';
  if (d < today) return 'Überfällig';
  if (d === today) return 'Bis heute';
  if (d <= nextSchoolIso(today)) return d === addDays(today, 1) ? 'Bis morgen' : 'Bis ' + wdOf(d);
  return 'Später';
}

/** Schild „2 HA bis morgen“ (Überfälliges mitgezählt) oder null. */
export function badge(todos, ids, today) {
  const next = nextSchoolIso(today);
  const n = open(todos, ids).filter((t) => t.due && t.due <= next).length;
  return n ? `${n} HA bis ${next === addDays(today, 1) ? 'morgen' : wdOf(next)}` : null;
}
