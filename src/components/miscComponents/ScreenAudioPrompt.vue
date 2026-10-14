<!--
/**
 * @fileoverview ScreenAudioPrompt - "Share audio too?" choice shown before a screen share
 * @component ScreenAudioPrompt
 * @module components/miscComponents/ScreenAudioPrompt
 *
 * @description
 * Asks whether a screen share should include the audio of the shared tab or screen. The browser's own picker opens
 * after the choice, so the user still decides what to share there. Emits `choose` once with `audio`, `video`
 * (screen only) or `null` (cancelled). Esc and a click on the backdrop cancel.
 *
 * Usually shown through `promptScreenAudioChoice()`, which the room components pass to the screen-share flow when
 * the media server supports screen audio and the browser can capture it (Chromium desktop).
 *
 * @example
 * // <ScreenAudioPrompt :is-dark-mode="true" @choose="(choice) => console.log(choice)" />
 */
-->
<template>
  <div
    data-screen-audio-prompt="true"
    :style="scrimStyle"
    @click.self="choose(null)"
  >
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="mediasfu-screen-audio-title"
      aria-describedby="mediasfu-screen-audio-message"
      :style="panelStyle"
    >
      <button
        type="button"
        data-close="true"
        :aria-label="cancelLabel"
        :style="closeButtonStyle"
        @click="choose(null)"
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M6 6l12 12M18 6 6 18"
            :stroke="colors.muted"
            stroke-width="2"
            stroke-linecap="round"
          />
        </svg>
      </button>

      <h2
        id="mediasfu-screen-audio-title"
        :style="titleStyle"
      >
        {{ title }}
      </h2>
      <p
        id="mediasfu-screen-audio-message"
        :style="messageStyle"
      >
        {{ message }}
      </p>

      <div :style="{ display: 'grid', gap: '10px' }">
        <button
          ref="primaryRef"
          type="button"
          data-choice="audio"
          :style="tileStyle('audio')"
          @mouseenter="hovered = 'audio'"
          @mouseleave="hovered = null"
          @click="choose('audio')"
        >
          <span :style="iconWellStyle('audio')">
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4Z"
                :fill="dark ? '#042f2e' : '#ffffff'"
              />
              <path
                d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"
                :stroke="dark ? '#042f2e' : '#ffffff'"
                stroke-width="1.8"
                stroke-linecap="round"
              />
            </svg>
          </span>
          <span :style="{ display: 'grid', gap: '2px', minWidth: 0 }">
            <span :style="{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '15px', fontWeight: 650 }">
              {{ shareWithAudioLabel }}
              <span
                v-if="recommendedLabel"
                :style="badgeStyle"
              >{{ recommendedLabel }}</span>
            </span>
            <span :style="{ fontSize: '13px', color: colors.muted }">{{ shareWithAudioHint }}</span>
          </span>
        </button>

        <button
          type="button"
          data-choice="video"
          :style="tileStyle('video')"
          @mouseenter="hovered = 'video'"
          @mouseleave="hovered = null"
          @click="choose('video')"
        >
          <span :style="iconWellStyle('video')">
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
            >
              <rect
                x="3"
                y="4.5"
                width="18"
                height="12"
                rx="2"
                :stroke="colors.icon"
                stroke-width="1.8"
              />
              <path
                d="M9 20h6M12 16.5V20"
                :stroke="colors.icon"
                stroke-width="1.8"
                stroke-linecap="round"
              />
            </svg>
          </span>
          <span :style="{ display: 'grid', gap: '2px', minWidth: 0 }">
            <span :style="{ fontSize: '15px', fontWeight: 650 }">{{ shareScreenOnlyLabel }}</span>
            <span :style="{ fontSize: '13px', color: colors.muted }">{{ shareScreenOnlyHint }}</span>
          </span>
        </button>
      </div>

      <div :style="footerStyle">
        <span :style="{ fontSize: '12px', lineHeight: 1.4, color: colors.muted }">{{ footnote }}</span>
        <button
          type="button"
          data-choice="cancel"
          :style="cancelButtonStyle"
          @click="choose(null)"
        >
          {{ cancelLabel }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, type CSSProperties } from 'vue';
