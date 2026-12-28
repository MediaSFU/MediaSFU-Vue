// A speaker's own voice is muted only while this listener hears a translated voice in its place.
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import MiniAudioPlayer from '../../src/methods/utils/MiniAudioPlayer/MiniAudioPlayer.vue';

let page: ReturnType<typeof mount> | undefined;
beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(async () => {});
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
});
afterEach(() => { page?.unmount(); vi.useRealTimers(); vi.restoreAllMocks(); });

const sound = (producerId: string): any => ({ producerId, consumer: { kind: 'audio', paused: false, closed: false, rtpReceiver: { getStats: async () => new Map() } } });
/** Ama speaks and her translation is on. `voice`: her French voice has arrived. */
const room = (voice: boolean) => {
  const live: any = {
    participants: [{ id: 'ama-id', name: 'Ama', audioID: 'ama-own', muted: false, videoID: '', islevel: '1' }], member: 'Me', islevel: '1', eventType: 'conference', meetingDisplayType: 'media',
    consumerTransports: [sound('ama-own'), ...(voice ? [sound('ama-fr')] : [])],
    speakerTranslationStates: new Map([['ama-id', { speakerId: 'ama-id', speakerName: 'Ama', originalProducerId: 'ama-own', enabled: true, outputLanguage: 'fr' }]]),
    translationProducerMap: voice ? { 'ama-own': { fr: 'ama-fr' } } : {}, activeTranslationProducerIds: new Set(voice ? ['ama-fr'] : []),
    listenerTranslationPreferences: { perSpeaker: new Map(), globalLanguage: null }, listenerTranslationOverrides: new Map(),
    breakOutRoomStarted: false, breakOutRoomEnded: false, limitedBreakRoom: [], shared: false, shareScreenStarted: false, dispActiveNames: [], adminNameStream: '', activeSounds: [], autoWave: true,
    paginatedStreams: [[]], currentUserPage: 0, audioDecibels: [], updateActiveSounds() {}, updateParticipantAudioDecibels() {}, reUpdateInter: async () => {},
  };
  live.getUpdatedAllParams = () => live;
  page = mount(MiniAudioPlayer as any, { props: { stream: null, remoteProducerId: 'ama-own', consumer: live.consumerTransports[0].consumer, parameters: live } as any });
  /** The player looks again every two seconds. */
  const muted = async () => { await vi.advanceTimersByTimeAsync(2200); return page!.find('audio').element.muted; };
  return { live, voice: live.consumerTransports[1]?.consumer, muted, begin: () => page!.setProps({ stream: { getTracks: () => [], getAudioTracks: () => [] } } as any) };
};

test('captions only: no translated voice comes, so the speaker is heard in their own', async () => {
  const r = room(false); await r.begin();
  expect(await r.muted()).toBe(false);
});

test('the translated voice plays: the original is muted', async () => {
  const r = room(true); await r.begin();
  expect(await r.muted()).toBe(true);
});

test('a translated voice that is paused or gone replaces nothing', async () => {
  const r = room(true); await r.begin();
  expect(await r.muted()).toBe(true);
  r.voice.paused = true;
  expect(await r.muted()).toBe(false);
  Object.assign(r.voice, { paused: false, closed: true });
  expect(await r.muted()).toBe(false);
});

test('I chose the original: it stays, also while a voice is open', async () => {
  const r = room(true); r.live.listenerTranslationPreferences.perSpeaker.set('ama-id', { speakerId: 'ama-id', wantOriginal: true, language: null }); await r.begin();
  expect(await r.muted()).toBe(false);
});

test('the speaker turns translation off: the original comes back', async () => {
  const r = room(true); await r.begin();
  expect(await r.muted()).toBe(true);
  r.voice.closed = true; r.live.consumerTransports.splice(1); r.live.speakerTranslationStates.clear(); r.live.translationProducerMap = {}; r.live.activeTranslationProducerIds.clear();
  expect(await r.muted()).toBe(false);
});
