// Keeps hidden tests from being read at a glance. This runs in the student's browser, so a
// determined student can still work answers out. Don't rely on it for graded work.
export const scramble = (value) => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(value)))).split("").reverse().join("");
export const unscramble = (text) => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(text.split("").reverse().join("")), (c) => c.charCodeAt(0))));
export async function fingerprint(id, args, answer) {
  const bytes = new TextEncoder().encode(JSON.stringify([id, args, answer]));
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  return Array.from(hash, (b) => b.toString(16).padStart(2, "0")).join("");
}
