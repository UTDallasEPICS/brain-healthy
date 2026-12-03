import { requireUser } from '~~/server/utils/session'
import { sendPreselectedMessage } from '~~/server/utils/friendService'

// POST /api/friends/messages — body { friendId, templateId }. templateId must be
// one of FRIEND_MESSAGE_TEMPLATES (shared/utils/friendMessages.ts).
export default defineEventHandler(async (event) => {
  const user = requireUser(event)
  const body = await readBody<{ friendId?: unknown; templateId?: unknown }>(event)

  if (typeof body?.friendId !== 'string' || !body.friendId.trim()) {
    throw createError({ statusCode: 400, statusMessage: 'friendId is required' })
  }
  if (typeof body.templateId !== 'string' || !body.templateId.trim()) {
    throw createError({ statusCode: 400, statusMessage: 'templateId is required' })
  }

  return sendPreselectedMessage(user.id, body.friendId, body.templateId)
})
