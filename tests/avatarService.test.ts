// @vitest-environment node
//
// Avatar customization: server/utils/avatarService.ts and GET/PUT /api/avatar.
// Runs against in-memory SQLite with the project's real migrations applied.

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createApp,
  createError,
  createRouter,
  defineEventHandler,
  readBody,
  toWebHandler,
} from 'h3'
import { avatars, user } from '../server/db/schema'
import { db } from '../server/utils/db'
import { getAvatar, saveAvatar } from '../server/utils/avatarService'
import { DEFAULT_AVATAR } from '../shared/utils/avatarOptions'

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

vi.stubGlobal('createError', createError)
vi.stubGlobal('defineEventHandler', defineEventHandler)
vi.stubGlobal('readBody', readBody)

const LOOK = { name: 'Comet', color: 'grape', face: 'excited', accessory: 'cap' }

beforeEach(() => {
  db.delete(avatars).run()
  db.delete(user).run()
  db.insert(user)
    .values([
      { id: 'user-1', name: 'User One', email: 'one@utdallas.edu' },
      { id: 'user-2', name: 'User Two', email: 'two@utdallas.edu' },
    ])
    .run()
})

describe('avatarService', () => {
  it('returns the default look before the student saves one', () => {
    expect(getAvatar('user-1')).toEqual(DEFAULT_AVATAR)
    expect(db.select().from(avatars).all()).toHaveLength(0)
  })

  it('saves a look and returns it on later reads', () => {
    expect(saveAvatar('user-1', LOOK)).toEqual(LOOK)
    expect(getAvatar('user-1')).toEqual(LOOK)
    expect(getAvatar('user-2')).toEqual(DEFAULT_AVATAR)
  })

  it('updates the same row when saved again', () => {
    saveAvatar('user-1', LOOK)
    saveAvatar('user-1', { ...LOOK, face: 'sleepy', accessory: 'none' })
    expect(db.select().from(avatars).all()).toHaveLength(1)
    expect(getAvatar('user-1')).toMatchObject({ face: 'sleepy', accessory: 'none' })
  })

  it('trims the name and rejects blank or too-long names', () => {
    expect(saveAvatar('user-1', { ...LOOK, name: '  Comet  ' }).name).toBe('Comet')
    expect(() => saveAvatar('user-1', { ...LOOK, name: '   ' })).toThrow('Avatar name is required')
    expect(() => saveAvatar('user-1', { ...LOOK, name: 'x'.repeat(25) })).toThrow(
      '24 characters or fewer'
    )
  })

  it('rejects options that are not in the catalog', () => {
    expect(() => saveAvatar('user-1', { ...LOOK, color: 'neon' })).toThrow('Unknown avatar color')
    expect(() => saveAvatar('user-1', { ...LOOK, face: 42 })).toThrow('Unknown avatar face')
    expect(() => saveAvatar('user-1', { ...LOOK, accessory: undefined })).toThrow(
      'Unknown avatar accessory'
    )
    expect(getAvatar('user-1')).toEqual(DEFAULT_AVATAR)
  })
})

describe('/api/avatar routes', () => {
  let request: (method: string, asUser?: string, body?: unknown) => Promise<Response>

  beforeAll(async () => {
    const route = async (path: string) => (await import(`../server/api/${path}`)).default
    const app = createApp()
      .use(
        defineEventHandler((event) => {
          const id = event.headers.get('x-test-user')
          if (id) event.context.user = { id } as never
        })
      )
      .use(
        createRouter()
          .get('/api/avatar', await route('avatar/index.get'))
          .put('/api/avatar', await route('avatar/index.put'))
      )
    const handler = toWebHandler(app)
    request = (method, asUser, body) =>
      handler(
        new Request('http://localhost/api/avatar', {
          method,
          headers: {
            ...(asUser ? { 'x-test-user': asUser } : {}),
            ...(body ? { 'content-type': 'application/json' } : {}),
          },
          body: body ? JSON.stringify(body) : undefined,
        })
      )
  })

  it('returns 401 without a signed-in user', async () => {
    expect((await request('GET')).status).toBe(401)
    expect((await request('PUT', undefined, LOOK)).status).toBe(401)
  })

  it('saves and reads back the signed-in student’s avatar', async () => {
    const put = await request('PUT', 'user-1', LOOK)
    expect(put.status).toBe(200)
    expect(await put.json()).toEqual(LOOK)

    const get = await request('GET', 'user-1')
    expect(await get.json()).toEqual(LOOK)
    expect(await (await request('GET', 'user-2')).json()).toEqual(DEFAULT_AVATAR)
  })

  it('returns 400 for an invalid body', async () => {
    expect((await request('PUT', 'user-1', { ...LOOK, face: 'angry' })).status).toBe(400)
    expect((await request('PUT', 'user-1')).status).toBe(400)
  })
})
