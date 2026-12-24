import { computed, defineComponent, h, markRaw, ref, toValue, type Component, type ComputedRef, type MaybeRefOrGetter, type Ref } from 'vue';
import type { HeadlessParameters, ParticipantMediaState, PreJoinError } from 'mediasfu-shared';
import ModernMediasfuGeneric from './ModernMediasfuGeneric.vue';
import AudioGrid from '../../components/displayComponents/AudioGrid.vue';
import { useMediasfuHeadless } from '../../composables/useMediasfuHeadless';
import type { MediasfuHeadless } from '../../composables/useMediasfuHeadless';
import { startOptions, useMergedConfig, useServer } from './roomStart';
import type { RoomStartOptions } from './roomStart';

/** One person, for your own screens. */
export interface RoomPerson extends ParticipantMediaState {
  /** The camera picture, or `null` while it is off. Give it to a `<video>` as `srcObject`. */
  video: MediaStream | null;
}

export interface MediasfuRoomState extends MediasfuHeadless {
  /**
   * Put this anywhere in your screen, once: `<component :is="engine" />`. It is the connection and everybody's sound; it
   * shows nothing. Taking it off the page leaves the call.
   */
  engine: Component;
  /** Everybody in the room, yourself included. */
  people: ComputedRef<RoomPerson[]>;
  /** Why the room could not be created or joined, or `null`. */
  error: Ref<PreJoinError | null>;
  /** True once this person is out of the room. */
  ended: Ref<boolean>;
  /** After an error or after leaving: try again. */
  retry: () => void;
}

export type UseMediasfuRoomOptions = RoomStartOptions & { name: string };

/**
 * The same room for your own screens: no screen of ours, and nothing to connect.
 *
 * @example
 * ```vue
 * <script setup lang="ts">
 * import { useMediasfuRoom } from 'mediasfu-vue';
 * const { engine, people, controls, micOn, error } = useMediasfuRoom({ room: 'p12345678', name: 'ava', server: '/api/mediasfu' });
 * </script>
 *
 * <template>
 *   <component :is="engine" />
 *   <Tile v-for="person in people" :key="person.name" :person="person" />
 *   <button @click="controls.toggleMic()">{{ micOn ? 'Mute' : 'Unmute' }}</button>
 *   <p v-if="error">{{ error.message }}</p>
 * </template>
 * ```
 */
export function useMediasfuRoom(options: MaybeRefOrGetter<UseMediasfuRoomOptions>): MediasfuRoomState {
  const given = () => toValue(options);
  const headless = useMediasfuHeadless();
  const error = ref<PreJoinError | null>(null);
  const ended = ref(false);
  const attempt = ref(0);
  const merged = useMergedConfig(given);
  const functions = useServer(given);

  const retry = () => {
    error.value = null;
    ended.value = false;
    // Nothing of the last call is left on the screen.
    headless.updateSourceParameters({});
    attempt.value += 1;
  };

  const engine = markRaw(defineComponent({
    name: 'MediasfuRoomEngine',
    setup() {
      return () => {
        const mine = attempt.value;
        // The room before this one may still say something while it closes.
        const now = () => mine === attempt.value;
        const { credentials } = given();
        return h('div', {
          'aria-hidden': 'true',
          style: { position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', opacity: 0, pointerEvents: 'none' },
        }, [
          h(ModernMediasfuGeneric as never, {
            key: mine,
            ...functions.value,
            ...(credentials ? { credentials } : {}),
            config: merged.value,
            returnUI: false,
            leaveOnUnmount: true,
            noUIPreJoinOptions: startOptions(given()),
            sourceParameters: headless.sourceParameters,
            updateSourceParameters: (bag: HeadlessParameters) => { if (now()) headless.updateSourceParameters(bag); },
            onMediaChanged: (info: { reasons: string[]; parameters: HeadlessParameters }) => { if (now()) headless.onMediaChanged(info); },
            onPreJoinError: (problem: PreJoinError) => {
              if (!now() || error.value) return;
              error.value = problem;
              given().onError?.(problem);
            },
            onRoomEnded: () => {
              if (!now()) return;
              ended.value = true;
              given().onEnded?.();
            },
          }),
          h(AudioGrid, { componentsToRender: headless.audioComponents.value as never }),
        ]);
      };
    },
  }));

  const people = computed<RoomPerson[]>(() => {
    if (ended.value) return [];
    const videos = headless.remoteVideos.value;
    return headless.participants.value.map((person) => ({
      ...person,
      video: person.isSelf
        ? headless.localVideo.value
        : videos.find((video) => video.producerId === person.videoProducerId || video.name === person.name)?.stream ?? null,
    }));
  });

  return { ...headless, engine, people, error, ended, retry };
}

export default useMediasfuRoom;
