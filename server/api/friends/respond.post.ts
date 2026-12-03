import { requireUser } from '~~/server/utils/session'
import { respondToFriendRequest } from '~~/server/utils/friendService'

// POST /api/friends/respond — body { requestId, action: 'accept' | 'decline' }.
export default defineEventHandler(async (event) => {
  const user = requireUser(event)
  const body = await readBody<{ requestId?: unknown; action?: unknown }>(event)

  if (typeof body?.requestId !== 'string' || !body.requestId.trim()) {
    throw createError({ statusCode: 400, statusMessage: 'requestId is required' })
  }
  if (body.action !== 'accept' && body.action !== 'decline') {
    throw createError({ statusCode: 400, statusMessage: "action must be 'accept' or 'decline'" })
  }

  return respondToFriendRequest(user.id, body.requestId, body.action)
})
