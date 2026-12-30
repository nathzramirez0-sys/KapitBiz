// The visitor's saved businesses (the heart). Only their ids, only in this browser: no account. The Saved page sends them once, to show
// those businesses.
const KEY = 'kb-saved';
export const MAX_SAVED = 100;
const ID = /^[0-9a-f-]{36}$/i;

/** False when the browser keeps nothing for us: then the hearts are left out. */
export const canSave = () => { try { localStorage.getItem(KEY); return true; } catch { return false; } };

/** Ids, the last saved first. */
export function savedIds() {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(list) ? list.filter((id) => ID.test(id)).slice(0, MAX_SAVED) : [];
  } catch { return []; }
}
const keep = (ids) => { try { localStorage.setItem(KEY, JSON.stringify(ids.slice(0, MAX_SAVED))); } catch { /* full */ } };

export const isSaved = (id) => savedIds().includes(id);

/** Saves it, or takes it off the list. Returns true when it is saved now. */
export function toggleSaved(id) {
  const rest = savedIds().filter((x) => x !== id);
  const on = rest.length === savedIds().length;
  keep(on ? [id, ...rest] : rest);
  return on && isSaved(id);
}
export const forget = (ids) => keep(savedIds().filter((id) => !ids.includes(id)));
