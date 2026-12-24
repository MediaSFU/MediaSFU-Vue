import { mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { defineComponent, h, nextTick, ref } from 'vue';

// The app's server gave a room. Then the media server refuses the person, does not answer, or can't be reached at all.
const media = vi.hoisted(() => ({ connect: async (): Promise<any> => ({}), join: async (): Promise<any> => ({}) }));
vi.mock('mediasfu-shared', async (original) => ({ ...(await original() as object), connectSocket: () => media.connect(), joinRoom: () => media.join() }));
import MediasfuBroadcast from '../../src/components/mediasfuComponents/MediasfuBroadcast.vue';
import MediasfuChat from '../../src/components/mediasfuComponents/MediasfuChat.vue';
import MediasfuConference from '../../src/components/mediasfuComponents/MediasfuConference.vue';
import MediasfuGeneric from '../../src/components/mediasfuComponents/MediasfuGeneric.vue';
import MediasfuWebinar from '../../src/components/mediasfuComponents/MediasfuWebinar.vue';
import ModernPreJoinPage from '../../src/modern/misc_components/ModernPreJoinPage.vue';
import { ModernMediasfuGeneric, MediasfuRoom, useMediasfuRoom } from '../../src/modern/mediasfu_components';

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const until = async (what: () => unknown) => { for (let i = 0; i < 150 && !what(); i += 1) await wait(20); };
const newSocket = () => {
  const socket = { id: 's1', connected: true, on() {}, off() {}, once() {}, emit: (...said: any[]) => { const reply = said[said.length - 1]; if (typeof reply === 'function') reply({ messages_: [] }); }, removeAllListeners() {}, disconnect: vi.fn(() => { socket.connected = false; }) };
  return socket;
};
const answer = { success: true, data: { roomName: 'p12345678', secret: 'a'.repeat(64), link: 'https://media.mediasfu.com/meet/x' } };
let page: VueWrapper<any> | undefined;
let asked: string[] = [];

beforeEach(() => {
  asked = [];
  HTMLCanvasElement.prototype.getContext = (() => null) as never;
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} unobserve() {} });
  const kept = new Map<string, string>();
  vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => kept.set(k, v), removeItem: (k: string) => kept.delete(k) });
  vi.stubGlobal('fetch', async (url: string) => { asked.push(url); return { ok: true, status: 200, json: async () => answer }; });
  for (const say of ['log', 'warn', 'error'] as const) vi.spyOn(console, say).mockImplementation(() => undefined);
});
afterEach(() => { page?.unmount(); page = undefined; vi.restoreAllMocks(); vi.unstubAllGlobals(); document.body.innerHTML = ''; });

const cases = [
  ['refuses the join', async () => newSocket(), async () => ({ success: false, reason: 'The room is full.' }), /^The room is full\.$/, 'join'],
  ['does not answer the join', async () => newSocket(), async () => { throw new Error('Room server did not respond to the join request.'); }, /^Room server did not respond to the join request\.$/, 'join'],
  ['can not be reached', async () => { throw new Error('unreachable'); }, async () => ({}), /./, null],
] as [string, () => Promise<any>, () => Promise<any>, RegExp, string | null][];
const starts = { create: { action: 'create', userName: 'ava', duration: 30, capacity: 2, eventType: 'conference' }, join: { action: 'join', meetingID: 'p12345678', userName: 'ava' } };
const settle = async (error: { mock: { calls: unknown[][] } }) => { await until(() => error.mock.calls.length); await wait(250); };

