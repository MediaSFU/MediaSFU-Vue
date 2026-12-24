import { hintOnce } from 'mediasfu-shared';
import type { CreateRoomOnMediaSFUType, JoinRoomOnMediaSFUType } from 'mediasfu-shared';
import { hintMisspeltOptions } from '../../methods/utils/optionHints';
import { isDefiniteRoomAnswer, takeRoomRequestKey } from '../../methods/utils/roomRequestKey';
import type { RoomColors } from '../theme/roomColors';

/** Every button of the room you can hide. */
export const ROOM_PARTS = [
  'microphone',
  'camera',
  'screenShare',
  'leave',
  'people',
  'chat',
  'menu',
  'record',
  'polls',
  'whiteboard',
  'breakoutRooms',
  'translation',
  'invite',
  'devices',
  'display',
  'theme',
  'eventSettings',
  'requests',
  'waiting',
  'coHost',
  'permissions',
  'panelists',
] as const;

export type RoomPart = (typeof ROOM_PARTS)[number];

/** How the room looks and starts. Everything is optional; what you leave out stays as it is. */
export interface RoomConfig {
  /** Address of your logo. Shown before and after the room. */
  logo?: string;
  /** Your colors, as `#rrggbb`. They count for this room only. */
  colors?: RoomColors;
  /** What people see first. They can switch in the menu, unless you hide `theme`. Default `dark`. */
  theme?: 'dark' | 'light';
  /**
   * Buttons to leave out. This hides them; it does not forbid anything. What people may do is decided by your server when
   * it creates the room.
   */
  hide?: readonly RoomPart[];
  /**
   * Turn these on as soon as the person is in the room. The browser still asks for permission. Skipped where the host has
   * to agree first. Default: both off.
   */
  start?: { microphone?: boolean; camera?: boolean };
}

/** `call`, `meeting`, `webinar`, `broadcast` or `audio`: the kind of room, and which buttons it shows. */
export type RoomPreset = 'call' | 'meeting' | 'webinar' | 'broadcast' | 'audio';

export const ROOM_PRESETS: Record<
  RoomPreset,
  { eventType: 'conference' | 'webinar' | 'broadcast'; hide: readonly RoomPart[] }
> = {
  call: {
    eventType: 'conference',
    hide: ['record', 'polls', 'whiteboard', 'breakoutRooms', 'panelists', 'permissions', 'coHost', 'eventSettings'],
  },
  meeting: { eventType: 'conference', hide: [] },
  webinar: { eventType: 'webinar', hide: [] },
  broadcast: { eventType: 'broadcast', hide: [] },
  audio: {
    eventType: 'conference',
    hide: ['camera', 'screenShare', 'whiteboard', 'breakoutRooms', 'panelists', 'permissions'],
  },
};

const CONFIG_NAMES = ['logo', 'colors', 'theme', 'hide', 'start'] as const;

/** For plain JavaScript, where the editor can't point at a wrong name. */
export const checkRoomConfig = (config: RoomConfig | undefined): void => {
  if (!config) return;
  hintMisspeltOptions('config', config, CONFIG_NAMES);
  for (const part of config.hide ?? []) {
    if (!ROOM_PARTS.includes(part)) {
      hintOnce(`hide:${part}`, `config.hide has no part \`${part}\`. The parts are: ${ROOM_PARTS.join(', ')}.`);
    }
  }
  for (const name of ['accent', 'background'] as const) {
    const color = config.colors?.[name];
    if (color && !/^#[\da-f]{6}$/i.test(color)) {
      hintOnce(`color:${name}`, `config.colors.${name} is \`${color}\`. Write it as #rrggbb, for example #0f766e.`);
    }
  }
};

/** Leaves out the buttons whose `part` is hidden. Without anything hidden, the same list comes back. */
export const withoutHidden = <T extends { part?: string }>(buttons: T[], hide: readonly RoomPart[] | undefined): T[] =>
  hide?.length ? buttons.filter((button) => !hide.includes(button.part as RoomPart)) : buttons;

/** Your server's address, or the address with extra headers, for example your own sign-in. */
export type RoomServer =
  | string
  | {
    /** The address before `/create-room` and `/join-room`, for example `/api/mediasfu`. */
    url: string;
    /** Sent with both requests. Give a function when the value changes, as a token does. */
    headers?: Record<string, string> | (() => Record<string, string> | Promise<Record<string, string>>);
    /** As in `fetch`. Use `include` when your server is on another address and needs its cookies. */
    credentials?: RequestCredentials;
  };

type Answer = Awaited<ReturnType<CreateRoomOnMediaSFUType>>;

const refuse = (error: string, status?: number, code?: string): Answer => ({
  success: false,
  data: { error, ...(status ? { status } : {}), ...(code ? { code } : {}) },
});

/**
 * The create and join functions for your own server: the two routes of
 * https://mediasfu.com/docs/usage/secure-backend-proxy/. A create carries an `Idempotency-Key`, the same one when it is
 * repeated after a lost connection, so one press never makes two rooms.
 */
export const roomServerFunctions = (
  server: RoomServer,
): { createMediaSFURoom: CreateRoomOnMediaSFUType; joinMediaSFURoom: JoinRoomOnMediaSFUType } => {
  const { url, headers, credentials } = typeof server === 'string'
    ? { url: server, headers: undefined, credentials: undefined }
    : server;
  const base = url.replace(/\/+$/, '');

  const ask = async (route: 'create-room' | 'join-room', payload: object): Promise<Answer> => {
    const address = `${base}/${route}`;
    try {
      const requestKey = route === 'create-room'
        ? await takeRoomRequestKey({ url: address, apiUserName: '', body: payload as Record<string, unknown>, storage: {
          getItem: async (key) => localStorage.getItem(key),
          setItem: async (key, value) => localStorage.setItem(key, value),
          removeItem: async (key) => localStorage.removeItem(key),
        } })
        : null;
      const response = await fetch(address, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(requestKey ? { 'Idempotency-Key': requestKey.key } : {}),
          ...(typeof headers === 'function' ? await headers() : headers),
        },
        ...(credentials ? { credentials } : {}),
        body: JSON.stringify(payload),
      });
      const body = await response.json().catch(() => null);
      if (body && isDefiniteRoomAnswer(response.status)) await requestKey?.settle();
      if (!body || typeof body !== 'object') {
        return response.status === 404
          ? refuse(`There is no ${address} on your server.`, 404)
          : refuse('Your server did not answer as expected.', response.status);
      }
      // `{ success, data }` as in our guide, or MediaSFU's own answer passed on as it is.
      const data = body.data && typeof body.data === 'object' ? body.data : body;
      if (response.ok && body.success !== false && data.roomName) return { success: true, data };
      return refuse(body.error ?? data.error ?? 'Your server refused the room.', response.status, body.code ?? data.code);
    } catch {
      return refuse('Your server did not answer.');
    }
  };

  return {
    createMediaSFURoom: ({ payload }) => ask('create-room', payload),
    joinMediaSFURoom: ({ payload }) => ask('join-room', payload),
  };
};
