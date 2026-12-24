// The room tests mount real components, so they need tools that the package itself does not:
//   npm i --no-save vitest@3 @vue/test-utils jsdom
//   npx vitest run -c tests/room/vitest.config.mjs
import vue from '@vitejs/plugin-vue';

export default {
  plugins: [vue()],
  test: { root: '.', environment: 'jsdom', include: ['tests/room/*.test.ts'], css: false, maxWorkers: 2, testTimeout: 15000 },
};