const rooms: [string, any][] = [['modern', ModernMediasfuGeneric], ['classic', MediasfuGeneric], ['conference', MediasfuConference], ['webinar', MediasfuWebinar], ['broadcast', MediasfuBroadcast], ['chat', MediasfuChat]];
describe.each(rooms)('%s room without our screens', (_name, Room) => {
  describe.each(cases)('the media server %s', (_how, connect, join, message, action) => {
    test.each(['create', 'join'] as const)('action %s: told once, no second start, not the end of a call', async (start) => {
      media.connect = connect; media.join = join;
      const error = vi.fn(); const ended = vi.fn(); let requests = 0;
      const give = async () => { requests += 1; return answer; };
      page = mount(Room, { props: { returnUI: false, noUIPreJoinOptions: starts[start], createMediaSFURoom: give, joinMediaSFURoom: give, onPreJoinError: error, onRoomEnded: ended } });
      await settle(error);
      expect(error).toHaveBeenCalledTimes(1);
      expect(error.mock.calls[0]![0]).toMatchObject({ action: action ?? start, message: expect.stringMatching(message) });
      expect(ended).not.toHaveBeenCalled();
      expect(requests).toBe(1);
    });
  });
  test('a join that listens for the error only does not start again either', async () => {
    media.connect = cases[0]![1]; media.join = cases[0]![2]; let requests = 0; const error = vi.fn();
    const give = async () => { requests += 1; return answer; };
    page = mount(Room, { props: { returnUI: false, noUIPreJoinOptions: starts.join, joinMediaSFURoom: give, onPreJoinError: error } });
    await settle(error);
    expect(requests).toBe(1);
    expect(error).toHaveBeenCalledTimes(1);
  });
  test.each([
    ['the host is not there', new Error('Host has not joined the room yet.'), 'Host has not joined the room yet.'],
    ['the person is banned', new Error('User is banned.'), 'User is banned.'],
    ['an answer with a reason', { success: false, reason: 'Invalid roomName' }, 'Invalid roomName'],
    ['no reason', undefined, 'Failed to join the room. Please check your connection and try again.'],
    ['a fault in the answer', new TypeError("Cannot read properties of undefined (reading 'banned')"), 'Failed to join the room. Please check your connection and try again.'],
  ])('says why: %s', async (_, reason, message) => {
    media.connect = async () => newSocket(); media.join = () => Promise.reject(reason);
    const error = vi.fn(); const give = async () => answer;
    page = mount(Room, { props: { returnUI: false, noUIPreJoinOptions: starts.join, joinMediaSFURoom: give, onPreJoinError: error } });
    await settle(error);
    expect(error.mock.calls).toEqual([[{ action: 'join', message }]]);
  });
  test('a create that listens to neither event starts once, too', async () => {
    media.connect = cases[0]![1]; media.join = cases[0]![2]; let requests = 0;
    const give = async () => { requests += 1; return answer; };
    page = mount(Room, { props: { returnUI: false, noUIPreJoinOptions: starts.create, createMediaSFURoom: give } });
    await until(() => vi.mocked(console.error).mock.calls.length); await wait(250);
    expect(requests).toBe(1);
    expect(vi.mocked(console.error).mock.calls.flat().join('\n')).toContain('The room is full.');
  });
});

describe.each(cases)('one line: the media server %s', (_how, connect, join, message) => {
  test.each([['create', undefined, 'The room did not start'], ['join', 'p12345678', 'You could not join the room']])('MediasfuRoom, %s', async (_, room, title) => {
    media.connect = connect; media.join = join;
    const error = vi.fn(); const ended = vi.fn();
    page = mount(MediasfuRoom as any, { props: { server: '/x', name: 'ava', room, onError: error, onEnded: ended }, attachTo: document.body });
    expect(page.get('.ms-room-panel').attributes('role')).toBe('status');
    await settle(error);
    expect(error).toHaveBeenCalledTimes(1);
    const told = error.mock.calls[0]![0];
    expect(told.message).toMatch(message);
    expect(ended).not.toHaveBeenCalled();
    expect(asked).toHaveLength(1);
    expect(document.body.textContent).not.toMatch(/Joining the room|Starting the room|You left the room|Loading/);
    expect(page.get('.ms-room-panel').text()).toContain(told.action === 'join' ? 'You could not join the room' : title);
    expect(document.body.textContent!.split(told.message)).toHaveLength(2);
    await page.get('.ms-room-panel button').trigger('click');
    await until(() => error.mock.calls.length > 1);
    expect(asked).toHaveLength(2);
  });
  test.each([['create', undefined], ['join', 'p12345678']])('useMediasfuRoom, %s', async (_, room) => {
    media.connect = connect; media.join = join;
    const error = vi.fn(); const ended = vi.fn(); let call: any;
    page = mount(defineComponent({ setup() { call = useMediasfuRoom({ server: '/x', name: 'ava', room, onError: error, onEnded: ended }); return () => h(call.engine); } }));
    await settle(error);
    expect(error).toHaveBeenCalledTimes(1);
    expect(call.error.value.message).toMatch(message);
    expect(ended).not.toHaveBeenCalled();
    expect(call.ended.value).toBe(false);
    expect(asked).toHaveLength(1);
  });
});

