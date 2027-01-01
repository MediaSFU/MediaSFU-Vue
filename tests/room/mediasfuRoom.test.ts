import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { nextTick } from 'vue';

// The room itself is replaced: here only what MediasfuRoom gives it, and what it shows before and after, counts.
const seen = vi.hoisted(() => ({ given: undefined as any, pages: [] as any[] }));
vi.mock('../../src/modern/mediasfu_components/ModernMediasfuGeneric.vue', async () => {
  const { defineComponent, h } = await import('vue');
  return { default: defineComponent({ name: 'Room', inheritAttrs: false, setup: (_, { attrs }) => () => {
    seen.given = attrs;
    return h(attrs.PrejoinPage as any, { parameters: {}, credentials: { apiUserName: '', apiKey: '' } });
  } }) };
});
vi.mock('../../src/modern/misc_components/ModernPreJoinPage.vue', async () => {
  const { defineComponent, h } = await import('vue');
  return { default: defineComponent({ name: 'Page', inheritAttrs: false, setup: (_, { attrs }) => {
    seen.pages.push(attrs);
    return () => (attrs.returnUI ? h('p', 'the form') : null);
  } }) };
});
import { MediasfuRoom } from '../../src/modern/mediasfu_components/MediasfuRoom';

const Room = MediasfuRoom as any;
beforeEach(() => { seen.given = undefined; seen.pages = []; });

describe('MediasfuRoom', () => {
  test('with a name and a room it joins at once', () => {
    const page = mount(Room, { props: { server: '/api/mediasfu', room: 'p12345678', name: 'ava' } });
    expect(page.get('[role=status]').text()).toBe('Joining the room');
    expect(seen.pages).toHaveLength(1);
    expect(seen.pages[0].returnUI).toBe(false);
    expect(seen.pages[0].noUIPreJoinOptions).toEqual({ action: 'join', meetingID: 'p12345678', userName: 'ava' });
  });

  test('without a room it creates one of the kind the preset says', () => {
    const page = mount(Room, { props: { server: '/api/mediasfu', name: 'ava', preset: 'webinar', newRoom: { duration: 30 } } });
    expect(page.get('[role=status]').text()).toBe('Starting the room');
    expect(seen.pages[0].noUIPreJoinOptions).toEqual({ action: 'create', userName: 'ava', duration: 30, capacity: 10, supportSIP: false, eventType: 'webinar' });
  });

  test('without a name it shows the form, filled with what is known', () => {
    const page = mount(Room, { props: { server: '/api/mediasfu', room: 'p12345678', preset: 'broadcast', newRoom: { capacity: 5 } } });
    expect(page.text()).toBe('the form');
    expect(seen.pages[0].prefill).toEqual({ meetingID: 'p12345678', eventType: 'broadcast', capacity: 5 });
  });

  test('a refusal reaches the person and the app once; Try again starts again', async () => {
    const errors: unknown[] = [];
    const page = mount(Room, { props: { server: '/x', room: 'p12345678', name: 'ava', onError: (e: unknown) => errors.push(e) } });
    const error = { action: 'join', message: 'Unable to join room. The room is full.', code: 'ROOM_FULL' };
    seen.pages[0].onPreJoinError(error);
    seen.pages[0].onPreJoinError(error);
    await nextTick();
    expect(page.get('[role=alert]').text()).toContain('You could not join the room');
    expect(page.get('[role=alert]').text()).toContain('The room is full.');
    expect(page.get('[role=alert]').text()).not.toContain('Unable to join room');
    expect(errors).toEqual([error]);
    expect(seen.pages).toHaveLength(1);
    await page.get('button').trigger('click');
    expect(page.get('[role=status]').text()).toBe('Joining the room');
    expect(seen.pages).toHaveLength(2);
  });

  test('after the call it says so, tells the app once, and never joins by itself', async () => {
    let ended = 0;
    const page = mount(Room, { props: { server: '/x', room: 'p12345678', name: 'ava', onEnded: () => { ended += 1; } } });
    seen.pages = [];
    seen.given.onRoomEnded();
    await nextTick();
    expect(ended).toBe(1);
    expect(seen.given.reloadOnExit).toBe(false);
    expect(page.get('[role=status]').text()).toContain('You left the room');
    expect(seen.pages).toHaveLength(0);
    expect(page.get('button').text()).toBe('Join again');
    await page.get('button').trigger('click');
    expect(seen.pages).toHaveLength(1);
    expect(seen.pages[0].noUIPreJoinOptions.action).toBe('join');
  });

  test('preset and config are put together, and other options pass through as they were written', () => {
    const menuModal = { render: () => null };
    mount(Room, {
      props: { server: '/x', name: 'ava', preset: 'audio', config: { hide: ['chat'], logo: '/l.svg' }, uiOverrides: { menuModal }, 'simulcast-off': true, onMediaChanged: () => 1 },
    });
    expect(seen.given.config.hide).toEqual(['camera', 'screenShare', 'whiteboard', 'breakoutRooms', 'panelists', 'permissions', 'chat']);
    expect(seen.given.config.logo).toBe('/l.svg');
    expect(seen.given.uiOverrides.menuModal).toBe(menuModal);
    expect(seen.given['simulcast-off']).toBe(true);
    expect(seen.given.onMediaChanged).toBeInstanceOf(Function);
    // An option nobody set is not handed over, so the room keeps its own default.
    expect(Object.keys(seen.given)).not.toContain('screenAudioEnabled');
    expect(JSON.stringify(seen.given.config)).not.toMatch(/bitrate|price|capacity/i);
  });

  test('the config object stays the same while nothing changes', async () => {
    const page = mount(Room, { props: { server: '/x', name: 'ava', config: { hide: ['chat'] } } });
    const first = seen.given.config;
    await page.setProps({ config: { hide: ['chat'] } });
    expect(seen.given.config).toBe(first);
    await page.setProps({ config: { hide: ['polls'] } });
    expect(seen.given.config.hide).toEqual(['polls']);
  });

  test('a new sign-in token counts without a new room', async () => {
    const sent: any[] = [];
    vi.stubGlobal('fetch', async (_: string, init: any) => { sent.push(init.headers.Authorization); return { ok: false, status: 400, json: async () => ({ error: 'x' }) }; });
    const server = (token: string) => ({ url: '/api', headers: { Authorization: token } });
    const page = mount(Room, { props: { server: server('one'), name: 'ava' } });
    const join = seen.given.joinMediaSFURoom;
    await join({ payload: {} });
    await page.setProps({ server: server('two') });
    await join({ payload: {} });
    expect(sent).toEqual(['one', 'two']);
    await flushPromises();
    vi.unstubAllGlobals();
  });

  test('wrong names give a hint', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    mount(Room, { props: { servr: '/x', name: 'ava', preset: 'cal', config: { colours: {} } } });
    const said = warn.mock.calls.map((c) => String(c[0])).join('\n');
    expect(said).toContain('Did you mean `server`?');
    expect(said).toContain('There is no preset `cal`');
    expect(said).toContain('A room needs `server`');
    warn.mockRestore();
  });
});
