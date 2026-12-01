import { requireUser } from '~~/server/utils/session'
import { getFriendsList } from '~~/server/utils/friendService'

// GET /api/friends — accepted friends plus incoming and outgoing pending requests.
export default defineEventHandler((event) => getFriendsList(requireUser(event).id))
