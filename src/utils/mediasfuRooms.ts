import type {
  CreateJoinRoomError,
  CreateJoinRoomResponse,
  CreateJoinRoomType,
  CreateMediaSFURoomOptions,
  JoinMediaSFURoomOptions,
  JoinRoomOnMediaSFUType,
} from 'mediasfu-shared'
import {
  buildMediaSFURequestBody,
  readMediaSFURefusal,
  readMediaSFUReply,
  readRejoinCredentialAsync,
  rememberRejoinCredential,
} from 'mediasfu-shared'
import type { MediaSFUReplyRead } from 'mediasfu-shared'
import { waitForRoomAdmission, WAITING_ROOM_DECLINED_MESSAGE } from './waitForRoomAdmission'

// participant-rejoin-v1: remember the credential of a successful create/join, so a reload rejoins as the same person.
const rememberCredential = (data: any, userName?: string, meetingID?: string): void => {
  if (data?.secret && (data?.roomName || meetingID)) {
    rememberRejoinCredential({
      roomName: data.roomName || meetingID,
      userName: data.userName || userName || '',
      secret: data.secret,
      link: data.link,
      publicURL: data.publicURL,
    })
  }
}

/**
 * Shared utility that wraps MediaSFU room API requests for both create and join flows.
 * The functions mirror the React SDK helpers so the Vue guides can reference the same behaviour.
 */

const isCredentialInvalid = (apiUserName: string, apiKey: string) => {
  return (
    !apiUserName ||
    !apiKey ||
    apiUserName === 'yourAPIUSERNAME' ||
    apiKey === 'yourAPIKEY' ||
    apiKey.length !== 64 ||
    apiUserName.length < 6
  )
}

const normaliseLocalLink = (link: string) => link.replace(/\/$/, '')

const DEFAULT_MEDIA_SFU_ROOM_API_URL = 'https://mediasfu.com/v1/rooms/'

const normaliseManagedRoomApi = (link: string) => {
  const normalisedLink = normaliseLocalLink(link)

  if (normalisedLink.includes('/v1/rooms')) {
    return `${normalisedLink}/`
  }

  return `${normalisedLink}/v1/rooms/`
}

const resolveRoomApiLink = (localLink: string, action: 'createRoom' | 'joinRoom') => {
  const trimmedLink = localLink.trim()

  if (!trimmedLink) {
    return DEFAULT_MEDIA_SFU_ROOM_API_URL
  }

  if (trimmedLink.includes('mediasfu.com')) {
    return normaliseManagedRoomApi(trimmedLink)
  }

  return `${normaliseLocalLink(trimmedLink)}/${action}`
}

/** A refused request's error: the server's message, plus its code (when sent) and the HTTP status. */
type RoomResult = {
  data: CreateJoinRoomResponse | CreateJoinRoomError | null
  success: boolean
  /** The server's whole JSON reply, as received, on success and on refusal. */
  raw?: Record<string, unknown>
}

// The server's own message and code (for example 402 SIGN_CREDITS_REQUIRED), not just the status, plus its whole reply.
const refusedResult = (reply: MediaSFUReplyRead, status: number, prefix: string): RoomResult => {
  const refusal = readMediaSFURefusal(reply, status)
  const refused: CreateJoinRoomError = { error: `${prefix}, ${refusal.message}`, status }
  if (refusal.code) refused.code = refusal.code
  return reply.raw ? { data: refused, success: false, raw: reply.raw } : { data: refused, success: false }
}

const getStorage = () => {
  if (typeof window === 'undefined' || !('localStorage' in window)) {
    return undefined
  }
  return window.localStorage
}

const withPendingGuard = async <T>(
  key: string,
  task: () => Promise<T>,
  timeoutMs = 30 * 1000,
): Promise<T> => {
  const storage = getStorage()
  if (!storage) {
    return task()
  }

  const storageKey = `mediasfu_pending_${key}`
  try {
    const existing = storage.getItem(storageKey)
    if (existing) {
      const parsed = JSON.parse(existing) as { timestamp: number }
      if (Date.now() - parsed.timestamp < timeoutMs) {
        throw Object.assign(new Error('Room creation already in progress'), {
          mediasfuPending: true,
        })
      }
      storage.removeItem(storageKey)
    }

    storage.setItem(storageKey, JSON.stringify({ timestamp: Date.now() }))

    const result = await task()

    storage.removeItem(storageKey)
    return result
  } catch (error) {
    if (error instanceof Error && (error as any).mediasfuPending) {
      throw error
    }

    storage.removeItem(storageKey)
    throw error
  }
}

