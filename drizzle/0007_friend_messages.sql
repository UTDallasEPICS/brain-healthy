CREATE TABLE `friend_messages` (
	`id` text PRIMARY KEY NOT NULL,
	`friendship_id` text NOT NULL,
	`sender_id` text NOT NULL,
	`template_id` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`friendship_id`) REFERENCES `friendships`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`sender_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `friend_messages_friendship_idx` ON `friend_messages` (`friendship_id`,`created_at`);--> statement-breakpoint
ALTER TABLE `friendships` ADD `removed` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `friendships` ADD `removed_at` integer;