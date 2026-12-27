# MediaSFU Vue SDK

Build Vue 3 meetings, webinars, broadcasts, chat rooms, classrooms, live-sales
experiences, podcasts, and other app-owned real-time products. MediaSFU manages
signaling, WebRTC transports, room state, and media lifecycle; your application
can keep the supplied UI, replace selected surfaces, or render everything.

`mediasfu-vue` is a Vue 3 WebRTC SDK for video conferencing, video calls,
webinars, interactive live streaming, screen sharing, recording, whiteboards,
polls, breakout rooms, chat, translation-aware rooms, AI-assisted experiences,
prebuilt UI, component overrides, and fully headless custom UI.

## What people get in your app

One room for people who otherwise couldn't talk to each other. Turn on what you need:

- **[Sign language](https://mediasfu.com/sign-language).** A 3D avatar signs what people say, in American or British Sign Language. Signing in ASL becomes captions and a voice (beta).
- **[Live translation](https://mediasfu.com/live-translation-api).** Everyone speaks their own language and hears the others in theirs, with live captions, in 50+ languages.
- **[AI agents by web and phone](https://mediasfu.com/ai-agents).** They hold a real conversation. You read along live, and a person can take over mid-call.
- **[Widgets](https://mediasfu.com/widgets/).** Calls and AI agents to embed in your website.

**Already meeting in Zoom, Teams or Google Meet?** [Meeting Assist](https://mediasfu.com/meeting-assist) adds live translation, captions and AI notes to the call you are in, with the Chrome extension or the MediaSFU app on Windows, Mac, Linux, iPhone and Android. Nobody else in the call installs anything. It is a MediaSFU product of its own, beside this SDK.

**New here?** [Vue guide](https://mediasfu.com/docs/sdks/vue/) · [All SDKs](https://mediasfu.com/docs/sdks/) · [Recipes to copy](https://mediasfu.com/docs/usage/copy-paste-recipes/)

<p align="center">
  <a href="https://mediasfu.com/storybook/?path=/story/mediasfu-components-modern-mediasfu-generic--default">
    <img src="https://mediasfu.com/images/demos/showcase_all.webp" width="960" alt="MediaSFU product showcase: calls, classrooms, broadcasts, live commerce, and AI experiences" />
  </a>
</p>

<p align="center"><a href="https://mediasfu.com/storybook/?path=/story/mediasfu-components-modern-mediasfu-generic--default">Open the live ModernMediasfuGeneric preview →</a></p>

## Install

```bash
npm install mediasfu-vue
```

Load the styles once, in `src/main.ts` where you mount the app. In a new app, replace everything in `src/style.css` with
`body { margin: 0; }`, or the template's page styles push the room to one side:

```ts
import { createApp } from 'vue';
import 'mediasfu-vue/dist/mediasfu-vue.css';
import './style.css';
import App from './App.vue';

createApp(App).mount('#app');
```

## Sign language in every conversation

<a href="https://mediasfu.com/sign-language"><img align="right" width="220" src="https://mediasfu.com/images/usecases/sign-assist-signer-560.webp" alt="A woman signs hello to her camera"></a>

Deaf and hearing people meet in the same room, each in their own language.

- **Speech becomes signing.** A 3D avatar signs what people say, in American (ASL) or British Sign Language (BSL).
- **Signing becomes captions and a voice (beta).** Someone signs ASL to an ordinary camera, one sign at a time for now. Everyone reads it, and can hear it, in English or over 90 other languages.
- **One field on your server.** Your app doesn't change: the room it already shows has the avatar and the captions.

```ts
// On your server, with your account's API key: npm install mediasfu-shared
import {
  createRoomOnMediaSFU,
  getSignAssistOnMediaSFU,
  stopSignAssistOnMediaSFU,
} from 'mediasfu-shared/methods';

const account = {
  apiUserName: process.env.MEDIASFU_API_USERNAME!,
  apiKey: process.env.MEDIASFU_API_KEY!,
};

const created = await createRoomOnMediaSFU({
  payload: {
    action: 'create', userName: 'dana', duration: 60, capacity: 10, eventType: 'conference',
    signAssist: {
      signers: ['dana'],
      avatar: true,
      voice: true, // also speak what is signed
      outputLanguage: 'es', // captions and voice from signing; English when left out
    },
  },
  ...account,
});

if (!created.success || !created.data || !('roomName' in created.data)) {
  throw new Error(JSON.stringify(created.data)); // for example SIGN_ASSIST_NOT_ENABLED
}
const { roomName } = created.data;

// While the room runs: state, minutes and charge so far. Or stop it early.
await getSignAssistOnMediaSFU({ roomName, ...account });
await stopSignAssistOnMediaSFU({ roomName, ...account });
```

`signers` are the user names whose signing is read. For BSL, use `signLanguage: 'bfi'` with `signers: []`: the avatar signs
what is said.

In meetings from $0.06 a minute for the avatar alone. This example, with one person signing, the avatar and the voice, is
$0.25 a minute. On any paid plan, and we turn it on for your account when you ask. [All prices](https://mediasfu.com/docs/usage/sign-assist-pricing/)

**[See it](https://mediasfu.com/sign-language)** · **[API](https://mediasfu.com/sign-language-api)** · **[Guide](https://mediasfu.com/docs/usage/sign-assist/)** · **[Request access](https://mediasfu.com/support)**

## Choose your integration level

| Goal | Start with |
| --- | --- |
| Ship a complete room in one line | `MediasfuRoom` |
| Use a classic room for one kind of event | `MediasfuGeneric`, `MediasfuConference`, `MediasfuWebinar`, `MediasfuBroadcast`, or `MediasfuChat` |
| Use the premium themed shell | `ModernMediasfuGeneric` |
| Brand selected cards, controls, or modals | `uiOverrides` and custom card props |
| Replace the complete visible workspace | `customComponent` |
| Own rendering, state, and controls | `useMediasfuRoom()`, or `:return-u-i="false"` with `useMediasfuHeadless()` |

## First working room

```vue
<script setup lang="ts">
import { MediasfuRoom } from 'mediasfu-vue';
</script>

<template>
  <MediasfuRoom :credentials="{ apiUserName: 'your-api-username', apiKey: 'your-64-character-api-key' }" />
</template>
```

That is a complete room: the Create / Join form, video, chat, screen sharing and leave.

**In your app, the key stays on your server.** Give the address of your two routes in place of `credentials`. With a
name, the person goes straight in:

```vue
<script setup lang="ts">
import { MediasfuRoom } from 'mediasfu-vue';
import { useRouter } from 'vue-router';

const router = useRouter();
</script>

<template>
  <!-- preset: call, meeting, webinar, broadcast or audio -->
  <!-- Leave out room to create one. Leave out name to show the form. -->
  <MediasfuRoom
    preset="call"
    room="p12345678"
    name="ava"
    server="/api/mediasfu"
    :config="{
      logo: '/logo.svg',
      colors: { accent: '#0f766e', background: '#06121a' },
      hide: ['record', 'polls'],
      start: { microphone: true, camera: true },
    }"
    @error="(error) => console.warn(error.message)"
    @ended="router.push('/thank-you')"
  />
</template>
```

Everything is optional, and your editor offers every value. `MediasfuRoom` also takes all options of
`ModernMediasfuGeneric`, the room underneath it, such as `:ui-overrides`. Rooms you already have keep working as they are.

`server="/api/mediasfu"` sends `POST /api/mediasfu/create-room` and `POST /api/mediasfu/join-room` with the room request as
JSON. Your routes add your key, pass the request to MediaSFU, and answer `{ success: true, data }` with MediaSFU's answer in
`data`, or `{ success: false, error }`. The [guide](https://mediasfu.com/docs/usage/secure-backend-proxy/) has the complete
server to copy. What people may do in the room, and sign language, are decided there too: they are fields of the create
request. Send your own sign-in along with
`:server="{ url: '/api/mediasfu', headers: () => ({ Authorization: token }) }"`.

Use inline credentials only on your own computer: anyone who opens the page can read them. For
MediaSFU Open, pass `local-link` instead.

### The options you need first

| You want to | `MediasfuRoom` | `ModernMediasfuGeneric` |
| --- | --- | --- |
| Try it on your own computer | `:credentials` | `:credentials` |
| Keep the key on your server | `server` | `:create-media-s-f-u-room` and `:join-media-s-f-u-room`, both |
| Skip the form: name and room come from your app | `name` and `room` | [example](#skip-the-join-form) |
| Say how long a new room lasts and how many fit | `:new-room="{ duration: 60, capacity: 10 }"` | in `:no-u-i-pre-join-options` |
| Show your logo, your colors, a light room | `:config` | `:config` |
| Leave out buttons | `config.hide`, or a `preset` | `config.hide` |
| Start with the microphone or camera on | `config.start` | `config.start` |
| Know why a room did not start | `@error` | `@pre-join-error` |
| Know when the call is over | `@ended` | `@room-ended`, with `:reload-on-exit="false"` |
| Replace a button, a card or a window | `:ui-overrides` | `:ui-overrides` |
| Change every color, spacing and font | the `--ms-modern-...` variables ([example](#colors-and-font)) | the same |
| Use your own MediaSFU Open server | `local-link` | `local-link` |
| Put the room into a part of your page | `:container-width-fraction`, `:container-height-fraction` | the same |
| Build every screen yourself | [`useMediasfuRoom()`](#your-own-screens) | `useMediasfuHeadless()` |

In a template, `returnUI` is written `return-u-i` and `createMediaSFURoom` is `create-media-s-f-u-room`: every capital
letter gets its own dash. A misspelt option of `MediasfuRoom` is named in the browser console.

### Your own screens

The people, their video, the controls and the error in one call. `engine` is the connection and everybody's sound; put it
anywhere, it shows nothing:

```vue
<script setup lang="ts">
import { useMediasfuRoom } from 'mediasfu-vue';
import Tile from './Tile.vue';

const { engine, people, controls, micOn, error } = useMediasfuRoom({
  room: 'p12345678',
  name: 'ava',
  server: '/api/mediasfu',
});
</script>

<template>
  <component :is="engine" />
  <Tile v-for="person in people" :key="person.name" :person="person" />
  <button @click="controls.toggleMic()">{{ micOn ? 'Mute' : 'Unmute' }}</button>
  <p v-if="error">{{ error.message }}</p>
</template>
```

`Tile` is yours: `person.video` is a stream for a `<video>` (`:srcObject="person.video"`), or `null` while the camera is
off. After an error or after leaving, `retry()` starts again. `ended` says that the person is out of the room.

### Hide a button

```vue
<MediasfuRoom server="/api/mediasfu" :config="{ hide: ['screenShare', 'record'] }" />
```

The parts are `microphone`, `camera`, `screenShare`, `leave`, `people`, `chat`, `menu`, `record`, `polls`, `whiteboard`,
`breakoutRooms`, `translation`, `invite`, `devices`, `display`, `theme`, `eventSettings`, `requests`, `waiting`, `coHost`,
`permissions` and `panelists`. Hiding a button does not take the right away: set that when your server creates the room, or
as the host.

### Know when the room ended

```vue
<ModernMediasfuGeneric :reload-on-exit="false" @room-ended="router.push('/thank-you')" />
```

`@room-ended` runs once when this person is out of the room: they left, were removed, or the room ended. By default the
page reloads after a call. `:reload-on-exit="false"` keeps your app where it is. `MediasfuRoom` never reloads the page.

When your app takes `MediasfuRoom` (or the `engine` of your own screens) off the page, the person leaves the call:
microphone, camera and connection stop, and the others see it at once. A host who leaves this way does not end the room.
For `ModernMediasfuGeneric`, turn it on with `leave-on-unmount`.

### Skip the join form

`<MediasfuRoom :room="roomName" :name="userName" server="/api/mediasfu" />` does it. With `ModernMediasfuGeneric`:

```vue
<script setup lang="ts">
import {
  ModernMediasfuGeneric,
  ModernMediasfuGenericHead,
  useMediasfuHeadless,
} from 'mediasfu-vue';
import { createMediaSFURoom, joinMediaSFURoom } from './room-proxy'; // see the next section

const props = defineProps<{ roomName: string; userName: string }>();
const room = useMediasfuHeadless();
</script>

<template>
  <ModernMediasfuGenericHead :parameters="room.parameters.value" />
  <ModernMediasfuGeneric
    :return-u-i="false"
    :render-u-i-externally="true"
    :no-u-i-pre-join-options="{ action: 'join', meetingID: props.roomName, userName: props.userName }"
    :create-media-s-f-u-room="createMediaSFURoom"
    :join-media-s-f-u-room="joinMediaSFURoom"
    :source-parameters="room.sourceParameters"
    :update-source-parameters="room.updateSourceParameters"
    @media-changed="room.onMediaChanged"
    @pre-join-error="(error) => console.error(error.message)"
  />
</template>
```

To create the room instead, pass
`{ action: 'create', userName, duration: 60, capacity: 10, eventType: 'conference' }`. A `userName` has 2 to 10 letters or
digits and starts with a letter.

### Colors and font

Every room reads its look from CSS variables. Set the ones you want in your own stylesheet; yours always win:

```css
:root {
  --ms-modern-brand-primary: #0f766e;
  --ms-modern-brand-secondary: #0ea5e9;
  --ms-modern-page-background: #06121a;
  --ms-modern-text-primary: #f8fafc;
  --ms-modern-font-family: 'Inter', sans-serif;
}
```

The full list is in `node_modules/mediasfu-vue/src/modern/theme/variables.css`. For two colors in one room only, use
`config.colors`: everything else is mixed from them, and text on them stays readable.

**MediaSFU Open is your own running media server.** You deploy and operate it,
then point `local-link` at that server's reachable URL. The prop does not start
a local server; `localhost` works only when the browser and MediaSFU Open are on
the same machine.

## Secure create/join proxy for production

`MediasfuRoom` with `server` does this for you. With the other rooms, pass both room callbacks and no credentials. Each callback posts only `payload` to your
authenticated backend. The backend authorizes the user and adds the real MediaSFU credentials from its private
environment variables.

```ts
import type { ModernMediasfuGenericProps } from 'mediasfu-vue';

type CreateRoomOnMediaSFUType = NonNullable<
  ModernMediasfuGenericProps['createMediaSFURoom']
>;
type JoinRoomOnMediaSFUType = NonNullable<
  ModernMediasfuGenericProps['joinMediaSFURoom']
>;

type RoomResult = Awaited<ReturnType<CreateRoomOnMediaSFUType>>;

async function proxyRoom(path: 'create' | 'join', payload: unknown): Promise<RoomResult> {
  const response = await fetch(`/api/rooms/${path}`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok || body.success === false) {
    return {
      success: false,
      data: { error: body.error ?? `Room ${path} failed (${response.status}).` },
    };
  }
  return { success: true, data: body.data };
}

export const createMediaSFURoom: CreateRoomOnMediaSFUType = ({ payload }) =>
  proxyRoom('create', payload);
export const joinMediaSFURoom: JoinRoomOnMediaSFUType = ({ payload }) =>
  proxyRoom('join', payload);
```

```vue
<ModernMediasfuGeneric
  :create-media-s-f-u-room="createMediaSFURoom"
  :join-media-s-f-u-room="joinMediaSFURoom"
/>
```

The server must
authenticate the app user, allowlist the room payload, enforce duration,
capacity, and role policy, rate-limit requests, call MediaSFU with server-only
credentials, and return `{ success, data }`. Inject **both** callbacks so no
path falls back to the default credential-bearing request.

For an embedded room, set `container-width-fraction` and
`container-height-fraction` between `0` and `1`. When either is below `1`, the
room fills its parent rather than claiming the viewport.

## Customize without rebuilding the runtime

```vue
<script setup lang="ts">
import { computed } from 'vue';
import {
  MediasfuConference,
  type MediasfuUICustomOverrides,
} from 'mediasfu-vue';
import BrandedMessages from './BrandedMessages.vue';
import ProductControls from './ProductControls.vue';

const uiOverrides = computed<MediasfuUICustomOverrides>(() => ({
  messagesModal: { component: BrandedMessages },
  controlButtons: { component: ProductControls },
}));
</script>

<template>
  <MediasfuConference
    local-link="https://media.example.test"
    :ui-overrides="uiOverrides"
  />
</template>
```

Use `customComponent` for a completely different visible workspace while the
room component keeps lifecycle ownership. Use the composable below when you
want explicit state and action groups as well.

## Reuse SDK panels in your own layout

Headless mode can combine your application layout with exported SDK controls.
Keep the room engine mounted with `:return-u-i="false"`, receive its parameter
publications, and pass the latest room parameters to the panel you import.

Keep modal visibility connected to the room:

1. Open the panel through the room's matching updater, such as
   `updateIsRecordingModalVisible(true)`.
2. Bind the component's `isRecordingModalVisible` prop (template: `:is-recording-modal-visible`) to the current room
   value, and make its `onClose` callback call
   `updateIsRecordingModalVisible(false)`.
3. Pass the current room parameters and the component's required callbacks,
   including recording confirmation and start actions.
4. Customize supported styles, wrappers, or overrides without replacing the
   underlying room callbacks.

Visibility props differ between components; use the exported component's
contract, not a generic `isVisible` prop for every panel. Do not maintain a
second independent visibility flag. With headless mode, built-in sidebar
navigation is not your application's navigation.

Opening a panel does not start recording or grant media permission. Keep
confirmation, permission checks, and teardown under the room engine's control.

### Render the complete standard UI from the headless engine

Use `ModernMediasfuGenericHead` when your page needs the complete MediaSFU room
UI at a different point in its layout without mounting a second room engine.
The head target must appear before the engine in the template so Vue can move
the engine's exact compiled UI tree into it on the first render.

```vue
<script setup lang="ts">
import {
  ModernMediasfuGeneric,
  ModernMediasfuGenericHead,
  useMediasfuHeadless,
} from 'mediasfu-vue';

const room = useMediasfuHeadless();
</script>

<template>
  <ModernMediasfuGenericHead :parameters="room.parameters.value" />

  <ModernMediasfuGeneric
    :return-u-i="false"
    render-u-i-externally
    :source-parameters="room.sourceParameters"
    :update-source-parameters="room.updateSourceParameters"
    @media-changed="room.onMediaChanged"
  />
</template>
```

The room engine still owns sockets, tracks, modal visibility, and sidebar
navigation. For more than one room on a page, give each engine a unique
`external-ui-target` such as `#support-room`, and pass the matching `target-id`
(`support-room`) to its head.

## Sign-language assistant (MediaSFU Cloud)

Ask for MediaSFU's sign-language assistant when you create a room. It turns the listed signers' signing into captions
(and into speech with `voice: true`), and its avatar can sign what is spoken. It is paid per started minute from the
account's sign credit, so create these rooms from your server with the account API key.

```ts
import {
  createRoomOnMediaSFU,
  getSignAssistOnMediaSFU,
  stopSignAssistOnMediaSFU,
} from 'mediasfu-vue';

const created = await createRoomOnMediaSFU({
  payload: {
    action: 'create',
    userName: 'host01',
    duration: 60,
    capacity: 10,
    signAssist: { signers: ['host01'], avatar: true, required: false }, // or simply: signAssist: true
  },
  apiUserName,
  apiKey,
});

const data = created.data;
if (data && 'error' in data) {
  console.error(data.code, data.error); // for example 'SIGN_CREDITS_REQUIRED' (HTTP 402)
} else if (data) {
  console.log(data.signAssist?.state); // 'joining' or 'joined'; 'refused' with a reason when required is false
}

// Later: state, minutes and charge so far, and a caption stream for your own player; or stop it early.
const status = await getSignAssistOnMediaSFU({ roomName: 'your-room-name', apiUserName, apiKey });
await stopSignAssistOnMediaSFU({ roomName: 'your-room-name', apiUserName, apiKey });
```

- `signers`: up to 4 participant names (2-10 letters or digits) whose signing is read. Default: the creating `userName`.
  An empty list with the avatar on is avatar-only.
- `required` (default `true`) refuses the whole create when the assistant cannot come (`SIGN_CREDITS_REQUIRED`,
  `SIGN_ASSIST_NOT_ENABLED`, `SIGN_ASSIST_UNAVAILABLE`, ...). With `false` the room opens without it.
- A refused create keeps `error` as before and adds the server's `code` and the HTTP `status`.

### Change who signs, choose the sign language

These need `mediasfu-shared` 1.8.0 or later.

```ts
import {
  updateSignAssistSignersOnMediaSFU,
  updateSignAssistOutputLanguageOnMediaSFU,
  getSignAssistLanguagesOnMediaSFU,
} from 'mediasfu-vue';

// While the room runs: whose signing is read from now on (a guest can be named before joining, by the exact name).
await updateSignAssistSignersOnMediaSFU({ roomName: 'your-room-name', signers: ['host01', 'guest7'], apiUserName, apiKey });

// The language of the captions and voice from signing ('' is English); on create, send signAssist.outputLanguage. It does
// not change the sign language the avatar signs in, or the price. The status read carries outputLanguage.
await updateSignAssistOutputLanguageOnMediaSFU({ roomName: 'your-room-name', outputLanguage: 'fr', apiUserName, apiKey });

// The sign languages a create can ask for now. American Sign Language ('ase') is the default; a language with
// readsSigning false (such as British Sign Language, 'bfi') is avatar only: send no signers and no voice.
const langs = await getSignAssistLanguagesOnMediaSFU({ apiUserName, apiKey });
const bsl = langs.success ? langs.data.find((l) => l.code === 'bfi') : undefined;
const signAssist = bsl ? { avatar: true, signers: [], signLanguage: bsl.code } : true;
```

### Send fields this SDK does not type yet, and read the whole reply

When MediaSFU adds a room field, you can use it the day it ships, with no SDK update: put it in `extra`, and read new
reply fields from `raw`. The server still checks every field, so `extra` is no way around a rule.

```ts
import { createRoomOnMediaSFU, joinRoomOnMediaSFU } from 'mediasfu-vue';

const created = await createRoomOnMediaSFU({
  payload: {
    action: 'create',
    userName: 'host01',
    duration: 60,
    capacity: 10,
    signAssist: { signers: ['host01'], avatar: true },
    extra: { someNewField: true }, // sent as is beside the typed fields
  },
  apiUserName,
  apiKey,
});

if (!created.success) {
  const error = created.data as { error: string; code?: string; status?: number } | null;
  console.error(error?.code, error?.status, created.raw); // the server's code, the HTTP status, its whole reply
} else {
  console.log(created.raw?.someNewReplyField); // any reply field, typed or not
}

const joined = await joinRoomOnMediaSFU({
  payload: { action: 'join', meetingID: 'your-room-name', userName: 'guest1', extra: { someNewField: 1 } },
  apiUserName,
  apiKey,
});
console.log(joined.raw); // also on a refusal, beside data.code and data.status
```

- `extra` on create and join options (and the body of `stopSignAssistOnMediaSFU`): each field is sent unless a typed
  field already sets it. `action`, `userName`, `meetingID` and the credentials can never be set from `extra`.
- `raw` on every create, join and sign assist result: the server's JSON reply as received, on success and on refusal.
  `data` is unchanged. `raw` is absent when the request never reached MediaSFU or the reply was not JSON.
- Prices and quality are not SDK options, in `extra` or anywhere else: MediaSFU sets them on the server.

## Feature-rich headless quick start

This example selects the best incoming stream, renders it, keeps all prepared
remote audio mounted, publishes local controls, and makes failures visible.

```vue
<script setup lang="ts">
import { computed, ref } from 'vue';
import {
  AudioGrid,
  ModernMediasfuGeneric,
  useMediasfuHeadless,
} from 'mediasfu-vue';

const room = useMediasfuHeadless();
const notice = ref('');

const primary = computed(() => {
  const share = room.screenShare.value;
  if (share.stream) return { stream: share.stream, muted: share.isLocal };
  const remote = room.remoteVideos.value[0]?.stream;
  if (remote) return { stream: remote, muted: false };
  return room.localVideo.value
    ? { stream: room.localVideo.value, muted: true }
    : null;
});

async function run(action: () => Promise<{ ok: boolean; error: string }>) {
  const result = await action();
  notice.value = result.ok ? '' : result.error;
}
</script>

<template>
  <ModernMediasfuGeneric
    local-link="https://media.example.test"
    :connect-media-s-f-u="true"
    :return-u-i="false"
    :source-parameters="room.sourceParameters"
    :update-source-parameters="room.updateSourceParameters"
    @media-changed="room.onMediaChanged"
  />

  <p>{{ room.ready.value ? 'Room ready' : room.readiness.value.reason }}</p>
  <p>{{ room.participants.value.length }} participants</p>
  <video
    v-if="primary"
    :srcObject="primary.stream"
    :muted="primary.muted"
    autoplay
    playsinline
  />

  <button :disabled="!room.ready.value" @click="run(room.controls.toggleMic)">
    {{ room.micOn.value ? 'Mute' : 'Unmute' }}
  </button>
  <button :disabled="!room.ready.value" @click="run(room.controls.toggleCamera)">
    {{ room.cameraOn.value ? 'Camera off' : 'Camera on' }}
  </button>
  <button :disabled="!room.ready.value" @click="run(room.controls.toggleScreenShare)">
    Share screen
  </button>
  <button @click="run(room.controls.leave)">Leave</button>
  <p v-if="notice" role="alert">{{ notice }}</p>

  <!-- Audio is independent of the visible video page; mount every entry. -->
  <div class="remote-audio" aria-hidden="true">
    <AudioGrid :components-to-render="room.audioComponents.value" />
  </div>
</template>

<style scoped>
.remote-audio {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  opacity: 0;
}
</style>
```

The composable exposes both consumption and production paths:

- consume with `localVideo`, `remoteVideos`, `screenShare`,
  `audioComponents`, and `participants` computed refs;
- publish or switch normal devices with `controls`, including microphone,
  camera, screen share, device selection, camera flip, chat, and leave;
- publish app-created media with `produce.media`, `produce.canvas`,
  `produce.element`, or `produce.display`, then use `replaceTrack` or `stop`;
- build host/co-host tools with `moderation.permissions` and the moderation
  actions;
- build recording, whiteboard, poll, and breakout UI with `session`.

Every action returns `{ ok, error }`. Show `error` to the user. Keep
`sourceParameters` stable, accept every publication, and bind `mediaChanged`;
do not add polling. Never call `getUpdatedAllParams()` from a template,
computed getter, watcher, or timer because it republishes. Pure reads use
`getCurrentParams()`.

## Virtual backgrounds and breakout rooms in a custom Vue UI

Keep `ModernBackgroundModal` wired to the newest room publication and use the
room's visibility flag and updater rather than a second Vue ref. Render local
camera media from `useMediasfuHeadless().localVideo`; it resolves the active
processed/virtual stream before the raw camera, so self-view matches the stream
published to everyone else.

The classic and modern background modals include **Blur** alongside image
backgrounds. Fully custom web UIs can use the same room lifecycle directly:

```ts
import { applyBackgroundBlur, clearVirtualBackground } from 'mediasfu-shared';

await applyBackgroundBlur({ parameters: latestRoomParameters, blurPixels: 16 });
await clearVirtualBackground({ parameters: latestRoomParameters });
```

Turn the camera on before applying an effect. Keep the parameter publication
current and render the SDK-resolved local stream; do not build a second canvas
pipeline or select the raw camera stream yourself.

Reuse `ModernBreakoutRoomsModal` with the same live room bag when you want the
built-in planner. Save assignments before Start and show action errors in your
page. Filtering tiles is not a breakout transition: the SDK must update room
membership and pause/resume consumers for the participant's active room.

## Screen-share audio

When someone shares a tab or screen in a Chromium desktop browser (Chrome, Edge,
Opera, Brave), the room asks **Share audio too?** with **Screen + audio** and
**Screen only**. The audio is published as its own track: everyone hears it,
listeners see a "*name* · Screen audio" card they can mute for themselves, and
the sharer is never shown as speaking because of it. It pauses and stops with
the screen share, and recordings include it. Firefox, Safari and mobile browsers
share video only, and media servers without screen-audio support keep
video-only screen sharing.

No setup is needed. To change the behaviour:

```vue
<MediasfuGeneric screen-audio-mode="always" />        <!-- 'ask' (default) | 'always' | 'never' -->
<MediasfuGeneric :screen-audio-enabled="false" />   <!-- never request screen audio -->
```

```ts
import { toggleScreenAudio, setScreenAudioVolume } from 'mediasfu-vue';

toggleScreenAudio({ parameters: latestRoomParameters }); // sharer: mute/unmute screen audio, keep sharing
setScreenAudioVolume(0.5);                               // listener: screen-audio volume, 0..1
```

Replace the dialog with your own by passing `screenAudioPrompt`, a function that
resolves `'audio'`, `'video'` (screen only) or `null` (cancel the share).

## Connection errors

`connectSocket` rejects with a `MediaSocketConnectError` that says where the
connection stopped (`phase`: `before-open`, `after-open`, `rejected` or
`timeout`), how long it took (`elapsedMs`), the browser's `online` state and,
when the media server refused it, the `reason` and `stage`. The prebuilt join
pages already show a clear message, such as "The room did not accept these
credentials…" or "You appear to be offline…". In your own UI use
`describeMediaSocketError(error)`, and don't retry when `error.retryable` is
`false`: a refused credential will be refused again, so join the room again
through your backend to get fresh credentials.

## Host leave and rejoin

Hosts can choose **Leave room** or **End for everyone**. **Leave room** keeps the room running so the host can rejoin later; **End for everyone** closes it for all participants. Programmatic callers pass `endRoomOnHostExit: false` to leave without ending the room; the default is `true`.

## Release checklist

- Test microphone/camera denial, no-device state, autoplay policy, device
  switching, network loss, rejoin, and screen-share ending.
- Mount every prepared audio component, not only the visible video page.
- Gate moderation and session buttons on permissions and current room state.
- Stop app-created tracks and await Leave before unmounting the room.
- Keep reusable Cloud credentials and privileged room operations on your server.

## Troubleshooting

| What you see | Likely cause | What to do |
|---|---|---|
| "Unable to connect. Check your credentials and try again." | The room service rejected the credentials, or your create/join backend returned an error. | Check the API username and key on your server, and make sure your create/join adapters pass the room service's response through. For MediaSFU Open, confirm that `local-link` points to a server the browser can reach. |
| "The room did not accept these credentials…" | The media server refused the room credentials, often because the same name joined twice and the first secret was replaced. | Join the room again through your backend so it issues fresh credentials. Retrying the old ones will not succeed. |
| "You appear to be offline…" or "Could not reach the media server…" | The device has no connection, or a network, firewall or proxy blocked the media server. | Check the connection and firewall, then retry. These failures do not count toward the join attempt limit. |
| The camera or microphone never starts | The page is not a secure context, or the browser permission was denied. | Serve the app over HTTPS (or `localhost` during development) and allow camera and microphone access for the site. |
| "You must turn on your video before you can start recording" | The recording is set to capture video while your camera is off. | Turn the camera on first, or switch the recording to audio only. The same applies to audio recordings and the microphone. |
| "You can only re-configure recording after pausing it" | Recording settings are locked while a recording is running. | Pause the recording, change the settings, then resume. |
| "You cannot turn off your camera while recording video…" | Turning the camera off would interrupt the recording. | Pause or stop the recording first. |
| A message ending in "Access denied by host." | The host has restricted that action for participants. | Ask the host to change the participant's permissions. |
| "Screen share is not allowed when whiteboard is active" | Screen sharing and the whiteboard cannot run at the same time. | Close the whiteboard, then start screen sharing. |

## Documentation

- [Detailed repository guide](README_DETAILED.md)
- [Changelog](CHANGELOG.md)
- [SDK guides and generated API references](https://mediasfu.com/docs/)
- [Complete headless guide](https://mediasfu.com/docs/usage/headless)
- [REST API Sandbox — run GET/POST requests and copy code](https://mediasfu.com/sandbox)
- [Create and manage MediaSFU API keys](https://mediasfu.com/api-keys)
- [Developer Console and room API guide](https://mediasfu.com/documentation)
- [MediaSFU Open — deploy your own media server](https://github.com/MediaSFU/MediaSFUOpen)

## Working examples

- [MediaSFU QuickStart Apps](https://github.com/MediaSFU/MediaSFU-QuickStart-Apps) — runnable Cloud, MediaSFU Open, custom-prejoin, backend-proxy, and custom-UI examples across SDKs.
- [SpacesTek Initial](https://github.com/MediaSFU/SpacesTekInitial) → [Final](https://github.com/MediaSFU/SpacesTekFinal) → [Advanced](https://github.com/MediaSFU/SpacesTekAdvanced) — a staged path from a starter room to a product-owned Spaces-style experience.
- [MediaSFU Agents](https://github.com/MediaSFU/Agents) — multimodal voice/vision agent starters across supported frameworks.
- [MediaSFU VOIP](https://github.com/MediaSFU/VOIP) — telephony, dialer, room-lifecycle, and agent/human handoff reference clients.

## License

MIT. See [LICENSE](LICENSE).

## Camera simulcast and recording bitrate

Camera simulcast is disabled automatically for `chat` rooms and rooms with a configured capacity of exactly two. This uses the room's configured capacity, not the number of participants currently connected. Larger rooms retain simulcast unless `simulcastOff: true` is supplied.

Single-encoding mode uses the full-resolution camera layer and preserves its bitrate and frame-rate limits. Screen-sharing and audio encodings are unchanged. Enabling recording no longer adds a 20% camera bitrate or initial-bitrate uplift.

The server's join-response `capacity` takes precedence. For servers that omit it, supply `roomCapacity: 2` as a client-side hint. Programmatic room creation also uses `noUIPreJoinOptions.capacity` as the hint. This option does not change server-side capacity or authorization.

```vue
<MediasfuGeneric :simulcast-off="true" :room-capacity="2" />
```