export const createRoomOnMediaSFU: CreateJoinRoomType = async ({
  payload,
  apiUserName,
  apiKey,
  localLink = '',
}: {
  payload: CreateMediaSFURoomOptions | JoinMediaSFURoomOptions
  apiUserName: string
  apiKey: string
  localLink?: string
}) => {
  const roomIdentifier =
    payload.action === 'create'
      ? `create_${payload.userName}_${(payload as CreateMediaSFURoomOptions).duration}_${(payload as CreateMediaSFURoomOptions).capacity}`
      : `join_${(payload as JoinMediaSFURoomOptions).meetingID ?? 'unknown'}_${payload.userName}`

  const execute = async (): Promise<RoomResult> => {
    try {
      if (isCredentialInvalid(apiUserName, apiKey)) {
        return { data: { error: 'Invalid credentials' }, success: false }
      }

      const finalLink = resolveRoomApiLink(localLink, 'createRoom')

      const response = await fetch(finalLink, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiUserName}:${apiKey}`,
        },
        // Typed fields as given, plus `extra` fields the typed ones do not set.
        body: JSON.stringify(buildMediaSFURequestBody(payload)),
      })

      const reply = await readMediaSFUReply(response)
      if (!response.ok) {
        return refusedResult(reply, response.status, 'Unable to create room')
      }
      if (!reply.body || typeof reply.body !== 'object') {
        throw new Error('Room service returned an invalid response.')
      }

      const data = reply.body as CreateJoinRoomResponse
      rememberCredential(data, payload.userName)
      return reply.raw ? { data, success: true, raw: reply.raw } : { data, success: true }
    } catch (error) {
      const message = (error as Error).message ?? 'unknown error'
      return {
        data: { error: `Unable to create room, ${message}` },
        success: false,
      }
    }
  }

  try {
    return await withPendingGuard(roomIdentifier, execute)
  } catch (error) {
    if (error instanceof Error && (error as any).mediasfuPending) {
      return {
        data: { error: 'Room creation already in progress' },
        success: false,
      }
    }

    const message = (error as Error).message ?? 'unknown error'
    return {
      data: { error: `Unable to create room, ${message}` },
      success: false,
    }
  }
}

export const joinRoomOnMediaSFU: JoinRoomOnMediaSFUType = async ({
  payload,
  apiUserName,
  apiKey,
  localLink = '',
}: {
  payload: JoinMediaSFURoomOptions
  apiUserName: string
  apiKey: string
  localLink?: string
}) => {
  try {
    if (isCredentialInvalid(apiUserName, apiKey)) {
      return { data: { error: 'Invalid credentials' }, success: false }
    }

    const finalLink = resolveRoomApiLink(localLink, 'joinRoom')

    // After a reload, prove this tab is the same participant with the credential it last received (older servers
    // ignore the field).
    const join = payload as JoinMediaSFURoomOptions & { rejoinSecret?: string }
    const stored = join?.action === 'join' ? await readRejoinCredentialAsync(join.meetingID, join.userName) : null
    // Typed fields as given, plus `extra` fields the typed ones do not set.
    const sent = buildMediaSFURequestBody(payload)
    const body = stored && !join.rejoinSecret ? { ...sent, rejoinSecret: stored.secret } : sent

    const response = await fetch(finalLink, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiUserName}:${apiKey}`,
      },
      body: JSON.stringify(body),
    })

    const reply = await readMediaSFUReply(response)
    const raw = reply.raw ? { raw: reply.raw } : {}
    if (!response.ok) {
      // The server still refuses the name (an older server): the stored credential stays valid for the same
      // participant, so reuse it. A revoked one (kick, ban) is refused when connecting.
      if (stored) {
        if (/already taken/i.test(reply.text)) {
          return {
            data: {
              message: 'Room joined successfully',
              roomName: stored.roomName,
              publicURL: stored.publicURL || stored.link || '',
              link: stored.link || '',
              secret: stored.secret,
              success: true,
            },
            success: true,
            ...raw,
          }
        }
      }
      return refusedResult(reply, response.status, 'Unable to join room')
    }
    if (!reply.body || typeof reply.body !== 'object') {
      throw new Error('Room service returned an invalid response.')
    }

    let data = reply.body as CreateJoinRoomResponse & { waiting?: boolean; userName?: string }
    // wait-room-api-v1: the room has a waiting room; wait here until the host decides, then continue the normal join.
    if (data?.waiting === true && data?.secret) {
      const admission = await waitForRoomAdmission({
        roomName: data.roomName || payload.meetingID,
        userName: data.userName || payload.userName,
        secret: data.secret,
        apiUserName,
        apiKey,
        endpoint: finalLink,
      })
      if (admission.status !== 'admitted' || !admission.data) {
        return { data: { error: admission.error || WAITING_ROOM_DECLINED_MESSAGE }, success: false, ...raw }
      }
      data = { ...data, ...admission.data, waiting: false, message: 'Room joined successfully', success: true }
    }
    rememberCredential(data, payload.userName, payload.meetingID)
    return { data, success: true, ...raw }
  } catch (error) {
    const reason = (error as Error).message ?? 'unknown error'
    return {
      data: { error: `Unable to join room, ${reason}` },
      success: false,
    }
  }
}
