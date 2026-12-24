import { computed, defineComponent, h, onBeforeUnmount, ref, watchEffect, type DefineComponent, type PropType, type VNodeChild } from 'vue';
import type { PreJoinError } from 'mediasfu-shared';
import ModernMediasfuGeneric from './ModernMediasfuGeneric.vue';
import type { ModernMediasfuGenericProps } from './ModernMediasfuGeneric.vue';
import RoomPanel from './RoomPanel.vue';
import ModernPreJoinPage from '../misc_components/ModernPreJoinPage.vue';
import ModernAlertComponent from '../display_components/ModernAlertComponent.vue';
import ModernLoadingModal from '../display_components/ModernLoadingModal.vue';
import { hintMisspeltOptions } from '../../methods/utils/optionHints';
import type { MediasfuUICustomOverrides } from '../../types/ui-overrides';
import type { RoomConfig, RoomPreset, RoomServer } from './roomConfig';
import { presetOf, startOptions, useMergedConfig, useServer } from './roomStart';
import type { RoomStartOptions } from './roomStart';

type Owned =
  | 'credentials' | 'config' | 'returnUI' | 'renderUIExternally' | 'externalUITarget' | 'noUIPreJoinOptions' | 'onPreJoinError'
  | 'onRoomEnded' | 'reloadOnExit' | 'leaveOnUnmount' | 'customPreJoinPage' | 'PrejoinPage' | 'imgSrc' | 'createMediaSFURoom' | 'joinMediaSFURoom';

/** `MediasfuRoom` also takes every other option of `ModernMediasfuGeneric`, such as `uiOverrides`. */
export type MediasfuRoomOptions = RoomStartOptions & Omit<ModernMediasfuGenericProps, Owned>;

const START_NAMES = ['preset', 'room', 'name', 'server', 'credentials', 'newRoom', 'config', 'onError', 'onEnded'] as const;

