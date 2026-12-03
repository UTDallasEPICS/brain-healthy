import { requireUser } from '~~/server/utils/session'
import { getAvatar } from '~~/server/utils/avatarService'

// GET /api/avatar — the signed-in student's avatar (the default look if unsaved).
export default defineEventHandler((event) => getAvatar(requireUser(event).id))
