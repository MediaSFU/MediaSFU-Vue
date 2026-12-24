import { hintOnce } from 'mediasfu-shared';

const distance = (a: string, b: string): number => {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const next = [i];
    for (let j = 1; j <= b.length; j += 1) {
      next[j] = Math.min(next[j - 1]! + 1, row[j]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    row = next;
  }
  return row[b.length]!;
};

/** Points out an option that looks like a misspelt one: `credentails`, `returnUi`. Other unknown names are left alone. */
export const hintMisspeltOptions = (component: string, given: object, known: readonly string[]): void => {
  for (const written of Object.keys(given)) {
    // A template hands over `new-room` as it is written.
    const name = written.replace(/-(\w)/g, (_, letter: string) => letter.toUpperCase());
    if (known.includes(name)) continue;
    const lower = name.toLowerCase();
    const close = known.find((k) => k.toLowerCase() === lower)
      ?? known.find((k) => k.length > 5 && distance(k.toLowerCase(), lower) <= 2);
    if (close) hintOnce(`option:${component}:${name}`, `${component} has no option \`${name}\`. Did you mean \`${close}\`?`);
  }
};
