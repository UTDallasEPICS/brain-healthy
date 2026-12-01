import { requireUser } from '~~/server/utils/session'
import { getPreselectedMessages } from '~~/server/utils/friendService'

// GET /api/friends/messages/:friendId — message history with a friend, oldest first.
export default defineEventHandler((event) => {
  const user = requireUser(event)

  const friendId = getRouterParam(event, 'friendId')
  if (!friendId) {
    throw createError({ statusCode: 400, statusMessage: 'Missing friendId' })
  }

  return getPreselectedMessages(user.id, friendId)
})
