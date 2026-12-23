/** A bare single-key shortcut: not while typing, and never stealing browser combos such as Ctrl+F or Ctrl+P. */
export function isShortcut(e, code) {
  return e.code === code && !e.ctrlKey && !e.metaKey && !e.altKey && !e.repeat && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);
}
