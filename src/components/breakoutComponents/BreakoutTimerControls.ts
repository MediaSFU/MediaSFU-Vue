// breakout-rooms-v2 (Nov 2026): the server-owned breakout timer on screen. The deadline lives in mediasfu-shared's
// timer store, which breakoutRoomUpdated fills from the server's updates.
import { defineComponent, h, onBeforeUnmount, onMounted, ref, type CSSProperties, type PropType, type Ref } from 'vue';
import {
  BREAKOUT_DURATION_CHOICES,
  BREAKOUT_WARNING_MS,
  breakoutRemainingMs,
  formatBreakoutRemaining,
  subscribeBreakoutTimer,
} from 'mediasfu-shared';

/** Milliseconds left on the breakout timer, ticking once a second; null when no timer runs. */
export function useBreakoutCountdown(): Ref<number | null> {
  const remaining = ref<number | null>(breakoutRemainingMs());
  let unsubscribe: (() => void) | null = null;
  let interval: ReturnType<typeof setInterval> | null = null;
  const tick = () => { remaining.value = breakoutRemainingMs(); };
  onMounted(() => {
    unsubscribe = subscribeBreakoutTimer(tick);
    interval = setInterval(tick, 1000);
    tick();
  });
  onBeforeUnmount(() => {
    unsubscribe?.();
    if (interval) clearInterval(interval);
  });
  return remaining;
}

/** Time left, e.g. "4:05". Renders nothing when no timer runs; red in the last minute. */
export const BreakoutCountdown = defineComponent({
  name: 'BreakoutCountdown',
  props: {
    prefix: { type: String, default: '' },
    style: { type: Object as PropType<CSSProperties>, default: undefined },
  },
  setup(props) {
    const remaining = useBreakoutCountdown();
    return () => {
      if (remaining.value === null) return null;
      const warning = remaining.value <= BREAKOUT_WARNING_MS;
      return h('span', {
        role: 'timer',
        'aria-live': warning ? 'polite' : 'off',
        'data-warning': warning ? 'true' : undefined,
        style: {
          fontVariantNumeric: 'tabular-nums',
          fontWeight: warning ? 700 : undefined,
          color: warning ? '#d64545' : undefined,
          ...(props.style || {}),
        },
      }, `${props.prefix ? `${props.prefix} ` : ''}${formatBreakoutRemaining(remaining.value)}`);
    };
  },
});

/** The host's timer controls: a length before starting; while running, the time left and +5 min. */
export const BreakoutTimerControls = defineComponent({
  name: 'BreakoutTimerControls',
  props: {
    /** Breakout rooms are running (time left and +5 min) or not yet (the timer length). */
    running: { type: Boolean, required: true },
    durationSeconds: { type: Number, required: true },
    selectClass: { type: String, default: '' },
    buttonClass: { type: String, default: '' },
    style: { type: Object as PropType<CSSProperties>, default: undefined },
  },
  emits: {
    'update:durationSeconds': (seconds: number) => typeof seconds === 'number',
    extend: (addSeconds: number) => typeof addSeconds === 'number',
  },
  setup(props, { emit }) {
    const remaining = useBreakoutCountdown();
    return () => h('div', {
      style: { display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', margin: '8px 0', ...(props.style || {}) },
    }, !props.running
      ? [
          h('label', { for: 'breakoutDuration' }, 'Timer:'),
          h('select', {
            id: 'breakoutDuration',
            class: props.selectClass || undefined,
            value: props.durationSeconds,
            onChange: (e: Event) => emit('update:durationSeconds', Number((e.target as HTMLSelectElement).value)),
          }, BREAKOUT_DURATION_CHOICES.map((c) => h('option', { key: c.seconds, value: c.seconds, selected: c.seconds === props.durationSeconds }, c.label))),
        ]
      : [
          remaining.value === null ? h('span', 'No timer') : h(BreakoutCountdown, { prefix: 'Ends in' }),
          h('button', { type: 'button', class: props.buttonClass || undefined, onClick: () => emit('extend', 300) }, '+5 min'),
        ]);
  },
});

export default BreakoutTimerControls;
