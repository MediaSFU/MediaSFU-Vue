import { mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { defineComponent, h, nextTick, onMounted } from 'vue';

// The real rooms, without a server: a socket that only remembers who listens, and a join that answers what the test says.
const server = vi.hoisted(() => ({ join: async (): Promise<any> => ({}) }));
vi.mock('../../src/ProducerClient/producerClientEmits/joinRoomClient', () => ({ joinRoomClient: () => server.join() }));
vi.mock('../../src/producers/producerEmits/joinLocalRoom', async (original) => ({ ...(await original() as object), joinLocalRoom: () => server.join() }));
import MediasfuGeneric from '../../src/components/mediasfuComponents/MediasfuGeneric.vue';
import MediasfuConference from '../../src/components/mediasfuComponents/MediasfuConference.vue';
import { ModernMediasfuGeneric, MediasfuRoom, useMediasfuRoom } from '../../src/modern/mediasfu_components';

const wait = (ms = 30) => new Promise((resolve) => setTimeout(resolve, ms));
const until = async (what: () => unknown) => { for (let i = 0; i < 200 && !what(); i += 1) await wait(20); };
let page: VueWrapper<any> | undefined;
let loud: string[] = [];

beforeEach(() => {
  loud = [];
  Element.prototype.scrollIntoView ??= () => undefined;
  HTMLCanvasElement.prototype.getContext = (() => null) as never;
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} unobserve() {} });
  // jsdom can't leave a page. It says so on console.error, which is how a reload shows here.
  vi.spyOn(console, 'error').mockImplementation((...said) => { loud.push(said.map(String).join(' ')); });
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});
afterEach(() => { page?.unmount(); page = undefined; vi.restoreAllMocks(); vi.unstubAllGlobals(); document.body.innerHTML = ''; });
const reloads = () => loud.filter((said) => /navigation/i.test(said)).length;

const create = { action: 'create', userName: 'ava', duration: 30, capacity: 2, eventType: 'conference' };
const join = { action: 'join', meetingID: 'p12345678', userName: 'ava' };

describe.each([['modern', ModernMediasfuGeneric], ['classic', MediasfuGeneric]] as [string, any][])('%s room without our screens, after the end', (_, Room) => {
  const leave = async (props: object) => {
    let bag: any;
    let starts = 0;
    const Start = defineComponent({ setup() { onMounted(() => { starts += 1; }); return () => h('p'); } });
    page = mount(Room, { props: { useLocalUIMode: true, returnUI: false, connectMediaSFU: false, PrejoinPage: Start, sourceParameters: {}, updateSourceParameters: (next: any) => { bag = next; }, ...props } });
    await until(() => bag?.updateValidated);
    expect(starts).toBe(0);
    bag.updateValidated(false);
    bag.updateValidated(false);
    await wait();
    return starts;
  };
  test('never creates another room by itself', async () => { expect(await leave({ noUIPreJoinOptions: create })).toBe(0); });
  test('an app that listens for the end decides itself, and is told exactly once', async () => {
    const ended = vi.fn();
    expect(await leave({ onRoomEnded: ended, noUIPreJoinOptions: join })).toBe(0);
    expect(ended).toHaveBeenCalledTimes(1);
  });
  test('an app that only joins comes back in, as before', async () => { expect(await leave({ noUIPreJoinOptions: join })).toBe(1); });
});

