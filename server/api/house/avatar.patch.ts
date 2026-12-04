import { requireUser } from '~~/server/utils/session'
import { saveAvatarPosition } from '~~/server/utils/avatarService'

// PATCH /api/house/avatar — body { positionX, positionY }: where the avatar
// stands in the student's room, as percentages. Refused if a decoration is there.
export default defineEventHandler(async (event) => {
  const user = requireUser(event)
  const body = await readBody<Record<string, unknown> | null>(event)
  return saveAvatarPosition(user.id, body ?? {})
})
