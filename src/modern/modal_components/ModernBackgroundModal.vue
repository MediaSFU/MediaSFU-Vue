<template>
  <Teleport
    v-if="shouldTeleport"
    to="body"
  >
    <RenderVNode :node="renderOverlayNode" />
  </Teleport>
  <RenderVNode
    v-else
    :node="renderOverlayNode"
  />
</template>

<script setup lang="ts">
import {
  computed,
  defineComponent,
  h,
  isVNode,
  nextTick,
  onUnmounted,
  ref,
  shallowRef,
  toRaw,
  watch,
  type ButtonHTMLAttributes,
  type CSSProperties,
  type CanvasHTMLAttributes,
  type HTMLAttributes,
  type InputHTMLAttributes,
  type LabelHTMLAttributes,
  type PropType,
  type VNodeChild,
  type VideoHTMLAttributes,
} from 'vue';
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome';
import { faTimes } from '@fortawesome/free-solid-svg-icons';
import type { SelfieSegmentation as SelfieSegmentationInstance } from '@mediapipe/selfie_segmentation';
import { loadSelfieSegmentation } from '../../methods/utils/loadSelfieSegmentation';
import {
  compositeVirtualBackgroundFrame,
  DEFAULT_BACKGROUND_BLUR_PIXELS,
  isVirtualBackgroundBlur,
  syncVirtualBackgroundCanvasSize,
  updateSegmentationModelForFrame,
  VIRTUAL_BACKGROUND_BLUR,
  startVirtualBackgroundFrameLoop,
} from 'mediasfu-shared';
import type { BackgroundModalProps, BackgroundModalPosition } from '../../types/background';
import { mergeAttrObjects, mergeStyleObjects } from '../display_components/styleUtils';
import { useRoomTheme } from '../theme/roomColors';

// Drawn on `body`, outside of the room: it brings the room's own colors along.
const roomTheme = useRoomTheme();
const props = withDefaults(defineProps<BackgroundModalProps>(), {
  keepProcessingWhenHidden: true,
  renderMode: 'modal',
  position: 'topLeft',
  backgroundColor: undefined,
  title: () => 'Background Settings',
  overlayProps: undefined,
  contentProps: undefined,
  headerProps: undefined,
  titleProps: undefined,
  closeButtonProps: undefined,
  closeIconComponent: undefined,
  headerDividerProps: undefined,
  bodyProps: undefined,
  defaultImagesContainerProps: undefined,
  uploadWrapperProps: undefined,
  uploadLabelProps: undefined,
  uploadLabel: () => 'Upload Custom Image',
  uploadInputProps: undefined,
  mainCanvasProps: undefined,
  backgroundCanvasProps: undefined,
  captureVideoProps: undefined,
  previewVideoProps: undefined,
  loadingOverlayProps: undefined,
  loadingSpinner: undefined,
  buttonsWrapperProps: undefined,
  applyButtonProps: undefined,
  saveButtonProps: undefined,
  applyButtonLabel: () => 'Preview Background',
  applyButtonAppliedLabel: () => 'Apply Background',
  saveButtonLabel: () => 'Save Background',
  renderHeader: undefined,
  renderButtons: undefined,
  renderBody: undefined,
  renderContent: undefined,
});

const RenderVNode = defineComponent({
  name: 'RenderVNode',
  props: {
    node: {
      type: [Object, String, Number, Boolean, Array, Function] as PropType<VNodeChild | (() => VNodeChild)>,
      default: null,
    },
  },
  render() {
    if (!this.node) return null;
    if (isVNode(this.node)) return this.node;
    if (typeof this.node === 'function') {
      const result = (this.node as () => VNodeChild)();
      return result as VNodeChild;
    }
    return this.node as VNodeChild;
  },
});

const panelGradientBackground =
  'linear-gradient(180deg, var(--ms-modern-panel-surface-elevated) 0%, var(--ms-modern-panel-surface) 100%)';

const customImage = ref('');
const selectedImage = ref('');
const segmentVideo = ref<MediaStream | null>(null);
const selfieSegmentation = shallowRef<SelfieSegmentationInstance | null>(null);
const pauseSegmentation = ref(false);
const processedStream = ref<MediaStream | null>(null);
const keepBackground = ref(false);
const backgroundHasChanged = ref(false);
const virtualStream = ref<MediaStream | null>(null);
const prevKeepBackground = ref(false);
const appliedBackground = ref(false);
const autoClickBackground = ref(false);
const videoAlreadyOnState = ref(false);

const backgroundCanvasRef = ref<HTMLCanvasElement | null>(null);
const videoPreviewRef = ref<HTMLVideoElement | null>(null);
const captureVideoRef = ref<HTMLVideoElement | null>(null);
const applyBackgroundButtonRef = ref<HTMLButtonElement | null>(null);
const saveBackgroundButtonRef = ref<HTMLButtonElement | null>(null);
const mainCanvasRef = ref<HTMLCanvasElement | null>(null);
const previewLoopVersion = ref(0);
let stopPreviewFrameLoop: (() => void) | null = null;
const previewCaptureTimeoutId = ref<ReturnType<typeof setTimeout> | null>(null);
const uploadFileName = ref('No file selected');
const isAutoApplyBusy = ref(false);

const clonedStream = ref<MediaStream | null>(null);
const clonedTrack = ref<MediaStreamTrack | null>(null);
let isAutoClickBackgroundRunning = false;

const isLoading = ref(false);
const showPreviewVideo = ref(false);
const showBackgroundCanvas = ref(true);
const isApplyButtonVisible = ref(true);
const isApplyButtonDisabled = ref(false);
const isSaveButtonVisible = ref(false);
const isSaveButtonDisabled = ref(true);
const shouldShowAppliedLabel = ref(false);

const getCurrentParameters = () => props.parameters.getUpdatedAllParams?.() ?? props.parameters;

const defaultBackgroundEntries = [
  { id: 'wall', thumb: 'wall_thumbnail.jpg', preview: 'wall_small.jpg', full: 'wall.jpg', large: 'wall_large.jpg' },
  { id: 'wall2', thumb: 'wall2_thumbnail.jpg', preview: 'wall2_small.jpg', full: 'wall2.jpg', large: 'wall2_large.jpg' },
  { id: 'shelf', thumb: 'shelf_thumbnail.jpg', preview: 'shelf_small.jpg', full: 'shelf.jpg', large: 'shelf_large.jpg' },
  { id: 'clock', thumb: 'clock_thumbnail.jpg', preview: 'clock_small.jpg', full: 'clock.jpg', large: 'clock_large.jpg' },
  { id: 'desert', thumb: 'desert_thumbnail.jpg', preview: 'desert_small.jpg', full: 'desert.jpg', large: 'desert_large.jpg' },
  { id: 'flower', thumb: 'flower_thumbnail.jpg', preview: 'flower_small.jpg', full: 'flower.jpg', large: 'flower_large.jpg' },
] as const;

watch(
  () => props.parameters,
  (parameters) => {
    customImage.value = parameters.customImage ?? '';
    selectedImage.value = parameters.selectedImage ?? '';
    segmentVideo.value = parameters.segmentVideo ?? null;
    selfieSegmentation.value = parameters.selfieSegmentation ? toRaw(parameters.selfieSegmentation) : null;
    pauseSegmentation.value = parameters.pauseSegmentation ?? false;
    processedStream.value = parameters.processedStream ?? null;
    keepBackground.value = parameters.keepBackground ?? false;
    backgroundHasChanged.value = parameters.backgroundHasChanged ?? false;
    virtualStream.value = parameters.virtualStream ?? null;
    prevKeepBackground.value = parameters.prevKeepBackground ?? false;
    appliedBackground.value = parameters.appliedBackground ?? false;
    autoClickBackground.value = parameters.autoClickBackground ?? false;
    videoAlreadyOnState.value = parameters.videoAlreadyOn ?? false;
  },
  { deep: true, immediate: true },
);

const normalizedTitle = computed<VNodeChild>(() => {
  const title = props.title as unknown;
  return title === false || title == null ? 'Background Settings' : props.title;
});

const normalizedUploadLabel = computed<VNodeChild>(() => {
  const label = props.uploadLabel as unknown;
  return label === false || label == null ? 'Upload Custom Image' : props.uploadLabel;
});

const normalizedPreviewLabel = computed<VNodeChild>(() => {
  const label = props.applyButtonLabel as unknown;
  return label === false || label == null ? 'Preview Background' : props.applyButtonLabel;
});

const normalizedAppliedLabel = computed<VNodeChild>(() => {
  const label = props.applyButtonAppliedLabel as unknown;
  return label === false || label == null ? 'Apply Background' : props.applyButtonAppliedLabel;
});

