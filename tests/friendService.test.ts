// @vitest-environment node
//
// Friend management and pre-selected messaging: server/utils/friendService.ts
// and the /api/friends/* routes, plus the friends-only check on
// GET /api/house/:userId. Runs against in-memory SQLite with the project's real
// migrations applied — no .env, no database file.

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createApp,
  createError,
  createRouter,
  defineEventHandler,
  getQuery,
  getRouterParam,
  readBody,
  toWebHandler,
} from 'h3'
import { eq } from 'drizzle-orm'
import { friendMessages, friendships, houses, user } from '../server/db/schema'
import { db } from '../server/utils/db'
import { DEFAULT_AVATAR } from '../shared/utils/avatarOptions'
import {
  areFriends,
  findUserById,
  getFriendHouse,
  getFriendSuggestions,
  getFriendsList,
  getPreselectedMessages,
  removeFriend,
  respondToFriendRequest,
  sendFriendRequest,
  sendPreselectedMessage,
} from '../server/utils/friendService'

vi.mock('../server/utils/db', async () => {
  const Database = (await import('better-sqlite3')).default
  const { drizzle } = await import('drizzle-orm/better-sqlite3')
  const { migrate } = await import('drizzle-orm/better-sqlite3/migrator')
  const sqlite = new Database(':memory:')
  sqlite.pragma('foreign_keys = ON')
  const db = drizzle(sqlite)
  migrate(db, { migrationsFolder: 'drizzle' })
  return { db }
})

// Nitro auto-imports these in the running app.
vi.stubGlobal('createError', createError)
vi.stubGlobal('defineEventHandler', defineEventHandler)
vi.stubGlobal('getRouterParam', getRouterParam)
vi.stubGlobal('readBody', readBody)
vi.stubGlobal('getQuery', getQuery)

// Whole seconds, because timestamps are stored at one-second resolution.
const NOW = new Date(Math.floor((Date.now() + 60 * 60 * 1000) / 1000) * 1000); // 1 hour from now, so the extras are always the newest users

/** user-1 and user-2 as accepted friends; returns the friendship id. */
function befriend(a = 'user-1', b = 'user-2') {
  const { requestId } = sendFriendRequest(a, b, NOW)
  respondToFriendRequest(b, requestId, 'accept', NOW)
  return requestId
}

function friendshipRows() {
  return db.select().from(friendships).all()
}

beforeEach(() => {
  db.delete(friendMessages).run()
  db.delete(friendships).run()
  db.delete(houses).run()
  db.delete(user).run()
  db.insert(user)
    .values([
      { id: 'user-1', name: 'User One', email: 'one@utdallas.edu', image: 'avatar-1' },
      { id: 'user-2', name: 'User Two', email: 'two@utdallas.edu' },
      { id: 'user-3', name: 'User Three', email: 'three@utdallas.edu' },
    ])
    .run()
  db.insert(houses)
    .values({ id: 'house-2', userId: 'user-2', name: 'Two’s House', baseAssetKey: 'house/base' })
    .run()
})

