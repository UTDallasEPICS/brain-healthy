import { eq } from 'drizzle-orm'
import { avatars, houses } from '../db/schema'
import {
  AVATAR_ACCESSORIES,
  AVATAR_COLORS,
  AVATAR_FACES,
  AVATAR_NAME_MAX_LENGTH,
  DEFAULT_AVATAR,
  type AvatarLook,
} from '../../shared/utils/avatarOptions'
import { db } from './db'
import { ensureHouse, getPlacedDecorations, sameSpot } from './decorationService'

/** The student's saved avatar, or the default look if they never saved one. */
export function getAvatar(userId: string): AvatarLook {
  const row = db.select().from(avatars).where(eq(avatars.userId, userId)).get()
  if (!row) return { ...DEFAULT_AVATAR }
  return { name: row.name, color: row.color, face: row.face, accessory: row.accessory }
}

function pickOption(field: string, value: unknown, options: { id: string }[]) {
  if (typeof value !== 'string' || !options.some((option) => option.id === value)) {
    throw createError({ statusCode: 400, statusMessage: `Unknown avatar ${field}` })
  }
  return value
}

/** Validate a look against the catalog and save it as the student's avatar. */
export function saveAvatar(userId: string, input: Record<string, unknown>, now = new Date()) {
  const name = typeof input.name === 'string' ? input.name.trim() : ''
  if (!name) {
    throw createError({ statusCode: 400, statusMessage: 'Avatar name is required' })
  }
  if (name.length > AVATAR_NAME_MAX_LENGTH) {
    throw createError({
      statusCode: 400,
      statusMessage: `Avatar name must be ${AVATAR_NAME_MAX_LENGTH} characters or fewer`,
    })
  }

  const look: AvatarLook = {
    name,
    color: pickOption('color', input.color, AVATAR_COLORS),
    face: pickOption('face', input.face, AVATAR_FACES),
    accessory: pickOption('accessory', input.accessory, AVATAR_ACCESSORIES),
  }

  db.insert(avatars)
    .values({ userId, ...look, updatedAt: now })
    .onConflictDoUpdate({ target: avatars.userId, set: { ...look, updatedAt: now } })
    .run()

  return look
}

/**
 * Move the student's avatar to a spot in their room. The spot is a room
 * percentage like a decoration's position, and must not already hold a
 * placed decoration.
 */
export function saveAvatarPosition(userId: string, input: Record<string, unknown>) {
  for (const key of ['positionX', 'positionY'] as const) {
    const value = input[key]
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 100) {
      throw createError({ statusCode: 400, statusMessage: `${key} must be between 0 and 100` })
    }
  }
  const spot = { x: input.positionX as number, y: input.positionY as number }

  return db.transaction(
    (tx) => {
      const house = ensureHouse(userId, tx)
      const blocked = getPlacedDecorations(userId, house.id).some((item) =>
        sameSpot({ x: item.positionX, y: item.positionY }, spot)
      )
      if (blocked) {
        throw createError({ statusCode: 409, statusMessage: 'Something is already there' })
      }
      tx.update(houses)
        .set({ avatarPositionX: spot.x, avatarPositionY: spot.y })
        .where(eq(houses.id, house.id))
        .run()
      return { avatarPosition: spot }
    },
    { behavior: 'immediate' }
  )
}