const normalizedSaveLabel = computed<VNodeChild>(() => {
  const label = props.saveButtonLabel as unknown;
  return label === false || label == null ? 'Save Background' : props.saveButtonLabel;
});

const toRenderableChildren = (
  value: VNodeChild,
): Exclude<VNodeChild, null | undefined | boolean | void> | undefined => {
  if (value == null || value === false) {
    return undefined;
  }

  return value as Exclude<VNodeChild, null | undefined | boolean | void>;
};

const applyButtonLabelNode = computed<VNodeChild>(() =>
  shouldShowAppliedLabel.value ? normalizedAppliedLabel.value : normalizedPreviewLabel.value,
);

const isExistingProcessedState = () =>
  Boolean(
    processedStream.value &&
      prevKeepBackground.value === keepBackground.value &&
      keepBackground.value &&
      appliedBackground.value,
  );

const hasSelectedBackground = computed(() => Boolean(selectedImage.value || customImage.value));

const getStreamVideoTrack = (stream: MediaStream | null | undefined): MediaStreamTrack | null =>
  stream?.getVideoTracks?.()[0] ?? null;

const getLiveVideoTrack = (stream: MediaStream | null | undefined): MediaStreamTrack | null => {
  const track = getStreamVideoTrack(stream);
  return track?.readyState === 'live' ? track : null;
};

const stageStatusCopy = computed(() => {
  if (!videoAlreadyOnState.value) {
    return hasSelectedBackground.value ? 'Saved for camera on' : 'Camera off';
  }

  if (keepBackground.value && appliedBackground.value) {
    return 'Preview ready';
  }

  if (hasSelectedBackground.value) {
    return 'Selection loaded';
  }

  return 'Choose a background';
});

const guidanceCopy = computed(() => {
  if (!videoAlreadyOnState.value && hasSelectedBackground.value) {
    return 'Your camera is off right now. This background will apply automatically when you turn video on.';
  }

  if (!videoAlreadyOnState.value) {
    return 'Your camera is currently off. Turn video on to preview your background live.';
  }

  if (keepBackground.value && appliedBackground.value) {
    return 'Preview looks good. Save to keep this background in the active stream.';
  }

  if (hasSelectedBackground.value) {
    return 'Background selected. Preview it here before saving it to the room.';
  }

  return 'Choose a built-in backdrop or upload a custom image to start.';
});

const guidanceTone = computed<'info' | 'success'>(() =>
  (!videoAlreadyOnState.value && hasSelectedBackground.value) ||
  (keepBackground.value && appliedBackground.value)
    ? 'success'
    : 'info',
);

const resetActionButtons = () => {
  isApplyButtonVisible.value = true;
  isApplyButtonDisabled.value = false;
  isSaveButtonVisible.value = false;
  isSaveButtonDisabled.value = true;
  shouldShowAppliedLabel.value = isExistingProcessedState();
};

const showLoading = () => {
  isLoading.value = true;
};

const hideLoading = () => {
  isLoading.value = false;
};

const clearCanvas = () => {
  const canvas = backgroundCanvasRef.value;
  const ctx = canvas?.getContext('2d');
  if (!canvas || !ctx) return;

  canvas.width = 640;
  canvas.height = 360;
  ctx.fillStyle = '#111827';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.font = '600 26px Arial';
  ctx.fillStyle = '#cbd5e1';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('No Background', canvas.width / 2, canvas.height / 2);

  showPreviewVideo.value = false;
  showBackgroundCanvas.value = true;
  resetActionButtons();
};

const handleNoBackground = () => {
  selectedImage.value = '';
  customImage.value = '';
  props.parameters.updateSelectedImage?.('');
  props.parameters.updateCustomImage?.('');
  showLoading();
  clearCanvas();
  hideLoading();
};

const handleBlurBackground = () => {
  selectedImage.value = VIRTUAL_BACKGROUND_BLUR;
  customImage.value = '';
  props.parameters.updateSelectedImage?.(VIRTUAL_BACKGROUND_BLUR);
  props.parameters.updateCustomImage?.('');

  const canvas = backgroundCanvasRef.value;
  const ctx = canvas?.getContext('2d');
  if (canvas && ctx) {
    canvas.width = 640;
    canvas.height = 360;
    const gradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
    gradient.addColorStop(0, '#334155');
    gradient.addColorStop(1, '#0f172a');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 26px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Blur', canvas.width / 2, canvas.height / 2);
  }
  showPreviewVideo.value = false;
  showBackgroundCanvas.value = true;
  resetActionButtons();
};

const chooseResolutionSource = (entry: (typeof defaultBackgroundEntries)[number]) => {
  const parameters = getCurrentParameters();
  if (parameters.targetResolution === 'fhd' || parameters.targetResolution === 'qhd') {
    return {
      previewSrc: `https://mediasfu.com/images/backgrounds/${entry.preview}`,
      fullSrc: `https://mediasfu.com/images/backgrounds/${entry.large}`,
    };
  }

  return {
    previewSrc: `https://mediasfu.com/images/backgrounds/${entry.preview}`,
    fullSrc: `https://mediasfu.com/images/backgrounds/${entry.full}`,
  };
};

const loadImageToCanvas = async (src: string, fullSrc: string) => {
  showLoading();
  showBackgroundCanvas.value = true;
  showPreviewVideo.value = false;

  const img = new Image();
  img.crossOrigin = 'anonymous';

  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('Image failed to load.'));
    img.src = src;
  }).catch(() => undefined);

  const canvas = backgroundCanvasRef.value;
  const ctx = canvas?.getContext('2d');
  if (canvas && ctx && img.width > 0 && img.height > 0) {
    canvas.width = img.width;
    canvas.height = img.height;
    ctx.drawImage(img, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0);
  }

  selectedImage.value = fullSrc;
  props.parameters.updateSelectedImage?.(fullSrc);

  hideLoading();
  resetActionButtons();
};

const handleImageUpload = (event: Event) => {
  (props.uploadInputProps?.onChange as ((event: Event) => void) | undefined)?.(event);

  try {
    const input = event.target as HTMLInputElement | null;
    const file = input?.files?.[0];
    if (!file) {
      uploadFileName.value = 'No file selected';
      return;
    }

    uploadFileName.value = file.name;

    if (file.size > 2048 * 2048) {
      props.parameters.showAlert?.({
        message: 'File size must be less than 2MB.',
        type: 'danger',
      });
      return;
    }

    let minWidth = 1280;
    let minHeight = 1280;
    const maxWidth = 2560;
    const maxHeight = 2560;

    const parameters = getCurrentParameters();
    if (parameters.targetResolution === 'fhd') {
      minWidth = 1920;
      minHeight = 1920;
    } else if (parameters.targetResolution === 'qhd') {
      minWidth = 2560;
      minHeight = 2560;
    }

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (
        img.width < minWidth ||
        img.height < minHeight ||
        img.width > maxWidth ||
        img.height > maxHeight
      ) {
        props.parameters.showAlert?.({
          message: `Image dimensions must be at least ${minWidth}x${minHeight}.`,
          type: 'danger',
        });
        return;
      }

      customImage.value = img.src;
      props.parameters.updateCustomImage?.(customImage.value);
      void loadImageToCanvas(img.src, img.src);
    };

    const reader = new FileReader();
    reader.onload = (loadEvent) => {
      if (typeof loadEvent.target?.result === 'string') {
        img.src = loadEvent.target.result;
      }
    };
    reader.readAsDataURL(file);
  } catch {
    // Ignore upload errors.
  }
};

// Opening the modal and picking a background can both ask before the library has arrived: share one model.
let loadingModel: Promise<SelfieSegmentationInstance> | null = null;

const createModel = async () => {
  const SelfieSegmentationClass = await loadSelfieSegmentation();
  const segmentation = new SelfieSegmentationClass({
    locateFile: (file: string) => `https://cdn.jsdelivr.net/npm/@mediapipe/selfie_segmentation/${file}`,
  });

  segmentation.setOptions({
    modelSelection: 1,
    selfieMode: false,
  });

  await segmentation.initialize();
  return segmentation;
};

const preloadModel = async () => {
  loadingModel ??= createModel().finally(() => {
    loadingModel = null;
  });
  const segmentation = await loadingModel;
  selfieSegmentation.value = segmentation;
  props.parameters.updateSelfieSegmentation?.(segmentation);
};

