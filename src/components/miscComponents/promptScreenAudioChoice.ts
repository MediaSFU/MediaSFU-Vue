import { createApp, h, type Component } from 'vue';
import type { ScreenAudioChoice } from 'mediasfu-shared';
import ScreenAudioPrompt, { type ScreenAudioPromptProps } from './ScreenAudioPrompt.vue';

export interface PromptScreenAudioChoiceOptions extends ScreenAudioPromptProps {
  /** Replace the default dialog. It receives the same props and must emit `choose` with `audio`, `video` or `null`. */
  promptComponent?: Component;
}

/**
 * Shows the "Share audio too?" choice and resolves with the answer: `audio`, `video` (screen only) or `null`
 * (cancelled). Call it from the click that starts the screen share, so the dialog's own click can start
 * `getDisplayMedia`.
 *
 * @example
 * ```ts
 * const choice = await promptScreenAudioChoice({ isDarkMode: true });
 * ```
 */
export const promptScreenAudioChoice = (
  options: PromptScreenAudioChoiceOptions = {},
): Promise<ScreenAudioChoice> =>
  new Promise((resolve) => {
    if (typeof document === 'undefined') {
      resolve('video');
      return;
    }
    const { promptComponent = ScreenAudioPrompt, ...props } = options;
    const host = document.createElement('div');
    host.setAttribute('data-screen-audio-prompt-root', 'true');
    document.body.appendChild(host);

    let settled = false;
    const app = createApp({
      render: () => h(promptComponent, { ...props, onChoose: finish }),
    });
    function finish(choice: ScreenAudioChoice) {
      if (settled) return;
      settled = true;
      resolve(choice ?? null);
      setTimeout(() => {
        app.unmount();
        host.remove();
      }, 0);
    }
    app.mount(host);
  });

export default promptScreenAudioChoice;