const Room = defineComponent({
  name: 'MediasfuRoom',
  // What is not ours goes to the room as it was written, so an option nobody set keeps the room's own default.
  inheritAttrs: false,
  props: {
    preset: { type: String as PropType<RoomPreset>, default: undefined },
    room: { type: String, default: undefined },
    name: { type: String, default: undefined },
    server: { type: [String, Object] as PropType<RoomServer>, default: undefined },
    credentials: { type: Object as PropType<RoomStartOptions['credentials']>, default: undefined },
    newRoom: { type: Object as PropType<RoomStartOptions['newRoom']>, default: undefined },
    config: { type: Object as PropType<RoomConfig>, default: undefined },
    onError: { type: Function as PropType<RoomStartOptions['onError']>, default: undefined },
    onEnded: { type: Function as PropType<RoomStartOptions['onEnded']>, default: undefined },
  },
  setup(props, { attrs }) {
    const problem = ref<PreJoinError | null>(null);
    const ended = ref(false);
    const attempt = ref(0);
    const merged = useMergedConfig(() => props);
    const functions = useServer(() => props, 'localLink' in attrs || 'local-link' in attrs);

    const roomOptions = Object.keys((ModernMediasfuGeneric as unknown as { props?: object }).props ?? {});
    hintMisspeltOptions('MediasfuRoom', attrs, [...START_NAMES, ...roomOptions]);

    const again = () => {
      problem.value = null;
      ended.value = false;
      attempt.value += 1;
    };

    // Our page already says what is happening before and after the room, so the general "Loading..." box and the alerts
    // wait for the room.
    const speaks = ref(false);
    const quietly = (name: 'loadingModal' | 'alert', usual: unknown): MediasfuUICustomOverrides => {
      const own = (attrs.uiOverrides ?? attrs['ui-overrides']) as MediasfuUICustomOverrides | undefined;
      if (own?.[name]) return { [name]: own[name] };
      return { [name]: { render: (given: Record<string, unknown>) => (speaks.value ? null : h(usual as never, given)) } };
    };
    const uiOverrides = computed(() => ({
      ...((attrs.uiOverrides ?? attrs['ui-overrides']) as MediasfuUICustomOverrides | undefined),
      ...quietly('loadingModal', ModernLoadingModal),
      ...quietly('alert', ModernAlertComponent),
    }));

    // Our page goes away when the room opens. Which start that was tells the next page that the person comes back from it:
    // such a page must not start a room or join by itself, also when it appears before the end is known.
    let roomOf = -1;

    const FirstPage = defineComponent({
      name: 'MediasfuRoomFirstPage',
      inheritAttrs: false,
      props: ['parameters', 'credentials', 'localLink', 'connectMediaSFU', 'createMediaSFURoom', 'joinMediaSFURoom'],
      setup(page: Record<string, unknown>) {
        const mine = attempt.value;
        const cameBack = roomOf === mine;
        onBeforeUnmount(() => {
          roomOf = mine;
          // The room opened after all.
          problem.value = null;
        });
        watchEffect((onCleanup) => {
          speaks.value = Boolean(props.name) || ended.value || cameBack;
          onCleanup(() => { speaks.value = false; });
        });

        const report = (error: PreJoinError) => {
          // One failure can be reported twice on its way. The person and the app hear of it once.
          if (props.name && problem.value) return;
          props.onError?.(error);
          if (props.name) problem.value = error;
        };

        return (): VNodeChild => {
          const look = { logo: merged.value.logo };
          const failed = problem.value;
          if (ended.value || (cameBack && !failed)) {
            return h(RoomPanel, {
              key: 'left', ...look, title: 'You left the room',
              button: props.name && !props.room ? 'Start a new room' : 'Join again', onPress: again,
            });
          }
          const form = { ...page, onPreJoinError: report } as Record<string, unknown>;
          if (!props.name && !failed) {
            return h(ModernPreJoinPage as never, {
              ...form,
              key: `form-${attempt.value}`,
              returnUI: true,
              plainLogo: Boolean(merged.value.logo),
              prefill: {
                meetingID: props.room,
                eventType: props.preset ? presetOf(props.preset).eventType : undefined,
                ...props.newRoom,
              },
            });
          }
          return [
            failed
              ? h(RoomPanel, {
                key: 'problem', ...look, problem: true,
                title: failed.action === 'create' ? 'The room did not start' : 'You could not join the room',
                text: failed.message.replace(/^Unable to (?:create|join) room[.,]\s*/i, ''),
                button: 'Try again', onPress: again,
              })
              : h(RoomPanel, { key: 'busy', ...look, busy: true, title: props.room ? 'Joining the room' : 'Starting the room' }),
            cameBack
              ? null
              : h(ModernPreJoinPage as never, {
                ...form, key: `start-${attempt.value}`, returnUI: false, noUIPreJoinOptions: startOptions(props),
              }),
          ];
        };
      },
    });

    return () =>
      h(ModernMediasfuGeneric as never, {
        ...attrs,
        ...functions.value,
        // Joining again starts from a clean room: nothing of the last call is left in it.
        key: attempt.value,
        uiOverrides: uiOverrides.value,
        ...(props.credentials ? { credentials: props.credentials } : {}),
        config: merged.value,
        reloadOnExit: false,
        leaveOnUnmount: true,
        PrejoinPage: FirstPage,
        onPreJoinError: (error: PreJoinError) => {
          if (problem.value) return;
          problem.value = error;
          props.onError?.(error);
        },
        onRoomEnded: () => {
          ended.value = true;
          props.onEnded?.();
        },
      });
  },
});

/**
 * A complete room in one line.
 *
 * With `name`, the person goes straight in: into `room`, or into a new one. Without `name`, they see the Create / Join form.
 *
 * @example
 * ```vue
 * <script setup lang="ts">
 * import { MediasfuRoom } from 'mediasfu-vue';
 * import 'mediasfu-vue/dist/mediasfu-vue.css';
 * </script>
 *
 * <template>
 *   <MediasfuRoom preset="call" room="p12345678" name="ava" server="/api/mediasfu" />
 * </template>
 * ```
 *
 * @example
 * ```vue
 * <MediasfuRoom
 *   preset="meeting"
 *   name="ava"
 *   server="/api/mediasfu"
 *   :config="{
 *     logo: '/logo.svg',
 *     colors: { accent: '#0f766e', background: '#06121a' },
 *     hide: ['record', 'polls'],
 *     start: { microphone: true },
 *   }"
 *   @ended="router.push('/thank-you')"
 * />
 * ```
 */
export const MediasfuRoom = Room as unknown as DefineComponent<MediasfuRoomOptions>;

export default MediasfuRoom;