const selfieSegmentationPreview = async (doSegmentation: boolean) => {
  const parameters = getCurrentParameters();
  const refVideo = captureVideoRef.value;
  const previewVideo = videoPreviewRef.value;
  const mainCanvas = mainCanvasRef.value;
  if (mainCanvas) {
    props.parameters.updateMainCanvas?.(mainCanvas);
  }

  if (!mainCanvas || !refVideo || !previewVideo) {
    return;
  }

  const useBlur = isVirtualBackgroundBlur(selectedImage.value);
  const virtualImage = new Image();
  virtualImage.crossOrigin = 'anonymous';
  virtualImage.src = useBlur ? '' : (selectedImage.value || '');

  if (doSegmentation && selectedImage.value && !useBlur) {
    await new Promise<void>((resolve) => {
      if (virtualImage.complete && virtualImage.naturalWidth > 0) {
        resolve();
        return;
      }

      virtualImage.onload = () => resolve();
      virtualImage.onerror = () => resolve();
    });
  }

  const mediaCanvas = mainCanvas;
  syncVirtualBackgroundCanvasSize(mediaCanvas, refVideo);
  const ctx = mediaCanvas.getContext('2d');
  let repeatMode: 'repeat' | 'repeat-x' | 'repeat-y' | 'no-repeat' = 'no-repeat';
  let firstFrameResolved = !doSegmentation;
  let resolveFirstFrame: (() => void) | null = null;
  const firstFrameRendered = new Promise<void>((resolve) => {
    resolveFirstFrame = resolve;
  });

  const markFirstFrameRendered = () => {
    if (firstFrameResolved) return;
    firstFrameResolved = true;
    resolveFirstFrame?.();
    resolveFirstFrame = null;
  };

  const onResults = (results: {
    segmentationMask: HTMLCanvasElement | HTMLVideoElement | HTMLImageElement | ImageBitmap;
    image: HTMLCanvasElement | HTMLVideoElement | HTMLImageElement | ImageBitmap;
  }) => {
    try {
      // Size from each delivered frame: upright phones send portrait frames
      // while track settings still say landscape, and rotation changes it.
      syncVirtualBackgroundCanvasSize(mediaCanvas, results.image, refVideo);
      updateSegmentationModelForFrame(selfieSegmentation.value, mediaCanvas.width, mediaCanvas.height);
      if (
        pauseSegmentation.value ||
        !ctx ||
        mediaCanvas.width <= 0 ||
        mediaCanvas.height <= 0 ||
        (!useBlur && (virtualImage.width <= 0 || virtualImage.height <= 0))
      ) {
        return;
      }

      compositeVirtualBackgroundFrame({
        ctx,
        segmentationMask: results.segmentationMask,
        sourceImage: results.image,
        backgroundImage: useBlur ? null : virtualImage,
        width: mediaCanvas.width,
        height: mediaCanvas.height,
        repeatPattern: repeatMode,
        blurFallbackPixels: useBlur ? DEFAULT_BACKGROUND_BLUR_PIXELS : 0,
      });
      markFirstFrameRendered();
    } catch (error) {
      console.log('Error applying background:', error);
    }
  };

  if (doSegmentation) {
    try {
      selfieSegmentation.value?.onResults(onResults);
    } catch {
      // Ignore results binding errors.
    }
  }

  backgroundHasChanged.value = true;
  props.parameters.updateBackgroundHasChanged?.(true);
  prevKeepBackground.value = keepBackground.value;
  props.parameters.updatePrevKeepBackground?.(keepBackground.value);

  if (!doSegmentation) {
    stopPreviewProcessing();
    processedStream.value?.getVideoTracks().forEach((track) => track.stop());
    processedStream.value = null;
    props.parameters.updateProcessedStream?.(null);
    keepBackground.value = false;
    props.parameters.updateKeepBackground?.(false);
    previewVideo.srcObject = clonedStream.value || parameters.localStreamVideo || refVideo.srcObject;
    showPreviewVideo.value = true;
    showBackgroundCanvas.value = false;
  }

  const segmentImage = async (videoElement: HTMLVideoElement) => {
    stopPreviewProcessing();
    const loopVersion = previewLoopVersion.value;
    let startedProcessing = false;

    const startProcessing = () => {
      if (startedProcessing) return;
      startedProcessing = true;
      const segmentation = selfieSegmentation.value;
      if (!segmentation) return;
      stopPreviewFrameLoop = startVirtualBackgroundFrameLoop({
        owner: segmentation,
        keepProcessingWhenHidden: props.keepProcessingWhenHidden,
        shouldContinue: () => loopVersion === previewLoopVersion.value &&
          !pauseSegmentation.value &&
          (videoElement.srcObject as MediaStream | null)?.getVideoTracks?.()[0]?.readyState === 'live',
        processFrame: () => videoElement.videoWidth > 0 && videoElement.videoHeight > 0
          ? segmentation.send({ image: videoElement })
          : undefined,
      });
    };

    videoElement.onloadeddata = startProcessing;
    if (videoElement.readyState >= 2 && videoElement.videoWidth > 0 && videoElement.videoHeight > 0) {
      startProcessing();
    }

    previewCaptureTimeoutId.value = setTimeout(async () => {
      if (loopVersion !== previewLoopVersion.value) return;
      await Promise.race([
        firstFrameRendered,
        new Promise<void>((resolve) => setTimeout(resolve, 1200)),
      ]);
      if (loopVersion !== previewLoopVersion.value) return;
      processedStream.value = mediaCanvas.captureStream(parameters.frameRate || 5);
      previewVideo.srcObject = processedStream.value;
      props.parameters.updateProcessedStream?.(processedStream.value);
      keepBackground.value = true;
      props.parameters.updateKeepBackground?.(true);
      showPreviewVideo.value = true;
      showBackgroundCanvas.value = false;

      if (previewVideo.paused) {
        try {
          await previewVideo.play();
        } catch {
          // Ignore play errors.
        }
      }
    }, 100);
  };

  if (parameters.videoAlreadyOn) {
    if (
      clonedTrack.value &&
      clonedTrack.value.readyState === 'live' &&
      parameters.localStreamVideo?.getVideoTracks()[0]?.label === clonedTrack.value.label
    ) {
      // Reuse existing cloned track.
    } else {
      const localTrack = parameters.localStreamVideo?.getVideoTracks()[0];
      if (localTrack) {
        clonedTrack.value = localTrack.clone();
        clonedStream.value = new MediaStream([clonedTrack.value]);
        segmentVideo.value = clonedStream.value;
        props.parameters.updateSegmentVideo?.(segmentVideo.value);
      }
    }

    refVideo.srcObject = segmentVideo.value;
    if (refVideo.paused) {
      void refVideo.play().catch(() => undefined);
    }

    syncVirtualBackgroundCanvasSize(mediaCanvas, refVideo);

    try {
      if (doSegmentation) {
        await segmentImage(refVideo);
      } else {
        previewVideo.srcObject = clonedStream.value || parameters.localStreamVideo || null;
      }
    } catch (error) {
      console.log('Error segmenting image:', error);
    }
  } else {
    if (!segmentVideo.value || segmentVideo.value.getVideoTracks()[0]?.readyState !== 'live') {
      const mediaDevices = parameters.mediaDevices ?? navigator.mediaDevices;
      if (!mediaDevices) {
        console.log('MediaDevices API not available');
        return;
      }

      try {
        segmentVideo.value = await mediaDevices.getUserMedia({
          video: { ...(parameters.vidCons ?? {}), frameRate: { ideal: parameters.frameRate } },
          audio: false,
        });
      } catch {
        try {
          segmentVideo.value = await mediaDevices.getUserMedia({
            video: { ...(parameters.vidCons ?? {}) },
            audio: false,
          });
        } catch (error) {
          console.log('Error getting user media:', error);
          return;
        }
      }

      props.parameters.updateSegmentVideo?.(segmentVideo.value);
      refVideo.srcObject = segmentVideo.value;
      if (refVideo.paused) {
        void refVideo.play().catch(() => undefined);
      }
    }

    syncVirtualBackgroundCanvasSize(mediaCanvas, refVideo);

    try {
      if (doSegmentation) {
        await segmentImage(refVideo);
      } else {
        previewVideo.srcObject = refVideo.srcObject;
      }
    } catch {
      // Ignore preview errors.
    }
  }

  try {
    if (!useBlur && (virtualImage.width < mediaCanvas.width || virtualImage.height < mediaCanvas.height)) {
      repeatMode = 'repeat';
    }
  } catch {
    // Ignore pattern sizing issues.
  }

  if (!doSegmentation) {
    markFirstFrameRendered();
  }
};

