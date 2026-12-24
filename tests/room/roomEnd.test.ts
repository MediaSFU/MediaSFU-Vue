import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { nextTick } from 'vue';

// The stand-in can bring the first page back on the screen BEFORE the room says that it ended, the hard case.
const seen = vi.hoisted(() => ({ setIn: undefined as any, given: undefined as any, rooms: 0, starts: [] as string[], late: false }));
vi.mock('../../src/modern/mediasfu_components/ModernMediasfuGeneric.vue', async () => {
  const { defineComponent, h, ref, watch, onMounted } = await import('vue');
  return { default: defineComponent({ name: 'Room', inheritAttrs: false, setup(_, { attrs }) {
    const inRoom = ref(false);
    seen.setIn = (value: boolean) => { inRoom.value = value; };
    onMounted(() => { seen.rooms += 1; });
    watch(inRoom, (now, was) => { if (was && !now) (attrs as any).onRoomEnded(); }, { flush: seen.late ? 'post' : 'pre' });
    return () => {
      seen.given = attrs;
      return inRoom.value ? h('p', 'the room') : h(attrs.PrejoinPage as any, { parameters: {} });
    };
  } }) };
});
vi.mock('../../src/modern/misc_components/ModernPreJoinPage.vue', async () => {
  const { defineComponent, onMounted } = await import('vue');
  return { default: defineComponent({ name: 'Page', inheritAttrs: false, setup: (_, { attrs }) => {
    onMounted(() => { seen.starts.push((attrs as any).noUIPreJoinOptions?.action ?? 'form'); });
    return () => null;
  } }) };
});
import { MediasfuRoom } from '../../src/modern/mediasfu_components/MediasfuRoom';

const Room = MediasfuRoom as any;
beforeEach(() => { seen.starts = []; seen.rooms = 0; });

describe.each([['told before the page is back', false], ['told after the page is back', true]])('the end of a room, %s', (_, late) => {
  beforeEach(() => { seen.late = late; });

  test.each([[undefined, 'create', 'Start a new room'], ['p12345678', 'join', 'Join again']])(
    'room %s: nothing starts by itself, the button starts once in a clean room', async (room, action, button) => {
      const ended = vi.fn();
      const page = mount(Room, { props: { server: '/x', name: 'ava', room, onEnded: ended } });
      expect(seen.starts).toEqual([action]);
      for (const time of [1, 2]) {
        seen.setIn(true); await nextTick();
        expect(page.text()).toBe('the room');
        seen.setIn(false); await nextTick(); await nextTick();
        expect(seen.starts).toHaveLength(time);
        expect(ended).toHaveBeenCalledTimes(time);
        expect(page.text()).toContain('You left the room');
        await page.get('button').trigger('click');
        expect(seen.starts).toEqual(Array(time + 1).fill(action));
        expect(seen.rooms).toBe(time + 1);
      }
      expect(page.findAll('button')).toHaveLength(0);
    });

  test('a person who came by the form gets the form again only when they ask', async () => {
    const page = mount(Room, { props: { server: '/x' } });
    seen.setIn(true); await nextTick(); seen.setIn(false); await nextTick(); await nextTick();
    expect(seen.starts).toEqual(['form']);
    expect(page.get('button').text()).toBe('Join again');
    await page.get('button').trigger('click');
    expect(seen.starts).toEqual(['form', 'form']);
  });
});

test('a join that fails after the page went away is told as an error, and does not start again by itself', async () => {
  seen.late = false;
  const error = vi.fn();
  const page = mount(Room, { props: { server: '/x', name: 'ava', room: 'p12345678', onError: error } });
  seen.setIn(true); await nextTick();
  seen.given.onPreJoinError({ action: 'join', message: 'Failed to join the room.' });
  seen.setIn(false); await nextTick();
  expect(seen.starts).toHaveLength(1);
  expect(error).toHaveBeenCalledTimes(1);
});
