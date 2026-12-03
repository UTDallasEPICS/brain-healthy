import { requireUser } from '~~/server/utils/session'
import { findUserById } from '~~/server/utils/friendService'

// GET /api/friends/search?userId=… — one student by exact user id, with the
// caller's relationship to them ('self' | 'friend' | 'incoming' | 'outgoing' | 'none').
export default defineEventHandler((event) => {
  const user = requireUser(event)
  const { userId } = getQuery(event)

  if (typeof userId !== 'string' || !userId.trim()) {
    throw createError({ statusCode: 400, statusMessage: 'userId is required' })
  }

  return findUserById(user.id, userId.trim())
})
