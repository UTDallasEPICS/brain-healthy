import { requireUser } from '~~/server/utils/session'
import { removeFriend } from '~~/server/utils/friendService'

// DELETE /api/friends/:friendId — soft-deletes the friendship.
export default defineEventHandler((event) => {
  const user = requireUser(event)

  const friendId = getRouterParam(event, 'friendId')
  if (!friendId) {
    throw createError({ statusCode: 400, statusMessage: 'Missing friendId' })
  }

  return removeFriend(user.id, friendId)
})