import type { ScreenAudioChoice } from 'mediasfu-shared';

export interface ScreenAudioPromptProps {
  /** Dark styling (default: follows the system colour scheme). */
  isDarkMode?: boolean;
  title?: string;
  message?: string;
  shareWithAudioLabel?: string;
  shareWithAudioHint?: string;
  shareScreenOnlyLabel?: string;
  shareScreenOnlyHint?: string;
  cancelLabel?: string;
  /** Small note under the choices (e.g. where the browser's own audio switch is). */
  footnote?: string;
  /** Badge on the audio choice; empty string hides it. */
  recommendedLabel?: string;
}

const props = withDefaults(defineProps<ScreenAudioPromptProps>(), {
  isDarkMode: undefined,
  title: 'Share audio too?',
  message: 'Include the sound from what you share, such as a video or music.',
  shareWithAudioLabel: 'Screen + audio',
  shareWithAudioHint: 'Everyone hears the tab or screen you share',
  shareScreenOnlyLabel: 'Screen only',
  shareScreenOnlyHint: 'Share the picture without its sound',
  cancelLabel: 'Cancel',
  footnote: 'Your browser asks what to share next. For a tab, keep “Share tab audio” on.',
  recommendedLabel: 'Recommended',
});

const emit = defineEmits<{
  (e: 'choose', choice: ScreenAudioChoice): void;
}>();

const primaryRef = ref<HTMLButtonElement | null>(null);
const hovered = ref<'audio' | 'video' | null>(null);
let chosen = false;

const prefersDark = () =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-color-scheme: dark)').matches;

const dark = computed(() => props.isDarkMode ?? prefersDark());

// Slate surfaces and a teal accent (the Modern UI's neutral palette).
const colors = computed(() =>
  dark.value
    ? {
        scrim: 'rgba(2, 6, 23, 0.62)', panel: 'rgba(15, 23, 42, 0.94)', border: 'rgba(148, 163, 184, 0.18)',
        text: '#f1f5f9', muted: '#94a3b8', tile: 'rgba(30, 41, 59, 0.75)', tileBorder: 'rgba(148, 163, 184, 0.16)',
        accent: '#2dd4bf', accentSoft: 'rgba(45, 212, 191, 0.14)', accentLine: 'rgba(45, 212, 191, 0.55)',
        icon: '#cbd5e1', shadow: '0 24px 64px rgba(0, 0, 0, 0.55)',
      }
    : {
        scrim: 'rgba(15, 23, 42, 0.38)', panel: 'rgba(255, 255, 255, 0.97)', border: 'rgba(15, 23, 42, 0.08)',
        text: '#0f172a', muted: '#64748b', tile: '#f8fafc', tileBorder: 'rgba(15, 23, 42, 0.08)',
        accent: '#0d9488', accentSoft: 'rgba(13, 148, 136, 0.09)', accentLine: 'rgba(13, 148, 136, 0.5)',
        icon: '#475569', shadow: '0 24px 64px rgba(15, 23, 42, 0.22)',
      },
);

const STYLE_ID = 'mediasfu-screen-audio-prompt-style';
const KEYFRAMES = `
@keyframes mediasfuSapFade { from { opacity: 0 } to { opacity: 1 } }
@keyframes mediasfuSapRise { from { opacity: 0; transform: translateY(12px) scale(.97) } to { opacity: 1; transform: none } }
[data-screen-audio-prompt="true"] [data-choice]:focus-visible,
[data-screen-audio-prompt="true"] button:focus-visible { outline: 2px solid var(--sap-accent); outline-offset: 2px }
@media (prefers-reduced-motion: reduce) {
  [data-screen-audio-prompt="true"], [data-screen-audio-prompt="true"] [role="dialog"] { animation: none !important }
}`;

