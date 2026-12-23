// Sign assist on room create (sign-assist-developer-v1, Dec 2026). The runtime lives in mediasfu-shared 1.7.0+ (signers, languages and personal sign assist: 1.8.0+); this
// checks that this package types `signAssist` on create options, exports the status/stop helpers, keeps the refusal
// code on its create answer type and requires a shared release that has them.
// Run: node tests/signAssist.test.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = (f) => fs.readFileSync(path.resolve(root, f), 'utf8');
const TYPES = 'src/SharedTypes/index.ts';
const ENTRY = 'src/index.ts';
const RESPONSE_TYPES = 'src/SharedTypes/index.ts';

let failed = 0;
const check = (name, fn) => {
  try { fn(); console.log('ok - ' + name); } catch (error) { failed++; console.error('not ok - ' + name + '\n', error.message); }
};

check('CreateMediaSFURoomOptions has signAssist', () => {
  const src = read(TYPES);
  const at = src.indexOf('export interface CreateMediaSFURoomOptions {');
  assert.ok(at >= 0);
  const body = src.slice(at, src.indexOf('\n}', at));
  assert.match(body, /signAssist\?: SignAssistRequest;/);
  assert.match(src, /import type \{[^}]*SignAssistRequest[^}]*\} from 'mediasfu-shared';/);
});

check('the entry exports the sign assist helpers and types from mediasfu-shared', () => {
  const src = read(ENTRY);
  assert.match(src, /export \{ getSignAssistOnMediaSFU, stopSignAssistOnMediaSFU, resolveSignAssistApi \} from 'mediasfu-shared';/);
  for (const name of ['SignAssistRequest', 'SignAssistOptions', 'SignAssistCreateResult', 'SignAssistStatus', 'SignAssistRefusalCode']) {
    assert.ok(new RegExp(`export type \\{[^}]*\\b${name}\\b[^}]*\\} from 'mediasfu-shared'`).test(src), name);
  }
});

if (RESPONSE_TYPES) {
  check('the create answer types carry signAssist and the refusal code', () => {
    const src = read(RESPONSE_TYPES);
    const ok = src.slice(src.indexOf('export interface CreateJoinRoomResponse {'));
    assert.match(ok.slice(0, ok.indexOf('\n}')), /signAssist\?: SignAssistCreateResult;/);
    const err = src.slice(src.indexOf('export interface CreateJoinRoomError {'));
    const body = err.slice(0, err.indexOf('\n}'));
    assert.match(body, /code\?: string;/);
    assert.match(body, /status\?: number;/);
  });
}

check('room options take extra and results carry raw', () => {
  const src = read(TYPES);
  for (const name of ['CreateMediaSFURoomOptions', 'JoinMediaSFURoomOptions']) {
    const at = src.indexOf(`export interface ${name} {`);
    assert.match(src.slice(at, src.indexOf('\n}', at)), /extra\?: Record<string, unknown>;/, name);
  }
  const at = src.indexOf('export interface CreateJoinRoomResult {');
  assert.match(src.slice(at, src.indexOf('\n}', at)), /raw\?: Record<string, unknown>;/);
});

check('the entry exports the signers, languages and personal sign assist helpers from mediasfu-shared', () => {
  const src = read(ENTRY);
  for (const name of [
    'updateSignAssistSignersOnMediaSFU', 'updateSignAssistOutputLanguageOnMediaSFU', 'SIGN_ASSIST_SIGNER_RE', 'SIGN_ASSIST_MAX_SIGNERS', 'getSignAssistLanguagesOnMediaSFU',
    'requestPersonalSignAssistOnMediaSFU', 'getPersonalSignAssistOnMediaSFU', 'readSignAvatarView',
  ]) {
    assert.ok(new RegExp(`export \\{[^}]*\\b${name}\\b[^}]*\\} from 'mediasfu-shared'`).test(src), name);
  }
  for (const name of ['SignAssistLanguage', 'UpdateSignAssistSignersOptions', 'UpdateSignAssistOutputLanguageOptions', 'PersonalSignAssistResult', 'PersonalSignAssistState']) {
    assert.ok(new RegExp(`export type \\{[^}]*\\b${name}\\b[^}]*\\} from 'mediasfu-shared'`).test(src), name);
  }
});

check('mediasfu-shared range has the signers, languages and personal helpers (1.8.0+)', () => {
  const pkg = JSON.parse(read('package.json'));
  const range = (pkg.dependencies || {})['mediasfu-shared'] || (pkg.peerDependencies || {})['mediasfu-shared'] || '';
  const m = /(\d+)\.(\d+)\.(\d+)/.exec(range);
  assert.ok(m, range);
  const [maj, min] = m.slice(1).map(Number);
  assert.ok(maj > 1 || (maj === 1 && min >= 8), range);
});

