import type { Socket } from 'socket.io-client';
import type { types as MediasoupClientTypes } from 'mediasoup-client';
import type { SignAssistCreateResult, SignAssistRequest } from 'mediasfu-shared';

type Consumer = MediasoupClientTypes.Consumer;
type DtlsParameters = MediasoupClientTypes.DtlsParameters;
type IceCandidate = MediasoupClientTypes.IceCandidate;
type IceParameters = MediasoupClientTypes.IceParameters;
type ProducerCodecOptions = MediasoupClientTypes.ProducerCodecOptions;
type RtpCapabilities = MediasoupClientTypes.RtpCapabilities;
type RtpEncodingParameters = MediasoupClientTypes.RtpEncodingParameters;

// Note: Types like ConnectSendTransportScreenType, PrepopulateUserMediaType, etc.
// are defined in the Vue package's type system and imported where needed

export interface Participant {
  id?: string;
  audioID: string;
  videoID: string;
  ScreenID?: string;
  ScreenOn?: boolean;
  /** Producer id of this participant's screen-share audio, when they share it. */
  ScreenAudioID?: string;
  islevel?: string;
  isAdmin?: boolean;
  isHost?: boolean;
  name: string;
  muted?: boolean;
  isBanned?: boolean;
  isSuspended?: boolean;
  useBoard?: boolean;
  breakRoom?: number | null;
  [key: string]: any;
}

export interface Stream {
  producerId: string;
  muted?: boolean;
  stream?: MediaStream;
  socket_?: Socket;
  name?: string;
  [key: string]: any;
}

export interface Request {
  id: string;
  icon: string;
  name?: string;
  username?: string;
  [key: string]: any;
}

export interface RequestResponse {
  id: string;
  icon?: string;
  name?: string;
  username?: string;
  action?: string;
  type?: string;
  [key: string]: any;
}

export interface Transport {
  producerId: string;
  consumer: Consumer;
  socket_: Socket;
  serverConsumerTransportId: string;
  [key: string]: any;
}

export interface ScreenState {
  mainScreenPerson?: string;
  mainScreenProducerId?: string;
  mainScreenFilled: boolean;
  adminOnMainScreen: boolean;
}

export interface GridSizes {
  gridWidth?: number;
  gridHeight?: number;
  altGridWidth?: number;
  altGridHeight?: number;
}

export interface ComponentSizes {
  mainWidth: number;
  mainHeight: number;
  otherWidth: number;
  otherHeight: number;
}

export interface AudioDecibels {
  name: string;
  averageLoudness: number;
}

export type ShowAlert = (options: { message: string; type: 'success' | 'danger' | 'info'; duration?: number }) => void;

export interface CoHostResponsibility {
  name: string;
  value: boolean;
  dedicated: boolean;
}

export interface VidCons {
  width: number | { ideal?: number; max?: number; min?: number };
  height: number | { ideal?: number; max?: number; min?: number };
}

export type Settings = [string, string, string, string];

export interface Message {
  sender: string;
  receivers: string[];
  message: string;
  timestamp: string;
  group: boolean;
}

export type MainSpecs = {
  mediaOptions: string;
  audioOptions: string;
  videoOptions: string;
  videoType: string;
  videoOptimized: boolean;
  recordingDisplayType: 'video' | 'media' | 'all';
  addHLS: boolean;
};

export type DispSpecs = {
  nameTags: boolean;
  backgroundColor: string;
  nameTagsColor: string;
  orientationVideo: string;
};

export type TextSpecs = {
  addText: boolean;
  customText?: string;
  customTextPosition?: string;
  customTextColor?: string;
};

export interface UserRecordingParams {
  mainSpecs: MainSpecs;
  dispSpecs: DispSpecs;
  textSpecs?: TextSpecs;
}

export type AltDomains = {
  [key: string]: string;
};

export type RequestPermissionAudioType = () => Promise<string>;
export type RequestPermissionCameraType = () => Promise<string>;

