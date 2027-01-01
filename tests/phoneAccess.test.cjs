// A room with phone access has up to 5 places: a larger one is asked for without it, unless the developer named it.
// Run: node tests/phoneAccess.test.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

const cache = new Map();
const nothing = new Proxy(function () {}, { get: (_, name) => (name === '__esModule' ? true : nothing), apply: () => nothing });
const load = (file) => {
  if (cache.has(file)) return cache.get(file);
  const own = { exports: {} };
  cache.set(file, own.exports);
  const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), { fileName: file, compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, jsx: ts.JsxEmit.React, esModuleInterop: true } }).outputText;
  const need = (name) => {
    const found = name[0] === '.' && ['.ts', '.tsx'].map((end) => path.resolve(path.dirname(file), name + end)).find((f) => fs.existsSync(f));
    return found ? load(found) : nothing;
  };
  new Function('exports', 'require', 'module', code)(own.exports, need, own);
  return own.exports;
};

const { startOptions } = load(path.join(__dirname, '../src/modern/mediasfu_components/roomStart.ts'));
const ask = (newRoom) => startOptions({ name: 'ava', newRoom });

assert.equal(ask().capacity, 10);
assert.equal(ask().supportSIP, false, '10 people, nothing named: without the phone');
assert.equal(ask({ capacity: 6 }).supportSIP, false);
assert.ok(!('supportSIP' in ask({ capacity: 5 })), '5 people, nothing named: nothing is sent');
assert.equal(ask({ capacity: 6, supportSIP: true }).supportSIP, true, 'named: the developer decides');
assert.equal(ask({ capacity: 3, supportSIP: false }).supportSIP, false);
assert.ok(!('supportSIP' in startOptions({ name: 'ava', room: 'p12345678' })), 'joining says nothing about it');

const form = fs.readFileSync(path.join(__dirname, '../src/modern/misc_components/ModernPreJoinPage.vue'), 'utf8');
assert.match(form, /capacity: [^,\n]+(?:, 10\))?,\s+\.\.\.phoneAccess\(/, 'the form follows the same rule');
console.log('phoneAccess: all passed');
