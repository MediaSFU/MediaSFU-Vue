<template>
  <div
    class="ms-room-panel"
    :role="problem ? 'alert' : 'status'"
  >
    <div class="ms-room-panel__content">
      <img
        v-if="logo"
        class="ms-room-panel__logo"
        :src="logo"
        alt=""
      >
      <span
        v-if="busy"
        class="ms-room-panel__turning"
        aria-hidden="true"
      />
      <div class="ms-room-panel__title">
        {{ title }}
      </div>
      <div
        v-if="text"
        class="ms-room-panel__text"
      >
        {{ text }}
      </div>
      <button
        v-if="button"
        type="button"
        class="ms-room-panel__button"
        @click="emit('press')"
      >
        {{ button }}
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
/** What a person sees before and after the room: starting, joining, refused, left. */
defineProps<{
  logo?: string;
  title: string;
  text?: string;
  busy?: boolean;
  problem?: boolean;
  button?: string;
}>();
const emit = defineEmits<{ (e: 'press'): void }>();
</script>

<style scoped>
.ms-room-panel {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  box-sizing: border-box;
  overflow-y: auto;
  background:
    radial-gradient(120% 90% at 50% 0%, rgba(var(--ms-room-primary, 99, 102, 241), 0.2) 0%, transparent 60%),
    var(--ms-modern-page-background);
  color: var(--ms-modern-text-primary);
  font-family: var(--ms-modern-font-family);
  text-align: center;
}

.ms-room-panel__content {
  max-width: 380px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
}

.ms-room-panel__logo {
  max-width: 200px;
  max-height: 56px;
  margin-bottom: 6px;
  object-fit: contain;
}

.ms-room-panel__turning {
  width: 34px;
  height: 34px;
  box-sizing: border-box;
  border: 3px solid rgba(var(--ms-room-primary, 99, 102, 241), 0.25);
  border-top-color: var(--ms-room-accent-text, #818cf8);
  border-radius: 50%;
  animation: ms-room-panel-turn 0.9s linear infinite;
}

.ms-room-panel__title {
  font-size: 20px;
  font-weight: 600;
  line-height: 1.3;
}

.ms-room-panel__text {
  color: var(--ms-modern-text-secondary);
  font-size: 15px;
  line-height: 1.5;
  overflow-wrap: anywhere;
}

.ms-room-panel__button {
  min-height: 44px;
  margin-top: 8px;
  padding: 0 22px;
  border: none;
  border-radius: 12px;
  background: var(--ms-modern-brand-primary);
  color: var(--ms-room-on-accent, #ffffff);
  font: 600 15px/1.2 var(--ms-modern-font-family);
  cursor: pointer;
}

.ms-room-panel__button:hover {
  filter: brightness(1.08);
}

.ms-room-panel__button:focus-visible {
  outline: 2px solid var(--ms-modern-text-primary);
  outline-offset: 3px;
}

@keyframes ms-room-panel-turn {
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .ms-room-panel__turning {
    animation-duration: 4s;
  }
}
</style>