export type ControlsPosition = 'topLeft' | 'topRight' | 'bottomLeft' | 'bottomRight';
export type InfoPosition = 'topLeft' | 'topRight' | 'bottomLeft' | 'bottomRight';

export interface Poll {
  id: string;
  question: string;
  type: string;
  options: string[];
  votes: number[];
  status: string;
  voters?: Record<string, number>;
  [key: string]: any;
}

export interface WaitingRoomParticipant {
  name: string;
  id: string;
}

export interface ModalPositionStyle {
  justifyContent: string;
  alignItems: string;
}

export interface OverlayPositionStyle {
  top?: number;
  left?: number;
  right?: number;
  bottom?: number;
}

export type EventType = 'conference' | 'webinar' | 'chat' | 'broadcast' | 'none';

export interface PollUpdatedData {
  polls?: Poll[];
  poll: Poll;
  status: string;
}

export interface BreakoutParticipant {
  name: string;
  breakRoom?: number | null;
}

export interface BreakoutRoomUpdatedData {
  forHost?: boolean;
  newRoom?: number;
  members?: Participant[];
  breakoutRooms?: BreakoutParticipant[][];
  status?: string;
}

export interface ConsumeSocket {
  [ip: string]: Socket;
}

export interface WhiteboardUser {
  name: string;
  useBoard: boolean;
}

export interface ShapePayload {
  type: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  thickness: number;
  lineType: string;
  [key: string]: any;
}

export interface Shapes {
  action: string;
  payload: ShapePayload;
}

export interface WhiteboardData {
  shapes: Shapes[];
  redoStack: Shapes[];
  undoStack: Shapes[];
  useImageBackground: boolean;
}

export type SeedData = {
  member?: string;
  host?: string;
  eventType?: EventType;
  participants?: Participant[];
  messages?: Message[];
  polls?: Poll[];
  breakoutRooms?: BreakoutParticipant[][];
  requests?: Request[];
  waitingList?: WaitingRoomParticipant[];
  whiteboardUsers?: WhiteboardUser[];
};

export interface MeetingRoomParams {
  backendAudioDenoise?: { enabled: boolean; profile?: 'arnndn' }; // Optional; omitted uses the account preset.
  itemPageLimit: number;
  mediaType: 'audio' | 'video';
  addCoHost: boolean;
  targetOrientation: 'landscape' | 'neutral' | 'portrait';
  targetOrientationHost: 'landscape' | 'neutral' | 'portrait';
  targetResolution: 'qhd' | 'fhd' | 'hd' | 'sd' | 'QnHD';
  targetResolutionHost: 'qhd' | 'fhd' | 'hd' | 'sd' | 'QnHD';
  type: EventType;
  audioSetting: 'allow' | 'approval' | 'disallow';
  videoSetting: 'allow' | 'approval' | 'disallow';
  screenshareSetting: 'allow' | 'approval' | 'disallow';
  chatSetting: 'allow' | 'disallow';
}

export interface RecordingParams {
  recordingAudioPausesLimit: number;
  recordingAudioSupport: boolean;
  recordingAudioPeopleLimit: number;
  recordingAudioParticipantsTimeLimit: number;
  recordingVideoPausesLimit: number;
  recordingVideoSupport: boolean;
  recordingVideoPeopleLimit: number;
  recordingVideoParticipantsTimeLimit: number;
  recordingAllParticipantsSupport: boolean;
  recordingVideoParticipantsSupport: boolean;
  recordingAllParticipantsFullRoomSupport: boolean;
  recordingVideoParticipantsFullRoomSupport: boolean;
  recordingPreferredOrientation: 'landscape' | 'portrait';
  recordingSupportForOtherOrientation: boolean;
  recordingMultiFormatsSupport: boolean;
  recordingHLSSupport: boolean;
  recordingAudioPausesCount?: number;
  recordingVideoPausesCount?: number;
}

