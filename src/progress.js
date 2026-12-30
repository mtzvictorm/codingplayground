// Levels, plus progress saved in this browser only. No accounts and nothing sent anywhere.
export const levels = [
  { name: "Bronze", needed: 5 }, { name: "Silver", needed: 20 }, { name: "Gold", needed: 40 },
  { name: "Platinum", needed: 70 }, { name: "Diamond", needed: 100 },
];
export const levelFor = (count) => levels.findLast((l) => count >= l.needed) ?? null;
export const nextLevel = (count) => levels.find((l) => count < l.needed) ?? null;

const KEY = "coding-playground";
let data = { solved: [], code: {} };
try {
  const saved = JSON.parse(localStorage.getItem(KEY));
  if (Array.isArray(saved?.solved)) data = { solved: saved.solved, code: { ...saved.code } };
} catch { /* storage blocked or damaged: start fresh */ }
let saved = true; // false when the browser blocks storage, so progress exists only in this open page
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); saved = true; } catch { saved = false; } };
export const isSaved = () => saved;

export const solvedCount = (challenges) => challenges.filter((c) => isSolved(c.id)).length;
export const isSolved = (id) => data.solved.includes(id);
export const markSolved = (id) => { if (!isSolved(id)) { data.solved.push(id); save(); } };
export const savedCode = (id) => data.code[id];
export const saveCode = (id, code) => { data.code[id] = code; save(); };
export const resetProgress = () => { data = { solved: [], code: {} }; save(); };