describe('friend requests', () => {
  it('starts every new user with an empty friends list', () => {
    expect(getFriendsList('user-1')).toEqual({ friends: [], incoming: [], outgoing: [] })
  })

  it('creates a pending request that shows as outgoing and incoming', () => {
    const sent = sendFriendRequest('user-1', 'user-2', NOW)

    expect(sent).toEqual({
      requestId: expect.any(String),
      targetUserId: 'user-2',
      status: 'pending',
      sentAt: NOW,
    })
    expect(getFriendsList('user-1')).toEqual({
      friends: [],
      incoming: [],
      outgoing: [
        {
          requestId: sent.requestId,
          userId: 'user-2',
          username: 'User Two',
          profileImage: null,
          sentAt: NOW,
        },
      ],
    })
    expect(getFriendsList('user-2').incoming).toEqual([
      {
        requestId: sent.requestId,
        userId: 'user-1',
        username: 'User One',
        profileImage: '/api/users/user-1/profile',
        sentAt: NOW,
      },
    ])
    expect(friendshipRows()[0]?.pairKey).toBe('user-1:user-2')
  })

  it('rejects adding yourself and unknown users', () => {
    expect(() => sendFriendRequest('user-1', 'user-1')).toThrow(
      'You cannot add yourself as a friend'
    )
    expect(() => sendFriendRequest('user-1', 'nobody')).toThrow('User not found')
    expect(friendshipRows()).toEqual([])
  })

  it('rejects duplicate requests in either direction', () => {
    sendFriendRequest('user-1', 'user-2', NOW)

    expect(() => sendFriendRequest('user-1', 'user-2')).toThrow('Friend request already sent')
    expect(() => sendFriendRequest('user-2', 'user-1')).toThrow(
      'This user already sent you a friend request'
    )
    expect(friendshipRows()).toHaveLength(1)
  })

  it('rejects a request to someone who is already a friend', () => {
    befriend()

    expect(() => sendFriendRequest('user-1', 'user-2')).toThrow('You are already friends')
    expect(() => sendFriendRequest('user-2', 'user-1')).toThrow('You are already friends')
  })

  it('accepts a request, making both users friends', () => {
    const { requestId } = sendFriendRequest('user-1', 'user-2', NOW)

    expect(respondToFriendRequest('user-2', requestId, 'accept', NOW)).toEqual({
      requestId,
      friendId: 'user-1',
      status: 'accepted',
      respondedAt: NOW,
    })
    expect(areFriends('user-1', 'user-2')).toBe(true)
    expect(areFriends('user-2', 'user-1')).toBe(true)
    expect(getFriendsList('user-1')).toEqual({
      friends: [
        {
          friendshipId: requestId,
          userId: 'user-2',
          username: 'User Two',
          profileImage: null,
          avatar: DEFAULT_AVATAR,
          since: NOW,
          unreadCount: 0,
        },
      ],
      incoming: [],
      outgoing: [],
    })
  })

  it('declines a request, removing it from both lists', () => {
    const { requestId } = sendFriendRequest('user-1', 'user-2', NOW)

    expect(respondToFriendRequest('user-2', requestId, 'decline', NOW).status).toBe('declined')
    expect(areFriends('user-1', 'user-2')).toBe(false)
    expect(getFriendsList('user-1')).toEqual({ friends: [], incoming: [], outgoing: [] })
    expect(getFriendsList('user-2')).toEqual({ friends: [], incoming: [], outgoing: [] })
  })

  it('only lets the recipient answer, and only once', () => {
    const { requestId } = sendFriendRequest('user-1', 'user-2', NOW)

    expect(() => respondToFriendRequest('user-1', requestId, 'accept')).toThrow(
      'Friend request not found'
    )
    expect(() => respondToFriendRequest('user-3', requestId, 'accept')).toThrow(
      'Friend request not found'
    )
    respondToFriendRequest('user-2', requestId, 'decline')
    expect(() => respondToFriendRequest('user-2', requestId, 'accept')).toThrow(
      'Friend request not found'
    )
    expect(() => respondToFriendRequest('user-2', 'missing', 'accept')).toThrow(
      'Friend request not found'
    )
  })

  it('lets either user ask again after a decline, reusing the same row', () => {
    const { requestId } = sendFriendRequest('user-1', 'user-2', NOW)
    respondToFriendRequest('user-2', requestId, 'decline')

    const again = sendFriendRequest('user-2', 'user-1', NOW)

    expect(again.requestId).toBe(requestId)
    expect(friendshipRows()).toEqual([
      expect.objectContaining({
        requesterId: 'user-2',
        recipientId: 'user-1',
        status: 'pending',
        respondedAt: null,
      }),
    ])
  })
})

describe('removing friends', () => {
  it('soft-deletes the friendship instead of deleting the row', () => {
    befriend()

    expect(removeFriend('user-2', 'user-1', NOW)).toEqual({ friendId: 'user-1', removed: true })
    expect(areFriends('user-1', 'user-2')).toBe(false)
    expect(getFriendsList('user-1').friends).toEqual([])
    expect(friendshipRows()).toEqual([
      expect.objectContaining({ status: 'accepted', removed: true, removedAt: NOW }),
    ])
  })

  it('returns 404 for someone who is not a friend', () => {
    sendFriendRequest('user-1', 'user-2', NOW)

    expect(() => removeFriend('user-1', 'user-2')).toThrow('Friend not found')
    expect(() => removeFriend('user-1', 'user-3')).toThrow('Friend not found')
  })

  it('keeps message history when the two become friends again', () => {
    befriend()
    sendPreselectedMessage('user-1', 'user-2', 'hello', NOW)
    removeFriend('user-1', 'user-2')

    expect(() => getPreselectedMessages('user-1', 'user-2')).toThrow(
      'You are not friends with this user'
    )

    const { requestId } = sendFriendRequest('user-2', 'user-1', NOW)
    respondToFriendRequest('user-1', requestId, 'accept')

    expect(getPreselectedMessages('user-2', 'user-1')).toEqual([
      expect.objectContaining({ templateId: 'hello', fromMe: false }),
    ])
  })
})

