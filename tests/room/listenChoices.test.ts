import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, test, vi } from 'vitest';
import TranslationSettingsModal from '../../src/components/translationComponents/TranslationSettingsModal.vue';
import ModernTranslationSettingsModal from '../../src/modern/modal_components/ModernTranslationSettingsModal.vue';

// The listening half of the translation settings: from one language for everyone to single speakers.
let page: ReturnType<typeof mount> | undefined;
afterEach(() => { page?.unmount(); document.body.innerHTML = ''; });

const open = async (Window: any, answer: Record<string, unknown> = { success: true }) => {
  const sent: string[] = [];
  const alerts: string[] = [];
  const everyone = vi.fn();
  const close = vi.fn();
  const socket = { id: 'me', connected: true, on: () => {}, off: () => {}, emit: (event: string, data: any, ack?: (a: unknown) => void) => {
    if (/Listen|subscribe/.test(event)) sent.push(`${event.replace('translation:', '')} ${data.speakerId ?? 'everyone'} ${data.language}`);
    if (event === 'translation:setDefaultListenLanguage') setTimeout(() => ack?.(answer), 5);
  } };
  const parameters: any = {
    translationConfig: { supportTranslation: true, spokenLanguageMode: 'any', listenLanguageMode: 'any' }, member: 'ava', islevel: '1',
    participants: [{ id: 'bob', name: 'bob' }], mySpokenLanguage: 'en', mySpokenLanguageEnabled: false, myDefaultOutputLanguage: null,
    myDefaultListenLanguage: 'es', listenPreferences: new Map([['bob', 'es']]), availableTranslationChannels: new Map(), socket, roomName: 'r',
    showAlert: ({ message }: { message: string }) => alerts.push(message), updateMyDefaultListenLanguage: everyone, updateListenPreferences: vi.fn(),
  };
  parameters.getUpdatedAllParams = () => parameters;
  page = mount(Window, { attachTo: document.body, props: {
    isTranslationSettingsModalVisible: true, onTranslationSettingsClose: close, onClose: close, parameters } as any });
  await flushPromises();
  const press = async (words: RegExp) => {
    const button = [...document.querySelectorAll('button')].find((one) => words.test(one.textContent ?? ''));
    if (!button) throw new Error(`no button ${words}: ${[...document.querySelectorAll('button')].map((one) => one.textContent?.trim()).join(' | ')}`);
    button.click(); await flushPromises();
  };
  return { sent, alerts, everyone, close, press };
};

describe.each([['classic', TranslationSettingsModal], ['modern', ModernTranslationSettingsModal]] as [string, any][])('%s window', (_, Window) => {
  const toSingle = async (w: Awaited<ReturnType<typeof open>>) => {
    if (Window === ModernTranslationSettingsModal) await w.press(/listen/i);
    await w.press(/per.speaker/i);
    await w.press(/^\s*apply/i);
  };
  test('to single speakers: everyone goes off first, and the choices go out after the yes', async () => {
    const w = await open(Window);
    await toSingle(w);
    expect(w.sent).toEqual(['setDefaultListenLanguage everyone null']);
    await vi.waitFor(() => expect(w.everyone).toHaveBeenCalledWith(null));
    expect(w.sent).toEqual(['setDefaultListenLanguage everyone null', 'subscribe bob es']);
  });
  test('refused: nothing changes, the window stays open and says how long to wait', async () => {
    const w = await open(Window, { success: false, remainingSeconds: 12 });
    await toSingle(w);
    await vi.waitFor(() => expect(w.alerts).toEqual(['Please wait 12 seconds before changing listen language']));
    expect(w.sent).toEqual(['setDefaultListenLanguage everyone null']);
    expect(w.everyone).not.toHaveBeenCalled();
    expect(w.close).not.toHaveBeenCalled();
  });
});
