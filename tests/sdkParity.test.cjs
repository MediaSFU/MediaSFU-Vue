// SDK parity (Oct 2026): screen-share audio prompt/player/listener, join-ack capability, connection-rejected messages.
// Run: node tests/sdkParity.test.cjs   (needs mediasfu-shared >= 1.3.0 in node_modules)
//
// Vue SFCs are compiled with @vue/compiler-sfc and rendered with a small in-memory renderer (no DOM library needed).
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const { parse, compileScript } = require('@vue/compiler-sfc');
const runtimeCore = require('@vue/runtime-core');
const { withModifiers, withKeys } = require('@vue/runtime-dom');
const shared = require('mediasfu-shared');

const root = path.resolve(__dirname, '..');

// ---------------------------------------------------------------------------------------------------------------
// In-memory DOM-ish nodes + a Vue renderer that targets them.
let nodeIds = 0;
function makeNode(tag) {
  return {
    id: ++nodeIds, tag, props: {}, children: [], parent: null, text: '', listeners: new Map(),
    srcObject: null, volume: 1, muted: false, plays: 0,
    play() { this.plays += 1; return Promise.resolve(); },
    pause() {},
    focus() { focused = this; },
    setAttribute(key, value) { this.props[key] = value; },
    remove() { if (this.parent) nodeOps.remove(this); },
  };
}
let focused = null;
const nodeOps = {
  createElement: (tag) => makeNode(tag),
  createText: (text) => Object.assign(makeNode('#text'), { text }),
  createComment: (text) => Object.assign(makeNode('#comment'), { text }),
  setText: (node, text) => { node.text = text; },
  setElementText: (el, text) => { el.children = []; if (text) nodeOps.insert(nodeOps.createText(text), el); },
  insert: (child, parent, anchor) => {
    if (child.parent) nodeOps.remove(child);
    const index = anchor ? parent.children.indexOf(anchor) : -1;
    if (index >= 0) parent.children.splice(index, 0, child);
    else parent.children.push(child);
    child.parent = parent;
  },
  remove: (child) => {
    const parent = child.parent;
    if (parent) parent.children.splice(parent.children.indexOf(child), 1);
    child.parent = null;
  },
  parentNode: (node) => node.parent,
  nextSibling: (node) => {
    if (!node.parent) return null;
    const siblings = node.parent.children;
    return siblings[siblings.indexOf(node) + 1] || null;
  },
  patchProp: (el, key, _prev, next) => { el.props[key] = next; },
};
const renderer = runtimeCore.createRenderer(nodeOps);
const vueModule = { ...runtimeCore, withModifiers, withKeys, createApp: renderer.createApp, render: renderer.render };

const walk = (node, fn) => { fn(node); node.children.forEach((child) => walk(child, fn)); };
const findAll = (node, predicate) => { const out = []; walk(node, (n) => { if (predicate(n)) out.push(n); }); return out; };
const find = (node, predicate) => findAll(node, predicate)[0];
const textOf = (node) => { let out = ''; walk(node, (n) => { if (n.tag === '#text') out += n.text; }); return out.replace(/\s+/g, ' ').trim(); };
const fire = (node, event, extra = {}) => {
  const handler = node.props['on' + event[0].toUpperCase() + event.slice(1)];
  assert.ok(handler, `no ${event} handler on <${node.tag}>`);
  const evt = { target: node, currentTarget: node, stopPropagation() {}, preventDefault() {}, ...extra };
  (Array.isArray(handler) ? handler : [handler]).forEach((fn) => fn(evt));
};

// Minimal `document` for code that mounts on the body or listens for Escape.
const docListeners = new Map();
const fakeDocument = {
  body: makeNode('body'),
  head: makeNode('head'),
  createElement: (tag) => makeNode(tag),
  getElementById: (id) => find(fakeDocument.head, (n) => n.id === id || n.props.id === id) || null,
  addEventListener: (type, fn) => { if (!docListeners.has(type)) docListeners.set(type, new Set()); docListeners.get(type).add(fn); },
  removeEventListener: (type, fn) => docListeners.get(type)?.delete(fn),
  dispatch: (type, evt) => [...(docListeners.get(type) || [])].forEach((fn) => fn(evt)),
};
fakeDocument.head.appendChild = (child) => nodeOps.insert(child, fakeDocument.head);
fakeDocument.body.appendChild = (child) => nodeOps.insert(child, fakeDocument.body);

