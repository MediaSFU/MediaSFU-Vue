# Changelog

## 1.9.2 — 2027-01-02

No change is needed in your app, unless it asks for more than 5 people and counts on phone access: then name it, see below. Needs `mediasfu-shared` 1.9.3, which is installed with it.

- **Rooms for more than 5 people get all their places.** A room with phone access has up to 5, so the one-line room and the form ask for a larger one without it. For phone access, say so: `<MediasfuRoom :new-room="{ supportSIP: true }" />`. For up to 5 people your account's own setting counts, as before.
- **Screen sharing asks at the right moment.** Safari opens its picker only directly in a tap, so there the picker comes first; the screen is sent once the room allows it.
- **A camera that stops by itself goes off for everybody,** for example when it is unplugged. Its owner is told and can turn it on again.
- **A camera or shared screen now also appears when it arrives very early.**
- **In separate groups you hear your own group from the first moment,** also when groups begin or change quickly.
- **Changing the microphone often costs nothing:** the level of the one before is no longer measured.

## 1.9.1 — 2026-12-27

Repairs for rooms with separate groups (breakout rooms) and for live translation. No change is needed in your app. Needs `mediasfu-shared` 1.9.1, which is installed with it.

- **When separate groups end, everybody hears everybody again.**
- **Whoever is muted when groups begin or end is heard as soon as they unmute.**
- **While groups run, you go on hearing a translated speaker of your group.**
- **With captions only, a translated speaker is heard in their own voice.**
- **The host is heard in the main room** when groups are started a second time after the host had visited one.

## 1.9.0 — 2026-12-23

- **A room in one line.** `<MediasfuRoom room="p12345678" name="ava" server="/api/mediasfu" />` joins at once, shows what is happening before and after the call, and keeps your key on your server. Leave out `room` to create one, leave out `name` for the form. `preset` picks a call, meeting, webinar, broadcast or audio room.
- **`:config` for the usual changes:** your logo, two colors, the buttons to hide, light or dark, and whether the microphone and camera start on. It works on `MediasfuRoom` and on the other rooms. The colors count for that room only. Without it, nothing looks different.
- **`useMediasfuRoom` for your own screens:** the people, their video, the controls and the error in one call, with nothing to connect.
- **Voices in your color.** In a room with `config`, the voice bars and the frame around the person who speaks take your accent color, and names in an audio room have their own corner.
- **Stay in your app after a call.** `:reload-on-exit="false"` leaves the page as it is when the call is over. The page reloads by default, as before.
- **Leaving the page leaves the call.** When your app takes `MediasfuRoom` or the engine of `useMediasfuRoom` off the page, the microphone, the camera and the connection stop, and the others see it at once. A host who leaves this way does not end the room. For the other rooms, turn it on with `leave-on-unmount`; without it, the call goes on until the page closes, as before.
- **A failed join is reported as one, in every room.** When the media server refuses a person or cannot be reached, `@pre-join-error` runs once with the reason in the server's words ("Host has not joined the room yet."), and `@room-ended` does not. With `:return-u-i="false"` nothing starts again by itself after it, so a failed join never creates a second room. The error now carries the server's `code` and `status`, too.
- **Menu, chat and people beside the videos.** On a wide window the side panel opens next to the videos, which make room for it.
- **Chat sends with Enter,** and every message in the side panel shows who wrote it.
- **Requests and co-host windows.** Requests opens and closes as a window on small screens, too, and the co-host window shows its title and the words on its button.
- **Creating and joining with `:credentials` works.** With only a key and no functions of your own, no request was ever sent and the form said "Unable to create room." Rooms with their own create and join functions were not affected.
- **`MediasfuConference`, `MediasfuWebinar`, `MediasfuBroadcast` and `MediasfuChat` show their room.** They stayed blank after joining unless `:return-u-i="true"` was written out. Asking for a shared tab's sound is on by default again, too.
- **The room has its colors, spacing and font.** `dist/mediasfu-vue.css` now contains the values of the `--ms-modern-...` variables. Values you set in your own `:root` always win.
- **You are told why a room did not start.** `@pre-join-error` (or `:on-pre-join-error`) says what went wrong when a room could not be created or joined. Before, an app without our form got no message at all. Without a listener, the reason goes to the console.
- **You are told when the call is over.** `@room-ended` (or `:on-room-ended`) runs once when this person is out of the room: they left, were removed, or the room ended.
- **The end is the end.** With `:return-u-i="false"` and a room to create, a new room used to start as soon as the last one ended, and it was billed. Now nothing starts by itself. To start again, render the room again (with a new `:key`). An app that joins a room and does not listen to `@room-ended` comes back in, as before.
- **No red message when you leave.** An app with `@room-ended` says goodbye itself, so "You have been disconnected from the session." now shows only when the connection is lost.
- **Clear hints while you build.** The console now says when the API key is missing or still a placeholder, when a room without our form was given nothing to start, and when the first page does not match the options.
- **Every create is its own room.** Two hosts with the same name who start a room in the same minute no longer land in one room. When the connection drops before the answer arrives, trying again gives you the room that was already made, not a second one. For retries of your own, `createRoomOnMediaSFU` takes an optional `idempotencyKey`: the same key returns the same room for 24 hours.
- Requires `mediasfu-shared` 1.9.0.
- **A call survives a longer gap in the network.** When the media connection is lost, the SDK now keeps trying to bring it back for up to ten minutes, instead of about 30 seconds. After about a minute the person sees "Connection lost. Others may not hear or see you. Reconnecting...", and "You are connected again." when it is back. Nobody has to join again.
- **A recording can be paused while the camera or microphone is off.** Resuming still asks for it.
- **A microphone, camera or screen turned on before the room is ready is no longer lost.** It is sent as soon as you are in, and shows as on only then. When it cannot be sent, you are told.
- **"Same for all" in the translation settings really ends when a person changes to "Per speaker".** Until now the other speakers could go on being translated. When it is too soon for a change, the window stays open and says how long to wait.
- **The microphone and camera a person chose are the ones that open,** also the first time they are turned on. Chrome used to open the usual ones. When the chosen one is gone, the usual one opens, as before.

