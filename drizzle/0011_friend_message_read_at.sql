ALTER TABLE `friend_messages` ADD `read_at` integer;--> statement-breakpoint
-- Messages sent before read tracking existed count as already read, so nobody
-- gets a notification for an old conversation.
UPDATE `friend_messages` SET `read_at` = `created_at`;
