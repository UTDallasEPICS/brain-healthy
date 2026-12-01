import { requireUser } from '~~/server/utils/session'
import { getFriendHouse } from '~~/server/utils/friendService'

// GET /api/house/:userId — a friend's house, public fields only. 403 unless the
// two students are currently friends.
export default defineEventHandler((event) => {
  const user = requireUser(event)

  const userId = getRouterParam(event, 'userId')
  if (!userId) {
    throw createError({ statusCode: 400, statusMessage: 'Missing userId' })
  }

  return getFriendHouse(user.id, userId)
})