## 1.8.0 — 2026-12-11

- **Works in a new Vite 8 app with a plain install.** Vite 8 stopped with a missing export from `@mediapipe/selfie_segmentation`. The SDK now installs that package itself and loads it only when someone uses a background, so you can drop it from your own install line and remove any Vite workaround for it. Background blur works as before.
- **No more blank video when a background cannot load.** If the blur files do not arrive, the person is told and their plain camera is sent instead.
- Requires `mediasfu-shared` 1.8.0. The exports below come from it.
- **Choose who signs while the room runs.** `updateSignAssistSignersOnMediaSFU({ roomName, signers, apiUserName, apiKey })` changes whose signing is read; a guest can be named before joining.
- **Choose the sign language.** `signAssist.signLanguage` on create, and `getSignAssistLanguagesOnMediaSFU` for the languages MediaSFU offers now. The create answer and the status read carry `signLanguage`, `signLanguageLabel` and `readsSigning`. A language with `readsSigning: false` is avatar only. New refusal code `SIGN_LANGUAGE_NOT_SUPPORTED`.
- **Choose the language readings come out in.** `signAssist.outputLanguage` on create, and `updateSignAssistOutputLanguageOnMediaSFU` while the room runs, set the language of the captions and voice from signing (`''` is English). The create answer and the status read carry `outputLanguage`. New refusal codes `SIGN_ASSIST_LANGUAGE_UNSUPPORTED` and `SIGN_ASSIST_LANGUAGE_UNAVAILABLE`. Servers without it are unaffected.
- **Personal sign assist.** `requestPersonalSignAssistOnMediaSFU` and `getPersonalSignAssistOnMediaSFU` let a participant turn on "Sign for me" (an avatar only they see) and "Caption my signing" for themself, with their own room credential and no API key. `readSignAvatarView` reads the private avatar's frames.

## 1.7.0 — 2026-12-04