export interface RecordParams {
  recordingAudioPausesLimit: number;
  recordingAudioPausesCount: number;
  recordingAudioSupport: boolean;
  recordingAudioPeopleLimit: number;
  recordingAudioParticipantsTimeLimit: number;
  recordingVideoPausesCount: number;
  recordingVideoPausesLimit: number;
  recordingVideoSupport: boolean;
  recordingVideoPeopleLimit: number;
  recordingVideoParticipantsTimeLimit: number;
  recordingAllParticipantsSupport: boolean;
  recordingVideoParticipantsSupport: boolean;
  recordingAllParticipantsFullRoomSupport: boolean;
  recordingVideoParticipantsFullRoomSupport: boolean;
  recordingPreferredOrientation: string;
  recordingSupportForOtherOrientation: boolean;
  recordingMultiFormatsSupport: boolean;
}

export type AParamsType = {
  encodings: RtpEncodingParameters[];
  codecOptions?: ProducerCodecOptions;
};

export type HParamsType = {
  encodings: RtpEncodingParameters[];
  codecOptions?: ProducerCodecOptions;
};

export type VParamsType = {
  encodings: RtpEncodingParameters[];
  codecOptions?: ProducerCodecOptions;
};

export type ScreenParamsType = {
  encodings: RtpEncodingParameters[];
  codecOptions?: ProducerCodecOptions;
};

export interface CreateRoomOptions {
  backendAudioDenoise?: { enabled: boolean; profile?: 'arnndn' };
  action: 'create' | 'join';
  meetingID: string;
  duration: number;
  capacity: number;
  userName: string;
  scheduledDate: number;
  secureCode: string;
  eventType: 'conference' | 'webinar' | 'chat' | 'broadcast';
  recordOnly: boolean;
  eventStatus: 'active' | 'inactive';
  startIndex: number;
  pageSize: number;
  safeRoom: boolean;
  autoStartSafeRoom: boolean;
  safeRoomAction: 'warn' | 'kick' | 'ban';
  dataBuffer: boolean;
  bufferType: 'images' | 'audio' | 'all';
  supportSIP: boolean;
  directionSIP: 'inbound' | 'outbound' | 'both';
  preferPCMA: boolean;
}

export interface CreateMediaSFURoomOptions {
  backendAudioDenoise?: { enabled: boolean; profile?: 'arnndn' };
  action: 'create';
  duration: number;
  capacity: number;
  userName: string;
  scheduledDate?: number;
  secureCode?: string;
  eventType?: 'conference' | 'webinar' | 'chat' | 'broadcast';
  meetingRoomParams?: MeetingRoomParams;
  recordingParams?: RecordingParams;
  recordOnly?: boolean;
  safeRoom?: boolean;
  autoStartSafeRoom?: boolean;
  safeRoomAction?: 'warn' | 'kick' | 'ban';
  dataBuffer?: boolean;
  bufferType?: 'images' | 'audio' | 'all';
  supportSIP?: boolean;
  directionSIP?: 'inbound' | 'outbound' | 'both';
  preferPCMA?: boolean;
  /**
   * Preferred media continent. Without `regionStrict` this is best-effort: the room may be placed elsewhere when no
   * healthy media server is available there.
   */
  region?: 'asia' | 'europe' | 'us' | 'general';
  /**
   * With a continent `region`, place media only there; the create fails (HTTP 503, code `region-unavailable`) instead
   * of falling back. Needs a server release that supports it (older servers refuse with `region-strict-unsupported`).
   */
  regionStrict?: boolean;
  /** Turn the room's waiting room on: participants wait until the host admits them. Default false. */
  waitRoom?: boolean;
  /**
   * Ask for the sign-language assistant in this room (MediaSFU Cloud, production API key). `true` reads the creating
   * user's signing; an object picks who is read and what the assistant adds. Billed per started minute from the
   * account's sign credit only. Without enough credit the create is refused (`code: 'SIGN_CREDITS_REQUIRED'`) unless
   * `required: false`, in which case the room opens and `signAssist.state` is `'refused'` with the reason.
   */
  signAssist?: SignAssistRequest;
  /**
   * Fields to send beside the typed ones, for server fields this SDK does not type yet. Typed fields that are set win;
   * `action`, `userName`, `meetingID` and the credentials can never be set here. The server validates them.
   */
  extra?: Record<string, unknown>;
}