const waitForProcessedStream = async (): Promise<MediaStream | null> => {
  let attempts = 0;
  while (attempts < 40) {
    const latestProcessedStream = getCurrentParameters().processedStream ?? processedStream.value ?? null;
    if (latestProcessedStream) {
      processedStream.value = latestProcessedStream;
    }

    if (getLiveVideoTrack(processedStream.value)) {
      return processedStream.value;
    }

    await new Promise((resolve) => setTimeout(resolve, 100));
    attempts += 1;
  }

  return getLiveVideoTrack(processedStream.value) ? processedStream.value : null;
};

const waitForBackgroundPublishCompletion = async (
  expectedTrackId: string | undefined,
  requiresAsyncPublish: boolean,
) => {
  if (!requiresAsyncPublish || !expectedTrackId) {
    return;
  }

  for (let attempts = 0; attempts < 14; attempts += 1) {
    const currentParameters = getCurrentParameters();
    const producerTrack = currentParameters.videoProducer?.track ?? null;

    if (
      currentParameters.transportCreated &&
      producerTrack?.readyState === 'live' &&
      producerTrack.id === expectedTrackId
    ) {
      return;
    }

    await new Promise((resolve) => setTimeout(resolve, 50));
  }

  console.warn('Virtual background publish did not settle before the modal closed.');
};

const interactiveViewReady = () => Boolean(
  captureVideoRef.value &&
    videoPreviewRef.value &&
    mainCanvasRef.value &&
    applyBackgroundButtonRef.value &&
    saveBackgroundButtonRef.value,
);

const waitForInteractiveView = async () => {
  for (let attempts = 0; attempts < 12; attempts += 1) {
    await nextTick();
    if (interactiveViewReady()) {
      return true;
    }
    await new Promise((resolve) => setTimeout(resolve, 50));
  }

  return interactiveViewReady();
};

const stopPreviewProcessing = () => {
  previewLoopVersion.value++;
  stopPreviewFrameLoop?.();
  stopPreviewFrameLoop = null;
  if (previewCaptureTimeoutId.value !== null) {
    clearTimeout(previewCaptureTimeoutId.value);
    previewCaptureTimeoutId.value = null;
  }
};

const resetProcessedStreamForAutoApply = () => {
  if (!selectedImage.value || !processedStream.value) {
    return;
  }

  processedStream.value.getVideoTracks().forEach((track) => track.stop());
  processedStream.value = null;
  props.parameters.updateProcessedStream?.(null);
};

const ensureLiveProcessedStream = async (): Promise<MediaStream> => {
  let currentProcessedStream = await waitForProcessedStream();
  if (getLiveVideoTrack(currentProcessedStream)) {
    return currentProcessedStream as MediaStream;
  }

  resetProcessedStreamForAutoApply();
  await applyBackground();
  currentProcessedStream = await waitForProcessedStream();

  if (getLiveVideoTrack(currentProcessedStream)) {
    return currentProcessedStream as MediaStream;
  }

  throw new Error('Virtual background stream was not ready after the camera turned on.');
};

const applyBackground = async () => {
  const parameters = getCurrentParameters();
  if (parameters.audioOnlyRoom) {
    parameters.showAlert?.({
      message: 'You cannot use a background in an audio only event.',
      type: 'danger',
    });
    return;
  }

  showLoading();
  showPreviewVideo.value = true;
  showBackgroundCanvas.value = false;

  let doSegmentation = Boolean(selectedImage.value);
  if (doSegmentation && !selfieSegmentation.value) {
    await preloadModel().catch(() => console.log('Error preloading model:'));
    // Closed while it loaded: do not turn a camera on behind a closed screen.
    if (!props.isVisible && !parameters.videoAlreadyOn) {
      hideLoading();
      return;
    }
    if (!selfieSegmentation.value) {
      // Without the model there is no picture to send: keep the camera on, with no background.
      doSegmentation = false;
      parameters.showAlert?.({
        message: 'The background could not load. Your camera will show without it.',
        type: 'danger',
      });
    }
  }
  pauseSegmentation.value = false;
  props.parameters.updatePauseSegmentation?.(false);
  await selfieSegmentationPreview(doSegmentation);

  if (doSegmentation) {
    await waitForProcessedStream();
  }

  hideLoading();
  isApplyButtonVisible.value = false;
  isApplyButtonDisabled.value = true;

  if (isExistingProcessedState()) {
    isSaveButtonVisible.value = false;
    isSaveButtonDisabled.value = true;
  } else {
    isSaveButtonVisible.value = true;
    isSaveButtonDisabled.value = false;
  }
};

const saveBackground = async (): Promise<{ expectedTrackId?: string; requiresAsyncPublish: boolean }> => {
  const parameters = getCurrentParameters();
  if (parameters.audioOnlyRoom) {
    parameters.showAlert?.({
      message: 'You cannot use a background in an audio only event.',
      type: 'danger',
    });
    return { requiresAsyncPublish: false };
  }

  let expectedTrackId: string | undefined;
  let requiresAsyncPublish = false;

  if (backgroundHasChanged.value && parameters.videoAlreadyOn) {
    if (
      parameters.islevel === '2' &&
      (parameters.recordStarted || parameters.recordResumed) &&
      !(parameters.recordPaused || parameters.recordStopped) &&
      parameters.recordingMediaOptions === 'video'
    ) {
      parameters.showAlert?.({
        message: 'Please pause the recording before changing the background.',
        type: 'danger',
      });
      return { requiresAsyncPublish: false };
    }

    let videoParams = parameters.videoParams ?? {};
    const requiresProcessedBackground = keepBackground.value && Boolean(selectedImage.value);
    const processedBackgroundStream = requiresProcessedBackground
      ? await ensureLiveProcessedStream()
      : null;

    if (keepBackground.value && selectedImage.value && processedBackgroundStream) {
      processedStream.value = processedBackgroundStream;
      props.parameters.updateProcessedStream?.(processedBackgroundStream);
      virtualStream.value = processedBackgroundStream;
      props.parameters.updateVirtualStream?.(virtualStream.value);
      videoParams = { track: virtualStream.value.getVideoTracks()[0] };
      props.parameters.updateVideoParams?.(videoParams);
    } else if (parameters.localStreamVideo?.getVideoTracks()[0]?.readyState === 'live') {
      videoParams = { track: parameters.localStreamVideo.getVideoTracks()[0] };
      props.parameters.updateVideoParams?.(videoParams);
    } else {
      try {
        if (parameters.localStreamVideo && parameters.localStreamVideo.getVideoTracks()[0]?.readyState !== 'live') {
          const originalTrack = parameters.localStreamVideo.getVideoTracks()[0];
          if (originalTrack) {
            parameters.localStreamVideo.removeTrack(originalTrack);
          }
          const clonedTrackValue = segmentVideo.value?.getVideoTracks()[0]?.clone();
          if (clonedTrackValue) {
            parameters.localStreamVideo.addTrack(clonedTrackValue);
          }
        }
      } catch (error) {
        console.log('Error handling local stream video:', error);
      }

      videoParams = {
        track: clonedStream.value?.getVideoTracks()[0],
      };
      props.parameters.updateVideoParams?.(videoParams);
    }

    const nextTrack = (videoParams as { track?: MediaStreamTrack }).track;
    expectedTrackId = nextTrack?.id;
    requiresAsyncPublish = !parameters.transportCreated;

    if (keepBackground.value) {
      appliedBackground.value = true;
      props.parameters.updateAppliedBackground?.(true);
    } else {
      appliedBackground.value = false;
      props.parameters.updateAppliedBackground?.(false);
    }

    if (!parameters.transportCreated) {
      await parameters.createSendTransport?.({
        option: 'video',
        parameters: { ...parameters, videoParams },
      });
    } else {
      try {
        if (parameters.videoProducer?.id && parameters.videoProducer.track?.id !== nextTrack?.id) {
          await parameters.disconnectSendTransportVideo?.({ parameters });
          await parameters.sleep?.({ ms: 500 });
        }
        await parameters.connectSendTransportVideo?.({ videoParams, parameters });
      } catch {
        // Ignore transport reconnect errors.
      }
    }

    await parameters.onScreenChanges?.({ changed: true, parameters });
  }

  if (keepBackground.value) {
    appliedBackground.value = true;
    props.parameters.updateAppliedBackground?.(true);
  } else {
    appliedBackground.value = false;
    props.parameters.updateAppliedBackground?.(false);
  }

  isSaveButtonVisible.value = false;
  isSaveButtonDisabled.value = true;
  resetActionButtons();

  return { expectedTrackId, requiresAsyncPublish };
};

