import { and, asc, desc, eq, inArray, isNull, ne, notExists, or, sql } from 'drizzle-orm'
import { avatars, friendMessages, friendshipPairKey, friendships, user } from '../db/schema'
import { DEFAULT_AVATAR, type AvatarLook } from '../../shared/utils/avatarOptions'
import { getFriendMessageTemplate } from '../../shared/utils/friendMessages'
import { db } from './db'
import { getPublicHouse } from './houseService'

// One friendships row per pair of students, whoever asked first: the unique
// pair_key makes A→B and B→A the same row. That row is reused for the pair's
// whole history — a declined or removed friendship goes back to 'pending' when
// either student asks again, rather than a second row being inserted.
//
// All writes are synchronous: Drizzle transactions on better-sqlite3 lose
// atomicity if their callback awaits.

export type FriendRequestAction = 'accept' | 'decline'

type Reader = Pick<typeof db, 'select'>

/** The pair's accepted, not-removed friendship, or undefined. */
function findActiveFriendship(reader: Reader, userId: string, friendId: string) {
  return reader
    .select()
    .from(friendships)
    .where(
      and(
        eq(friendships.pairKey, friendshipPairKey(userId, friendId)),
        eq(friendships.status, 'accepted'),
        eq(friendships.removed, false)
      )
    )
    .get()
}

function requireActiveFriendship(userId: string, friendId: string) {
  const friendship = findActiveFriendship(db, userId, friendId)
  if (!friendship) {
    throw createError({ statusCode: 403, statusMessage: 'You are not friends with this user' })
  }
  return friendship
}

export function areFriends(userId: string, friendId: string): boolean {
  return userId !== friendId && findActiveFriendship(db, userId, friendId) !== undefined
}

/**
 * Accepted friends plus pending requests in both directions, each with the
 * other student's public profile. Declined and removed rows are left out.
 * Each friend carries `unreadCount`: their messages not yet opened.
 */
export function getFriendsList(userId: string) {
  const rows = db
    .select()
    .from(friendships)
    .where(
      and(
        or(eq(friendships.requesterId, userId), eq(friendships.recipientId, userId)),
        inArray(friendships.status, ['pending', 'accepted']),
        eq(friendships.removed, false)
      )
    )
    .orderBy(asc(friendships.createdAt))
    .all()

  const otherIds = rows.map((row) =>
    row.requesterId === userId ? row.recipientId : row.requesterId
  )
  const profiles = new Map(
    otherIds.length === 0
      ? []
      : db
          .select({ id: user.id, name: user.name, image: user.image })
          .from(user)
          .where(inArray(user.id, otherIds))
          .all()
          .map((profile) => [profile.id, profile])
  )

  const profileFor = (id: string) => {
    const profile = profiles.get(id)
    return publicProfile(id, profile?.name ?? '', profile?.image ?? null)
  }

  // Accepted friends show their avatar in the list; students who never saved
  // one get the default look, as on GET /api/avatar.
  const friendIds = rows
    .filter((row) => row.status === 'accepted')
    .map((row) => (row.requesterId === userId ? row.recipientId : row.requesterId))
  const looks = new Map<string, AvatarLook>(
    friendIds.length === 0
      ? []
      : db
          .select()
          .from(avatars)
          .where(inArray(avatars.userId, friendIds))
          .all()
          .map((row) => [
            row.userId,
            { name: row.name, color: row.color, face: row.face, accessory: row.accessory },
          ])
  )

  // Messages from each friend that this student has not opened yet.
  const friendshipIds = rows.filter((row) => row.status === 'accepted').map((row) => row.id)
  const unread = new Map<string, number>(
    friendshipIds.length === 0
      ? []
      : db
          .select({ friendshipId: friendMessages.friendshipId, count: sql<number>`count(*)` })
          .from(friendMessages)
          .where(
            and(
              inArray(friendMessages.friendshipId, friendshipIds),
              ne(friendMessages.senderId, userId),
              isNull(friendMessages.readAt)
            )
          )
          .groupBy(friendMessages.friendshipId)
          .all()
          .map((row) => [row.friendshipId, row.count])
  )

  const friends = []
  const incoming = []
  const outgoing = []
  for (const row of rows) {
    const otherId = row.requesterId === userId ? row.recipientId : row.requesterId
    if (row.status === 'accepted') {
      friends.push({
        friendshipId: row.id,
        ...profileFor(otherId),
        avatar: looks.get(otherId) ?? { ...DEFAULT_AVATAR },
        since: row.respondedAt,
        unreadCount: unread.get(row.id) ?? 0,
      })
    } else if (row.recipientId === userId) {
      incoming.push({ requestId: row.id, ...profileFor(otherId), sentAt: row.createdAt })
    } else {
      outgoing.push({ requestId: row.id, ...profileFor(otherId), sentAt: row.createdAt })
    }
  }

  return { friends, incoming, outgoing }
}

