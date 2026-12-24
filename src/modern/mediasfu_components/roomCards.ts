import { h, type FunctionalComponent } from 'vue';
import ModernAudioCard from '../display_components/ModernAudioCard.vue';
import type { ModernAudioCardProps } from '../display_components/ModernAudioCard.vue';
import ModernMiniCard from '../display_components/ModernMiniCard.vue';
import type { ModernMiniCardProps } from '../display_components/ModernMiniCard.vue';
import ModernVideoCard from '../display_components/ModernVideoCard.vue';
import type { ModernVideoCardProps } from '../display_components/ModernVideoCard.vue';

/**
 * The cards of a room with `config`. The stage asks for red voice bars and puts names under the counter of people; here the
 * bars take the accent color and names have their own corner. A room without `config` keeps the cards as they were.
 */
const VOICE = 'var(--ms-room-voice, var(--ms-modern-accent))';

export const RoomAudioCard: FunctionalComponent<ModernAudioCardProps> = (props, { slots }) =>
  h(ModernAudioCard, {
    ...props,
    barColor: VOICE,
    // In the grid the counter of people sits at the top right. The large card has it at the bottom left.
    infoPosition: props.showControls ? 'bottomLeft' : props.infoPosition,
  }, slots);
RoomAudioCard.inheritAttrs = false;

/** The person without a picture: the same round corners as the cards beside it. */
export const RoomMiniCard: FunctionalComponent<ModernMiniCardProps> = (props, { slots }) =>
  h(ModernMiniCard, { ...props, customStyle: { borderRadius: '16px', boxSizing: 'border-box', ...props.customStyle } }, slots);
RoomMiniCard.inheritAttrs = false;

export const RoomVideoCard: FunctionalComponent<ModernVideoCardProps> = (props, { slots }) =>
  // The name stands on the picture, so it is white on a light page, too.
  h(ModernVideoCard, { ...props, barColor: VOICE, textColor: '#ffffff' }, slots);
RoomVideoCard.inheritAttrs = false;