- Requires `mediasfu-shared` 1.7.0.
- **Sign-language assistant on new rooms.** `createRoomOnMediaSFU` (and `noUIPreJoinOptions`) accept `signAssist`: `true` (read the host's signing) or `{ signers, avatar, voice, required }`. The create answer's `signAssist` says whether the assistant is joining, with its per-minute rate, or why it could not come. It runs on MediaSFU Cloud rooms created with the account's API key and is paid from the account's sign credit. New types: `SignAssistRequest`, `SignAssistOptions`, `SignAssistCreateResult`, `SignAssistStatus`, `SignAssistRefusalCode`.
- **Read or stop the assistant.** `getSignAssistOnMediaSFU({ roomName, apiUserName, apiKey })` returns its state, minutes and charge so far, and a caption stream (`{ url, token, expiresAt }`) for your own player. `stopSignAssistOnMediaSFU` stops it early, and billing stops with it.
- **Refused creates keep the server's reason.** A refused create returns the server's own message in `error` (`Unable to create room, <server message>`; before, only `HTTP error! Status: 402`) and now also the server's `code` (for example `SIGN_CREDITS_REQUIRED` or `region-unavailable`) and the HTTP `status`.
- **Send new server fields and read the whole reply.** Room create and join options take `extra`: fields sent as they are beside the typed ones, so a field MediaSFU adds later works without an SDK update. A typed field that is set wins, and `extra` can never set `action`, `userName`, `meetingID` or the credentials. Every create, join and sign assist result now also has `raw`, the server's whole JSON reply, on success and on refusal; `data` is unchanged. A refused join keeps the server's `code` and the HTTP `status`, as a refused create does.
- **A warning before an empty call ends.** When people are in a room but nobody has shared audio or video for 15 minutes, everyone now sees "This room ends in 5:00 unless someone shares audio or video." (chat rooms included) before the server ends it. Turning on a microphone, camera or screen share keeps the room open.
- **Calls on blocked networks now connect in Firefox too.** On a network that blocks the ports media normally uses, the TURN relay offered by the media server is now in place from the start on Firefox, which cannot add it to a connection that is already running. Before, the relay was never used in Firefox and the participant only saw the blocked-network message. Direct connections are still preferred, so the relay carries media only when they fail. Chrome, Edge and Safari are unchanged.

## 1.6.0 — 2026-11-29

- Requires `mediasfu-shared` 1.6.0.
- **Breakout room timers.** Hosts can give breakout rooms a length when starting them (the classic and modern breakout modals: a timer choice before the start; while rooms run, the time left and **+5 min**). The server owns the deadline and ends the rooms itself. Participants see the time left next to their own room in the pagination, "Returning to the main room in 60 seconds" one minute before the end, and "Breakout rooms have ended: time is up" when the timer ends them. New exports: BreakoutTimerControls, BreakoutCountdown and useBreakoutCountdown.
- **Participants open their own breakout room.** When rooms start, or a participant is moved while they run, their view goes to their room's page instead of staying on the main room. When rooms end, it returns to the first page. A reconnecting host gets their current room back.
- **The display type survives breakouts.** It is kept when the host starts rooms and restored when they end.
- **Room plans are checked with the server's reasons**, for example "ann is in both Room 1 and Room 2" or "Room 1 has more than 2 participants". An edit of running rooms may leave a room empty.
- Video quality tiers are matched in any case, so a "qnhd" room gets the QnHD frame rate, capture size and bitrate.

## 1.5.0 — 2026-11-12

- Requires `mediasfu-shared` 1.5.0 or later.
- **Joined from another tab or device.** When the same person joins the room again elsewhere, this window now shows "You joined from another tab or device." with a **Use this one** button instead of a generic disconnect, and never rejoins on its own. The disconnect that follows shows no extra alert and no redirect. **Use this one** reloads the page; to show your own UI, listen for the cancelable `mediasfu:session-replaced` window event and call `preventDefault()` (its `detail` has `message` and `useThisOne()`).
- **Rejoin after a reload.** `createRoomOnMediaSFU` and `joinRoomOnMediaSFU` remember the room credential for this tab (24 hours, per room and name), so a reload rejoins as the same participant instead of failing with "Name is already taken".
- New exports from `mediasfu-shared`: `sessionReplaced`, `wasSessionReplaced`, `clearSessionReplaced`, `SESSION_REPLACED_MESSAGE`, `SESSION_REPLACED_EVENT`, `rememberRejoinCredential`, `readRejoinCredential`, `readRejoinCredentialAsync`, `forgetRejoinCredential`, `setRejoinCredentialStorage`, `createMemoryRejoinCredentialStorage`.

## 1.4.2 — 2026-10-30

- Requires `mediasfu-shared` 1.4.2 or later.
- **Background blur and virtual backgrounds on phones.** On phones held upright (Android Chrome, iOS Safari) the processed camera was sized from the track settings, which report landscape, so viewers saw the person stretched sideways. The processed video now follows the frames the camera actually delivers, including when the phone is turned. The segmentation model follows the frame shape.
- **Softer edges around the person.** The mask is smoothed and lightly feathered, and the blurred background is drawn in place rather than as an enlarged copy, which removes the hard outline around head and hands. Browsers without canvas `filter` support (some iOS Safari versions) now get a real blur instead of an unblurred background.

## 1.4.1 — 2026-10-27

- Requires `mediasfu-shared` 1.4.1 or later.
- **Camera bitrates are set by MediaSFU.** The `videoBitrateProfile` option added in 1.4.0 is removed; camera bitrates follow the room's quality tier. Apps that still pass it are unaffected: the value is ignored.

## 1.4.0 — 2026-10-27

- Requires `mediasfu-shared` 1.4.0 or later.
- **Leaner camera bitrates.** Rooms now use camera bitrates sized for webcam content at each tier's frame rate (HD 2.25×, FHD 3× the SD ladder instead of 4× and 8×). This lowers bandwidth and cost and holds up better on weak links.
- **Smarter language pickers.** The translation settings modal groups listener languages by measured quality (natural voice, captions with a basic voice, captions only) and marks speaker languages as supported, beta or not offered. Ratings follow the room's preset, or a custom `{ stt, llm, tts }` stack passed as `languageCapabilityStack`.
- **From `mediasfu-shared` 1.4.0:** HLS playback failover (`getHlsPlaybackCandidates`, `fallbackSources` on `attachPlayback`), and leaving a room no longer throws when the disconnect handler mutes a stream that is already gone.

## 1.3.2 — 2026-10-18

- **Readable names on camera-off tiles.** Grid tiles for members with no camera or microphone (mini cards) now show the member's `displayName`, like video and audio cards already do, falling back to the member name. A room creator who set a display name no longer appears to others as their user name.

## 1.3.1 — 2026-10-14

- Requires `mediasfu-shared` 1.3.2 or later.
- **Unmute in audio-only rooms.** The microphone could not be turned on in rooms created with `mediaType: "audio"` (it showed a camera message). Audio-only rooms now only block cameras.
- **Readable names.** Video and audio cards, participant lists and the join notice show a member's `displayName` when the room has one, falling back to the member name.
- **Waiting rooms for API rooms** in the room helper (`utils/mediasfuRooms.ts`): a guest waits until the host lets them in.
- New room-create options: `region` (`asia`, `europe`, `us`, `general`), `regionStrict` (refuse instead of placing the room in another region) and `waitRoom`. Servers that do not support them ignore them.

## 1.3.0 — 2026-10-09

- **Screen-share audio.** Sharing a tab or screen in a Chromium desktop browser now offers **Screen + audio** or **Screen only**. The audio is published as its own track, pauses and stops with the share, and never marks the sharer as speaking. Listeners hear it with a "*name* · Screen audio" card they can mute for themselves. Configure with the `screenAudioMode` (`ask`, `always`, `never`), `screenAudioEnabled` and `screenAudioPrompt` props, or `updateScreenAudioMode` / `updateScreenAudioEnabled` on the room parameters; new exports include `ScreenAudioPrompt`, `promptScreenAudioChoice`, `ScreenAudioPlayer`, `connectSendTransportScreenAudio`, `toggleScreenAudio` and `setScreenAudioVolume`. Media servers without screen-audio support keep video-only sharing.
- **Consumer backup preference.** When a busy consuming node has a connected backup, new streams are taken from the backup when it announces them within 1.5 seconds; otherwise from the busy node as before.
- **Clear connection errors.** Join pages explain why a room could not be joined (credentials refused, no meeting minutes, offline, server unreachable) instead of a generic message. `connectSocket` rejects with `MediaSocketConnectError` (`phase`, `elapsedMs`, `online`, `reason`, `stage`, `retryable`), and `describeMediaSocketError` returns a user-facing sentence. A refused credential is not retried in a loop, and network failures no longer count toward the join attempt limit.
- **No more silent microphones from a send-transport race.** When the microphone and camera start together (or a toggle overlaps a rejoin), only one send transport is created per connection; later requests wait for it and send their media on it. Previously the second request replaced the first on the media server and that participant's audio could be lost. Two produces of the same kind at the same moment now share one producer.
- Audio-only players are removed when their producer closes, so a rejoin never leaves a second player behind.
- Requires `mediasfu-shared` 1.3.0 or later.
- **A refused reconnect is final.** When a media server refuses a reconnect for good (the room ended, the credentials were replaced, no meeting minutes), the SDK closes that socket instead of letting Socket.IO retry it for as long as the page stays open. Temporary refusals still retry.

## 1.2.2 — 2026-09-30

- Disable camera simulcast automatically for chat and capacity-two rooms, with an explicit `simulcastOff` opt-out for larger rooms and an optional `roomCapacity` hint.
- Preserve full-resolution encoder limits in single-encoding mode and restore the original preset for later room updates.
- Remove the recording-only 20% camera bitrate and initial-bitrate uplift; screen-sharing and audio presets are unchanged.


## 1.2.0 — 2026-09-21

- Added person-aware background blur to the classic and modern background modals.
- Uses the shared compositor and stable `"blur"` state so modal, hybrid, and headless integrations follow one virtual-background contract.
- Requires `mediasfu-shared` 1.2.3 or later for blur helpers and consume-socket lifecycle cleanup.

## 1.1.3 — 2026-09-16

- Requires `mediasfu-shared` 1.2.2 or later. That release reports the room layout to the recording service as soon as a recording starts, instead of waiting for the next participant or screen change.
