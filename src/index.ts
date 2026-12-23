// ============================================================================
// MediaSFU Vue - Main Package Exports
// ============================================================================

// The colors, spacing and fonts every room uses. They end up in dist/mediasfu-vue.css.
import './modern/theme/variables.css';

// Types - Export all type definitions
// What `onPreJoinError` receives when a room could not be created or joined.
export type { PreJoinError, OnPreJoinErrorType } from 'mediasfu-shared';
export * from './types/mediasfu';
export * from './types/ui-overrides';
export * from './types/socket';
export * from './types/renderable-component';

// Utilities - Room creation and joining helpers
export * from './utils/mediasfuRooms';
// Sign assist on MediaSFU Cloud rooms (mediasfu-shared): signAssist on create, then read or stop the assistant.
export { getSignAssistOnMediaSFU, stopSignAssistOnMediaSFU, resolveSignAssistApi } from 'mediasfu-shared';
// Change who signs or the output language while the room runs, and list the sign languages a create can ask for (mediasfu-shared 1.8.0+).
export {
  updateSignAssistSignersOnMediaSFU,
  updateSignAssistOutputLanguageOnMediaSFU,
  SIGN_ASSIST_SIGNER_RE,
  SIGN_ASSIST_MAX_SIGNERS,
  getSignAssistLanguagesOnMediaSFU,
  resolveSignAssistLanguagesApi,
} from 'mediasfu-shared';
// Personal sign assist: a participant turns on "Sign for me" and "Caption my signing" with their own room credential.
export {
  requestPersonalSignAssistOnMediaSFU,
  getPersonalSignAssistOnMediaSFU,
  resolvePersonalSignAssistApi,
  readPersonalSignAssistAnswer,
  readSignAvatarView,
  createSignAvatarFrameParser,
} from 'mediasfu-shared';
// Extras in, raw out: send server fields this SDK does not type yet, and read the whole reply.
export { buildMediaSFURequestBody, readMediaSFUReply, readMediaSFURefusal, MEDIASFU_PROTECTED_REQUEST_KEYS } from 'mediasfu-shared';
export type { MediaSFURequestExtra, MediaSFUReply, MediaSFUReplyRead } from 'mediasfu-shared';
export type {
  SignAssistRequest,
  SignAssistOptions,
  SignAssistRefusalCode,
  SignAssistCreateState,
  SignAssistCreateResult,
  SignAssistCaptionStream,
  SignAssistStatus,
  SignAssistOnMediaSFUOptions,
  SignAssistOnMediaSFUResult,
  SignAssistOnMediaSFUType,
  SignAssistLanguage,
  SignAssistLanguageFields,
  UpdateSignAssistSignersOptions,
  UpdateSignAssistSignersType,
  UpdateSignAssistOutputLanguageOptions,
  UpdateSignAssistOutputLanguageType,
  SignAssistLanguagesOptions,
  SignAssistLanguagesResult,
  GetSignAssistLanguagesType,
  PersonalSignAssistLink,
  PersonalSignAssistState,
  PersonalSignAssistRoom,
  PersonalSignAssistResult,
  PersonalSignAssistOptions,
  RequestPersonalSignAssistOptions,
  RequestPersonalSignAssistType,
  GetPersonalSignAssistType,
  ReadSignAvatarViewOptions,
  ReadSignAvatarViewResult,
} from 'mediasfu-shared';
export * from './utils/translationLanguages';

// Room lifecycle operations. These named exports let applications wire an
// authorized session without reaching into package-internal paths.
export {
  allMembers,
  clickAudio,
  clickScreenShare,
  clickVideo,
  confirmExit,
  createDeviceClient,
  launchConfirmExit,
  processConsumerTransports,
} from 'mediasfu-shared';
export type {
  AllMembersOptions,
  ClickAudioOptions,
  ClickScreenShareOptions,
  ClickVideoOptions,
  ConfirmExitOptions,
  CreateDeviceClientOptions,
  LaunchConfirmExitOptions,
  ProcessConsumerTransportsOptions,
} from 'mediasfu-shared';
export {
  joinRoomClient,
  type JoinRoomClientOptions,
} from './ProducerClient/producerClientEmits/joinRoomClient';