class FakeMediaStream {
  constructor(tracks = []) { this.tracks = tracks; }
  getTracks() { return this.tracks; }
}

// ---------------------------------------------------------------------------------------------------------------
// Module loader: TypeScript and Vue SFCs from src/, with optional stubs.
const stubs = new Map();
const cache = new Map();
function compileSfc(file) {
  const { descriptor } = parse(fs.readFileSync(file, 'utf8'), { filename: file });
  const script = compileScript(descriptor, { id: path.basename(file), inlineTemplate: true, fs: { fileExists: fs.existsSync, readFile: (f) => fs.readFileSync(f, 'utf8') } });
  return script.content;
}
function load(file) {
  file = path.resolve(root, file);
  if (stubs.has(file)) return stubs.get(file);
  if (cache.has(file)) return cache.get(file);
  const exports = {};
  const module = { exports };
  cache.set(file, exports);
  const source = file.endsWith('.vue') ? compileSfc(file) : fs.readFileSync(file, 'utf8');
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true },
  }).outputText;
  vm.runInNewContext(compiled, {
    exports, module, console, setTimeout, clearTimeout, setInterval, clearInterval, Promise, Map, Set, WeakMap,
    Object, Error, Math, Number, String, Array, JSON, Date,
    document: fakeDocument, window: { matchMedia: () => ({ matches: false }) }, MediaStream: FakeMediaStream,
    require: (name) => {
      if (name === 'vue') return vueModule;
      if (name.startsWith('.')) {
        const base = path.resolve(path.dirname(file), name);
        const target = fs.existsSync(base) ? base : fs.existsSync(base + '.ts') ? base + '.ts' : path.join(base, 'index.ts');
        return load(target);
      }
      return require(name);
    },
  }, { filename: file });
  cache.set(file, module.exports);
  return module.exports;
}
const stub = (relative, name) => {
  const component = { name, props: { '*': null }, render: () => null };
  stubs.set(path.resolve(root, relative), { default: component, __esModule: true });
  return component;
};

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
const tests = [];
const test = (name, fn) => tests.push([name, fn]);

// ---------------------------------------------------------------------------------------------------------------
const MiniAudioStub = stub('src/components/displayComponents/MiniAudio.vue', 'MiniAudio');
const MiniAudioPlayerStub = stub('src/methods/utils/MiniAudioPlayer/MiniAudioPlayer.vue', 'MiniAudioPlayer');
stub('src/methods/utils/TranslationAudioPlayer/TranslationAudioPlayer.vue', 'TranslationAudioPlayer');

const { promptScreenAudioChoice } = load('src/components/miscComponents/promptScreenAudioChoice.ts');

const openPrompt = async (options) => {
  const pending = promptScreenAudioChoice(options);
  await flush();
  const host = find(fakeDocument.body, (n) => n.props['data-screen-audio-prompt-root'] === 'true');
  assert.ok(host, 'prompt mounted on the body');
  return { pending, host };
};

