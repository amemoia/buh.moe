CREATE TABLE `AdminLoginAttempts` (
	`ip_hash` text PRIMARY KEY NOT NULL,
	`hour` integer NOT NULL,
	`fails` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE `Inbox` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`kind` text NOT NULL,
	`name` text NOT NULL,
	`message` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`reply` text,
	CONSTRAINT "inbox_name_max_length" CHECK(length("Inbox"."name") <= 50),
	CONSTRAINT "inbox_message_max_length" CHECK(length("Inbox"."message") <= 2000)
);
--> statement-breakpoint
INSERT INTO `Inbox` (`id`, `kind`, `name`, `message`, `created_at`, `status`)
SELECT `id`, 'guestbook', `name`, `message`, `created_at`, 'published'
FROM `Guestbook`;