const handleAutoClickBackground = async () => {
  if (!autoClickBackground.value || !props.isVisible || isAutoClickBackgroundRunning) {
    return;
  }

  isAutoClickBackgroundRunning = true;
  isAutoApplyBusy.value = true;

  const refsReady = await waitForInteractiveView();
  if (!refsReady) {
    console.error('Background modal refs not ready after waiting');
    autoClickBackground.value = false;
    props.parameters.updateAutoClickBackground?.(false);
    isAutoClickBackgroundRunning = false;
    isAutoApplyBusy.value = false;
    props.onClose();
    return;
  }

  let shouldClose = true;

  try {
    resetProcessedStreamForAutoApply();
    await applyBackground();
    const publishResult = await saveBackground();
    await waitForBackgroundPublishCompletion(
      publishResult.expectedTrackId,
      publishResult.requiresAsyncPublish,
    );
  } catch (error) {
    shouldClose = false;
    getCurrentParameters().showAlert?.({
      message: 'Virtual background could not finish applying automatically. Please review the preview and save again.',
      type: 'danger',
    });
    console.error('Error auto-applying background:', error);
  } finally {
    autoClickBackground.value = false;
    props.parameters.updateAutoClickBackground?.(false);
    isAutoClickBackgroundRunning = false;
    isAutoApplyBusy.value = false;
    if (shouldClose) {
      props.onClose();
    }
  }
};

watch(
  () => autoClickBackground.value,
  async (shouldAutoClick) => {
    if (!shouldAutoClick || !props.isVisible) {
      return;
    }

    await nextTick();
    await handleAutoClickBackground();
  },
);

watch(
  () => props.isVisible,
  async (visible) => {
    await nextTick();

    if (visible) {
      if (!selfieSegmentation.value) {
        try {
          await preloadModel();
        } catch {
          console.log('Error preloading model:');
        }
      }

      if (selectedImage.value && !isVirtualBackgroundBlur(selectedImage.value)) {
        await loadImageToCanvas(selectedImage.value, selectedImage.value);
      } else if (isVirtualBackgroundBlur(selectedImage.value)) {
        handleBlurBackground();
      } else {
        clearCanvas();
      }

      resetActionButtons();
      await handleAutoClickBackground();
      return;
    }

    try {
      const parameters = getCurrentParameters();
      const refVideo = captureVideoRef.value;

      if (
        !appliedBackground.value ||
        (appliedBackground.value && !keepBackground.value) ||
        (appliedBackground.value && !parameters.videoAlreadyOn)
      ) {
        pauseSegmentation.value = true;
        props.parameters.updatePauseSegmentation?.(true);

        if (!parameters.videoAlreadyOn) {
          if (refVideo?.srcObject instanceof MediaStream) {
            refVideo.srcObject.getTracks().forEach((track) => track.stop());
          }
          if (refVideo) {
            refVideo.srcObject = null;
          }

          segmentVideo.value?.getTracks().forEach((track) => track.stop());
          segmentVideo.value = null;
          props.parameters.updateSegmentVideo?.(null);

          virtualStream.value?.getTracks().forEach((track) => track.stop());
          virtualStream.value = null;
          props.parameters.updateVirtualStream?.(null);
        }
      }
    } catch {
      // Ignore cleanup errors.
    }

    showPreviewVideo.value = false;
    showBackgroundCanvas.value = true;
    hideLoading();
    resetActionButtons();
  },
  { immediate: true },
);

onUnmounted(() => {
  try {
    segmentVideo.value?.getTracks().forEach((track) => track.stop());
    virtualStream.value?.getTracks().forEach((track) => track.stop());
    clonedStream.value?.getTracks().forEach((track) => track.stop());
  } catch {
    // Ignore cleanup errors.
  }
});

const viewportWidth = typeof window !== 'undefined' ? window.innerWidth : 960;
const viewportHeight = typeof window !== 'undefined' ? window.innerHeight : 760;
const isCompactViewport = viewportHeight < 620;
const modalWidth = Math.min(viewportWidth * 0.9, isCompactViewport ? 500 : 480);
const isEmbedded = computed(() => props.renderMode === 'sidebar' || props.renderMode === 'inline');
const shouldTeleport = computed(() => !isEmbedded.value);
const shouldRetainProcessingSurface = computed(() =>
  Boolean(
    getLiveVideoTrack(processedStream.value) &&
      keepBackground.value &&
      appliedBackground.value &&
      videoAlreadyOnState.value,
  ),
);

const getPositionStyles = (position: BackgroundModalPosition): CSSProperties => ({
  top: position.includes('top') ? '8px' : 'auto',
  bottom: position.includes('bottom') ? '8px' : 'auto',
  left: position.includes('Left') ? '8px' : 'auto',
  right: position.includes('Right') ? '8px' : 'auto',
});

const defaultOverlayProps = computed<HTMLAttributes>(() => ({
  class: 'ms-modern-background-modal',
  style: {
    position: isEmbedded.value ? 'relative' : 'fixed',
    inset: isEmbedded.value ? 'auto' : 0,
    width: '100%',
    height: '100%',
    minHeight: 0,
    overflow: 'hidden',
    background: isEmbedded.value ? 'transparent' : 'rgba(8, 13, 23, 0.38)',
    backdropFilter: isEmbedded.value ? 'none' : 'blur(4px)',
    WebkitBackdropFilter: isEmbedded.value ? 'none' : 'blur(4px)',
    display: props.isVisible ? 'block' : 'none',
    zIndex: isEmbedded.value ? 'auto' : 999,
  },
}));

const overlayNodeProps = computed<HTMLAttributes>(() =>
  mergeAttrObjects(defaultOverlayProps.value, props.overlayProps),
);

const defaultContentProps = computed<HTMLAttributes>(() => ({
  class: 'ms-modern-background-modal__content',
  style: {
    position: isEmbedded.value ? 'relative' : 'fixed',
    width: isEmbedded.value ? '100%' : `${modalWidth}px`,
    maxWidth: isEmbedded.value ? '100%' : `min(${modalWidth}px, calc(100vw - 24px))`,
    height: isEmbedded.value ? '100%' : 'auto',
    minHeight: 0,
    maxHeight: isEmbedded.value ? '100%' : 'calc(100dvh - 16px)',
    overflow: 'hidden',
    display: 'grid',
    gridTemplateRows: 'auto minmax(0, 1fr)',
    gap: 0,
    borderRadius: isEmbedded.value ? 0 : '18px',
    border: '1px solid var(--ms-modern-panel-border)',
    background: props.backgroundColor ?? panelGradientBackground,
    boxShadow: isEmbedded.value ? 'none' : 'var(--ms-modern-shadow-elevated)',
    backdropFilter: isEmbedded.value ? 'none' : 'blur(8px)',
    WebkitBackdropFilter: isEmbedded.value ? 'none' : 'blur(8px)',
    color: 'var(--ms-modern-text-primary)',
    pointerEvents: isAutoApplyBusy.value ? 'none' : 'auto',
    userSelect: isAutoApplyBusy.value ? 'none' : 'auto',
    opacity: isAutoApplyBusy.value ? 0.78 : 1,
    ...(isEmbedded.value ? {} : getPositionStyles(props.position)),
  } satisfies CSSProperties,
}));

const contentNodeProps = computed<HTMLAttributes>(() =>
  mergeAttrObjects(defaultContentProps.value, props.contentProps),
);

const defaultHeaderProps = computed<HTMLAttributes>(() => ({
  class: 'ms-modern-background-modal__header',
  style: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '8px',
    padding: '12px 16px 10px',
    borderBottom: '1px solid var(--ms-modern-panel-border)',
    background: panelGradientBackground,
  } satisfies CSSProperties,
}));

const headerNodeProps = computed<HTMLAttributes>(() =>
  mergeAttrObjects(defaultHeaderProps.value, props.headerProps),
);

const defaultTitleProps = computed<HTMLAttributes>(() => ({
  class: 'ms-modern-background-modal__title',
  style: {
    margin: 0,
    color: 'var(--ms-modern-text-primary)',
    fontFamily: 'var(--ms-modern-font-family)',
    fontSize: '0.96rem',
    fontWeight: 700,
    letterSpacing: '0.01em',
  } satisfies CSSProperties,
}));

const titleNodeProps = computed<HTMLAttributes>(() =>
  mergeAttrObjects(defaultTitleProps.value, props.titleProps),
);

const defaultCloseButtonProps = computed<ButtonHTMLAttributes>(() => ({
  class: 'ms-modern-background-modal__close',
  style: {
    width: '32px',
    height: '32px',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: '9999px',
    border: '1px solid var(--ms-modern-panel-border)',
    background: 'var(--ms-modern-field-background)',
    color: 'var(--ms-modern-text-primary)',
    backdropFilter: 'blur(12px)',
    WebkitBackdropFilter: 'blur(12px)',
    cursor: 'pointer',
  } satisfies CSSProperties,
}));

