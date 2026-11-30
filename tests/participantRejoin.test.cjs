// Participant rejoin (participant-rejoin-v1, spec DSFU2 docs/sdk-parity/README.md §10.4).
// Run: node tests/participantRejoin.test.cjs   (needs mediasfu-shared >= 1.5.0 in node_modules)
//
// The runtime (sessionReplaced, credential store, joinRoom/disconnect guards) lives in mediasfu-shared and has its own
// tests there. This file checks the Vue wiring: the `session-replaced` listener, the public exports, and the Vue copy
// of the REST helpers in src/utils/mediasfuRooms.ts.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

const root = path.resolve(__dirname, '..');
const apiUserName = 'sampleusr';
const apiKey = 'a'.repeat(64);
const secretA = 'b'.repeat(64);
const secretB = 'c'.repeat(64);
const ok = (body) => ({ ok: true, status: 200, json: async () => body, text: async () => JSON.stringify(body) });
const refused = (error) => ({ ok: false, status: 400, json: async () => ({ error }), text: async () => JSON.stringify({ error }) });

// Browser globals the shared runtime reads (sessionStorage) before it is loaded.
const values = new Map();
const sessionStorage = {
  getItem: (k) => (values.has(k) ? values.get(k) : null),
  setItem: (k, v) => values.set(k, String(v)),
  removeItem: (k) => values.delete(k),
};
globalThis.window = { sessionStorage, localStorage: sessionStorage };
const calls = [];
let nextResponse;
globalThis.fetch = async (url, init) => { calls.push(JSON.parse(init.body)); return nextResponse(); };

const shared = require('mediasfu-shared');

function loadTs(relative) {
  const file = path.join(root, relative);
  const exports = {};
  const compiled = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true },
  }).outputText;
  vm.runInNewContext(compiled, {
    exports, console, Date, Promise, Map, Object, Error, JSON, String, setTimeout, clearTimeout, fetch: globalThis.fetch,
    window: globalThis.window, localStorage: sessionStorage,
    require: (name) => {
      if (name === 'mediasfu-shared') return shared;
      if (name.startsWith('.')) return loadTs(path.relative(root, path.resolve(path.dirname(file), name)) + '.ts');
      return require(name);
    },
  }, { filename: file });
  return exports;
}

let passed = 0;
async function test(name, fn) {
  await fn();
  passed += 1;
  console.log(`ok - ${name}`);
}

(async () => {
  const rooms = loadTs('src/utils/mediasfuRooms.ts');

  await test('MediasfuGeneric listens for session-replaced before the generic disconnect handler', () => {
    const text = fs.readFileSync(path.join(root, 'src/components/mediasfuComponents/MediasfuGeneric.vue'), 'utf8');
    const listener = text.indexOf("socketDefault.on('session-replaced'");
    const disconnect = text.indexOf("socketDefault.on('disconnect'");
    assert.ok(listener > 0, 'listener present');
    assert.ok(listener < disconnect, 'registered next to (before) disconnect');
    assert.match(text.slice(listener, disconnect), /sessionReplaced\(\{ data, showAlert \}\)/);
    assert.doesNotMatch(text.slice(listener, disconnect), /connect_Socket|joinRoom\(/, 'never rejoins on its own');
  });

  await test('public exports', () => {
    const text = fs.readFileSync(path.join(root, 'src/index.ts'), 'utf8');
    for (const name of ['sessionReplaced', 'wasSessionReplaced', 'SESSION_REPLACED_MESSAGE', 'rememberRejoinCredential',
      'readRejoinCredential', 'forgetRejoinCredential']) {
      assert.match(text, new RegExp(`\\b${name},`), name);
      assert.equal(typeof shared[name], name === 'SESSION_REPLACED_MESSAGE' ? 'string' : 'function', `${name} in mediasfu-shared`);
    }
  });

  await test('a join remembers the credential and the next join proves it with rejoinSecret', async () => {
    nextResponse = () => ok({ roomName: 'room123', userName: 'guest01', secret: secretA, link: 'https://sp1.mediasfu.com', success: true });
    await rooms.joinRoomOnMediaSFU({ payload: { action: 'join', meetingID: 'room123', userName: 'guest01' }, apiUserName, apiKey });
    nextResponse = () => ok({ roomName: 'room123', userName: 'guest01', secret: secretB, link: 'https://sp1.mediasfu.com', success: true });
    await rooms.joinRoomOnMediaSFU({ payload: { action: 'join', meetingID: 'room123', userName: 'guest01' }, apiUserName, apiKey });
    assert.equal(calls[0].rejoinSecret, undefined);
    assert.equal(calls[1].rejoinSecret, secretA);
    assert.equal(shared.readRejoinCredential('room123', 'guest01').secret, secretB);
  });

  await test('"Name is already taken" falls back to the stored credential; other refusals do not', async () => {
    nextResponse = () => refused('Name is already taken.');
    const reused = await rooms.joinRoomOnMediaSFU({ payload: { action: 'join', meetingID: 'room123', userName: 'guest01' }, apiUserName, apiKey });
    assert.equal(reused.success, true);
    assert.equal(reused.data.secret, secretB);
    nextResponse = () => refused('You are banned from this meeting.');
    const banned = await rooms.joinRoomOnMediaSFU({ payload: { action: 'join', meetingID: 'room123', userName: 'guest01' }, apiUserName, apiKey });
    assert.equal(banned.success, false);
    values.clear();
    nextResponse = () => refused('Name is already taken.');
    const fresh = await rooms.joinRoomOnMediaSFU({ payload: { action: 'join', meetingID: 'room123', userName: 'guest01' }, apiUserName, apiKey });
    assert.equal(fresh.success, false, 'nothing stored: the refusal stands (older server, no regression)');
  });

  await test('a created room remembers the host credential', async () => {
    nextResponse = () => ok({ roomName: 'room777', secret: secretA, link: 'https://sp1.mediasfu.com', success: true });
    const res = await rooms.createRoomOnMediaSFU({ payload: { action: 'create', duration: 30, capacity: 4, userName: 'host01' }, apiUserName, apiKey });
    assert.equal(res.success, true);
    assert.equal(shared.readRejoinCredential('room777', 'host01').secret, secretA);
  });

  await test('after session-replaced the following disconnect shows nothing (shared guard)', async () => {
    const alerts = [];
    await shared.sessionReplaced({ data: { reason: 'joined-elsewhere' }, showAlert: (a) => alerts.push(a) });
    assert.equal(alerts.length, 1, 'no DOM in this test: message via showAlert');
    assert.equal(alerts[0].message, 'You joined from another tab or device.');
    await shared.disconnect({ showAlert: (a) => alerts.push(a), onWeb: true, redirectURL: '' });
    assert.equal(alerts.length, 1);
    shared.clearSessionReplaced();
  });

  console.log(`\n${passed} passed`);
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