test.each([['Host has not joined the room yet.'], ['User is banned.']])('the page of MediasfuRoom says it, too: %s', async (reason) => {
  media.connect = async () => newSocket(); media.join = () => Promise.reject(new Error(reason));
  page = mount(MediasfuRoom as any, { props: { server: '/x', name: 'ava', room: 'p12345678' }, attachTo: document.body });
  await until(() => page!.find('[role=alert].ms-room-panel').exists());
  expect(page.get('.ms-room-panel').text()).toContain(reason);
  expect(document.body.textContent).not.toContain('Failed to join the room');
});

describe('a room on your own server with one in the cloud beside it', () => {
  const start = async (create: () => Promise<any>, connect: () => Promise<any>, local: object) => {
    const error = vi.fn(); const validated = vi.fn(); const alerts: string[] = [];
    const own = { ...newSocket(), emit: (name: string, _: unknown, reply: (x: object) => void) => { if (name === 'createRoom') reply(local); } };
    const nothing = () => undefined;
    const parameters = {
      updateIsLoadingModalVisible: nothing, updateSocket: nothing, updateLocalSocket: nothing, updateApiUserName: nothing, updateApiToken: nothing, updateLink: nothing, updateRoomName: nothing, updateMember: nothing,
      updateValidated: validated, connectSocket: connect, showAlert: (alert: { message: string }) => { alerts.push(alert.message); },
      connectLocalSocket: async () => ({ socket: own, data: { apiUserName: 'someone', apiKey: 'k'.repeat(64) } }),
    };
    page = mount(ModernPreJoinPage as any, { props: { parameters, localLink: 'http://media.example.test', connectMediaSFU: true, returnUI: false, noUIPreJoinOptions: { ...starts.create }, createMediaSFURoom: create, onPreJoinError: error } });
    await until(() => validated.mock.calls.length || error.mock.calls.length);
    await wait(50);
    return { error, validated, alerts };
  };
  const room = async () => answer;
  const unreachable = async () => { throw new Error('unreachable'); };
  test.each([
    ['its connection fails', room, unreachable],
    ['it is refused', async () => ({ success: false, data: { error: 'No credit' } }), async () => newSocket()],
  ])('%s: the person still gets in, so the app hears of no failure', async (_, create, connect) => {
    const { error, validated, alerts } = await start(create, connect, { success: true, secret: 's' });
    expect(alerts.length).toBeGreaterThan(0);
    expect(validated).toHaveBeenCalledWith(true);
    expect(error).not.toHaveBeenCalled();
  });
  test('your own server refuses: that is told', async () => {
    const { error } = await start(room, unreachable, { success: false, reason: 'Full.' });
    expect(error.mock.calls).toEqual([[{ action: 'create', message: 'Unable to create room. Full.' }]]);
  });
});

