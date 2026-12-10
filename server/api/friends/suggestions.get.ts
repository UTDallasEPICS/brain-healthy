import { requireUser } from '~~/server/utils/session'
import { getFriendSuggestions } from '~~/server/utils/friendService'

// GET /api/friends/suggestions — up to 10 other students for the Add tab, each
// with the caller's relationship to them ('incoming' | 'outgoing' | 'none').
export default defineEventHandler((event) => getFriendSuggestions(requireUser(event).id))
