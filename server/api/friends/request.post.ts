import { requireUser } from '~~/server/utils/session'
import { sendFriendRequest } from '~~/server/utils/friendService'

// POST /api/friends/request — body { targetUserId }.
export default defineEventHandler(async (event) => {
  const user = requireUser(event)
  const body = await readBody<{ targetUserId?: unknown }>(event)

  if (typeof body?.targetUserId !== 'string' || !body.targetUserId.trim()) {
    throw createError({ statusCode: 400, statusMessage: 'targetUserId is required' })
  }

  return sendFriendRequest(user.id, body.targetUserId)
})
