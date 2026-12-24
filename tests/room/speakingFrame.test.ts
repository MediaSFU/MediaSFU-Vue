import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, test } from 'vitest';
import { RoomAudioCard, RoomVideoCard } from '../../src/modern/mediasfu_components/roomCards';
import ModernAudioCard from '../../src/modern/display_components/ModernAudioCard.vue';
import ModernVideoCard from '../../src/modern/display_components/ModernVideoCard.vue';
import { roomColorValues, type RoomColors } from '../../src/modern/theme/roomColors';

// The frame around the person who speaks. In a room it reads the values that stand on the room, as the browser does.
const GREEN = 'rgba(34, 197, 94, 0.9)';
const gwen = { name: 'gwen', id: 'p1', muted: false, videoOn: true };
let page: ReturnType<typeof mount> | undefined;
afterEach(() => { page?.unmount(); });

const frame = (Card: any, look?: { colors?: RoomColors; dark: boolean }, averageLoudness = 150): string => {
  page = mount(Card, { props: {
    name: 'gwen', participant: gwen, remoteProducerId: 'v1', eventType: 'conference', forceFullDisplay: true, videoStream: null, showControls: true,
    parameters: { getUpdatedAllParams: () => ({ participants: [gwen], audioDecibels: [{ name: 'gwen', averageLoudness }] }) },
  } });
  const inner = page.findComponent(Card === RoomAudioCard || Card === ModernAudioCard ? ModernAudioCard as any : ModernVideoCard as any);
  // As written, because jsdom does not know every way to write a shadow.
  const style = [(inner.vm.$ as any).subTree.props.style].flat(9).reduce((all: object, one: object) => ({ ...all, ...one }), {}) as { boxShadow: string };
  const values = (look ? roomColorValues(look.colors, look.dark) : {}) as Record<string, string>;
  let shadow = style.boxShadow;
  for (let last = ''; last !== shadow;) {
    last = shadow;
    shadow = shadow.replace(/var\((--[\w-]+), ((?:[^()]|\([^()]*\))*)\)/, (_, name, usual) => values[name] ?? usual);
  }
  return shadow;
};

const contrast = (one: string, two: string): number => {
  const light = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)) as [number, number, number];
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [more, less] = [light(one), light(two)].sort((a, b) => b - a) as [number, number];
  return (more + 0.05) / (less + 0.05);
};

describe.each([['audio', RoomAudioCard, ModernAudioCard], ['video', RoomVideoCard, ModernVideoCard]] as [string, any, any][])('the frame of the person who speaks, %s card', (_, RoomCard, PlainCard) => {
  test.each([['orange, light', '#b45309', '#fffaf3', false], ['teal, light', '#0f766e', '#f8fafc', false]] as const)('takes the accent color: %s', (_n, accent, background, dark) => {
    expect(frame(RoomCard, { colors: { accent, background }, dark })).toMatch(new RegExp(`^0 0 0 2\\.5px ${accent}, `));
  });
  test('an accent that can hardly be seen on the page: the readable shade of the voice bars', () => {
    const colors = { accent: '#0b3b36', background: '#06121a' };
    const bars = roomColorValues(colors, true)['--ms-room-voice']!;
    expect(bars).not.toBe(colors.accent);
    expect(frame(RoomCard, { colors, dark: true })).toMatch(new RegExp(`^0 0 0 2\\.5px ${bars}, `));
  });
  test.each([
    ['almost the dark background', '#0a1c24', '#06121a', true], ['almost the light background', '#fff3e0', '#fffaf3', false],
    ['a usual brand color, dark', '#0f766e', '#06121a', true], ['a usual brand color, light', '#b45309', '#fffaf3', false],
  ] as const)('can always be seen, 3 to 1 at least: %s', (_n, accent, background, dark) => {
    const color = /2\.5px (#[\da-f]{6})/.exec(frame(RoomCard, { colors: { accent, background }, dark }))![1]!;
    expect(contrast(color, background)).toBeGreaterThanOrEqual(3);
    // The bars beside the name have the same color.
    expect(color).toBe(roomColorValues({ accent, background }, dark)['--ms-room-voice']);
  });
  test.each([['only a background', { background: '#06121a' }], ['no colors', undefined], ['a color that is none', { accent: 'teal' }]] as const)('stays green without an accent: %s', (_n, colors) => {
    expect(frame(RoomCard, { colors, dark: true }).startsWith(`0 0 0 2.5px ${GREEN}, `)).toBe(true);
  });
  test('without config it is what it was, to the letter', () => {
    expect(frame(PlainCard)).toBe(`0 0 0 2.5px ${GREEN}, 0 18px 44px rgba(15, 23, 42, 0.28)`);
    expect(frame(PlainCard, undefined, 0)).toBe('0 18px 44px rgba(15, 23, 42, 0.28), 0 8px 18px rgba(15, 23, 42, 0.16)');
  });
  test('nobody speaks: no frame in the accent color', () => {
    expect(frame(RoomCard, { colors: { accent: '#b45309' }, dark: false }, 0)).not.toContain('#b45309');
  });
});
