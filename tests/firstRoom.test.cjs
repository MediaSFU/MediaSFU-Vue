// Three faults a newcomer met in 1.8.0, checked on the built package so that they cannot ship again:
// rooms that stay blank, a key that is never sent, and a stylesheet without its own values.
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const dist = path.join(__dirname, '..', 'dist');
const js = fs.readFileSync(path.join(dist, 'index.js'), 'utf8');
const css = fs.readFileSync(path.join(dist, 'mediasfu-vue.css'), 'utf8');

const component = (name) => {
  const at = js.indexOf(`__name: "${name}"`);
  assert(at > 0, `${name} is not in the package`);
  return js.slice(at, js.indexOf('setup(', at));
};

for (const name of ['MediasfuGeneric', 'MediasfuConference', 'MediasfuWebinar', 'MediasfuBroadcast', 'MediasfuChat', 'ModernMediasfuGeneric']) {
  const props = component(name);
  for (const option of ['returnUI', 'connectMediaSFU']) {
    assert(new RegExp(`${option}: \\{ type: Boolean, default: true \\}`).test(props), `${name}: ${option} must be on by default`);
  }
  assert(/screenAudioEnabled: \{ type: Boolean, default: void 0 \}/.test(props), `${name}: screenAudioEnabled must stay unset by default`);
}

const wrapped = js.match(/\{ type: Function, default: \(\) => [\w$]+ \}/g) || [];
assert.deepStrictEqual(wrapped, [], 'a function option hands out a function that returns the function');

const defined = new Set([...css.matchAll(/(--ms-modern-[\w-]+)\s*:/g)].map((m) => m[1]));
const missing = [...new Set([...css.matchAll(/var\((--ms-modern-[\w-]+)\s*\)/g)].map((m) => m[1]))].filter((v) => !defined.has(v));
assert.deepStrictEqual(missing, [], 'the stylesheet uses values it does not contain');
assert(css.includes(':where(:root)'), "a customer's own values must win");
assert(fs.existsSync(path.join(__dirname, '..', 'src', 'modern', 'theme', 'variables.css')), 'apps import this file by its path');

console.log('first room: ok');
