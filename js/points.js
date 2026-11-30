// Punkte und Belohnungen (E39) – wie Points.kt in der App (ohne Buchen: das macht nur das Hauptgerät).
// Wer eine Liste mit der Rolle „Belohnungen“ hat, sammelt Punkte. Gewicht/Preis als Tag „3 Punkte“
// oder am Titelende „(50 Punkte)“. Zeiten: completedAt = Wandzeit in ms.

export const REWARD = 'reward';
export const POINTS_FILE = 'Familienboard/punkte.json';
const TAG = /^\s*(\d{1,5})\s*punkte?\s*$/i;
const IN_TITLE = /\s*[(\[–-]?\s*(\d{1,5})\s*punkte?\s*[)\]]?\s*$/i;

const tagsOf = (t) => (Array.isArray(t.categories) ? t.categories : String(t.categories || '').split(','))
  .map((x) => x.trim()).filter(Boolean);

export function tagValue(categories) {
  for (const c of categories) { const m = TAG.exec(c); if (m) return +m[1]; }
  return null;
}
export function value(t) {
  const v = tagValue(tagsOf(t));
  if (v !== null) return v;
  const m = IN_TITLE.exec(t.summary || '');
  return m ? +m[1] : null;
}
export const weight = (t) => value(t) ?? 1;
export const price = (t) => value(t) ?? 0;
export const title = (t) => (t.summary || '').replace(IN_TITLE, '') || t.summary;

const role = (family, id) => family?.listRoles?.[id];
export const rewardIds = (family, m) => new Set((m.collectionIds || []).filter((id) => role(family, id) === REWARD));
export const participants = (family) => (family?.members || []).filter((m) => !m.isFamily && rewardIds(family, m).size);

/** Listen, die Punkte bringen: eigene Aufgabenlisten außer Einkauf, Belohnungen und Hausaufgaben (E41). */
export function earnIds(family, m, kindOf) {
  return new Set((m.collectionIds || []).filter((id) =>
    kindOf(id) === 'TASKS' && id !== (family?.shoppingCollectionId || null) && role(family, id) !== REWARD && role(family, id) !== 'homework'));
}

const isoOf = (wall) => new Date(wall).toISOString().slice(0, 10);
export function today(todos, ids, todayIso) {
  return todos.filter((t) => ids.has(t.collectionId) && t.completed && t.completedAt != null && isoOf(t.completedAt) === todayIso)
    .reduce((a, t) => a + weight(t), 0);
}

export function rewards(todos, family, m) {
  const ids = rewardIds(family, m);
  return todos.filter((t) => ids.has(t.collectionId))
    .sort((a, b) => price(a) - price(b) || a.summary.toLowerCase().localeCompare(b.summary.toLowerCase()));
}

/** Stand: gebucht, heute vorläufig, eingelöst aber noch nicht gebucht. */
export function stateOf(ledger, todos, family, m, todayIso, kindOf) {
  const booked = ledger?.punkte?.[m.id] ?? 0;
  const now = today(todos, earnIds(family, m, kindOf), todayIso);
  const pending = rewards(todos, family, m).filter((t) => t.completed).reduce((a, t) => a + price(t), 0);
  return { booked, today: now, pendingRedeem: pending, available: booked - pending };
}

export async function pinHash(pin) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('familienboard:' + String(pin).trim()));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