const ensureKeyframes = () => {
  if (typeof document === 'undefined' || document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = KEYFRAMES;
  document.head.appendChild(style);
};

const choose = (choice: ScreenAudioChoice) => {
  if (chosen) return;
  chosen = true;
  emit('choose', choice);
};

const onKeydown = (event: KeyboardEvent) => {
  if (event.key === 'Escape') choose(null);
};

onMounted(() => {
  ensureKeyframes();
  primaryRef.value?.focus();
  document.addEventListener('keydown', onKeydown);
});

onBeforeUnmount(() => {
  document.removeEventListener('keydown', onKeydown);
});

const scrimStyle = computed<CSSProperties>(() => ({
  position: 'fixed',
  inset: 0,
  zIndex: 2147483000,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  padding: '16px',
  background: colors.value.scrim,
  backdropFilter: 'blur(6px)',
  WebkitBackdropFilter: 'blur(6px)',
  animation: 'mediasfuSapFade .18s ease-out',
  ['--sap-accent' as string]: colors.value.accent,
}));

const panelStyle = computed<CSSProperties>(() => ({
  position: 'relative',
  width: '100%',
  maxWidth: '400px',
  borderRadius: '20px',
  padding: '22px 20px 18px',
  background: colors.value.panel,
  color: colors.value.text,
  border: `1px solid ${colors.value.border}`,
  boxShadow: colors.value.shadow,
  backdropFilter: 'blur(18px) saturate(140%)',
  WebkitBackdropFilter: 'blur(18px) saturate(140%)',
  fontFamily: 'inherit',
  animation: 'mediasfuSapRise .22s cubic-bezier(.2,.8,.2,1)',
}));

const closeButtonStyle: CSSProperties = {
  position: 'absolute', top: '12px', right: '12px', width: '32px', height: '32px', borderRadius: '10px',
  border: 'none', background: 'transparent', display: 'grid', placeItems: 'center', cursor: 'pointer',
};

const titleStyle: CSSProperties = {
  margin: '0 36px 6px 2px', fontSize: '18px', fontWeight: 700, letterSpacing: '-0.01em',
};

const messageStyle = computed<CSSProperties>(() => ({
  margin: '0 0 16px 2px', fontSize: '14px', lineHeight: 1.5, color: colors.value.muted,
}));

const tileStyle = (choice: 'audio' | 'video'): CSSProperties => {
  const featured = choice === 'audio';
  const active = hovered.value === choice;
  const c = colors.value;
  return {
    display: 'flex',
    alignItems: 'center',
    gap: '14px',
    width: '100%',
    textAlign: 'left',
    padding: '14px 16px',
    borderRadius: '14px',
    cursor: 'pointer',
    font: 'inherit',
    color: c.text,
    background: featured || active ? c.accentSoft : c.tile,
    border: `1px solid ${featured || active ? c.accentLine : c.tileBorder}`,
    boxShadow: active ? `0 0 0 3px ${c.accentSoft}` : 'none',
    transform: active ? 'translateY(-1px)' : 'none',
    transition: 'background .15s ease, border-color .15s ease, box-shadow .15s ease, transform .15s ease',
  };
};

const iconWellStyle = (choice: 'audio' | 'video'): CSSProperties => ({
  flex: '0 0 auto',
  width: '42px',
  height: '42px',
  borderRadius: '12px',
  display: 'grid',
  placeItems: 'center',
  background: choice === 'audio' ? colors.value.accent : colors.value.tile,
  border: choice === 'audio' ? 'none' : `1px solid ${colors.value.tileBorder}`,
});

const badgeStyle = computed<CSSProperties>(() => ({
  fontSize: '11px', fontWeight: 600, padding: '2px 8px', borderRadius: '999px',
  color: colors.value.accent, background: colors.value.accentSoft, border: `1px solid ${colors.value.accentLine}`,
}));

const footerStyle: CSSProperties = {
  display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', marginTop: '14px',
};

const cancelButtonStyle = computed<CSSProperties>(() => ({
  flex: '0 0 auto', padding: '8px 12px', borderRadius: '10px', border: 'none', background: 'transparent',
  color: colors.value.muted, fontSize: '14px', fontWeight: 600, cursor: 'pointer',
}));
</script>
