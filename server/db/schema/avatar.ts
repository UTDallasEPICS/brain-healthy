// Each student's avatar look. Snake_case columns; see the note at the top of auth.ts.

import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core'
import { createSelectSchema } from 'drizzle-zod'
import { user } from './auth'

/**
 * At most one row per student, keyed by user_id. There is no row until the
 * student first saves their avatar; until then the API returns DEFAULT_AVATAR
 * (shared/utils/avatarOptions.ts). The option columns hold catalog ids, which
 * the API checks against that catalog on save.
 */
export const avatars = sqliteTable('avatars', {
  userId: text('user_id')
    .primaryKey()
    .references(() => user.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  color: text('color').notNull(),
  face: text('face').notNull(),
  accessory: text('accessory').notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp' })
    .notNull()
    .$defaultFn(() => new Date()),
})

export const selectAvatarSchema = createSelectSchema(avatars)