// Vue has its own createRoomOnMediaSFU (src/utils/mediasfuRooms.ts): run it with a stubbed fetch.
const ts = (() => { try { return require(path.resolve(root, 'node_modules/typescript')); } catch { return null; } })();
const vm = require('node:vm');
function loadRooms(fetch) {
  const compiled = ts.transpileModule(read('src/utils/mediasfuRooms.ts'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  const exports = {};
  vm.runInNewContext(compiled, {
    exports, console, Date, Promise, Object, Error, JSON, String, fetch, window: undefined,
    require: (name) => {
      // The request/reply helpers are the installed mediasfu-shared's own; only the credential store is stubbed.
      if (name === 'mediasfu-shared') {
        const shared = require(path.resolve(root, 'node_modules/mediasfu-shared'));
        return {
          buildMediaSFURequestBody: shared.buildMediaSFURequestBody,
          readMediaSFUReply: shared.readMediaSFUReply,
          readMediaSFURefusal: shared.readMediaSFURefusal,
          rememberRejoinCredential: () => {},
          readRejoinCredentialAsync: async () => null,
        };
      }
      if (name === './waitForRoomAdmission') return { waitForRoomAdmission: async (x) => x, WAITING_ROOM_DECLINED_MESSAGE: 'declined' };
      throw new Error('unexpected require ' + name);
    },
  });
  return exports;
}
const apiKey = 'b'.repeat(64);
const respond = (status, body) => ({ status, ok: status < 300, json: async () => body, text: async () => (typeof body === 'string' ? body : JSON.stringify(body)) });
const pending = [];
if (ts) {
  pending.push((async () => {
    let sent;
    const created = loadRooms(async (_url, init) => { sent = JSON.parse(init.body); return respond(201, { roomName: 's123abc', secret: 'x', link: 'l', signAssist: { state: 'joining', ratePerMinuteUsd: 0.2 } }); });
    const ok = await created.createRoomOnMediaSFU({ payload: { action: 'create', duration: 30, capacity: 4, userName: 'host01', signAssist: true }, apiUserName: 'acct123', apiKey });
    check('create sends signAssist and returns its block', () => {
      assert.equal(sent.signAssist, true);
      assert.equal(ok.success, true);
      assert.equal(ok.data.signAssist.state, 'joining');
    });
    const refused = await loadRooms(async () => respond(402, { error: 'Not enough sign credit.', code: 'SIGN_CREDITS_REQUIRED' }))
      .createRoomOnMediaSFU({ payload: { action: 'create', duration: 30, capacity: 4, userName: 'host01', signAssist: true }, apiUserName: 'acct123', apiKey });
    check('a refused create keeps the server message, code and status', () => {
      assert.equal(refused.success, false);
      assert.deepEqual({ ...refused.data }, { error: 'Unable to create room, Not enough sign credit.', status: 402, code: 'SIGN_CREDITS_REQUIRED' });
      assert.deepEqual({ ...refused.raw }, { error: 'Not enough sign credit.', code: 'SIGN_CREDITS_REQUIRED' });
    });
    // Extras in, raw out (mediasfu-request-extra-v1).
    let extraSent;
    const withExtra = await loadRooms(async (_url, init) => { extraSent = JSON.parse(init.body); return respond(201, { roomName: 's123abc', secret: 'x', link: 'l', futureReply: { a: 1 } }); })
      .createRoomOnMediaSFU({ payload: { action: 'create', duration: 30, capacity: 4, userName: 'host01', extra: { futureFlag: 'on', capacity: 99, userName: 'mallory' } }, apiUserName: 'acct123', apiKey });
    check('create sends extra fields without overriding typed ones, and returns the whole reply as raw', () => {
      assert.equal(extraSent.futureFlag, 'on');
      assert.equal(extraSent.capacity, 4);
      assert.equal(extraSent.userName, 'host01');
      assert.equal('extra' in extraSent, false);
      assert.deepEqual({ ...withExtra.raw.futureReply }, { a: 1 });
    });
    let joinSent;
    const joinRooms = loadRooms(async (_url, init) => { joinSent = JSON.parse(init.body); return respond(403, { error: 'Room is locked', code: 'ROOM_LOCKED', futureHint: 'ask' }); });
    const joinRefused = await joinRooms.joinRoomOnMediaSFU({ payload: { action: 'join', meetingID: 's123abc', userName: 'guest1', extra: { futureFlag: 1, meetingID: 'other' } }, apiUserName: 'acct123', apiKey });
    check('join sends extra, and a refused join keeps message, code, status and raw', () => {
      assert.equal(joinSent.futureFlag, 1);
      assert.equal(joinSent.meetingID, 's123abc');
      assert.deepEqual({ ...joinRefused.data }, { error: 'Unable to join room, Room is locked', status: 403, code: 'ROOM_LOCKED' });
      assert.equal(joinRefused.raw.futureHint, 'ask');
    });
    const bare = await loadRooms(async () => respond(503, ''))
      .createRoomOnMediaSFU({ payload: { action: 'create', duration: 30, capacity: 4, userName: 'host01' }, apiUserName: 'acct123', apiKey });
    check('a refusal without a body keeps the old message', () => {
      assert.deepEqual({ ...bare.data }, { error: 'Unable to create room, HTTP error! Status: 503', status: 503 });
    });
  })());
} else {
  console.log('skip - Vue create behaviour (no typescript in node_modules)');
}

(async () => { await Promise.all(pending); if (failed) process.exit(1); console.log('signAssist.test: all checks passed'); })();
