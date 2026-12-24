import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { ROOM_PARTS, ROOM_PRESETS, roomServerFunctions, withoutHidden } from '../../src/modern/mediasfu_components/roomConfig';
import { roomColorValues } from '../../src/modern/theme/roomColors';

const answers: Array<() => unknown> = [];
const asked: Array<{ url: string; init: any }> = [];
const reply = (status: number, body: unknown) => () => ({ ok: status < 300, status, json: async () => body });
beforeEach(() => {
  answers.length = 0; asked.length = 0;
  // Node's own localStorage can't store anything, and stands in front of the one of the page.
  const kept = new Map<string, string>();
  vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => kept.set(k, v), removeItem: (k: string) => kept.delete(k) });
  vi.stubGlobal('fetch', async (url: string, init: any) => { asked.push({ url, init }); return answers.shift()!(); });
});

describe('roomServerFunctions', () => {
  const payload = { action: 'create', userName: 'ava', duration: 60, capacity: 10, eventType: 'conference' } as never;
  const ask = (functions = roomServerFunctions('/api/mediasfu/')) => functions.createMediaSFURoom({ payload, apiUserName: 'never', apiKey: 'sent' });

  test('calls the two routes of the guide and never sends a key', async () => {
    answers.push(reply(200, { success: true, data: { roomName: 'p1' } }), reply(200, { success: true, data: { roomName: 'p1' } }));
    const functions = roomServerFunctions('/api/mediasfu/');
    expect(await ask(functions)).toEqual({ success: true, data: { roomName: 'p1' } });
    await functions.joinMediaSFURoom({ payload: { action: 'join', meetingID: 'p1', userName: 'ben' }, apiUserName: 'never', apiKey: 'sent' } as never);
    expect(asked.map((a) => a.url)).toEqual(['/api/mediasfu/create-room', '/api/mediasfu/join-room']);
    expect(JSON.stringify(asked)).not.toMatch(/never|"sent"|Authorization/);
    expect(asked[0]!.init.headers['Idempotency-Key']).toBeTruthy();
    expect(asked[1]!.init.headers['Idempotency-Key']).toBeUndefined();
  });

  test('a lost answer: the same key again, so ONE room; then a new key', async () => {
    const lost = () => { throw new TypeError('Failed to fetch'); };
    answers.push(lost, reply(502, null), reply(200, { success: true, data: { roomName: 'p1' } }), reply(200, { success: true, data: { roomName: 'p2' } }));
    expect((await ask()).data).toEqual({ error: 'Your server did not answer.' });
    expect((await ask()).data).toEqual({ error: 'Your server did not answer as expected.', status: 502 });
    expect((await ask()).success).toBe(true);
    await ask();
    const keys = asked.map((a) => a.init.headers['Idempotency-Key']);
    expect(new Set(keys.slice(0, 3)).size).toBe(1);
    expect(keys[3]).not.toBe(keys[0]);
  });

  test("takes MediaSFU's own answer too, and says what went wrong", async () => {
    answers.push(reply(201, { roomName: 'p9', secret: 's' }), reply(402, { success: false, error: 'No credit', code: 'SIGN_CREDITS_REQUIRED' }), reply(404, null), reply(403, {}));
    expect(await ask()).toEqual({ success: true, data: { roomName: 'p9', secret: 's' } });
    expect((await ask()).data).toEqual({ error: 'No credit', status: 402, code: 'SIGN_CREDITS_REQUIRED' });
    expect((await ask()).data).toEqual({ error: 'There is no /api/mediasfu/create-room on your server.', status: 404 });
    expect((await ask()).data).toEqual({ error: 'Your server refused the room.', status: 403 });
  });

  test('a sign-in token is read at the time of each request', async () => {
    let token = 'one';
    const functions = roomServerFunctions({ url: '/api', headers: () => ({ Authorization: `Bearer ${token}` }), credentials: 'include' });
    answers.push(reply(400, { error: 'x' }), reply(400, { error: 'x' }));
    await ask(functions); token = 'two'; await ask(functions);
    expect(asked.map((a) => a.init.headers.Authorization)).toEqual(['Bearer one', 'Bearer two']);
    expect(asked[0]!.init.credentials).toBe('include');
  });
});

describe('colors', () => {
  const contrast = (a: string, b: string) => {
    const light = (c: string) => { const [r, g, bl] = [1, 3, 5].map((i) => { const v = parseInt(c.slice(i, i + 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }) as [number, number, number]; return 0.2126 * r + 0.7152 * g + 0.0722 * bl; };
    const [x, y] = [light(a), light(b)].sort((p, q) => q - p) as [number, number];
    return (x + 0.05) / (y + 0.05);
  };

  test('go in as given, and no indigo is mixed in', () => {
    const values = roomColorValues({ accent: '#0f766e', background: '#06121a' }, true);
    expect(values['--ms-modern-brand-primary']).toBe('#0f766e');
    expect(values['--ms-modern-page-background']).toBe('#06121a');
    expect(JSON.stringify(values)).not.toMatch(/6366f1|818cf8|3b82f6|99, 102, 241/i);
    expect(JSON.stringify(values)).not.toMatch(/NaN|undefined/);
  });

  test('a light background counts for the light theme only, a dark one for the dark theme only', () => {
    expect(roomColorValues({ background: '#fffaf3' }, false)['--ms-modern-page-background']).toBe('#fffaf3');
    expect(roomColorValues({ background: '#fffaf3' }, true)).toEqual(roomColorValues({}, true));
    expect(roomColorValues({ background: '#06121a' }, false)).toEqual(roomColorValues({}, false));
  });

  test('a color that is none changes nothing', () => {
    expect(roomColorValues({ accent: 'teal', background: '#fff' }, true)).toEqual(roomColorValues(undefined, true));
  });

  test.each(['#0f766e', '#b45309', '#facc15', '#1d4ed8', '#f9a8d4', '#111827'])('text on and in %s is readable', (accent) => {
    for (const [dark, page] of [[true, '#06121a'], [false, '#fffaf3']] as const) {
      const values = roomColorValues({ accent, background: page }, dark);
      expect(contrast(values['--ms-room-accent-text']!, page)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(values['--ms-room-on-accent']!, accent)).toBeGreaterThanOrEqual(3.5);
    }
  });
});

describe('hidden parts', () => {
  test('only the named buttons go, and nothing hidden gives the same list', () => {
    const buttons = [{ part: 'camera' }, { part: 'chat' }, {}];
    expect(withoutHidden(buttons, ['camera'])).toEqual([{ part: 'chat' }, {}]);
    expect(withoutHidden(buttons, undefined)).toBe(buttons);
    expect(withoutHidden(buttons, [])).toBe(buttons);
    for (const preset of Object.values(ROOM_PRESETS)) preset.hide.forEach((part) => expect(ROOM_PARTS).toContain(part));
  });

  test('every part names a button of the room, and every named button is a part', () => {
    const source = readFileSync('src/components/mediasfuComponents/MediasfuGeneric.vue', 'utf8');
    const used = new Set([...source.matchAll(/^\s+part: '(\w+)'/gm)].map((m) => m[1]));
    expect([...used].sort()).toEqual([...ROOM_PARTS].sort());
  });
});
