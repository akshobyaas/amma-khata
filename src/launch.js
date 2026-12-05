// What a fresh launch shows. A back tap (the "Add expense" shortcut, #add) or the
// "Open on quick add" switch opens only the add box; everything else opens the app.
export function launchMode(role, hash, openAdd) {
  if (role !== 'owner') return 'app';
  if (hash === '#add') return 'add-only';
  if (openAdd && !hash) return 'add-only';
  return 'app';
}
