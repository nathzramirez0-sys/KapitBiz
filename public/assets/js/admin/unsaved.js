// "Leave without saving?": remembers what a form held when it was drawn (or last saved) and asks before
// anything typed since then is thrown away. main.js asks on menu links, the Back button, signing out and
// closing the tab.
import { confirmDialog } from './ui.js';

let watched = [];   // { form, read, before }
const onScreen = () => { watched = watched.filter((w) => w.form.isConnected); return watched; };

/** Everything in a form as one text, to compare with later. */
const contents = (form) => JSON.stringify([...form.elements].filter((f) => f.name)
  .map((f) => [f.name, f.type === 'checkbox' ? f.checked : f.value]));

/** Watch a form. more(): anything that belongs to it but is not a named field (the chosen town). */
export function watchForm(form, more = () => '') {
  const read = () => contents(form) + more();
  onScreen().push({ form, read, before: read() });
}

/** Is there typing that is not saved? except: a form that is being saved right now. */
export const hasUnsaved = ({ except = null } = {}) => onScreen().some((w) => w.form !== except && w.read() !== w.before);

/** What is on the screen now counts as saved (or may be thrown away). */
export const forgetUnsaved = () => { for (const w of onScreen()) w.before = w.read(); };

let asking = false;
/**
 * Resolves true when there is nothing to lose, or the person chose to lose it. A second try while the question is
 * already on the screen gets false. except: see hasUnsaved(); the other options change the words of the question.
 */
export async function okToLeave({ except = null, title = 'Leave without saving?', body = 'What you typed since the last save will be lost.',
  confirmLabel = 'Leave without saving' } = {}) {
  if (!hasUnsaved({ except })) return true;
  if (asking) return false;
  asking = true;
  const choice = await confirmDialog({ title, body, cancelLabel: 'Keep editing', confirmLabel, danger: true });
  asking = false;
  if (choice !== 'confirm') return false;
  if (!except) forgetUnsaved();   // with except, the list is drawn again after a good save, and that forgets
  return true;
}

/** Categories and Packages: saving or deleting one row draws the whole list again, so ask if another row has typing in it. */
export const okToRedraw = (form) => okToLeave({
  except: form, title: 'Another change is not saved', body: 'You also typed in another row. Going on will lose that.', confirmLabel: 'Go on without it',
});