describe('pre-selected messages', () => {
  it('sends a template message and returns the conversation in order', () => {
    befriend()

    const sent = sendPreselectedMessage('user-1', 'user-2', 'hello', NOW)
    sendPreselectedMessage('user-2', 'user-1', 'thank_you', NOW)

    expect(sent).toEqual({
      id: expect.any(String),
      senderId: 'user-1',
      fromMe: true,
      templateId: 'hello',
      text: 'Hi there! 👋',
      sentAt: NOW,
    })
    expect(getPreselectedMessages('user-2', 'user-1')).toEqual([
      expect.objectContaining({ senderId: 'user-1', fromMe: false, templateId: 'hello' }),
      expect.objectContaining({ senderId: 'user-2', fromMe: true, templateId: 'thank_you' }),
    ])
  })

  it('counts unread messages until the recipient opens the conversation', () => {
    befriend()
    sendPreselectedMessage('user-1', 'user-2', 'hello', NOW)
    sendPreselectedMessage('user-1', 'user-2', 'thank_you', NOW)

    // Your own messages are never unread for you.
    expect(getFriendsList('user-1').friends[0]!.unreadCount).toBe(0)
    expect(getFriendsList('user-2').friends[0]!.unreadCount).toBe(2)

    // The sender re-reading the conversation does not clear it for the recipient.
    getPreselectedMessages('user-1', 'user-2', NOW)
    expect(getFriendsList('user-2').friends[0]!.unreadCount).toBe(2)

    getPreselectedMessages('user-2', 'user-1', NOW)
    expect(getFriendsList('user-2').friends[0]!.unreadCount).toBe(0)

    sendPreselectedMessage('user-1', 'user-2', 'hello', NOW)
    expect(getFriendsList('user-2').friends[0]!.unreadCount).toBe(1)
  })

  it('rejects templates that are not on the approved list', () => {
    befriend()

    expect(() => sendPreselectedMessage('user-1', 'user-2', 'anything I want')).toThrow(
      'Unknown message template'
    )
    expect(db.select().from(friendMessages).all()).toEqual([])
  })

  it('only allows messaging current friends', () => {
    sendFriendRequest('user-1', 'user-2', NOW)

    expect(() => sendPreselectedMessage('user-1', 'user-2', 'hello')).toThrow(
      'You are not friends with this user'
    )
    expect(() => sendPreselectedMessage('user-1', 'user-3', 'hello')).toThrow(
      'You are not friends with this user'
    )
    expect(() => getPreselectedMessages('user-1', 'user-3')).toThrow(
      'You are not friends with this user'
    )
  })

  it('returns null text for a template that has since been retired', () => {
    const friendshipId = befriend()
    db.insert(friendMessages)
      .values({ friendshipId, senderId: 'user-1', templateId: 'retired_template', createdAt: NOW })
      .run()

    expect(getPreselectedMessages('user-1', 'user-2')).toEqual([
      expect.objectContaining({ templateId: 'retired_template', text: null }),
    ])
  })
})

describe('visiting a friend’s house', () => {
  it('allows friends and the owner, and refuses everyone else', () => {
    expect(() => getFriendHouse('user-1', 'user-2')).toThrow("You can only visit friends' houses")

    befriend()
    expect(getFriendHouse('user-1', 'user-2')).toMatchObject({ id: 'house-2', ownerId: 'user-2' })
    expect(getFriendHouse('user-2', 'user-2')).toMatchObject({ id: 'house-2' })

    removeFriend('user-1', 'user-2')
    expect(() => getFriendHouse('user-1', 'user-2')).toThrow("You can only visit friends' houses")
  })
})

describe('finding a user by id', () => {
  it('returns the public profile and how the two users are related', () => {
    expect(findUserById('user-1', 'user-2')).toEqual({
      userId: 'user-2',
      username: 'User Two',
      profileImage: null,
      relationship: 'none',
      requestId: null,
    })
    expect(findUserById('user-1', 'user-1').relationship).toBe('self')

    const { requestId } = sendFriendRequest('user-1', 'user-2', NOW)
    expect(findUserById('user-1', 'user-2')).toMatchObject({ relationship: 'outgoing', requestId })
    expect(findUserById('user-2', 'user-1')).toMatchObject({ relationship: 'incoming', requestId })

    respondToFriendRequest('user-2', requestId, 'accept')
    expect(findUserById('user-1', 'user-2')).toMatchObject({
      relationship: 'friend',
      requestId: null,
    })

    removeFriend('user-1', 'user-2')
    expect(findUserById('user-1', 'user-2').relationship).toBe('none')
  })

  it('returns 404 for an unknown id', () => {
    expect(() => findUserById('user-1', 'nobody')).toThrow('User not found')
  })
})

