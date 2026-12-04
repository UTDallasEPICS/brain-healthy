import { requireUser } from '~~/server/utils/session'
import { saveAvatar } from '~~/server/utils/avatarService'

// PUT /api/avatar — body { name, color, face, accessory }. The option ids must
// come from shared/utils/avatarOptions.ts.
export default defineEventHandler(async (event) => {
  const user = requireUser(event)
  const body = await readBody<Record<string, unknown> | null>(event)
  return saveAvatar(user.id, body ?? {})
})