/** A person who joins through a fake socket. `say` is the server speaking. */
const connected = async (Room: any, props: object, answer: () => Promise<any>) => {
  server.join = answer;
  const listeners: Record<string, Array<(data?: any) => unknown>> = {};
  const socket: any = { id: 's1', connected: true, emit: (...said: any[]) => { const reply = said[said.length - 1]; if (typeof reply === 'function') reply({ messages_: [] }); }, on: (name: string, run: any) => { (listeners[name] ??= []).push(run); }, off() {}, removeAllListeners() { for (const name of Object.keys(listeners)) delete listeners[name]; }, disconnect() { socket.connected = false; } };
  let starts = 0;
  const Start = defineComponent({ props: ['parameters'], setup(given: any) {
    onMounted(() => {
      starts += 1;
      if (starts > 1) return;
      // After the room itself is on the page, as with every real server. Set at once, the room would connect twice.
      setTimeout(() => {
        given.parameters.updateSocket(socket); given.parameters.updateLink('https://x.mediasfu.com/meet/p1'); given.parameters.updateRoomName('p1');
        given.parameters.updateMember('ava'); given.parameters.updateApiToken('t'); given.parameters.updateValidated(true);
      }, 60);
    });
    return () => h('p', { id: 'first' }, 'first page');
  } });
  page = mount(Room, { props: { PrejoinPage: Start, ...props }, attachTo: document.body });
  return { socket, listeners, starts: () => starts, say: async (name: string, data?: any) => { for (const run of [...(listeners[name] ?? [])]) await run(data); } };
};
const refused = async () => { throw new Error('no answer'); };
const inRoom = async () => ({ success: true, roomRecvIPs: ['none'], rtpCapabilities: null, meetingRoomParams: {}, recordingParams: {}, isHost: true });

describe('a join the media server refuses', () => {
  test.each([['no answer', refused, 'no answer'], ['a refusal', async () => ({ success: false, reason: 'You are not in this room.' }), 'You are not in this room.']] as const)(
    '%s: an error, not the end of a call, and nothing starts by itself', async (_n, answer, message) => {
      const error = vi.fn(); const ended = vi.fn();
      const call = await connected(ModernMediasfuGeneric, { returnUI: false, noUIPreJoinOptions: join, onPreJoinError: error, onRoomEnded: ended }, answer);
      await until(() => error.mock.calls.length);
      await wait(700);
      expect(error.mock.calls).toEqual([[{ action: 'join', message }]]);
      expect(ended).not.toHaveBeenCalled();
      expect(call.starts()).toBe(1);
      expect(call.socket.connected).toBe(false);
    });
  test('a room on your own server says why, too', async () => {
    const error = vi.fn();
    await connected(ModernMediasfuGeneric, { localLink: 'http://media.example.test', onPreJoinError: error }, async () => { throw { success: false, reason: 'Invalid roomName' }; });
    await until(() => error.mock.calls.length);
    expect(error.mock.calls).toEqual([[{ action: 'join', message: 'Invalid roomName' }]]);
  });
  test.each([['with our screens', {}], ['without', { returnUI: false, noUIPreJoinOptions: join }]])('an app that only joins and listens to neither event keeps what it had, %s', async (_, props) => {
    const call = await connected(ModernMediasfuGeneric, props, refused);
    await wait(300);
    expect(call.starts()).toBe(1);
    expect(page!.find('#first').exists()).toBe(false);
  });
});

describe('the end of a call', () => {
  test('left on purpose: told once, no message, no reload', async () => {
    const ended = vi.fn();
    const call = await connected(ModernMediasfuGeneric, { onRoomEnded: ended, reloadOnExit: false }, inRoom);
    await until(() => call.listeners.disconnect);
    await call.say('disconnect', 'io client disconnect');
    await until(() => ended.mock.calls.length);
    await wait(700);
    expect(ended).toHaveBeenCalledTimes(1);
    expect(document.body.textContent).not.toMatch(/disconnected from the session|redirected/);
    expect(reloads()).toBe(0);
  });
  test('ended by the host: the two reports of the server are one for the app', async () => {
    const ended = vi.fn();
    const call = await connected(ModernMediasfuGeneric, { onRoomEnded: ended, reloadOnExit: false }, inRoom);
    await until(() => call.listeners.disconnect);
    await Promise.all([call.say('meetingEnded'), call.say('disconnect', 'io server disconnect')]);
    await until(() => ended.mock.calls.length);
    await wait(700);
    expect(ended).toHaveBeenCalledTimes(1);
    expect(document.body.textContent).not.toMatch(/disconnected from the session|redirected/);
    expect(reloads()).toBe(0);
  });
  test('a lost connection still gets the message', async () => {
    const call = await connected(ModernMediasfuGeneric, { onRoomEnded: () => undefined, reloadOnExit: false }, inRoom);
    await until(() => call.listeners.disconnect);
    void call.say('disconnect', 'transport close');
    await wait(60);
    expect(document.body.textContent).toMatch(/disconnected from the session/);
  });
  test.each([['modern', ModernMediasfuGeneric], ['conference', MediasfuConference]] as [string, any][])('without reloadOnExit the page reloads, as before: %s', async (_, Room) => {
    const call = await connected(Room, {}, inRoom);
    await until(() => call.listeners.disconnect);
    await call.say('disconnect', 'io client disconnect');
    await until(reloads);
    // Everything of this room has to be over before the next test counts.
    await wait(700);
    expect(reloads()).toBe(1);
  });
});

