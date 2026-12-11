// Seeded randomness only: every run of the same seed builds the same mountain.
// mulberry32 is a small, fast PRNG; the FNV-1a hash turns a seed string into its state.
export function hashSeed(text) {
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export function createRandom(seed) {
  let state = (typeof seed === 'number' ? seed : hashSeed(String(seed))) >>> 0;
  if (state === 0) state = 0x9e3779b9;
  function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  }
  function range(min, max) {
    return min + Math.floor(next() * (max - min + 1));
  }
  function pick(list) {
    return list[Math.floor(next() * list.length)];
  }
  function chance(probability) {
    return next() < probability;
  }
  function shuffle(list) {
    const copy = list.slice();
    for (let index = copy.length - 1; index > 0; index -= 1) {
      const other = Math.floor(next() * (index + 1));
      const held = copy[index];
      copy[index] = copy[other];
      copy[other] = held;
    }
    return copy;
  }
  return { next, range, pick, chance, shuffle };
}