function publicProfile(id: string, name: string, image: string | null) {
  return {
    userId: id,
    username: name,
    // Served by GET /api/users/:id/profile; null when no picture was uploaded.
    profileImage: image ? `/api/users/${id}/profile` : null,
  }
}

export type FriendRelationship = 'self' | 'friend' | 'incoming' | 'outgoing' | 'none'

/** How the viewer stands with the other student of this (not-removed) friendships row. */
function relationshipOf(
  viewerId: string,
  row: { id: string; status: string; requesterId: string } | undefined
): { relationship: FriendRelationship; requestId: string | null } {
  if (row?.status === 'accepted') {
    return { relationship: 'friend', requestId: null }
  }
  if (row?.status === 'pending') {
    return {
      relationship: row.requesterId === viewerId ? 'outgoing' : 'incoming',
      requestId: row.id,
    }
  }
  return { relationship: 'none', requestId: null }
}

export const MAX_FRIEND_SUGGESTIONS = 10

/**
 * Up to MAX_FRIEND_SUGGESTIONS other students for the Add tab, newest
 * sign-ups first, so classmates can be added without swapping ids. Leaves out
 * the viewer, current friends, and banned accounts; pending requests stay in
 * the list with their status, so "+ Add" is never offered twice.
 */
export function getFriendSuggestions(viewerId: string, limit = MAX_FRIEND_SUGGESTIONS) {
  const isActiveFriend = db
    .select({ id: friendships.id })
    .from(friendships)
    .where(
      and(
        eq(friendships.status, 'accepted'),
        eq(friendships.removed, false),
        or(
          and(eq(friendships.requesterId, viewerId), eq(friendships.recipientId, user.id)),
          and(eq(friendships.requesterId, user.id), eq(friendships.recipientId, viewerId))
        )
      )
    )

  const candidates = db
    .select({ id: user.id, name: user.name, image: user.image })
    .from(user)
    .where(
      and(
        ne(user.id, viewerId),
        or(isNull(user.banned), eq(user.banned, false)),
        notExists(isActiveFriend)
      )
    )
    .orderBy(desc(user.createdAt), asc(user.name))
    .limit(Math.min(Math.max(limit, 1), MAX_FRIEND_SUGGESTIONS))
    .all()

  if (candidates.length === 0) {
    return []
  }

  const rows = new Map(
    db
      .select()
      .from(friendships)
      .where(
        and(
          inArray(
            friendships.pairKey,
            candidates.map((c) => friendshipPairKey(viewerId, c.id))
          ),
          eq(friendships.removed, false)
        )
      )
      .all()
      .map((row) => [row.pairKey, row])
  )

  return candidates.map((c) => ({
    ...publicProfile(c.id, c.name, c.image),
    ...relationshipOf(viewerId, rows.get(friendshipPairKey(viewerId, c.id))),
  }))
}

/**
 * One student looked up by exact user id (the Add tab searches by id, not
 * name), plus where the two students stand so the page can show "+ Add",
 * "Pending…" or "Friends" without a second call.
 */
export function findUserById(viewerId: string, targetUserId: string) {
  const target = db
    .select({ id: user.id, name: user.name, image: user.image })
    .from(user)
    .where(eq(user.id, targetUserId))
    .get()
  if (!target) {
    throw createError({ statusCode: 404, statusMessage: 'User not found' })
  }

  const status =
    target.id === viewerId
      ? { relationship: 'self' as FriendRelationship, requestId: null }
      : relationshipOf(
          viewerId,
          db
            .select()
            .from(friendships)
            .where(
              and(
                eq(friendships.pairKey, friendshipPairKey(viewerId, target.id)),
                eq(friendships.removed, false)
              )
            )
            .get()
        )

  const profile = { ...publicProfile(target.id, target.name, target.image), ...status }

  // Yourself and accepted friends are shown by avatar, as in the friends list;
  // anyone else only by profile picture and account name.
  if (status.relationship !== 'self' && status.relationship !== 'friend') {
    return profile
  }
  const row = db.select().from(avatars).where(eq(avatars.userId, target.id)).get()
  const avatar: AvatarLook = row
    ? { name: row.name, color: row.color, face: row.face, accessory: row.accessory }
    : { ...DEFAULT_AVATAR }
  return { ...profile, avatar }
}

