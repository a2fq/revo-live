// تخزين ملفات المستخدم على جهازه (IndexedDB) وتوليد النغمات الجاهزة
const open = () => new Promise((res, rej) => {
  const r = indexedDB.open('revo', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('files', { keyPath:'id' });
  r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
});
const run = async (mode, fn) => {
  const db = await open();
  return new Promise((res, rej) => {
    const t = db.transaction('files', mode), q = fn(t.objectStore('files'));
    t.oncomplete = () => res(q.result); t.onerror = () => rej(t.error);
  });
};
export const listFiles = () => run('readonly', s => s.getAll());
export const addFile = f => run('readwrite', s => s.put({ id:crypto.randomUUID(), name:f.name, type:f.type, blob:f }));
export const removeFile = id => run('readwrite', s => s.delete(id));

export const TONES = {
  chime:{ label:'جرس', wave:'sine', notes:[880,1175,1568] },
  coin:{ label:'عملة', wave:'square', notes:[988,1319] },
  fanfare:{ label:'احتفال', wave:'triangle', notes:[523,659,784,1047,784,1047] },
  pop:{ label:'فقاعة', wave:'sine', notes:[400,800] },
  harp:{ label:'قيثارة', wave:'sine', notes:[523,587,659,784,880,1047] }
};
let ctx;
export function playTone(key) {
  const t = TONES[key]; if (!t) return;
  ctx ||= new AudioContext(); ctx.resume();
  t.notes.forEach((f, i) => {
    const o = ctx.createOscillator(), g = ctx.createGain(), at = ctx.currentTime + i*.11;
    o.type = t.wave; o.frequency.value = f;
    g.gain.setValueAtTime(.15, at); g.gain.exponentialRampToValueAtTime(.001, at+.35);
    o.connect(g).connect(ctx.destination); o.start(at); o.stop(at+.4);
  });
}
