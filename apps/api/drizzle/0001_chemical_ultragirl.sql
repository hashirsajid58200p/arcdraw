CREATE TABLE `board_comments` (
	`id` text PRIMARY KEY NOT NULL,
	`board_id` text NOT NULL,
	`page_id` text DEFAULT 'page-1' NOT NULL,
	`x` real NOT NULL,
	`y` real NOT NULL,
	`author_id` text NOT NULL,
	`author_name` text NOT NULL,
	`author_color` text DEFAULT '#7C5CFC' NOT NULL,
	`body` text NOT NULL,
	`parent_id` text,
	`resolved` integer DEFAULT false NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`board_id`) REFERENCES `boards`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`author_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `workspace_invites` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`email` text NOT NULL,
	`role` text DEFAULT 'editor' NOT NULL,
	`token` text NOT NULL,
	`invited_by` text NOT NULL,
	`expires_at` text NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`invited_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `workspace_invites_token_unique` ON `workspace_invites` (`token`);--> statement-breakpoint
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_users` (
	`id` text PRIMARY KEY NOT NULL,
	`email` text NOT NULL,
	`name` text NOT NULL,
	`avatar_color` text DEFAULT '#7C5CFC' NOT NULL,
	`is_dummy` integer DEFAULT true NOT NULL,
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
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE UNIQUE INDEX `users_email_unique` ON `users` (`email`);