test('prompt: copy, focus and choices (audio, video, cancel, Esc, backdrop)', async () => {
  let { pending, host } = await openPrompt({ isDarkMode: true });
  const dialog = find(host, (n) => n.props.role === 'dialog');
  assert.ok(dialog);
  const text = textOf(dialog);
  assert.match(text, /Share audio too\?/);
  assert.match(text, /Screen \+ audio/);
  assert.match(text, /Screen only/);
  assert.match(text, /Cancel/);
  assert.equal(focused?.props['data-choice'], 'audio', 'Screen + audio is focused');
  fire(find(host, (n) => n.props['data-choice'] === 'audio'), 'click');
  assert.equal(await pending, 'audio');
  await flush();
  assert.equal(host.parent, null, 'prompt removed after the choice');

  ({ pending, host } = await openPrompt({ isDarkMode: false }));
  fire(find(host, (n) => n.props['data-choice'] === 'video'), 'click');
  assert.equal(await pending, 'video');

  ({ pending, host } = await openPrompt({}));
  fire(find(host, (n) => n.props['data-choice'] === 'cancel'), 'click');
  assert.equal(await pending, null);

  ({ pending, host } = await openPrompt({}));
  fakeDocument.dispatch('keydown', { key: 'Escape' });
  assert.equal(await pending, null);

  ({ pending, host } = await openPrompt({}));
  const scrim = find(host, (n) => n.props['data-screen-audio-prompt'] === 'true');
  fire(scrim, 'click', { target: find(host, (n) => n.props.role === 'dialog') }); // click inside the panel: ignored
  let settled = false;
  pending.then(() => { settled = true; });
  await flush();
  assert.equal(settled, false, 'a click inside the panel does not cancel');
  fire(scrim, 'click');
  assert.equal(await pending, null);
  await flush();
  assert.equal(docListeners.get('keydown')?.size || 0, 0, 'Escape listener removed');
});