describe('people you can add', () => {
  const ids = (viewer = 'user-1') => getFriendSuggestions(viewer).map((s) => s.userId)

  it('lists the other students with their relationship, but not the viewer', () => {
    expect(getFriendSuggestions('user-1')).toEqual(
      expect.arrayContaining([
        {
          userId: 'user-2',
          username: 'User Two',
          profileImage: null,
          relationship: 'none',
          requestId: null,
        },
        expect.objectContaining({ userId: 'user-3', relationship: 'none' }),
      ])
    )
    expect(ids()).not.toContain('user-1')
  })

  it('keeps pending requests in the list, and drops current friends', () => {
    const { requestId } = sendFriendRequest('user-1', 'user-2', NOW)
    expect(getFriendSuggestions('user-1').find((s) => s.userId === 'user-2')).toMatchObject({
      relationship: 'outgoing',
      requestId,
    })
    expect(getFriendSuggestions('user-2').find((s) => s.userId === 'user-1')).toMatchObject({
      relationship: 'incoming',
    })

    respondToFriendRequest('user-2', requestId, 'accept', NOW)
    expect(ids()).toEqual(['user-3'])

    // A removed friend can be added again.
    removeFriend('user-1', 'user-2')
    expect(ids()).toContain('user-2')
  })

  it('leaves out banned students', () => {
    db.update(user).set({ banned: true }).where(eq(user.id, 'user-3')).run()
    expect(ids()).toEqual(['user-2'])
  })

  it('shows at most 10, newest sign-ups first', () => {
    db.insert(user)
      .values(
        Array.from({ length: 12 }, (_, i) => ({
          id: `extra-${i}`,
          name: `Extra ${i}`,
          email: `extra-${i}@utdallas.edu`,
          createdAt: new Date(NOW.getTime() + (i + 1) * 60_000),
        }))
      )
      .run()

    const list = ids()
    expect(list).toHaveLength(10)
    expect(list[0]).toBe('extra-11')
  })
})

