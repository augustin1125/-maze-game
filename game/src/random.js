// Seeded random numbers (mulberry32): the same seed always builds the same maze,
// so a screenshot URL with ?seed=7 always shows the same frame.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Integer in [0, n) from a rng function. */
export function randInt(rng, n) {
  return Math.floor(rng() * n);
}

/** Pick one element of an array with a rng function. */
export function pick(rng, arr) {
  return arr[randInt(rng, arr.length)];
}

/** Fisher-Yates shuffle, in place, driven by a rng function. */
export function shuffle(rng, arr) {
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = randInt(rng, i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
