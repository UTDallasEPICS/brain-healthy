import { eq } from 'drizzle-orm'
import { avatars } from '../db/schema'
import {
  AVATAR_ACCESSORIES,
  AVATAR_COLORS,
  AVATAR_FACES,
  AVATAR_NAME_MAX_LENGTH,
  DEFAULT_AVATAR,
  type AvatarLook,
} from '../../shared/utils/avatarOptions'
import { db } from './db'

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