export interface JoinMediaSFURoomOptions {
  action: 'join';
  meetingID: string;
  userName: string;
  secureCode?: string;
  /** Fields to send beside the typed ones (see `CreateMediaSFURoomOptions.extra`). */
  extra?: Record<string, unknown>;
}

export interface ResponseJoinLocalRoom {
  /** Authoritative configured room capacity, when supplied by the server. */
  capacity?: number;
  rtpCapabilities?: RtpCapabilities | null;
  isHost: boolean;
  eventStarted: boolean;
  isBanned: boolean;
  hostNotJoined: boolean;
  eventRoomParams: MeetingRoomParams;
  recordingParams: RecordingParams;
  secureCode: string;
  mediasfuURL: string;
  apiKey: string;
  apiUserName: string;
  allowRecord: boolean;
}

export interface ResponseJoinRoom {
  /** Authoritative configured room capacity, when supplied by the server. */
  capacity?: number;
  rtpCapabilities?: RtpCapabilities | null;
  success: boolean;
  roomRecvIPs: string[];
  meetingRoomParams: MeetingRoomParams;
  recordingParams: RecordingParams;
  secureCode: string;
  recordOnly: boolean;
  isHost: boolean;
  safeRoom: boolean;
  autoStartSafeRoom: boolean;
  safeRoomStarted: boolean;
  safeRoomEnded: boolean;
  reason?: string;
  banned?: boolean;
  suspended?: boolean;
  noAdmin?: boolean;
  /** The media server accepts screen-share audio (`mediaTag: "screen-audio"`). */
  supportsScreenAudio?: boolean;
}

export interface AllMembersData {
  members: Participant[];
  requests: Request[];
  coHost?: string;
  coHostResponsibilities: CoHostResponsibility[];
}

export interface AllMembersRestData {
  members: Participant[];
  settings: Settings;
  coHost?: string;
  coHostResponsibilities: CoHostResponsibility[];
}

export interface UserWaitingData {
  name: string;
}

export interface AllWaitingRoomMembersData {
  waitingParticipants?: WaitingRoomParticipant[];
  waitingParticipantss?: WaitingRoomParticipant[];
}

export interface BanData {
  name: string;
}

export interface UpdatedCoHostData {
  coHost: string;
  coHostResponsibilities: CoHostResponsibility[];
}

export interface ParticipantRequestedData {
  userRequest: Request;
}

export interface ScreenProducerIdData {
  producerId: string;
}

export interface UpdateMediaSettingsData {
  settings: Settings;
}

export interface ProducerMediaPausedData {
  producerId: string;
  kind: 'audio';
  name: string;
}

export interface ProducerMediaResumedData {
  kind: 'audio';
  name: string;
}

export interface ProducerMediaClosedData {
  producerId: string;
  kind: 'audio' | 'video' | 'screenshare';
  name: string;
}

export interface ControlMediaHostData {
  type: 'all' | 'audio' | 'video' | 'screenshare';
}

export interface ReceiveMessageData {
  message: Message;
}

export interface MeetingTimeRemainingData {
  timeRemaining: number;
}

export interface MeetingStillThereData {
  timeRemaining: number;
}

export interface UpdateConsumingDomainsData {
  domains: string[];
  alt_domains: AltDomains;
}

export interface RecordingNoticeData {
  state: string;
  userRecordingParam: UserRecordingParams;
  pauseCount: number;
  timeDone: number;
}