// Screen-share audio and media-socket connection errors (runtime in mediasfu-shared).
export {
  connectSendTransportScreenAudio,
  disconnectSendTransportScreenAudio,
  toggleScreenAudio,
  setScreenAudioVolume,
  isScreenAudioProducer,
  canCaptureDisplayAudio,
  MediaSocketConnectError,
  describeMediaSocketError,
  isRetryableMediaSocketError,
  isMediaSocketConnectError,
} from 'mediasfu-shared';
export type {
  ScreenAudioChoice,
  ScreenAudioMode,
  MediaSocketConnectPhase,
  MediaConnectionRejectionReason,
  MediaSocketConnectErrorDetails,
} from 'mediasfu-shared';
// Participant rejoin: "You joined from another tab or device." + credential reuse after a reload (mediasfu-shared).
export {
  sessionReplaced,
  wasSessionReplaced,
  clearSessionReplaced,
  SESSION_REPLACED_MESSAGE,
  SESSION_REPLACED_EVENT,
  rememberRejoinCredential,
  readRejoinCredential,
  readRejoinCredentialAsync,
  forgetRejoinCredential,
  setRejoinCredentialStorage,
  createMemoryRejoinCredentialStorage,
} from 'mediasfu-shared';
export type {
  SessionReplacedData,
  SessionReplacedOptions,
  SessionReplacedType,
  StoredRejoinCredential,
  RejoinCredentialStorage,
} from 'mediasfu-shared';
export { default as ScreenAudioPlayer } from './methods/utils/ScreenAudioPlayer/ScreenAudioPlayer.vue';
export type { ScreenAudioPlayerProps } from './methods/utils/ScreenAudioPlayer/ScreenAudioPlayer.vue';

// Services - Socket receive helpers and framework-level integrations
export * from './services/translationReceiveMethods';
export * from './services/liveSubtitleService';

// Consumers - Media and streaming functions
export * from './consumers/addVideosGrid';
export * from './consumers/consumerResume';
export * from './consumers/prepopulateUserMedia';

// ============================================================================
// Components - Export all components from their index files
// ============================================================================
export * from './components/mediasfuComponents';
export * from './components/displayComponents';
export * from './components/menuComponents';
export * from './components/recordingComponents';
export * from './components/requestsComponents';
export * from './components/waitingComponents';
export * from './components/displaySettingsComponents';
export * from './components/eventSettingsComponents';
export * from './components/coHostComponents';
export * from './components/participantsComponents';
export * from './components/messageComponents';
export * from './components/mediaSettingsComponents';
export * from './components/exitComponents';
export * from './components/miscComponents';
export * from './components/pollsComponents';
export * from './components/breakoutComponents';
export * from './components/whiteboardComponents';
export * from './components/screenboardComponents';

// BackgroundModal (no index.ts in folder)
export { default as BackgroundModal } from './components/backgroundComponents/BackgroundModal.vue';

// Modern UI entry components
export * from './modern/mediasfu_components';

// ============================================================================
// Vue Composables (Hooks)
// ============================================================================
export * from './composables/breakoutRoomsComposables';
export * from './composables/coHostComposables';
export * from './composables/displaySettingsComposables';
export * from './composables/exitComposables';
export * from './composables/mediaSettingsComposables';
export * from './composables/messageComposables';
export * from './composables/participantsComposables';
export * from './composables/panelistsComposables';
export * from './composables/pollsComposables';
export * from './composables/permissionsComposables';
export * from './composables/recordingComposables';
export * from './composables/requestsComposables';
export * from './composables/settingsComposables';
export * from './composables/waitingComposables';
export * from './composables/whiteboardComposables';

// Main composables
export { useBackgroundModal } from './composables/useBackgroundModal';
export { useMediasfu } from './composables/useMediasfu';
export { useMediasfuDemo } from './composables/useMediasfuDemo';
export { useMenuModal } from './composables/useMenuModal';
export { useUIOverrides } from './composables/useUIOverrides';

// Headless composition composable — the Vue equivalent of the React SDK
// hook, with matching field names so the guide's recipes transfer.
export { useMediasfuHeadless, default as useMediasfuHeadlessDefault } from './composables/useMediasfuHeadless';
export type { MediasfuHeadless } from './composables/useMediasfuHeadless';
