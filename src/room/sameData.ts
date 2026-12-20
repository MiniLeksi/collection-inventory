// Whether two values read from the database hold the same data (package P6, decision 143): plain objects, arrays,
// text, numbers, true and false, null. Used to tell that the rooms read again are the rooms worked out a moment ago,
// so the work is not done twice. Anything else (a function, a date, a map) counts as different unless it is the same object.

/** True when a and b are the same plain data, however deep. Key order does not matter; a missing key differs from undefined. */
export function sameData(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (!isObject(a) || !isObject(b)) return Number.isNaN(a) && Number.isNaN(b);
  if (Array.isArray(a) || Array.isArray(b)) return sameList(a, b);
  if (Object.getPrototypeOf(a) !== Object.prototype || Object.getPrototypeOf(b) !== Object.prototype) return false;
  const [x, y] = [a as Record<string, unknown>, b as Record<string, unknown>];
  const keys = Object.keys(x);
  return keys.length === Object.keys(y).length && keys.every((k) => Object.hasOwn(y, k) && sameData(x[k], y[k]));
}

const isObject = (v: unknown): v is object => typeof v === 'object' && v !== null;

/** Two lists with the same data in the same order; a list and something else differ. */
function sameList(a: object, b: object): boolean {
  if (!Array.isArray(a) || !Array.isArray(b)) return false;
  return a.length === b.length && a.every((v, i) => sameData(v, b[i]));
}