describe('/api/friends routes', () => {
  let request: (method: string, path: string, asUser?: string, body?: unknown) => Promise<Response>

  beforeAll(async () => {
    const route = async (path: string) => (await import(`../server/api/${path}`)).default

    // Stands in for server/middleware/auth.ts: a test header picks the caller.
    const app = createApp()
      .use(
        defineEventHandler((event) => {
          const id = event.headers.get('x-test-user')
          if (id) event.context.user = { id } as never
        })
      )
      .use(
        createRouter()
          .get('/api/friends', await route('friends/index.get'))
          .get('/api/friends/search', await route('friends/search.get'))
          .get('/api/friends/suggestions', await route('friends/suggestions.get'))
          .post('/api/friends/request', await route('friends/request.post'))
          .post('/api/friends/respond', await route('friends/respond.post'))
          .delete('/api/friends/:friendId', await route('friends/[friendId].delete'))
          .post('/api/friends/messages', await route('friends/messages.post'))
          .get('/api/friends/messages/:friendId', await route('friends/messages/[friendId].get'))
          .get('/api/house/:userId', await route('house/[userId].get'))
      )
    const handler = toWebHandler(app)

    request = (method, path, asUser, body) =>
      handler(
        new Request(`http://localhost${path}`, {
          method,
          headers: {
            ...(asUser ? { 'x-test-user': asUser } : {}),
            ...(body ? { 'content-type': 'application/json' } : {}),
          },
          body: body ? JSON.stringify(body) : undefined,
        })
      )
  })

  it('returns 401 on every route without a signed-in user', async () => {
    const calls: Array<[string, string, unknown?]> = [
      ['GET', '/api/friends'],
      ['GET', '/api/friends/search?userId=user-2'],
      ['GET', '/api/friends/suggestions'],
      ['POST', '/api/friends/request', { targetUserId: 'user-2' }],
      ['POST', '/api/friends/respond', { requestId: 'x', action: 'accept' }],
      ['DELETE', '/api/friends/user-2'],
      ['POST', '/api/friends/messages', { friendId: 'user-2', templateId: 'hello' }],
      ['GET', '/api/friends/messages/user-2'],
      ['GET', '/api/house/user-2'],
    ]

    for (const [method, path, body] of calls) {
      expect((await request(method, path, undefined, body)).status, `${method} ${path}`).toBe(401)
    }
    expect(friendshipRows()).toEqual([])
  })

  it('runs the full request → accept → message → remove flow', async () => {
    const sent = await request('POST', '/api/friends/request', 'user-1', { targetUserId: 'user-2' })
    expect(sent.status).toBe(200)
    const { requestId } = await sent.json()

    const incoming = await (await request('GET', '/api/friends', 'user-2')).json()
    expect(incoming.incoming).toEqual([expect.objectContaining({ requestId, userId: 'user-1' })])

    const accepted = await request('POST', '/api/friends/respond', 'user-2', {
      requestId,
      action: 'accept',
    })
    expect(await accepted.json()).toMatchObject({ status: 'accepted' })

    const message = await request('POST', '/api/friends/messages', 'user-2', {
      friendId: 'user-1',
      templateId: 'proud_of_you',
    })
    expect(await message.json()).toMatchObject({ templateId: 'proud_of_you', fromMe: true })

    const history = await (await request('GET', '/api/friends/messages/user-2', 'user-1')).json()
    expect(history).toEqual([
      expect.objectContaining({ templateId: 'proud_of_you', fromMe: false }),
    ])

    expect((await request('GET', '/api/house/user-2', 'user-1')).status).toBe(200)

    const removed = await request('DELETE', '/api/friends/user-2', 'user-1')
    expect(await removed.json()).toEqual({ friendId: 'user-2', removed: true })
    expect((await request('GET', '/api/house/user-2', 'user-1')).status).toBe(403)
  })

  it('maps service errors to the right status codes', async () => {
    const status = async (...args: Parameters<typeof request>) => (await request(...args)).status

    expect(await status('POST', '/api/friends/request', 'user-1', { targetUserId: 'user-1' })).toBe(
      400
    )
    expect(await status('POST', '/api/friends/request', 'user-1', { targetUserId: 'nobody' })).toBe(
      404
    )
    expect(await status('POST', '/api/friends/request', 'user-1', { targetUserId: 'user-2' })).toBe(
      200
    )
    expect(await status('POST', '/api/friends/request', 'user-1', { targetUserId: 'user-2' })).toBe(
      409
    )
    expect(
      await status('POST', '/api/friends/respond', 'user-1', {
        requestId: 'missing',
        action: 'accept',
      })
    ).toBe(404)
    expect(await status('DELETE', '/api/friends/user-3', 'user-1')).toBe(404)
    expect(
      await status('POST', '/api/friends/messages', 'user-1', {
        friendId: 'user-2',
        templateId: 'hello',
      })
    ).toBe(403)
    expect(await status('GET', '/api/friends/messages/user-2', 'user-1')).toBe(403)
  })

  it('returns 400 for malformed bodies', async () => {
    const status = async (path: string, body: unknown) =>
      (await request('POST', path, 'user-1', body)).status

    expect(await status('/api/friends/request', {})).toBe(400)
    expect(await status('/api/friends/request', { targetUserId: 42 })).toBe(400)
    expect(await status('/api/friends/respond', { requestId: 'x' })).toBe(400)
    expect(await status('/api/friends/respond', { requestId: 'x', action: 'maybe' })).toBe(400)
    expect(await status('/api/friends/messages', { friendId: 'user-2' })).toBe(400)

    befriend()
    expect(await status('/api/friends/messages', { friendId: 'user-2', templateId: 'nope' })).toBe(
      400
    )
  })

  it('stores nothing when a request is rejected', async () => {
    await request('POST', '/api/friends/request', 'user-1', { targetUserId: 'user-1' })
    expect(
      db.select().from(friendships).where(eq(friendships.requesterId, 'user-1')).all()
    ).toEqual([])
  })

  it('searches by user id', async () => {
    const found = await request('GET', '/api/friends/search?userId=user-2', 'user-1')
    expect(found.status).toBe(200)
    expect(await found.json()).toMatchObject({ userId: 'user-2', relationship: 'none' })

    expect((await request('GET', '/api/friends/search?userId=nobody', 'user-1')).status).toBe(404)
    expect((await request('GET', '/api/friends/search', 'user-1')).status).toBe(400)
  })
})