describe('the app takes the room off the page', () => {
  const leave = async (state: object, props: object = { leaveOnUnmount: true }) => {
    let bag: any; const ended = vi.fn();
    const call = await connected(ModernMediasfuGeneric, { ...props, onRoomEnded: ended, sourceParameters: {}, updateSourceParameters: (next: any) => { bag = next; } }, inRoom);
    await until(() => bag?.validated && call.listeners.disconnect);
    const told: string[] = []; const { removeAllListeners } = call.socket;
    Object.assign(call.socket, state, { emit: (name: string, said: any) => { if (name === 'disconnectUser') told.push(`${said.member} leaves ${said.roomName}, ${said.endRoomOnHostExit ? 'the room ends' : 'the room goes on'}`); }, removeAllListeners: () => { told.push('listeners off'); removeAllListeners(); }, disconnect: () => { told.push('disconnect'); call.socket.connected = false; } });
    const tracks = [vi.fn(), vi.fn()]; const close = vi.fn();
    bag.updateLocalStreamAudio({ getTracks: () => [{ stop: tracks[0] }] }); bag.updateLocalStreamVideo({ getTracks: () => [{ stop: tracks[1] }] });
    bag.updateProducerTransport({ closed: false, close });
    page!.unmount(); page = undefined;
    const stoppedAtOnce = tracks.every((stop) => stop.mock.calls.length > 0);
    await wait(700);
    expect(ended).not.toHaveBeenCalled();
    expect(loud.filter((said) => /navigation/i.test(said))).toEqual([]);
    return { told, stoppedAtOnce, transports: close.mock.calls.length };
  };
  test('the server is told first, so the others see it at once, and a host does not end the room', async () => {
    expect(await leave({ connected: true, active: true })).toEqual({ told: ['ava leaves p1, the room goes on', 'listeners off', 'disconnect'], stoppedAtOnce: true, transports: 1 });
  });
  test('the connection is lost and tried again: microphone, camera and transports stop, and the socket never comes back', async () => {
    // socket.io: `active` stays true while it tries again.
    expect(await leave({ connected: false, active: true })).toEqual({ told: ['listeners off', 'disconnect'], stoppedAtOnce: true, transports: 1 });
  });
  test('the connection was closed for good: there is nothing left to do', async () => {
    expect((await leave({ connected: false, active: false })).told).toEqual([]);
  });
  test('without the option nothing changes', async () => {
    expect(await leave({ connected: true, active: true }, {})).toEqual({ told: [], stoppedAtOnce: false, transports: 0 });
    expect(await leave({ connected: false, active: true }, {})).toEqual({ told: [], stoppedAtOnce: false, transports: 0 });
  });
});

const seedData = { member: 'Ava', host: 'Ava', eventType: 'conference', participants: ['Ava', 'Ben'].map((name, i) => ({ name, id: `p${i}`, audioID: `a${i}`, videoID: '', islevel: i ? '1' : '2', muted: false })) };
const Nothing = defineComponent({ setup: () => () => null });
// The board listens to a socket, which demo mode has none of.
const demo = { useLocalUIMode: true, useSeed: true, seedData, uiOverrides: { whiteboard: { component: Nothing } } };
const style = () => page!.get('.MediaSFU').attributes('style')!;
const labels = () => page!.get('.ms-modern-sub-aspect').text();

