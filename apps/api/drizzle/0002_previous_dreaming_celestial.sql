CREATE TABLE `local_profiles` (
	`id` text PRIMARY KEY NOT NULL,
	`username` text NOT NULL,
	`display_name` text NOT NULL,
	`avatar_id` text DEFAULT 'avatar-01' NOT NULL,
	`avatar_color` text DEFAULT '#EB9B16' NOT NULL,
	`claim_token_hash` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `local_profiles_username_unique` ON `local_profiles` (`username`);--> statement-breakpoint
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_board_comments` (
	`id` text PRIMARY KEY NOT NULL,
	`board_id` text NOT NULL,
	`page_id` text DEFAULT 'page-1' NOT NULL,
	`x` real NOT NULL,
	`y` real NOT NULL,
	`author_id` text NOT NULL,
	`author_name` text NOT NULL,
	`author_color` text DEFAULT '#EB9B16' NOT NULL,
	`body` text NOT NULL,
	`parent_id` text,
	`resolved` integer DEFAULT false NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`board_id`) REFERENCES `boards`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`author_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
INSERT INTO `__new_board_comments`("id", "board_id", "page_id", "x", "y", "author_id", "author_name", "author_color", "body", "parent_id", "resolved", "created_at") SELECT "id", "board_id", "page_id", "x", "y", "author_id", "author_name", "author_color", "body", "parent_id", "resolved", "created_at" FROM `board_comments`;--> statement-breakpoint
DROP TABLE `board_comments`;--> statement-breakpoint
ALTER TABLE `__new_board_comments` RENAME TO `board_comments`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE TABLE `__new_users` (
	`id` text PRIMARY KEY NOT NULL,
	`email` text NOT NULL,
	`name` text NOT NULL,
	`avatar_color` text DEFAULT '#EB9B16' NOT NULL,
	`is_dummy` integer DEFAULT false NOT NULL,
	`password_hash` text,
	`email_verified` integer DEFAULT false NOT NULL,
	`oauth_provider` text,
	`oauth_subject` text,
	`created_at` text NOT NULL
);
--> statement-breakpoint
INSERT INTO `__new_users`("id", "email", "name", "avatar_color", "is_dummy", "password_hash", "email_verified", "oauth_provider", "oauth_subject", "created_at") SELECT "id", "email", "name", "avatar_color", "is_dummy", "password_hash", "email_verified", "oauth_provider", "oauth_subject", "created_at" FROM `users`;--> statement-breakpoint
DROP TABLE `users`;--> statement-breakpoint
ALTER TABLE `__new_users` RENAME TO `users`;--> statement-breakpoint
CREATE UNIQUE INDEX `users_email_unique` ON `users` (`email`);