export interface TimeLeftRecordingData {
  timeLeft: number;
}

export interface StoppedRecordingData {
  state: string;
  reason?: string;
}

export interface HostRequestResponseData {
  requestResponse: RequestResponse;
}

export interface SafeRoomNoticeData {
  state: string;
}

export interface UnSafeData {
  time: number;
  evidence: RecordingImageData;
}

export interface UnsafeAlertData {
  name: string;
}

export interface DataBufferNotice {
  state: string;
}

export interface AudioData {
  audioBuffer: AudioBuffer;
}

export interface RecordingImageData {
  jpegBuffer: ImageData;
}

export type StyleDictionary = Record<string, string | number | undefined>;

export interface CustomVideoCardOptions {
  participant: Participant;
  stream: MediaStream | null;
  width: number;
  height: number;
  imageSize?: number;
  doMirror?: string;
  showControls?: boolean;
  showInfo?: boolean;
  name?: string;
  backgroundColor?: string;
  onVideoPress?: () => void;
  parameters?: any;
}

export interface CustomAudioCardOptions {
  name: string;
  barColor: boolean;
  textColor: string;
  imageSource: string;
  roundedImage: boolean;
  imageStyle?: StyleDictionary;
  parameters?: any;
}

export interface CustomMiniCardOptions {
  initials: string;
  fontSize: string | number;
  customStyle?: boolean;
  name: string;
  showVideoIcon: boolean;
  showAudioIcon: boolean;
  imageSource: string;
  roundedImage: boolean;
  imageStyle?: StyleDictionary;
  parameters?: any;
}

export interface CustomPreJoinPageOptions {
  localLink?: string;
  connectMediaSFU?: boolean;
  parameters: any;
  credentials?: { apiUserName: string; apiKey: string };
  returnUI?: boolean;
  noUIPreJoinOptions?: CreateMediaSFURoomOptions | JoinMediaSFURoomOptions;
  createMediaSFURoom?: any;
  joinMediaSFURoom?: any;
}

export type CustomRenderer<Result, Options> = (options: Options) => Result;

export interface ButtonTouch<TIcon = unknown, TElement = unknown> {
  name?: string;
  icon?: TIcon;
  alternateIcon?: TIcon;
  onPress?: () => void;
  backgroundColor?: {
    default?: string;
  };
  active?: boolean;
  alternateIconComponent?: TElement;
  iconComponent?: TElement;
  customComponent?: TElement;
  color?: string;
  activeColor?: string;
  inActiveColor?: string;
  show?: boolean;
  disabled?: boolean;
}

export interface CustomButton<TIcon = unknown, TElement = unknown> {
  action: () => void;
  show: boolean;
  backgroundColor?: string;
  disabled?: boolean;
  icon?: TIcon;
  iconStyle?: Record<string, any>;
  text?: string;
  textStyle?: Record<string, any>;
  customComponent?: TElement;
}

export interface CustomButtonsOptions<TIcon = unknown, TElement = unknown> {
  buttons: CustomButton<TIcon, TElement>[];
}

export interface WhiteboardUpdatedData {
  status: 'started' | 'ended';
  whiteboardUsers: WhiteboardUser[];
  members: Participant[];
  whiteboardData: WhiteboardData;
}

export interface WhiteboardActionData {
  action: string;
  payload: ShapePayload;
}

export type Shape = Shapes;

export type CreateWebRTCTransportResponse = {
  id: string;
  dtlsParameters: DtlsParameters;
  iceCandidates: IceCandidate[];
  iceParameters: IceParameters;
  error?: string;
};