describe('the app takes the room off the page', () => {
  const inside = async () => ({ success: true, roomRecvIPs: ['none'], rtpCapabilities: null, meetingRoomParams: {}, recordingParams: {}, isHost: false });
  const track = () => ({ stop: vi.fn() });
  const stream = (one: object) => ({ getTracks: () => [one] });
  /** A person in a room with microphone and camera on. */
  const inCall = async (Room: any, props: object) => {
    const socket = newSocket(); const microphone = track(); const camera = track(); let bag: any; const ended = vi.fn();
    media.connect = async () => socket; media.join = inside;
    page = mount(Room, { props: { sourceParameters: {}, updateSourceParameters: (next: any) => { bag = next; }, ...props, onRoomEnded: ended, onEnded: ended }, attachTo: document.body });
    await until(() => bag?.validated);
    bag.updateLocalStreamAudio(stream(microphone)); bag.updateLocalStreamVideo(stream(camera));
    await wait(30);
    expect(socket.disconnect).not.toHaveBeenCalled();
    page!.unmount(); page = undefined;
    return { socket, microphone, camera, ended, bag };
  };
  const give = { joinMediaSFURoom: async () => answer, returnUI: false, noUIPreJoinOptions: starts.join };

  test.each([['MediasfuRoom', MediasfuRoom, { server: '/x', name: 'ava', room: 'p12345678' }], ['ModernMediasfuGeneric with leaveOnUnmount', ModernMediasfuGeneric, { ...give, leaveOnUnmount: true }], ['MediasfuConference with leaveOnUnmount', MediasfuConference, { ...give, leaveOnUnmount: true }]] as [string, any, object][])(
    '%s: microphone and camera stop at once, the connection closes, and it is not the end of a call', async (_, Room, props) => {
      const { socket, microphone, camera, ended } = await inCall(Room, props);
      expect(microphone.stop).toHaveBeenCalled();
      expect(camera.stop).toHaveBeenCalled();
      await wait(700);
      expect(socket.disconnect).toHaveBeenCalledTimes(1);
      expect(ended).not.toHaveBeenCalled();
      expect(vi.mocked(console.error).mock.calls.flat().map(String).join()).not.toMatch(/navigation/i);
    });

  test('without the option the call goes on, as before', async () => {
    const { socket, microphone } = await inCall(ModernMediasfuGeneric, give);
    await wait(700);
    expect(socket.disconnect).not.toHaveBeenCalled();
    expect(microphone.stop).not.toHaveBeenCalled();
  });

  test('own screens: taking the engine off the page leaves, the screen may stay', async () => {
    const socket = newSocket(); media.connect = async () => socket; media.join = inside;
    const ended = vi.fn(); const shown = ref(true); let call: any;
    page = mount(defineComponent({ setup() { call = useMediasfuRoom({ server: '/x', name: 'ava', onEnded: ended }); return () => h('main', shown.value ? h(call.engine) : 'my screen'); } }));
    await until(() => call.parameters.value.validated);
    const microphone = track(); call.parameters.value.updateLocalStreamAudio(stream(microphone));
    shown.value = false; await nextTick();
    expect(microphone.stop).toHaveBeenCalled();
    await wait(700);
    expect(socket.disconnect).toHaveBeenCalledTimes(1);
    expect(ended).not.toHaveBeenCalled();
    expect(page!.text()).toBe('my screen');
  });

  test('a connection, a media connection and a microphone that arrive afterwards are closed at once', async () => {
    const late = newSocket(); let connect: (x: object) => void = () => undefined;
    media.connect = () => new Promise((resolve) => { connect = resolve; });
    page = mount(MediasfuRoom as any, { props: { server: '/x', name: 'ava', room: 'p12345678' } });
    await until(() => asked.length); await wait(50);
    page.unmount(); page = undefined;
    connect(late);
    await until(() => late.disconnect.mock.calls.length);
    expect(late.disconnect).toHaveBeenCalledTimes(1);

    const { bag } = await inCall(ModernMediasfuGeneric, { ...give, leaveOnUnmount: true });
    const media_ = newSocket(); const microphone = track();
    bag.updateConsume_sockets([{ '1.2.3.4': media_ }]); bag.updateLocalStreamAudio(stream(microphone));
    await wait(10);
    expect(media_.disconnect).toHaveBeenCalled();
    expect(microphone.stop).toHaveBeenCalled();
  });

  test('demo mode and a room that never connected: nothing happens', async () => {
    const ended = vi.fn();
    page = mount(MediasfuRoom as any, { props: { server: '/x', name: 'ava', useLocalUIMode: true, onEnded: ended, uiOverrides: { whiteboard: { component: defineComponent(() => () => null) } } } });
    await wait(30);
    page.unmount(); page = undefined;
    await wait(700);
    expect(ended).not.toHaveBeenCalled();
    expect(asked).toEqual([]);
  });
});
