<!--
/**
 * @fileoverview ScreenAudioPlayer - plays the audio shared with a screen share
 * @component ScreenAudioPlayer
 * @module methods/utils/ScreenAudioPlayer
 *
 * @description
 * Plays audio shared with a screen share. While it plays, it shows an audio card ("<name> · Screen audio") with a
 * waveform, like other audio-only sources; it never marks the sharer as speaking. Clicking the card mutes or unmutes
 * it for this listener only. `audio[data-screen-audio="true"]` (or `setScreenAudioVolume`) sets the listening volume.
 *
 * @example
 * // <ScreenAudioPlayer :stream="stream" remote-producer-id="p1" :consumer="consumer" owner-name="Alice" />
 */
-->
<template>
  <div
    data-screen-audio-player="true"
    :data-producer-id="remoteProducerId"
  >
    <audio
      ref="audioRef"
      autoplay
      playsinline
      data-screen-audio="true"
      :data-producer-id="remoteProducerId"
      style="display: none"
    />
    <component
      :is="resolvedMiniAudioComponent"
      v-if="!hideCard"
      v-bind="cardProps"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch, type Component } from 'vue';
import MiniAudio from '../../../components/displayComponents/MiniAudio.vue';

export interface ScreenAudioPlayerProps {
  /** Stream holding the screen-share audio track. */
  stream: MediaStream | null;
  /** Producer id of the screen-share audio (used to remove the player when the share stops). */
  remoteProducerId: string;
  /** The consumer, used for its audio level (the card shows while sound plays). */
  consumer?: { rtpReceiver?: { getStats: () => Promise<RTCStatsReport> } } | null;
  /** Name of the participant sharing the screen. */
  ownerName?: string;
  /** Listening volume, 0..1 (default 1). */
  volume?: number;
  /** Card component (default MiniAudio, or the app's miniAudioComponent). */
  miniAudioComponent?: Component | null;
  /** Extra props for the card. */
  miniAudioProps?: Record<string, unknown>;
  /** Hide the card entirely (audio still plays). */
  hideCard?: boolean;
}

const props = withDefaults(defineProps<ScreenAudioPlayerProps>(), {
  stream: null,
  consumer: null,
  ownerName: '',
  volume: 1,
  miniAudioComponent: null,
  miniAudioProps: () => ({}),
  hideCard: false,
});

const LEVEL_THRESHOLD = 0.01;

const audioRef = ref<HTMLAudioElement | null>(null);
const active = ref(false);
const muted = ref(false);

const resolvedMiniAudioComponent = computed<Component>(() => props.miniAudioComponent ?? MiniAudio);

const label = computed(
  () => `${props.ownerName ? `${props.ownerName} · ` : ''}Screen audio${muted.value ? ' (muted)' : ''}`,
);

const cardProps = computed(() => {
  const extra = props.miniAudioProps ?? {};
  const extraCardProps = (extra.cardProps as Record<string, unknown> | undefined) ?? {};
  return {
    imageSource: 'https://mediasfu.com/images/logo192.png',
    roundedImage: true,
    customStyle: { backgroundColor: 'gray' },
    barColor: 'white',
    textColor: 'white',
    overlayPosition: 'topRight',
    ...extra,
    name: label.value,
    visible: active.value || muted.value,
    showWaveform: active.value && !muted.value,
    cardProps: {
      role: 'button',
      title: muted.value ? 'Unmute screen audio' : 'Mute screen audio',
      'aria-pressed': muted.value,
      onClick: toggleMuted,
      ...extraCardProps,
    },
  };
});

function toggleMuted() {
  muted.value = !muted.value;
}

// Browsers reject play() before the first user gesture; retry on the next gesture, as MiniAudioPlayer does.
const unlock = () => {
  const audio = audioRef.value;
  if (!audio) return;
  void audio.play().then(removeUnlockListeners).catch(() => {});
};
function removeUnlockListeners() {
  if (typeof document === 'undefined') return;
  document.removeEventListener('pointerdown', unlock, true);
  document.removeEventListener('keydown', unlock, true);
  document.removeEventListener('touchend', unlock, true);
}

const attachStream = () => {
  const audio = audioRef.value;
  if (!audio) return;
  removeUnlockListeners();
  if (audio.srcObject !== props.stream) audio.srcObject = props.stream;
  if (!props.stream) return;
  const playing = audio.play?.();
  if (playing && typeof playing.then === 'function') {
    playing.then(removeUnlockListeners).catch(() => {
      document.addEventListener('pointerdown', unlock, true);
      document.addEventListener('keydown', unlock, true);
      document.addEventListener('touchend', unlock, true);
    });
  }
};

const applyVolume = () => {
  if (audioRef.value) audioRef.value.volume = Math.min(1, Math.max(0, Number.isFinite(props.volume) ? props.volume : 1));
};

// Audio level from the receiver's stats; never fed to the speaking or audio-decibel logic.
let levelTimer: ReturnType<typeof setInterval> | null = null;
const stopLevelPolling = () => {
  if (levelTimer !== null) {
    clearInterval(levelTimer);
    levelTimer = null;
  }
};
const startLevelPolling = () => {
  stopLevelPolling();
  const receiver = props.consumer?.rtpReceiver;
  if (!props.stream || !receiver) return;
  levelTimer = setInterval(() => {
    receiver
      .getStats()
      .then((stats) => {
        let level = 0;
        stats.forEach((report: { type?: string; kind?: string; audioLevel?: number }) => {
          if (report.type === 'inbound-rtp' && report.kind === 'audio' && typeof report.audioLevel === 'number') {
            level = report.audioLevel;
          }
        });
        active.value = level > LEVEL_THRESHOLD;
      })
      .catch(() => {});
  }, 1000);
};

onMounted(() => {
  attachStream();
  applyVolume();
  startLevelPolling();
});

watch(() => props.stream, () => {
  attachStream();
  startLevelPolling();
});
watch(() => props.consumer, startLevelPolling);
watch(() => props.volume, applyVolume);
watch(muted, (value) => {
  if (audioRef.value) audioRef.value.muted = value;
});

onBeforeUnmount(() => {
  stopLevelPolling();
  removeUnlockListeners();
  if (audioRef.value) audioRef.value.srcObject = null;
});

defineExpose({ toggleMuted, muted, active });
</script>