const closeButtonNodeProps = computed<ButtonHTMLAttributes>(() =>
  mergeAttrObjects(defaultCloseButtonProps.value, props.closeButtonProps),
);

const defaultDividerProps = computed<HTMLAttributes>(() => ({
  style: {
    display: 'none',
    borderColor: 'var(--ms-modern-panel-border)',
  } satisfies CSSProperties,
}));

const dividerNodeProps = computed<HTMLAttributes>(() =>
  mergeAttrObjects(defaultDividerProps.value, props.headerDividerProps),
);

const defaultBodyProps = computed<HTMLAttributes>(() => ({
  class: 'ms-modern-background-modal__body',
  style: {
    padding: '10px 16px 14px',
    display: 'grid',
    gap: '10px',
    minHeight: 0,
    alignContent: 'start',
    overflowY: 'auto',
    overflowX: 'hidden',
  } satisfies CSSProperties,
}));

const bodyNodeProps = computed<HTMLAttributes>(() =>
  mergeAttrObjects(defaultBodyProps.value, props.bodyProps),
);

const defaultImagesContainerNodeProps = computed<HTMLAttributes>(() => ({
  class: 'ms-modern-background-modal__thumbs',
  style: {
    display: 'grid',
    gridTemplateColumns: viewportWidth >= 560 ? 'repeat(4, minmax(0, 1fr))' : 'repeat(auto-fit, minmax(58px, 1fr))',
    gap: '6px',
    padding: '10px',
    borderRadius: '12px',
    border: '1px solid var(--ms-modern-panel-border)',
    background: 'color-mix(in srgb, var(--ms-modern-panel-surface) 76%, rgba(148, 163, 184, 0.18))',
  } satisfies CSSProperties,
}));

const imagesContainerNodeProps = computed<HTMLAttributes>(() =>
  mergeAttrObjects(defaultImagesContainerNodeProps.value, props.defaultImagesContainerProps),
);

const defaultUploadWrapperProps = computed<HTMLAttributes>(() => ({
  class: 'ms-modern-background-modal__upload',
  style: {
    display: 'grid',
    gap: '6px',
    width: '100%',
    minWidth: 0,
    maxWidth: '100%',
    overflow: 'visible',
    boxSizing: 'border-box',
    padding: '10px',
    borderRadius: '12px',
    border: '1px dashed var(--ms-modern-panel-border)',
    background: 'color-mix(in srgb, var(--ms-modern-panel-surface) 70%, rgba(148, 163, 184, 0.22))',
  } satisfies CSSProperties,
}));

const uploadWrapperNodeProps = computed<HTMLAttributes>(() =>
  mergeAttrObjects(defaultUploadWrapperProps.value, props.uploadWrapperProps),
);

const defaultUploadLabelProps = computed<LabelHTMLAttributes>(() => ({
  class: 'ms-modern-background-modal__upload-label',
  style: {
    color: 'var(--ms-modern-text-primary)',
    fontFamily: 'var(--ms-modern-font-family)',
    fontSize: '0.78rem',
    fontWeight: 700,
  } satisfies CSSProperties,
}));

const uploadLabelNodeProps = computed<LabelHTMLAttributes>(() =>
  mergeAttrObjects(defaultUploadLabelProps.value, props.uploadLabelProps),
);

const defaultUploadInputProps = computed<InputHTMLAttributes>(() => ({
  class: 'ms-modern-background-modal__upload-input',
  style: {
    position: 'absolute',
    width: '1px',
    height: '1px',
    padding: 0,
    margin: '-1px',
    overflow: 'hidden',
    whiteSpace: 'nowrap',
    border: 0,
    opacity: 0,
    pointerEvents: 'none',
  } satisfies CSSProperties,
}));

const uploadInputNodeProps = computed<InputHTMLAttributes>(() =>
  mergeAttrObjects(defaultUploadInputProps.value, props.uploadInputProps),
);

const hiddenCanvasStyle = { display: 'none' } satisfies CSSProperties;

const defaultMainCanvasProps = computed<CanvasHTMLAttributes>(() => ({
  class: 'ms-modern-background-modal__main-canvas',
  style: hiddenCanvasStyle,
}));

const mainCanvasNodeProps = computed<CanvasHTMLAttributes>(() =>
  mergeAttrObjects(defaultMainCanvasProps.value, props.mainCanvasProps),
);

const defaultBackgroundCanvasProps = computed<CanvasHTMLAttributes>(() => ({
  class: 'ms-modern-background-modal__background-canvas',
  style: {
    width: '100%',
    aspectRatio: '16 / 9',
    height: isCompactViewport ? '112px' : 'auto',
    maxHeight: isCompactViewport ? '112px' : 'min(34vh, 280px)',
    borderRadius: '12px',
    background: 'var(--ms-modern-field-background)',
    boxShadow: 'var(--ms-modern-shadow-soft)',
    display: showBackgroundCanvas.value ? 'block' : 'none',
  } satisfies CSSProperties,
}));

const backgroundCanvasNodeProps = computed<CanvasHTMLAttributes>(() => {
  const merged = mergeAttrObjects(defaultBackgroundCanvasProps.value, props.backgroundCanvasProps);
  return {
    ...merged,
    style: mergeStyleObjects(
      typeof merged.style === 'object' ? (merged.style as CSSProperties) : undefined,
      { display: showBackgroundCanvas.value ? 'block' : 'none' },
    ),
  };
});

const defaultCaptureVideoProps = computed<VideoHTMLAttributes>(() => ({
  class: 'ms-modern-background-modal__capture-video',
  muted: true,
  autoplay: true,
  playsinline: true,
  style: hiddenCanvasStyle,
}));

const captureVideoNodeProps = computed<VideoHTMLAttributes>(() =>
  mergeAttrObjects(defaultCaptureVideoProps.value, props.captureVideoProps),
);

const defaultPreviewVideoProps = computed<VideoHTMLAttributes>(() => ({
  class: 'ms-modern-background-modal__preview-video',
  muted: true,
  autoplay: true,
  playsinline: true,
  style: {
    width: '100%',
    aspectRatio: '16 / 9',
    objectFit: 'cover',
    height: isCompactViewport ? '112px' : 'auto',
    maxHeight: isCompactViewport ? '112px' : 'min(34vh, 280px)',
    borderRadius: '12px',
    background: 'var(--ms-modern-field-background)',
    boxShadow: 'var(--ms-modern-shadow-soft)',
    display: showPreviewVideo.value ? 'block' : 'none',
  } satisfies CSSProperties,
}));

const previewVideoNodeProps = computed<VideoHTMLAttributes>(() => {
  const merged = mergeAttrObjects(defaultPreviewVideoProps.value, props.previewVideoProps);
  return {
    ...merged,
    style: mergeStyleObjects(
      typeof merged.style === 'object' ? (merged.style as CSSProperties) : undefined,
      { display: showPreviewVideo.value ? 'block' : 'none' },
    ),
  };
});

const defaultLoadingOverlayProps = computed<HTMLAttributes>(() => ({
  class: 'ms-modern-background-modal__loading',
  style: {
    position: 'absolute',
    inset: 0,
    display: isLoading.value ? 'flex' : 'none',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: '12px',
    background: 'rgba(8, 13, 23, 0.46)',
    backdropFilter: 'blur(4px)',
    WebkitBackdropFilter: 'blur(4px)',
  } satisfies CSSProperties,
}));

const loadingOverlayNodeProps = computed<HTMLAttributes>(() => {
  const merged = mergeAttrObjects(defaultLoadingOverlayProps.value, props.loadingOverlayProps);
  return {
    ...merged,
    style: mergeStyleObjects(
      typeof merged.style === 'object' ? (merged.style as CSSProperties) : undefined,
      { display: isLoading.value ? 'flex' : 'none' },
    ),
  };
});

const defaultButtonsWrapperProps = computed<HTMLAttributes>(() => ({
  class: 'ms-modern-background-modal__actions',
  style: {
    display: 'flex',
    gap: '10px',
    justifyContent: 'flex-end',
    flexWrap: 'wrap',
  } satisfies CSSProperties,
}));

const buttonsWrapperNodeProps = computed<HTMLAttributes>(() =>
  mergeAttrObjects(defaultButtonsWrapperProps.value, props.buttonsWrapperProps),
);

