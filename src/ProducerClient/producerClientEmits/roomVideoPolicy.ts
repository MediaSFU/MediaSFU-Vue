/**
 * Camera-only policy. Screen-sharing and audio encodings are unchanged.
 * Server capacity wins over a hint; recording does not increase camera bitrate.
 */
export interface CameraEncodingPolicy {
  simulcastOff?: boolean;
  roomCapacity?: number;
}

export function cameraSimulcastOff(
  eventType: string,
  capacity: number | undefined,
  options: CameraEncodingPolicy = {},
): boolean {
  const roomCapacity = capacity ?? options.roomCapacity;
  return options.simulcastOff === true || eventType === 'chat' || roomCapacity === 2;
}

type CameraEncoding = {
  rid?: string;
  scaleResolutionDownBy?: number;
  scalabilityMode?: string;
};

/** Mutate only the fresh room preset, preserving its original-preset lineage. */
export function applyCameraEncodingPolicy<T extends { encodings: CameraEncoding[] }>(
  params: T,
  singleEncoding: boolean,
): T {
  if (!singleEncoding || !params.encodings.length) return params;
  // Presets conventionally put the full-resolution layer last. Do not assume
  // that order for custom presets; select the least downscaled encoding.
  const full = params.encodings.reduce((best, encoding) =>
    (encoding.scaleResolutionDownBy ?? 1) <= (best.scaleResolutionDownBy ?? 1)
      ? encoding : best);
  const encoding = { ...full, scaleResolutionDownBy: 1 };
  delete encoding.rid;
  if (encoding.scalabilityMode) encoding.scalabilityMode = 'L1T3';
  params.encodings = [encoding];
  return params;
}

/**
 * Camera bitrate per room tier (Oct 2026). Factors scale the base vParams/hParams ladder (SD = 1), sized for webcam
 * content at each tier's frame rate. MediaSFU sets these per tier; they are not an app option.
 * Must match the media server's tables (DSFU2/mediasoup/incomingBitrateCap.cjs), which cap what a sender may use.
 */
const CAMERA_BITRATE_FACTORS: Record<string, number> & { sd: number } = { QnHD: 0.125, sd: 0.5625, hd: 2.25, fhd: 3, qhd: 10 };

/** Factor applied to the base camera ladder for a room tier; unknown tiers scale like SD. */
export function cameraBitrateFactor(targetResolution: string | undefined): number {
  return CAMERA_BITRATE_FACTORS[String(targetResolution)] ?? CAMERA_BITRATE_FACTORS.sd;
}

type BitrateScalable = {
  encodings: { maxBitrate?: number }[];
  codecOptions?: { videoGoogleStartBitrate?: number };
};

/** Scales a fresh room preset in place. The start bitrate shrinks with the ladder (never grows). */
export function scaleCameraBitrates<T extends BitrateScalable>(params: T, factor: number): T {
  if (factor === 1) return params;
  params.encodings.forEach((encoding) => {
    if (encoding.maxBitrate) encoding.maxBitrate = Math.floor(encoding.maxBitrate * factor);
  });
  if (factor < 1 && params.codecOptions && params.codecOptions.videoGoogleStartBitrate) {
    params.codecOptions.videoGoogleStartBitrate = Math.floor(params.codecOptions.videoGoogleStartBitrate * factor);
  }
  return params;
}