/** Create (or re-open) a pending request from userId to targetUserId. */
export function sendFriendRequest(userId: string, targetUserId: string, now: Date = new Date()) {
  if (userId === targetUserId) {
    throw createError({ statusCode: 400, statusMessage: 'You cannot add yourself as a friend' })
  }

  return db.transaction(
    (tx) => {
      const target = tx.select({ id: user.id }).from(user).where(eq(user.id, targetUserId)).get()
      if (!target) {
        throw createError({ statusCode: 404, statusMessage: 'User not found' })
      }

      const pairKey = friendshipPairKey(userId, targetUserId)
      const existing = tx.select().from(friendships).where(eq(friendships.pairKey, pairKey)).get()

      if (existing && !existing.removed) {
        if (existing.status === 'accepted') {
          throw createError({ statusCode: 409, statusMessage: 'You are already friends' })
        }
        if (existing.status === 'pending') {
          throw createError({
            statusCode: 409,
            statusMessage:
              existing.requesterId === userId
                ? 'Friend request already sent'
                : 'This user already sent you a friend request',
          })
        }
      }

      const request = {
        requesterId: userId,
        recipientId: targetUserId,
        status: 'pending' as const,
        createdAt: now,
        respondedAt: null,
        removed: false,
        removedAt: null,
      }

      // A declined or removed friendship: reuse the pair's row, keeping its id
      // so earlier messages stay attached if the two become friends again.
      const row = existing
        ? tx
            .update(friendships)
            .set(request)
            .where(eq(friendships.id, existing.id))
            .returning()
            .get()
        : tx
            .insert(friendships)
            .values({ ...request, pairKey })
            .returning()
            .get()

      return { requestId: row.id, targetUserId, status: row.status, sentAt: row.createdAt }
    },
    { behavior: 'immediate' }
  )
}

/** Accept or decline a pending request sent to userId. */
export function respondToFriendRequest(
  userId: string,
  requestId: string,
  action: FriendRequestAction,
  now: Date = new Date()
) {
  const updated = db
    .update(friendships)
    .set({ status: action === 'accept' ? 'accepted' : 'declined', respondedAt: now })
    .where(
      and(
        eq(friendships.id, requestId),
        // Only the recipient may answer, and only while the request is open.
        eq(friendships.recipientId, userId),
        eq(friendships.status, 'pending'),
        eq(friendships.removed, false)
      )
    )
    .returning()
    .get()

  if (!updated) {
    throw createError({ statusCode: 404, statusMessage: 'Friend request not found' })
  }

  return {
    requestId: updated.id,
    friendId: updated.requesterId,
    status: updated.status,
    respondedAt: updated.respondedAt,
  }
}

/** Soft-delete an accepted friendship; the row and its messages are kept. */
export function removeFriend(userId: string, friendId: string, now: Date = new Date()) {
  const removed = db
    .update(friendships)
    .set({ removed: true, removedAt: now })
    .where(
      and(
        eq(friendships.pairKey, friendshipPairKey(userId, friendId)),
        eq(friendships.status, 'accepted'),
        eq(friendships.removed, false)
      )
    )
    .returning({ id: friendships.id })
    .get()

  if (!removed) {
    throw createError({ statusCode: 404, statusMessage: 'Friend not found' })
  }

  return { friendId, removed: true }
}

function toMessage(
  userId: string,
  row: { id: string; senderId: string; templateId: string; createdAt: Date }
) {
  return {
    id: row.id,
    senderId: row.senderId,
    fromMe: row.senderId === userId,
    templateId: row.templateId,
    // null for a template that has since been retired.
    text: getFriendMessageTemplate(row.templateId)?.text ?? null,
    sentAt: row.createdAt,
  }
}

/** Send one of the FRIEND_MESSAGE_TEMPLATES to a current friend. */
export function sendPreselectedMessage(
  userId: string,
  friendId: string,
  templateId: string,
  now: Date = new Date()
) {
  if (!getFriendMessageTemplate(templateId)) {
    throw createError({ statusCode: 400, statusMessage: 'Unknown message template' })
  }

  const friendship = requireActiveFriendship(userId, friendId)
  const message = db
    .insert(friendMessages)
    .values({ friendshipId: friendship.id, senderId: userId, templateId, createdAt: now })
    .returning()
    .get()

  return toMessage(userId, message)
}

/**
 * Message history with a current friend, oldest first. Opening the
 * conversation marks the friend's messages in it as read.
 */
export function getPreselectedMessages(
  userId: string,
  friendId: string,
  now: Date = new Date()
) {
  const friendship = requireActiveFriendship(userId, friendId)

  db.update(friendMessages)
    .set({ readAt: now })
    .where(
      and(
        eq(friendMessages.friendshipId, friendship.id),
        ne(friendMessages.senderId, userId),
        isNull(friendMessages.readAt)
      )
    )
    .run()

  return (
    db
      .select({
        id: friendMessages.id,
        senderId: friendMessages.senderId,
        templateId: friendMessages.templateId,
        createdAt: friendMessages.createdAt,
      })
      .from(friendMessages)
      .where(eq(friendMessages.friendshipId, friendship.id))
      // created_at has one-second resolution; rowid breaks ties in insert order.
      .orderBy(asc(friendMessages.createdAt), asc(sql`rowid`))
      .all()
      .map((row) => toMessage(userId, row))
  )
}

/** A house as another student sees it — only for the owner or a current friend. */
export function getFriendHouse(viewerId: string, ownerId: string) {
  if (viewerId !== ownerId && !areFriends(viewerId, ownerId)) {
    throw createError({ statusCode: 403, statusMessage: "You can only visit friends' houses" })
  }
  return getPublicHouse(ownerId)
}
