// Lets the add box appear before Firebase has connected. Calls wait for the real store;
// watchers subscribe once it arrives and can be stopped at any time.
export function deferredStore() {
  let resolve;
  const real = new Promise(r => { resolve = r; });
  const store = new Proxy({}, {
    get(_, name) {
      if (typeof name !== 'string' || name === 'then') return undefined; // never look like a promise
      if (name.startsWith('watch')) return cb => {
        let stop = null, dead = false;
        real.then(s => { if (!dead && typeof s[name] === 'function') stop = s[name](cb); });
        return () => { dead = true; if (stop) stop(); };
      };
      return (...args) => real.then(s => s[name](...args));
    }
  });
  return { store, ready: resolve };
}