const defaultApplyButtonProps = computed<ButtonHTMLAttributes>(() => ({
  class: 'ms-modern-background-modal__apply',
  style: {
    minHeight: '34px',
    minWidth: '110px',
    borderRadius: '9999px',
    border: '1px solid var(--ms-modern-panel-border)',
    paddingInline: '14px',
    fontSize: '13px',
    background: 'var(--ms-modern-field-background)',
    color: 'var(--ms-modern-text-primary)',
    fontFamily: 'var(--ms-modern-font-family)',
    fontWeight: 600,
    boxShadow: 'var(--ms-modern-shadow-soft)',
    cursor: 'pointer',
  } satisfies CSSProperties,
}));

const applyButtonNodeProps = computed<ButtonHTMLAttributes>(() => {
  const merged = mergeAttrObjects(defaultApplyButtonProps.value, props.applyButtonProps);
  return {
    ...merged,
    style: mergeStyleObjects(
      typeof merged.style === 'object' ? (merged.style as CSSProperties) : undefined,
      { display: isApplyButtonVisible.value ? 'inline-flex' : 'none' },
    ),
  };
});

const defaultSaveButtonProps = computed<ButtonHTMLAttributes>(() => ({
  class: 'ms-modern-background-modal__save',
  style: {
    minHeight: '34px',
    minWidth: '110px',
    borderRadius: '9999px',
    border: 'none',
    paddingInline: '14px',
    fontSize: '13px',
    background:
      'linear-gradient(135deg, var(--ms-modern-brand-primary) 0%, var(--ms-modern-brand-secondary) 55%, var(--ms-modern-accent) 100%)',
    color: 'var(--ms-room-on-accent, #ffffff)',
    fontFamily: 'var(--ms-modern-font-family)',
    fontWeight: 600,
    boxShadow: 'var(--ms-modern-shadow-soft)',
    cursor: 'pointer',
  } satisfies CSSProperties,
}));

const saveButtonNodeProps = computed<ButtonHTMLAttributes>(() => {
  const merged = mergeAttrObjects(defaultSaveButtonProps.value, props.saveButtonProps);
  return {
    ...merged,
    style: mergeStyleObjects(
      typeof merged.style === 'object' ? (merged.style as CSSProperties) : undefined,
      { display: isSaveButtonVisible.value ? 'inline-flex' : 'none' },
    ),
  };
});

const defaultLoadingSpinner = computed<VNodeChild>(() =>
  props.loadingSpinner ??
  h('div', {
    class: 'ms-modern-background-modal__spinner',
    style: {
      width: '46px',
      height: '46px',
      borderRadius: '9999px',
      border: '4px solid rgba(255, 255, 255, 0.18)',
      borderTopColor: 'var(--ms-modern-brand-primary)',
      animation: 'spin 1s linear infinite',
    },
  }),
);

const thumbnailContainerStyle = computed<CSSProperties>(() => ({
  display: 'grid',
  gap: '6px',
}));

const statusPanelStyle = computed<CSSProperties>(() => ({
  display: 'grid',
  gap: '8px',
  padding: '12px 14px',
  borderRadius: '14px',
  border:
    guidanceTone.value === 'success'
      ? '1px solid color-mix(in srgb, var(--ms-modern-success, #22c55e) 32%, transparent)'
      : '1px solid color-mix(in srgb, var(--ms-modern-brand-primary, #3b82f6) 26%, transparent)',
  background:
    guidanceTone.value === 'success'
      ? 'color-mix(in srgb, var(--ms-modern-success, #22c55e) 12%, var(--ms-modern-panel-surface))'
      : 'color-mix(in srgb, var(--ms-modern-brand-primary, #3b82f6) 10%, var(--ms-modern-panel-surface))',
}));

const statusChipStyle = computed<CSSProperties>(() => ({
  width: 'fit-content',
  padding: '4px 10px',
  borderRadius: '9999px',
  fontFamily: 'var(--ms-modern-font-family)',
  fontSize: '0.68rem',
  fontWeight: 800,
  textTransform: 'uppercase',
  letterSpacing: '0.08em',
  color:
    guidanceTone.value === 'success'
      ? 'var(--ms-modern-success-contrast, #dcfce7)'
      : 'var(--ms-modern-text-primary)',
  background:
    guidanceTone.value === 'success'
      ? 'color-mix(in srgb, var(--ms-modern-success, #22c55e) 26%, transparent)'
      : 'color-mix(in srgb, var(--ms-modern-brand-primary, #3b82f6) 16%, transparent)',
}));

const statusCopyStyle = {
  margin: 0,
  fontFamily: 'var(--ms-modern-font-family)',
  fontSize: '0.84rem',
  lineHeight: 1.55,
  color: 'var(--ms-modern-text-primary)',
} satisfies CSSProperties;

const uploadPickerRowStyle = {
  display: 'flex',
  alignItems: 'center',
  gap: '10px',
  width: '100%',
  minWidth: 0,
  maxWidth: '100%',
  padding: '10px',
  borderRadius: '12px',
  border: '1px solid var(--ms-modern-field-border)',
  background: 'var(--ms-modern-field-background)',
  boxSizing: 'border-box',
} satisfies CSSProperties;

const uploadPickerButtonStyle = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  flexShrink: 0,
  minHeight: '38px',
  padding: '0 14px',
  borderRadius: '10px',
  background: 'color-mix(in srgb, var(--ms-modern-brand-primary) 18%, transparent)',
  border: '1px solid color-mix(in srgb, var(--ms-modern-brand-primary) 30%, transparent)',
  color: 'var(--ms-modern-text-primary)',
  fontFamily: 'var(--ms-modern-font-family)',
  fontSize: '0.8rem',
  fontWeight: 700,
  cursor: 'pointer',
} satisfies CSSProperties;

const uploadFileNameStyle = {
  flex: 1,
  minWidth: 0,
  fontFamily: 'var(--ms-modern-font-family)',
  fontSize: '0.8rem',
  color: 'var(--ms-modern-text-secondary)',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
} satisfies CSSProperties;

const uploadHelperTextStyle = {
  margin: 0,
  fontFamily: 'var(--ms-modern-font-family)',
  fontSize: '0.74rem',
  lineHeight: 1.45,
  color: 'var(--ms-modern-text-secondary)',
} satisfies CSSProperties;

const sectionEyebrowStyle = {
  margin: 0,
  fontFamily: 'var(--ms-modern-font-family)',
  fontSize: '0.7rem',
  fontWeight: 700,
  textTransform: 'uppercase',
  letterSpacing: '0.08em',
  color: 'var(--ms-modern-text-muted, #94a3b8)',
} satisfies CSSProperties;

const previewStageStyle = {
  position: 'relative',
  display: 'grid',
  gap: '8px',
  padding: '8px',
  borderRadius: '12px',
  border: '1px solid var(--ms-modern-panel-border)',
  background: 'color-mix(in srgb, var(--ms-modern-panel-surface) 72%, rgba(148, 163, 184, 0.2))',
} satisfies CSSProperties;

const thumbnailButtonStyle = (active: boolean, isNone = false): CSSProperties => ({
  width: '100%',
  minHeight: isCompactViewport ? '50px' : '56px',
  aspectRatio: isNone ? '1.3 / 1' : '16 / 10',
  padding: 0,
  borderRadius: '10px',
  border: active ? '2px solid var(--ms-modern-brand-primary)' : '1px solid var(--ms-modern-panel-border)',
  background: isNone ? 'var(--ms-modern-field-background)' : 'var(--ms-modern-panel-surface)',
  boxShadow: active ? '0 0 0 3px color-mix(in srgb, var(--ms-modern-brand-primary) 20%, transparent)' : 'none',
  overflow: 'hidden',
  cursor: 'pointer',
});

const handleCloseClick = (event: MouseEvent) => {
  (props.closeButtonProps?.onClick as ((event: MouseEvent) => void) | undefined)?.(event);
  if (!event.defaultPrevented) {
    props.onClose();
  }
};

const handleApplyClick = (event: MouseEvent) => {
  (props.applyButtonProps?.onClick as ((event: MouseEvent) => void) | undefined)?.(event);
  if (!event.defaultPrevented) {
    void applyBackground();
  }
};

const handleSaveClick = (event: MouseEvent) => {
  (props.saveButtonProps?.onClick as ((event: MouseEvent) => void) | undefined)?.(event);
  if (!event.defaultPrevented) {
    void saveBackground();
  }
};

