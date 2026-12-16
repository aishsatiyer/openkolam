// The lesson path: twelve kolams in order, each the easiest of its size
// (most symmetric, fewest crossings), from one dot to nine by nine.
export const LESSONS = [
  [186, "One dot"],
  [187, "Two dots"],
  [188, "A row of three"],
  [189, "Four dots"],
  [198, "A small diamond"],
  [192, "Six dots"],
  [1, "Three by three"],
  [199, "The diamond"],
  [46, "Five by five"],
  [236, "The big diamond"],
  [100, "Seven by seven"],
  [146, "Nine by nine"],
].map(([id, name], i) => ({ id, name, n: i + 1 }));

const KEY = "openkolam-learned";
export function learned() { try { return new Set(JSON.parse(localStorage.getItem(KEY)) || []); } catch { return new Set(); } }
export function markLearned(id) { const s = learned(); s.add(id); try { localStorage.setItem(KEY, JSON.stringify([...s])); } catch {} }
export const lessonOf = (id) => LESSONS.find((l) => l.id === id);
export const nextLesson = () => { const d = learned(); return LESSONS.find((l) => !d.has(l.id)); };