describe('config on the ready-made room', () => {
  test('colors go in, and without them every value is back exactly', async () => {
    page = mount(ModernMediasfuGeneric as any, { props: demo });
    await wait(60);
    const before = style();
    expect(before).not.toMatch(/--ms-room/);
    await page.setProps({ config: { colors: { accent: '#0f766e', background: '#06121a' } } });
    expect(style()).toContain('--ms-modern-brand-primary: #0f766e');
    expect(style()).toContain('--ms-modern-page-background: #06121a');
    expect(document.documentElement.getAttribute('style') ?? '').toBe('');
    await page.setProps({ config: undefined });
    expect(style()).toBe(before);
  });
  test('a light room starts light', async () => {
    page = mount(ModernMediasfuGeneric as any, { props: { ...demo, config: { theme: 'light' } } });
    expect(style()).toContain('--ms-modern-page-background: #edf3fb');
  });
  test('hidden buttons are gone, the others keep their order', async () => {
    vi.stubGlobal('innerWidth', 1250); vi.stubGlobal('innerHeight', 760);
    page = mount(ModernMediasfuGeneric as any, { props: demo });
    await wait(60);
    const all = labels();
    expect(all).toMatch(/Unmute.*Video On.*Share Screen.*End.*People.*Menu.*Chat.*Record.*Media.*Display.*Requests.*Polls.*Rooms/s);
    await page.setProps({ config: { hide: ['screenShare', 'record', 'polls'] } });
    expect(labels()).toMatch(/Unmute.*Video On.*End.*People.*Menu.*Chat.*Media.*Display.*Requests.*Rooms/s);
    expect(labels()).not.toMatch(/Share Screen|Record|Polls/);
  });
});

describe('MediasfuRoom and useMediasfuRoom on the real room', () => {
  test('a refused join: our page says why, once, and nothing lies over it', async () => {
    vi.stubGlobal('fetch', async () => ({ ok: false, status: 403, json: async () => ({ success: false, error: 'This room is full.', code: 'ROOM_FULL' }) }));
    const error = vi.fn();
    page = mount(MediasfuRoom as any, { props: { server: '/x', room: 'p12345678', name: 'ava', onError: error }, attachTo: document.body });
    expect(page.get('[role=status]').text()).toBe('Joining the room');
    await nextTick();
    expect(document.body.textContent).not.toContain('Loading');
    await until(() => error.mock.calls.length);
    await wait(60);
    expect(error.mock.calls).toEqual([[{ action: 'join', message: 'Unable to join room. This room is full.', code: 'ROOM_FULL', status: 403 }]]);
    expect(page.findAll('[role=alert]').map((x) => x.text()).join()).toContain('This room is full.');
    expect(document.body.textContent!.match(/This room is full/g)).toHaveLength(1);
    // The windows of the room wait, hidden.
    const windows = page.findAll('.MediaSFU > *').filter((x) => !x.classes('ms-room-panel'));
    expect(windows.length).toBeGreaterThan(5);
    expect(windows.filter((x) => (x.element as HTMLElement).style.display !== 'none').map((x) => x.classes().join('.'))).toEqual([]);
  });
  test('own screens: people, ended once, nothing by itself, retry starts clean', async () => {
    const asked: string[] = [];
    vi.stubGlobal('fetch', async (url: string) => { asked.push(url); return { ok: false, status: 403, json: async () => ({ success: false, error: 'No.' }) }; });
    let room: any;
    page = mount(defineComponent({ setup() { room = useMediasfuRoom({ server: '/x', name: 'ava' }); return () => h(room.engine); } }), { attachTo: document.body });
    await until(() => room.error.value);
    expect(room.error.value.action).toBe('create');
    expect(asked).toEqual(['/x/create-room']);
    room.retry();
    expect(room.error.value).toBe(null);
    await until(() => room.error.value);
    expect(asked).toHaveLength(2);
    // In a room, then out of it.
    room.retry(); await nextTick();
    const engine = page.findComponent(ModernMediasfuGeneric as any);
    room.updateSourceParameters({ participants: seedData.participants, member: 'Ava' });
    expect(room.people.value.map((p: any) => [p.name, p.isSelf, p.video])).toEqual([['Ava', true, null], ['Ben', false, null]]);
    engine.props('onRoomEnded')();
    await wait();
    expect(room.ended.value).toBe(true);
    expect(room.people.value).toEqual([]);
    room.retry();
    expect(room.ended.value).toBe(false);
    expect(room.people.value).toEqual([]);
  });
});