const createThumbnailNodes = () => {
  const nodes = defaultBackgroundEntries.map((entry) => {
    const thumbnailSrc = `https://mediasfu.com/images/backgrounds/${entry.thumb}`;
    const { previewSrc, fullSrc } = chooseResolutionSource(entry);
    const isActive = selectedImage.value.includes(entry.id);

    return h(
      'button',
      {
        type: 'button',
        style: thumbnailButtonStyle(isActive),
        onClick: () => {
          void loadImageToCanvas(previewSrc, fullSrc);
        },
      },
      [
        h('img', {
          src: thumbnailSrc,
          alt: entry.id,
          style: {
            width: '100%',
            height: '100%',
            objectFit: 'cover',
          } satisfies CSSProperties,
        }),
      ],
    );
  });

  nodes.push(
    h(
      'button',
      {
        type: 'button',
        'aria-label': 'Blur background',
        style: thumbnailButtonStyle(isVirtualBackgroundBlur(selectedImage.value), true),
        onClick: handleBlurBackground,
      },
      h(
        'span',
        {
          style: {
            display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', height: '100%',
            fontFamily: 'var(--ms-modern-font-family)', fontSize: '0.85rem', fontWeight: 600,
            color: 'var(--ms-modern-text-primary)', backdropFilter: 'blur(10px)',
            background: 'linear-gradient(135deg, rgba(var(--ms-room-secondary, 96, 165, 250), .35), rgba(15,23,42,.8))',
          } satisfies CSSProperties,
        },
        'Blur',
      ),
    ),
  );

  nodes.push(
    h(
      'button',
      {
        type: 'button',
        style: thumbnailButtonStyle(!selectedImage.value, true),
        onClick: handleNoBackground,
      },
      h(
        'span',
        {
          style: {
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: '100%',
            height: '100%',
            fontFamily: 'var(--ms-modern-font-family)',
            fontSize: '0.85rem',
            fontWeight: 600,
            color: 'var(--ms-modern-text-secondary)',
          } satisfies CSSProperties,
        },
        'None',
      ),
    ),
  );

  if (customImage.value) {
    nodes.push(
      h(
        'button',
        {
          type: 'button',
          style: thumbnailButtonStyle(selectedImage.value === customImage.value),
          onClick: () => {
            void loadImageToCanvas(customImage.value, customImage.value);
          },
        },
        [
          h('img', {
            src: customImage.value,
            alt: 'Custom background',
            style: {
              width: '100%',
              height: '100%',
              objectFit: 'cover',
            } satisfies CSSProperties,
          }),
        ],
      ),
    );
  }

  return nodes;
};

const createDefaultHeaderNode = () => {
  const defaultCloseIcon = props.closeIconComponent ?? h(FontAwesomeIcon, { icon: faTimes });

  return h('div', headerNodeProps.value, [
    h('h2', titleNodeProps.value, toRenderableChildren(normalizedTitle.value)),
    h(
      'button',
      {
        ...closeButtonNodeProps.value,
        type: 'button',
        onClick: handleCloseClick,
      },
      defaultCloseIcon,
    ),
  ]);
};

const createHeaderNode = (): VNodeChild =>
  props.renderHeader
    ? props.renderHeader({ defaultHeader: createDefaultHeaderNode(), onClose: props.onClose })
    : createDefaultHeaderNode();

const createDefaultButtonsNode = () =>
  h('div', buttonsWrapperNodeProps.value, [
    h(
      'button',
      {
        ...applyButtonNodeProps.value,
        id: 'applyBackgroundButton',
        ref: applyBackgroundButtonRef,
        type: 'button',
        disabled: isApplyButtonDisabled.value,
        onClick: handleApplyClick,
      },
        toRenderableChildren(applyButtonLabelNode.value),
    ),
    h(
      'button',
      {
        ...saveButtonNodeProps.value,
        id: 'saveBackgroundButton',
        ref: saveBackgroundButtonRef,
        type: 'button',
        disabled: isSaveButtonDisabled.value,
        onClick: handleSaveClick,
      },
        toRenderableChildren(normalizedSaveLabel.value),
    ),
  ]);

const createButtonsNode = (): VNodeChild =>
  props.renderButtons
    ? props.renderButtons({
        defaultButtons: createDefaultButtonsNode(),
        applyButtonRef: applyBackgroundButtonRef,
        saveButtonRef: saveBackgroundButtonRef,
      })
    : createDefaultButtonsNode();

const createDefaultBodyNode = () =>
  h('div', bodyNodeProps.value, [
    h('div', { style: statusPanelStyle.value }, [
      h('span', { style: statusChipStyle.value }, stageStatusCopy.value),
      h('p', { style: statusCopyStyle }, guidanceCopy.value),
    ]),
    h('div', { style: thumbnailContainerStyle.value }, [
      h('p', { style: sectionEyebrowStyle }, 'Built-in backgrounds'),
      h('div', imagesContainerNodeProps.value, createThumbnailNodes()),
    ]),
    h('div', uploadWrapperNodeProps.value, [
      h(
        'label',
        { ...uploadLabelNodeProps.value, for: 'ms-modern-background-upload' },
        toRenderableChildren(normalizedUploadLabel.value),
      ),
      h('input', {
        ...uploadInputNodeProps.value,
        id: 'ms-modern-background-upload',
        type: 'file',
        onChange: handleImageUpload,
      }),
      h('div', { style: uploadPickerRowStyle }, [
        h(
          'label',
          { for: 'ms-modern-background-upload', style: uploadPickerButtonStyle },
          'Choose image',
        ),
        h('span', { style: uploadFileNameStyle }, uploadFileName.value),
      ]),
      h('p', { style: uploadHelperTextStyle }, 'PNG and JPG files up to 2MB work best.'),
    ]),
    h('div', { style: thumbnailContainerStyle.value }, [
      h('p', { style: sectionEyebrowStyle }, 'Preview'),
      h('div', { style: previewStageStyle }, [
        h('canvas', {
          ...mainCanvasNodeProps.value,
          id: 'mainCanvas',
          ref: mainCanvasRef,
        }),
        h('canvas', {
          ...backgroundCanvasNodeProps.value,
          id: 'backgroundCanvas',
          ref: backgroundCanvasRef,
        }),
        h('video', {
          ...captureVideoNodeProps.value,
          id: 'captureVideo',
          ref: captureVideoRef,
        }),
        h('video', {
          ...previewVideoNodeProps.value,
          id: 'previewVideo',
          ref: videoPreviewRef,
        }),
        h('div', loadingOverlayNodeProps.value, [defaultLoadingSpinner.value]),
      ]),
    ]),
    createButtonsNode(),
  ]);

const createBodyNode = (): VNodeChild =>
  props.renderBody ? props.renderBody({ defaultBody: createDefaultBodyNode() }) : createDefaultBodyNode();

const createDefaultContentNode = () =>
  h('div', contentNodeProps.value, [
    createHeaderNode(),
    h('hr', dividerNodeProps.value),
    createBodyNode(),
  ]);

const createContentNode = (): VNodeChild =>
  props.renderContent
    ? props.renderContent({ defaultContent: createDefaultContentNode() })
    : createDefaultContentNode();

const renderOverlayNode = (): VNodeChild => {
  if (!props.isVisible && !shouldRetainProcessingSurface.value) {
    return null;
  }

  return h('div', roomTheme.value ? mergeAttrObjects({ style: roomTheme.value }, overlayNodeProps.value) : overlayNodeProps.value, [createContentNode()]);
};
</script>

<style scoped>
@keyframes spin {
  0% {
    transform: rotate(0deg);
  }

  100% {
    transform: rotate(360deg);
  }
}

.ms-modern-background-modal__body {
  scrollbar-width: thin;
  scrollbar-color: color-mix(in srgb, var(--ms-modern-text-muted, #94a3b8) 50%, transparent) transparent;
}

.ms-modern-background-modal__body::-webkit-scrollbar {
  width: 8px;
}

.ms-modern-background-modal__body::-webkit-scrollbar-track {
  background: transparent;
}

.ms-modern-background-modal__body::-webkit-scrollbar-thumb {
  background: color-mix(in srgb, var(--ms-modern-text-muted, #94a3b8) 42%, transparent);
  border-radius: 9999px;
}

.ms-modern-background-modal__upload-input::file-selector-button {
  margin-right: 10px;
  border: 0;
  border-radius: 8px;
  padding: 6px 10px;
  background: color-mix(in srgb, var(--ms-modern-brand-primary, #6366f1) 18%, var(--ms-modern-field-background));
  color: var(--ms-modern-text-primary);
  font: inherit;
  font-weight: 700;
}

.ms-modern-background-modal__upload {
  width: 100%;
  min-width: 0;
  max-width: 100%;
  overflow: hidden;
  box-sizing: border-box;
}

.ms-modern-background-modal__upload-input {
  display: block;
  inline-size: 100%;
  min-inline-size: 0;
  max-inline-size: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