// Additional types needed by Vue components
export interface PreJoinPageParameters {
  imgSrc?: string;
  eventType?: EventType;
  showAlert?: ShowAlert;
  updateIsLoadingModalVisible: (visible: boolean) => void;
  connectSocket: any; // ConnectSocketType - avoiding circular dependency
  connectLocalSocket?: any; // ConnectLocalSocketType - avoiding circular dependency
  updateSocket: (socket: Socket) => void;
  updateLocalSocket?: (socket: Socket) => void;
  updateValidated: (validated: boolean) => void;
  updateEventType?: (eventType: EventType) => void;
  updateApiUserName: (userName: string) => void;
  updateApiToken: (token: string) => void;
  updateLink: (link: string) => void;
  updateRoomName: (roomName: string) => void;
  updateMember: (member: string) => void;
}

export interface Credentials {
  apiUserName: string;
  apiKey: string;
}

export interface CreateJoinRoomResponse {
  message: string;
  roomName: string;
  secureCode?: string;
  publicURL: string;
  link: string;
  secret: string;
  success: boolean;
  /** The sign-language assistant's state, when the create asked for `signAssist`. */
  signAssist?: SignAssistCreateResult;
}

export interface CreateJoinRoomError {
  error: string;
  success?: boolean;
  /** The server's refusal code, when it sent one (for example `SIGN_CREDITS_REQUIRED`). */
  code?: string;
  /** The HTTP status of a refused request. */
  status?: number;
}

export interface CreateJoinRoomResult {
  data: CreateJoinRoomResponse | CreateJoinRoomError | null;
  success: boolean;
  /** The server's whole JSON reply, as received, on success and on refusal. Absent when it was not a JSON object. */
  raw?: Record<string, unknown>;
}

export type CreateJoinRoomType = (options: {
  payload: CreateMediaSFURoomOptions | JoinMediaSFURoomOptions;
  apiUserName: string;
  apiKey: string;
  localLink?: string;
}) => Promise<CreateJoinRoomResult>;

export type CreateRoomOnMediaSFUType = (options: {
  payload: CreateMediaSFURoomOptions;
  apiUserName: string;
  apiKey: string;
  localLink?: string;
}) => Promise<CreateJoinRoomResult>;

export type JoinRoomOnMediaSFUType = (options: {
  payload: JoinMediaSFURoomOptions;
  apiUserName: string;
  apiKey: string;
  localLink?: string;
}) => Promise<CreateJoinRoomResult>;

export interface WelcomePageParameters {
  imgSrc?: string;
  showAlert?: ShowAlert;
  updateIsLoadingModalVisible: (visible: boolean) => void;
  connectSocket: any; // ConnectSocketType - avoiding circular dependency
  updateSocket: (socket: Socket) => void;
  updateValidated: (validated: boolean) => void;
  updateApiUserName: (apiUserName: string) => void;
  updateApiToken: (apiToken: string) => void;
  updateLink: (link: string) => void;
  updateRoomName: (roomName: string) => void;
  updateMember: (userName: string) => void;
}

export interface PreJoinPageOptions {
  localLink?: string;
  connectMediaSFU?: boolean;
  parameters: PreJoinPageParameters;
  credentials?: Credentials;
  returnUI?: boolean;
  noUIPreJoinOptions?: CreateMediaSFURoomOptions | JoinMediaSFURoomOptions;
  createMediaSFURoom?: CreateRoomOnMediaSFUType;
  joinMediaSFURoom?: JoinRoomOnMediaSFUType;
}

export interface ResponseLocalConnection {
  socket?: Socket;
  data?: ResponseLocalConnectionData;
}

export interface ResponseLocalConnectionData {
  socketId: string;
  mode: string;
  apiUserName?: string;
  apiKey?: string;
  allowRecord: boolean;
  meetingRoomParams_: MeetingRoomParams;
  recordingParams_: RecordingParams;
}

export type SleepType = (options: { ms: number }) => Promise<void>;

// Participant method types
export type MuteParticipantsType = (options: any) => Promise<void>;
export type MessageParticipantsType = (options: any) => void;
export type RemoveParticipantsType = (options: any) => Promise<void>;

// Consumer types - import from consumer-types file
export * from './consumer-types';
