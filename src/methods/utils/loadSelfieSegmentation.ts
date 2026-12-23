import type { SelfieSegmentation } from '@mediapipe/selfie_segmentation';

type SelfieSegmentationClass = typeof SelfieSegmentation;

const registered = () => (globalThis as { SelfieSegmentation?: SelfieSegmentationClass }).SelfieSegmentation;

/**
 * Load the background blur library, only when a background is used.
 *
 * The package is a plain script with no exports: it registers a global, or adds to `module.exports` where a bundler
 * gives it one. So a named import stops some bundlers (Vite 8) at build time, and the class turns up in a different
 * place in each: as a named export, under `default`, or on the global.
 */
export const loadSelfieSegmentation = async (): Promise<SelfieSegmentationClass> => {
  const already = registered();
  if (already) return already;
  const pkg: any = await import('@mediapipe/selfie_segmentation');
  const found = pkg?.SelfieSegmentation ?? pkg?.default?.SelfieSegmentation ?? registered();
  if (!found) throw new Error('The background blur library did not load.');
  return found;
};