test('prompt: neutral surface with a teal accent, no purple', () => {
  const source = fs.readFileSync(path.join(root, 'src/components/miscComponents/ScreenAudioPrompt.vue'), 'utf8');
  assert.match(source, /#2dd4bf/);
  assert.match(source, /#0d9488/);
  for (const purple of [/#(?:6366f1|7c3aed|8b5cf6|a855f7|9333ea|6d28d9|4f46e5|c084fc)/i, /purple|violet|indigo/i]) {
    assert.doesNotMatch(source, purple);
  }
});

test('startShareScreen: prompt choices and modes drive the capture request', async () => {
  const run = async ({ mode = 'ask', supports = true, enabled = true, capable = true, answer } = {}) => {
    const requests = [];
    let prompted = 0;
    let sharedState;
    await shared.startShareScreen({
      parameters: {
        shared: false, onWeb: true, showAlert() {},
        updateShared: (value) => { sharedState = value; },
        supportsScreenAudio: supports, screenAudioEnabled: enabled, screenAudioMode: mode, displayAudioCapable: capable,
        screenAudioPrompt: async () => { prompted += 1; return answer; },
        mediaDevices: { getDisplayMedia: async (options) => { requests.push(options); return new FakeMediaStream(); } },
        streamSuccessScreen: async () => {},
      },
    });
    return { requests, prompted, sharedState };
  };
  let r = await run({ answer: 'audio' });
  assert.equal(r.prompted, 1);
  assert.ok(r.requests[0].audio, 'audio requested');
  r = await run({ answer: 'video' });
  assert.equal(r.requests[0].audio, false);
  r = await run({ answer: null });
  assert.equal(r.requests.length, 0, 'cancel captures nothing');
  assert.equal(r.sharedState, false);
  r = await run({ mode: 'always' });
  assert.equal(r.prompted, 0);
  assert.ok(r.requests[0].audio);
  r = await run({ mode: 'never' });
  assert.equal(r.prompted, 0);
  assert.equal(r.requests[0].audio, false);
  r = await run({ supports: false });
  assert.equal(r.prompted, 0, 'no capability: no prompt');
  assert.equal(r.requests[0].audio, false);
  r = await run({ capable: false });
  assert.equal(r.prompted, 0, 'unsupported browser: no prompt');
  assert.equal(r.requests[0].audio, false);
  r = await run({ enabled: false });
  assert.equal(r.prompted, 0);
  assert.equal(r.requests[0].audio, false);
});

test('MediasfuGeneric wires the screen-audio state, updaters and prompt', () => {
  const source = fs.readFileSync(path.join(root, 'src/components/mediasfuComponents/MediasfuGeneric.vue'), 'utf8');
  for (const needle of [
    'supportsScreenAudio: supportsScreenAudio.value',
    'screenAudioEnabled: screenAudioEnabled.value',
    'screenAudioMode: screenAudioMode.value',
    'screenAudioProducer: screenAudioProducer.value',
    'updateScreenAudioProducer:',
    'updateSupportsScreenAudio:',
    'updateScreenAudioEnabled:',
    'updateScreenAudioMode:',
    'screenAudioPrompt:',
  ]) {
    assert.ok(source.includes(needle), `missing ${needle}`);
  }
});

const consumerResumeModule = load('src/consumers/consumerResume.ts');
const ScreenAudioPlayer = load('src/methods/utils/ScreenAudioPlayer/ScreenAudioPlayer.vue').default;

const resumeHarness = (participants, overrides = {}) => {
  const calls = { audStreamNames: 0, prepopulate: 0, decibels: 0 };
  const state = { audioOnlyStreams: [], allAudioStreams: [], audStreamNames: [] };
  const params = {
    participants, member: 'listener', eventType: 'conference', meetingDisplayType: 'media', shared: false,
    shareScreenStarted: false, whiteboardStarted: false, whiteboardEnded: false, mainScreenFilled: true,
    hostLabel: 'Host', nStream: null, allVideoStreams: [], streamNames: [], updateMainWindow: false, first_round: false,
    lock_screen: false, oldAllStreams: [], gotAllVids: false, defer_receive: false, firstAll: false,
    remoteScreenStream: [], mainHeightWidth: 0,
    get audioOnlyStreams() { return state.audioOnlyStreams; },
    get allAudioStreams() { return state.allAudioStreams; },
    get audStreamNames() { return state.audStreamNames; },
    updateAudioOnlyStreams: (v) => { state.audioOnlyStreams = v; },
    updateAllAudioStreams: (v) => { state.allAudioStreams = v; },
    updateAudStreamNames: (v) => { calls.audStreamNames += 1; state.audStreamNames = v; },
    updateParticipantAudioDecibels: () => { calls.decibels += 1; },
    prepopulateUserMedia: async () => { calls.prepopulate += 1; },
    reorderStreams: async () => {},
    updateUpdateMainWindow() {}, updateAllVideoStreams() {}, updateStreamNames() {}, updateNStream() {},
    updateMainHeightWidth() {}, updateLock_screen() {}, updateFirstAll() {}, updateRemoteScreenStream() {},
    updateOldAllStreams() {}, updateShareScreenStarted() {}, updateGotAllVids() {}, updateScreenId() {},
    updateDefer_receive() {},
    ...overrides,
  };
  params.getUpdatedAllParams = () => params;
  return { params, state, calls };
};
const resume = (params, producerId, appData = {}) =>
  consumerResumeModule.consumerResume({
    track: { kind: 'audio' }, kind: 'audio', remoteProducerId: producerId,
    params: { id: 'c-' + producerId, producerId, kind: 'audio', rtpParameters: {} },
    parameters: params, nsock: {}, consumer: { appData, rtpReceiver: null },
  });

test('consumerResume: tagged screen audio gets a ScreenAudioPlayer and no speaker state', async () => {
  const participants = [{ name: 'Alice', audioID: 'mic-a', videoID: '', ScreenID: 'scr-a', ScreenOn: true, islevel: '2' }];
  const { params, state, calls } = resumeHarness(participants);
  await resume(params, 'sa-1', { mediaTag: 'screen-audio' });
  assert.equal(state.audioOnlyStreams.length, 1);
  const entry = state.audioOnlyStreams[0];
  assert.equal(entry.component, ScreenAudioPlayer);
  assert.equal(entry.props.remoteProducerId, 'sa-1');
  assert.equal(entry.props.ownerName, 'Alice', 'owner falls back to the participant sharing the screen');
  assert.equal(state.allAudioStreams.map((s) => s.producerId).join(','), 'sa-1');
  assert.equal(calls.audStreamNames, 0);
  assert.equal(calls.prepopulate, 0);
  assert.equal(calls.decibels, 0);

  // Re-consuming the same producer replaces the player instead of adding a second one.
  await resume(params, 'sa-1', { mediaTag: 'screen-audio' });
  assert.equal(state.audioOnlyStreams.length, 1);
  assert.equal(state.allAudioStreams.length, 1);
});

test('consumerResume: ScreenAudioID identifies screen audio; a microphone still gets MiniAudioPlayer', async () => {
  const participants = [
    { name: 'Bob', audioID: 'mic-b', videoID: '', ScreenAudioID: 'sa-2', ScreenID: 'scr-b', ScreenOn: true, islevel: '1' },
  ];
  const { params, state, calls } = resumeHarness(participants);
  await resume(params, 'sa-2');
  assert.equal(state.audioOnlyStreams[0].component, ScreenAudioPlayer);
  assert.equal(state.audioOnlyStreams[0].props.ownerName, 'Bob');
  assert.equal(calls.audStreamNames, 0);

  await resume(params, 'mic-b');
  assert.equal(state.audioOnlyStreams.length, 2);
  assert.equal(state.audioOnlyStreams[1].component, MiniAudioPlayerStub);
  assert.equal(calls.audStreamNames, 1, 'the microphone is a speaker as before');
});

test('ScreenAudioPlayer: plays tagged audio, shows while sound plays, mutes locally', async () => {
  let level = 0;
  const consumer = { rtpReceiver: { getStats: async () => new Map([['a', { type: 'inbound-rtp', kind: 'audio', audioLevel: level }]]) } };
  const stream = new FakeMediaStream([{ kind: 'audio' }]);
  const container = makeNode('root');
  const app = renderer.createApp(ScreenAudioPlayer, {
    stream, remoteProducerId: 'sa-3', consumer, ownerName: 'Carol', miniAudioComponent: MiniAudioStub,
  });
  app.mount(container);
  await flush();
  const audio = find(container, (n) => n.tag === 'audio');
  assert.equal(audio.props['data-screen-audio'], 'true');
  assert.equal(audio.srcObject, stream);
  assert.ok(audio.plays >= 1, 'playback started');

  const instance = app._instance;
  const card = () => {
    let found = null;
    const visit = (vnode) => {
      if (!vnode || found) return;
      if (vnode.type === MiniAudioStub) { found = vnode.props; return; }
      if (Array.isArray(vnode.children)) vnode.children.forEach(visit);
      if (vnode.component) visit(vnode.component.subTree);
    };
    visit(instance.subTree);
    return found;
  };
  assert.equal(card().name, 'Carol · Screen audio');
  assert.equal(card().visible, false, 'hidden while silent');

  level = 0.2;
  await new Promise((resolve) => setTimeout(resolve, 1100));
  await flush();
  assert.equal(card().visible, true, 'visible while sound plays');
  assert.equal(card().showWaveform, true);

  card().cardProps.onClick();
  await flush();
  assert.equal(audio.muted, true, 'mute is local to this listener');
  assert.equal(card().name, 'Carol · Screen audio (muted)');
  assert.equal(card().showWaveform, false);

  level = 0;
  await new Promise((resolve) => setTimeout(resolve, 1100));
  await flush();
  assert.equal(card().visible, true, 'stays visible while muted');
  app.unmount();
  assert.equal(audio.srcObject, null);
});

test('updateRoomParametersClient records supportsScreenAudio from the join ack', () => {
  const { updateRoomParametersClient } = load('src/ProducerClient/producerClientEmits/updateRoomParametersClient.ts');
  const run = (supportsScreenAudio) => {
    let recorded;
    const base = {
      rtpCapabilities: {}, roomRecvIPs: [], meetingRoomParams: null, itemPageLimit: 4, audioOnlyRoom: false,
      addForBasic: false, screenPageLimit: 4, shareScreenStarted: false, shared: false, targetOrientation: 'landscape',
      vidCons: { width: 640, height: 360 }, recordingVideoSupport: false, frameRate: 10, adminPasscode: '',
      eventType: 'conference', youAreCoHost: false, autoWave: true, forceFullDisplay: true, chatSetting: 'allow',
      meetingDisplayType: 'media', audioSetting: 'allow', videoSetting: 'allow', screenshareSetting: 'allow',
      hParams: shared.hParams, vParams: shared.vParams, screenParams: shared.screenParams, aParams: shared.aParams,
      islevel: '1', showAlert() {},
      data: {
        rtpCapabilities: {}, roomRecvIPs: [], secureCode: '', success: true, recordOnly: false, isHost: false,
        safeRoom: false, autoStartSafeRoom: false, safeRoomStarted: false, safeRoomEnded: false,
        recordingParams: {}, meetingRoomParams: { type: 'conference', itemPageLimit: 4, mediaType: 'video' },
        ...(supportsScreenAudio === undefined ? {} : { supportsScreenAudio }),
      },
      updateSupportsScreenAudio: (value) => { recorded = value; },
    };
    const parameters = new Proxy(base, {
      get: (target, key) => (key in target ? target[key] : typeof key === 'string' && key.startsWith('update') ? () => {} : undefined),
    });
    const log = console.log;
    console.log = () => {};
    try {
      updateRoomParametersClient({ parameters });
    } finally {
      console.log = log;
    }
    return recorded;
  };
  assert.equal(run(true), true);
  assert.equal(run(false), false);
  assert.equal(run(undefined), false, 'older servers: video-only screen share');
});

test('join request shows the reason-specific sentence for a credential rejection', async () => {
  const { checkLimitsAndMakeRequest } = load('src/methods/utils/checkLimitsAndMakeRequest.ts');
  const alerts = [];
  const rejection = new shared.MediaSocketConnectError({
    phase: 'rejected', reason: 'invalid-credentials', stage: 'api-check-rejected', elapsedMs: 92,
  });
  const warn = console.warn;
  const error = console.error;
  console.warn = () => {};
  console.error = () => {};
  try {
    await checkLimitsAndMakeRequest({
      apiUserName: 'room1', apiToken: 't'.repeat(64), link: 'https://media.example', userName: 'Ann',
      parameters: {
        showAlert: (alert) => alerts.push(alert), updateIsLoadingModalVisible() {},
        connectSocket: async () => { throw rejection; },
        updateSocket() {}, updateLocalSocket() {}, updateValidated() {}, updateApiUserName() {}, updateApiToken() {},
        updateLink() {}, updateRoomName() {}, updateMember() {},
      },
    });
  } finally {
    console.warn = warn;
    console.error = error;
  }
  assert.equal(alerts.length, 1);
  assert.equal(
    alerts[0].message,
    'The room did not accept these credentials. Check the room ID and your access, or rejoin the room.',
  );
  assert.equal(rejection.retryable, false);
  assert.equal(shared.describeMediaSocketError(new shared.MediaSocketConnectError({ phase: 'before-open', elapsedMs: 3, online: false })),
    'You appear to be offline. Check your internet connection and try again.');
});

test('package exports the screen-audio and connection-error API', () => {
  const index = fs.readFileSync(path.join(root, 'src/index.ts'), 'utf8');
  for (const name of [
    'connectSendTransportScreenAudio', 'disconnectSendTransportScreenAudio', 'toggleScreenAudio', 'setScreenAudioVolume',
    'isScreenAudioProducer', 'canCaptureDisplayAudio', 'MediaSocketConnectError', 'describeMediaSocketError',
    'isRetryableMediaSocketError', 'ScreenAudioPlayer',
  ]) {
    assert.ok(index.includes(name), `index.ts exports ${name}`);
    if (!['ScreenAudioPlayer'].includes(name)) assert.ok(shared[name], `mediasfu-shared provides ${name}`);
  }
  const misc = fs.readFileSync(path.join(root, 'src/components/miscComponents/index.ts'), 'utf8');
  assert.match(misc, /ScreenAudioPrompt/);
  assert.match(misc, /promptScreenAudioChoice/);
});

(async () => {
  let failed = 0;
  for (const [name, fn] of tests) {
    try {
      await fn();
      console.log('ok -', name);
    } catch (error) {
      failed += 1;
      console.error('FAIL -', name, '\n', error);
    }
  }
  console.log((tests.length - failed) + '/' + tests.length + ' passed');
  process.exit(failed ? 1 : 0);
})();
