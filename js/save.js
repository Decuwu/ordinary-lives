const open = () => new Promise((y, n) => { const r = indexedDB.open('ordinary-lives', 1); r.onupgradeneeded = () => r.result.createObjectStore('s'); r.onsuccess = () => y(r.result); r.onerror = () => n(r.error); });
const tx = async (m, f) => { const d = await open(); return new Promise((y, n) => { const t = d.transaction('s', m), r = f(t.objectStore('s')); t.oncomplete = () => { y(r.result); d.close(); }; t.onerror = t.onabort = () => { n(t.error); d.close(); }; }); };
export async function save(S) { const { byId, open, ...o } = S; await tx('readwrite', s => s.put(o, 'main')); }
export const load = () => tx('readonly', s => s.get('main'));
export const wipe = () => tx('readwrite', s => s.delete('main'));
